'use strict';
const $=k=>document.getElementById(k),WORLD_SAVE='forty.world.sandbox.1',speeds=[.25,.5,1,2,4,8];
let world=freshWorld(),picks=[null,null],next=0,focus=0,team=0,tool=7,speed=1,playing=true,modal=false,saveOK=true;
let intervening=false,peaceTool=null,diplomacyTarget=null;
let lastSave=0,lastUI=0,lastTick=performance.now(),lag=0,toastId,drawNext=true,needSave=false;
let settings={labels:true,cities:true,provinces:true,grid:true,follow:true,allianceView:false,density:.64,rate:1,sound:true};
const worldNames=[...names,'Bomber'];
const current=()=>world.wars.find(s=>s.id===focus);
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const name=k=>atlas[k].name;
const owner=k=>sovereign(world,k);
const fullName=k=>name(owner(k)||k);
const btn=(id,text,primary=false)=>'<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+text+'</button>';
function invalidate(){dirty=drawNext=true}
function save(){
  try{
    const data={world:packWorld(world),settings,speed,focus,team,tool,picks,next,view,global:view.k<=fitZoom*1.01};
    localStorage.setItem(WORLD_SAVE,JSON.stringify(data));saveOK=true;needSave=false;
  }catch{if(saveOK)notify('Browser storage full · keep this tab open');saveOK=false}
}
function load(){
  try{
    let data=JSON.parse(localStorage.getItem(WORLD_SAVE));if(!data)return false;
    world=unpackWorld(data.world);playing=false;settings={...settings,...data.settings};delete settings.quickStart;speed=data.speed;focus=data.focus;team=data.team;tool=data.tool;
    next=data.next;picks=(data.picks||[null,null]).map(k=>k?owner(k):null);if(picks[0]&&picks[0]===picks[1])picks[1]=null;
    if(data.global)return false;
    view=data.view;return true;
  }catch{world=freshWorld();focus=0;picks=[null,null];return false}
}
let audioCtx;
function beep(hz=540){
  if(!settings.sound||!audioCtx)return;
  const t=audioCtx.currentTime,o=audioCtx.createOscillator(),gain=audioCtx.createGain();
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.42,t+.09);
  gain.gain.setValueAtTime(.045,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.1);
  gain.connect(audioCtx.destination);o.connect(gain);o.start();o.stop(t+.1);
}
document.addEventListener('pointerdown',()=>{
  if(settings.sound)try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume()}catch{}
});
document.addEventListener('click',e=>{if(e.target.closest('button'))beep()});
function notify(message){
  clearTimeout(toastId);$('toast').textContent=message;$('toast').hidden=false;
  toastId=setTimeout(()=>$('toast').hidden=true,2600);
}
function drawChoice(i){
  const k=picks[i],el=$('team'+i),saved=k?savedCounts(world,k):null;
  el.title=saved?saved[0]+' saved bases · '+saved[1]+' saved troops':'';
  el.classList.toggle('picking',next===i);
  el.innerHTML=(k?flagArt(owner(k)):'<i>'+icon('plus')+'</i>')+'<div><small>'+(i?'Country B':'Country A')+'</small><strong>'+(k?fullName(k):'Select country')+'</strong></div><i>'+icon('down')+'</i>';
}
function stats(){
  $('clock').textContent=fmt(world.time);
  $('warCount').textContent=world.wars.length;$('allianceCount').textContent=world.alliances.length;
  $('rate').textContent=speed+'×';
  $('slower').disabled=speed===speeds[0];$('faster').disabled=speed===speeds.at(-1);
  const s=current();
  if(s){
    const counts=[0,0],units=[0,0];for(let b of s.bases)counts[b.side]++;for(let u of s.units)if(u.hp>0)units[u.side]++;
    for(let i=0;i<2;i++){
      const el=$('army'+i),desc=counts[i]+' bases · '+units[i]+' units';
      el.querySelector('small').textContent=desc;
      el.title=desc;
    }
    const t=transferStats(s);
    const hint=!intervening?'Observing both sides · transfers '+t.used.reduce((a,b)=>a+b,0)+'/'+t.limit.reduce((a,b)=>a+b,0):tool===7?'Tap to rally forces':tool===8?(s.cool[team]>0?'Airstrike ready in '+Math.ceil(s.cool[team])+'s':'Tap a strike target'):tool===6?'Fleet: press again or tap friendly coast':'Press a unit to spawn it, or tap friendly land';
    $('orders').innerHTML='<span>'+hint+'</span><b>'+fmt(s.time)+' · '+(playing?'Live':'Paused')+'</b>';
  }
}
function hud(){
  const s=current();
  $('setup').hidden=!!s;$('fight').hidden=!s;$('desk').classList.toggle('battle',!!s);document.body.classList.toggle('active',!!s);
  $('play').innerHTML=icon(playing?'pause':'play');$('play').setAttribute('aria-label',playing?'Pause world':'Play world');
  $('play').disabled=false;$('alliances').classList.toggle('allianceActive',settings.allianceView);
  if(s){
    $('types').hidden=false;$('intervene').textContent=intervening?'Stop intervening':'Intervene';$('intervene').setAttribute('aria-pressed',intervening);
    for(let i=0;i<2;i++){
      const k=s.codes[i],el=$('army'+i);
      el.innerHTML=flagArt(owner(k))+'<div><b>'+name(owner(k))+'</b><small></small></div>';
      el.classList.toggle('active',intervening&&team===i);el.setAttribute('aria-pressed',intervening&&team===i);
    }
    [...$('types').children].forEach((el,i)=>{el.classList.toggle('chosen',i===tool);el.setAttribute('aria-pressed',tool===i)});
  }else{
    drawChoice(0);drawChoice(1);
    const pair=picks.every(Boolean),battle=pair?bilateralWar(world,...picks):null,allied=pair&&allies(world,...picks);
    $('forces').disabled=!picks[0]||!!warAt(world,picks[0]);
    $('begin').textContent=battle?'Make peace':'Declare war';
    $('begin').disabled=!pair||(!battle&&!!canStart(world,...picks));
    $('begin').title=pair&&!battle?canStart(world,...picks):'';
    $('ally').textContent=allied?'Leave alliance':'Form alliance';
    $('ally').disabled=!pair||(!allied&&!!canAlly(world,...picks));
    $('ally').title=pair&&!allied?canAlly(world,...picks):'';
    $('viewWar').hidden=!battle;
    $('relationStatus').textContent=pair?(battle?'At war':allied?'Allied':warAt(world,picks[0])||warAt(world,picks[1])?'Neutral · active war elsewhere':'Neutral / at peace'):'Choose two countries';
    $('relationStatus').dataset.state=battle?'war':allied?'allied':'neutral';
    $('clear').disabled=!picks.some(Boolean);
    $('swap').disabled=!picks.some(Boolean);
    $('message').textContent=peaceTool?peaceTool.label+' · tap the map':diplomacyTarget?'Choose a country for '+(diplomacyTarget.kind==='war'?'this war':'an alliance'):pair?'Choose a diplomatic action':next?'Select another country':'Observer mode · select a country';
  }
  stats();drawNext=true;
}
function choose(k,search=false){
  if(current()){focus=0;intervening=false}
  if(!powers.includes(k))return;
  k=owner(k);
  if(diplomacyTarget){finishTarget(k);return}
  if(picks[1-next]&&owner(picks[1-next])===owner(k)){
    if(picks[1-next]===k){next=1-next;picks[next]=null}
    else{notify('These territories have the same owner');return}
  }else{picks[next]=k;next=1-next}
  hud();refreshArea();if(search&&picks.every(Boolean))frameKeys(picks);else if(search)fullView();
  invalidate();beep(440);needSave=true;
}
function clearChoice(){
  peaceTool=null;diplomacyTarget=null;picks=[null,null];next=0;hud();invalidate();needSave=true;
}
function swap(){picks.reverse();next=1-next;hud();invalidate();needSave=true}
function randomPair(){
  let candidates=powers.filter(k=>owner(k)===k);
  if(candidates.length<2){notify('No free pair of territories');return}
  const a=candidates[Math.floor(Math.random()*candidates.length)],center=paths[a].center;
  const distance=k=>Math.hypot(...paths[k].center.map((n,i)=>n-center[i]));
  const close=candidates.filter(k=>owner(k)!==owner(a)).sort((k,l)=>distance(k)-distance(l)).slice(0,5);
  if(!close.length){notify('No free rivals left');return}
  picks=[a,close[Math.floor(Math.random()*close.length)]];next=0;hud();frameKeys(picks);needSave=true;
}
function enter(s,look=true){
  focus=s.id;peaceTool=null;diplomacyTarget=null;intervening=false;team=0;tool=7;picks=[null,null];next=0;hud();refreshArea();if(look)frameFront(s);invalidate();needSave=true;
}
function overview(){
  focus=0;intervening=false;clearChoice();fullView();save();
}
function begin(){
  const battle=bilateralWar(world,...picks);if(battle){peaceDialog(battle);return}
  const why=canStart(world,...picks);if(why){notify(why);return}
  const s=startConflict(world,...picks,settings.density);
  s.rate=settings.rate;playing=true;lag=0;
  enter(s,settings.follow);save();beep(195);
  notify(name(owner(s.codes[0]))+' vs '+name(owner(s.codes[1])));
}
function endWar(report){
  const summary=outcome(report);
  if(focus===report.id){focus=0;picks=[null,null];next=0}
  if(!current())intervening=false;
  hud();refreshArea();invalidate();save();notify(summary);
}
function outcome(r){
  return r.win===2?name(r.codes[0])+' and '+name(r.codes[1])+' made peace':name(r.owners[r.win])+' took '+name(r.codes[1-r.win]);
}
function toggle(){
  if(modal)return;
  playing=!playing;lag=0;hud();save();
}
function changeSpeed(n){
  speed=speeds[(speeds.indexOf(speed)+speeds.length+n)%speeds.length];hud();needSave=true;
}
function tap(x,y){
  if(peaceTool){
    const [mx,my]=toMap(x,y),op=peaceTool,key=op.key;
    const why=op.kind==='add'?addStandingForce(world,key,op.type,mx,my):issuePeaceOrder(world,key,mx,my,op.kind==='patrol');
    if(why){notify(why);return}
    peaceTool=null;if(op.kind!=='add')playing=true;
    hud();invalidate();save();notify(op.kind==='add'?'Standing force placed':'Peace-time order set');return;
  }
  for(const v of world.wars)if(isStrategic(v)){
    const [a,h]=loc(v,v.W*.5,v.H*.5);
    if(Math.hypot(a-x,h-y)<16){enter(v);return}
  }
  const k=regionAt(x,y),s=current(),b=warAt(world,k);
  if(!s||!intervening){
    if(k){if(diplomacyTarget)choose(k);else inspectNation(k)}
    else notify('Tap land or use Find country');
    return;
  }
  const [a,h]=toMap(x,y),u=(a-s.x)*s.k,v=(h-s.y)*s.k;
  if(k&&!warTerritories(s).includes(k)){notify('Use New war to select more countries');return}
  const error=assign(s,u,v,team,tool);
  if(error){notify(error);return}
  stats();drawNext=true;beep(220);needSave=true;
  notify(tool>6?(tool===7?'Rally set for 16 seconds':'Airstrike launched'):(worldNames[tool]+' deployed'));
}
function close(){
  modal=false;$('shade').hidden=true;$('dialog').replaceChildren();lastTick=performance.now();hud();
}
function pop(title,content){
  modal=true;$('hoverName').hidden=true;cursorKey='';drawNext=true;
  $('toast').hidden=true;$('shade').hidden=false;$('title').textContent=title;
  $('dialog').innerHTML=content;$('dialog').parentElement.scrollTop=0;
}
function picker(i){
  next=i;drawNext=true;
  pop(i?'Choose second country':'Choose first country','<input id="filter" type="search" placeholder="Search by country or capital" aria-label="Search countries" autocomplete="off"><div id="searchList"></div>');
  const refresh=()=>{
    const str=$('filter').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const keys=powers.filter(k=>owner(k)===k&&territoriesOf(world,k).some(t=>norm(name(t)+' '+atlas[t].cities[0][0]+' '+t).includes(str)));
    $('searchList').innerHTML=keys.map(k=>'<button data-code="'+k+'">'+flagArt(owner(k))+fullName(k)+'<small>'+(warAt(world,k)?'At war':allianceOf(world,k)?'Allied':savedCounts(world,k)?savedCounts(world,k).join(' bases · ')+' troops':atlas[k].cities[0][0])+'</small></button>').join('')||'<p>No matching country</p>';
    $('searchList').scrollTop=0;
  };
  $('filter').oninput=refresh;
  $('searchList').onclick=e=>{
    const target=e.target.closest('[data-code]');if(!target)return;
    close();choose(target.dataset.code,true);
  };
  refresh();$('filter').focus();
}
function peaceDialog(s){
  if(!s)return;
  pop('Make peace?','<p>'+s.codes.map(name).join(' and ')+' will end their war. Surviving troops and forts remain in place. No land is annexed.</p>'+btn('keepWar','Cancel')+btn('confirmPeace','Make peace',true));
  $('keepWar').onclick=close;$('confirmPeace').onclick=()=>{s.win=2;const report=resolveConflict(world,s);close();endWar(report)};
}
function eventText(e){
  const n=e.codes.map(name);
  return e.kind==='justify'?n[0]+' began a fictional justification against '+n[1]:e.kind==='cancel'?'Justification cancelled: '+n.join(' / '):e.kind==='ai-war'?n[0]+' completed AI justification and declared war on '+n[1]:e.kind==='money'?n[0]+' treasury edited':e.kind==='alliance'?n.join(' and ')+' joined an alliance':e.kind==='leave'?n[0]+' left an alliance':e.kind==='war'?n.join(' and ')+' entered a war':e.kind==='peace'?n.join(' and ')+' made peace':n[0]+' annexed '+n[1];
}
function warsMenu(){
  pop('World history','<small class="label">Active wars · '+world.wars.length+'</small>'+
    (world.wars.map(s=>'<div class="historyRow"><button class="warLink" data-war="'+s.id+'"><b>'+s.codes.map(k=>name(owner(k))).join(' vs ')+'</b><small>'+fmt(s.time)+'</small></button><button data-peace="'+s.id+'">Peace</button></div>').join('')||'<p>The world is at peace. Select countries to change their relations.</p>')+
    btn('more','Diplomacy',true)+btn('alliancesMenu','Alliances')+btn('toggleAI',world.ai.enabled?'Pause AI politics':'Enable AI politics')+
    '<small class="label">AI justifications · '+world.ai.plans.length+'</small>'+
    (world.ai.plans.map(p=>'<p class="report">'+name(p.a)+' against '+name(p.b)+' · '+Math.max(0,Math.ceil(p.ready-world.time))+'s remaining</p>').join('')||'<p>No pending justifications.</p>')+
    '<small class="label">Diplomatic history</small>'+
    (world.diplomaticEvents.map(e=>'<p class="report">'+eventText(e)+' · '+fmt(e.time)+'</p>').join('')||'<p>No diplomatic events yet.</p>')+
    (world.reports.length?'<small class="label">War results</small>'+world.reports.map(r=>'<p class="report">'+outcome(r)+' · '+fmt(r.duration)+'</p>').join(''):''));
  document.querySelectorAll('[data-war]').forEach(b=>b.onclick=()=>{const s=world.wars.find(w=>w.id===+b.dataset.war);close();enter(s)});
  document.querySelectorAll('[data-peace]').forEach(b=>b.onclick=()=>peaceDialog(world.wars.find(w=>w.id===+b.dataset.peace)));
  $('more').onclick=()=>{close();overview()};$('alliancesMenu').onclick=allianceMenu;$('toggleAI').onclick=()=>{world.ai.enabled=!world.ai.enabled;save();warsMenu()};
}
function allianceMenu(){
  const list=world.alliances.map((g,i)=>'<section class="allianceCard"><h3><span style="color:'+allianceColor(g)+'">●</span> Alliance '+(i+1)+' · '+g.length+' members</h3>'+g.map(k=>'<div>'+flagArt(k)+'<b>'+name(k)+'</b><button data-leave="'+k+'">Leave</button></div>').join('')+'</section>').join('');
  pop('Alliance view','<p>Alliances are political groups. Members remain independent and retain their own land. Alliances do not automatically start wars.</p>'+btn('showAllianceMap',settings.allianceView?'Return to political map':'Show alliance map',true)+
    (list||'<p>No alliances yet. Select two countries and choose Form alliance.</p>')+btn('closeAlliances','Back to diplomacy'));
  $('showAllianceMap').onclick=()=>{settings.allianceView=!settings.allianceView;focus=0;intervening=false;close();fullView();invalidate();save()};
  $('closeAlliances').onclick=()=>{close();focus=0;intervening=false;hud();refreshArea();invalidate();save()};
  document.querySelectorAll('[data-leave]').forEach(b=>b.onclick=()=>{const k=b.dataset.leave;leaveAlliance(world,k);save();invalidate();allianceMenu()});
}
function inspectNation(key){
  key=owner(key);if(!key)return;
  focus=0;intervening=false;peaceTool=null;diplomacyTarget=null;picks=[key,null];next=1;
  hud();refreshArea();invalidate();save();
  const battle=warAt(world,key),group=allianceOf(world,key),counts=savedCounts(world,key)||[0,0],plan=world.ai.plans.find(p=>p.a===key);
  pop(name(key)+' · Politics','<div class="countrySummary">'+flagArt(key)+'<div><strong>'+name(key)+'</strong><small>'+(battle?'At war':group?'Alliance member':'Independent · at peace')+' · '+territoriesOf(world,key).length+' territories</small></div></div>'+(plan?'<p>AI justification: '+name(plan.b)+' · '+Math.max(0,Math.ceil(plan.ready-world.time))+'s remaining</p>':'')+
    '<label>Money (fictional credits)<input id="moneyValue" type="number" min="0" max="1000000000000" step="1" value="'+treasury(world,key)+'"></label>'+btn('setMoney','Set money')+
    '<small class="label">Diplomatic actions</small>'+
    (!battle?btn('nationWar','Declare war',true):btn('nationPeace','Make peace',true)+btn('nationObserve','Observe war'))+
    btn('nationAlliance','Form / join alliance')+(group?btn('nationLeave','Leave alliance'):'')+
    (!battle?btn('nationForces','Standing forces · '+counts[1]+' units'):'')+
    btn('nationCenter','Center country')+btn('nationBack','Close'));
  $('setMoney').onclick=()=>{const reason=setTreasury(world,key,$('moneyValue').value);if(reason){notify(reason);return}save();notify('Money updated');inspectNation(key)};
  if($('nationWar'))$('nationWar').onclick=()=>startTarget(key,'war');
  if($('nationPeace'))$('nationPeace').onclick=()=>peaceDialog(battle);
  if($('nationObserve'))$('nationObserve').onclick=()=>{close();enter(battle)};
  $('nationAlliance').onclick=()=>startTarget(key,'alliance');
  if($('nationLeave'))$('nationLeave').onclick=()=>{leaveAlliance(world,key);save();invalidate();inspectNation(key)};
  if($('nationForces'))$('nationForces').onclick=forcesMenu;
  $('nationCenter').onclick=()=>{close();frameKeys([key]);invalidate();save()};
  $('nationBack').onclick=close;
}
function startTarget(key,kind){
  picks=[key,null];next=1;diplomacyTarget={key,kind};close();hud();invalidate();save();
}
function finishTarget(key){
  const target=diplomacyTarget;if(!target)return;
  const a=target.key,b=owner(key);if(a===b){notify('Choose a different country');return}
  const why=target.kind==='war'?canStart(world,a,b):canAlly(world,a,b);
  if(why){notify(why);return}
  picks=[a,b];next=0;diplomacyTarget=null;frameKeys(picks);hud();invalidate();
  pop(target.kind==='war'?'Declare war?':'Form alliance?','<p>'+name(a)+(target.kind==='war'?' will declare a fictional war on ':' will form or join an alliance with ')+name(b)+'.</p>'+btn('cancelTarget','Cancel')+btn('confirmTarget',target.kind==='war'?'Declare war':'Form alliance',true));
  $('cancelTarget').onclick=close;$('confirmTarget').onclick=()=>{close();if(target.kind==='war')begin();else allianceAction()};
}
function forcesMenu(){
  const key=picks[0];if(!key)return;
  const counts=savedCounts(world,key)||[0,0];
  pop(name(key)+' · Standing forces','<p>'+counts[0]+' bases and forts · '+counts[1]+' mobile units. Forts stay fixed. Select a troop or order, then tap its map location.</p>'+
    '<div class="forceGrid">'+[0,1,2,3,4,5,6,9].map(i=>'<button data-raise="'+i+'">'+symbol(i)+worldNames[i]+'</button>').join('')+'</div>'+
    btn('movePeace','Move troops')+btn('patrolPeace','Patrol')+btn('stopPeace','Stop movement')+btn('backForces','Back to diplomacy'));
  const choice=(kind,label,type)=>{peaceTool={kind,key,label,type};close();hud();invalidate()};
  document.querySelectorAll('[data-raise]').forEach(b=>b.onclick=()=>choice('add','Place '+worldNames[+b.dataset.raise],+b.dataset.raise));
  $('movePeace').disabled=!counts[1];$('patrolPeace').disabled=!counts[1];$('stopPeace').disabled=!counts[1];
  $('movePeace').onclick=()=>choice('move','Move '+name(key)+' troops');
  $('patrolPeace').onclick=()=>choice('patrol','Patrol '+name(key)+' troops');
  $('stopPeace').onclick=()=>{stopPeaceOrders(world,key);peaceTool=null;close();invalidate();save();notify('Movement stopped')};
  $('backForces').onclick=()=>{peaceTool=null;close();invalidate()};
}
function allianceAction(){
  if(!picks.every(Boolean))return;
  const [a,b]=picks;
  if(allies(world,a,b)){
    pop('Leave alliance?','<p>'+name(a)+' will leave its current alliance. Other members stay allied.</p>'+btn('cancelLeave','Cancel')+btn('confirmLeave','Leave alliance',true));
    $('cancelLeave').onclick=close;$('confirmLeave').onclick=()=>{leaveAlliance(world,a);close();invalidate();save();notify(name(a)+' left its alliance')};
  }else{
    const why=formAlliance(world,a,b);if(why){notify(why);return}
    hud();invalidate();save();notify(name(a)+' and '+name(b)+' are allied');
  }
}
function modes(){
  pop('Game modes',btn('goWorld','World map',true)+btn('goQuick','Skirmish')+btn('goCampaign','World conquest')+btn('goRoyale','Battle royale')+'<small>Each mode has its own save on this device.</small>');
  $('goWorld').onclick=()=>{close();overview()};
  for(let [id,url] of [['goQuick','skirmish.html'],['goCampaign','campaign.html'],['goRoyale','campaign.html?royale=1']]){
    $(id).onclick=()=>{save();location.href=url};
  }
}
function menu(){
  pop('Atlas Front',btn('stay','Back to map',true)+btn('newBattle','Diplomacy')+btn('list','World history')+btn('menuAlliances','Alliances')+btn('modes','Game modes')+btn('guide','How to play')+btn('options','Settings')+btn('fresh','Reset world')+
  '<small>'+(saveOK?'Your world saves automatically in this browser.':'Storage unavailable. Keep this tab open to continue.')+'</small>');
  $('stay').onclick=close;$('newBattle').onclick=()=>{close();overview()};
  $('list').onclick=warsMenu;$('menuAlliances').onclick=allianceMenu;$('modes').onclick=modes;$('guide').onclick=guide;$('options').onclick=()=>options();
  $('fresh').onclick=()=>{pop('Reset world?','<p>This clears alliances, diplomatic history, wars, saved troops and forts, results and territory changes on this world map. Your other modes are unaffected.</p>'+btn('cancel','Keep this world',true)+btn('confirm','Reset world'));
    $('cancel').onclick=close;$('confirm').onclick=()=>{playing=true;world=freshWorld();focus=0;close();overview()}};
}
function guide(){
  pop('How to play','<p><strong>You are the observer.</strong> No nation belongs to you. Tap a country to inspect politics, edit its fictional treasury or choose a diplomatic action. Declare war selects that country as the attacker; choose a target and confirm. AI nations develop and justify fictional conflicts against neighbors before declaring; you can disable AI politics in World history. Your declarations are instant after choosing a target. Selection alone never starts a war. Money is editable sandbox currency; placement remains free. Choose Forces when a country is at peace to place, move or patrol its standing game pieces.</p><p><strong>Alliances.</strong> Allied nations remain separate; you can view alliance blocs on the map and see all members in the alliance list. Countries can leave at any time. An ally does not automatically join a conflict.</p><p><strong>Observe or intervene.</strong> Wars run independently. Use Wars and history to watch any active war, or make peace. Tool buttons let you optionally intervene on either side. Set Stop intervening to return to observation. Each country currently fights on one front at a time. Water crossings use abstract transfer slots: ships and aircraft allow more simultaneous transfers, while other game pieces must wait for smaller groups to finish.</p><p>Conquered land joins one sovereign. Surviving troops and forts retain their locations between wars. Peace ends a war without annexing land. All diplomatic changes are saved locally.</p><p>Pinch or scroll to zoom. Drag to pan. Space pauses the world.</p><small>Forty Studios · fictional political sandbox. Illustrative borders from Natural Earth via QGIS.</small>'+btn('gotIt','Back to map',true));
  $('gotIt').onclick=close;
}
function options(layers=false){
  const list=[['labels','Country and ocean names'],['cities','City names'],['provinces','Province borders'],['grid','Ocean grid']];
  if(!layers)list.push(['follow','Zoom to new wars'],['sound','Sound effects']);
  const select=(id,title,opts)=>'<label>'+title+'<select id="'+id+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+(settings[id]===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  pop(layers?'Map layers':'Settings',list.map(([id,t])=>'<label class="check"><input id="'+id+'" type="checkbox" '+(settings[id]?'checked':'')+'>'+t+'</label>').join('')+
    (layers?'':'<label class="check"><input id="autoPolitics" type="checkbox" '+(world.ai.enabled?'checked':'')+'>Independent AI nations</label>'+select('density','Starting bases for new countries',[[.35,'Sparse'],[.64,'Standard'],[1,'Dense']])+select('rate','Troop production',[[.5,'0.5×'],[1,'1×'],[1.5,'1.5×'],[2,'2×']]))+btn('apply','Apply',true));
  $('apply').onclick=()=>{
    list.forEach(([id])=>settings[id]=$(id).checked);
    if(!layers){world.ai.enabled=$('autoPolitics').checked;settings.density=+$('density').value;settings.rate=+$('rate').value;world.wars.forEach(s=>s.rate=settings.rate)}
    close();save();invalidate();
  };
}
worldNames.forEach((name,i)=>{
  let b=document.createElement('button');b.innerHTML=symbol(i)+name;
  b.title=(i<7||i===9)?'Spawn '+name+' · tap the map to place more':name;b.setAttribute('aria-label',(i<7||i===9)?'Spawn '+name:name);
  b.onclick=()=>{
    tool=i;hud();needSave=true;const s=current();
    if(!s)return;
    intervening=true;hud();if(i===7||i===8)return;
    const [mx,my]=toMap(cx,cy),x=(mx-s.x)*s.k,y=(my-s.y)*s.k;
    const result=quickDeploy(s,team,i,x,y);
    if(result.error){notify(result.error);return}
    stats();drawNext=true;beep(220);notify(name+' deployed');
  };
  $('types').append(b);
});
$('home').onclick=overview;
$('focus').onclick=()=>{const s=current();if(s)frameFront(s);else if(picks.some(Boolean))frameKeys(picks.filter(Boolean));else if(world.wars.length)enter(world.wars[0]);else fullView()};
$('worldMode').onclick=modes;$('back').onclick=menu;$('help').onclick=guide;
$('settings').onclick=()=>options();$('layers').onclick=()=>options(true);
$('wars').onclick=warsMenu;$('newWar').onclick=overview;
$('find').onclick=()=>{if(current())overview();picker(next)};
$('team0').onclick=()=>picker(0);$('team1').onclick=()=>picker(1);
$('army0').onclick=()=>{team=0;hud()};$('army1').onclick=()=>{team=1;hud()};
$('clear').onclick=clearChoice;$('swap').onclick=swap;$('shuffle').onclick=randomPair;
$('plus').onclick=()=>zoom(1.6);$('minus').onclick=()=>zoom(1/1.6);
$('begin').onclick=begin;$('play').onclick=toggle;
$('forces').onclick=forcesMenu;$('ally').onclick=allianceAction;$('alliances').onclick=allianceMenu;$('viewWar').onclick=()=>{const s=bilateralWar(world,...picks);if(s)enter(s)};
$('peaceNow').onclick=()=>peaceDialog(current());$('intervene').onclick=()=>{intervening=!intervening;hud();refreshArea();invalidate()};
$('faster').onclick=$('rate').onclick=()=>changeSpeed(1);$('slower').onclick=()=>changeSpeed(-1);
$('close').onclick=close;$('shade').onclick=e=>{if(e.target===$('shade'))close()};
const touches=new Map();let drag=false,origin,hoverTime=0;
function leave(){cursorKey='';$('hoverName').hidden=true;drawNext=true}
cv.onpointerleave=leave;
cv.onpointerdown=e=>{
  leave();cv.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY];
  touches.set(e.pointerId,origin);drag=touches.size>1;
};
cv.onpointermove=e=>{
  const x=e.clientX,y=e.clientY,p=touches.get(e.pointerId);
  if(!p){
    if(e.pointerType!=='mouse'||performance.now()-hoverTime<25)return;
    hoverTime=performance.now();const k=regionAt(x,y);cursorKey=k;
    const tag=$('hoverName');tag.hidden=!k||!!current();cv.style.cursor=current()&&intervening?'crosshair':k?'pointer':'grab';
    if(!tag.hidden){
      tag.textContent=fullName(k);tag.style.left=Math.min(x+12,W-tag.offsetWidth-6)+'px';tag.style.top=y+15+'px';
    }
    drawNext=true;return;
  }
  if(touches.size>1){
    const [u,v]=[...touches].find(a=>a[0]!==e.pointerId)[1];
    zoom(Math.hypot(u-x,v-y)/Math.max(1,Math.hypot(u-p[0],v-p[1])),(p[0]+u)/2,(p[1]+v)/2,(x+u)/2,(y+v)/2);
  }else{
    if(!drag&&Math.hypot(x-origin[0],y-origin[1])<5)return;
    drag=true;view.x-=(x-p[0])/view.k;view.y-=(y-p[1])/view.k;boundView();
  }
  touches.set(e.pointerId,[x,y]);needSave=true;
};
cv.onpointerup=e=>{if(touches.has(e.pointerId)&&!drag&&!modal)tap(e.clientX,e.clientY);touches.delete(e.pointerId)};
cv.onlostpointercapture=cv.onpointercancel=e=>touches.delete(e.pointerId);
cv.addEventListener('wheel',e=>{
  e.preventDefault();leave();zoom(Math.exp(-clamp(e.deltaY,-155,155)*.0027),e.clientX,e.clientY);needSave=true;
},{passive:false});
window.onkeydown=e=>{
  if(e.key==='Escape'){if(peaceTool||diplomacyTarget){peaceTool=null;diplomacyTarget=null;hud();return}modal?close():menu();return}
  if(modal)return;
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='+'||e.key==='=')zoom(1.5);if(e.key==='-')zoom(1/1.5);
  if(e.key==='Home')overview();
  if(current()&&/^[1-9]$/.test(e.key))$('types').children[+e.key-1].click();
};
window.onresize=()=>{
  const wasFull=view.k<=fitZoom*1.01,rotated=(W>H)!==(innerWidth>innerHeight);
  resize();hud();if(wasFull)fullView();else if(rotated&&current())frameFront(current());
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;save();hud()}});
window.addEventListener('pagehide',save);
function loop(now){
  const dt=Math.max(0,Math.min(.18,(now-lastTick)*.001));lastTick=now;
  if(playing&&!modal){
    lag+=dt*speed;
    const budget=performance.now()+20;
    while(lag>=.05&&playing){
      const diplomaticChange=runWorld(world,endWar,true);if(diplomaticChange){hud();invalidate()}lag-=.05;drawNext=true;needSave=true;
      if(performance.now()>budget){lag=Math.min(.2,lag);break}
    }
  }
  if(dirty||drawNext){draw();drawNext=false}
  if(playing&&!modal&&now-lastUI>180){stats();lastUI=now}
  if(needSave&&now-lastSave>5000){save();lastSave=now}
  requestAnimationFrame(loop);
}
initGeometry();const customView=load();hud();resize();if(!customView)fullView();draw();
document.fonts.ready.then(invalidate);requestAnimationFrame(loop);
