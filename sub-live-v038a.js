/* Lampa Ambilight POC v0.3.8a SUB LIVE | MIT */
(function () {
    'use strict';
    if (window.__lampaAmbilightSubLive038a) return;
    window.__lampaAmbilightSubLive038a = true;
    function start() {
        var panel=document.createElement('div');
        panel.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:1px solid #aaa;font:16px monospace;pointer-events:none;max-width:90vw;';
        document.body.appendChild(panel);
        function line(t){var e=document.createElement('div');e.textContent=t;panel.appendChild(e);return e;}
        line('Ambilight isolation v0.3.8a SUB LIVE');
        var status=line('Waiting for playing video'), metrics=line(''), geometry=line(''), sourceLine=line('');
 var stream=null, trackInfo='';
 function sourceInfo(v){var raw=v.currentSrc||v.src||'', a=document.createElement('a');a.href=raw;var m=(a.pathname||'').match(/\.(m3u8|mpd|mp4|mkv|ts|webm)$/i);return 'Source: '+(raw?(/^blob:|^data:/i.test(raw)?raw.split(':')[0]+': (opaque)':a.protocol+'//'+a.hostname+(a.port?':'+a.port:'')+' | '+(m?m[1]:'unknown format')+' | query '+(a.search?'yes':'no')):'empty')+' | srcObject '+(v.srcObject?'yes':'no');}
        var log=document.createElement('pre');log.style.cssText='font:inherit;margin:5px 0;white-space:pre-wrap;';panel.appendChild(log);
        var stages=[
{name:'0 BASELINE',sec:10,mode:'none'},
{name:'A ASPECT ONLY',sec:10,mode:'aspect'},
{name:'B SUBIMAGE 5 FPS',sec:10,mode:'capture',fps:5},
{name:'C SUBIMAGE 15 FPS',sec:10,mode:'capture',fps:15},
{name:'F RELEASE KEEP ASPECT',sec:10,mode:'release'}
];
        var canvas=null,gl=null,resources=[],video=null,src='',index=-1,t0=0,due=0,count=0,max=0,sum=0,rows=[],timer=null,stopped=false,pixels=new Uint8Array(64*36*4),baseGeometry='';
        var zones=[], smooth=new Float32Array(600), colors=new Uint8Array(600), samples=[], measuredAt=0,lastDisplay=0,expectedRect=null,intrinsic='',lastGeometry=0,lastMediaAdvance=0,previousMedia=-1,qualityStart=null,finished=false,uploaded=false;
        function buildZones(){
            for(var side=0;side<4;side++){
                var n=side%2?40:60;
                for(var k=0;k<n;k++){
                    var z=[],x0,x1,y0,y1;
                    if(side%2){x0=side===1?56:0;x1=side===1?64:8;y0=Math.floor((1-(k+1)/n)*36);y1=Math.max(y0+1,Math.ceil((1-k/n)*36));}
                    else{x0=Math.floor(k*64/n);x1=Math.max(x0+1,Math.ceil((k+1)*64/n));y0=side===0?32:0;y1=side===0?36:4;}
                    for(var y=Math.max(0,y0);y<Math.min(36,y1);y++)for(var x=Math.max(0,x0);x<Math.min(64,x1);x++)z.push((y*64+x)*4);
                    zones.push(z);
                }
            }
        }
        buildZones();
        function renderLEDs(){
            for(var i=0;i<zones.length;i++){
                var z=zones[i],r=0,g=0,b=0;
                for(var j=0;j<z.length;j++){var p=z[j];r+=pixels[p];g+=pixels[p+1];b+=pixels[p+2];}
                var o=i*3;
                smooth[o]=smooth[o]*.35+.65*r/z.length;smooth[o+1]=smooth[o+1]*.35+.65*g/z.length;smooth[o+2]=smooth[o+2]*.35+.65*b/z.length;
                colors[o]=Math.round(smooth[o]);colors[o+1]=Math.round(smooth[o+1]);colors[o+2]=Math.round(smooth[o+2]);
            }
        }
        function quality(v){
            try{
                if(v.getVideoPlaybackQuality){var q=v.getVideoPlaybackQuality();if(typeof q.totalVideoFrames==='number'&&typeof q.droppedVideoFrames==='number'&&q.totalVideoFrames>0)return {total:q.totalVideoFrames,drop:q.droppedVideoFrames};}
                if(typeof v.webkitDecodedFrameCount==='number'&&v.webkitDecodedFrameCount>0&&typeof v.webkitDroppedFrameCount==='number')return {total:v.webkitDecodedFrameCount,drop:v.webkitDroppedFrameCount};
            }catch(e){}
            return null;
        }
        function dropText(){
            var q=quality(video);return q&&qualityStart&&q.total>qualityStart.total&&q.drop>=qualityStart.drop?(q.drop-qualityStart.drop)+'/'+(q.total-qualityStart.total):'n/a';
        }
        var stableSince=0, interruptedAt=0, lastMedia=-1, savedStyle=null, baselineRect=null, baselineComputed=null, stageRelease='';
        var now=window.performance&&performance.now?function(){return performance.now();}:function(){return Date.now();};
        function release(){
 if(stream){try{stream.getTracks().forEach(function(t){t.stop();});}catch(e){}stream=null;}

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
            gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform1i(gl.getUniformLocation(program,'t'),0);gl.viewport(0,0,64,36);
        }
        function upload(){
            if(!tex){tex=texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,video.videoWidth,video.videoHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,null);checkGL();}
gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);uploaded=true;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,video);
            var e=gl.getError();if(e!==gl.NO_ERROR)throw Error('upload GL '+e);
        }
        var prevPixels=new Uint8Array(pixels.length), hasPrev=false, nonblack=0, changed=0, meanRGB=0, previewAt=0, preview=null, cells=[];
