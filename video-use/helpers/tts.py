"""Generate a voiceover WAV with a LOCAL Voicebox server.

Voicebox (jamiepine/voicebox) runs Kokoro/Chatterbox/Qwen TTS locally — clean
neural voices, no crackle, no API key. This is the TTS counterpart to
transcribe.py (which runs faster-whisper locally for word-level timestamps,
something Voicebox /transcribe does not return).

Flow:
    GET  /profiles                      -> pick a voice profile (or use --profile)
    POST /generate {profile_id, text}   -> start synthesis, returns generation id
    GET  /generate/{id}/status          -> poll until done
    GET  /audio/{id}                    -> download the WAV

Config:
    VOICEBOX_URL      base url (default http://127.0.0.1:17493)
    VOICEBOX_PROFILE  default voice profile id (else first profile on server)

Usage:
    python helpers/tts.py --text "Hello world" -o vo.wav
    python helpers/tts.py --text-file script.txt -o vo.wav --profile <id>
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

import requests


def base_url() -> str:
    return os.environ.get("VOICEBOX_URL", "http://127.0.0.1:17493").rstrip("/")


def _engine_of(p: dict) -> str:
    return p.get("default_engine") or p.get("preset_engine") or "kokoro"


def pick_profile(base: str, profile_id: str | None) -> tuple[str, str, str]:
    """Return (profile_id, name, engine). Uses --profile/env if given, else first."""
    r = requests.get(f"{base}/profiles", timeout=30)
    r.raise_for_status()
    profs = r.json()
    if not profs:
        sys.exit("no voice profiles on server — create one in the Voicebox UI first")
    want = profile_id or os.environ.get("VOICEBOX_PROFILE")
    if want:
        for p in profs:
            if p["id"] == want:
                return p["id"], p.get("name", p["id"]), _engine_of(p)
        return want, want, "kokoro"  # id not in list; let server validate
    p = profs[0]
    return p["id"], p.get("name", p["id"]), _engine_of(p)


def _gen_id(payload: dict) -> str:
    for k in ("generation_id", "id", "generationId"):
        if payload.get(k):
            return str(payload[k])
    raise RuntimeError(f"no generation id in /generate response: {payload}")


def generate(base: str, profile_id: str, text: str, language: str, engine: str) -> str:
    body = {
        "profile_id": profile_id,
        "text": text,
        "language": language,
        "engine": engine,
        "normalize": True,
    }
    r = requests.post(f"{base}/generate", json=body, timeout=120)
    if r.status_code != 200:
        raise RuntimeError(f"/generate {r.status_code}: {r.text[:500]}")
    return _gen_id(r.json())


DONE = ("complete", "completed", "done", "ready", "success", "succeeded")
FAIL = ("failed", "error", "cancelled", "canceled")


def wait_done(base: str, gid: str, timeout_s: int = 1800) -> None:
    """Status endpoint is a Server-Sent-Events stream of `data: {json}` lines."""
    import json as _json

    t0 = time.time()
    last = ""
    while time.time() - t0 < timeout_s:
        with requests.get(f"{base}/generate/{gid}/status", timeout=120, stream=True) as r:
            for raw in r.iter_lines():
                if not raw:
                    continue
                line = raw.decode("utf-8", "replace").strip()
                if line.startswith("data:"):
                    line = line[5:].strip()
                try:
                    ev = _json.loads(line)
                except ValueError:
                    continue
                st = str(ev.get("status", "")).lower()
                if st and st != last:
                    print(f"  status: {st}", flush=True)
                    last = st
                if st in DONE:
                    return
                if st in FAIL:
                    raise RuntimeError(f"generation {st}: {ev.get('error')}")
        time.sleep(1)  # stream closed without terminal status -> reconnect
    raise RuntimeError(f"timeout after {timeout_s}s waiting on generation {gid}")


def download_audio(base: str, gid: str, out: Path) -> None:
    r = requests.get(f"{base}/audio/{gid}", timeout=120)
    if r.status_code != 200:
        raise RuntimeError(f"/audio/{gid} {r.status_code}: {r.text[:300]}")
    out.write_bytes(r.content)


def synth(text: str, out: Path, profile_id: str | None = None, language: str = "en") -> Path:
    base = base_url()
    pid, name, engine = pick_profile(base, profile_id)
    print(f"  voicebox: profile '{name}' [{engine}] -> {out.name}", flush=True)
    gid = generate(base, pid, text, language, engine)
    wait_done(base, gid)
    download_audio(base, gid, out)
    kb = out.stat().st_size / 1024
    print(f"  saved: {out} ({kb:.1f} KB)")
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate a voiceover WAV via local Voicebox")
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--text", type=str, help="Text to speak")
    g.add_argument("--text-file", type=Path, help="File containing the text to speak")
    ap.add_argument("-o", "--out", type=Path, required=True, help="Output WAV path")
    ap.add_argument("--profile", type=str, default=None, help="Voice profile id (default: first on server)")
    ap.add_argument("--language", type=str, default="en")
    args = ap.parse_args()

    text = args.text if args.text else args.text_file.read_text(encoding="utf-8").strip()
    if not text:
        sys.exit("empty text")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    synth(text, args.out.resolve(), args.profile, args.language)


if __name__ == "__main__":
    main()
