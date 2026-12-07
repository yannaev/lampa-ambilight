/* Lampa Ambilight POC v0.3.2 | MIT */
(function () {
    'use strict';
    if (window.__lampaAmbilightPOC) return;
    window.__lampaAmbilightPOC = true;
    function start() {
        var panel=document.createElement('div');
        panel.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:1px solid #aaa;font:16px monospace;pointer-events:none;max-width:90vw;';
        document.body.appendChild(panel);
        function line(t){var e=document.createElement('div');e.textContent=t;panel.appendChild(e);return e;}
        line('Ambilight isolation v0.3.2');
        var status=line('Waiting for playing video'), metrics=line(''), geometry=line('');
        var log=document.createElement('pre');log.style.cssText='font:inherit;margin:5px 0;white-space:pre-wrap;';panel.appendChild(log);
        var stages=[
            {name:'0 BASELINE',sec:15,mode:'none'},
            {name:'A CONTEXT ONLY',sec:15,mode:'context'},
            {name:'B SINGLE UPLOAD',sec:15,mode:'upload'},
            {name:'B2 SINGLE READBACK',sec:15,mode:'once'},
            {name:'C 1 FPS',sec:15,mode:'capture',fps:1},
            {name:'D 5 FPS',sec:15,mode:'capture',fps:5},
            {name:'E 15 FPS',sec:15,mode:'capture',fps:15},
            {name:'F RELEASE',sec:25,mode:'release'}
        ];
        var canvas=null,gl=null,resources=[],video=null,src='',index=-1,t0=0,due=0,count=0,max=0,sum=0,rows=[],timer=null,stopped=false,pixels=new Uint8Array(64*36*4),baseGeometry='';
        var stableSince=0, interruptedAt=0, lastMedia=-1;
        var now=window.performance&&performance.now?function(){return performance.now();}:function(){return Date.now();};
        function release(){
            if(gl){
                try{
                    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
                    gl.bindTexture(gl.TEXTURE_2D,null);
                    gl.bindBuffer(gl.ARRAY_BUFFER,null);
                    gl.useProgram(null);
                    for(var i=resources.length-1;i>=0;i--)gl[resources[i][0]](resources[i][1]);
                    var ext=gl.getExtension('WEBGL_lose_context');
                    if(ext){ext.loseContext();} 
                    else {if(canvas){canvas.width=1;canvas.height=1;}}
                    var result=ext?'context loss requested':'resources deleted; context loss unavailable';
                    gl=null;canvas=null;resources=[];return result;
                }catch(e){gl=null;canvas=null;resources=[];return 'release error: '+e.message;}
            }
            return 'no active context';
        }
        function track(method,obj){if(!obj)throw Error('resource allocation failed');resources.push([method,obj]);return obj;}
        function create(){
            canvas=document.createElement('canvas');canvas.width=64;canvas.height=36;
            // Deliberately detached: no canvas in DOM, no preview and no player CSS changes.
            gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:false})||canvas.getContext('experimental-webgl',{alpha:false,preserveDrawingBuffer:false});
            if(!gl)throw Error('WebGL unavailable');
        }
        var tex=null,fb=null,program=null;
        function texture(){
            var t=track('deleteTexture',gl.createTexture());gl.bindTexture(gl.TEXTURE_2D,t);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
        }
        function setup(){
            if(program)return;
            function shader(type,source){var s=track('deleteShader',gl.createShader(type));gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
            program=track('deleteProgram',gl.createProgram());
            gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=(p+1.)*0.5;}'));
            gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 uv; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,uv);}'));
            gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            var b=track('deleteBuffer',gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
            var loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
            var target=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,64,36,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
            fb=track('deleteFramebuffer',gl.createFramebuffer());gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
            if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO incomplete');
            gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(gl.getUniformLocation(program,'t'),0);gl.viewport(0,0,64,36);
        }
        function upload(){
            if(!tex)tex=texture();
            gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
            var e=gl.getError();if(e!==gl.NO_ERROR)throw Error('upload GL '+e);
        }
        function capture(){
            var t=now();upload();setup();
            gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,64,36,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            var e=gl.getError();if(e!==gl.NO_ERROR)throw Error('readback GL '+e);
            for(var i=0;i<pixels.length;i+=4)max=Math.max(max,pixels[i],pixels[i+1],pixels[i+2]);
            count++;sum+=now()-t;
        }
        function geom(v){var r=v.getBoundingClientRect(),s=window.getComputedStyle(v);return v.videoWidth+'x'+v.videoHeight+' | box '+Math.round(r.width)+'x'+Math.round(r.height)+' | fit '+(s.objectFit||'?');}
        function enter(){
            index++;if(index>=stages.length){stop('COMPLETE - photograph results');return;}
            var s=stages[index];count=0;max=0;sum=0;metrics.textContent='';
            status.textContent=s.name;
            if(s.mode==='context')create();
            if(s.mode==='upload'){upload();count=1;metrics.textContent='One texture upload; no readback';}
            if(s.mode==='once')capture();
            if(s.mode==='release'){metrics.textContent=release();tex=fb=program=null;}
            t0=now();due=t0;
        }
        function stop(reason){stopped=true;clearTimeout(timer);var r=release();status.textContent=reason;metrics.textContent='Capture stopped | '+r;}
        function tick(){
            if(stopped)return;
            timer=setTimeout(tick,20);
            var vs=document.querySelectorAll('video'),v=null;
            for(var i=0;i<vs.length;i++)if(!vs[i].paused&&!vs[i].ended&&!vs[i].seeking&&vs[i].readyState>=2&&vs[i].videoWidth>0){v=vs[i];break;}
            if(!v || v.readyState<3){
                stableSince=0; lastMedia=-1;
                if(index>=0 && !interruptedAt) interruptedAt=now();
                status.textContent='WAITING - playback paused or buffering';
                return;
            }
            var currentSrc=v.currentSrc||v.src||'';
            if(index>=0&&(v!==video||currentSrc!==src)){
                release();tex=fb=program=null;index=-1;rows=[];log.textContent='';stableSince=0;interruptedAt=0;lastMedia=-1;
            }
            if(!stableSince){stableSince=now();lastMedia=v.currentTime;}
            if(now()-stableSince<3000 || (index<0 && v.currentTime-lastMedia<1)){
                status.textContent='WAITING - stable playback (3s)';return;
            }
            if(interruptedAt){var gap=now()-interruptedAt;t0+=gap;due=now();interruptedAt=0;}
            try{
                if(index<0){video=v;src=v.currentSrc||v.src||'';baseGeometry=geom(v);enter();}
                if(stopped)return;
                var s=stages[index],t=now(),elapsed=t-t0;
                if(elapsed>=s.sec*1000){
                    rows.push(s.name+' | n='+count+' max='+max+(sum?' avg='+(sum/count).toFixed(1)+'ms':'')+' | '+(geom(v)===baseGeometry?'geometry same':'GEOMETRY CHANGED'));
                    log.textContent=rows.join('\n');enter();return;
                }
                status.textContent=s.name+' | '+Math.ceil(s.sec-elapsed/1000)+'s';
                geometry.textContent=geom(v)+(geom(v)===baseGeometry?'':' [CHANGED]');
                if(s.mode==='capture'&&t>=due){due=t+1000/s.fps;capture();metrics.textContent='n='+count+' | max RGB '+max+' | avg '+(sum/count).toFixed(1)+'ms';}
                if(s.mode==='once')metrics.textContent='Single capture | max RGB '+max+' | '+sum.toFixed(1)+'ms';
            }catch(e){stop('ERROR: '+String(e.message||e));}
        }
        window.addEventListener('pagehide',function(){stop('PAGE HIDDEN');});
        tick();
    }
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
