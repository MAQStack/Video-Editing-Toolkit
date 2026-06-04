# AGENTS.md — Operating Guide for AI Agents

**You are an AI agent given this folder. This file tells you what each tool is,
how to run it, and how the pieces fit. Read it fully before acting.** For deeper
human-oriented detail see `README.md`; for the editor's internal rules see
`video-use/SKILL.md`; for licensing see `ATTRIBUTION.md`.

---

## 0. TL;DR — what this repo is

A **100% local, conversation-driven video-production pipeline**. No cloud, no API
keys. You turn raw footage into a finished, captioned, voiced video by:

```
faster-whisper (STT) → video-use (edit) → animation slots (overlays)
→ voicebox (TTS) → ffmpeg (master)
```

Each tool does ONE job. You orchestrate them. The user describes intent in plain
language; you plan, confirm, execute, verify, iterate.

---

## 1. Golden rules (read first)

1. **Audio is primary.** Cut points come from speech + silence in the
   transcript. Drill into visuals only at decision points.
2. **Ask → confirm → execute → iterate.** Never touch the cut until the user has
   confirmed the strategy in plain English.
3. **Obey `video-use/SKILL.md` Hard Rules** (see §7). They are correctness, not
   taste — breaking them causes silent failures.
4. **Verify before you present.** Probe output with `ffprobe`; check audio with a
   spectrogram. If you wouldn't ship it, don't show it.
5. **Never commit personal content or secrets.** Videos, audio, models, `.env`,
   and the user's project folders are gitignored — keep it that way (see §9).
6. **Don't default to one animation engine.** Pick per animation (see §6).

---

## 2. Environment & bootstrap

Check/establish these before running the pipeline:

| Need | Check | If missing |
|------|-------|-----------|
| **ffmpeg + ffprobe** on PATH | `ffmpeg -version` | Install (scoop: `scoop install ffmpeg`). On this machine it lives at `~/scoop/shims`. |
| **uv** (Python runner) | `uv --version` | Install uv; it manages `video-use`'s venv. |
| **video-use deps** | — | `cd video-use && uv sync` (installs faster-whisper, etc.). |
| **Docker Desktop** running | `docker info` | Start it — needed only for voicebox (TTS). |
| **voicebox server up** | `curl http://127.0.0.1:17493/health` | `cd voicebox && docker compose up -d` (first build is slow: Torch + models). |
| **Node 18+** | `node -v` | Only for Remotion/HyperFrames animation slots. |

> faster-whisper (STT) needs **nothing running** — it loads in-process and
> downloads its model on first use. Only voicebox runs as a service.

---

## 3. The tools (what to run)

All `video-use` helpers are CLI scripts run with `uv run python helpers/<x>.py`
from inside `video-use/`.

| Tool | Command | Use it to |
|------|---------|-----------|
| **transcribe** | `uv run python helpers/transcribe.py <video> --edit-dir <dir> --language en` | STT → `<dir>/transcripts/<stem>.json` (word-level timestamps). Cached. |
| **transcribe_batch** | `uv run python helpers/transcribe_batch.py <videos_dir>` | Transcribe many clips in parallel. |
| **pack_transcripts** | `uv run python helpers/pack_transcripts.py --edit-dir <dir>` | Fold word JSON → phrase-level `takes_packed.md`. **This is what you read to pick cuts.** |
| **timeline_view** | `uv run python helpers/timeline_view.py <video> <start> <end> -o view.png` | Filmstrip + waveform PNG. On-demand visual drill-down at ambiguous cut points. Do NOT loop it over every utterance. |
| **grade** | `uv run python helpers/grade.py <in> -o <out>` (auto) / `--preset <name>` | Color grade. Auto mode measures the clip and applies a bounded (±8%) correction. |
| **tts** | `uv run python helpers/tts.py --text-file script.txt -o vo.wav --profile <id>` | Generate voiceover via voicebox. |
| **render** | `uv run python helpers/render.py <edl.json> -o <out.mp4> [flags]` | Assemble the EDL → final video (cut · grade · overlay · subtitles · loudnorm). |

`render.py` flags: `--build-subtitles` (build+burn `master.srt`),
`--no-subtitles`, `--no-loudnorm`, `--preview` (1080p fast QC), `--draft` (720p
cut-check).

---

## 4. Speech-to-text (faster-whisper)

In-process, local. Writes `{language_code, text, words:[{text,start,end}]}`.

```bash
cd video-use
uv run python helpers/transcribe.py <video> --edit-dir <project>/edit --language en
```

Tune via env: `WHISPER_MODEL` (`small` default; `medium`/`large-v3` for accuracy),
`WHISPER_DEVICE` (`cpu`/`cuda`), `WHISPER_COMPUTE`.

> voicebox also has a `/transcribe` endpoint — **do not use it for editing.** It
> returns text only (no timestamps). Always use faster-whisper for STT.

---

