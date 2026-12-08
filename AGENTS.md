# Instructions for coding agents

Project: Lampa Ambilight. Documentation language: Russian; code identifiers in English. Repository is the source of truth, not chat memory.

## Start here

1. Read [README.md](README.md), [docs/status.md](docs/status.md) and [docs/architecture.md](docs/architecture.md).
2. Read [docs/hardware-power.md](docs/hardware-power.md) before changing hardware assumptions and [docs/lighting-modes.md](docs/lighting-modes.md) before changing automation scope.
3. Inspect the actual relevant source before editing; check git status/history. Do not rely on an earlier agent's description alone.

## Current priority

The current diagnostic is dual-video-v042.js (v0.4.2, second hidden decoder; the displayed video is never touched). Also pending: contrast-v036.js on SDR 1080p content. Await actual LG test results; do not claim image quality is preserved until visually verified. Target 15 FPS. Do not start production bridge or decorative modes ahead of that gate unless the owner explicitly requests it.

## Engineering rules

- Preserve playback quality above capture FPS. No root, external capture hardware or server decode in the preferred path.
- Keep diagnostic releases separately named so earlier tests remain reproducible. Do not overwrite known working versions. GitHub Pages serves root files; keep version-specific install URLs working.
- Keep browser compatibility conservative (older webOS JavaScript/WebGL). No assumptions about WebCodecs, modern browser APIs or DRM support.
- Test syntax with node --check when Node is available. Actual LG behavior requires the owner's test; report what was and was not tested. No fabricated results.
- Maintain documentation/status and changelog in the same change as meaningful engineering decisions. Record owner observations separately from hypotheses and pending work.
- Do not silently change approved hardware or expand project scope. Exact decorative presets and schedule settings are intentionally undecided.
- No secrets, private network addresses, credentials or copyrighted media in this public repository. Use placeholders and local configuration for future bridge.
- Avoid unrelated refactors; keep changes reviewable and reversible. Do not alter license or deployment settings without explicit request.

When handing off, state the version, commit, test instructions, observed limitations and next step. Update docs/status.md so a fresh chat can resume without historical chat access.
