/* Lampa Ambilight POC v0.1.0 | MIT */
(function () {
    'use strict';
    if (window.__lampaAmbilightPOC) return;
    window.__lampaAmbilightPOC = true;
    function start() {
        var panel = document.createElement('div');
        panel.style.cssText = 'position:fixed;top:20px;right:20px;z-index:2147483647;background:#111;color:#fff;padding:12px;border:2px solid #fff;font:16px sans-serif;pointer-events:none;max-width:380px;';
        var status = document.createElement('div');
        var detail = document.createElement('div');
        var canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 36;
        canvas.style.cssText = 'display:block;width:256px;height:144px;margin-top:8px;image-rendering:pixelated;';
        panel.appendChild(status);
        panel.appendChild(detail);
        panel.appendChild(canvas);
        document.body.appendChild(panel);
        var ctx = canvas.getContext('2d');
        var lastVideo = null;
        var frames = 0;
        var started = Date.now();
        function show(message, info, color) {
            status.textContent = 'Ambilight POC: ' + message;
            status.style.color = color || '#fff';
            detail.textContent = info || '';
        }
        show('LOADED', 'Waiting for HTML5 video');
        if (!ctx) { show('NO CANVAS', '2D context unavailable', '#ff6666'); return; }
        setInterval(function () {
            var videos = document.querySelectorAll('video');
            var video = null;
            var i;
            for (i = 0; i < videos.length; i++) {
                if (videos[i].readyState >= 2 && videos[i].videoWidth > 0) {
                    if (!video || (!videos[i].paused && video.paused)) video = videos[i];
                }
            }
            if (!video) {
                canvas.style.display = 'none';
                show(videos.length ? 'WAITING FOR FRAME' : 'NO VIDEO', 'Video elements: ' + videos.length, '#ffcc66');
                return;
            }
            canvas.style.display = 'block';
            if (video !== lastVideo) {
                canvas.width = 64;
                canvas.height = 36;
                lastVideo = video;
                frames = 0;
                started = Date.now();
            }
            try {
                ctx.drawImage(video, 0, 0, 64, 36);
                var pixels = ctx.getImageData(0, 0, 64, 36).data;
                var sum = 0, max = 0;
                for (i = 0; i < pixels.length; i += 4) {
                    sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
                    max = Math.max(max, pixels[i], pixels[i + 1], pixels[i + 2]);
                }
                frames++;
                var mean = Math.round(sum / (64 * 36 * 3));
                var fps = (frames * 1000 / Math.max(1, Date.now() - started)).toFixed(1);
                show(max > 3 ? 'CAPTURE OK' : 'BLACK FRAME',
                    video.videoWidth + 'x' + video.videoHeight + ' | RGB avg ' + mean + ' | ' + fps + ' FPS',
                    max > 3 ? '#66ff99' : '#ffcc66');
            } catch (error) {
                show(error.name || 'CAPTURE ERROR', String(error.message || error), '#ff6666');
                canvas.style.display = 'none';
            }
        }, 250);
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