## 5. Text-to-speech (voicebox)

Server at `http://127.0.0.1:17493` (web UI + API). Clean neural voices (Kokoro).

```bash
cd voicebox && docker compose up -d            # start it
cd ../video-use
uv run python helpers/tts.py --text-file script.txt -o <project>/edit/vo.wav --profile <profile_id>
```

**Voices = profiles.** `/generate` needs a profile id, not a raw voice id.

- List profiles: `curl http://127.0.0.1:17493/profiles`
- List preset voices: `curl http://127.0.0.1:17493/profiles/presets/kokoro`
- Create a profile (UI, or API):
  ```bash
  curl -X POST http://127.0.0.1:17493/profiles -H "Content-Type: application/json" -d '{
    "name":"<name>","language":"en","voice_type":"preset",
    "preset_engine":"kokoro","preset_voice_id":"af_heart","default_engine":"kokoro"}'
  ```
- The request `engine` MUST match the profile's engine; `tts.py` handles this.
- Warm/clean default recommendation: Kokoro `af_heart`.

Generate the voiceover **before** transcription so the spoken words get
timestamps too (see §8).

---

## 6. Animation overlays — the 4-engine slot system

video-use does NOT bind to one animation engine. Pick the best **per animation**
("slot"), and **spawn one sub-agent per animation, in parallel** (Hard Rule #10).
Each slot is self-contained in its own directory; install the engine lazily on
first use, never globally.

| Engine | Choose when | Invoke |
|--------|-------------|--------|
| **HyperFrames** | Browser-native HTML/CSS/GSAP: UI motion, web/mockup-to-video, kinetic typography, deterministic frame capture. (Node 22+) | `npx --yes hyperframes …` in the slot dir |
| **Remotion** | React composition with state / reusable primitives / existing Remotion brand. | `npx create-video@latest` in the slot dir, then `remotion render` |
| **Manim** | Math/diagram/graph/formula motion. | `video-use/skills/manim-video` sub-skill |
| **PIL** | Static or simple frame-built overlays, lower-thirds, badges. | `video-use` Python deps |

Each slot renders to a clip/overlay (transparent `.mov`/WebM, or keyed at
composite). **`render.py` (video-use) composites it via the EDL `overlays`
field** — that is the pipeline. Build each slot in `<project>/slots/<animation>/`.

> **Do NOT build animations in the shared `remotion-video/` directory.** It is a
> legacy example only. All overlays go through **video-use**: render a slot →
> reference it in `edl.json` → composite with `render.py`. Use Remotion only as
> one *engine choice inside an isolated slot dir*, never the `remotion-video` repo.

**Transparent Remotion export** (direct ProRes drops alpha in v4.0.469 — use PNG
sequence):
```bash
npx remotion render <Comp> out/frames/element-%03d.png --image-format=png --sequence
ffmpeg -framerate 30 -i out/frames/element-%03d.png -c:v prores_ks -profile:v 4444 \
  -pix_fmt yuva444p10le out/overlay.mov
```

---

## 7. The EDL + Hard Rules

`render.py` is driven by one JSON file:

```json
{
  "sources":  { "a": "/abs/clip_a.mp4", "b": "/abs/clip_b.mp4" },
  "ranges":   [ { "source":"a","start":0.0,"end":10.0,"beat":"intro" },
                { "source":"b","start":0.0,"end":20.0,"beat":"main" } ],
  "grade":    "eq=contrast=1.07:saturation=1.06:gamma=0.99,unsharp=3:3:0.4",
  "overlays": [ { "file":"/abs/overlay.mov","start_in_output":10.0,"duration":20.0 } ]
}
```

**Hard Rules (from `video-use/SKILL.md` — non-negotiable):**

1. Subtitles applied **last** in the filter chain (after every overlay).
2. **Per-segment extract → lossless `-c copy` concat** (never single-pass filtergraph).
3. **30 ms audio fades** at every segment boundary (kills cut pops).
4. Overlays use `setpts=PTS-STARTPTS+T/TB` (shows overlay from its frame 0).
5. Master SRT uses **output-timeline offsets** (`word.start - seg_start + seg_offset`).
6. **Never cut inside a word** — snap edges to transcript word boundaries.
7. **Pad every cut edge** 30–200 ms (absorbs ASR drift).
8. **Word-level verbatim ASR only** (never phrase/SRT mode).
9. **Cache transcripts per source** — never re-transcribe unchanged files.
10. **Animations = parallel sub-agents**, one per animation, never sequential.

---

## 8. Standard end-to-end workflow

```bash
cd "<this folder>"
export PATH="$HOME/scoop/shims:$PATH"          # ffmpeg
# voicebox up:  (cd voicebox && docker compose up -d)
cd video-use

# 1. Voiceover (if the video needs narration) — script.txt holds the text
uv run python helpers/tts.py --text-file script.txt -o <proj>/edit/vo.wav --profile <id>

# 2. Mux footage + voiceover (delay/pad to taste; peak-safe; NO volume boost)
ffmpeg -y -i <footage.mp4> -i <proj>/edit/vo.wav \
  -filter_complex "[1:a]aresample=44100,highpass=f=70,adelay=500,apad,atrim=0:<dur>,alimiter=limit=0.95[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k -ar 44100 -ac 1 <proj>/edit/<clip>.mp4

# 3. Transcribe for subtitle/cut timing
rm -f <proj>/edit/transcripts/<clip>.json
uv run python helpers/transcribe.py <proj>/edit/<clip>.mp4 --edit-dir <proj>/edit --language en

# 3b. (montage/interview) pack transcripts and read them to choose cuts
uv run python helpers/pack_transcripts.py --edit-dir <proj>/edit

# 4. Write <proj>/edit/edl.json, build any overlays (parallel slots), then composite
uv run python helpers/render.py <proj>/edit/edl.json -o <proj>/_composite.mp4 --build-subtitles --no-loudnorm

# 5. Master: 2-pass LINEAR loudnorm + limiter + mono + tv-range + faststart
m=$(ffmpeg -i <proj>/_composite.mp4 -af "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1)
# read measured_I / measured_TP / measured_LRA / measured_thresh from $m, then:
ffmpeg -y -i <proj>/_composite.mp4 -vf "scale=in_range=pc:out_range=tv" \
  -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p -color_range tv -crf 19 \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=…:measured_TP=…:measured_LRA=…:measured_thresh=…:linear=true,alimiter=limit=0.94" \
  -ac 1 -c:a aac -ar 44100 -b:a 192k -movflags +faststart <out.mp4>
```

For a simple cut-only video (no VO), skip steps 1–2.

---

## 9. Audio mastering recipe (do this, in this order)

- **Clean neural voice (Kokoro) → no post-filtering.** Don't de-ess / HF-tame a
  clean voice; it only dulls it.
- **Two-pass *linear* loudnorm**, never single-pass (single-pass pumps/distorts).
  Target −14 LUFS, −1 dBTP, LRA 11.
- **No volume boost before normalization** (boost+normalize = clipping).
- **Mono** (`-ac 1`) for single voiceover.
- **tv-range + faststart** so it plays in browsers/Windows player.
- **Verify by spectrogram:** `ffmpeg -i x.mp4 -lavfi showspectrumpic=s=1600x500:legend=1 spec.png`.
  Continuous bright HF wash = buzz; full-height vertical lines in quiet gaps = crackle.

---

## 10. Gotchas (condensed)

| Symptom | Fix |
|---------|-----|
| voicebox `/generate` → `400 only supports engine 'X'` | Send the profile's `default_engine`. |
| voicebox gen `Permission denied: …/.cache/huggingface` | `docker compose exec -u root voicebox sh -c 'chown -R voicebox:voicebox /home/voicebox/.cache'`. |
| voicebox build `JSON does not support trailing commas` | Already patched in `voicebox/Dockerfile` (rewrites `package.json` via `bun -e`). |
| Subtitle filter fails on Windows (exit 4294967294) | Path needs forward slashes + escaped colon; `render.py` handles it. |
| Cut pops / double audio / captions hidden | You broke Hard Rule #3 / mono / #1. Re-read §7. |
| ffmpeg "command not found" | `export PATH="$HOME/scoop/shims:$PATH"`. |

---

## 11. What NOT to do

- ❌ Don't commit videos/audio/models/`.env`/the user's project folders (all
  gitignored — see `.gitignore`). This repo is the **stack**, not content.
- ❌ Don't use voicebox `/transcribe` for editing (no timestamps).
- ❌ Don't single-pass loudnorm, don't boost-then-normalize.
- ❌ Don't default to Remotion — choose the animation engine per slot.
- ❌ Don't build animations in the shared `remotion-video/` dir — use
  `<project>/slots/` + `render.py` (the video-use pipeline).
- ❌ Don't cut inside words or skip cut-edge padding.
- ❌ Don't re-transcribe a source whose file hasn't changed.

---

## 12. Map of the repo

```
README.md            ← human overview of the whole pipeline
AGENTS.md            ← THIS file (agent operating guide)
ATTRIBUTION.md       ← third-party licenses / credits
LICENSE              ← repo license (MIT)
video-use/           ← the editor. READ video-use/SKILL.md — it governs editing.
  helpers/*.py         transcribe · tts · render · grade · pack_transcripts · timeline_view
  skills/manim-video/  manim animation sub-skill
voicebox/            ← local TTS server (Docker). docker compose up -d
remotion-video/      ← LEGACY example only. Do not build here.
<project>/slots/     ← where animations actually go (one isolated dir per anim,
                       engine per slot), composited by video-use's render.py
```

**First action when you get this folder:** read `README.md` + `video-use/SKILL.md`,
verify the environment (§2), then ask the user what they want to make.
