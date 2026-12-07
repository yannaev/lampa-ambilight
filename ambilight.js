/* Lampa Ambilight POC v0.3.0 | MIT */
(function () {
    'use strict';
    if (window.__lampaAmbilightPOC) return;
    window.__lampaAmbilightPOC = true;
    function start() {
        var panel=document.createElement('div');
        panel.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:rgba(0,0,0,.92);color:white;padding:10px;border:1px solid #aaa;font:15px monospace;pointer-events:none;max-width:90vw;';
        document.body.appendChild(panel);
        function line(t){var e=document.createElement('div');e.textContent=t;panel.appendChild(e);return e;}
        line('Ambilight benchmark v0.3.0');
        var status=line('Waiting for playing video'), live=line(''), detail=line(''), legend=line('Size | target/actual FPS | avg/p95 ms | drops/total | RGB max');
        var results=document.createElement('pre');results.style.cssText='font:inherit;margin:5px 0;white-space:pre;line-height:1.15;';panel.appendChild(results);
        var c=document.createElement('canvas');c.width=64;c.height=36;c.style.cssText='width:128px;height:72px;display:block;';panel.appendChild(c);
        var gl,tex;
        var now=window.performance&&performance.now?function(){return performance.now();}:function(){return Date.now();};
        try {
            gl=c.getContext('webgl',{alpha:false,preserveDrawingBuffer:true})||c.getContext('experimental-webgl',{alpha:false,preserveDrawingBuffer:true});
            if(!gl)throw Error('WebGL unavailable');
            function shader(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
            var p=gl.createProgram();
            gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=(p+1.)*0.5;}'));
            gl.attachShader(p,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 uv; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,uv);}'));
            gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
            gl.useProgram(p);
            var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
            var loc=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
            tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(gl.getUniformLocation(p,'t'),0);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
            gl.viewport(0,0,64,36);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));
            gl.drawArrays(gl.TRIANGLE_STRIP,0,4);var probe=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe);
            if(gl.getError()!==gl.NO_ERROR||probe[0]<200)throw Error('red texture self-test failed');
        }catch(e){status.textContent='ERROR: '+e.message;return;}
        var stages=[{w:64,h:36,fps:0}],sizes=[[64,36],[32,18],[128,72]],rates=[5,10,15,25,30,60],i,j;
        for(i=0;i<sizes.length;i++)for(j=0;j<rates.length;j++)stages.push({w:sizes[i][0],h:sizes[i][1],fps:rates[j]});
        stages.push({w:64,h:36,fps:0});
        var index=0,video=null,source='',state=null,rows=[],timer=null,done=false,pixels=null,colors=new Uint8Array(600),zones=[];
        function counters(v){
            try{if(v.getVideoPlaybackQuality){var q=v.getVideoPlaybackQuality();if(typeof q.totalVideoFrames==='number'&&typeof q.droppedVideoFrames==='number')return {total:q.totalVideoFrames,drop:q.droppedVideoFrames};}
            if(typeof v.webkitDecodedFrameCount==='number'&&typeof v.webkitDroppedFrameCount==='number')return {total:v.webkitDecodedFrameCount,drop:v.webkitDroppedFrameCount};}catch(e){}
            return null;
        }
        function makeZones(w,h){
            zones=[];var side,k,n,x,y,x0,x1,y0,y1,depthX=Math.max(1,Math.round(w*.12)),depthY=Math.max(1,Math.round(h*.12));
            for(side=0;side<4;side++){n=side%2?40:60;
                for(k=0;k<n;k++){
                    if(side%2){y0=Math.min(h-1,Math.floor(k*h/n));y1=Math.max(y0+1,Math.ceil((k+1)*h/n));x0=side===1?w-depthX:0;x1=side===1?w:depthX;}
                    else{x0=Math.min(w-1,Math.floor(k*w/n));x1=Math.max(x0+1,Math.ceil((k+1)*w/n));y0=side===0?h-depthY:0;y1=side===0?h:depthY;}
                    var z=[];for(y=y0;y<y1;y++)for(x=x0;x<x1;x++)z.push((y*w+x)*4);zones.push(z);
                }
            }
        }
        function begin(){
            var s=stages[index];if(!s){done=true;status.textContent='COMPLETE - photograph results';live.textContent='Capture stopped; playback continues';return;}
            c.width=s.w;c.height=s.h;gl.viewport(0,0,s.w,s.h);pixels=new Uint8Array(s.w*s.h*4);makeZones(s.w,s.h);
            state={start:now(),due:now(),times:[],upload:0,draw:0,read:0,color:0,max:0,base:counters(video),media:video.currentTime};
        }
        function reset(reason){state=null;index=0;rows=[];results.textContent='';status.textContent=reason;live.textContent='';detail.textContent='';}
        function finish(t){
            var s=stages[index],a=state,n=a.times.length,elapsed=(t-a.start)/1000,counts=counters(video),drops='n/a';
            if(counts&&a.base&&counts.total>=a.base.total&&counts.drop>=a.base.drop)drops=(counts.drop-a.base.drop)+'/'+(counts.total-a.base.total);
            var sorted=a.times.slice().sort(function(x,y){return x-y;}),sum=0,k;for(k=0;k<n;k++)sum+=a.times[k];
            var avg=n?sum/n:0,p95=n?sorted[Math.ceil(n*.95)-1]:0;
            rows.push((s.fps?s.w+'x'+s.h:'BASE')+' | '+s.fps+'/'+(n/elapsed).toFixed(1)+' | '+avg.toFixed(1)+'/'+p95.toFixed(1)+' | '+drops+' | '+a.max);
            results.textContent=rows.join('\n');
            index++;state=null;
        }
        function tick(){
            if(done)return;
            timer=setTimeout(tick,10);
            var list=document.querySelectorAll('video'),v=null,k;
            for(k=0;k<list.length;k++)if(!list[k].paused&&!list[k].ended&&list[k].readyState>=2&&list[k].videoWidth>0){v=list[k];break;}
            if(!v||v.seeking||v.readyState<3){if(state)reset('Playback interrupted; restarting benchmark');else status.textContent='Waiting for continuous playback';return;}
            var src=v.currentSrc||v.src||'';
            if(v!==video||src!==source){video=v;source=src;reset('New video; starting benchmark');}
            try{
                if(!state)begin();if(done)return;
                var s=stages[index],a=state,t=now(),duration=s.fps?8000:10000;
                if(t-a.start>=duration){finish(t);return;}
                status.textContent='Stage '+(index+1)+'/'+stages.length+' | '+(s.fps?s.w+'x'+s.h+' @ '+s.fps+' FPS':'BASELINE')+' | '+Math.ceil((duration-t+a.start)/1000)+'s';
                if(!s.fps||t<a.due)return;
                var interval=1000/s.fps;a.due+=interval;if(a.due<t)a.due=t+interval;
                var t0=now();
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
                var t1=now();gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
                var t2=now();gl.readPixels(0,0,s.w,s.h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                var t3=now();var err=gl.getError();if(err!==gl.NO_ERROR)throw Error('GL error '+err);
                var z,m,r,g,b2,off,max=0;
                for(z=0;z<zones.length;z++){r=g=b2=0;for(m=0;m<zones[z].length;m++){off=zones[z][m];r+=pixels[off];g+=pixels[off+1];b2+=pixels[off+2];}
                    colors[z*3]=r/zones[z].length;colors[z*3+1]=g/zones[z].length;colors[z*3+2]=b2/zones[z].length;max=Math.max(max,colors[z*3],colors[z*3+1],colors[z*3+2]);}
                var t4=now();a.times.push(t4-t0);a.upload+=t1-t0;a.draw+=t2-t1;a.read+=t3-t2;a.color+=t4-t3;a.max=Math.max(a.max,max);
                var n=a.times.length;if(n===1||n%Math.max(1,Math.round(s.fps/2))===0){
                    live.textContent='Actual '+(n*1000/Math.max(1,t4-a.start)).toFixed(1)+' FPS | last '+(t4-t0).toFixed(1)+' ms';
                    detail.textContent='Upload '+(a.upload/n).toFixed(1)+' | Draw '+(a.draw/n).toFixed(1)+' | Read '+(a.read/n).toFixed(1)+' | RGB '+(a.color/n).toFixed(1)+' ms';
                }
            }catch(e){done=true;clearTimeout(timer);status.textContent='ERROR: '+String(e.message||e);live.textContent='Capture stopped';}
        }
        tick();
    }
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
