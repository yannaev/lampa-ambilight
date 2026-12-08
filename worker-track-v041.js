/* Lampa Ambilight v0.4.1 Worker TrackProcessor | MIT */
(function(){
'use strict';
if(window.__ambilightWorkerTrack041)return;
window.__ambilightWorkerTrack041=true;
function start(){
 var panel=document.createElement('div');panel.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:#111;color:#fff;padding:10px;border:1px solid #aaa;font:16px monospace;pointer-events:none;max-width:90vw;';
 document.body.appendChild(panel);
 function line(t){var e=document.createElement('div');e.textContent=t;panel.appendChild(e);return e;}
 line('Ambilight v0.4.1 WORKER TRACK');var status=line('Waiting for video'),live=line(''),log=line('');log.style.whiteSpace='pre-wrap';
 var v=null,src='',stage=-1,t0=0,last=0,timer=null,ended=false,worker=null,url=null,stream=null,probe=null,stats=null,rows=[],gen=0;
 var names=['0 BASELINE','A WORKER API','B TRACK + RGB','F RELEASE'];
 function err(e){return String(e&&e.message||e).slice(0,120);}
 function workerMain(){
 var reader=null,track=null,active=false;
 function send(m){self.postMessage(m);}
 function stop(){active=false;if(reader){try{var p=reader.cancel();if(p&&p.catch)p.catch(function(){});}catch(e){}reader=null;}if(track){try{track.stop();}catch(e){}track=null;}}
 self.onmessage=function(e){var m=e.data;if(m.kind==='stop'){stop();send({kind:'stopped'});return;}
 if(m.kind==='probe'){var cap={kind:'probe',processor:typeof self.MediaStreamTrackProcessor==='function',frame:typeof self.VideoFrame==='function',canvas:typeof self.OffscreenCanvas==='function',bitmap:typeof self.createImageBitmap==='function',rgb:'n/a'};try{var c=new OffscreenCanvas(2,2),ctx=c.getContext('2d');ctx.fillStyle='rgb(255,128,64)';ctx.fillRect(0,0,2,2);var p=ctx.getImageData(0,0,1,1).data;cap.rgb=p[0]+','+p[1]+','+p[2];}catch(ex){cap.error=String(ex.message||ex);}send(cap);return;}
 if(m.kind!=='track')return;
 track=m.track;var id=m.id;
 try{var proc=new self.MediaStreamTrackProcessor({track:track});reader=proc.readable.getReader();active=true;send({kind:'ready',id:id,state:track.readyState});var canvas=new OffscreenCanvas(64,36),ctx2=canvas.getContext('2d');if(!ctx2)throw Error('worker 2D unavailable');var prev=null,prevCopy=null,copyPending=false,last=0,frames=0;
 function copyProbe(f){if(copyPending||typeof f.copyTo!=='function'||typeof f.clone!=='function')return;copyPending=true;var clone=null;try{clone=f.clone();var opts={format:'RGBA'},size=clone.allocationSize(opts);if(size>100*1024*1024)throw Error('copy buffer too large');var bytes=new Uint8Array(size);clone.copyTo(bytes,opts).then(function(layout){var peak=0,sum=0,n=0,plane=layout[0],w=clone.visibleRect.width,h=clone.visibleRect.height;for(var y=0;y<36;y++){for(var x=0;x<64;x++){var i=plane.offset+Math.floor(y*h/36)*plane.stride+Math.floor(x*w/64)*4;for(var k=0;k<3;k++){var val=bytes[i+k];peak=Math.max(peak,val);sum+=val;n++;}}}send({kind:'copy',id:id,peak:peak,mean:sum/n});clone.close();copyPending=false;},function(ex){send({kind:'copyError',id:id,error:String(ex.message||ex)});clone.close();});}catch(ex){if(clone)clone.close();send({kind:'copyError',id:id,error:String(ex.message||ex)});}}
 function pump(){if(!active||!reader)return;reader.read().then(function(r){if(r.done){send({kind:'end',id:id});stop();return;}var f=r.value;if(!active){f.close();return;}frames++;var now=Date.now();try{if(now-last>=500){last=now;copyProbe(f);ctx2.clearRect(0,0,64,36);ctx2.drawImage(f,0,0,64,36);var p=ctx2.getImageData(0,0,64,36).data,peak=0,sum=0,diff=0;for(var i=0;i<p.length;i+=4){for(var k=0;k<3;k++){var val=p[i+k];peak=Math.max(peak,val);sum+=val;if(prev)diff+=Math.abs(val-prev[i+k]);}}send({kind:'sample',id:id,frames:frames,peak:peak,mean:sum/(64*36*3),changed:!!prev&&diff/(64*36*3)>.5,width:f.displayWidth,height:f.displayHeight,format:f.format||'unknown'});prev=new Uint8Array(p);}}catch(ex){send({kind:'sampleError',id:id,error:String(ex.message||ex)});}finally{f.close();}pump();},function(ex){send({kind:'error',id:id,error:String(ex.message||ex)});stop();});}pump();
 }catch(ex){send({kind:'error',id:id,error:String(ex.message||ex)});stop();}
 };
 }
 function cleanup(){if(worker){try{worker.postMessage({kind:'stop'});}catch(e){}worker.terminate();worker=null;}if(url){URL.revokeObjectURL(url);url=null;}if(stream){try{stream.getTracks().forEach(function(t){t.stop();});}catch(e){}stream=null;}}
 function report(){if(stage===1)return probe?'Processor '+(probe.processor?'yes':'no')+' | VideoFrame '+(probe.frame?'yes':'no')+' | Offscreen '+(probe.canvas?'yes':'no')+' | synthetic '+probe.rgb+(probe.error?' | '+probe.error:''):(stats.error||'no worker response');if(stage===2)return 'tracks '+stats.tracks+' | transfer '+stats.transfer+' | ready '+stats.ready+' | received '+stats.frames+' | 2D n '+stats.n+' peak '+stats.peak+' lit '+stats.lit+' changed '+stats.changed+' | copy n '+stats.copyN+' peak '+stats.copyPeak+(stats.format?' | '+stats.format:'')+(stats.error?' | '+stats.error:'')+(stats.copyError?' | copy: '+stats.copyError:'');return 'no capture';}
 function initWorker(){url=URL.createObjectURL(new Blob(['('+workerMain.toString()+')();'],{type:'application/javascript'}));worker=new Worker(url);worker.onmessage=function(e){var m=e.data;if(m.kind==='probe'){probe=m;return;}if(stage!==2||m.id!==gen||ended)return;if(m.kind==='ready')stats.ready=m.state;else if(m.kind==='sample'){stats.n++;stats.frames=m.frames;stats.peak=Math.max(stats.peak,m.peak);if(m.peak>8)stats.lit++;if(m.changed)stats.changed++;stats.format=m.width+'x'+m.height+' '+m.format;}else if(m.kind==='copy'){stats.copyN++;stats.copyPeak=Math.max(stats.copyPeak,m.peak);}else if(m.kind==='copyError')stats.copyError=m.error;else if(m.kind==='error'||m.kind==='sampleError')stats.error=m.error;else if(m.kind==='end')stats.error='track ended';};worker.onerror=function(){if(stats)stats.error='worker startup/runtime error';};worker.postMessage({kind:'probe'});}
 function enter(n){stage=n;t0=Date.now();stats={tracks:0,transfer:'no',ready:'no',frames:0,n:0,peak:0,lit:0,changed:0,copyN:0,copyPeak:0,error:'',copyError:'',format:''};if(n===1){try{initWorker();}catch(e){stats.error=err(e);}}if(n===2){try{if(!probe||!probe.processor)throw Error('Worker TrackProcessor unavailable or unconfirmed');if(!probe.canvas)throw Error('Worker OffscreenCanvas unavailable');var fn=v.captureStream||v.mozCaptureStream;if(typeof fn!=='function')throw Error('captureStream unavailable');stream=fn.call(v);var tracks=stream.getVideoTracks();stats.tracks=tracks.length;if(!tracks.length)throw Error('no video tracks');gen++;worker.postMessage({kind:'track',id:gen,track:tracks[0]},[tracks[0]]);stats.transfer='sent';}catch(e){stats.error=err(e);}}if(n===3)cleanup();}
 function stop(reason){ended=true;clearTimeout(timer);cleanup();status.textContent=reason;}
 function tick(){if(ended)return;timer=setTimeout(tick,100);var now=Date.now();if(!v){var list=document.querySelectorAll('video');for(var i=0;i<list.length;i++){if(!list[i].paused&&list[i].videoWidth&&list[i].readyState>=3){v=list[i];src=v.currentSrc||v.src||'';break;}}if(!v)return;last=now;enter(0);}
 if(!document.documentElement.contains(v)||v.ended||(v.currentSrc||v.src||'')!==src){stop('VIDEO CHANGED - restart');return;}
 if(v.paused||v.seeking||v.readyState<3){t0+=Math.min(500,now-last);last=now;status.textContent='WAITING - paused / buffering';return;}last=now;
 if(now-t0>=10000){rows.push(names[stage]+' | '+report());log.textContent=rows.join('\n');if(stage===3){live.textContent='Results retained';stop('COMPLETE');return;}enter(stage+1);return;}
 status.textContent=names[stage]+' | '+Math.ceil((10000-(now-t0))/1000)+'s';live.textContent=report();}
 window.addEventListener('pagehide',function(){stop('PAGE HIDDEN');});document.addEventListener('visibilitychange',function(){if(document.hidden)stop('PAGE HIDDEN');});tick();
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
