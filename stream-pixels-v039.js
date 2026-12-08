/* Lampa Ambilight v0.3.9 STREAM | MIT */
(function(){
'use strict';
if(window.__ambilightStream039)return;
window.__ambilightStream039=true;
function start(){
var panel=document.createElement('div');
panel.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:1px solid #aaa;font:16px monospace;pointer-events:none;max-width:90vw;';
document.body.appendChild(panel);
function line(t){var e=document.createElement('div');e.textContent=t;panel.appendChild(e);return e;}
line('Ambilight v0.3.9 STREAM PIXELS');
var status=line('Waiting for video'),info=line(''),live=line(''),log=line('');
log.style.whiteSpace='pre-wrap';
var bar=document.createElement('div');bar.style.cssText='display:flex;height:12px;width:320px;';panel.appendChild(bar);
var cells=[];for(var i=0;i<32;i++){var e=document.createElement('span');e.style.flex='1';bar.appendChild(e);cells.push(e);}
var v=null,src='',stream=null,mirror=null,c2=null,ctx=null,cg=null,gl=null,tex=null,prog=null,buf=null,vs=null,fs=null,stage=-1,t0=0,due=0,rows=[],timer=null,stopped=false,done=false,stats=null,previous=null,readySince=0,last=0;
var names=['0 BASELINE','A STREAM + MIRROR','B CANVAS2D','C WEBGL MIRROR','F RELEASE'];
function err(e){return String(e&&e.message||e).slice(0,120);}
function cleanup(){
 if(gl){try{if(tex)gl.deleteTexture(tex);if(buf)gl.deleteBuffer(buf);if(prog)gl.deleteProgram(prog);if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);var ext=gl.getExtension('WEBGL_lose_context');if(ext)ext.loseContext();}catch(e){}}
 gl=null;
 if(mirror){try{mirror.pause();mirror.srcObject=null;if(mirror.parentNode)mirror.parentNode.removeChild(mirror);}catch(e){}mirror=null;}
 if(stream){try{stream.getTracks().forEach(function(t){t.stop();});}catch(e){}stream=null;}
}
function stop(reason){stopped=true;clearTimeout(timer);cleanup();status.textContent=reason;}
function initMirror(){
 var f=v.captureStream||v.mozCaptureStream;if(typeof f!=='function')throw Error('captureStream unavailable');
 stream=f.call(v);var tracks=stream.getVideoTracks();info.textContent='Video tracks: '+tracks.length;if(!tracks.length)throw Error('No video tracks');
 mirror=document.createElement('video');mirror.muted=true;mirror.autoplay=true;mirror.playsInline=true;mirror.setAttribute('playsinline','');
 mirror.style.cssText='position:fixed;left:-100px;top:-100px;width:64px;height:36px;opacity:0;pointer-events:none;';
 document.body.appendChild(mirror);mirror.srcObject=stream;
 var p=mirror.play();if(p&&p.catch)p.catch(function(e){if(mirror)info.textContent+=' | play: '+err(e);});
}
function initGL(){
 cg=document.createElement('canvas');cg.width=64;cg.height=36;gl=cg.getContext('webgl',{alpha:false,preserveDrawingBuffer:false})||cg.getContext('experimental-webgl',{alpha:false});
 if(!gl)throw Error('WebGL unavailable');
 function shader(type,source){var sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
 vs=shader(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){gl_Position=vec4(p,0.,1.);uv=(p+1.)*0.5;}');
 fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 uv; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,uv);}');
 prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);var loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.uniform1i(gl.getUniformLocation(prog,'t'),0);gl.viewport(0,0,64,36);
}
function sample(){
 if(!mirror||mirror.readyState<2||!mirror.videoWidth){stats.wait++;return;}
 var t=Date.now(),p;
 if(stage===2){if(!ctx){c2=document.createElement('canvas');c2.width=64;c2.height=36;ctx=c2.getContext('2d');if(!ctx)throw Error('No Canvas2D');}ctx.drawImage(mirror,0,0,64,36);p=ctx.getImageData(0,0,64,36).data;}
 else {if(!gl)initGL();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mirror);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);p=new Uint8Array(64*36*4);gl.readPixels(0,0,64,36,gl.RGBA,gl.UNSIGNED_BYTE,p);var code=gl.getError();if(code)throw Error('GL '+code);}
 var peak=0,diff=0,total=0;
 for(var j=0;j<p.length;j+=4){for(var k=0;k<3;k++){var x=p[j+k];peak=Math.max(peak,x);total+=x;if(previous)diff+=Math.abs(x-previous[j+k]);}}
 stats.n++;stats.peak=Math.max(stats.peak,peak);stats.mean+=total/(64*36*3);if(peak>8)stats.lit++;if(previous&&diff/(64*36*3)>.5)stats.changed++;previous=new Uint8Array(p);stats.ms+=Date.now()-t;
 for(var q=0;q<32;q++){var px=(18*64+q*2)*4;cells[q].style.backgroundColor='rgb('+p[px]+','+p[px+1]+','+p[px+2]+')';}
}
function report(){if(stage===1)return 'tracks '+(stream?stream.getVideoTracks().length:0)+' | mirror '+(mirror?mirror.videoWidth+'x'+mirror.videoHeight+' ready '+mirror.readyState:'none')+(stats.error?' | '+stats.error:'');if(stage===2||stage===3)return 'n '+stats.n+' peak '+stats.peak+' mean '+(stats.n?stats.mean/stats.n:0).toFixed(1)+' lit '+stats.lit+'/'+stats.n+' changed '+stats.changed+' wait '+stats.wait+' avg ms '+(stats.n?stats.ms/stats.n:0).toFixed(1)+(stats.error?' | '+stats.error:'');return 'no capture';}
function enter(n){stage=n;t0=Date.now();due=t0;previous=null;stats={n:0,peak:0,mean:0,lit:0,changed:0,wait:0,ms:0,error:''};status.textContent=names[n];live.textContent='';if(n===1){try{initMirror();}catch(e){stats.error=err(e);}}if(n===4)cleanup();}
function tick(){
 if(stopped)return;
 timer=setTimeout(tick,100);
 var now=Date.now();
 if(!v){var list=document.querySelectorAll('video');for(var i=0;i<list.length;i++){if(!list[i].paused&&list[i].videoWidth&&list[i].readyState>=3){v=list[i];src=v.currentSrc||v.src||'';break;}}if(!v)return;enter(0);}
 if(!document.documentElement.contains(v)||v.ended||(v.currentSrc||v.src||'')!==src){stop('VIDEO ENDED / CHANGED - restart');return;}
 if(done)return;
 if(v.paused||v.seeking||v.readyState<3){t0+=Math.min(500,now-(last||now));last=now;status.textContent='WAITING - paused / buffering';return;}last=now;
 if(now-t0>=10000){rows.push(names[stage]+' | '+report());log.textContent=rows.join('\n');if(stage===4){done=true;status.textContent='COMPLETE - restart playback';live.textContent='Results retained';return;}enter(stage+1);return;}
 status.textContent=names[stage]+' | '+Math.ceil((10000-(now-t0))/1000)+'s';
 if(stage===1)live.textContent=report();
 if((stage===2||stage===3)&&now>=due&&!stats.error){due=now+200;try{sample();}catch(e){stats.error=err(e);}live.textContent=report();}
}
window.addEventListener('pagehide',function(){stop('PAGE HIDDEN');});
document.addEventListener('visibilitychange',function(){if(document.hidden)stop('PAGE HIDDEN');});
tick();
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
