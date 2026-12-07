# Lampa Ambilight

Experimental WebGL video capture and performance benchmark for Lampa on LG webOS. Version 0.3.0.

## Installation

Enable GitHub Pages from main / root. Remove the previous extension, add the following URL in Lampa, and restart:

https://yannaev.github.io/lampa-ambilight/ambilight.js?v=0.3.0

## Benchmark

Play a continuous, bright, moving non-DRM video for about three minutes. The test automatically runs a 10-second baseline without capture, 18 eight-second WebGL capture stages (64×36, 32×18 and 128×72 at 5, 10, 15, 25, 30 and 60 target FPS), and a final 10-second baseline. Playback interruption during a stage resets the benchmark. Capture stops on completion or error.

Each stage reports target/actual capture FPS, mean and p95 processing time in milliseconds, dropped/total playback counter deltas if exposed by the browser, and maximum sampled LED channel intensity. Live metrics include CPU-observed upload, draw, readback and color processing durations. WebGL calls can be asynchronous, so these are not isolated GPU timings. Actual capture FPS may include repeated source frames. The benchmark computes 200 perimeter RGB zones, but does not transmit them. No network bridge or hardware is needed.

Take a photograph of the completed result table. Reload the app to rerun. Disable/remove the extension and restart to remove the panel.

WebGL capture was demonstrated on one LG television with v0.2.0; this benchmark has not yet been validated on that hardware. No claim is made about other webOS versions, DRM content, end-to-end LED latency, or sustained thermal performance.

MIT license.
