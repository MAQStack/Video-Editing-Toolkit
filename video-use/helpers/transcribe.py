"""Transcribe a video LOCALLY with faster-whisper (word-level timestamps).

Fully local, in-process — no server, no Docker, no API key, no cloud. Extracts
mono 16kHz audio via ffmpeg, runs faster-whisper with word timestamps, and
writes a Scribe-shaped response (`{"language_code", "text", "words":[...]}`) to
<edit_dir>/transcripts/<video_stem>.json so the rest of video-use is unchanged.

Word timestamps come straight from the model, so real pauses (which drive cuts
in pack_transcripts.py) are preserved exactly.

Config:
    WHISPER_MODEL    model size/id (default "small"; e.g. base/small/medium/large-v3)
    WHISPER_DEVICE   "cpu" (default) or "cuda"
    WHISPER_COMPUTE  compute type (default "int8" on cpu, "float16" on cuda)

Cached: if the output file already exists, the call is skipped.

Usage:
    python helpers/transcribe.py <video_path>
    python helpers/transcribe.py <video_path> --edit-dir /custom/edit
    python helpers/transcribe.py <video_path> --language en
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path


def _cfg() -> tuple[str, str, str]:
    model = os.environ.get("WHISPER_MODEL", "small")
    device = os.environ.get("WHISPER_DEVICE", "cpu")
    compute = os.environ.get("WHISPER_COMPUTE", "float16" if device == "cuda" else "int8")
    return model, device, compute


def extract_audio(video_path: Path, dest: Path) -> None:
    cmd = [
        "ffmpeg", "-y", "-i", str(video_path),
        "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
        str(dest),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


_MODEL_CACHE: dict[tuple[str, str, str], object] = {}


def _get_model():
    from faster_whisper import WhisperModel

    key = _cfg()
    if key not in _MODEL_CACHE:
        model, device, compute = key
        _MODEL_CACHE[key] = WhisperModel(model, device=device, compute_type=compute)
    return _MODEL_CACHE[key]


def _distribute(text: str, start: float, end: float) -> list[dict]:
    """Fallback: split a segment with no per-word timing across its span."""
    toks = text.split()
    if not toks:
        return []
    span = max(end - start, 0.0)
    total = sum(len(t) for t in toks) or 1
    out, cur = [], start
    for i, tok in enumerate(toks):
        w_end = end if i == len(toks) - 1 else min(end, cur + span * len(tok) / total)
        out.append({"text": tok, "start": round(cur, 3), "end": round(w_end, 3),
                    "type": "word", "speaker_id": "speaker_0"})
        cur = w_end
    return out


def transcribe_one(
    video: Path,
    edit_dir: Path,
    language: str | None = None,
    verbose: bool = True,
) -> Path:
    """Transcribe a single video. Returns path to transcript JSON.

    Cached: returns existing path immediately if the transcript already exists.
    """
    transcripts_dir = edit_dir / "transcripts"
    transcripts_dir.mkdir(parents=True, exist_ok=True)
    out_path = transcripts_dir / f"{video.stem}.json"

    if out_path.exists():
        if verbose:
            print(f"cached: {out_path.name}")
        return out_path

    model_name, device, compute = _cfg()
    if verbose:
        print(f"  extracting audio from {video.name}", flush=True)

    t0 = time.time()
    with tempfile.TemporaryDirectory() as tmp:
        audio = Path(tmp) / f"{video.stem}.wav"
        extract_audio(video, audio)
        size_mb = audio.stat().st_size / (1024 * 1024)
        if verbose:
            print(f"  transcribing {video.stem}.wav ({size_mb:.1f} MB) via faster-whisper "
                  f"[{model_name}/{device}/{compute}]", flush=True)
        model = _get_model()
        seg_iter, info = model.transcribe(
            str(audio),
            language=language,
            word_timestamps=True,
            vad_filter=True,
        )

        words: list[dict] = []
        text_parts: list[str] = []
        n_seg = 0
        for seg in seg_iter:
            n_seg += 1
            text_parts.append(seg.text)
            if seg.words:
                for w in seg.words:
                    tok = (w.word or "").strip()
                    if not tok:
                        continue
                    words.append({
                        "text": tok,
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                        "type": "word",
                        "speaker_id": "speaker_0",
                    })
            else:
                words.extend(_distribute(seg.text.strip(), float(seg.start), float(seg.end)))

    payload = {
        "language_code": info.language or (language or ""),
        "text": "".join(text_parts).strip(),
        "words": words,
        "_source": "faster-whisper",
    }
    out_path.write_text(json.dumps(payload, indent=2))
    dt = time.time() - t0

    if verbose:
        kb = out_path.stat().st_size / 1024
        print(f"  saved: {out_path.name} ({kb:.1f} KB) in {dt:.1f}s")
        print(f"    segments: {n_seg}, words: {len(words)}, lang: {payload['language_code']}")

    return out_path


def main() -> None:
    ap = argparse.ArgumentParser(description="Transcribe a video locally with faster-whisper")
    ap.add_argument("video", type=Path, help="Path to video file")
    ap.add_argument("--edit-dir", type=Path, default=None,
                    help="Edit output directory (default: <video_parent>/edit)")
    ap.add_argument("--language", type=str, default=None,
                    help="Optional ISO language code (e.g., 'en'). Omit to auto-detect.")
    ap.add_argument("--num-speakers", type=int, default=None,
                    help="Accepted for compatibility; faster-whisper is single-speaker.")
    args = ap.parse_args()

    video = args.video.resolve()
    if not video.exists():
        sys.exit(f"video not found: {video}")

    edit_dir = (args.edit_dir or (video.parent / "edit")).resolve()
    transcribe_one(video=video, edit_dir=edit_dir, language=args.language)


if __name__ == "__main__":
    main()
