# Lampa Ambilight

Experimental HTML5 video capture diagnostic for Lampa on LG webOS. Version 0.1.0.

## Installation

Enable GitHub Pages in Settings → Pages → Deploy from a branch → main → / (root). Add the following extension URL in Lampa and restart the app:

https://yannaev.github.io/lampa-ambilight/ambilight.js

## Diagnostics

Play a non-DRM video with a bright scene. The panel displays a 64×36 preview at approximately 4 FPS.

- NO VIDEO: no HTML5 video element is visible to the plugin.
- WAITING FOR FRAME: video exists but is not ready.
- CAPTURE OK: readable non-black pixels; verify that the preview follows the actual video.
- BLACK FRAME: try a bright scene; hardware video overlays may prevent capture.
- SecurityError: canvas access is blocked, commonly by cross-origin restrictions.

The panel is intentionally visible even outside playback. Disable/remove the extension and restart Lampa to remove it.

This prototype does not transmit images, connect to WLED, or require root. Actual LG compatibility is unverified. A future bridge could send local color data to WLED via DDP if capture succeeds.

MIT license.
