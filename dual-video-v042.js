/* Lampa Ambilight v0.4.2 DUAL VIDEO | MIT */
/*
 * Hypothesis under test: pixel access switches the *displayed* video out of the
 * hardware video path, which changes contrast irreversibly for that player.
 * Here the displayed <video> is never touched (no CSS, no upload, no captureStream).
 * A second, detached, muted <video> decodes the same HTTP source, is kept in sync
 * by currentTime, and only that element is uploaded with texImage2D.
 * Main risk: only one hardware decoder -> main playback may stall/blacken.
 */
(function () {
    'use strict';
    if (window.__ambilightDualVideo042) return;
    window.__ambilightDualVideo042 = true;

    function start() {
        var panel = document.createElement('div');
        panel.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:1px solid #aaa;font:16px monospace;pointer-events:none;max-width:90vw;';
        document.body.appendChild(panel);
        function line(t) { var e = document.createElement('div'); e.textContent = t; panel.appendChild(e); return e; }
        line('Ambilight v0.4.2 DUAL VIDEO');
        var status = line('Waiting for playing video'), mainLine = line(''), mirrorLine = line(''), live = line(''), sourceLine = line('');
        // 64x36 thumbnail of what the capture actually reads, to compare with the film by eye.
        var thumb = document.createElement('canvas'); thumb.width = 64; thumb.height = 36;
        thumb.style.cssText = 'display:block;width:192px;height:108px;margin:4px 0;background:#000;border:1px solid #555;';
        panel.appendChild(thumb);
        var thumbCtx = null, thumbData = null;
        try { thumbCtx = thumb.getContext('2d'); thumbData = thumbCtx.createImageData(64, 36); } catch (e) { thumbCtx = null; }
        var log = document.createElement('pre'); log.style.cssText = 'font:inherit;margin:5px 0;white-space:pre-wrap;'; panel.appendChild(log);

        var stages = [
            { name: '0 BASELINE', sec: 10, mode: 'none' },
            { name: 'A SECOND DECODER', sec: 20, mode: 'mirror' },
            { name: 'B MIRROR CAPTURE 5 FPS', sec: 15, mode: 'capture', fps: 5 },
            { name: 'C MIRROR CAPTURE 15 FPS', sec: 30, mode: 'capture', fps: 15 },
            { name: 'F RELEASE', sec: 10, mode: 'release' }
        ];
        var now = window.performance && performance.now ? function () { return performance.now(); } : function () { return Date.now(); };
        function err(e) { return String(e && e.message || e).slice(0, 120); }

        var main = null, src = '', mirror = null, mirrorGen = 0, mirrorError = '', mirrorNote = '', mirrorWaits = 0;
        var index = -1, t0 = 0, due = 0, lastTick = 0, timer = null, ended = false, rows = [], stats = null, stableSince = 0;
        var lastMainTime = -1, lastMainAdvance = 0, stallSince = 0;
        var seekStart = 0, seekCost = 500, lastResync = -1e9, lastSyncCheck = 0, playPending = false, totalResyncs = 0;
        var canvas = null, gl = null, resources = [], fb = null, videoTex = null, captureError = '';
        var pixels = new Uint8Array(64 * 36 * 4), prevPixels = new Uint8Array(64 * 36 * 4), hasPrev = false;
        var thumbAt = 0, displayAt = 0, qualityStart = null, mirrorQualityStart = null;

        function newStats() {
            return { count: 0, sum: 0, samples: [], peak: 0, meanSum: 0, lit: 0, changed: 0, wait: 0,
                driftSum: 0, driftN: 0, driftMax: 0, resyncs: 0, mainWaits: 0, mainAdvance: 0, wall: 0, note: '' };
        }

        function sourceInfo(v) {
            var raw = v.currentSrc || v.src || '', a = document.createElement('a'); a.href = raw;
            var m = (a.pathname || '').match(/\.(m3u8|mpd|mp4|mkv|ts|webm)$/i);
            return 'Source: ' + (raw ? (/^blob:|^data:/i.test(raw) ? raw.split(':')[0] + ': (opaque)' : a.protocol + '//' + a.hostname + (a.port ? ':' + a.port : '') + ' | ' + (m ? m[1] : 'unknown format') + ' | query ' + (a.search ? 'yes' : 'no')) : 'empty') + ' | srcObject ' + (v.srcObject ? 'yes' : 'no');
        }
        function quality(v) {
            try {
                if (v.getVideoPlaybackQuality) { var q = v.getVideoPlaybackQuality(); if (typeof q.totalVideoFrames === 'number' && typeof q.droppedVideoFrames === 'number' && q.totalVideoFrames > 0) return { total: q.totalVideoFrames, drop: q.droppedVideoFrames }; }
                if (typeof v.webkitDecodedFrameCount === 'number' && v.webkitDecodedFrameCount > 0 && typeof v.webkitDroppedFrameCount === 'number') return { total: v.webkitDecodedFrameCount, drop: v.webkitDroppedFrameCount };
            } catch (e) {}
            return null;
        }
        function dropDelta(v, start) {
            var q = v ? quality(v) : null;
            return q && start && q.total >= start.total && q.drop >= start.drop ? (q.drop - start.drop) + '/' + (q.total - start.total) : 'n/a';
        }

        /* ---------- second decoder ---------- */
        function createMirror() {
            if (main.srcObject) throw Error('srcObject source - cannot duplicate');
            var raw = main.currentSrc || main.src || '';
            if (!/^https?:/i.test(raw)) throw Error((raw ? raw.split(':')[0] : 'empty') + ' source - cannot duplicate (blob/MSE)');
            var m = document.createElement('video'), gen = ++mirrorGen;
            m.muted = true; m.defaultMuted = true; m.volume = 0;
            m.setAttribute('muted', ''); m.setAttribute('playsinline', '');
            m.preload = 'auto';
            var co = main.getAttribute('crossorigin'); if (co !== null) m.setAttribute('crossorigin', co);
            m.addEventListener('error', function () { if (gen !== mirrorGen) return; mirrorError = 'mirror error' + (m.error ? ' code ' + m.error.code : ''); });
            m.addEventListener('seeked', function () { if (gen !== mirrorGen || !seekStart) return; seekCost = seekCost * 0.5 + (now() - seekStart) * 0.5; seekStart = 0; });
            m.addEventListener('waiting', function () { if (gen !== mirrorGen) return; mirrorWaits++; });
            // Deliberately detached from the DOM: nothing is composited on screen.
            mirror = m;
            m.src = raw;
            try { m.load(); } catch (e) {}
        }
        function releaseMirror() {
            if (!mirror) return 'no mirror';
            var m = mirror; mirror = null; mirrorGen++; seekStart = 0; playPending = false;
            try { m.pause(); } catch (e) {}
            try { m.removeAttribute('src'); m.load(); } catch (e) { return 'mirror release error: ' + err(e); }
            return 'mirror released';
        }
        function syncMirror(clock) {
            if (!mirror || mirrorError) return;
            try { if (mirror.playbackRate !== main.playbackRate) mirror.playbackRate = main.playbackRate; } catch (e) {}
            if (main.paused) { if (!mirror.paused) { try { mirror.pause(); } catch (e) {} } return; }
            if (mirror.readyState < 1) return;
            if (seekStart) { if (clock - seekStart > 10000) seekStart = 0; else return; }
            if (mirror.paused && !playPending) {
                playPending = true;
                try {
                    var p = mirror.play();
                    if (p && p.then) p.then(function () { playPending = false; }, function (e) { playPending = false; mirrorNote = 'play: ' + err(e); });
                    else playPending = false;
                } catch (e) { playPending = false; mirrorNote = 'play: ' + err(e); }
            }
            if (clock - lastSyncCheck < 500) return;
            lastSyncCheck = clock;
            var ad = Math.abs(main.currentTime - mirror.currentTime);
            if (stats && mirror.readyState >= 2 && !mirror.paused && !mirror.seeking) {
                stats.driftSum += ad; stats.driftN++; if (ad > stats.driftMax) stats.driftMax = ad;
            }
            if (ad > 0.3 && clock - lastResync > 2500) {
                lastResync = clock; seekStart = clock; totalResyncs++; if (stats) stats.resyncs++;
                // Seek ahead by the measured seek cost so the mirror lands near the main position.
                var lead = Math.min(3, Math.max(0.05, seekCost / 1000));
                try { mirror.currentTime = main.currentTime + lead; } catch (e) { seekStart = 0; mirrorNote = 'seek: ' + err(e); }
            }
        }

        /* ---------- WebGL on the mirror only ---------- */
        function track(method, obj) { if (!obj) throw Error('resource allocation failed'); resources.push([method, obj]); return obj; }
        function texture() {
            var t = track('deleteTexture', gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            return t;
        }
        function glInit() {
            canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 36;
            var opts = { alpha: false, antialias: false, preserveDrawingBuffer: false };
            gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
            if (!gl) throw Error('WebGL unavailable');
            function shader(type, source) { var s = track('deleteShader', gl.createShader(type)); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; }
            var program = track('deleteProgram', gl.createProgram());
            gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=(p+1.)*0.5;}'));
            gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 uv; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,uv);}'));
            gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            var b = track('deleteBuffer', gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            var loc = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            var target = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 36, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            fb = track('deleteFramebuffer', gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('FBO incomplete');
            videoTex = texture();
            // No FLIP_Y: texture row 0 = top of video, so readPixels row 0 = top (same order as ImageData).
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.uniform1i(gl.getUniformLocation(program, 't'), 0);
            gl.viewport(0, 0, 64, 36);
        }
        function glRelease() {
            if (!gl) return 'no GL context';
            try {
                gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
                gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.useProgram(null);
                for (var i = resources.length - 1; i >= 0; i--) gl[resources[i][0]](resources[i][1]);
                var ext = gl.getExtension('WEBGL_lose_context');
                if (ext) ext.loseContext(); else if (canvas) { canvas.width = 1; canvas.height = 1; }
                return ext ? 'context loss requested' : 'resources deleted';
            } catch (e) { return 'GL release error: ' + err(e); }
            finally { gl = null; canvas = null; resources = []; fb = null; videoTex = null; }
        }
        function releaseAll() { return glRelease() + '; ' + releaseMirror(); }

        function drawThumb() {
            if (!thumbCtx) return;
            var d = thumbData.data;
            for (var i = 0; i < pixels.length; i += 4) { d[i] = pixels[i]; d[i + 1] = pixels[i + 1]; d[i + 2] = pixels[i + 2]; d[i + 3] = 255; }
            thumbCtx.putImageData(thumbData, 0, 0);
        }
        function capture(clock) {
            if (captureError) return;
            if (!mirror || mirrorError || mirror.readyState < 2 || mirror.seeking || seekStart) { stats.wait++; return; }
            var t = now();
            try {
                if (!gl) glInit();
                gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, videoTex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mirror);
                gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                gl.readPixels(0, 0, 64, 36, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
                var e = gl.getError(); if (e !== gl.NO_ERROR) throw Error('GL error ' + e);
            } catch (ex) { captureError = err(ex); return; }
            var peak = 0, total = 0, diff = 0;
            for (var i = 0; i < pixels.length; i += 4) {
                for (var k = 0; k < 3; k++) {
                    var val = pixels[i + k]; if (val > peak) peak = val; total += val;
                    if (hasPrev) diff += Math.abs(val - prevPixels[i + k]);
                }
            }
            var n = 64 * 36 * 3;
            if (peak > stats.peak) stats.peak = peak;
            if (peak > 8) stats.lit++;
            if (hasPrev && diff / n > 0.5) stats.changed++;
            prevPixels.set(pixels); hasPrev = true;
            stats.meanSum += total / n;
            var ms = now() - t; stats.count++; stats.sum += ms; stats.samples.push(ms);
            if (clock - thumbAt >= 500) { thumbAt = clock; drawThumb(); }
        }

        /* ---------- reporting ---------- */
        function ratio() { return stats && stats.wall > 0 ? (stats.mainAdvance * 1000 / stats.wall).toFixed(2) : 'n/a'; }
        function p95(list) { if (!list.length) return 0; var s = list.slice().sort(function (a, b) { return a - b; }); return s[Math.max(0, Math.ceil(s.length * 0.95) - 1)]; }
        function mirrorText() {
            if (!mirror) return mirrorError || mirrorNote || 'Mirror: none';
            var d = main.currentTime - mirror.currentTime;
            return 'Mirror rs ' + mirror.readyState + ' ' + mirror.videoWidth + 'x' + mirror.videoHeight + ' | drift ' + d.toFixed(2) + 's | resyncs ' + totalResyncs + ' | seek ~' + Math.round(seekCost) + 'ms | waits ' + mirrorWaits + (mirrorError ? ' | ' + mirrorError : '') + (mirrorNote ? ' | ' + mirrorNote : '');
        }
        function row(s, elapsed) {
            var parts = [s.name, 'main x' + ratio() + ' waits ' + stats.mainWaits + ' drops ' + dropDelta(main, qualityStart)];
            if (s.mode === 'mirror' || s.mode === 'capture') {
                parts.push('mirror rs ' + (mirror ? mirror.readyState + ' ' + mirror.videoWidth + 'x' + mirror.videoHeight : '-') +
                    ' drift avg ' + (stats.driftN ? (stats.driftSum / stats.driftN).toFixed(2) : 'n/a') + ' max ' + stats.driftMax.toFixed(2) + 's resyncs ' + stats.resyncs +
                    ' drops ' + dropDelta(mirror, mirrorQualityStart) + (mirrorError ? ' | ' + mirrorError : ''));
            }
            if (s.mode === 'capture') {
                if (stats.count) parts.push((stats.count * 1000 / elapsed).toFixed(1) + ' fps avg ' + (stats.sum / stats.count).toFixed(1) + ' p95 ' + p95(stats.samples).toFixed(1) + 'ms peak ' + stats.peak + ' mean ' + (stats.meanSum / stats.count).toFixed(1) + ' lit ' + stats.lit + '/' + stats.count + ' changed ' + stats.changed + '/' + Math.max(0, stats.count - 1) + ' wait ' + stats.wait);
                else parts.push('no frames, wait ' + stats.wait);
                if (captureError) parts.push('capture error: ' + captureError);
            }
            if (s.mode === 'release') parts.push(stats.note);
            return parts.join(' | ');
        }
        function updateLive(s, elapsed) {
            status.textContent = s.name + ' | ' + Math.ceil((s.sec * 1000 - elapsed) / 1000) + 's';
            mainLine.textContent = 'Main ' + main.videoWidth + 'x' + main.videoHeight + ' | progress x' + ratio() + ' | waits ' + stats.mainWaits + ' | drops ' + dropDelta(main, qualityStart);
            mirrorLine.textContent = mirrorText();
            if (stats.count) live.textContent = 'Capture ' + (stats.count * 1000 / Math.max(1, elapsed)).toFixed(1) + ' FPS | avg ' + (stats.sum / stats.count).toFixed(1) + 'ms | peak ' + stats.peak + ' | lit ' + stats.lit + '/' + stats.count + ' | changed ' + stats.changed + ' | wait ' + stats.wait + (captureError ? ' | ' + captureError : '');
            else live.textContent = s.mode === 'capture' ? 'Capture waiting for mirror frames: ' + stats.wait + (captureError ? ' | ' + captureError : '') : '';
            sourceLine.textContent = sourceInfo(main) + ' | pos ' + main.currentTime.toFixed(1) + 's';
        }

        /* ---------- flow ---------- */
        function onMainWaiting() { if (stats && index >= 1) stats.mainWaits++; }
        function onMainError() { if (!ended) abort('MAIN VIDEO ERROR' + (main && main.error ? ' code ' + main.error.code : '')); }
        function finish(reason) {
            if (ended) return;
            ended = true; clearTimeout(timer);
            var r = releaseAll();
            if (main) { main.removeEventListener('waiting', onMainWaiting); main.removeEventListener('stalled', onMainWaiting); main.removeEventListener('error', onMainError); }
            status.textContent = reason;
            mirrorLine.textContent = r;
        }
        function abort(reason) {
            rows.push((index >= 0 && index < stages.length ? stages[index].name : 'SETUP') + ' | ABORTED: ' + reason + (stats ? ' | main x' + ratio() + ' waits ' + stats.mainWaits : ''));
            log.textContent = rows.join('\n');
            finish('ABORTED: ' + reason);
        }
        function enter() {
            index++;
            if (index >= stages.length) { finish('COMPLETE - restart Lampa before next test'); return; }
            var s = stages[index];
            stats = newStats(); qualityStart = quality(main); hasPrev = false;
            status.textContent = s.name;
            if (s.mode === 'mirror') {
                try { createMirror(); } catch (e) {
                    rows.push(s.name + ' | SKIPPED: ' + err(e)); log.textContent = rows.join('\n');
                    finish('SKIPPED - source cannot be duplicated'); return;
                }
            }
            mirrorQualityStart = (mirror && quality(mirror)) || { total: 0, drop: 0 };
            if (s.mode === 'release') stats.note = releaseAll();
            t0 = due = now();
        }
        function tick() {
            if (ended) return;
            timer = setTimeout(tick, 20);
            var clock = now();
            if (!main) {
                var list = document.querySelectorAll('video');
                for (var i = 0; i < list.length; i++) {
                    if (!list[i].paused && !list[i].ended && list[i].videoWidth > 0 && list[i].readyState >= 3) { main = list[i]; break; }
                }
                if (!main) return;
                src = main.currentSrc || main.src || '';
                main.addEventListener('waiting', onMainWaiting);
                main.addEventListener('stalled', onMainWaiting);
                main.addEventListener('error', onMainError);
                lastMainTime = main.currentTime; lastMainAdvance = clock; lastTick = clock; stableSince = clock;
            }
            if (!document.documentElement.contains(main) || main.ended || (main.currentSrc || main.src || '') !== src) {
                finish('VIDEO ENDED OR CHANGED - results retained'); return;
            }
            var dt = clock - lastTick; lastTick = clock;
            var mt = main.currentTime, advanced = mt - lastMainTime;
            if (advanced !== 0) lastMainAdvance = clock;
            lastMainTime = mt;
            try { syncMirror(clock); } catch (e) { mirrorNote = 'sync: ' + err(e); }

            var playing = !main.paused && !main.seeking && main.readyState >= 3 && clock - lastMainAdvance < 1500;
            if (!playing) {
                if (!main.paused && mirror) {
                    if (!stallSince) stallSince = clock;
                    else if (clock - stallSince > 8000) { abort('MAIN STALLED >8s with second decoder active'); return; }
                } else stallSince = 0;
                t0 += dt; due = clock;
                if (clock - displayAt >= 500) {
                    displayAt = clock;
                    status.textContent = (main.paused ? 'WAITING - paused' : 'WAITING - buffering / stalled') + (index >= 0 && index < stages.length ? ' | ' + stages[index].name : '');
                    if (mirror) mirrorLine.textContent = mirrorText();
                }
                return;
            }
            stallSince = 0;
            if (index < 0) { if (clock - stableSince < 3000) return; enter(); if (ended) return; }
            stats.wall += dt;
            if (advanced > 0 && advanced < 2) stats.mainAdvance += advanced;

            var s = stages[index], elapsed = clock - t0;
            if (elapsed >= s.sec * 1000) { rows.push(row(s, elapsed)); log.textContent = rows.join('\n'); enter(); return; }
            if (s.mode === 'capture' && clock >= due) { due += 1000 / s.fps; if (due < clock) due = clock + 1000 / s.fps; capture(clock); }
            if (clock - displayAt >= 500) { displayAt = clock; updateLive(s, elapsed); }
        }
        window.addEventListener('pagehide', function () { finish('PAGE HIDDEN'); });
        document.addEventListener('visibilitychange', function () { if (document.hidden) finish('PAGE HIDDEN'); });
        tick();
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
