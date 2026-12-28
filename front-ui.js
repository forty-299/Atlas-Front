'use strict';
const $=id=>document.getElementById(id),speedList=[.1,.25,.5,1,2,3,4,8],saveKey='forty.worldcommand.2';
let prefs={cities:true,borders:true,bases:true,fire:true,terrain:true,sound:true},started=false,playing=false,tool=0,erasing=false,s,historyBack=[],historyNext=[],speed=1;
let dialog='',resume=false,tipEnd=0,dirtyUI=true,lastDraw=0,last=0,lag=0,pointer=null,storeOK=true,prevSave=0,audioCtx=null;
const instruction=['Train fast troops','Produce heavy tanks','Launch fighter jets','Fire from long range','Hold a position','Launch long-range rockets','Deploy on a coastline','Focus attacks for 16s','Strike a target in range'];
function initSound(){
  if(!prefs.sound)return;
  try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended')audioCtx.resume()}catch{}
}
function sound(hz=540,volume=.045,duration=.075){
  if(!audioCtx||!prefs.sound||document.hidden)return;
  const t=audioCtx.currentTime,o=audioCtx.createOscillator(),gain=audioCtx.createGain();
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.43,t+duration);
  gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  gain.connect(audioCtx.destination);o.connect(gain);o.start();o.stop(t+duration);
}
document.addEventListener('pointerdown',initSound);
document.addEventListener('click',e=>{if(e.target.closest('button'))sound()});
function newMap(blue='IN',red='PK',density=1,seed=6401,rate=1,team=0,level=1){
  s=setupFront(blue,red,density,seed);s.rate=rate;s.focusSide=team;s.level=level;
  started=playing=erasing=false;lag=0;tool=0;historyBack=[];historyNext=[];pointer=null;
  for(let [key,code] of [['red',red],['blue',blue]]){
    $(key).innerHTML=flagArt(code)+'<div><strong>'+atlas[code].name+'</strong><small id="'+key+'Stats"></small></div>';
  }
  mapPrep();redraw();
}
function clean(b){const {goal,...copy}=b;return copy}
function saveFront(){
  try{
    const snap={codes:s.codes,seed:s.seed,density:s.density,bases:(started?s.original:s.bases).map(clean),prefs,speed,rate:s.rate,team:s.focusSide,level:s.level};
    if(started&&s.win<0){
      const fields=['time','ticks','serial','rng','cool','rally','captured','kills','peak','nextPlan','towns','totals'];
      snap.live={bases:s.bases.map(clean),units:s.units.map(clean),control:Array.from(s.control,c=>Math.round(c*100))};
      for(const k of fields)snap.live[k]=s[k];
    }
    localStorage.setItem(saveKey,JSON.stringify(snap));storeOK=true;
  }catch{storeOK=false}
}
function restore(){
  try{
    const a=JSON.parse(localStorage.getItem(saveKey));
    if(a?.codes?.length===2&&a.codes.every(k=>powers.includes(k))){
      Object.assign(prefs,a.prefs);speed=a.speed;
      newMap(...a.codes,a.density,a.seed,a.rate,a.team,a.level);s.bases=a.bases;
      if(a.live){
        beginFront(s);const {control,...rest}=a.live;Object.assign(s,rest);
        s.control.set(control.map(v=>v/100));started=true;tool=7;redraw();tell('Battle restored · Press resume to continue');
      }
      redraw();return;
    }
  }catch{storeOK=false}
  newMap();
}
function tell(message,duration=2400){$('toast').textContent=message;$('toast').hidden=false;tipEnd=performance.now()+duration}
function redraw(){drawNeeded=true;dirtyUI=true;hud()}
function clock(n){return String(n/60|0).padStart(2,'0')+':'+String(n%60|0).padStart(2,'0')}
function hud(){
  if(performance.now()>tipEnd)$('toast').hidden=true;
  const num=[0,0],towns=[0,0];
  for(let b of s.bases)num[b.side]++;
  for(let t of s.towns)towns[t.side]++;
  const score=started?s.totals:num;
  for(let j=0;j<2;j++){
    let el=$(j?'redStats':'blueStats'),text='<b>'+score[j]+'</b> '+(started?'units':'bases')+(j===s.focusSide?' <em>YOU</em>':'');
    if(el.innerHTML!==text)el.innerHTML=text;
  }
  $('territory').style.width=(100*score[1]/Math.max(1,score[0]+score[1]))+'%';
  $('clock').textContent=clock(s.time);$('rate').textContent=speed+'×';
  $('slower').disabled=speed===speedList[0];$('faster').disabled=speed===speedList.at(-1);
  const team=s.focusSide,watch=team===-1;
  if(started){
    $('controlCount').textContent=watch?'Observer':towns[team]+' / '+s.towns.length+' cities';
  }
  if(!dirtyUI)return;dirtyUI=false;
  document.body.classList.toggle('active',started);
  $('live').hidden=!started;$('edit').hidden=started;
  const name=watch?'Observer':atlas[s.codes[team]].name;
  const hint=started?(watch?'Watching both armies':tool===7?'Tap to rally your forces':tool===8?'Tap to call an airstrike':'Deploy on '+(team?'red':'blue')+' territory'):
    (erasing?'Tap a base to remove it':tool===6?'Place a fleet base near the coast':'Tap either side to place '+(['infantry','armor','a fighter base','artillery','a fort','rockets'][tool]));
  $('hint').innerHTML=icon(started?'live':'pin')+'<span>'+(started&&!watch?'<strong>'+name+'</strong> · ':'')+hint+'</span>';
  $('sound').innerHTML=icon(prefs.sound?'volume':'mute');$('sound').title=prefs.sound?'Mute sound':'Enable sound';
  $('remove').classList.toggle('chosen',erasing);
  $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;
  const label=started?(s.win>=0?'Replay':playing?'Pause':'Resume'):'Start war';
  $('begin').innerHTML=icon(playing?'pause':'play')+label;$('begin').setAttribute('aria-label',label);
  $('types').classList.toggle('live',started&&!watch);
  for(const b of $('types').children){
    const i=+b.dataset.type;
    b.hidden=i>=7&&(!started||watch);b.disabled=watch&&started;
    b.classList.toggle('chosen',!erasing&&i===tool&&!(started&&watch));

    b.setAttribute('aria-pressed',b.classList.contains('chosen'));

  }
}
function transaction(){
  historyBack.push(s.bases.map(clean));if(historyBack.length>70)historyBack.shift();historyNext.length=0;
}
function edit(a,b){
  const [x,y]=gridAt(a,b);
  if(started){
    if(s.focusSide<0){tell('Observer mode · Choose a side in Settings');return}
    const why=assign(s,x,y,s.focusSide,tool);if(why){tell(why);return}
    sound(250);tell(tool===7?'Rally set for 16 seconds':tool===8?'Airstrike launched':names[tool]+' deployed',1200);saveFront();redraw();return;
  }
  let near=-1,d=Infinity;
  for(const [j,p] of s.bases.entries()){
    let z=square(p,{x,y});if(z<d){d=z;near=j}
  }
  if(erasing){
    if(near<0||Math.sqrt(d)*cam.k>24){tell('Tap closer to a base');return}
    transaction();s.bases.splice(near,1);
  }else{
    const owner=s.mask[fieldIndex(s,x,y)];
    if(!owner){tell('Choose a spot on red or blue land');return}
    if(d<6){tell('Leave space between bases');return}
    if(s.bases.length>=300){tell('Remove a base to make space');return}
    if(tool===6&&!launchSite(s,x,y)){tell('Fleets need a coastal base');return}
    transaction();s.bases.push(baseAt(x,y,owner<0?1:0,tool));
  }
  sound(340);tipEnd=0;saveFront();redraw();
}
function rewind(){
  if(started)s.bases=s.original.map(clean);
  started=playing=false;s.control.set(s.mask);s.units=[];s.shots=[];s.time=0;s.win=-1;s.version++;lag=0;tipEnd=0;
  tool=0;erasing=false;resetOps(s);saveFront();redraw();
}
function run(){
  if(dialog)return;
  if(s.win>=0)rewind();
  if(!started){
    if(!s.bases.some(b=>b.side===0)||!s.bases.some(b=>b.side===1)){tell('Each side needs a base');return}
    beginFront(s);erasing=false;started=true;tool=7;
    if(s.focusSide>=0)tell('You command '+atlas[s.codes[s.focusSide]].name+' · '+(s.focusSide?'Red':'Blue'),2500);
  }
  playing=!playing;redraw();saveFront();
}
function pop(id,title,content){
  if(!dialog)resume=playing;
  dialog=id;playing=false;pointer=null;tipEnd=0;$('title').textContent=title;$('dialog').innerHTML=content;
  $('shade').hidden=false;$('close').parentElement.parentElement.scrollTop=0;redraw();
}
function closePop(restart=resume){
  dialog='';$('shade').hidden=true;playing=!!restart&&started&&s.win<0;redraw();
}
const btn=(id,name,p=false)=>'<button id="'+id+'" '+(p?'class="primary"':'')+'>'+name+'</button>';
function toMode(royal){saveFront();location.href=royal?'campaign.html?royale=1':'campaign.html'}
function modeMenu(){
  pop('modes','Game modes',btn('planet','World map')+'<small>Start wars across the globe. Watch several fronts at once.</small>'+btn('quick','Skirmish',true)+'<small>Build both armies and lead one side or watch them fight.</small>'+btn('cityGame','World conquest')+'<small>Move troops between cities, grow your economy and take on new nations.</small>'+btn('royale','Battle royale')+'<small>Face several independent armies. Only one nation can survive.</small>');
  $('planet').onclick=()=>{saveFront();location.href='./'};$('quick').onclick=()=>closePop();$('cityGame').onclick=()=>toMode(false);$('royale').onclick=()=>toMode(true);
}
function menu(){
  pop('menu','Atlas Front',btn('return','Back to map',true)+btn('worldLink','World map')+btn('modes','Game modes')+btn('duel','New battle')+btn('setup','Base setup')+btn('options','Settings')+btn('instructions','How to play')+
    '<small>'+(storeOK?'Your game saves automatically in this browser.':'Browser storage is unavailable. This session cannot save.')+'</small>');
  $('worldLink').onclick=()=>{saveFront();location.href='./'};$('return').onclick=()=>closePop();$('duel').onclick=matchup;$('setup').onclick=resetMenu;$('instructions').onclick=guide;$('modes').onclick=modeMenu;$('options').onclick=settings;
}
function resetMenu(){
  pop('reset','Base setup','<p>Choose a starting layout. This ends the current battle.</p>'+
    (started?btn('restore','Rewind to starting layout',true):'')+btn('auto','Reset to defaults',!started)+btn('shuffle','Randomize bases')+btn('blank','Clear all bases')+btn('cancel','Cancel'));
  if($('restore'))$('restore').onclick=()=>{rewind();closePop(false)};
  $('auto').onclick=()=>{newMap(...s.codes,1,6401,s.rate,s.focusSide,s.level);closePop(false);saveFront()};
  $('shuffle').onclick=()=>{newMap(...s.codes,s.density,Math.floor(Math.random()*1e7),s.rate,s.focusSide,s.level);closePop(false);saveFront()};
  $('blank').onclick=()=>{rewind();transaction();s.bases=[];erasing=false;closePop(false);saveFront()};
  $('cancel').onclick=()=>closePop();
}
function guide(){
  pop('guide','How to play','<p><strong>Destroy all opposing bases.</strong> Set up both armies by tapping land, then press Start war. You command blue by default. Switch sides or just watch in Settings.</p><p>Troops advance and fire automatically. The bright line shows control. Holding an enemy city for 2.5 seconds gives you its recruits. Stars mark capitals.</p><p><strong>During battle</strong> build bases on your land for free. Rally concentrates attacks near a target for 16 seconds. Airstrikes hit a small area within range of a friendly base or city.</p><p>Infantry holds ground. Armor absorbs damage. Fighters cross water. Artillery and rockets fire from a distance. Forts defend a position. Fleet bases launch ships near the coast.</p><p>Drag the map to pan. Pinch or scroll to zoom. Use the target to see the whole battle. Space pauses and 1–9 selects a tool. The six-minute limit ends a skirmish in a draw.</p><small>Forty Studios · World Command<br>Fictional conflict and terrain. Map boundaries adapted from Natural Earth via QGIS.</small>'+btn('ok','Got it',true));
  $('ok').onclick=()=>closePop();
}
function choices(code){return powers.map(k=>'<option value="'+k+'" '+(k===code?'selected':'')+'>'+atlas[k].name+'</option>').join('')}
function pick(id,label,values,value){return '<label>'+label+'<select id="'+id+'">'+values.map(([n,t])=>'<option value="'+n+'" '+(n===value?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'}
function sidePicker(){return pick('team','Your command',[[0,'Blue army'],[1,'Red army'],[-1,'Observer · auto battle']],s.focusSide)+pick('level','Opponent',LEVELS.map((t,i)=>[i,t]),s.level)}
function matchup(){
  pop('duel','New battle','<div class="line">'+btn('south','South Asia')+btn('europe','Europe')+btn('west','N. America')+btn('islands','Pacific')+'</div>'+
  '<label>Red army<select id="redTeam">'+choices(s.codes[1])+'</select></label><label>Blue army<select id="blueTeam">'+choices(s.codes[0])+'</select></label>'+sidePicker()+
  pick('density','Starting bases',[[.5,'Sparse'],[1,'Standard'],[1.65,'Dense']],s.density)+
  '<small id="msg">Loading a map replaces this skirmish. Your other modes keep their own saves.</small>'+btn('go','Load map',true));
  for(const [id,blue,red] of [['south','IN','PK'],['europe','FR','DE'],['west','US','CA'],['islands','JP','KR']])$(id).onclick=()=>{$('blueTeam').value=blue;$('redTeam').value=red};
  $('go').onclick=()=>{
    const blue=$('blueTeam').value,red=$('redTeam').value;
    if(blue===red){$('msg').textContent='Choose two different countries.';return}
    newMap(blue,red,+$('density').value,6401,s.rate,+$('team').value,+$('level').value);saveFront();closePop(false);focusMap();
  };
}
function settings(mapOnly=false){
  const rows=[['cities','City names'],['borders','Province borders'],['bases','Bases during battle'],['fire','Firing effects'],['terrain','Province shading']];
  if(!mapOnly)rows.push(['sound','Sound effects']);
  pop('settings',mapOnly?'Map layers':'Settings',rows.map(([key,name])=>'<label class="check"><input type="checkbox" id="opt'+key+'" '+(prefs[key]?'checked':'')+'>'+name+'</label>').join('')+
    (mapOnly?'':sidePicker()+pick('production','Troop production',[.5,1,1.5,2].map(t=>[t,t+'×']),s.rate))+(!mapOnly?FortyAtlasGraphics.controls():'')+btn('apply','Apply',true));
  $('apply').onclick=()=>{
    for(const [key] of rows)prefs[key]=$('opt'+key).checked;
    if(!mapOnly){s.rate=+$('production').value;s.focusSide=+$('team').value;s.level=+$('level').value}
    saveFront();invalidate();closePop();
  };
}
function finish(){
  playing=false;saveFront();
  const name=s.win===2?'Draw':atlas[s.codes[s.win]].name+' wins';
  pop('result',name,'<p>Battle time <strong>'+clock(s.time)+'</strong> · '+s.serial+' troops deployed</p><p>'+s.bases.length+' bases survived. Cities changed hands '+(s.captured[0]+s.captured[1])+' times.</p>'+
    btn('again','Replay battle',true)+btn('editLayout','Edit starting layout')+btn('duel','New battle'));
  $('again').onclick=()=>{closePop(false);rewind();run()};
  $('editLayout').onclick=()=>{closePop(false);rewind()};$('duel').onclick=matchup;
}
names.forEach((name,i)=>{
  const b=document.createElement('button');b.dataset.type=i;b.title=name+' · '+instruction[i];b.setAttribute('aria-label',name);
  b.innerHTML=symbol(i)+name;
  b.onclick=()=>{tool=i;erasing=false;tipEnd=0;redraw();if(i===8&&s.cool[s.focusSide]>0)tell('Ready in '+Math.ceil(s.cool[s.focusSide])+'s')};
  $('types').append(b);
});
$('begin').onclick=run;$('reset').onclick=resetMenu;$('rewind').onclick=resetMenu;
$('change').onclick=$('new').onclick=matchup;$('settings').onclick=()=>settings();$('layers').onclick=()=>settings(true);$('back').onclick=menu;
$('mode').onclick=modeMenu;$('help').onclick=guide;
$('sound').onclick=()=>{prefs.sound=!prefs.sound;initSound();saveFront();redraw()};
$('close').onclick=()=>closePop();$('shade').onclick=e=>{if(e.target===$('shade'))closePop()};
function changeSpeed(delta){speed=speedList[(speedList.indexOf(speed)+delta+speedList.length)%speedList.length];saveFront();hud()}
$('slower').onclick=()=>changeSpeed(-1);$('rate').onclick=$('faster').onclick=()=>changeSpeed(1);
$('remove').onclick=()=>{erasing=!erasing;tipEnd=0;redraw()};
function swap(from,to){if(!from.length||started)return;to.push(s.bases.map(clean));s.bases=from.pop();saveFront();redraw()}
$('undo').onclick=()=>swap(historyBack,historyNext);$('redo').onclick=()=>swap(historyNext,historyBack);
$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(1/1.4);
$('focus').onclick=()=>focusMap(cam.k>baseline*1.01);
const touches=new Map();
let moved=false,anchor;
cvs.onpointerdown=e=>{
  cvs.setPointerCapture(e.pointerId);anchor=[e.clientX,e.clientY];
  touches.set(e.pointerId,anchor);moved=touches.size>1;
};
cvs.onpointermove=e=>{
  const p=touches.get(e.pointerId);if(!p){if(e.pointerType==="mouse"){pointer=[e.clientX,e.clientY];drawNeeded=true}return}pointer=null;
  let x=e.clientX,y=e.clientY;
  if(touches.size>1){
    const [u,v]=[...touches].find(a=>a[0]!==e.pointerId)[1];
    zoom(Math.hypot(u-x,v-y)/Math.max(1,Math.hypot(u-p[0],v-p[1])),(p[0]+u)/2,(p[1]+v)/2,(x+u)/2,(y+v)/2);
  }else{
    if(!moved&&Math.hypot(x-anchor[0],y-anchor[1])<6)return;
    moved=true;cam.x=clamp(cam.x-(x-p[0])/cam.k,-.1*s.W,1.1*s.W);cam.y=clamp(cam.y-(y-p[1])/cam.k,-.1*s.H,1.1*s.H);
    invalidate();
  }
  touches.set(e.pointerId,[x,y]);
};
cvs.onpointerup=e=>{if(touches.has(e.pointerId)&&!moved&&!dialog)edit(e.clientX,e.clientY);touches.delete(e.pointerId)};
cvs.onlostpointercapture=cvs.onpointercancel=e=>touches.delete(e.pointerId);
cvs.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002),e.clientX,e.clientY)},{passive:false});
window.onresize=resizeMap;
window.onkeydown=e=>{
  if(e.key==='Escape'){if(dialog)closePop();else menu();return}
  if(dialog)return;
  if(e.code==='Space'){e.preventDefault();run()}
  if(e.key==='+'||e.key==='=')zoom(1.4);
  if(e.key==='-')zoom(1/1.4);
  if(/^[1-9]$/.test(e.key)){const b=$('types').children[+e.key-1];if(!b.hidden)b.click()}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=resume=false;saveFront();redraw()}});
let lastHUD=0;
function frame(now){
  FortyScale.sample(now,playing&&document.getElementById("fortyOpening")==null);
  let elapsed=Math.min(.2,(now-last)*.001);last=now;
  if(playing){
    const before=s.kills[0]+s.kills[1];
    lag+=speed*elapsed;
    while(lag>=.05&&s.win<0){stepFront(s);lag-=.05;drawNeeded=true}
    if(before!==s.kills[0]+s.kills[1])sound(85+Math.random()*40,.023,.105);
    if(s.win>=0)finish();else if(now-prevSave>4500){saveFront();prevSave=now}
  }
  if(now-lastHUD>160){hud();lastHUD=now}
  if(drawNeeded){paintFront();lastDraw=now}
  requestAnimationFrame(frame);
}
cvs.onpointerleave=()=>{pointer=null;drawNeeded=true};window.addEventListener("pagehide",saveFront);restore();resizeMap();document.fonts.ready.then(()=>invalidate());paintFront();requestAnimationFrame(frame);
