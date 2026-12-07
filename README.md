# Lampa Ambilight

Experimental video capture diagnostic for Lampa on LG webOS. Version 0.2.0.

## Installation

Enable GitHub Pages from main / root. Add this extension URL in Lampa and restart:

https://yannaev.github.io/lampa-ambilight/ambilight.js?v=0.2.0

Remove the previous extension URL first. Verify the panel says v0.2.0.

## Diagnostics

Play a bright, moving, non-DRM video. The panel independently tests Canvas 2D, WebGL texture upload/readback, and VideoFrame.copyTo (when supported). WebGL first verifies rendering using a known red texture. VideoDecoder availability is reported but independent decoding is not implemented.

CAPTURE OK means non-black pixels were returned; confirm the preview follows the actual video. BLACK FRAME may indicate hardware overlay restrictions or a dark scene. SecurityError may indicate cross-origin restrictions. Unsupported APIs are reported separately.

Canvas and WebGL run at approximately 2 FPS; VideoFrame is tested every two seconds to limit overhead. No images or telemetry are sent over the network. Remove the extension and restart to stop the diagnostic.

LG hardware compatibility remains unverified. MIT license.
