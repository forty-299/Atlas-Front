/* Local-only startup calibration. It measures a bounded canvas workload,
   not the user's GPU identity or hardware model. Nothing is transmitted. */
(function(root){
 'use strict';
 function chooseProfile(input){
  const work=Number(input?.renderMs),frame=Number(input?.frameMs);
  if(!Number.isFinite(work)||work<0)return 'balanced';
  if(work>13||(Number.isFinite(frame)&&frame>33))return 'smooth';
  if(work<=5&&Number.isFinite(frame)&&frame<=20)return 'detail';
  return 'balanced';
 }
 function median(values){const a=values.filter(v=>Number.isFinite(v)&&v>=0).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:NaN;}
 async function benchmark(progress=()=>{},signal){
  const frame=()=>new Promise(resolve=>{let done=false;const end=()=>{if(!done){done=true;clearTimeout(timer);resolve(performance.now())}};const timer=setTimeout(end,80);requestAnimationFrame(end)});
  const surface=document.createElement('canvas');surface.width=640;surface.height=360;
  const g=surface.getContext('2d',{alpha:false});
  if(!g||document.hidden||signal?.aborted)return {profile:'balanced',measured:false};
  const timings=[],frames=[];
  progress(28,'Checking map canvas');
  for(let pass=0;pass<7;pass++){
   if(signal?.aborted||document.hidden)return {profile:'balanced',measured:false};
   const start=await frame();if(signal?.aborted)return {profile:'balanced',measured:false};const t=performance.now();
   g.fillStyle='#0c1422';g.fillRect(0,0,640,360);
   for(let i=0;i<1000;i++){
    const x=(i*73+pass*17)%640,y=(i*97+pass*19)%360;
    g.fillStyle=i%3===0?'#ca7753':i%3===1?'#78a9d3':'#c2d6ed';
    g.beginPath();g.moveTo(x,y);g.lineTo(x+4+(i%9),y+2);g.lineTo(x+2,y+9);g.lineTo(x-4,y+4);g.closePath();g.fill();
    if(i%8===0){g.strokeStyle='#20354a';g.stroke();}
    if(i%40===0){g.font='9px Arial';g.fillStyle='#e2f0ff';g.fillText('MAP '+i,x+5,y);}
   }
   // Read one pixel to ensure the test includes completion of queued drawing.
   g.getImageData(0,0,1,1);
   if(pass>0)timings.push(performance.now()-t);
   const end=await frame();if(pass>0)frames.push(end-start);
   progress(35+Math.round(pass*6),'Testing map paths and labels');
  }
  const renderMs=median(timings),frameMs=median(frames);
  return {profile:chooseProfile({renderMs,frameMs}),measured:Number.isFinite(renderMs),renderMs,frameMs};
 }
 const api={chooseProfile,benchmark,median};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.FortyCalibration=api;
})(typeof window!=='undefined'?window:globalThis);
