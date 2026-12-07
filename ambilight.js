/* Lampa Ambilight POC v0.2.0 | MIT */
(function () {
    'use strict';
    if (window.__lampaAmbilightPOC) return;
    window.__lampaAmbilightPOC = true;
    function start() {
        var W = 64, H = 36;
        var panel = document.createElement('div');
        panel.style.cssText = 'position:fixed;top:15px;right:15px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:2px solid #fff;font:16px sans-serif;pointer-events:none;max-width:500px;';
        document.body.appendChild(panel);
        function line(text) {
            var el = document.createElement('div');
            el.textContent = text;
            panel.appendChild(el);
            return el;
        }
        function preview() {
            var c = document.createElement('canvas');
            c.width = W; c.height = H;
            c.style.cssText = 'display:block;width:192px;height:108px;margin:4px 0;';
            panel.appendChild(c);
            return c;
        }
        function report(el, text, color) {
            el.textContent = text;
            el.style.color = color || '#fff';
        }
        line('Ambilight POC v0.2.0');
        var info = line('Waiting for video');
        var s2 = line('Canvas 2D: pending');
        var c2 = preview(), ctx = c2.getContext('2d');
        var sg = line('WebGL: pending');
        var cg = preview(), gl = null, texture = null;
        var sc = line('WebCodecs: ' + (typeof window.VideoFrame === 'function' ? 'VideoFrame available' : 'VideoFrame unavailable') + ' | Decoder: ' + (typeof window.VideoDecoder === 'function' ? 'yes' : 'no'));
        var sf = line('VideoFrame.copyTo: pending');
        var cf = preview(), fc = cf.getContext('2d');
        var lastVideo = null, busy = false, generation = 0, tick = 0;
        var glFailure = '';
        function classify(data, el, prefix) {
            var max = 0, sum = 0, i;
            for (i = 0; i < data.length; i += 4) {
                max = Math.max(max, data[i], data[i+1], data[i+2]);
                sum += data[i] + data[i+1] + data[i+2];
            }
            report(el, prefix + ': ' + (max > 3 ? 'CAPTURE OK' : 'BLACK FRAME') + ' | avg ' + Math.round(sum / (data.length / 4 * 3)) + ' max ' + max, max > 3 ? '#66ff99' : '#ffcc66');
        }
        function shader(type, source) {
            var s = gl.createShader(type);
            gl.shaderSource(s, source); gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
            return s;
        }
        try {
            gl = cg.getContext('webgl', {alpha:false, preserveDrawingBuffer:true}) || cg.getContext('experimental-webgl', {alpha:false, preserveDrawingBuffer:true});
            if (!gl) throw Error('context unavailable');
            var program = gl.createProgram();
            gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=(p+1.)*0.5;}'));
            gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 uv; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,uv);}'));
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            var buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
            var loc = gl.getAttribLocation(program, 'p');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            texture = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.uniform1i(gl.getUniformLocation(program, 't'), 0);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.viewport(0,0,W,H);
            // Verify rendering with a known 1x1 red texture.
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));
            gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
            var probe = new Uint8Array(4);
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe);
            if (gl.getError() !== gl.NO_ERROR || probe[0] < 200) throw Error('red texture self-test failed');
            report(sg,'WebGL: self-test OK; waiting for video','#66ff99');
        } catch(e) { glFailure = String(e.message || e); gl = null; report(sg,'WebGL: '+glFailure,'#ff6666'); }
        function frameTest(video) {
            if (typeof window.VideoFrame !== 'function') { report(sf,'VideoFrame.copyTo: unavailable','#ffcc66'); return; }
            if (busy) return;
            var frame, gen = generation;
            try {
                frame = new window.VideoFrame(video);
                if (typeof frame.copyTo !== 'function') throw Error('copyTo unavailable');
                var options = {format:'RGBA'};
                var size = frame.allocationSize(options);
                if (size > 32*1024*1024) throw Error('frame too large for diagnostic');
                var bytes = new Uint8Array(size);
                var rect = frame.visibleRect;
                var width = rect ? rect.width : frame.codedWidth;
                var height = rect ? rect.height : frame.codedHeight;
                busy = true;
                frame.copyTo(bytes, options).then(function(layout) {
                    try {
                        if (gen !== generation) return;
                        var image = fc.createImageData(W,H), x,y,p,q;
                        for(y=0;y<H;y++) for(x=0;x<W;x++) {
                            p=layout[0].offset+Math.min(height-1,Math.floor(y*height/H))*layout[0].stride+Math.min(width-1,Math.floor(x*width/W))*4;
                            q=(y*W+x)*4;
                            image.data[q]=bytes[p]; image.data[q+1]=bytes[p+1]; image.data[q+2]=bytes[p+2]; image.data[q+3]=255;
                        }
                        fc.putImageData(image,0,0);
                        classify(image.data,sf,'VideoFrame.copyTo');
                    } catch(e) { if(gen===generation) report(sf,'VideoFrame: '+String(e.message || e),'#ff6666'); }
                    finally { frame.close(); busy=false; }
                },function(e){frame.close();busy=false;if(gen===generation)report(sf,'VideoFrame: '+String(e.name || '')+' '+String(e.message || e),'#ff6666');});
            } catch(e) { if(frame) frame.close(); busy=false;report(sf,'VideoFrame: '+String(e.name || '')+' '+String(e.message || e),'#ff6666'); }
        }
        setInterval(function(){
            var videos=document.querySelectorAll('video'), video=null, i;
            for(i=0;i<videos.length;i++) if(videos[i].readyState>=2 && videos[i].videoWidth>0 && (!video || (!videos[i].paused && video.paused))) video=videos[i];
            if(video!==lastVideo){ generation++; lastVideo=video; c2.width=W; c2.height=H; ctx=c2.getContext('2d'); }
            if(!video){ report(info,'NO READY VIDEO | elements '+videos.length,'#ffcc66'); return; }
            report(info,video.videoWidth+'x'+video.videoHeight+' | t='+video.currentTime.toFixed(1)+'s');
            try {
                if(!ctx) throw Error('context unavailable');
                ctx.drawImage(video,0,0,W,H);
                classify(ctx.getImageData(0,0,W,H).data,s2,'Canvas 2D');
            }catch(e){report(s2,'Canvas 2D: '+String(e.name || '')+' '+String(e.message || e),'#ff6666');}
            if(gl) try{
                if(gl.isContextLost()) throw Error('context lost');
                gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
                gl.bindTexture(gl.TEXTURE_2D,texture);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
                var err=gl.getError();if(err!==gl.NO_ERROR)throw Error('texture upload GL error '+err);
                gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
                var pixels=new Uint8Array(W*H*4);
                gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                err=gl.getError();if(err!==gl.NO_ERROR)throw Error('readback GL error '+err);
                classify(pixels,sg,'WebGL');
            }catch(e){report(sg,'WebGL: '+String(e.name || '')+' '+String(e.message || e),'#ff6666');}
            if(tick++%4===0) frameTest(video);
        },500);
    }
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
