# Attribution & Third-Party Licenses

This repository assembles a local, end-to-end video-production pipeline. It
includes and builds on the open-source projects below. **Each retains its
original license**, and the upstream `LICENSE` files are preserved in their
respective directories.

Pipeline integration, documentation, configuration, the EDL workflow, and the
overlay components are original work by the repository owner (main contributor).

---

## Vendored (source included in this repo)

### `video-use/` — conversation-driven video editor
- © 2026 **Browser Use** — **MIT License** (see `video-use/LICENSE`)
- Local modifications:
  - `helpers/transcribe.py` — re-pointed STT to local **faster-whisper**
    (word-level timestamps).
  - `helpers/tts.py` — **new**, voiceover via the local **voicebox** server.

### `voicebox/` — local neural TTS server
- © 2026 **Voicebox Contributors** — **MIT License** (see `voicebox/LICENSE`)
- Local modification:
  - `Dockerfile` — fixed an upstream workspace-strip bug that produced invalid
    JSON (rewrites `package.json` cleanly via `bun -e`).

### `remotion-video/` — motion-graphics overlay project
- Original work in this repository. Built **on** the Remotion framework, which
  is installed as an npm dependency (not vendored — see below).

---

## Used as dependencies (NOT vendored — installed separately)

| Project | License | Link |
|---------|---------|------|
| **Remotion** | Remotion License — free for individuals & small teams; **review terms for commercial / larger-org use** | https://www.remotion.dev |
| **faster-whisper** | MIT | https://github.com/SYSTRAN/faster-whisper |
| **Kokoro** (voicebox voices) | Apache-2.0 | https://github.com/hexgrad/kokoro |
| **HyperFrames** (optional animation slot) | see upstream | https://github.com/heygen-com/hyperframes |
| **Manim** (optional animation slot) | MIT | https://www.manim.community |
| **ffmpeg** | LGPL / GPL | https://ffmpeg.org |

> **Note on Remotion:** Remotion is *not* MIT. It is free for individuals and
> small companies, but commercial use by larger organizations requires a
> license. If you use this stack commercially, review Remotion's terms.

All trademarks and copyrights belong to their respective owners.