function showPreview(){
 if(!preview){preview=document.createElement('div');preview.style.cssText='display:flex;max-width:320px;height:12px;margin:4px 0;';panel.appendChild(preview);for(var i=0;i<32;i++){var el=document.createElement('span');el.style.cssText='flex:1;';preview.appendChild(el);cells.push(el);}}
 for(var j=0;j<32;j++){var p=Math.floor(j*200/32)*3;cells[j].style.backgroundColor='rgb('+colors[p]+','+colors[p+1]+','+colors[p+2]+')';}
}
function capture(){
            var t=now();upload();setup();
            gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,64,36,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            var e=gl.getError();if(e!==gl.NO_ERROR)throw Error('readback GL '+e);
            var peak=0,diff=0,total=0;
for(var i=0;i<pixels.length;i+=4){peak=Math.max(peak,pixels[i],pixels[i+1],pixels[i+2]);for(var k=0;k<3;k++){total+=pixels[i+k];if(hasPrev)diff+=Math.abs(pixels[i+k]-prevPixels[i+k]);}}
max=Math.max(max,peak);if(peak>8)nonblack++;if(hasPrev&&diff/(64*36*3)>0.5)changed++;prevPixels.set(pixels);hasPrev=true;meanRGB+=total/(64*36*3);
            renderLEDs();count++;var ms=now()-t;sum+=ms;samples.push(ms);if(now()-previewAt>=250){previewAt=now();showPreview();}
        }
        function checkGL(){var e=gl.getError();if(e!==gl.NO_ERROR)throw Error('GL error '+e);}
        function restoreStyle(){
            if(!savedStyle)return;
            var saved=savedStyle;savedStyle=null;
            for(var i=0;i<saved.props.length;i++){
                var p=saved.props[i];
                if(p.value)saved.video.style.setProperty(p.name,p.value,p.priority);
                else saved.video.style.removeProperty(p.name);
            }
        }
        function explicitAspect(){
            if(!baselineRect||!baselineComputed||!video.videoWidth||!video.videoHeight)throw Error('No baseline geometry');
            // Limit this experiment to an untransformed video in a full-screen sized box.
            var rect=video.getBoundingClientRect(), computed=window.getComputedStyle(video);
            if((computed.transform&&computed.transform!=='none')||(baselineComputed.transform&&baselineComputed.transform!=='none'))throw Error('Transformed video; aspect experiment skipped');
            var scale=Math.min(baselineRect.width/video.videoWidth,baselineRect.height/video.videoHeight);
            var w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale);
            if(w<=0||h<=0)throw Error('Invalid target geometry');
            var names=['width','height','min-width','min-height','max-width','max-height','margin-left','margin-top','margin-right','margin-bottom','object-fit'];
            savedStyle={video:video,props:[]};
            for(var i=0;i<names.length;i++)savedStyle.props.push({name:names[i],value:video.style.getPropertyValue(names[i]),priority:video.style.getPropertyPriority(names[i])});
            function set(name,value){video.style.setProperty(name,value,'important');}
            set('width',w+'px');set('height',h+'px');set('min-width','0');set('min-height','0');set('max-width','none');set('max-height','none');set('object-fit','contain');
            // Correct position based on the actual resulting rect, without changing positioning mode.
            var after=video.getBoundingClientRect(), dx=baselineRect.left+(baselineRect.width-w)/2-after.left,dy=baselineRect.top+(baselineRect.height-h)/2-after.top;
            var cs=window.getComputedStyle(video),ml=parseFloat(cs.marginLeft)||0,mt=parseFloat(cs.marginTop)||0;
            set('margin-left',(ml+dx)+'px');set('margin-top',(mt+dy)+'px');
            var finalRect=video.getBoundingClientRect();
            expectedRect={left:baselineRect.left+(baselineRect.width-w)/2,top:baselineRect.top+(baselineRect.height-h)/2,width:w,height:h};intrinsic=video.videoWidth+'x'+video.videoHeight;
            validateGeometry();
            metrics.textContent='Target '+w+'x'+h+' | actual '+Math.round(finalRect.width)+'x'+Math.round(finalRect.height);
        }
        function validateGeometry(){
            if(!expectedRect)return;
            var rr=video.getBoundingClientRect(), er=expectedRect;
            if(Math.abs(rr.width-er.width)>3||Math.abs(rr.height-er.height)>3||Math.abs(rr.left-er.left)>3||Math.abs(rr.top-er.top)>3)throw Error('Aspect geometry mismatch');
        }
        function geom(v){var r=v.getBoundingClientRect(),s=window.getComputedStyle(v);return v.videoWidth+'x'+v.videoHeight+' | box '+Math.round(r.width)+'x'+Math.round(r.height)+' | fit '+(s.objectFit||'?');}
        function enter(){
            index++;
            if(index>=stages.length){finished=true;release();tex=fb=program=null;status.textContent='COMPLETE - aspect retained until video ends';metrics.textContent='Capture stopped. Restart playback to compare baseline.';return;}
            var s=stages[index];count=0;max=0;sum=0;samples=[];qualityStart=quality(video);metrics.textContent='';
            status.textContent=s.name;
            if(s.mode==='aspect')explicitAspect();
            if(s.mode==='context'){validateGeometry();create();upload();metrics.textContent='One alternative video upload completed';}
            if(s.mode==='upload'){validateGeometry();upload();metrics.textContent='One texImage2D(video) completed';}
            if(s.mode==='draw'){validateGeometry();setup();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,64,36,gl.RGBA,gl.UNSIGNED_BYTE,pixels);checkGL();var peak=0;for(var p=0;p<pixels.length;p+=4)peak=Math.max(peak,pixels[p],pixels[p+1],pixels[p+2]);metrics.textContent='One draw/readback | RGB peak '+peak;}
            if(s.mode==='capture'){validateGeometry();if(!gl)create();nonblack=changed=meanRGB=0;hasPrev=false;}
            if(s.mode==='release'){stageRelease=release();tex=fb=program=null;metrics.textContent=stageRelease;}
            measuredAt=t0=due=now();lastDisplay=0;lastGeometry=0;
        }
        function stop(reason,restore){
            stopped=true;clearTimeout(timer);var r=release();tex=fb=program=null;
            if(restore||(!uploaded&&!stream)){restoreStyle();expectedRect=null;}
            status.textContent=reason;metrics.textContent='Capture stopped | '+r+(savedStyle?' | aspect retained; restart playback':'');
        }
        function tick(){
            if(stopped)return;
            timer=setTimeout(tick,10);
            var vs=document.querySelectorAll('video'),v=null;
            for(var i=0;i<vs.length;i++)if(!vs[i].ended&&vs[i].videoWidth>0&&!vs[i].paused){v=vs[i];break;}
            if(!v&&video&&document.documentElement.contains(video)&&!video.ended&&video.currentSrc===src)v=video;
            if(video&&(!document.documentElement.contains(video)||video.ended||(video.currentSrc||video.src||'')!==src||(v&&v!==video))){
                stop('VIDEO ENDED OR CHANGED - reload for new test',true);return;
            }
            if(finished){return;}
            var clock=now();
            if(v&&v.currentTime!==previousMedia){previousMedia=v.currentTime;lastMediaAdvance=clock;}
            if(!v||v.paused||v.seeking||v.readyState<3||clock-lastMediaAdvance>1500){
                stableSince=0;lastMedia=-1;
                if(index>=0&&!interruptedAt)interruptedAt=clock;
                if(clock-lastDisplay>=500){status.textContent='WAITING - paused / buffering';lastDisplay=clock;}
                return;
            }
            if(!stableSince){stableSince=clock;lastMedia=v.currentTime;}
            if(clock-stableSince<3000||(index<0&&v.currentTime-lastMedia<1))return;
            if(interruptedAt){var gap=clock-interruptedAt;t0+=gap;measuredAt+=gap;due=clock;interruptedAt=0;}
            try{
                if(index<0){video=v;src=v.currentSrc||v.src||'';baseGeometry=geom(v);var br=v.getBoundingClientRect();baselineRect={left:br.left,top:br.top,width:br.width,height:br.height};baselineComputed={transform:window.getComputedStyle(v).transform};enter();}
                if(finished||stopped)return;
                var s=stages[index],t=now(),elapsed=t-t0;
                if(t-lastGeometry>=1000){
                    lastGeometry=t;
                    if(savedStyle&&intrinsic!==v.videoWidth+'x'+v.videoHeight){throw Error('Video resolution changed; restart test');}
                    if(savedStyle)validateGeometry();
                    geometry.textContent=geom(v);sourceLine.textContent=sourceInfo(v)+' | pos '+v.currentTime.toFixed(1)+'s';
                }
                if(elapsed>=s.sec*1000){
                    var sorted=samples.slice().sort(function(a,b){return a-b;});
                    rows.push(s.name+' | '+(count? (count*1000/elapsed).toFixed(1)+' fps avg '+(sum/count).toFixed(1)+' p95 '+sorted[Math.ceil(count*.95)-1].toFixed(1)+'ms max '+max+' meanRGB '+(meanRGB/count).toFixed(1)+' lit '+nonblack+'/'+count+' changed '+changed+'/'+Math.max(0,count-1):(s.mode==='upload'?'one upload':s.mode==='draw'?'one draw/readback':s.mode==='release'?stageRelease:'no capture'))+' | drops '+dropText());
                    log.textContent=rows.join('\n');enter();return;
                }
                if(s.mode==='capture'&&t>=due){
                    due+=1000/s.fps;if(due<t)due=t+1000/s.fps;capture();
                }
                if(t-lastDisplay>=500){lastDisplay=t;status.textContent=s.name+' | '+Math.ceil((s.sec*1000-elapsed)/1000)+'s';
                    if(count)metrics.textContent='Actual '+(count*1000/Math.max(1,now()-measuredAt)).toFixed(1)+' FPS | avg '+(sum/count).toFixed(1)+'ms | RGB peak '+max+' | lit '+nonblack+'/'+count+' | changed '+changed;
                }
            }catch(e){
                if(uploaded){release();tex=fb=program=null;finished=true;status.textContent='ERROR: '+String(e.message||e);metrics.textContent='Capture stopped; aspect retained. Restart playback.';}
                else stop('ERROR: '+String(e.message||e),true);
            }
        }
        window.addEventListener('pagehide',function(){stop('PAGE HIDDEN',true);});
        document.addEventListener('visibilitychange',function(){if(document.hidden)stop('PAGE HIDDEN',true);});
        tick();
    }
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
