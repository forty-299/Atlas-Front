'use strict';
const $=id=>document.getElementById(id);
const iconPaths={
menu:'M3 6H21 M3 12H21 M3 18H21',close:'M5 5L19 19M19 5L5 19',plus:'M12 4V20M4 12H20',minus:'M4 12H20',
globe:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M2 12H22 M12 2C6 7 6 17 12 22C18 17 18 7 12 2Z',
focus:'M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12 M12 1V6 M12 18V23 M1 12H6 M18 12H23 M13 12A1 1 0 1 1 11 12A1 1 0 1 1 13 12',
coin:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M17.7 12A5.7 5.7 0 1 1 6.3 12A5.7 5.7 0 1 1 17.7 12',
pin:'M12 22S4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22Z M15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
city:'M2 21H22 M4 21V9H10 M10 21V3H20V21 M14 7H16 M14 11H16 M14 15H16',
help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M9 9C9 5 16 5 15 9Q15 11 12 12V14 M12 17H12.1',
play:'M6 3L21 12L6 21Z',pause:'M5 4H10V20H5Z M14 4H19V20H14Z',
army:'M4 14L8 7H21L25 11H41V14H26V16H4ZM5 18H32L36 22H1ZM4 24H32Q36 24 33 28L29 32H8L3 28Q0 24 4 24ZM8 26V29H12V26ZM17 26V29H21V26ZM26 26V29H30V26Z',
navy:'M17 2H20V6H24V9H28V15H34V18H8V15H13V9H17ZM1 20H28L41 16L34 27H7ZM3 30L9 28L15 30L21 28L27 30L33 28L39 30V33L33 31L27 33L21 31L15 33L9 31L3 33Z',
air:'M21 0Q24 1 24 12L40 21V25L24 21L23 28L29 32V35L21 33L13 35V32L19 28L18 21L2 25V21L18 12Q18 1 21 0Z',
recruit:'M9 13C2 27 29 26 22 13ZM5 12H26L23 10Q23 4 17 3H13Q7 4 7 10ZM0 33V30Q0 25 10 23L15 27L20 23L26 25V33ZM31 12H35V18H41V22H35V28H31V22H25V18H31Z',
fort:'M5 3H12V9H17V3H24V9H29V3H36V14L33 17V28L37 29V33H25V25Q21 19 17 25V33H4V29L8 28V17L5 14ZM11 12V15H30V12Z'
};
function icon(name){
  let big=MODES.includes(name),solid=big||['play','pause'].includes(name);
  return '<svg aria-hidden="true" viewBox="0 0 '+(big?'42 36':'24 24')+'" fill="'+(solid?'currentColor':'none')+'" stroke="'+(solid?'none':'currentColor')+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path fill-rule="evenodd" d="'+iconPaths[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const royalMode=new URLSearchParams(location.search).has('royale');
const KEY='forty.atlasfront.world.'+(royalMode?'royal':'standard');
const initial=royalMode?royale:campaign;
let state=initial(),chosen=state.cities[0].id,mode='army',portion=65,speed=1,running=false,modal='',message='',until=0,transfer=false,canSave=true;
let resume=null,lastSave=0,lastHUD=0,aim=null,held=null;
const current=()=>lookup(state,chosen);
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
function load(){
  try{
    let r=JSON.parse(localStorage.getItem(KEY));
    if(!r||!r.s||!powers.includes(r.s.home)||!powers.includes(r.s.rival)||!r.s.cities?.length||r.s.ended==='defeat')return;
    state=r.s;chosen=r.id;speed=r.speed||1;portion=r.portion||65;
    if(!current()||current().side!==0)chosen=owned(state,0)[0]?.id;
    $('portion').value=portion;
  }catch{canSave=false}
}
function save(){
  try{if(state.ended==='defeat')localStorage.removeItem(KEY);
      else localStorage.setItem(KEY,JSON.stringify({s:state,id:chosen,portion,speed}))}catch{canSave=false}
}
function flag(code){
  let symbols=[...code].map(c=>String.fromCodePoint(c.charCodeAt(0)+127397)).join('');
  return '<i class="flag '+code+'">'+(['FR','DE','IT','PL','NL','BE','AT','UA'].includes(code)?'':symbols)+'</i>';
}
function notice(txt,duration=2400){
  message=txt;until=performance.now()+duration;hud();
}
function hint(){
  const c=current();
  if(!c)return 'Waiting for your units to arrive…';
  if(aim){
    const b=lookup(state,aim.to);
    if(!b)return 'Drag to a city · release over empty space to cancel';
    const cannot=obstacle(state,c,b,mode,0,portion);
    if(cannot)return cannot;
    const r=route(c,b,mode);
    if(r.kind==='air')return 'Strike '+b.name+' · up to 32 damage';
    let n=dispatch(c,portion);
    if(b.side===0)return 'Reinforce '+b.name+' with '+n;
    return b.name+' · <strong>'+(n+(r.kind==='navy'?12:0))+' vs '+strength(b)+'</strong>';
  }
  if(transfer)return 'Choose a <strong>blue city</strong> to reinforce.';
  if(mode==='navy')return c.port?'Choose another <strong>port</strong> · +12 on attack':'Select a <strong>blue port</strong> with an anchor.';
  if(mode==='air')return c.wait>0?'Airfield ready in '+Math.ceil(c.wait)+'s':'Tap a <strong>red city</strong> to strike · 32 damage';
  if(!running&&!state.first)return '<strong>Paused</strong> · Give orders, then press play';
  return 'Tap a <strong>red city</strong> to attack or a blue city to select it';
}
function hud(){
  const a=force(state,0),b=state.royal?state.nations.slice(1).reduce((n,k,i)=>n+force(state,i+1),0):force(state,1),allies=owned(state,0),c=current();
  const sides=[...new Set(owned(state,1).map(c=>c.code))];
  function team(id,code,n,name){
    const el=$(id),val=(code?flag(code):'')+'<strong>'+name+'</strong><b>'+n+'</b>';
    if(el.dataset.info!==val){el.dataset.info=val;el.innerHTML=val}
  }
  team('leftTeam',state.home,a,atlas[state.home].name);
  if(state.royal)team('rightTeam',null,b,(state.nations.length-state.fallen.length-1)+' rivals');
  else team('rightTeam',state.rival,b,sides.length>1?'Coalition':atlas[state.rival].name);
  $('percent').style.width=(100*a/Math.max(1,a+b))+'%';
  $('industry').disabled=!c;
  $('industry').title=c?'Industry '+c.industry+' / 2':'Select a city';
  $('rate').textContent='+'+recruits(state,0).toFixed(1)+'/s';
  $('count').textContent=allies.length+'/'+state.cities.length;
  $('timer').textContent=clock(state.time);$('speed').textContent=speed+'×';
  if($('play').classList.contains('playing')!==running){
    $('play').classList.toggle('playing',running);$('play').innerHTML=icon(running?'pause':'play');
    $('play').title=running?'Pause':'Play';$('play').setAttribute('aria-label',$('play').title);
  }
  $('selected').textContent=c?c.name:'In transit';
  $('garrison').textContent=c?Math.floor(c.units)+' troops'+(c.fort?' · +'+c.fort+' fort':c.port?' · Port':c.capital?' · Capital':''):'';
  $('part').textContent=portion+'%';$('send').textContent='SEND '+(c?dispatch(c,portion):0);
  $('armyCount').textContent=transfer?'To ally':'March';
  $('airCost').textContent=c&&c.wait>0?Math.ceil(c.wait)+'s':'Free';
  $('brief').innerHTML=!aim&&performance.now()<until?message:(royalMode?hint().replaceAll('red city','rival city'):hint());
  for(const el of document.querySelectorAll('[data-command]')){
    el.classList.toggle('on',el.dataset.command===mode);
    if(['army','navy','air'].includes(el.dataset.command))el.setAttribute('aria-pressed',String(el.dataset.command===mode));
  }
}
function toggle(){
  if(modal||state.ended)return;
  running=!running;state.first=false;until=0;hud();save();
}
function action(b){
  const a=current();
  const why=order(state,a,b,mode,portion);
  if(why){notice(why);return}
  let o=state.orders.at(-1);
  const desc=({lift:'Airlift',air:'Airstrike',navy:'Fleet',army:o.units+' troops'})[o.kind];
  notice(desc+' → '+b.name+' · '+Math.ceil(o.duration)+'s',1800);
  transfer=false;mode='army';
  if(state.first){state.first=false;running=true}
  hud();save();
}
function command(m){
  const c=current();if(!c)return;
  until=0;
  if(m==='recruit'||m==='fort'){
    const why=order(state,c,null,m);
    notice(why||(m==='recruit'?'+30 troops in ':'+30 defense in ')+c.name);
    save();return;
  }
  transfer=m==='army'&&mode==='army'&&!transfer;
  mode=m;
  if(m==='army'&&!transfer)notice('Army selected · tap a red city to attack.');
  hud();
}
function select(c){
  chosen=c.id;transfer=false;until=0;hud();save();
}
function tap(x,y){
  let id=nearest(x,y),c=lookup(state,id);
  const [mx,my]=unproject(x,y);
  if(!c){
    const key=regionAt(mx,my);
    if(!key){transfer=false;mode='army';until=0;hud();return}
    if(!(key in state.sides)){
      if(powers.includes(key))country(key);else notice(atlas[key].name+' has no deployable cities.');
      return;
    }
    c=state.cities.filter(c=>c.code===key).sort((a,b)=>dist(a,{x:mx,y:my})-dist(b,{x:mx,y:my}))[0];
  }
  if(c.side===0&&!transfer&&!(mode==='navy'&&current()?.port&&current()!==c&&c.port)){
    if(c.id===chosen&&mode==='army'){transfer=true;hud()}else select(c);
  }else action(c);
}

function button(id,label,primary=false){
  return '<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+label+'</button>';
}
function pop(type,title,content){
  if(!modal)resume=running;
  modal=type;running=false;
  $('title').textContent=title;$('body').innerHTML=content;$('shade').hidden=false;
  $('close').hidden=type==='result';$('body').parentElement.scrollTop=0;hud();
}
function dismiss(play=resume){
  if(state.ended){result();return}
  modal='';$('shade').hidden=true;running=!!play;until=0;hud();
}
function start(home,rival,level,count=5,sequence){
  state=initial(home,rival,level,count,sequence);dirty=true;chosen=state.cities[0].id;transfer=false;mode='army';portion=65;$('portion').value=portion;
  speed=1;fit(state.cities);dismiss(false);save();
}
function options(sel,arr){
  return arr.map(k=>'<option value="'+k+'" '+(sel===k?'selected':'')+'>'+atlas[k].name+'</option>').join('');
}
function setup(home=state.home,rival=state.rival){
  const roster=royalMode?'<label>Nations in play<select id="participants">'+[3,4,5,6,7,8].map(n=>'<option '+(n===state.nations.length?'selected':'')+'>'+n+'</option>').join('')+'</select></label><div id="others"></div>':'';
  pop('setup',royalMode?'Battle royale':'New conquest','<div class="row">'+button('rhine','The Rhine')+button('pacific','East Asia')+button('america','North America')+'</div>'+
    '<label>Your nation · Blue<select id="home">'+options(home,powers)+'</select></label><label>Opponent · Red<select id="enemy">'+options(rival,powers)+'</select></label>'+roster+
    '<label>Difficulty<select id="level">'+LEVELS.map((name,i)=>'<option value="'+i+'" '+(i===state.level?'selected':'')+'>'+name+'</option>').join('')+'</select></label>'+
    '<p id="preview"></p><p class="note">Starting a battle replaces this mode’s current save.</p>'+button('launch','Start battle',true));
  function getLineup(){
    return [$('home').value,$('enemy').value,...Array.from(document.querySelectorAll('#others select'),s=>s.value)];
  }
  function check(){
    const countries=getLineup();
    const valid=new Set(countries).size===countries.length;
    $('launch').disabled=!valid;
    if(!valid){$('preview').textContent='Pick a different nation for each army.';return}
    const counts=countries.map(k=>atlas[k].cities.length);
    let [u,v]=counts;
    $('preview').textContent=royalMode?countries.length+' armies · '+counts.reduce((a,b)=>a+b,0)+' cities. Only one army can win.':u+' blue '+(u===1?'city':'cities')+' against '+v+' red. '+(v>u*1.6?'A tough start.':u>v*1.6?'You have the advantage.':'');
  }
  function preview(initialRoster){
    if(royalMode){
      const a=$('home').value,b=$('enemy').value,n=+$('participants').value;
      const auto=royale(a,b===a?(a==='FR'?'DE':'FR'):b,1,n).nations.slice(2);
      const group=Array.isArray(initialRoster)?initialRoster.slice(2):[];
      for(const code of auto)if(!group.includes(code))group.push(code);
      $('others').innerHTML=group.slice(0,n-2).map((code,i)=>'<label style="color:'+light[i+2]+'">Rival '+(i+2)+'<select>'+options(code,powers)+'</select></label>').join('');
      $('others').onchange=check;
    }
    check();
  }
  for(let [key,a,b] of [['rhine','FR','DE'],['pacific','JP','KR'],['america','US','CA']])$(key).onclick=()=>{$('home').value=a;$('enemy').value=b;preview()};
  $('home').onchange=$('enemy').onchange=preview;
  if(royalMode)$('participants').onchange=()=>preview(getLineup());
  preview(state.nations);
  $('launch').onclick=()=>{const group=getLineup();start(group[0],group[1],Number($('level').value),group.length,group)};
}
function join(code){
  if(!expand(state,code))return;
  fit(state.cities);state.first=true;mode='army';transfer=false;dismiss(false);save();
  notice(atlas[code].name+' has joined the battle. Press play or attack.');
}
function country(code){
  if(royalMode){notice(atlas[code].name+' is outside this battle');return}
  pop('country',atlas[code].name,'<p>'+atlas[code].cities.length+' '+(atlas[code].cities.length===1?'city':'cities')+' · Neutral</p><p>Open a new front to bring this nation into the current battle on the red side.</p>'+button('expand','Open new front',true)+button('switch','Set up a new battle as '+atlas[code].name)+button('cancel','Cancel'));
  $('expand').onclick=()=>join(code);$('switch').onclick=()=>setup(code,state.rival);
  $('cancel').onclick=()=>dismiss();
}
function result(){
  let win=state.ended==='victory';
  let list=powers.filter(k=>!(k in state.sides));
  let near=!royalMode&&list.map(k=>{let [_,x,y]=atlas[k].cities[0];return {k,d:Math.min(...state.cities.map(c=>dist({x,y},c)))}}).sort((a,b)=>a.d-b.d)[0]?.k;
  pop('result',win?'Victory':'Defeat','<p>'+(win?'You control every city on this front.':'Your last garrison has fallen.')+'</p><p><b>'+clock(state.time)+'</b> elapsed · '+state.taken+' captured · '+state.losses+' lost</p>'+
   (win&&near?'<label>Next opponent<select id="next">'+options(near,list)+'</select></label>'+button('continue','Continue conquest',true):'')+
   button('retry','Rematch',!win)+button('different','New battle'));
  if($('continue'))$('continue').onclick=()=>join($('next').value);
  $('retry').onclick=()=>start(state.home,state.rival,state.level,state.nations?.length,state.nations);
  $('different').onclick=()=>setup();
}
function help(){
  pop('help','How to play','<p><b>Capture all rival cities.</b> The numbers show troops plus defenses. Stars mark capitals. Your cities automatically train soldiers.</p>'+
    '<p><b>Army</b> · Select a blue city, set the slider, then tap a red city. Send more than its defense to win. Your first attack starts time. Crossing open water or a long distance uses a free airlift.</p>'+
    '<p>You can also drag from a blue city to preview a matchup. Release over the target to give the order or over empty space to cancel.</p><p><b>Reinforce</b> · Tap the selected city again, then another blue city. Opposing columns on the same road fight en route.</p>'+
    '<p><b>Fleet</b> · From a port marked with an anchor, send troops to another port. Attacking by sea adds 12 strength.</p>'+
    '<p><b>Airstrike</b> · Deal up to 32 damage without capturing a city. Each airfield recharges in 10 seconds.</p>'+
    '<p><b>Recruit</b> adds 30 troops. <b>Fortify</b> builds a shield worth 30 defense. Both apply to the selected city.</p>'+
    '<p>Industry upgrades increase recruitment in one city. The new owner inherits them if the city falls.</p><p>Drag to move and pinch or scroll to zoom. In World conquest, tap neutral land to open another front. In Battle royale each color fights independently. Tap the mode name to see standings. Space pauses time.</p>'+
    '<p class="note">Forty Studios · World Command<br>Map boundaries adapted from Natural Earth via QGIS. Cities, relief, borders and campaign balance are illustrative.</p>'+button('ok','Back to map',true));
  $('ok').onclick=()=>dismiss();
}
function menu(){
  pop('menu','Atlas Front','<p>'+LEVELS[state.level]+' · '+clock(state.time)+' · '+state.taken+' captures</p>'+button('back','Return to battle',true)+button('picker','New battle')+button('overview','View world map')+button('instructions','How to play')+button('switchMode',royalMode?'World conquest':'Battle royale')+button('planet','World map')+button('sandbox','Skirmish')+button('restart','Restart battle')+
  '<p class="note">'+(canSave?'Progress saves automatically in this browser.':'Browser storage is unavailable. This session cannot save.')+'</p>');
  $('back').onclick=()=>dismiss();$('picker').onclick=()=>setup();$('overview').onclick=()=>{fit([],true);dismiss(false)};
  $('instructions').onclick=help;$('switchMode').onclick=()=>{save();location.href=royalMode?'campaign.html':'campaign.html?royale=1'};$('planet').onclick=()=>{save();location.href='./'};$('sandbox').onclick=()=>{save();location.href='./skirmish.html'};
  $('restart').onclick=()=>{pop('reset','Restart battle?','<p>Reset every city and return to the opening matchup?</p>'+button('confirm','Restart',true)+button('cancel','Cancel'));
    $('confirm').onclick=()=>start(state.home,state.rival,state.level,state.nations?.length,state.nations);$('cancel').onclick=menu};
}
$('campaignMode').textContent=royalMode?'Battle royale':'World conquest';
$('campaignMode').onclick=()=>{
  const teams=royalMode?state.nations:[state.home,state.rival];
  pop('scores',royalMode?'Battle royale':'World conquest',teams.map((k,i)=>({k,i,n:owned(state,i).length,f:force(state,i)})).sort((a,b)=>b.n-a.n||b.f-a.f).map(({k,i,n,f})=>'<p class="score"><b style="color:'+light[i]+'">'+(i===1&&!royalMode&&Object.keys(state.sides).length>2?'Coalition':atlas[k].name)+(i===0?' · You':'')+'</b><span>'+(n||f?n+' cities · '+f+' troops':'Eliminated')+'</span></p>').join('')+button('exitScores','Return to map',true)+button('changeMode','Game menu'));
  $('exitScores').onclick=()=>dismiss();$('changeMode').onclick=menu;
};
$('industry').onclick=()=>{
  const c=current();if(!c)return;
  pop('industry',c.name+' industry','<p>Level '+c.industry+' of 2. Each upgrade adds 35% of this city’s base recruitment rate. If the city falls, its new owner gets the bonus.</p>'+(c.industry<2?button('improve','Upgrade for free',true):'<p>Maximum level reached.</p>')+button('leave','Back to map'));
  $('leave').onclick=()=>dismiss();
  if($('improve'))$('improve').onclick=()=>{let message=upgrade(state,c);dismiss();notice(message||'Industry upgraded in '+c.name);save()};
};
$('menu').onclick=menu;$('help').onclick=help;$('new').onclick=$('match').onclick=()=>setup();
$('play').onclick=toggle;$('speed').onclick=()=>{speed=speed>=8?.5:speed*2;hud();save()};
$('portion').oninput=()=>{portion=Number($('portion').value);hud()};
$('plus').onclick=()=>zoom(1.4);$('minus').onclick=()=>zoom(1/1.4);
$('focus').onclick=()=>fit(state.cities);$('world').onclick=()=>fit([],true);
$('close').onclick=()=>dismiss();
$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()};
document.querySelectorAll('[data-command]').forEach(el=>el.onclick=()=>command(el.dataset.command));
const pointers=new Map();
let pan=false,startPt=null;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1){
    pan=false;startPt=[e.clientX,e.clientY];
    const c=lookup(state,nearest(...startPt));held=c?.side===0?c.id:null;
  }else{pan=true;held=null;aim=null}
};
canvas.onpointermove=e=>{
  const x=e.clientX,y=e.clientY;
  if(!pointers.has(e.pointerId)){
    hover=nearest(x,y);canvas.style.cursor=hover?'pointer':'grab';return;
  }
  let old=pointers.get(e.pointerId);
  if(pointers.size===1){
    if(!pan&&Math.hypot(x-startPt[0],y-startPt[1])<6)return;
    pan=true;
    if(held&&lookup(state,held)?.side===0){
      chosen=held;
      let to=nearest(x,y);if(to===held)to=null;
      aim={from:held,x,y,to};hover=to;hud();
    }else{view.x-=(x-old[0])/view.k;view.y-=(y-old[1])/view.k;limit()}
  }else{
    let [u,v]=[...pointers.entries()].find(a=>a[0]!==e.pointerId)[1];
    zoom(Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(old[0]-u,old[1]-v)),(old[0]+u)/2,(old[1]+v)/2,(x+u)/2,(y+v)/2);
  }
  pointers.set(e.pointerId,[x,y]);
};
canvas.onpointerup=e=>{
  if(aim){
    const id=nearest(e.clientX,e.clientY),old=aim;aim=null;
    if(id&&id!==old.from&&current()?.id===old.from&&!modal)action(lookup(state,id));
    hud();
  }else if(!pan&&pointers.has(e.pointerId)&&!modal)tap(e.clientX,e.clientY);
  held=null;
  pointers.delete(e.pointerId);hover=null;
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);aim=null;held=null};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-160,160)*.002),e.clientX,e.clientY)},{passive:false});
window.onkeydown=e=>{
  if(e.key==='Escape'&&modal){dismiss();return}
  if(modal||e.target.tagName==='SELECT'||e.key==='Tab')return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='Escape')menu();
  if(e.key==='+'||e.key==='=')zoom(1.4);if(e.key==='-')zoom(1/1.4);
  if('12345'.includes(e.key))command(MODES[Number(e.key)-1]);
};
window.addEventListener('resize',()=>{size();fit(state.cities)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){running=false;resume=false;save();hud()}});
window.addEventListener('pagehide',()=>{save()});
let last=performance.now(),lag=0,lastPaint=-Infinity;
function frame(now){
  const delta=Math.max(0,Math.min(.15,(now-last)/1000));last=now;
  if(!modal&&running){
    lag+=delta*speed;
    let prev=state.taken+state.losses;
    while(lag>=.05){tick(state,.05);lag-=.05}
    if(state.taken+state.losses!==prev){
      dirty=true;
      if(!current()||current().side!==0){chosen=owned(state,0).sort((a,b)=>b.units-a.units)[0]?.id;transfer=false;mode='army'}
    }
    if(state.ended){running=false;save();result()}
    else if(now-lastSave>2000){lastSave=now;save()}
  }
  if(now-lastHUD>140){hud();lastHUD=now}
  if(dirty||!modal&&now-lastPaint>(running?16:46)){paint(now);lastPaint=now}
  requestAnimationFrame(frame);
}
load();prepare();size();fit(state.cities);hud();paint(performance.now());
if(state.ended)result();
document.fonts.ready.then(()=>{dirty=true});
requestAnimationFrame(frame);
