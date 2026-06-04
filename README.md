# Local Video Production Pipeline

A fully local, conversation-driven pipeline for turning raw footage into a
finished, captioned, voiced video — **no cloud, no API keys, no per-minute cost**.

Everything runs on this machine: speech-to-text, voiceover, motion-graphics
overlays, editing, and the final master.

---

## 1. What it does

```
                          ┌─────────────────────────────────────────────┐
   raw footage  ─────────▶│                  video-use                  │
   (video file)           │   transcribe · cut · grade · overlay · subs │
                          └───────┬───────────────────────────┬─────────┘
                                  │                           │
              ┌───────────────────▼──────┐      ┌─────────────▼───────────┐
              │   faster-whisper (STT)    │      │  Remotion (overlays)    │
              │   word-level timestamps   │      │  motion graphics → mov  │
              └───────────────────────────┘      └─────────────────────────┘
                                  │
                          ┌───────▼────────┐
                          │ voicebox (TTS) │   clean neural voices
                          │  voiceover wav │   (Kokoro / Chatterbox / Qwen)
                          └───────┬────────┘
                                  │
                          ┌───────▼────────┐
                          │     ffmpeg     │   mix · loudnorm · tv-range
                          │  final master  │   · faststart · H.264/AAC
                          └────────────────┘
```

**One job each:**

| Stage | Tool | Role |
|-------|------|------|
| Listen (STT) | **faster-whisper** | Transcribe audio → word-level timestamps (drives subtitles + cut points). Local, in-process. |
| Edit | **video-use** | Cut, color-grade, composite overlays, burn subtitles, master audio. Driven by an EDL. |
| Overlays | **Animation slots** | Per-animation engine — HyperFrames / Remotion / Manim / PIL — each a parallel sub-agent → alpha `.mov` (see §7). |
| Speak (TTS) | **voicebox** | Generate clean neural voiceover. Docker container. |
| Master | **ffmpeg** | Final encode: loudness, color range, faststart. |

> **video-use is itself a stack** — see §4 for its internals.

---

## 2. Prerequisites

