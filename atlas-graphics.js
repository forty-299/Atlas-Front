/* Local display calibration. No device identifiers or network access.
   Effects are limited to canvas pixel density and render pixel budget. */
(function(root){
'use strict';
const PRESETS=Object.freeze({smooth:{dpr:.8,pixels:1900000},balanced:{dpr:1.5,pixels:3800000},detail:{dpr:2,pixels:5200000}});
const TITLE={smooth:'Smooth',balanced:'Balanced',detail:'Detail'};
const storageKey='forty.atlas.graphics.v1';
const valid=value=>['auto','smooth','balanced','detail'].includes(value);
let mode='auto',recommended='balanced',result=null,benchmarkDone=false;
try{const saved=root.localStorage.getItem(storageKey);if(valid(saved))mode=saved;}catch{}
function active(){return mode==='auto'?recommended:mode;}
function scaleFor(profile,width,height,dpr=1,legacyPixels=Infinity){
 const p=PRESETS[profile]||PRESETS.balanced;
 return Math.min(Math.max(.1,dpr||1),p.dpr,Math.sqrt(Math.min(legacyPixels,p.pixels)/Math.max(1,width*height)));
}
function canvasScale(width,height,dpr,legacyPixels){const base=scaleFor(active(),width,height,dpr,legacyPixels);return root.FortyScale?.limit(base,width,height)??base;}
function configureScale(){
 root.FortyScale?.configure(active(),mode==='auto');
 if(typeof root.dispatchEvent==='function')root.dispatchEvent(new CustomEvent('forty-atlas-graphics'));
}
root.addEventListener?.('forty-scale-change',()=>root.dispatchEvent(new CustomEvent('forty-atlas-graphics')));
function selectMode(next){
 if(!valid(next))return false;
 mode=next;try{root.localStorage.setItem(storageKey,mode)}catch{}
 configureScale();
 refreshControls();
 return true;
}
function summary(){
 const p=PRESETS[active()];
 return TITLE[active()]+' · '+p.dpr+'× maximum map resolution'+(mode==='auto'?' · automatic':' · manual');
}
function measurementText(){
 return result?.measured&&Number.isFinite(result.renderMs)&&Number.isFinite(result.frameMs)?'Map test: '+result.renderMs.toFixed(1)+' ms drawing · '+result.frameMs.toFixed(1)+' ms frame gap':benchmarkDone?'No measurement available; using safe settings.':'Local map rendering benchmark pending.';
}
function controls(){
 return '<div class="atlasGraphicsControl"><label>Graphics profile <select data-atlas-graphics aria-label="Graphics profile">'+['auto','smooth','balanced','detail'].map(p=>'<option value="'+p+'"'+(p===mode?' selected':'')+'>'+(p==='auto'?'Auto (recommended)':TITLE[p])+'</option>').join('')+'</select></label><small data-atlas-graphics-summary>'+summary()+'</small><small data-atlas-graphics-measurement>'+measurementText()+'</small>'+(root.FortyScale?.controls()||'')+'</div>';
}
function refreshControls(){
 if(!root.document)return;
 root.document.querySelectorAll('[data-atlas-graphics]').forEach(el=>{el.value=mode});
 root.document.querySelectorAll('[data-atlas-graphics-summary]').forEach(el=>{el.textContent=summary()});
 root.document.querySelectorAll('[data-atlas-graphics-measurement]').forEach(el=>{el.textContent=measurementText()});
}
function resolveBenchmark(value){
 result=value||{profile:'balanced',measured:false};benchmarkDone=true;
 recommended=PRESETS[result.profile]?result.profile:'balanced';
 configureScale();
 refreshControls();
}
function open(){
 const intro=document.getElementById('fortyOpening');if(!intro||intro.dataset.atlasStarted)return;
 intro.dataset.atlasStarted='true';
 const skip=document.getElementById('fortySkip'),bar=document.getElementById('fortyProgress'),label=document.getElementById('fortyStatus'),stats=document.getElementById('fortyResult');
 if(!skip||!bar||!label||!stats){intro.remove();return;}
 const previous=document.activeElement,controller=typeof AbortController==='function'?new AbortController():{signal:{aborted:false},abort(){this.signal.aborted=true}};
 let closed=false,settled=false,timeout=null,exitTimer=null;
 const pct=document.createElement('span');pct.id='atlasPct';pct.style.cssText='float:right;color:#b7fbea;font-variant-numeric:tabular-nums;font-size:12px;font-weight:700';label.before(pct);
 function progress(n,txt){if(closed||settled&&n!==100)return;bar.value=Math.max(Number(bar.value)||0,Math.min(100,n));pct.textContent=bar.value+'%';label.textContent=txt;}
 function safeResolve(value){try{resolveBenchmark(value)}catch{result={profile:'balanced',measured:false};recommended='balanced';benchmarkDone=true;try{refreshControls()}catch{}}}
 function close(){
  if(closed)return;closed=true;controller.abort();clearTimeout(timeout);clearTimeout(exitTimer);
  if(!settled)safeResolve({profile:'balanced',measured:false});
  document.removeEventListener('keydown',key,true);
  const restore=document.activeElement===skip;try{if(intro.open)intro.close();}catch{}
  intro.remove();if(restore&&typeof HTMLElement==='function'&&previous instanceof HTMLElement&&previous.isConnected&&previous!==document.body){try{previous.focus({preventScroll:true})}catch{}}
 }
 function key(e){
  if(closed)return;
  const target=e.target;
  if(e.key==='Escape'||(target===skip&&(e.key==='Enter'||e.key===' '))){e.preventDefault();e.stopImmediatePropagation();close();}
  else if(target?.closest&&target.closest('#fortyOpening')){e.stopPropagation();}
  else {e.preventDefault();e.stopImmediatePropagation();}
 }
 function finish(value){
  if(closed||settled)return;settled=true;clearTimeout(timeout);
  // Rendering helpers are optional. Never let a graphics failure strand the modal.
  safeResolve(value);let adaptive='';try{adaptive=root.FortyScale?.describe?.()||'';}catch{}
  stats.textContent=summary()+(adaptive?' · '+adaptive:'');progress(100,'Ready to explore');skip.textContent='Continue';intro.dataset.ready='true';
  exitTimer=setTimeout(close,1100);
 }
 try{intro.showModal()}catch{}try{skip.focus({preventScroll:true})}catch{}
 skip.addEventListener('click',close);intro.addEventListener('cancel',e=>{e.preventDefault();close()});document.addEventListener('keydown',key,true);
 progress(10,'Preparing local map test');
 timeout=setTimeout(()=>{controller.abort();finish({profile:'balanced',measured:false})},2200);
 Promise.resolve().then(()=>root.FortyCalibration?.benchmark(progress,controller.signal)).then(finish).catch(()=>finish({profile:'balanced',measured:false}));
}
if(root.document)root.document.addEventListener('change',e=>{if(e.target?.matches('[data-atlas-graphics]'))selectMode(e.target.value)});
const api={canvasScale,scaleFor,active,selectMode,resolveBenchmark,summary,measurementText,controls,open,PRESETS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FortyAtlasGraphics=api;
})(typeof window!=='undefined'?window:globalThis);