| Requirement | Notes |
|-------------|-------|
| **Python 3.10+** + [`uv`](https://github.com/astral-sh/uv) | Runs `video-use` helpers. |
| **ffmpeg** | The engine under every helper. Installed via scoop at `~/scoop/shims`. |
| **Docker Desktop** | Runs the **voicebox** TTS container only. |
| **Node 18+** | Only for Remotion overlay work. |
| **faster-whisper** | A `video-use` dependency. Downloads models on first use to `~/.cache/huggingface`. |

> The STT side needs **nothing running** — faster-whisper loads in-process.
> Only **voicebox** (TTS) runs as a service.

---

## 3. Directory layout

```
My Works/
├── video-use/              # the editor (Python, uv project) — see §4
│   ├── SKILL.md            # the operating manual the LLM follows
│   ├── helpers/*.py        # single-purpose executables
│   ├── skills/manim-video/ # optional animation sub-skill
│   └── static/             # banner / assets
├── voicebox/               # cloned TTS app (Docker)
│   ├── docker-compose.yml
│   └── Dockerfile          # (patched — see Troubleshooting)
├── remotion-video/         # legacy/example Remotion project — NOT where new
│   └── …                   #   animations go. See §7: build slots per-project.
└── <project>/              # a per-project working folder (all real work lives here)
    ├── edit/
    │   ├── edl.json            # the edit decision list
    │   ├── takes_packed.md     # phrase-level transcript (editor reads this)
    │   ├── <clip>.mp4          # footage (optionally + voiceover)
    │   ├── <voiceover>.wav     # generated voiceover
    │   ├── master.srt          # generated subtitles
    │   └── transcripts/*.json  # faster-whisper output (word-level)
    └── slots/                  # one isolated dir PER animation (engine per slot)
        ├── <anim-a>/           #   e.g. PIL / Remotion / HyperFrames / Manim
        └── <anim-b>/           #   each renders an overlay → composited by render.py

> **Animations are built inside the project's `slots/`, never in the shared
> `remotion-video/` directory** (see §7). `remotion-video/` is only a historical
> example and is not part of the standard flow.
```

---

## 4. Inside video-use (its own stack)

video-use is **not a single program**. It is two layers — a *brain* (an
operating manual the LLM follows) and a set of *hands* (single-purpose helper
scripts) — with **ffmpeg as the universal engine** underneath.

### 4a. Two layers

**1. The brain — `SKILL.md`.** The conversational operating manual. It encodes
*how* to edit, not *what* to build. Two parts:

- **Principles** — audio is primary (cuts come from speech/silence, visuals are
  drilled into only at decision points); *ask → confirm → execute → iterate →
  persist* (never touch the cut until the user confirms the plan in plain
  English); generalize to the material; artistic freedom is the default.
- **Hard Rules (production correctness — non-negotiable).** Deviating causes
  silent failures, so these are baked in:
  1. Subtitles applied **last** in the filter chain (after every overlay).
  2. **Per-segment extract → lossless `-c copy` concat** (no single-pass
     filtergraph) — avoids re-encoding every segment.
  3. **30 ms audio fades** at every segment boundary — kills cut pops.
  4. Overlays use `setpts=PTS-STARTPTS+T/TB` — shows the overlay from its frame 0.
  5. Master SRT uses **output-timeline offsets** — captions stay aligned after concat.
  6. **Never cut inside a word**; snap edges to transcript word boundaries.
  7. **Pad every cut edge** 30–200 ms — absorbs ASR timestamp drift.
  8. **Word-level verbatim ASR only** (never phrase/SRT mode — loses gap data).
  9. **Cache transcripts per source**; never re-transcribe unchanged files.
  10. **Animations run as parallel sub-agents** — one per animation, spawned at
      once via the `Agent` tool, each picking its own engine (see §7). Never
      sequential.

**2. The hands — `helpers/*.py`.** Each is one composable CLI tool:

| Helper | Does | Key libs |
|--------|------|----------|
| `transcribe.py` | Extract 16 kHz audio → faster-whisper → word-level transcript JSON. | faster-whisper, ffmpeg |
| `transcribe_batch.py` | Run `transcribe_one` over a folder, 4 parallel workers, cached per file. | ThreadPoolExecutor |
| `pack_transcripts.py` | Fold word JSON → phrase-level `takes_packed.md` (breaks on ≥0.5 s silence or speaker change). The compact artifact the editor actually reads. | — |
| `render.py` | Assemble the EDL → final video (extract · grade · concat · overlay · subtitles · loudnorm). | ffmpeg |
| `grade.py` | Color grade. *Auto mode* samples frames, measures brightness/contrast/saturation, emits a bounded (±8 %) correction. Or named presets. | ffmpeg |
| `timeline_view.py` | Filmstrip + waveform PNG for a `[start,end]` range, with word labels and silence shading. On-demand visual drill-down. | numpy, Pillow, ffmpeg |
| `tts.py` | Generate voiceover via the voicebox API. | requests |

### 4b. Libraries it leans on

| Library | Used for |
|---------|----------|
| **ffmpeg** (external, via `subprocess`) | Every cut, grade, concat, overlay, subtitle burn, encode. The real engine. |
| **faster-whisper** | Speech-to-text with word timestamps. |
| **requests** | Talking to the voicebox TTS server. |
| **librosa** | Audio analysis (waveform / energy for visuals). |
| **matplotlib**, **Pillow**, **numpy** | `timeline_view` filmstrip + waveform rendering; PIL also powers the PIL animation slot. |
| **Animation engines** *(lazy, per-slot)* | HyperFrames (Node), Remotion (Node/React), Manim (Python), PIL — installed on first use inside the slot dir, never globally. See §7. |

### 4c. Internal data flow

```
 footage.mp4
     │  transcribe.py  (faster-whisper)
     ▼
 transcripts/<stem>.json        ── word-level: {text,start,end}
     │  pack_transcripts.py
     ▼
 takes_packed.md                ── phrase-level, [start–end] prefixed
     │  (LLM reads, picks cuts in plain English, with timeline_view.py
     │   drill-downs at ambiguous points)
     ▼
 edl.json                       ── sources · ranges · grade · overlays
     │  render.py
     ▼   ├─ extract each range            (-ss/-to)
         ├─ grade.py per range            (auto or preset)
         ├─ concat lossless (-c copy)     (+30ms audio fades)
         ├─ overlay alpha .movs           (setpts-shifted)
         ├─ burn master.srt   (LAST)      (output-offset timing)
         └─ loudnorm                      (unless --no-loudnorm)
     ▼
 output.mp4
```

Voiceover (`tts.py` → voicebox) is generated separately and muxed into the
footage *before* transcription, so the spoken words get word-level timing too.

---

## 5. The voice stack

### 5a. Transcription — faster-whisper (STT)

`helpers/transcribe.py` extracts mono 16 kHz audio with ffmpeg, runs
faster-whisper **with word timestamps**, and writes a transcript JSON
(`{language_code, text, words:[{text,start,end,…}]}`) to
`<edit-dir>/transcripts/<video_stem>.json`. Real pauses are preserved, which is
what drives both subtitle timing and pause-based cuts.

```bash
cd video-use
uv run python helpers/transcribe.py <video.mp4> --edit-dir <edit_dir> --language en
```

| Var | Default | Notes |
|-----|---------|-------|
| `WHISPER_MODEL` | `small` | `base` / `small` / `medium` / `large-v3`. Bigger = more accurate, slower. |
| `WHISPER_DEVICE` | `cpu` | `cuda` if you have a GPU. |
| `WHISPER_COMPUTE` | `int8` (cpu) / `float16` (cuda) | Compute type. |

Cached: if the transcript already exists it is reused (delete it to re-run).

### 5b. Voiceover — voicebox (TTS)

`helpers/tts.py` talks to the local **voicebox** server: it picks a voice
*profile*, POSTs the text to `/generate`, polls the SSE status stream, and
downloads the WAV from `/audio/{id}`.

```bash
cd voicebox && docker compose up -d            # http://127.0.0.1:17493 (UI + API)

cd video-use
uv run python helpers/tts.py --text-file script.txt -o vo.wav --profile <profile_id>
```

| Var | Default | Notes |
|-----|---------|-------|
| `VOICEBOX_URL` | `http://127.0.0.1:17493` | Server address. |
| `VOICEBOX_PROFILE` | first profile on server | Default voice if `--profile` omitted. |

**Voices & profiles.** `/generate` needs a **profile**, not a raw voice id.
One voice = one profile.

- List profiles: `curl http://127.0.0.1:17493/profiles`
- List preset voices: `curl http://127.0.0.1:17493/profiles/presets/kokoro`
  (female `af_*`, male `am_*`; also `/chatterbox`, `/qwen`)
- Add a voice (UI at `http://127.0.0.1:17493`, or API):

```bash
curl -X POST http://127.0.0.1:17493/profiles -H "Content-Type: application/json" -d '{
  "name":"<name>","language":"en","voice_type":"preset",
  "preset_engine":"kokoro","preset_voice_id":"<voice_id>","default_engine":"kokoro"
}'
```

> **Engine must match the profile.** `tts.py` reads the profile's
> `default_engine` automatically; direct API callers must send the right `engine`.

---

## 6. The EDL (Edit Decision List)

`render.py` is driven by a single JSON file:

```json
{
  "sources": {
    "a": "/abs/path/clip_a.mp4",
    "b": "/abs/path/clip_b.mp4"
  },
  "ranges": [
    { "source": "a", "start": 0.0, "end": 10.0, "beat": "intro" },
    { "source": "b", "start": 0.0, "end": 20.0, "beat": "main" }
  ],
  "grade": "eq=contrast=1.07:saturation=1.06:gamma=0.99,unsharp=3:3:0.4",
  "overlays": [
    { "file": "/abs/path/overlay.mov", "start_in_output": 10.0, "duration": 20.0 }
  ]
}
```

- **`sources`** — named input files.
- **`ranges`** — ordered cuts (`source`, `start`, `end`); concatenated in order.
- **`grade`** — an ffmpeg filter string applied to the program (or `"auto"`).
- **`overlays`** — alpha `.mov` overlays placed at `start_in_output` for `duration`.

### Rendering

```bash
cd video-use
uv run python helpers/render.py <edl.json> -o <out.mp4> [flags]
```

| Flag | Effect |
|------|--------|
| `--build-subtitles` | Build `master.srt` from transcripts + EDL offsets, then burn it. |
| `--no-subtitles` | Skip subtitles even if referenced. |
| `--no-loudnorm` | Skip audio normalization (default on: −14 LUFS, −1 dBTP, LRA 11). |
| `--preview` | 1080p / CRF 22 — fast QC. |
| `--draft` | 720p / ultrafast — cut-point check only. |

Subtitle style (font, size, position, outline) lives in `SUB_FORCE_STYLE`
inside `render.py`.

---

## 7. Overlays — the 4-engine animation-slot system

Animation overlays are **not tied to one engine**. video-use defines four
interchangeable engines and you pick the best one **per animation** (a "slot"),
never defaulting to any single one:

| Engine | Best for | Stack |
|--------|----------|-------|
| **HyperFrames** | Browser-native motion: product/UI motion, web-to-video or mockup-to-video, kinetic typography, data-driven UI states, deterministic frame capture + lint/validate/render checks. | HTML/CSS/GSAP, Node 22+ |
| **Remotion** | React/CSS compositions with component state, reusable primitives, or an existing Remotion brand system. | React |
| **Manim** | Mathematical / diagrammatic motion, graphs, geometry, formula animation. | Python |
| **PIL** | Static or simple frame-built overlays, lower-thirds, badges, image compositing. | Python |

Hybrids are allowed (e.g. a PIL background with a Remotion or HyperFrames layer
on top).

**How slots run:**

- **One sub-agent per animation, spawned in parallel** via the `Agent` tool
  (Hard Rule #10 — never sequential). Total wall time ≈ the slowest slot.
- Each slot is **self-contained in its own directory under the project**
  (`<project>/slots/<animation>/`) — **not** the shared `remotion-video/` repo and
  **not** the video-use repo root. The engine is installed **lazily on first use**,
  never globally:
  - HyperFrames → `npx --yes hyperframes …` inside the slot dir.
  - Remotion → `npx create-video@latest` (or a project-local install) in the slot dir.
  - Manim → the `skills/manim-video` sub-skill.
  - PIL → already available via `video-use` deps.
- Each slot renders to a clip/overlay, then `render.py` composites it through the
  EDL `overlays` field.

**Transparent export — Remotion example** (Remotion → PNG sequence → ffmpeg
ProRes 4444 alpha; direct ProRes export in v4.0.469 drops the alpha):

```bash
# inside the Remotion slot directory
npx remotion render <Composition> out/frames/element-%03d.png --image-format=png --sequence
"$(scoop prefix ffmpeg)/bin/ffmpeg" -framerate 30 -i out/frames/element-%03d.png \
  -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le out/overlay.mov
```

For overlays rendered on a black background, key it out with `lumakey` at
composite time instead of exporting alpha.

---

## 8. End-to-end flow

```bash
cd "D:/Desktop-D/My Works"
export PATH="$HOME/scoop/shims:$PATH"            # ffmpeg
# voicebox running:  (cd voicebox && docker compose up -d)
cd video-use

# 1. Voiceover (TTS) — narration in script.txt
uv run python helpers/tts.py --text-file script.txt -o <proj>/edit/vo.wav --profile <profile_id>

# 2. Mux footage + voiceover (delay/pad to taste, peak-safe limiter, no boost)
ffmpeg -y -i <footage.mp4> -i <proj>/edit/vo.wav \
  -filter_complex "[1:a]aresample=44100,highpass=f=70,adelay=500,apad,atrim=0:<dur>,alimiter=limit=0.95[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k -ar 44100 -ac 1 <proj>/edit/<clip>.mp4

# 3. Transcribe for subtitle timing (faster-whisper)
rm -f <proj>/edit/transcripts/<clip>.json
uv run python helpers/transcribe.py <proj>/edit/<clip>.mp4 --edit-dir <proj>/edit --language en

# 4. Composite: subtitles + overlays (defer loudness to master)
uv run python helpers/render.py <proj>/edit/edl.json -o <proj>/_composite.mp4 --build-subtitles --no-loudnorm

# 5. Master: 2-pass linear loudnorm + limiter + mono + tv-range + faststart
m=$(ffmpeg -i <proj>/_composite.mp4 -af "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1)
# parse measured_I / measured_TP / measured_LRA / measured_thresh from $m, then:
ffmpeg -y -i <proj>/_composite.mp4 -vf "scale=in_range=pc:out_range=tv" \
  -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p -color_range tv -crf 19 \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=…:measured_TP=…:measured_LRA=…:measured_thresh=…:linear=true,alimiter=limit=0.94" \
  -ac 1 -c:a aac -ar 44100 -b:a 192k -movflags +faststart <out.mp4>
```

---

## 9. Audio mastering notes

- **Use a clean neural voice.** Kokoro (voicebox) is artifact-free, so **no
  post-filtering is needed** — keep the chain minimal. Aggressive de-essing /
  HF taming only dulls a clean voice.
- **Two-pass *linear* loudnorm**, not single-pass. Single-pass applies
  time-varying gain and can pump/distort sustained passages. Linear mode
  (measure first, then apply one static gain) is clean. Target −14 LUFS,
  −1 dBTP, LRA 11.
- **No volume boosts before normalization** — boosting then normalizing clips.
- **Mono** (`-ac 1`) for a single voiceover; avoids phantom "double audio".
- **tv-range + faststart** so it plays correctly in browsers and Windows player.
- **Verify by spectrogram:**
  `ffmpeg -i x.mp4 -lavfi showspectrumpic=s=1600x500:legend=1 spec.png`.
  Continuous bright HF wash = buzz; full-height vertical lines in quiet gaps = crackle.

---

## 10. Troubleshooting

| Symptom | Fix |
|---------|-----|
| voicebox `/generate` → `400 only supports engine 'X'` | Request `engine` must match the profile's engine. `tts.py` handles it; direct API callers send the profile's `default_engine`. |
| voicebox gen fails: `Permission denied: …/.cache/huggingface/hub` | Named HF cache volume owned by root. Fix: `docker compose exec -u root voicebox sh -c 'chown -R voicebox:voicebox /home/voicebox/.cache'`. Persists across restarts. |
| voicebox build fails: `JSON does not support trailing commas` | Upstream Dockerfile bug stripping workspaces. The local `Dockerfile` is patched to rewrite `package.json` via `bun -e`. |
| voicebox `/transcribe` has no timestamps | Expected — returns `{text, duration}` only. **Use faster-whisper for STT.** |
| Docker Desktop won't start (inference socket bug) | Set `EnableInference:false` in `%APPDATA%/Docker/settings-store.json`; clear stale socket dirs under `%LOCALAPPDATA%/Docker/run`. |
| Subtitle filter fails on Windows (exit 4294967294) | Backslashes parsed as escapes — `render.py` converts the SRT path to forward slashes and escapes the colon. |
| faster-whisper symlink warning on Windows | Harmless. Silence with `HF_HUB_DISABLE_SYMLINKS_WARNING=1` or enable Developer Mode. |

---

## 11. Quick reference

```bash
# Start TTS server
cd voicebox && docker compose up -d            # http://127.0.0.1:17493

# Transcribe  (STT, local, no server)
cd video-use && uv run python helpers/transcribe.py <video> --edit-dir <dir> --language en

# Pack transcripts → phrase-level markdown
uv run python helpers/pack_transcripts.py --edit-dir <dir>

# Voiceover   (TTS)
uv run python helpers/tts.py --text-file script.txt -o vo.wav --profile <id>

# Drill-down view (filmstrip + waveform)
uv run python helpers/timeline_view.py <video> <start> <end> -o view.png

# Render from EDL
uv run python helpers/render.py <edl.json> -o out.mp4 --build-subtitles

# List voices / profiles
curl http://127.0.0.1:17493/profiles
curl http://127.0.0.1:17493/profiles/presets/kokoro
```

**Stack:** faster-whisper (STT) · video-use (edit) · animation slots —
HyperFrames / Remotion / Manim / PIL (overlays) · voicebox (TTS) ·
ffmpeg (master). 100% local.
```
video-use internals: SKILL.md (brain) + helpers/ (hands) + ffmpeg (engine).
```
