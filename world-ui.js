'use strict';
const $=k=>document.getElementById(k),WORLD_SAVE='forty.world.sandbox.1',speeds=[.25,.5,1,2,4,8];
let world=freshWorld(),picks=[null,null],next=0,focus=0,team=0,tool=7,speed=1,playing=true,modal=false,saveOK=true;
let intervening=false,peaceTool=null,diplomacyTarget=null;
let watchCivicCompletion=false;
let lastSave=0,lastUI=0,lastTick=performance.now(),lag=0,toastId,drawNext=true,needSave=false;
let settings={labels:true,cities:true,capitalCitiesOnly:false,cityMarkersOnly:false,provinces:true,grid:true,follow:true,allianceView:false,allianceLabels:false,treasuryView:false,civicView:false,density:.64,rate:1,sound:true};
const worldNames=[...names,'Bomber'];
const current=()=>world.wars.find(s=>s.id===focus);
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const name=k=>displayNationName(world,k);
const owner=k=>sovereign(world,k);
const fullName=k=>name(owner(k)||k);
const worldFlag=k=>revoltFlagSVG(revoltFlag(world,k))||flagArt(k);
const escapeLabel=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,text,primary=false)=>'<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+text+'</button>';
function invalidate(){dirty=drawNext=true}
function save(){
  try{
    const data={world:packWorld(world),settings,speed,focus,team,tool,picks,next,view:directorHome||view,global:(directorHome||view).k<=fitZoom*1.01};
    localStorage.setItem(WORLD_SAVE,JSON.stringify(data));saveOK=true;needSave=false;
  }catch{if(saveOK)notify('Browser storage full · keep this tab open');saveOK=false}
}
function load(){
  try{
    let data=JSON.parse(localStorage.getItem(WORLD_SAVE));if(!data)return false;
    world=unpackWorld(data.world);playing=false;settings={...settings,...data.settings};settings.capitalCitiesOnly=settings.capitalCitiesOnly===true;settings.cityMarkersOnly=settings.cityMarkersOnly===true;if(settings.civicView===true){settings.treasuryView=false;settings.allianceView=false}else{settings.civicView=false;if(settings.treasuryView)settings.allianceView=false;}delete settings.quickStart;speed=data.speed;focus=data.focus;team=data.team;tool=data.tool;
    next=data.next;picks=(data.picks||[null,null]).map(k=>k?owner(k):null);picks[1]=null;
    if(data.global)return false;
    view=data.view;return true;
  }catch{world=freshWorld();focus=0;picks=[null,null];return false}
}
let treasurySignature='',legendMode='',hoverPoint=null;
// Civic-only map readout uses validated fictional game state and sovereign aliases.
function civicPeekText(w,key){
 const root=sovereign(w,key);if(!root||!powers.includes(root))return '';
 const v=civicStats(w,root);
 return displayNationName(w,root)+'\n'+v.completed+' / 15 completed · '+v.active+' building\nLibraries '+v.levels.library+'/5 · Parks '+v.levels.park+'/5 · Clinics '+v.levels.clinic+'/5';
}
function mapColorMode(){return settings.civicView?'civic':settings.treasuryView?'treasury':settings.allianceView?'alliance':'political';}
function setMapColorMode(mode){
 settings.treasuryView=mode==='treasury';settings.allianceView=mode==='alliance';settings.civicView=mode==='civic';
 treasurySignature='';invalidate();
}
function refreshMapLegend(){
 const mode=mapColorMode(),visible=mode==='treasury'||mode==='civic';
 $('treasuryLegend').hidden=!visible;
 if(!visible||mode===legendMode)return;
 legendMode=mode;
 const civic=mode==='civic',bands=civic?civicBands:treasuryBands;
 $('mapLegendTitle').textContent=civic?'Development · completed upgrades / 15':'Treasury · fictional credits';
 $('treasuryLegend').setAttribute('aria-label',civic?'Fictional civic development legend':'Fictional treasury map legend');
 $('treasuryLegendBands').replaceChildren(...bands.map(b=>{const row=document.createElement('span'),swatch=document.createElement('i');swatch.style.background=b.color;row.append(swatch,document.createTextNode(b.label));return row;}));
}
function refreshTreasuryMap(){
 if(!settings.treasuryView&&!settings.civicView)return;
 const signature=settings.civicView?civicMapSignature(world):treasuryMapSignature(world);
 if(signature!==treasurySignature){treasurySignature=signature;invalidate();}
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
// Keep status messages below whichever top controls are currently visible.
function toastTop(bottoms){return Math.ceil(Math.max(0,...bottoms.filter(Number.isFinite)))+10;}
function positionToast(){
 const node=$('toast');if(node.hidden)return;
 const bottoms=['head','matchbar','time','treasuryLegend'].map(id=>$(id)).filter(el=>el&&!el.hidden&&el.getClientRects().length).map(el=>el.getBoundingClientRect().bottom);
 node.style.top=toastTop(bottoms)+'px';
}
function notify(message){
  clearTimeout(toastId);$('toast').textContent=message;$('toast').hidden=false;positionToast();
  toastId=setTimeout(()=>$('toast').hidden=true,2600);
}
function stats(){
  refreshTreasuryMap();refreshHoveredNation();
  $('clock').textContent=fmt(world.time);
  $('warCount').textContent=world.wars.length+Object.keys(world.revolts.civil||{}).length;$('allianceCount').textContent=world.alliances.length;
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
  const hadDesk=!$('desk').hidden;
  $('desk').hidden=!s;$('fight').hidden=!s;$('desk').classList.toggle('battle',!!s);document.body.classList.toggle('active',!!s);
  $('mapPrompt').hidden=!!s||(!peaceTool&&!diplomacyTarget);
  $('promptText').textContent=peaceTool?peaceTool.label+' · tap a map location':diplomacyTarget?name(diplomacyTarget.key)+' · choose '+(diplomacyTarget.kind==='war'?'a country for the declaration':'an alliance partner'):'';
  $('promptSearch').hidden=!diplomacyTarget;
  if(W&&hadDesk!==!!s){refreshArea();boundView()}

  $('play').innerHTML=icon(playing?'pause':'play');$('play').setAttribute('aria-label',playing?'Pause world':'Play world');
  $('mapModeLabel').textContent=s?'CONFLICT VIEW':settings.civicView?'DEVELOPMENT MAP':settings.treasuryView?'TREASURY MAP':settings.allianceView?'ALLIANCE MAP':'POLITICAL MAP';
  $('play').disabled=false;$('alliances').classList.toggle('allianceActive',settings.allianceView);refreshMapLegend();
  if(s){
    $('types').hidden=false;$('intervene').textContent=intervening?'Stop intervening':'Intervene';$('intervene').setAttribute('aria-pressed',intervening);
    for(let i=0;i<2;i++){
      const k=s.codes[i],el=$('army'+i);
      el.innerHTML=worldFlag(owner(k))+'<div><b>'+name(owner(k))+'</b><small></small></div>';
      el.classList.toggle('active',intervening&&team===i);el.setAttribute('aria-pressed',intervening&&team===i);
    }
    [...$('types').children].forEach((el,i)=>{el.classList.toggle('chosen',i===tool);el.setAttribute('aria-pressed',tool===i)});
  }
  stats();drawNext=true;
}
function choose(k,search=false){
  if(!powers.includes(k))return;
  clearLocatedCity();
  k=owner(k);
  if(diplomacyTarget){finishTarget(k);return}
  inspectNation(k);
  if(search)frameKeys([k]);
  invalidate();beep(440);needSave=true;
}
function clearChoice(){
  peaceTool=null;diplomacyTarget=null;picks=[null,null];next=0;hud();invalidate();needSave=true;
}
function enter(s,look=true){
  clearLocatedCity();focus=s.id;peaceTool=null;diplomacyTarget=null;intervening=false;team=0;tool=7;picks=[null,null];next=0;hud();refreshArea();if(look)frameFront(s);invalidate();needSave=true;
}
function overview(){
  clearLocatedCity();focus=0;intervening=false;clearChoice();fullView();save();
}
function begin(){
  const battle=bilateralWar(world,...picks);if(battle){peaceDialog(battle);return}
  const why=canStart(world,...picks);if(why){notify(why);return}
  const s=startConflict(world,...picks,settings.density);
  s.rate=settings.rate;playing=true;lag=0;
  enter(s,settings.follow&&!directorHome);save();beep(195);
  notify(name(owner(s.codes[0]))+' vs '+name(owner(s.codes[1])));
}
function endWar(report){
  const summary=outcome(report);
  if(focus===report.id){focus=0;picks=[null,null];next=0}
  if(!current())intervening=false;
  hud();refreshArea();invalidate();save();notify(summary);
}
function outcome(r){
  if(r.provinceSettlement?.regions.length){
    const p=r.provinceSettlement,regions=p.regions.map(provinceLabel);
    return name(p.winner)+' won a partial settlement · '+regions.map(escapeLabel).join(', ')+' · '+name(p.loser)+' remains independent';
  }
  if(r.mapSettlement&&!r.mapSettlement.eligible)return name(r.codes[r.mapSettlement.winner])+' won the local match · no connected region transferred';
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
    const [mx,my]=toMap(x,y),op=peaceTool,key=op.kind==='add'?owner(regionAt(x,y,true)):op.key;
    if(op.kind==='add'&&!key){notify('Tap land inside a country');return}
    const why=op.kind==='add'?placeGameSpawner(world,key,op.type,mx,my):issuePeaceOrder(world,key,mx,my,op.kind==='patrol');
    if(why){notify(why);return}
    if(op.kind!=='add'){peaceTool=null;playing=true;}
    hud();invalidate();save();notify(op.kind==='add'?(op.type===4?'Fort':'Spawner')+' placed in '+name(key)+' · tap to place another':'Peace-time order set');return;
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
  modal=false;$('shade').hidden=true;$('dialog').replaceChildren();lastTick=performance.now();if(!current()&&picks[1]){picks[1]=null;next=1}hud();
}
function pop(title,content){
  modal=true;$('hoverName').hidden=true;cursorKey='';drawNext=true;
  $('toast').hidden=true;$('shade').hidden=false;$('title').textContent=title;
  $('dialog').innerHTML=content;$('dialog').parentElement.scrollTop=0;
}
function picker(onPick=null){
  drawNext=true;
  pop(diplomacyTarget?'Choose a target country':'Find a country','<input id="filter" type="search" placeholder="Search by country or capital" aria-label="Search countries" autocomplete="off"><div id="searchList"></div>'+(!diplomacyTarget&&!onPick?btn('findCity','Find a city'):''));
  const refresh=()=>{
    const str=$('filter').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const keys=powers.filter(k=>owner(k)===k&&territoriesOf(world,k).some(t=>norm(name(t)+' '+atlas[t].name+' '+atlas[t].cities[0][0]+' '+t).includes(str)));
    $('searchList').innerHTML=keys.map(k=>'<button data-code="'+k+'">'+worldFlag(owner(k))+fullName(k)+'<small>'+(warAt(world,k)?'At war':allianceOf(world,k)?'Allied':savedCounts(world,k)?savedCounts(world,k).join(' bases · ')+' troops':atlas[k].cities[0][0])+'</small></button>').join('')||'<p>No matching country</p>';
    $('searchList').scrollTop=0;
  };
  $('filter').oninput=refresh;
  $('searchList').onclick=e=>{
    const target=e.target.closest('[data-code]');if(!target)return;
    close();if(typeof onPick==='function'){onPick(owner(target.dataset.code));return}choose(target.dataset.code,true);
  };
  if($('findCity'))$('findCity').onclick=cityMenu;
  refresh();$('filter').focus();
}
// Geographic lookup indexes the existing map artwork only; no simulation state changes.
function cityDirectory(){
 const rows=[];
 for(const [code,geo] of Object.entries(atlas))for(const [i,city] of geo.cities.entries()){
   const [name,x,y]=city;if(name&&Number.isFinite(x)&&Number.isFinite(y))rows.push({code,country:geo.name,name,x,y,capital:i===0});
 }
 for(const [code,name,x,y] of mapPlaces)if(name&&Number.isFinite(x)&&Number.isFinite(y))rows.push({code,country:atlas[code].name,name,x,y,capital:false});
 return rows.sort((a,b)=>a.name.localeCompare(b.name)||a.country.localeCompare(b.country));
}
function cityNormalize(v){return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function citySearchIndex(rows){return rows.map(r=>cityNormalize(r.name+' '+r.country+' '+r.code));}
function citySearch(rows,query='',capitals=false,index=null){
 const words=cityNormalize(query).split(/\s+/).filter(Boolean);
 if(!words.length)return capitals?rows.filter(r=>r.capital):rows.slice();
 const keys=index?.length===rows.length?index:citySearchIndex(rows);
 return rows.filter((r,i)=>(!capitals||r.capital)&&words.every(w=>keys[i].includes(w)));
}
function cityPage(matches,page=0){
 const size=80,pages=Math.max(1,Math.ceil(matches.length/size));
 const current=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));
 const start=current*size,rows=matches.slice(start,start+size);
 return {rows,current,pages,first:rows.length?start+1:0,last:start+rows.length,total:matches.length};
}
// A geographic search pin is transient UI state, never a world object or setting.
let locatedCity=null,cityPinLayout=null;
function cityPinPosition(x,y,width,height,top,bottom){
 if(![x,y,width,height,top,bottom].every(Number.isFinite)||x<14||x>width-14||y<top+14||y>Math.min(height,bottom)-48)return null;
 const half=Math.min(120,Math.max(0,width/2-8)),center=Math.max(half+8,Math.min(width-half-8,x));
 return {left:x,top:y,offset:center-x};
}
function positionCityPin(){
 if(!locatedCity)return;
 const pin=$('cityPin'),[x,y]=toPixel(locatedCity.x,locatedCity.y);
 const topEdge=$('head').getBoundingClientRect().bottom,bottomEdge=mapBottom();
 const layout=[x,y,W,H,cx,cy,topEdge,bottomEdge];if(cityPinLayout&&layout.every((v,i)=>v===cityPinLayout[i]))return;cityPinLayout=layout;
 const p=cityPinPosition(x,y,W,H,topEdge,bottomEdge);
 if(!p){if(!pin.hidden)pin.hidden=true;return;}
 const left=p.left+'px',top=p.top+'px',offset=p.offset+'px';
 if(pin.style.left!==left)pin.style.left=left;
 if(pin.style.top!==top)pin.style.top=top;
 if(pin.style.getPropertyValue('--pinShift')!==offset)pin.style.setProperty('--pinShift',offset);
 if(pin.hidden)pin.hidden=false;
}
function clearLocatedCity(){const hadPin=!!locatedCity;locatedCity=cityPinLayout=null;$('cityPin').hidden=true;if(hadPin)invalidate();}
function setLocatedCity(r){
 cityPinLayout=null;locatedCity={x:r.x,y:r.y,name:r.name,country:r.country,code:r.code};
 $('cityPinName').textContent=r.name;$('cityPinName').title=r.name+' · '+r.country+' · Pin options';$('cityPinName').setAttribute('aria-label',r.name+' · Pin options');positionCityPin();
}
// Recenter the retained geographic location, even if the pin is off-screen.
function centerLocatedCity(r){
 if(!r||![r.x,r.y].every(Number.isFinite))return;
 focus=0;intervening=false;clearChoice();close();refreshArea();view={x:r.x,y:r.y,k:Math.max(fitZoom,220)};boundView();setLocatedCity(r);invalidate();save();notify('Centered on '+r.name+' · '+r.country);
}
function cityScope(rows,code=''){
 return !code?rows:rows.filter(r=>r.code===code);
}
function cityScopeOptions(rows){
 return Array.from(new Map(rows.map(r=>[r.code,{code:r.code,name:r.country}])).values()).sort((a,b)=>a.name.localeCompare(b.name));
}
// Keep the current geographic search while exploring pins or other menus.
// This is deliberately session-only UI, not part of a saved sandbox.
let cityBrowseState={code:'',query:'',capitals:false,page:0,profile:''};
function cityMenu(initialCode=null){
 const cities=cityDirectory(),cityIndex=citySearchIndex(cities);
 // These are original mapped geographic areas, independent of changing sandbox politics.
 const countries=cityScopeOptions(cities);
 const valid=code=>countries.some(r=>r.code===code);
 const explicit=typeof initialCode==='string'&&valid(initialCode);
 if(explicit)cityBrowseState={code:initialCode,query:'',capitals:false,page:0,profile:initialCode};
 const start=valid(cityBrowseState.code)?cityBrowseState.code:'',profile=valid(cityBrowseState.profile)?cityBrowseState.profile:'';
 const countryOptions='<option value="">All mapped countries</option>'+countries.map(r=>'<option value="'+escapeLabel(r.code)+'">'+escapeLabel(r.name)+'</option>').join('');

 const pin=locatedCity,root=pin?owner(pin.code):null;
 const pinActions=pin?'<section class="civicCard"><strong>Pinned city</strong><p>'+escapeLabel(pin.name)+' · '+escapeLabel(pin.country)+'</p>'+btn('cityReturnPin','Return to pinned city',true)+(root&&powers.includes(root)?btn('cityCountryPin','Open '+escapeLabel(name(root))+' country profile'):'')+btn('cityClearPin','Clear city pin')+'</section>':'';
 pop('Find a city',pinActions+'<p>Explore mapped capitals and other towns. Select a place to center and mark it independently of map layers. The pin clears when you select a country or return to Full world; no political or world changes.</p><label>Mapped country<select id="cityCountry">'+countryOptions+'</select></label><p>Country scope uses original geography, not current ownership. Your search and page stay in place as you explore.</p><input id="cityQuery" type="search" aria-label="Search cities" placeholder="City or country" autocomplete="off"><label class="bookmarkFilter"><input id="capitalOnly" type="checkbox"> Capitals only</label><button id="cityReset" type="button">Reset city search</button><small id="cityCount" role="status"></small><div style="display:flex;gap:8px"><button type="button" id="cityPrev" style="flex:1">Previous page</button><button type="button" id="cityNext" style="flex:1">Next page</button></div><div id="searchList" aria-label="City results"></div>'+btn('cityBack','Find a country')+(profile?btn('cityProfileBack','Back to country profile'):'')+btn('cityMenuBack','Back to menu'));
 let shown=[],matches=[],page=cityBrowseState.page,scoped=cities,scopedIndex=cityIndex,lastScope=null;
 $('cityCountry').value=start;$('cityQuery').value=cityBrowseState.query;$('capitalOnly').checked=cityBrowseState.capitals;
 function renderPage(){
  const p=cityPage(matches,page);page=p.current;shown=p.rows;
  cityBrowseState={code:$('cityCountry').value,query:$('cityQuery').value,capitals:$('capitalOnly').checked,page,profile};
  $('cityCount').textContent=p.total?(p.first+'–'+p.last+' of '+p.total+' '+(p.total===1?'place':'places')+' · page '+(page+1)+' / '+p.pages):'0 places';
  $('cityPrev').disabled=page===0;$('cityNext').disabled=page+1>=p.pages;
  const buttons=shown.map((r,i)=>{const b=document.createElement('button');b.type='button';b.dataset.city=String(i);const label=document.createElement('strong');label.textContent=r.name;const sub=document.createElement('small');sub.textContent=r.country+(r.capital?' · Capital':'');b.append(label,sub);return b;});
  if(!buttons.length){const p=document.createElement('p');p.textContent='No matching city on this map.';buttons.push(p);}
  $('searchList').replaceChildren(...buttons);$('searchList').scrollTop=0;
 }
 function refresh(keepPage=false){
  const code=$('cityCountry').value;
  if(code!==lastScope){lastScope=code;scoped=cityScope(cities,code);scopedIndex=code?citySearchIndex(scoped):cityIndex;}
  matches=citySearch(scoped,$('cityQuery').value,$('capitalOnly').checked,scopedIndex);if(keepPage!==true)page=0;renderPage();
 }
 $('cityQuery').oninput=refresh;$('capitalOnly').onchange=refresh;$('cityCountry').onchange=refresh;
 $('cityReset').onclick=()=>{$('cityCountry').value='';$('cityQuery').value='';$('capitalOnly').checked=false;refresh();$('cityQuery').focus();};
 $('cityPrev').onclick=()=>{if(page>0){page--;renderPage();}};
 $('cityNext').onclick=()=>{if(page+1<Math.ceil(matches.length/80)){page++;renderPage();}};
 $('searchList').onclick=e=>{const b=e.target.closest('[data-city]');if(!b)return;const r=shown[Number(b.dataset.city)];if(!r)return;
  centerLocatedCity(r);
 };
 if($('cityReturnPin'))$('cityReturnPin').onclick=()=>centerLocatedCity(locatedCity);
 if($('cityCountryPin'))$('cityCountryPin').onclick=()=>{const key=owner(locatedCity?.code);if(key&&powers.includes(key)){clearLocatedCity();inspectNation(key);}else cityMenu();};
 if($('cityClearPin'))$('cityClearPin').onclick=()=>{clearLocatedCity();cityMenu();};
 if($('cityProfileBack'))$('cityProfileBack').onclick=()=>inspectNation(profile);
 $('cityBack').onclick=()=>picker();$('cityMenuBack').onclick=menu;refresh(true);$('cityQuery').focus();
}
function peaceDialog(s){
  if(!s)return;
  pop('Make peace?','<p>'+s.codes.map(name).join(' and ')+' will end their war. Surviving troops and forts remain in place. No land is annexed.</p>'+btn('keepWar','Cancel')+btn('confirmPeace','Make peace',true));
  $('keepWar').onclick=close;$('confirmPeace').onclick=()=>{s.win=2;const report=resolveConflict(world,s);close();endWar(report)};
}
function eventText(e){
  const n=e.codes.map(name);
  if(e.kind==='revolt-independence')return (e.newName||n[0])+' regained independence from '+(e.oldName||n[1]);
  if(e.kind==='civil-start')return (e.newName||'Rebels')+' began a civil war against '+(e.oldName||n[0]);
  if(e.kind==='civil-end')return (e.oldName||n[0])+' civil war ended: '+(e.outcome==='faction'?'rebel faction prevailed':e.outcome==='government'?'government retained power':'political accord');
  if(e.kind==='revolt-government')return (e.newName||n[0])+' replaced its government and adopted a new flag';
  if(e.kind==='province-return')return n[1]+' peacefully returned '+(e.regions||[]).map(provinceLabel).join(', ')+' to '+n[0];
  if(e.kind==='province-settlement')return n[0]+' gained '+(e.regions||[]).map(provinceLabel).join(', ')+' from '+n[1]+' in a partial settlement';
  if(e.kind.startsWith('civic-')){const title=civicType(e.project)?.label||'Civic project';return n[0]+' · '+title+' level '+e.level+(e.kind==='civic-start'?' funded for '+e.amount+' credits':e.kind==='civic-cancel'?' cancelled; '+e.amount+' credits returned':' completed');}
  if(e.kind==='transfer')return n[0]+' transferred '+(Number.isFinite(e.amount)?e.amount.toLocaleString():'—')+' fictional credits to '+n[1];
  if(e.kind==='alliance-name')return 'Alliance name: '+(e.before||'Default')+' → '+(e.after||'Default');
  return e.kind==='justify'?n[0]+' began a fictional justification against '+n[1]:e.kind==='cancel'?'Justification cancelled: '+n.join(' / '):e.kind==='ai-war'?n[0]+' completed AI justification and declared war on '+n[1]:e.kind==='money'?n[0]+' treasury '+(Number.isFinite(e.before)&&Number.isFinite(e.after)?e.before.toLocaleString()+' → '+e.after.toLocaleString()+' credits':'edited'):e.kind==='alliance'?n.join(' and ')+' joined an alliance':e.kind==='leave'?n[0]+' left an alliance':e.kind==='war'?n.join(' and ')+' entered a war':e.kind==='peace'?n.join(' and ')+' made peace':n[0]+' annexed '+n[1];
}
function warsMenu(){
  pop('World history','<small class="label">Active wars · '+world.wars.length+'</small>'+
    (world.wars.map(s=>'<div class="historyRow"><button class="warLink" data-war="'+s.id+'"><b>'+s.codes.map(k=>name(owner(k))).join(' vs ')+'</b><small>'+fmt(s.time)+'</small></button><button data-peace="'+s.id+'">Peace</button></div>').join('')||'<p>No active international wars.</p>')+
    '<small class="label">Active civil wars · '+Object.keys(world.revolts.civil||{}).length+'</small>'+
    (Object.values(world.revolts.civil||{}).map(c=>'<button data-civil="'+c.key+'">'+escapeLabel(c.name)+' vs '+escapeLabel(name(c.owner))+' · '+Math.round(c.support*100)+'% support</button>').join('')||'<p>No active civil wars.</p>')+
    btn('more','Diplomacy',true)+btn('alliancesMenu','Alliances')+btn('toggleAI',world.ai.enabled?'Pause AI politics':'Enable AI politics')+
    '<small class="label">AI justifications · '+world.ai.plans.length+'</small>'+
    (world.ai.plans.map(p=>'<p class="report">'+name(p.a)+' against '+name(p.b)+' · '+Math.max(0,Math.ceil(p.ready-world.time))+'s remaining</p>').join('')||'<p>No pending justifications.</p>')+
    '<small class="label">Diplomatic history</small>'+btn('timeline','Open diplomacy timeline · '+world.diplomaticEvents.length)+
    (world.reports.length?'<small class="label">War results</small>'+world.reports.map(r=>'<p class="report">'+outcome(r)+' · '+fmt(r.duration)+'</p>').join(''):''));
  document.querySelectorAll('[data-war]').forEach(b=>b.onclick=()=>{const s=world.wars.find(w=>w.id===+b.dataset.war);close();enter(s)});
  document.querySelectorAll('[data-peace]').forEach(b=>b.onclick=()=>peaceDialog(world.wars.find(w=>w.id===+b.dataset.peace)));
  document.querySelectorAll('[data-civil]').forEach(b=>b.onclick=()=>revoltMenu(b.dataset.civil));
  $('timeline').onclick=()=>timelineMenu();
  $('more').onclick=()=>{close();overview()};$('alliancesMenu').onclick=allianceMenu;$('toggleAI').onclick=()=>{world.ai.enabled=!world.ai.enabled;save();warsMenu()};
}
function ledgerMenu(bookmarksOnly=false){
 const rows=nationLedger(world),total=rows.reduce((sum,r)=>sum+r.credits,0),allied=rows.filter(r=>r.alliance).length;
 pop('Nation ledger','<p>'+rows.length+' sovereign nations · '+allied+' allied · '+total.toLocaleString()+' fictional credits globally</p><input id="ledgerQuery" type="search" placeholder="Country, capital or alliance" aria-label="Filter nations" autocomplete="off">'+
  '<div class="ledgerFilters"><label>Sort by<select id="ledgerSort"><option value="name">Name A–Z</option><option value="high">Credits: highest</option><option value="low">Credits: lowest</option><option value="territories">Territories</option></select></label><label>Alliance status<select id="ledgerRelation"><option value="all">All nations</option><option value="allied">Allied</option><option value="independent">Independent</option></select></label></div><label class="bookmarkFilter"><input id="ledgerBookmarks" type="checkbox"> Bookmarked nations only</label><small id="ledgerCount" role="status"></small><p id="ledgerMatchedCredits"></p><div class="civicPager"><button type="button" id="ledgerPrev">Previous page</button><button type="button" id="ledgerNext">Next page</button></div><div id="ledgerList" aria-label="Nation ledger results"></div>'+btn('ledgerTreasuryMap','Show treasury map',true)+btn('ledgerBack','Back to menu'));
 let page=0,matches=[];
 const refresh=()=>{
   matches=ledgerFilter(rows,$('ledgerQuery').value,$('ledgerSort').value,$('ledgerRelation').value,$('ledgerBookmarks').checked);
   $('ledgerMatchedCredits').textContent=matches.reduce((sum,r)=>sum+r.credits,0).toLocaleString()+' fictional credits across all matching nations';
   page=0;renderPage();
 };
 const renderPage=()=>{
   const p=civicPage(matches,page);page=p.current;
   $('ledgerCount').textContent=p.total?p.first+'–'+p.last+' of '+p.total+' matching nations · page '+(page+1)+' / '+p.pages:'0 matching nations';
   $('ledgerPrev').disabled=page===0;$('ledgerNext').disabled=page+1>=p.pages;
   const entries=p.rows.map(r=>{
     const b=document.createElement('button');b.className='ledgerRow';b.type='button';b.dataset.ledgerKey=r.key;
     const flag=document.createElement('span');flag.innerHTML=worldFlag(r.key);
     const ident=document.createElement('span');ident.className='ledgerIdentity';const title=document.createElement('strong');title.textContent=(r.bookmarked?'★ ':'')+r.name;
     const sub=document.createElement('small');sub.textContent=(r.alliance?r.allianceLabel:'Independent')+' · '+r.territories+' territor'+(r.territories===1?'y':'ies');ident.append(title,sub);
     const balance=document.createElement('span');balance.className='ledgerBalance';balance.textContent=r.credits.toLocaleString()+' credits';
     b.append(flag,ident,balance);return b;
   });
   if(!entries.length){const p=document.createElement('p');p.textContent=$('ledgerBookmarks').checked?'No bookmarked nations match. Open a nation’s Politics panel to bookmark it.':'No nations match.';entries.push(p);}
   $('ledgerList').replaceChildren(...entries);$('ledgerList').scrollTop=0;
 };
 $('ledgerBookmarks').checked=bookmarksOnly;$('ledgerBookmarks').onchange=refresh;$('ledgerQuery').oninput=refresh;$('ledgerSort').onchange=refresh;$('ledgerRelation').onchange=refresh;
 $('ledgerPrev').onclick=()=>{if(page>0){page--;renderPage();}};
 $('ledgerNext').onclick=()=>{if(page+1<Math.ceil(matches.length/CIVIC_PAGE_SIZE)){page++;renderPage();}};
 $('ledgerList').onclick=e=>{const b=e.target.closest('[data-ledger-key]');if(b)inspectNation(b.dataset.ledgerKey);};
 $('ledgerBack').onclick=menu;$('ledgerTreasuryMap').onclick=()=>{setMapColorMode('treasury');close();fullView();save();};refresh();
}
// Totals cover only retained matching events, never imagined lifetime spending.
function civicHistoryTotals(events){
 return events.reduce((a,e)=>{
   if(e.kind==='civic-start')a.funded+=Number.isFinite(e.amount)?e.amount:0;
   if(e.kind==='civic-cancel')a.refunded+=Number.isFinite(e.amount)?e.amount:0;
   if(e.kind==='civic-complete')a.completed++;
   return a;
 },{funded:0,refunded:0,completed:0});
}
function timelineMenu(key=null,initialCategory='all',returnTo=null){
  pop(key?name(key)+' · Timeline':'Diplomacy timeline',
    '<p>Search and export the last 96 political events saved with your world. Filters never alter history.</p>'+
    '<input id="timelineQuery" type="search" placeholder="Country, alliance, event or name" aria-label="Search diplomacy events" autocomplete="off">'+
    '<div class="ledgerFilters"><label>Event category<select id="eventCategory"><option value="all">All events</option><option value="alliance">Alliances</option><option value="economy">Treasury</option><option value="civic">Civic development</option><option value="conflict">Conflict and peace</option><option value="revolt">Revolts</option></select></label>'+
    '<label>Sort by<select id="timelineOrder"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></div>'+
    '<label id="civicEventFilter" hidden>Project event<select id="civicEventKind"><option value="all">All project events</option><option value="civic-start">Funded</option><option value="civic-complete">Completed</option><option value="civic-cancel">Cancelled</option></select></label><p id="civicEventTotals" role="status" hidden></p><small id="eventCount" role="status"></small><div id="timelineList" aria-label="Diplomacy events"></div>'+
    btn('timelineExport','Export matching events')+'<small id="timelineStatus" role="status"></small>'+
    btn('timelineBack',returnTo?'Back to development':key?'Back to country':'Back to world history',true));
  $('eventCategory').value=initialCategory;
  const matches=()=>{const category=$('eventCategory').value,kind=$('civicEventKind').value;
    const events=diplomacyHistory(world,key,category).filter(e=>category!=='civic'||kind==='all'||e.kind===kind);
    return diplomacyMatches(events,$('timelineQuery').value,$('timelineOrder').value,eventText);
  };
  const render=()=>{
    const events=matches(),total=diplomacyHistory(world,key).length;
    $('eventCount').textContent=events.length+' of '+total+' events';
    const showCivic=$('eventCategory').value==='civic';
    $('civicEventFilter').hidden=!showCivic;$('civicEventTotals').hidden=!showCivic;
    if(showCivic){const a=civicHistoryTotals(events);$('civicEventTotals').textContent=a.funded.toLocaleString()+' credits funded · '+a.refunded.toLocaleString()+' returned · '+a.completed+' completed (matching recorded events)';}
    $('timelineExport').disabled=!events.length;
    $('timelineStatus').textContent='';
    const rows=events.map(e=>{
      const row=document.createElement('article');row.className='timelineEvent';
      const time=document.createElement('time');time.textContent=fmt(e.time);
      const desc=document.createElement('span');desc.textContent=eventText(e);
      row.append(time,desc);return row;
    });
    if(!rows.length){const empty=document.createElement('p');empty.textContent='No matching events yet.';rows.push(empty)}
    $('timelineList').replaceChildren(...rows);$('timelineList').scrollTop=0;
  };
  $('eventCategory').onchange=render;$('civicEventKind').onchange=render;$('timelineQuery').oninput=render;$('timelineOrder').onchange=render;
  $('timelineExport').onclick=()=>{
    const events=matches();if(!events.length)return;
    const url=URL.createObjectURL(new Blob([diplomacyExportText(events,fmt,eventText)],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='Atlas-Front-Diplomacy-Timeline.txt';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);$('timelineStatus').textContent=events.length+' matching events exported.';
  };
  $('timelineBack').onclick=()=>returnTo?returnTo():key?inspectNation(key):warsMenu();
  render();
}
function allianceMenu(){
 const rows=allianceDashboard(world),total=rows.reduce((n,r)=>n+r.members.length,0);
 pop('Alliance view','<p>'+rows.length+' alliances · '+total+' sovereign members. Each member retains its own land and money. Combined balances are fictional summaries, not shared funds.</p>'+btn('showAllianceMap',settings.allianceView?'Return to political map':'Show alliance map',true)+btn('allianceBadgeToggle',settings.allianceLabels?'Hide alliance labels':'Show alliance labels')+
 '<input id="allianceQuery" type="search" placeholder="Alliance or member country" aria-label="Filter alliances" autocomplete="off"><label>Sort alliances<select id="allianceSort"><option value="default">World order</option><option value="name">Name A–Z</option><option value="members">Most members</option><option value="credits">Combined credits</option></select></label><small id="allianceMatches" role="status"></small><div id="allianceResults"></div>'+btn('closeAlliances','Back to diplomacy'));
 function refresh(){
  const filtered=filterAllianceDashboard(rows,$('allianceQuery').value,$('allianceSort').value);
  $('allianceMatches').textContent=filtered.length+' of '+rows.length+' alliances';
  $('allianceResults').innerHTML=filtered.map(r=>{
   const group=allianceOf(world,r.key);
   return '<section class="allianceCard"><h3><span style="color:'+allianceColor(group)+'">●</span> '+escapeLabel(r.label)+' · '+r.members.length+' members</h3>'+
   '<div class="allianceTotals"><span>Combined credits <b>'+r.credits.toLocaleString()+'</b></span><span>Territories <b>'+r.territories+'</b></span></div>'+
   '<button data-rename-alliance="'+r.key+'">Rename alliance</button><button data-center-alliance="'+r.key+'">Focus alliance on map</button>'+
   r.members.map(m=>'<div><button class="allianceInspect" data-inspect-alliance="'+m.key+'">'+worldFlag(m.key)+'<span>'+escapeLabel(m.name)+'<small>'+m.credits.toLocaleString()+' credits</small></span></button><button data-leave="'+m.key+'">Leave</button></div>').join('')+'</section>';
  }).join('')||(rows.length?'<p>No matching alliances.</p>':'<p>No alliances yet. Select two countries and choose Form alliance.</p>');
  document.querySelectorAll('[data-center-alliance]').forEach(b=>b.onclick=()=>{
   const group=allianceOf(world,b.dataset.centerAlliance);if(!group)return;
   focus=0;intervening=false;peaceTool=null;diplomacyTarget=null;picks=[null,null];next=0;
   settings.allianceLabels=true;setMapColorMode('alliance');close();hud();frameKeys(group);invalidate();save();
  });
  document.querySelectorAll('[data-rename-alliance]').forEach(b=>b.onclick=()=>allianceRenameMenu(b.dataset.renameAlliance));
  document.querySelectorAll('[data-leave]').forEach(b=>b.onclick=()=>{const k=b.dataset.leave;leaveAlliance(world,k);save();invalidate();allianceMenu()});
  document.querySelectorAll('[data-inspect-alliance]').forEach(b=>b.onclick=()=>inspectNation(b.dataset.inspectAlliance));
 }
 $('allianceBadgeToggle').onclick=()=>{settings.allianceLabels=!settings.allianceLabels;if(settings.allianceLabels){focus=0;intervening=false;setMapColorMode('alliance');close();hud();invalidate();save();}else{save();invalidate();allianceMenu();}};
 $('allianceQuery').oninput=refresh;$('allianceSort').onchange=refresh;
 $('showAllianceMap').onclick=()=>{setMapColorMode(settings.allianceView?'political':'alliance');focus=0;intervening=false;close();fullView();invalidate();save()};
 $('closeAlliances').onclick=()=>{close();focus=0;intervening=false;hud();refreshArea();invalidate();save()};
 refresh();
}
function allianceRenameMenu(key){
  const group=allianceOf(world,key);if(!group){allianceMenu();return;}
  pop('Rename alliance','<p>Give this fictional bloc a display name. Leave blank to restore its numbered name. Membership and diplomacy are unchanged.</p><label>Alliance name<input id="allianceNameInput" type="text" maxlength="40" autocomplete="off"></label><p id="allianceNameError" role="status"></p>'+btn('allianceNameSave','Save name',true)+btn('allianceNameCancel','Cancel'));
  $('allianceNameInput').value=customAllianceName(world,group);
  $('allianceNameCancel').onclick=allianceMenu;
  $('allianceNameSave').onclick=()=>{const error=renameAlliance(world,key,$('allianceNameInput').value);if(error){$('allianceNameError').textContent=error;return;}save();invalidate();allianceMenu();};
}
// Read-only directory scopes to bookmarked sovereigns when requested.
function relationDirectory(rows,query='',relation='all',onlyBookmarks=false,bookmarks=[]){
 const marked=new Set(bookmarks);
 return filterNationRelations(rows,query,relation).filter(r=>!onlyBookmarks||marked.has(r.key));
}
function relationsMenu(key){
 key=owner(key);if(!key)return;
 const rows=nationRelations(world,key),bookmarks=observerBookmarks(world),marked=new Set(bookmarks),counts={allied:0,neutral:0,conflict:0};
 rows.forEach(r=>counts[r.relation]++);
 const labels={allied:'Allied',neutral:'Neutral',conflict:'At war'};
 pop(name(key)+' · Relations','<p>Current fictional world relations at '+fmt(world.time)+'. Neutral means no shared alliance or active conflict with this nation.</p>'+
  '<div class="relationTotals"><b>'+counts.allied+' Allied</b><b>'+counts.neutral+' Neutral</b><b>'+counts.conflict+' At war</b></div>'+
  '<input id="relationQuery" type="search" placeholder="Country, capital or alliance" aria-label="Filter relations" autocomplete="off">'+
  '<label>Relationship<select id="relationKind"><option value="all">All nations</option><option value="allied">Allied</option><option value="neutral">Neutral</option><option value="conflict">At war</option></select></label>'+
  '<label class="bookmarkFilter"><input id="relationBookmarks" type="checkbox"> Bookmarked nations only</label>'+
  '<small id="relationMatches" role="status"></small><div class="civicPager"><button type="button" id="relationPrev">Previous page</button><button type="button" id="relationNext">Next page</button></div><div id="relationResults" aria-label="Diplomatic relations"></div>'+btn('relationsBack','Back to country',true));
 let page=0,matches=[];
 function renderPage(){
  const p=civicPage(matches,page);page=p.current;
  $('relationMatches').textContent=p.total?p.first+'–'+p.last+' of '+p.total+' matching nations · page '+(page+1)+' / '+p.pages:'0 matching nations';
  $('relationPrev').disabled=page===0;$('relationNext').disabled=page+1>=p.pages;
  $('relationResults').innerHTML=p.rows.map(r=>'<button class="ledgerRow" data-relation-key="'+r.key+'">'+worldFlag(r.key)+'<span class="ledgerIdentity"><strong>'+(marked.has(r.key)?'★ ':'')+escapeLabel(r.name)+'</strong><small>'+escapeLabel(r.allianceLabel||r.capital)+'</small></span><span class="relationBadge '+r.relation+'">'+labels[r.relation]+'</span></button>').join('')||'<p>No matching nations.</p>';
  $('relationResults').scrollTop=0;
 }
 function refresh(){
  matches=relationDirectory(rows,$('relationQuery').value,$('relationKind').value,$('relationBookmarks').checked,bookmarks);
  page=0;renderPage();
 }
 $('relationPrev').onclick=()=>{page--;renderPage()};$('relationNext').onclick=()=>{page++;renderPage()};
 $('relationQuery').oninput=refresh;$('relationKind').onchange=refresh;$('relationBookmarks').onchange=refresh;
 $('relationResults').onclick=e=>{const b=e.target.closest('[data-relation-key]');if(b)inspectNation(b.dataset.relationKey)};
 $('relationsBack').onclick=()=>inspectNation(key);refresh();
}
function transferMenu(key){
 key=owner(key);if(!key)return;
 const rows=nationLedger(world).filter(r=>r.key!==key).sort((a,b)=>a.name.localeCompare(b.name));
 pop(name(key)+' · Transfer credits','<p>Move existing fictional credits between two national treasuries. The combined balance stays unchanged.</p>'+
  '<div class="transferBalance">Available <b>'+treasury(world,key).toLocaleString()+' credits</b></div>'+
  '<label>Find recipient<input id="transferQuery" type="search" placeholder="Country or capital" autocomplete="off"></label>'+
  '<label>Recipient<select id="transferTarget"><option value="">Choose country…</option></select></label>'+
  '<label>Credits to transfer<input id="transferAmount" type="number" min="1" max="1000000000000" step="1" placeholder="0"></label>'+
  '<p id="transferPreview" role="status"></p>'+btn('transferConfirm','Transfer credits',true)+btn('transferCancel','Back to country'));
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 function preview(){
  const r=previewTreasuryTransfer(world,key,$('transferTarget').value,$('transferAmount').value);
  $('transferConfirm').disabled=!!r.error;
  $('transferPreview').textContent=r.error||name(r.a)+': '+r.fromBefore.toLocaleString()+' → '+r.fromAfter.toLocaleString()+' credits. '+name(r.b)+': '+r.toBefore.toLocaleString()+' → '+r.toAfter.toLocaleString()+' credits.';
 }
 function recipients(){
  const previous=$('transferTarget').value,q=norm($('transferQuery').value.trim());
  const select=$('transferTarget'),blank=document.createElement('option');blank.value='';blank.textContent='Choose country…';select.replaceChildren(blank);
  for(const row of rows.filter(r=>norm(r.name+' '+r.capital+' '+r.key).includes(q))){const opt=document.createElement('option');opt.value=row.key;opt.textContent=row.name;select.append(opt);}
  select.value=[...select.options].some(o=>o.value===previous)?previous:'';
  preview();
 }
 $('transferQuery').oninput=recipients;$('transferTarget').onchange=preview;$('transferAmount').oninput=preview;
 $('transferCancel').onclick=()=>inspectNation(key);
 $('transferConfirm').onclick=()=>{
  const reason=transferTreasury(world,key,$('transferTarget').value,$('transferAmount').value);
  if(reason){$('transferPreview').textContent=reason;return}
  save();invalidate();notify('Credits transferred');inspectNation(key);
 };
 recipients();
}
function civicReturnMenu(origin){return origin==='compare'?civicComparisonMenu:origin===true?civicConstructionMenu:civicDashboardMenu;}
function civicMenu(key,fromQueue=false){
 key=owner(key);if(!key){civicReturnMenu(fromQueue)();return;}
 const s=civicStats(world,key);
 const cards=Object.entries(CIVIC_TYPES).map(([type,d])=>{
  const p=s.projects[type],level=s.levels[type],next=level+1,quote=civicPreview(world,key,type);
  return '<section class="civicCard"><strong>'+d.label+'</strong><small>Development level '+level+' / '+MAX_CIVIC_LEVEL+'</small>'+
   (p?'<progress max="100" value="'+Math.round(civicProgress(world,p)*100)+'"></progress><small>'+Math.round(civicProgress(world,p)*100)+'% built · '+Math.max(0,Math.ceil(p.finish-world.time))+' world seconds remaining</small><button data-civic-cancel="'+type+'">Cancel · Refund '+civicRefund(world,p)+' credits</button>':
    level===MAX_CIVIC_LEVEL?'<small>Fully developed</small>': '<p>Level '+next+' · '+(d.cost*next).toLocaleString()+' credits · '+(d.duration*next)+' world seconds</p><button data-civic-start="'+type+'" '+(quote.error?'disabled':'')+' class="primary">Fund project</button>'+(quote.error?'<small>'+escapeLabel(quote.error)+'</small>':''))+'</section>';
 }).join('');
 pop(name(key)+' · Civic development','<p><strong>'+s.completed+' / 15 upgrades completed · '+s.active+' building</strong><br>'+treasury(world,key).toLocaleString()+' fictional credits available.</p><p>Develop public services using the nation’s treasury. Projects advance only while world time runs. These are game-only levels, not real national statistics; they have no military effects.</p><div class="civicCards" id="civicCards">'+cards+'</div><p id="civicStatus" role="status"></p>'+btn('civicContinue','Return to running world',true) +btn('civicPlan','Plan multiple upgrades')+btn('civicHistory','Project history')+btn('civicWorld','World development')+(fromQueue===true?btn('civicQueueReturn','Back to construction queue',true):fromQueue==='compare'?btn('civicCompareReturn','Back to comparison',true):'')+btn('civicBack','Back to country'));
 $('civicCards').onclick=e=>{
  const start=e.target.closest('[data-civic-start]'),cancel=e.target.closest('[data-civic-cancel]');
  if(!start&&!cancel)return;
  const type=(start?start.dataset.civicStart:cancel.dataset.civicCancel);
  const result=start?startCivicProject(world,key,type):cancelCivicProject(world,key,type);
  if(result){$('civicStatus').textContent=result;return;}
  save();invalidate();civicMenu(key,fromQueue);$('civicStatus').textContent=start?'Project funded. Resume the world to build.':'Project cancelled; unspent credits returned.';
 };
 $('civicBack').onclick=()=>inspectNation(key);$('civicWorld').onclick=civicDashboardMenu;
 if(fromQueue===true)$('civicQueueReturn').onclick=civicConstructionMenu;
 if(fromQueue==='compare')$('civicCompareReturn').onclick=civicComparisonMenu;
 $('civicHistory').onclick=()=>timelineMenu(key,'civic',()=>civicMenu(key,fromQueue));
 $('civicPlan').onclick=()=>civicPlanMenu(key,fromQueue);
 $('civicContinue').onclick=()=>{close();if(!playing)toggle();};
}
// Preview simultaneous civilian upgrades using the existing project rules.
function civicPlanData(w,key,types){
 const root=sovereign(w,key),chosen=Array.isArray(types)?[...new Set(types)]:[],balance=treasury(w,root);
 if(!root||!powers.includes(root)||!chosen.length)return {error:'Select at least one available upgrade.'};
 const rows=chosen.map(type=>civicPreview(w,root,type));
 const invalid=rows.find(r=>r.error);if(invalid)return {error:invalid.error};
 const cost=rows.reduce((sum,r)=>sum+r.cost,0),duration=Math.max(...rows.map(r=>r.duration));
 return {root,rows,cost,duration,balance,after:balance-cost,error:balance<cost?'Combined cost exceeds available fictional credits.':''};
}
function fundCivicPlan(w,key,types){
 const plan=civicPlanData(w,key,types);if(plan.error)return plan.error;
 // Unique service types, distinct projects and sufficient combined balance are
 // validated before any project or treasury is changed.
 for(const row of plan.rows){const error=startCivicProject(w,plan.root,row.type);if(error)throw new Error(error);}
 return '';
}
function civicPlanMenu(key,fromQueue=false){
 key=owner(key);if(!key){civicReturnMenu(fromQueue)();return;}
 const choices=Object.entries(CIVIC_TYPES).map(([type,def])=>{
  const row=civicPreview(world,key,type);
  return '<section class="civicCard"><label><input type="checkbox" data-plan-type="'+type+'" '+(row.error?'disabled':'')+'> '+escapeLabel(def.label)+'</label><small>'+escapeLabel(row.error||('Level '+row.level+' · '+row.cost.toLocaleString()+' credits · '+row.duration+' world seconds'))+'</small></section>';
 }).join('');
 pop(name(key)+' · Civilian budget planner','<p>Choose upgrades to fund together. All selected projects start at the same world time; no credits are spent until you confirm.</p><div class="civicCards" id="civicPlanChoices">'+choices+'</div><p id="civicPlanTotal" role="status"></p>'+btn('civicPlanFund','Fund selected upgrades',true)+btn('civicPlanBack','Back to civic development'));
 const selected=()=>[...$('civicPlanChoices').querySelectorAll('[data-plan-type]:checked')].map(b=>b.dataset.planType);
 function refresh(){
  const p=civicPlanData(world,key,selected());
  $('civicPlanTotal').textContent=(p.rows?p.rows.length+' upgrades · '+p.cost.toLocaleString()+' credits · '+p.duration+' world seconds until all complete · '+p.after.toLocaleString()+' credits remaining. ':'')+(p.error||'');
  $('civicPlanFund').disabled=Boolean(p.error);
 }
 $('civicPlanChoices').onchange=refresh;
 $('civicPlanFund').onclick=()=>{const error=fundCivicPlan(world,key,selected());if(error){refresh();return;}save();invalidate();civicMenu(key,fromQueue);$('civicStatus').textContent='Selected upgrades funded. Resume the world to build.';};
 $('civicPlanBack').onclick=()=>civicMenu(key,fromQueue);refresh();
}
// Compare two sovereigns using only fictional civic and treasury state.
function civicCompareData(w,a,b){
 const keys=[sovereign(w,a),sovereign(w,b)];
 if(keys.some(k=>!k||!powers.includes(k))||keys[0]===keys[1])return null;
 return keys.map(key=>({key,name:displayNationName(w,key),credits:treasury(w,key),...civicStats(w,key)}));
}
// Session-only selections. An unavailable country is cleared, never silently replaced.
let civicComparePair=null;
function currentCivicPair(rows,pair){
 if(!pair)return [rows[0]?.key||'',rows[1]?.key||''];
 const valid=new Set(rows.map(r=>r.key));return pair.map(k=>valid.has(k)?k:'');
}
function civicComparisonMenu(){
 const rows=civicDashboard(world,'','all','name');
 const options='<option value="">Choose country…</option>'+rows.map(r=>'<option value="'+escapeLabel(r.key)+'">'+escapeLabel(r.name)+'</option>').join('');
 pop('Compare civic development','<p>Compare fictional civic progress in two countries. The world pauses while this panel is open.</p>'+
 '<div class="ledgerFilters"><label>First country<select id="civicCompareA">'+options+'</select></label><label>Second country<select id="civicCompareB">'+options+'</select></label></div>'+
 '<div class="civicPager"><button type="button" id="civicCompareSwap">Swap countries</button><button type="button" id="civicCompareReset">Reset pair</button></div>'+
 '<p id="civicCompareStatus" role="status">Choose two distinct countries.</p><div id="civicCompareRows"></div><p id="civicCompareDifference" role="status"></p>'+
 btn('civicCompareOpenA','Open first country')+btn('civicCompareOpenB','Open second country')+btn('civicCompareBack','World development',true));
 const setPair=pair=>{[$('civicCompareA').value,$('civicCompareB').value]=currentCivicPair(rows,pair)};
 setPair(civicComparePair);
 function refresh(){
  civicComparePair=[$('civicCompareA').value,$('civicCompareB').value];
  const data=civicCompareData(world,...civicComparePair);
  $('civicCompareOpenA').disabled=$('civicCompareOpenB').disabled=!data;
  $('civicCompareStatus').textContent=data?'Current simulated project levels and remaining treasury.':'Choose two distinct countries.';
  const difference=$('civicCompareDifference');
  if(!data){$('civicCompareRows').replaceChildren();difference.textContent='';return}
  const [a,b]=data;
  const differences=Object.entries(CIVIC_TYPES).map(([type,def])=>{const gap=a.levels[type]-b.levels[type];return gap?def.label+': '+(gap>0?a.name:b.name)+' +'+Math.abs(gap)+' level'+(Math.abs(gap)===1?'':'s'):''}).filter(Boolean);
  difference.textContent=differences.length?'Completed service differences · '+differences.join(' · '):'Both countries have the same completed service levels.';
  const cards=data.map(r=>{
   const node=document.createElement('section');node.className='civicCard';node.style.minWidth='0';
   const title=document.createElement('strong');title.textContent=r.name;node.append(title);
   const summary=document.createElement('small');summary.textContent=r.completed+' / 15 upgrades · '+r.active+' building';node.append(summary);
   for(const [type,def] of Object.entries(CIVIC_TYPES)){
    const label=document.createElement('small');label.textContent=def.label+' '+r.levels[type]+' / '+MAX_CIVIC_LEVEL+(r.projects[type]?' · building':'');
    const bar=document.createElement('progress');bar.max=MAX_CIVIC_LEVEL;bar.value=r.levels[type];bar.setAttribute('aria-label',r.name+' '+def.label+' level');node.append(label,bar);
   }
   const credits=document.createElement('small');credits.textContent=r.credits.toLocaleString()+' fictional credits';node.append(credits);return node;
  });
  $('civicCompareRows').className='civicCards';$('civicCompareRows').replaceChildren(...cards);
 }
 $('civicCompareA').onchange=$('civicCompareB').onchange=refresh;
 $('civicCompareSwap').onclick=()=>{setPair([...civicComparePair].reverse());refresh()};
 $('civicCompareReset').onclick=()=>{setPair(null);refresh()};
 $('civicCompareOpenA').onclick=()=>{if(!$('civicCompareOpenA').disabled)civicMenu($('civicCompareA').value,'compare')};
 $('civicCompareOpenB').onclick=()=>{if(!$('civicCompareOpenB').disabled)civicMenu($('civicCompareB').value,'compare')};
 $('civicCompareBack').onclick=civicDashboardMenu;refresh();
}
// A read-only schedule of actual funded civilian projects, not projected national data.
function civicConstructionQueue(w,query='',service='all',sort='soon'){
 const rows=[];
 for(const r of civicDashboard(w,query,'active','name')){
  for(const [type,p] of Object.entries(r.projects)){
   if(p.finish<=w.time||(service!=='all'&&type!==service))continue;
   rows.push({key:r.key,name:r.name,type,label:CIVIC_TYPES[type].label,level:p.level,
    progress:Math.round(civicProgress(w,p)*100),remaining:p.finish-w.time,
    funded:p.cost,unspent:civicRefund(w,p)});
  }
 }
 return rows.sort((a,b)=>(sort==='funded'?b.funded-a.funded:sort==='unspent'?b.unspent-a.unspent:sort==='name'?a.name.localeCompare(b.name):0)||a.remaining-b.remaining||a.name.localeCompare(b.name)||a.type.localeCompare(b.type));
}
// Compare the event head by identity; the bounded log can stay at 96 rows.
function newCivicCompletions(w,previousHead){
 const found=[];
 for(const event of w.diplomaticEvents||[]){
  if(event===previousHead)break;
  if(event.kind==='civic-complete')found.push(event);
 }
 return found;
}
function civicCompletionDialog(events){
 watchCivicCompletion=false;playing=false;lag=0;hud();save();invalidate();
 const rows=events.map(e=>'<section class="civicCard"><strong>'+escapeLabel(eventText(e))+'</strong><small>Completed at '+fmt(e.time)+'</small></section>').join('');
 pop('Civilian construction completed','<p>World paused after '+events.length+' completed '+(events.length===1?'upgrade':'upgrades')+'. Review the results before resuming.</p><div class="civicCards">'+rows+'</div>'+btn('completionQueue','Review construction queue')+btn('completionPause','Stay paused')+btn('completionResume','Resume world',true));
 $('completionQueue').onclick=civicConstructionMenu;
 $('completionPause').onclick=close;
 $('completionResume').onclick=()=>{close();if(!playing)toggle()};
}
// Export the complete filtered civilian queue in its displayed sort order.
function civicConstructionCsv(rows,time){
 const cell=value=>{
  let s=String(value);
  if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
 };
 const header='world_time,country_code,country,service,level,percent_complete,world_seconds_remaining,funded_credits,unspent_credits\r\n';
 return header+rows.map(r=>[time,r.key,r.name,r.label,r.level,r.progress,Math.ceil(r.remaining),r.funded,r.unspent].map(cell).join(',')).join('\r\n')+(rows.length?'\r\n':'');
}
// Remember only the current tab's queue filters, never the world save.
let constructionBrowseState={query:'',service:'all',sort:'soon',page:0};
function civicConstructionMenu(){
 pop('Construction queue','<p>Track funded civilian projects across the world. World time pauses in this panel.</p><input id="constructionQuery" type="search" placeholder="Find a country" aria-label="Find a country"><div class="ledgerFilters"><label>Service<select id="constructionService"><option value="all">All services</option>'+Object.entries(CIVIC_TYPES).map(([type,def])=>'<option value="'+type+'">'+escapeLabel(def.label)+'</option>').join('')+'</select></label><label>Sort<select id="constructionSort"><option value="soon">Finishes soonest</option><option value="funded">Most funded</option><option value="unspent">Most unspent</option><option value="name">Country A–Z</option></select></label></div><p id="constructionSummary" role="status"></p><small id="constructionPage" role="status"></small><div class="civicPager"><button type="button" id="constructionPrev">Previous page</button><button type="button" id="constructionNext">Next page</button></div><div id="constructionRows" class="civicCards"></div>'+btn('constructionReset','Reset queue filters')+btn('constructionExport','Export matching projects (.csv)')+'<p id="constructionExportStatus" role="status"></p>'+btn('constructionWatch',watchCivicCompletion?'Cancel completion watch':'Pause at next completion')+btn('constructionReturn','Return to running world',true)+btn('constructionBack','World development'));
 let rows=[],page=constructionBrowseState.page;
 $('constructionQuery').value=constructionBrowseState.query;$('constructionService').value=constructionBrowseState.service;$('constructionSort').value=constructionBrowseState.sort;
 function refresh(keepPage=false){
  rows=civicConstructionQueue(world,$('constructionQuery').value,$('constructionService').value,$('constructionSort').value);
  $('constructionSummary').textContent=rows.length+' matching projects · '+rows.reduce((n,r)=>n+r.funded,0).toLocaleString()+' credits funded · '+rows.reduce((n,r)=>n+r.unspent,0).toLocaleString()+' unspent (potential refund)';
  $('constructionExport').disabled=!rows.length;$('constructionExportStatus').textContent='';
  if(keepPage!==true)page=0;renderPage();
 }
 function renderPage(){
  const p=civicPage(rows,page);page=p.current;
  constructionBrowseState={query:$('constructionQuery').value,service:$('constructionService').value,sort:$('constructionSort').value,page};
  $('constructionPage').textContent=p.total?p.first+'–'+p.last+' of '+p.total+' projects · page '+(page+1)+' / '+p.pages:'0 matching projects';
  $('constructionPrev').disabled=page===0;$('constructionNext').disabled=page+1>=p.pages;
  const nodes=p.rows.map(r=>{
   const card=document.createElement('section');card.className='civicCard';
   const title=document.createElement('strong');title.textContent=r.name+' · '+r.label+' level '+r.level;
   const progress=document.createElement('progress');progress.max=100;progress.value=r.progress;progress.setAttribute('aria-label',r.name+' '+r.label+' construction');
   const timing=document.createElement('small');timing.textContent=r.progress+'% built · '+Math.ceil(r.remaining)+' world seconds remaining';
   const cost=document.createElement('small');cost.textContent=r.funded.toLocaleString()+' credits funded · '+r.unspent.toLocaleString()+' unspent';
   const open=document.createElement('button');open.textContent='Open '+r.name;open.dataset.constructionKey=r.key;
   card.append(title,progress,timing,cost,open);return card;
  });
  if(!nodes.length){const p=document.createElement('p');p.textContent='No active projects match. Fund a project in a country’s civic menu.';nodes.push(p)}
  $('constructionRows').replaceChildren(...nodes);
 }
 $('constructionQuery').oninput=refresh;
 $('constructionService').onchange=$('constructionSort').onchange=refresh;
 $('constructionPrev').onclick=()=>{if(page>0){page--;renderPage()}};
 $('constructionNext').onclick=()=>{if(page+1<Math.ceil(rows.length/CIVIC_PAGE_SIZE)){page++;renderPage()}};
 $('constructionRows').onclick=e=>{const b=e.target.closest('[data-construction-key]');if(b)civicMenu(b.dataset.constructionKey,true)};
 $('constructionReset').onclick=()=>{$('constructionQuery').value='';$('constructionService').value='all';$('constructionSort').value='soon';refresh();};
 $('constructionExport').onclick=()=>{
  if(!rows.length)return;
  const url=URL.createObjectURL(new Blob([civicConstructionCsv(rows,world.time)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Atlas-Front-Construction-Queue.csv';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);$('constructionExportStatus').textContent=rows.length+' matching '+(rows.length===1?'project':'projects')+' exported.';
 };
 $('constructionWatch').disabled=!watchCivicCompletion&&!civicConstructionQueue(world,'','all','soon').length;
 $('constructionWatch').onclick=()=>{watchCivicCompletion=!watchCivicCompletion;civicConstructionMenu();};
 $('constructionReturn').onclick=()=>{close();if(!playing)toggle()};
 $('constructionBack').onclick=civicDashboardMenu;refresh(true);
}
// Read-only project-type breakdown of the current sovereign directory.
function civicServiceRows(rows,service='all',status='all',sort='active'){
 const valid=Object.hasOwn(CIVIC_TYPES,service),level=r=>valid?r.levels[service]:r.completed,active=r=>valid?Number(Boolean(r.projects[service])):r.active;
 return rows.filter(r=>status==='all'||(status==='active'?active(r)>0:status==='completed'?level(r)>0:!active(r)&&!level(r))).sort((a,b)=>(sort==='active'?active(b)-active(a)||level(b)-level(a):sort==='completed'?level(b)-level(a)||active(b)-active(a):0)||a.name.localeCompare(b.name));
}
function civicServiceTotals(rows){
 return Object.entries(CIVIC_TYPES).map(([type,def])=>({type,label:def.label,levels:rows.reduce((n,r)=>n+r.levels[type],0),maximum:rows.length*MAX_CIVIC_LEVEL,active:rows.reduce((n,r)=>n+Number(Boolean(r.projects[type])),0)}));
}
// Bound displayed country rows without changing directory membership or world data.
const CIVIC_PAGE_SIZE=32;
function civicPage(matches,page=0){
 const pages=Math.max(1,Math.ceil(matches.length/CIVIC_PAGE_SIZE)),current=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));
 const start=current*CIVIC_PAGE_SIZE,rows=matches.slice(start,start+CIVIC_PAGE_SIZE);
 return {rows,current,pages,first:rows.length?start+1:0,last:start+rows.length,total:matches.length};
}
function civicDashboardMenu(){
 const active=civicDashboard(world,'','active'),all=civicDashboard(world);
 pop('World development','<p>'+all.reduce((n,r)=>n+r.completed,0)+' civilian upgrades completed · '+active.reduce((n,r)=>n+r.active,0)+' under construction in '+active.length+' nations</p>'+btn('showCivicMap',settings.civicView?'Return to political map':'Show development map',true)+btn('compareCivic','Compare two countries')+btn('constructionQueue','Construction queue · '+active.reduce((n,r)=>n+r.active,0))+btn('worldCivicHistory','Project history')+'<div class="civicCards" id="civicServiceTotals" aria-label="World service totals"></div><input id="civicQuery" type="search" placeholder="Find a nation" aria-label="Find a nation"><label>Service<select id="civicService"><option value="all">All public services</option>'+Object.entries(CIVIC_TYPES).map(([type,def])=>'<option value="'+type+'">'+escapeLabel(def.label)+'</option>').join('')+'</select></label><div class="ledgerFilters"><label>Show<select id="civicFilter"><option value="all">All nations</option><option value="active">Under construction</option><option value="completed">Completed upgrades</option><option value="untouched">No projects yet</option></select></label><label>Sort<select id="civicSort"><option value="active">Most active</option><option value="completed">Most developed</option><option value="name">Name A–Z</option></select></label></div><small id="civicCount" role="status"></small><div class="civicPager"><button type="button" id="civicPrev">Previous page</button><button type="button" id="civicNext">Next page</button></div><div id="civicList" aria-label="Nation development results"></div>'+btn('civicDashboardBack','Back to menu',true));
 const totals=civicServiceTotals(all).map(r=>{
  const card=document.createElement('section');card.className='civicCard';
  const title=document.createElement('strong');title.textContent=r.label;
  const label=document.createElement('small');label.textContent=r.levels+' / '+r.maximum+' world levels · '+r.active+' building';
  const bar=document.createElement('progress');bar.max=Math.max(1,r.maximum);bar.value=r.levels;bar.setAttribute('aria-label',r.label+' total fictional world levels');
  const filter=document.createElement('button');filter.textContent='Browse '+r.label.toLowerCase();filter.onclick=()=>{$('civicService').value=r.type;refresh();};
  card.append(title,label,bar,filter);return card;
 });
 $('civicServiceTotals').replaceChildren(...totals);
 let page=0,matches=[];
 function refresh(){
  matches=civicServiceRows(civicDashboard(world,$('civicQuery').value,'all','name'),$('civicService').value,$('civicFilter').value,$('civicSort').value);
  page=0;renderPage();
 }
 function renderPage(){
  const service=$('civicService').value,p=civicPage(matches,page);page=p.current;
  $('civicCount').textContent=p.total?p.first+'–'+p.last+' of '+p.total+' matching nations · page '+(page+1)+' / '+p.pages:'0 matching nations';
  $('civicPrev').disabled=page===0;$('civicNext').disabled=page+1>=p.pages;
  const nodes=p.rows.map(r=>{
   const b=document.createElement('button');b.className='ledgerRow';b.dataset.civicKey=r.key;
   const flag=document.createElement('span');flag.innerHTML=worldFlag(r.key);
   const ident=document.createElement('span');ident.className='ledgerIdentity';const title=document.createElement('strong');title.textContent=r.name;
   const sub=document.createElement('small');sub.textContent=service==='all'?r.completed+' / 15 upgrades · '+r.active+' building':CIVIC_TYPES[service].label+' '+r.levels[service]+' / '+MAX_CIVIC_LEVEL+(r.projects[service]?' · building':'');ident.append(title,sub);
   const balance=document.createElement('span');balance.className='ledgerBalance';balance.textContent=r.credits.toLocaleString()+' credits';b.append(flag,ident,balance);return b;
  });
  if(!nodes.length){const p=document.createElement('p');p.textContent='No nations match.';nodes.push(p);}
  $('civicList').replaceChildren(...nodes);$('civicList').scrollTop=0;
 }
 $('civicQuery').oninput=refresh;$('civicFilter').onchange=refresh;$('civicSort').onchange=refresh;$('civicService').onchange=refresh;
 $('civicPrev').onclick=()=>{if(page>0){page--;renderPage();}};
 $('civicNext').onclick=()=>{if(page+1<Math.ceil(matches.length/CIVIC_PAGE_SIZE)){page++;renderPage();}};
 $('civicList').onclick=e=>{const row=e.target.closest('[data-civic-key]');if(row)civicMenu(row.dataset.civicKey);};
 $('showCivicMap').onclick=()=>{setMapColorMode(settings.civicView?'political':'civic');focus=0;intervening=false;close();fullView();invalidate();save()};
 $('compareCivic').onclick=civicComparisonMenu;
 $('constructionQueue').onclick=civicConstructionMenu;
 $('worldCivicHistory').onclick=()=>timelineMenu(null,'civic',civicDashboardMenu);
 $('civicDashboardBack').onclick=menu;refresh();
}

function nationColorMenu(key){
 key=owner(key);if(!key)return;
 const original=countryFill(key);
 const presets=[['Coral','#b97570'],['Amber','#c09557'],['Leaf','#74a080'],['Teal','#3e9b9c'],['Blue','#507dac'],['Indigo','#7c80b2'],['Violet','#997eb6'],['Rose','#b77599']];
 pop(name(key)+' · Map color','<p>Customize the political map color. It stays fixed until you change it, even if the world enters a conflict. Alliance and treasury views keep their own palettes.</p>'+
  '<div class="colorPreview"><span id="nationColorPreview" class="colorSample"></span><span id="nationColorText"></span></div>'+
  '<div class="colorPresets">'+presets.map(([n,c])=>'<button type="button" data-color-preset="'+c+'" aria-label="'+n+'"><i style="background:'+c+'"></i>'+n+'</button>').join('')+'</div>'+
  '<label>Custom hex color<input id="nationColorValue" type="text" maxlength="7" placeholder="#587eaa" autocomplete="off" spellcheck="false"></label>'+
  '<p id="nationColorError" role="status"></p>'+btn('nationColorApply','Apply color',true)+btn('nationColorDefault','Restore default color')+btn('nationColorMap','Show political map')+btn('nationColorBack','Back to country'));
 $('nationColorValue').value=original;
 function preview(){
  const v=$('nationColorValue').value,valid=validNationColor(v);
  $('nationColorApply').disabled=!valid;
  $('nationColorPreview').style.background=valid?v:original;
  $('nationColorText').textContent=valid?v.toLowerCase():'Current: '+original;
  $('nationColorError').textContent=valid?'':'Enter # followed by six hexadecimal digits.';
 }
 $('nationColorValue').oninput=preview;
 document.querySelectorAll('[data-color-preset]').forEach(b=>b.onclick=()=>{$('nationColorValue').value=b.dataset.colorPreset;preview()});
 function commit(value){const reason=setNationColor(world,key,value);if(reason){$('nationColorError').textContent=reason;return;}save();invalidate();inspectNation(key);}
 $('nationColorApply').onclick=()=>commit($('nationColorValue').value);
 $('nationColorDefault').onclick=()=>commit(null);
 $('nationColorMap').onclick=()=>{setMapColorMode('political');close();frameKeys([key]);invalidate();save()};
 $('nationColorBack').onclick=()=>inspectNation(key);preview();
}
function nationNameMenu(key){
 key=owner(key);if(!key)return;
 pop(name(key)+' · Nation name','<p>Change the displayed name without changing territories, flag, treasury or diplomatic identity. You can still find it by its original name or capital.</p>'+
 '<label>Display name<input id="nationNameValue" type="text" maxlength="40" autocomplete="off" spellcheck="false"></label>'+
 '<p id="nationNameOriginal"></p><p id="nationNameError" role="status"></p>'+btn('nationNameApply','Apply name',true)+btn('nationNameDefault','Restore original name')+btn('nationNameBack','Back to country'));
 $('nationNameValue').value=name(key);
 $('nationNameOriginal').textContent='Original country: '+atlas[key].name;
 function validate(){
  const ok=!!validatedNationName($('nationNameValue').value);$('nationNameApply').disabled=!ok;
  $('nationNameError').textContent=ok?'':'Use 1–40 letters or numbers, spaces, periods, hyphens or parentheses.';
 }
 function commit(v){const reason=setNationName(world,key,v);if(reason){$('nationNameError').textContent=reason;return;}save();invalidate();inspectNation(key);}
 $('nationNameValue').oninput=validate;$('nationNameApply').onclick=()=>commit($('nationNameValue').value);
 $('nationNameDefault').onclick=()=>commit(null);$('nationNameBack').onclick=()=>inspectNation(key);validate();
}
// Native disclosure groups organize the existing observer controls. Only UI
// preferences are retained for this tab; no world/save/simulation state changes.
const nationOpenGroups=new Set();
function nationInspectorGroup(id,label,content,opened=nationOpenGroups){
 return '<details class="nationGroup" data-nation-group="'+id+'"'+(opened.has(id)?' open':'')+'><summary>'+label+'</summary><div class="nationGroupBody">'+content+'</div></details>';
}
function inspectNation(key){
  key=owner(key);if(!key)return;
  focus=0;intervening=false;peaceTool=null;diplomacyTarget=null;picks=[key,null];next=1;
  hud();refreshArea();invalidate();save();
  const bookmarked=observerBookmarks(world).includes(key);
  const civil=civilForOwner(world,key),battle=warAt(world,key),group=allianceOf(world,key),counts=savedCounts(world,key)||[0,0],plan=world.ai.plans.find(p=>p.a===key);
  pop(name(key)+' · Politics','<div class="countrySummary">'+worldFlag(key)+'<div><strong>'+name(key)+'</strong><small>'+(nationNameOverride(world,key)?'Original: '+escapeLabel(atlas[key].name)+' · ':'')+(civil?'Civil war · '+Math.round(civil.support*100)+'% rebel support':battle?'At war':group?escapeLabel(allianceLabel(world,group)):'Independent · at peace')+' · '+territoriesOf(world,key).length+' territories</small></div></div>'+(plan?'<p>AI justification: '+name(plan.b)+' · '+Math.max(0,Math.ceil(plan.ready-world.time))+'s remaining</p>':'')+
    (settings.civicView?'<p id="nationCivicPeek" style="white-space:pre-line;font-variant-numeric:tabular-nums"></p>':'')+
    '<div class="nationQuick">'+btn('nationCenter','Center country',true)+btn('nationBookmark',bookmarked?'★ Remove bookmark':'☆ Bookmark nation')+btn('nationCivic','Civic development · '+civicStats(world,key).completed+'/15')+btn('nationRelations','Diplomatic relations')+'</div>'+
    nationInspectorGroup('economy','Economy',
      '<label>Money (fictional credits)<input id="moneyValue" type="number" min="0" max="1000000000000" step="1" value="'+treasury(world,key)+'"></label>'+btn('setMoney','Set money')+btn('nationTransfer','Transfer credits'))+
    nationInspectorGroup('identity','Name and map color',
      btn('nationName','Rename nation')+btn('nationColor','Map color · '+countryFill(key)))+
    nationInspectorGroup('diplomacy','Diplomatic actions',
      (!battle?btn('nationWar','Declare war',true):btn('nationPeace','Make peace',true)+btn('nationObserve','Observe war'))+
      btn('nationAlliance','Form / join alliance')+(group?btn('nationLeave','Leave alliance'):'')+btn('nationRevolt',civil?'View civil war':'Revolts and flags'))+
    nationInspectorGroup('sandbox','Other sandbox tools',btn('nationForces',battle?'Place spawners':'Standing forces · '+counts[1]+' units'))+
    nationInspectorGroup('records','History and regions',
      btn('nationRegions','Settled regions · '+settledRegionRows(world,key).length)+btn('nationHistory','Diplomatic timeline · '+diplomacyHistory(world,key).length)+btn('nationCities','Explore mapped cities'))+
    btn('nationBack','Close'));
  $('dialog').querySelectorAll('[data-nation-group]').forEach(el=>el.addEventListener('toggle',()=>{
    if(el.open)nationOpenGroups.add(el.dataset.nationGroup);else nationOpenGroups.delete(el.dataset.nationGroup);
  }));
  if(settings.civicView&&$('nationCivicPeek'))$('nationCivicPeek').textContent=civicPeekText(world,key);
  $('nationName').onclick=()=>nationNameMenu(key);
  $('nationColor').onclick=()=>nationColorMenu(key);
  $('nationTransfer').onclick=()=>transferMenu(key);
  $('nationCivic').onclick=()=>civicMenu(key);
  $('setMoney').onclick=()=>{const reason=setTreasury(world,key,$('moneyValue').value);if(reason){notify(reason);return}save();notify('Money updated');inspectNation(key)};
  if($('nationWar'))$('nationWar').onclick=()=>startTarget(key,'war');
  if($('nationPeace'))$('nationPeace').onclick=()=>peaceDialog(battle);
  if($('nationObserve'))$('nationObserve').onclick=()=>{close();enter(battle)};
  $('nationAlliance').onclick=()=>startTarget(key,'alliance');
  $('nationRevolt').onclick=()=>revoltMenu(key);
  if($('nationLeave'))$('nationLeave').onclick=()=>{leaveAlliance(world,key);save();invalidate();inspectNation(key)};
  $('nationForces').onclick=()=>forcesMenu(key);
  $('nationBookmark').onclick=()=>{toggleBookmark(world,key);save();inspectNation(key)};
  $('nationBookmark').setAttribute('aria-pressed',String(bookmarked));
  $('nationRelations').onclick=()=>relationsMenu(key);
  $('nationRegions').onclick=()=>settledRegionsMenu(key);
  $('nationHistory').onclick=()=>timelineMenu(key);
  $('nationCities').onclick=()=>cityMenu(key);
  $('nationCenter').onclick=()=>{close();frameKeys([key]);invalidate();save()};
  $('nationBack').onclick=close;
}
function settledRegionsMenu(key){
 const rows=settledRegionRows(world,key),gained=rows.filter(r=>r.direction==='gained').length,lost=rows.length-gained;
 pop(name(key)+' · Settled regions','<p>'+gained+' gained · '+lost+' transferred away. Browse current map ownership; this does not change the world.</p>'+
  '<input id="regionQuery" type="search" placeholder="Region or country" aria-label="Search settled regions" autocomplete="off">'+
  '<div class="ledgerFilters"><label>Status<select id="regionDirection"><option value="all">All transfers</option><option value="gained">Gained by this nation</option><option value="lost">Transferred away</option></select></label>'+
  '<label>Sort by<select id="regionOrder"><option value="name">Region name</option><option value="country">Original country</option><option value="owner">Current owner</option></select></label></div>'+
  '<small id="regionCount" role="status"></small><div id="regionList" aria-label="Settled regions results" style="max-height:min(45vh,360px);overflow:auto;display:flex;flex-direction:column;gap:5px"></div>'+btn('regionBack','Back to country',true));
 function refresh(){
  const items=settledRegionFilter(world,rows,$('regionQuery').value,$('regionDirection').value,$('regionOrder').value);
  $('regionCount').textContent=items.length+' of '+rows.length+' regions';
  const entries=items.map(r=>{
   const row=document.createElement('button');row.type='button';row.className='ledgerRow';row.dataset.regionId=r.id;
   row.style.gridTemplateColumns='32px minmax(0,1fr)';row.title='Review '+r.label+' settlement treaty';
   const flag=document.createElement('span');flag.innerHTML=worldFlag(r.current);
   const ident=document.createElement('span');ident.className='ledgerIdentity';
   const title=document.createElement('strong'),sub=document.createElement('small');
   title.textContent=r.label;sub.textContent=(r.direction==='gained'?'Gained':'Transferred away')+' · '+(atlas[r.origin]?.name||r.origin)+' → '+name(r.current);
   ident.append(title,sub);row.append(flag,ident);return row;
  });
  if(!entries.length){const p=document.createElement('p');p.textContent=rows.length?'No regions match.':'No region transfers are currently recorded for this nation.';entries.push(p);}
  $('regionList').replaceChildren(...entries);$('regionList').scrollTop=0;
 }
 $('regionQuery').oninput=refresh;$('regionDirection').onchange=refresh;$('regionOrder').onchange=refresh;
 $('regionList').onclick=e=>{
  const item=e.target.closest('[data-region-id]');if(!item)return;
  const row=rows.find(r=>r.id===item.dataset.regionId);if(!row)return;
  const quote=previewRegionReturn(world,row.id);
  pop(row.label+' · Settlement treaty','<p>Source country: '+escapeLabel(name(owner(row.origin)))+'<br>Current owner: '+escapeLabel(name(row.current))+'</p><p>Review the current regional settlement or peacefully restore the region to the source country’s current sovereign. This does not declare war or transfer credits.</p>'+btn('treatyMap','Show region on map',true)+(quote.error?'<p>'+escapeLabel(quote.error)+'</p>':btn('treatyReturn','Negotiate return to '+escapeLabel(name(quote.to))))+btn('treatyBack','Back to regions'));
  $('treatyMap').onclick=()=>{
   const shape=provinceRows()[row.id]?.[2];if(!shape?.length)return;
   const boxes=shape.map(bounds).sort((a,b)=>(b.c-b.a)*(b.d-b.b)-(a.c-a.a)*(a.d-a.b));
   const box=boxes[0];if(!box||![box.a,box.b,box.c,box.d].every(Number.isFinite))return;
   setMapColorMode('political');close();frameBox(box.a,box.b,box.c,box.d);invalidate();save();notify(row.label+' · '+name(row.current));
  };
  if($('treatyReturn'))$('treatyReturn').onclick=()=>{
   pop('Confirm peaceful treaty','<p>'+escapeLabel(name(quote.from))+' will return '+escapeLabel(row.label)+' to '+escapeLabel(name(quote.to))+'. Both remain independent. The map updates immediately.</p><p id="treatyStatus" role="status"></p>'+btn('confirmReturn','Sign treaty',true)+btn('cancelReturn','Cancel'));
   $('cancelReturn').onclick=()=>settledRegionsMenu(key);
   $('confirmReturn').onclick=()=>{const why=returnSettledRegion(world,row.id,quote);if(why){$('treatyStatus').textContent=why;return;}invalidate();save();settledRegionsMenu(key);};
  };
  $('treatyBack').onclick=()=>settledRegionsMenu(key);
 };
 $('regionBack').onclick=()=>inspectNation(key);refresh();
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
  $('cancelTarget').onclick=close;$('confirmTarget').onclick=()=>{close();picks=[a,b];if(target.kind==='war')begin();else allianceAction()};
}
function forcesMenu(key=picks[0]){
  if(!key)return;const battle=warAt(world,key);
  const duty=peaceDutySummary(world.garrisons[key]);
  const side=battle?.codes.indexOf(key);const counts=battle?[battle.bases.filter(b=>b.side===side).length,battle.units.filter(u=>u.side===side).length]:(savedCounts(world,key)||[0,0]);
  pop(name(key)+' · Standing forces','<p>'+counts[0]+' bases and forts · '+counts[1]+' mobile units. Spawners create game pieces while time runs. Choose a type, then tap any country on the map. Ownership follows the location. Forts stay fixed. At peace, units return to home markers or patrol until recalled.</p>'+(!battle?'<p><strong>Peace duties:</strong> '+duty.patrolling+' patrolling · '+duty.returning+' returning · '+duty.home+' at base'+(duty.reserve?' · '+duty.reserve+' in reserve (no home marker)':'')+(duty.waiting?' · '+duty.waiting+' starting':'')+'. '+(!playing?'World paused; Play resumes motion.':'World running.')+' Stranded pieces return directly to a valid home marker or wait safely in reserve.</p>':'')+
    '<div class="forceGrid">'+[0,1,2,3,4,5,6,9].map(i=>'<button data-raise="'+i+'">'+symbol(i)+worldNames[i]+'</button>').join('')+'</div>'+
    (battle?'':btn('movePeace','Move troops')+btn('patrolPeace','Patrol')+btn('stopPeace','Return to base')+btn('autoPeace','Resume automatic duties'))+btn('backForces','Back to map'));
  const choice=(kind,label,type)=>{focus=0;intervening=false;picks=[key,null];diplomacyTarget=null;peaceTool={kind,key,label,type};close();hud();refreshArea();invalidate()};
  document.querySelectorAll('[data-raise]').forEach(b=>b.onclick=()=>startPlacement(+b.dataset.raise));
  if(!battle){$('movePeace').disabled=!counts[1];$('patrolPeace').disabled=!counts[1];$('stopPeace').disabled=!counts[1];$('autoPeace').disabled=!counts[1];
  $('movePeace').onclick=()=>choice('move','Move '+name(key)+' troops');
  $('patrolPeace').onclick=()=>choice('patrol','Patrol '+name(key)+' troops');
  $('stopPeace').onclick=()=>{stopPeaceOrders(world,key);peaceTool=null;playing=true;close();hud();invalidate();save();notify('Returning to home markers · units without a home keep patrolling')};
  $('autoPeace').onclick=()=>{resumePeaceDuties(world,key);playing=true;close();hud();invalidate();save();notify('Automatic peace duties resumed')};}
  $('backForces').onclick=()=>{peaceTool=null;close();invalidate()};
}
function startPlacement(type){
  focus=0;intervening=false;picks=[null,null];diplomacyTarget=null;
  peaceTool={kind:'add',type,label:'Place '+worldNames[type]+(type===4?'':' spawner')+' · country from location'};
  close();hud();refreshArea();invalidate();
}
function spawnMenu(){
  peaceTool=null;diplomacyTarget=null;
  pop('Place spawners','<p>Choose a piece, then tap land anywhere on the map. The country owning that territory receives it automatically. Tap again to place more, or Cancel to stop.</p><div class="forceGrid">'+[0,1,2,3,4,5,6,9].map(i=>'<button data-place="'+i+'">'+symbol(i)+worldNames[i]+'</button>').join('')+'</div>'+btn('cancelSpawn','Back to map'));
  document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>startPlacement(+b.dataset.place));
  $('cancelSpawn').onclick=close;
}
function allianceAction(){
  if(!picks.every(Boolean))return;
  const [a,b]=picks;
  if(allies(world,a,b)){
    pop('Leave alliance?','<p>'+name(a)+' will leave its current alliance. Other members stay allied.</p>'+btn('cancelLeave','Cancel')+btn('confirmLeave','Leave alliance',true));
    $('cancelLeave').onclick=close;$('confirmLeave').onclick=()=>{leaveAlliance(world,a);close();invalidate();save();notify(name(a)+' left its alliance')};
  }else{
    const why=formAlliance(world,a,b);if(why){notify(why);return}
    picks=[a,null];next=1;hud();invalidate();save();notify(name(a)+' and '+name(b)+' are allied');
  }
}
function modes(){
  pop('Game modes',btn('goWorld','World map',true)+btn('goQuick','Skirmish')+btn('goCampaign','World conquest')+btn('goRoyale','Battle royale')+'<small>Each mode has its own save on this device.</small>');
  $('goWorld').onclick=()=>{close();overview()};
  for(let [id,url] of [['goQuick','skirmish.html'],['goCampaign','campaign.html'],['goRoyale','campaign.html?royale=1']]){
    $(id).onclick=()=>{save();location.href=url};
  }
}
// Page only the rendered observer notes; keep full search and exports intact.
const JOURNAL_PAGE_SIZE=6;
function journalPage(matches,page=0){
 const pages=Math.max(1,Math.ceil(matches.length/JOURNAL_PAGE_SIZE));
 const current=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0)),start=current*JOURNAL_PAGE_SIZE;
 const rows=matches.slice(start,start+JOURNAL_PAGE_SIZE);
 return {rows,current,pages,first:rows.length?start+1:0,last:start+rows.length,total:matches.length};
}
function journalMenu(message='',query='',order='newest',initialPage=0){
 const notes=observerNotes(world);
 pop('Observer journal','<p>Record what happens in your world. Notes are local to this timeline and included in checkpoints.</p><label for="journalText">New note · '+notes.length+'/'+MAX_OBSERVER_NOTES+'<textarea id="journalText" maxlength="400" rows="3" placeholder="What happened in this world?"></textarea></label><small id="journalLength">0 / 400 characters</small>'+btn('journalAdd','Add note',true)+'<p id="journalStatus" role="status"></p><div class="ledgerFilters"><label>Search notes<input id="journalQuery" type="search" placeholder="Find notes" autocomplete="off"></label><label>Sort notes<select id="journalOrder"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></div><small id="journalCount" role="status"></small><div class="civicPager"><button type="button" id="journalPrev">Previous page</button><button type="button" id="journalNext">Next page</button></div><div id="journalList" aria-label="Matching observer notes"></div>'+btn('journalExportMatching','Export matching notes (.csv)')+btn('journalExport','Export all notes (.txt)')+btn('journalBack','Back to menu'));
 $('journalStatus').textContent=message;
 const input=$('journalText'),add=$('journalAdd');
 function validate(){ $('journalLength').textContent=input.value.length+' / 400 characters'; add.disabled=!input.value.trim()||notes.length>=MAX_OBSERVER_NOTES; }
 input.oninput=validate;validate();
 if(notes.length>=MAX_OBSERVER_NOTES){input.disabled=true;$('journalStatus').textContent='Journal is full. Remove a note before adding another.';}
 add.onclick=()=>{const problem=appendObserverNote(world,input.value);if(problem){$('journalStatus').textContent=problem;return;}save();journalMenu('Note saved.',search.value,sort.value,page);};
 const list=$('journalList'),search=$('journalQuery'),sort=$('journalOrder');
 search.value=query;sort.value=order;
 let page=initialPage;
 function render(){
  const found=journalMatches(notes,search.value,sort.value),p=journalPage(found,page);page=p.current;
  $('journalCount').textContent=p.total?p.first+'–'+p.last+' of '+p.total+' matching notes · page '+(page+1)+' / '+p.pages+' · '+notes.length+' total': '0 of '+notes.length+' notes';
  $('journalPrev').disabled=page===0;$('journalNext').disabled=page+1>=p.pages;
  $('journalExportMatching').disabled=!found.length;
  list.replaceChildren();
  if(!found.length){const p=document.createElement('p');p.textContent=notes.length?'No matching notes.':'No notes yet.';list.append(p);}
  for(const n of p.rows){
   const card=document.createElement('section');card.className='journalCard';
   const stamp=document.createElement('small');stamp.textContent='World time '+fmt(n.time);
   const body=document.createElement('p');body.textContent=n.text;
   const edit=document.createElement('button');edit.textContent='Edit note';edit.style.marginRight='6px';edit.onclick=()=>editJournalNote(n,search.value,sort.value,page);
   const remove=document.createElement('button');remove.textContent='Remove note';remove.onclick=()=>{
    const q=search.value,o=sort.value,previousPage=page;
    pop('Remove this note?','<p>This deletes only the selected journal note.</p>'+btn('journalCancel','Keep note',true)+btn('journalConfirm','Remove note'));
    $('journalCancel').onclick=()=>journalMenu('',q,o,previousPage);$('journalConfirm').onclick=()=>{removeObserverNote(world,n.index);save();journalMenu('Note removed.',q,o,previousPage);};
   };
   card.append(stamp,body,edit,remove);list.append(card);
  }
 }
 search.oninput=()=>{page=0;render();};sort.onchange=()=>{page=0;render();};
 $('journalPrev').onclick=()=>{if(page>0){page--;render();}};
 $('journalNext').onclick=()=>{if(page+1<journalPage(journalMatches(notes,search.value,sort.value),page).pages){page++;render();}};
 render();
 $('journalExportMatching').onclick=()=>{
  const found=journalMatches(notes,search.value,sort.value);
  if(!found.length)return;
  const url=URL.createObjectURL(new Blob([journalExportCsv(found,fmt)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Atlas-Front-Matching-Journal.csv';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);$('journalStatus').textContent=found.length+' matching '+(found.length===1?'note':'notes')+' exported.';
 };
 $('journalExport').disabled=!notes.length;
 $('journalExport').onclick=()=>{
  const url=URL.createObjectURL(new Blob([journalExportText(notes,fmt)],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Atlas-Front-Observer-Journal.txt';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);$('journalStatus').textContent='Journal export created.';
 };
 $('journalBack').onclick=menu;
}
function editJournalNote(note,query,order,page=0){
 pop('Edit observer note','<p>Original world time: <strong id="journalEditTime"></strong>. Editing does not change the world or this timestamp.</p><label for="journalEditText">Note<textarea id="journalEditText" maxlength="400" rows="4"></textarea></label><small id="journalEditLength"></small><p id="journalEditStatus" role="status"></p>'+btn('journalEditSave','Save edit',true)+btn('journalEditCancel','Cancel'));
 const input=$('journalEditText'),apply=$('journalEditSave');
 $('journalEditTime').textContent=fmt(note.time);input.value=note.text;
 function validate(){
  $('journalEditLength').textContent=input.value.length+' / 400 characters';
  apply.disabled=!input.value.trim()||input.value.length>MAX_OBSERVER_NOTE_LENGTH||input.value.trim()===note.text.trim();
 }
 input.oninput=validate;validate();
 $('journalEditCancel').onclick=()=>journalMenu('',query,order,page);
 apply.onclick=()=>{
  const problem=editObserverNote(world,note.index,input.value,note);
  if(problem){$('journalEditStatus').textContent=problem;return;}
  save();journalMenu('Note edited; original world time kept.',query,order,page);
 };
}
function revoltMenu(selected=null){
 const r=world.revolts;
 pop('Revolts, civil wars and coups','<p>Revolts start an internal civil war with a rival flag and separate faction. The incumbent keeps its identity. A coup is an immediate government change.</p>'+
 '<label class="check"><input id="autoRevolts" type="checkbox" '+(r.enabled?'checked':'')+'>Automatic revolts</label><small>Checks occur every 2–3½ simulated minutes. '+(r.enabled?'Next check in '+Math.max(0,Math.ceil(r.nextAt-world.time))+'s.':'Automatic revolts paused.')+'</small>'+
 '<div id="civilList"></div><label>Choose territory<input id="revoltSearch" type="search" placeholder="Search countries and territories" autocomplete="off"></label><div id="revoltOptions" aria-label="Revolt territories"></div>'+
 '<div id="revoltPreview"></div>'+btn('revoltHistory','View revolt history · '+diplomacyHistory(world,null,'revolt').length)+btn('revoltBack',selected?'Back to country':'Back to menu'));
 const query=$('revoltSearch'),options=$('revoltOptions'),preview=$('revoltPreview');
 function showCivil(c){
  preview.replaceChildren();
  const card=document.createElement('section');card.className='journalCard';
  const title=document.createElement('strong');title.textContent='Civil war · '+name(c.owner);
  const sides=document.createElement('div');sides.className='civilSides';
  for(const [flag,label,score] of [[worldFlag(c.owner),name(c.owner),1-c.support],[revoltFlagSVG(c.flag),c.name,c.support]]){
   const row=document.createElement('div');const f=document.createElement('span');f.innerHTML=flag;
   const l=document.createElement('strong');l.textContent=label+' · '+Math.round(score*100)+'%';row.append(f,l);sides.append(row);
  }
  const bar=document.createElement('div');bar.className='civilMeter';bar.style.background='linear-gradient(to right,'+countryFill(c.owner)+' '+(100-c.support*100)+'%,'+revoltMapColor(c.flag)+' 0)';
  const note=document.createElement('small');note.textContent='Abstract faction support, not geographic or military data. Resume world time to let the contest evolve.';
  card.append(title,sides,bar,note);
  for(const [outcome,label] of [['accord','Negotiate peace'],['government','Government prevails'],['faction','Rebel faction prevails']]){
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(settleCivil(world,c.key,outcome)){save();hud();invalidate();notify('Civil war resolved');revoltMenu(selected)}};card.append(b);
  }
  preview.append(card);
 }
 function renderPreview(key){
  preview.replaceChildren();if(!key)return;
  const existing=civilForOwner(world,owner(key));if(existing){showCivil(existing);return;}
  const p=revoltOptions(world,key);
  if(p.error){preview.textContent=p.error;return;}
  const holder=document.createElement('section');holder.className='journalCard';
  const title=document.createElement('strong');title.textContent=p.newName;
  const flag=document.createElement('span');flag.innerHTML=revoltFlagSVG(p.flag);
  const desc=document.createElement('p');desc.textContent=p.independence?'Start an independence revolt against '+p.previous+'.':'Create a rival faction without replacing the government.';
  const apply=document.createElement('button');apply.textContent='Start civil war';apply.className='primary';apply.onclick=()=>{
   const result=startRevolt(world,key);if(result.error){notify(result.error);renderPreview(key);return;}
   save();hud();invalidate();notify(result.newName+' began a civil war');revoltMenu(key);
  };
  holder.append(flag,title,desc,apply);
  if(!p.independence){
   const coup=document.createElement('button');coup.textContent='Stage coup instead';coup.onclick=()=>{
    const result=startRevolt(world,key,'observer','coup');if(result.error){notify(result.error);return;}
    save();hud();invalidate();notify(result.newName+' adopted a new government');inspectNation(key);
   };holder.append(coup);
  }
  preview.append(holder);
 }
 const list=$('civilList');
 for(const c of Object.values(r.civil||{})){
  const b=document.createElement('button');b.className='ledgerRow';const f=document.createElement('span');f.innerHTML=revoltFlagSVG(c.flag);const l=document.createElement('span');l.textContent=c.name+' · Civil war · '+Math.round(c.support*100)+'%';b.append(f,l);b.onclick=()=>showCivil(c);list.append(b);
 }
 function render(){
  const term=query.value.trim().toLowerCase(),keys=powers.filter(k=>[atlas[k].name,k,fullName(k)].some(v=>String(v).toLowerCase().includes(term)));
  const available=keys.sort((a,b)=>atlas[a].name.localeCompare(atlas[b].name));options.replaceChildren();
  for(const k of available){
   const button=document.createElement('button');button.type='button';button.className='ledgerRow';
   const flag=document.createElement('span');flag.innerHTML=worldFlag(owner(k));
   const label=document.createElement('span');label.className='ledgerIdentity';const title=document.createElement('strong');title.textContent=atlas[k].name;
   const detail=document.createElement('small');detail.textContent=civilForOwner(world,owner(k))?'Civil war active':owner(k)===k?'Sovereign government':'Occupied by '+name(owner(k));label.append(title,detail);
   button.append(flag,label);button.onclick=()=>renderPreview(k);options.append(button);
  }
  if(!available.length)options.textContent='No matching territory.';
 }
 $('autoRevolts').onchange=()=>{r.enabled=$('autoRevolts').checked;if(r.enabled)r.nextAt=Math.max(r.nextAt,world.time+15);save();revoltMenu(selected)};
 query.oninput=()=>{render();preview.replaceChildren();};render();if(selected){query.value=atlas[selected].name;render();renderPreview(selected);}
 $('revoltHistory').onclick=()=>{timelineMenu();$('eventCategory').value='revolt';$('eventCategory').onchange();};
 $('revoltBack').onclick=()=>selected?inspectNation(selected):menu();
}
// Named geographic camera bookmarks are independent of the political simulation.
const MAP_VIEWS_KEY=WORLD_SAVE+'.map-views.1';
function cleanMapViews(raw){
 if(!Array.isArray(raw))return [];
 return raw.filter(v=>v&&typeof v.label==='string'&&v.label.trim()&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.k)&&v.k>0)
 .slice(0,12).map(v=>({label:v.label.trim().slice(0,60),x:Math.max(-180,Math.min(180,v.x)),y:Math.max(-117,Math.min(75,v.y)),k:Math.max(.1,Math.min(1500,v.k)),global:v.global===true}));
}
function readMapViews(){try{return cleanMapViews(JSON.parse(localStorage.getItem(MAP_VIEWS_KEY)))}catch{return []}}
function writeMapViews(rows){try{localStorage.setItem(MAP_VIEWS_KEY,JSON.stringify(cleanMapViews(rows)));return true}catch{return false}}
// Edit a named camera bookmark without modifying the world or other views.
function reviseMapView(rows,index,label,camera=null){
 const name=typeof label==='string'?label.trim().slice(0,60):'';
 if(!Number.isInteger(index)||index<0||index>=rows.length||!name)return null;
 if(camera&&(!Number.isFinite(camera.x)||!Number.isFinite(camera.y)||!Number.isFinite(camera.k)||camera.k<=0))return null;
 return cleanMapViews(rows.map((r,i)=>i===index?{...r,...(camera||{}),label:name}:r));
}
function editMapView(rows,index){
 const r=rows[index],current={x:view.x,y:view.y,k:view.k,global:view.k<=fitZoom*1.01};
 pop('Edit saved map view','<p>Rename this bookmark or update it to your current camera. Neither changes the world or other bookmarks.</p><label>View name<input id="editMapViewName" maxlength="60" autocomplete="off"></label><label class="bookmarkFilter"><input id="replaceMapViewCamera" type="checkbox"> Replace saved position and zoom with current view</label><p id="editMapViewStatus" role="status"></p>'+btn('applyMapViewEdit','Save changes',true)+btn('cancelMapViewEdit','Cancel'));
 const input=$('editMapViewName');input.value=r.label;
 const apply=$('applyMapViewEdit');input.oninput=()=>{apply.disabled=!input.value.trim();};
 apply.onclick=()=>{
  const changed=reviseMapView(rows,index,input.value,$('replaceMapViewCamera').checked?current:null);
  if(!changed){$('editMapViewStatus').textContent='Enter a valid name.';return;}
  if(!writeMapViews(changed)){$('editMapViewStatus').textContent='Unable to save in this browser.';return;}
  mapViewsMenu('Updated '+changed[index].label+'.');
 };
 $('cancelMapViewEdit').onclick=()=>mapViewsMenu();
}
function mapViewsMenu(message=''){
 const rows=readMapViews();
 pop('Saved map views','<p>Keep up to 12 named camera positions and zoom levels in this browser, independent of your world, checkpoints and nation bookmarks.</p><label>View name<input type="text" id="mapViewName" maxlength="60" placeholder="e.g. Mediterranean" autocomplete="off"></label>'+btn('saveMapView','Save current view',true)+'<p id="mapViewStatus" role="status"></p><div id="mapViewList"></div>'+btn('mapViewBack','Back to menu'));
 $('mapViewStatus').textContent=message;
 $('saveMapView').disabled=rows.length>=12;
 if(rows.length>=12)$('mapViewStatus').textContent='12 views saved. Remove one to add another.';
 $('saveMapView').onclick=()=>{
  const label=$('mapViewName').value.trim().slice(0,60);
  if(!label){$('mapViewStatus').textContent='Enter a name first.';$('mapViewName').focus();return}
  if(rows.length>=12)return;
  if(!writeMapViews([...rows,{label,x:view.x,y:view.y,k:view.k,global:view.k<=fitZoom*1.01}])){$('mapViewStatus').textContent='Unable to save in this browser.';return}
  mapViewsMenu('Saved '+label+'.');
 };
 const list=$('mapViewList');
 for(const [i,r] of rows.entries()){
  const section=document.createElement('section');section.className='allianceCard';
  const title=document.createElement('h3');title.textContent=r.label;
  const info=document.createElement('p');info.textContent='Zoom '+r.k.toFixed(1)+'× · '+r.x.toFixed(2)+', '+r.y.toFixed(2);
  const actions=document.createElement('div');actions.className='checkpointButtons';
  const open=document.createElement('button');open.className='primary';open.textContent='Open view';open.onclick=()=>{
    focus=0;intervening=false;clearChoice();clearLocatedCity();close();refreshArea();if(r.global)fullView();else{view={x:r.x,y:r.y,k:r.k};boundView();}invalidate();save();notify('Opened '+r.label);
  };
  const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=()=>{
   if(writeMapViews(rows.filter((_,n)=>n!==i)))mapViewsMenu('Removed '+r.label+'.');else $('mapViewStatus').textContent='Unable to remove in this browser.';
  };
  const edit=document.createElement('button');edit.textContent='Edit view';edit.onclick=()=>editMapView(rows,i);
  actions.append(open,edit,remove);section.append(title,info,actions);list.append(section);
 }
 if(!rows.length){const p=document.createElement('p');p.textContent='No map views saved yet.';list.append(p);}
 $('mapViewBack').onclick=menu;
}
function menu(){
  pop('Atlas Front',btn('stay','Back to map',true)+btn('newBattle','Diplomacy')+btn('list','World history')+btn('menuAlliances','Alliances')+btn('nationLedger','Nation ledger')+btn('menuCities','Find a city')+btn('menuViews','Saved map views')+btn('menuCivic','World development')+btn('menuBookmarks','★ Bookmarks · '+observerBookmarks(world).length)+btn('menuJournal','Observer journal · '+observerNotes(world).length)+btn('menuRevolts','Revolts · '+Object.keys(world.revolts.civil||{}).length+' active')+btn('modes','Game modes')+btn('guide','How to play')+btn('options','Settings')+btn('checkpoints','World checkpoints')+btn('fresh','Reset world')+
  '<small>'+(saveOK?'Your world saves automatically in this browser.':'Storage unavailable. Keep this tab open to continue.')+'</small>');
  $('stay').onclick=close;$('newBattle').onclick=()=>{close();overview()};
  $('list').onclick=warsMenu;$('menuAlliances').onclick=allianceMenu;$('nationLedger').onclick=()=>ledgerMenu();$('menuCities').onclick=cityMenu;$('menuViews').onclick=()=>mapViewsMenu();$('menuCivic').onclick=civicDashboardMenu;$('menuBookmarks').onclick=()=>ledgerMenu(true);$('menuJournal').onclick=()=>journalMenu();$('menuRevolts').onclick=()=>revoltMenu();$('modes').onclick=modes;$('guide').onclick=guide;$('options').onclick=()=>options();$('checkpoints').onclick=()=>checkpointsMenu();
  $('fresh').onclick=()=>{pop('Reset world?','<p>This clears alliances, revolts and generated flags, bookmarks, observer notes, civic projects and upgrades, diplomatic history, wars, saved troops and forts, results and territory changes on this world map. Your other modes are unaffected.</p>'+btn('cancel','Keep this world',true)+btn('confirm','Reset world'));
    $('cancel').onclick=close;$('confirm').onclick=()=>{playing=true;world=freshWorld();watchCivicCompletion=false;focus=0;close();overview()}};
}
const checkpointKey=i=>WORLD_SAVE+'.checkpoint.'+i;
function readCheckpoint(i){try{return localStorage.getItem(checkpointKey(i))}catch{return null}}
// The optional name lives in the checkpoint envelope, not in the simulated world.
function cleanCheckpointName(value){return typeof value==='string'?value.trim().slice(0,60):'';}
function checkpointName(raw){
 if(!checkpointInfo(raw))return '';
 return cleanCheckpointName(JSON.parse(raw).label);
}
function renameCheckpointPayload(raw,value){
 if(!checkpointInfo(raw))return null;
 const label=cleanCheckpointName(value),data=JSON.parse(raw);
 if(label)data.label=label;else delete data.label;
 return JSON.stringify(data);
}
// Compare local checkpoint metadata and civilian state without rebuilding or loading a timeline.
function checkpointSnapshotStats(w){
 const rows=civicDashboard(w);
 return {
  time:w.time,nations:rows.length,alliances:(w.alliances||[]).length,
  credits:rows.reduce((n,r)=>n+r.credits,0),
  completed:rows.reduce((n,r)=>n+r.completed,0),building:rows.reduce((n,r)=>n+r.active,0),
  bookmarks:observerBookmarks(w).length,notes:observerNotes(w).length
 };
}
function checkpointComparison(raw,currentWorld){
 if(!checkpointInfo(raw))return null;
 try{
  const saved=checkpointSnapshotStats(JSON.parse(raw).world),current=checkpointSnapshotStats(currentWorld);
  if([...Object.values(saved),...Object.values(current)].some(v=>!Number.isFinite(v)))return null;
  return {saved,current};
 }catch{return null;}
}
function previewCheckpoint(i){
 const raw=readCheckpoint(i),comparison=checkpointComparison(raw,world);
 if(!comparison){checkpointsMenu('Checkpoint preview unavailable. The current world is unchanged.');return;}
 const {saved,current}=comparison;
 const rows=[['World time','time',fmt],['Independent nations','nations'],['Alliances','alliances'],['Fictional treasury credits','credits'],['Completed civilian upgrades','completed'],['Civilian projects building','building'],['Bookmarks','bookmarks'],['Observer notes','notes']];
 const display=v=>v.toLocaleString();
 const cards=rows.map(([label,key,format=display])=>'<section class="civicCard"><strong>'+label+'</strong><small>Saved: '+format(saved[key])+' · Current: '+format(current[key])+'</small></section>').join('');
 pop('Preview checkpoint '+i,'<p>'+escapeLabel(checkpointName(raw)||'Unnamed checkpoint')+' · Read-only comparison with your current world. Nothing is restored or replaced.</p><div class="civicCards">'+cards+'</div>'+btn('checkpointPreviewBack','Back to checkpoints',true));
 $('checkpointPreviewBack').onclick=()=>checkpointsMenu();
}
function editCheckpointName(i){
 const raw=readCheckpoint(i);if(!checkpointInfo(raw)){checkpointsMenu('Checkpoint unavailable.');return;}
 pop('Name checkpoint '+i,'<p>Give this timeline a short label. This does not modify the saved world. Leave it blank to use the default slot name.</p><label>Checkpoint name<input id="checkpointNameInput" maxlength="60" autocomplete="off"></label><p id="checkpointNameStatus" role="status"></p>'+btn('checkpointNameSave','Save name',true)+btn('checkpointNameCancel','Cancel'));
 $('checkpointNameInput').value=checkpointName(raw);
 $('checkpointNameSave').onclick=()=>{
  if(readCheckpoint(i)!==raw){checkpointsMenu('Checkpoint changed; name not saved.');return;}
  try{const next=renameCheckpointPayload(raw,$('checkpointNameInput').value);if(!next)throw Error('Invalid checkpoint');localStorage.setItem(checkpointKey(i),next);}
  catch{$('checkpointNameStatus').textContent='Could not save name. The checkpoint was not replaced.';return;}
  checkpointsMenu('Checkpoint '+i+' name updated.');
 };
 $('checkpointNameCancel').onclick=()=>checkpointsMenu();
}
function checkpointsMenu(message=''){
  const cards=[1,2,3].map(i=>{
    const raw=readCheckpoint(i),info=checkpointInfo(raw);
    const label=checkpointName(raw);
    return '<section class="allianceCard checkpointCard"><h3>Checkpoint '+i+(label?' · '+escapeLabel(label):'')+'</h3><p>'+
      (info?'World time '+fmt(info.time)+' · '+info.alliances+' alliances · '+info.wars+' active wars':raw?'Unavailable checkpoint':'Empty slot')+
      '</p><div class="checkpointButtons">'+btn('saveCheckpoint'+i,raw?'Replace checkpoint':'Save current world')+
      (info?btn('previewCheckpoint'+i,'Preview')+btn('restoreCheckpoint'+i,'Restore',true)+btn('nameCheckpoint'+i,'Rename'):'')+'</div></section>';
  }).join('');
  pop('World checkpoints','<p>Save up to three separate local copies before experimenting with politics. Your automatic save continues independently. Restoring pauses the world and replaces the current timeline, but leaves all checkpoints intact.</p>'+
    '<p id="checkpointStatus" role="status"></p>'+cards+btn('checkpointBack','Back to menu'));
  $('checkpointStatus').textContent=message;
  for(const i of [1,2,3]){
    $('saveCheckpoint'+i).onclick=()=>{
      if(!readCheckpoint(i)){writeCheckpoint(i);return}
      pop('Replace checkpoint '+i+'?','<p>This overwrites only this checkpoint with the current world.'+(checkpointName(readCheckpoint(i))?' The name '+escapeLabel(checkpointName(readCheckpoint(i)))+' will be kept.':'')+'</p>'+btn('checkpointCancel','Cancel')+btn('checkpointConfirm','Replace checkpoint',true));
      $('checkpointCancel').onclick=()=>checkpointsMenu();$('checkpointConfirm').onclick=()=>writeCheckpoint(i);
    };
    if($('nameCheckpoint'+i))$('nameCheckpoint'+i).onclick=()=>editCheckpointName(i);
    if($('previewCheckpoint'+i))$('previewCheckpoint'+i).onclick=()=>previewCheckpoint(i);
    if($('restoreCheckpoint'+i))$('restoreCheckpoint'+i).onclick=()=>{
      pop('Restore checkpoint '+i+'?','<p>Your current timeline will be replaced by this saved world'+(checkpointName(readCheckpoint(i))?' ('+escapeLabel(checkpointName(readCheckpoint(i)))+')':'')+'. Save it in a different checkpoint first if you want to keep it.</p>'+btn('checkpointCancel','Cancel')+btn('checkpointConfirm','Restore world',true));
      $('checkpointCancel').onclick=()=>checkpointsMenu();$('checkpointConfirm').onclick=()=>applyCheckpoint(i);
    };
  }
  $('checkpointBack').onclick=menu;
}
function writeCheckpoint(i){
  try{
    const raw=renameCheckpointPayload(checkpointPayload(world),checkpointName(readCheckpoint(i)));
    localStorage.setItem(checkpointKey(i),raw);
    checkpointsMenu('Checkpoint '+i+' saved.');
  }catch{checkpointsMenu('Could not save checkpoint. Browser storage may be full.')}
}
function applyCheckpoint(i){
  let candidate;
  try{candidate=restoreCheckpoint(readCheckpoint(i))}catch{checkpointsMenu('Checkpoint could not be loaded. The current world is unchanged.');return}
  // Commit only after reconstruction succeeded; normal auto-save remains intact
  // until the explicit restore action.
  world=candidate;watchCivicCompletion=false;playing=false;lag=0;focus=0;intervening=false;peaceTool=null;diplomacyTarget=null;picks=[null,null];next=0;team=0;tool=7;
  close();overview();notify('Checkpoint '+i+' restored · world paused');
}
function guide(){
  pop('How to play','<p><strong>You are the observer.</strong> No nation belongs to you. Tap a country to inspect politics, edit its fictional treasury or choose a diplomatic action. Declare war selects that country as the attacker; choose a target and confirm. Winning a local match only changes whole-country ownership if enough of the opposing original map color is controlled. Larger map-size disparities use a higher threshold. AI nations develop and justify fictional conflicts against neighbors before declaring; you can disable AI politics in World history. Your declarations are instant after choosing a target. Selection alone never starts a war. Money is editable sandbox currency; placement remains free. Use Spawn at any time to select a piece type and tap a country on the map; ownership is automatic. In peace, you can also move or patrol its standing game pieces.</p><p><strong>Alliances.</strong> Allied nations remain separate; you can view alliance blocs on the map and see all members, combined fictional credits and territories in the alliance dashboard. Search by alliance or member, sort by size or balance, and tap any member to inspect its politics. Rename any bloc using its Rename alliance button; its name follows the bloc as members join or leave. Countries can leave at any time. An ally does not automatically join a conflict.</p><p><strong>Observe or intervene.</strong> Wars run independently. Use Wars and history to watch any active war, or make peace. Tool buttons let you optionally intervene on either side. Set Stop intervening to return to observation. Each country currently fights on one front at a time. Water crossings use abstract transfer slots: ships and aircraft allow more simultaneous transfers, while other game pieces must wait for smaller groups to finish.</p><p>Conquered land joins one sovereign. Surviving troops and forts retain their locations between wars. Peace ends a war without annexing land. Menu → Revolts and flags allows fictional government changes or independence of occupied territories with generated flags; automatic events can be switched off. All diplomatic changes are saved locally. Menu → World checkpoints stores three optional independent copies before experiments. Rename saved checkpoints to identify timelines; replacing a checkpoint keeps its name. Preview compares saved and current civilian progress, fictional treasury, notes and bookmarks without restoring. Open the Nation ledger from the game menu to browse fictional balances and alliances. Bookmark nations in their Politics panels, then find them quickly in Menu → Bookmarks. Bookmarks save with the world and checkpoints; annexed nations are removed. Menu → Observer journal records up to 30 personal notes with world timestamps, also saved in checkpoints. Search notes, sort oldest or newest first, export matching notes as CSV in the displayed order, or export all notes as plain text. The ledger’s Show treasury map button colors nations by fixed fictional credit ranges. Return to political colors or change the color map in Map layers. Open the diplomacy timeline from World history, or select a country to see its own events. Filter alliances, treasury changes or conflict and peace.</p><p><strong>Civic development.</strong> Fund libraries, public parks and community clinics from a nation’s fictional treasury. Each track has five levels. Build time follows the simulation clock. Cancel returns only the unspent portion. View all nations in Menu → World development, then use Show development map to color sovereigns by completed public-service levels. The same view is available in Map layers. Civic investment is tied to the sovereign identity and disappears if it ceases to exist. It never changes combat or unit behavior.</p><p><strong>Settlement treaties.</strong> In Politics → Settled regions, select a region to review its ownership, center it on the map, or sign a peaceful return treaty while both sides are at peace. Current borders follow rendered sovereign ownership; former borders are just map detail.</p><p>Pinch or scroll to zoom. Drag to pan. Space pauses the world.</p><small>Forty Studios · fictional political sandbox. Illustrative borders from Natural Earth via QGIS.</small>'+btn('gotIt','Back to map',true));
  $('gotIt').onclick=close;
}
function options(layers=false){
  const list=[['labels','Country and ocean names'],['cities','City markers and names'],['capitalCitiesOnly','Capital / primary cities only'],['cityMarkersOnly','City markers without names'],['provinces','Province borders'],['grid','Ocean grid']];
  if(layers)list.push(['allianceLabels','Alliance name badges (alliance map)']);
  if(!layers)list.push(['follow','Zoom to new wars'],['sound','Sound effects']);
  // Use unique settings IDs: the persistent time-speed button already owns "rate".
  // Preserve the current setting, including a legacy value outside the presets.
  const select=(key,title,opts)=>{
    const current=Number(settings[key]),choices=opts.slice();
    if(Number.isFinite(current)&&!choices.some(([v])=>v===current))choices.unshift([current,'Current ('+current+'×)']);
    return '<label>'+title+'<select id="setting-'+key+'">'+choices.map(([v,t])=>'<option value="'+v+'" '+(current===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  };
  pop(layers?'Map layers':'Settings',list.map(([id,t])=>'<label class="check"><input id="'+id+'" type="checkbox" '+(settings[id]?'checked':'')+'>'+t+'</label>').join('')+
    (layers?'<label>Map colors<select id="mapColors">'+[['political','Political colors'],['alliance','Alliance blocs'],['treasury','Fictional treasury'],['civic','Civic development']].map(([v,t])=>'<option value="'+v+'" '+(mapColorMode()===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>':'<label class="check"><input id="autoPolitics" type="checkbox" '+(world.ai.enabled?'checked':'')+'>Independent AI nations</label>'+select('density','Starting bases for new countries',[[.35,'Sparse'],[.64,'Standard'],[1,'Dense']])+select('rate','Troop production',[[.5,'0.5×'],[1,'1×'],[1.5,'1.5×'],[2,'2×']]))+(!layers?FortyAtlasGraphics.controls():'')+btn('apply','Apply',true));
  $('apply').onclick=()=>{
    list.forEach(([id])=>settings[id]=$(id).checked);
    if(layers)setMapColorMode($('mapColors').value);
    if(!layers){
      world.ai.enabled=$('autoPolitics').checked;
      const density=Number($('setting-density').value),rate=Number($('setting-rate').value);
      if([.35,.64,1].includes(density)&&density!==Number(settings.density))settings.density=density;
      if([.5,1,1.5,2].includes(rate)&&rate!==Number(settings.rate)){settings.rate=rate;world.wars.forEach(s=>s.rate=rate)}
    }
    close();save();invalidate();
  };
}
worldNames.forEach((name,i)=>{
  let b=document.createElement('button');b.innerHTML=symbol(i)+name;
  b.title=(i<7||i===9)?'Spawn '+name+' · tap the map to place more':name;b.setAttribute('aria-label',(i<7||i===9)?'Spawn '+name:name);
  b.onclick=()=>{
    tool=i;hud();needSave=true;const s=current();
    if(!s)return;
    if(i===7||i===8){intervening=true;hud();return}
    startPlacement(i);
  };
  $('types').append(b);
});
$('spawnMenu').onclick=spawnMenu;
$('cityPinClose').onclick=clearLocatedCity;
$('cityPinName').onclick=cityMenu;
$('home').onclick=overview;
$('focus').onclick=()=>{const s=current();if(s)frameFront(s);else if(picks.some(Boolean))frameKeys(picks.filter(Boolean));else if(world.wars.length)enter(world.wars[0]);else fullView()};
$('worldMode').onclick=modes;$('back').onclick=menu;$('help').onclick=guide;
$('settings').onclick=()=>options();$('layers').onclick=()=>options(true);
$('wars').onclick=warsMenu;$('newWar').onclick=overview;
$('find').onclick=()=>{if(current())overview();picker()};
$('promptSearch').onclick=()=>picker();
$('promptCancel').onclick=()=>{peaceTool=null;diplomacyTarget=null;hud();invalidate();save()};
$('army0').onclick=()=>{team=0;hud()};$('army1').onclick=()=>{team=1;hud()};
$('plus').onclick=()=>zoom(1.6);$('minus').onclick=()=>zoom(1/1.6);
$('play').onclick=toggle;
$('alliances').onclick=allianceMenu;
refreshMapLegend();
$('treasuryLegendClose').onclick=()=>{setMapColorMode('political');hud();save();};
$('peaceNow').onclick=()=>peaceDialog(current());$('intervene').onclick=()=>{intervening=!intervening;hud();refreshArea();invalidate()};
$('faster').onclick=$('rate').onclick=()=>changeSpeed(1);$('slower').onclick=()=>changeSpeed(-1);
$('close').onclick=close;$('shade').onclick=e=>{if(e.target===$('shade'))close()};
const touches=new Map();let drag=false,origin,hoverTime=0;
function leave(){cursorKey='';hoverPoint=null;$('hoverName').hidden=true;drawNext=true}
function refreshHoveredNation(){
 const tag=$('hoverName');
 if(tag.hidden||!hoverPoint||!cursorKey||modal||current())return;
 const k=cursorKey,[x,y]=hoverPoint;
 const text=peaceTool?.kind==='add'?'Place in '+fullName(k):settings.civicView&&!diplomacyTarget?(civicPeekText(world,k)||fullName(k)):fullName(k);
 if(tag.textContent!==text)tag.textContent=text;
 tag.style.whiteSpace='pre-line';tag.style.maxWidth='calc(100vw - 12px)';tag.style.overflowWrap='anywhere';
 const left=Math.max(6,Math.min(x+12,W-tag.offsetWidth-6));
 const top=Math.max(6,Math.min(y+15,innerHeight-tag.offsetHeight-6));
 tag.style.left=left+'px';tag.style.top=top+'px';
}
cv.onpointerleave=leave;
cv.onpointerdown=e=>{
  leave();cv.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY];
  touches.set(e.pointerId,origin);drag=touches.size>1;
};
cv.onpointermove=e=>{
  const x=e.clientX,y=e.clientY,p=touches.get(e.pointerId);
  if(!p){
    if(e.pointerType!=='mouse'||performance.now()-hoverTime<25)return;
    hoverTime=performance.now();const k=regionAt(x,y,peaceTool?.kind==='add');cursorKey=k;
    const tag=$('hoverName');tag.hidden=!k||!!current();cv.style.cursor=peaceTool?.kind==='add'?(k?'crosshair':'not-allowed'):current()&&intervening?'crosshair':k?'pointer':'grab';
    if(!tag.hidden){
      hoverPoint=[x,y];refreshHoveredNation();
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
  if(e.key==='Escape'){if(modal){close();return}if(peaceTool||diplomacyTarget){peaceTool=null;diplomacyTarget=null;hud();invalidate();return}menu();return}
  if(modal)return;
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='+'||e.key==='=')zoom(1.5);if(e.key==='-')zoom(1/1.5);
  if(e.key==='Home')overview();
  if(current()&&/^[1-9]$/.test(e.key))$('types').children[+e.key-1].click();
};
window.onresize=()=>{
  const wasFull=view.k<=fitZoom*1.01,rotated=(W>H)!==(innerWidth>innerHeight);
  resize();hud();if(wasFull)fullView();else if(rotated&&current())frameFront(current());positionToast();positionCityPin();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;save();hud()}});
window.addEventListener('pagehide',save);
function loop(now){
  FortyScale.sample(now,playing&&!modal&&document.getElementById("fortyOpening")==null);
  const dt=Math.max(0,Math.min(.18,(now-lastTick)*.001));lastTick=now;
  if(playing&&!modal){
    lag+=dt*speed;
    const budget=performance.now()+20;
    while(lag>=.05&&playing){
      const previousHead=watchCivicCompletion?world.diplomaticEvents?.[0]:null;
      const revoltSerial=world.revolts.serial;const diplomaticChange=runWorld(world,endWar,true);if(diplomaticChange){hud();invalidate()}if(world.revolts.serial!==revoltSerial){const latest=diplomacyHistory(world,null,'revolt')[0];if(latest)notify(eventText(latest));}lag-=.05;drawNext=true;needSave=true;
      if(watchCivicCompletion&&world.diplomaticEvents?.[0]!==previousHead){const done=newCivicCompletions(world,previousHead);if(done.length){civicCompletionDialog(done);break}}
      if(performance.now()>budget){lag=Math.min(.2,lag);break}
    }
  }
  if(dirty||drawNext){drawNext=false;draw();positionCityPin()}
  if(playing&&!modal&&now-lastUI>180){stats();lastUI=now}
  if(needSave&&now-lastSave>5000){save();lastSave=now}
  requestAnimationFrame(loop);
}

// Forty Studios • Director. The timeline only writes the camera, never a physics tick.
function mountDirector(a) {
  const root = document.documentElement;
  const icon = (path) => '<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const movie = icon('M3 7h12v11H3z M15 11l6-4v11l-6-4');
  const button = document.createElement('button');
  button.id = 'openDirector';
  button.type = 'button';
  button.title = 'Director • camera moves (C)';
  button.setAttribute('aria-label','Open Director camera');
  button.setAttribute('aria-keyshortcuts','C');
  button.innerHTML = movie+'<span>Director</span>';
  if(a.append)document.querySelector(a.at).append(button);
  else document.querySelector(a.at).before(button);
  const style = document.createElement('style');
  style.textContent = `
    #openDirector{display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;color:${a.color};padding:0 10px;min-height:34px;width:auto;pointer-events:auto;font:600 12px system-ui,sans-serif}
    #openDirector svg{display:block;flex:none;width:18px;height:18px;fill:none;stroke:currentColor}
    #openDirector:hover{filter:brightness(1.25);background:#203448}
    @media(max-width:1130px){#openDirector span{display:none}#openDirector{padding:0 6px;min-width:30px}}
    ${a.css}
    html[data-director] #openDirector{visibility:hidden!important}
    #shotDeck[open]{display:block!important;position:fixed!important;inset:0!important;margin:0!important;box-sizing:border-box;width:100%!important;height:100%!important;max-height:none!important;max-width:none!important;background:transparent!important;border:0!important;outline:none!important;box-shadow:none!important;padding:0!important;overflow:hidden!important;transform:none!important;backdrop-filter:none!important}
    #shotDeck::backdrop{background:transparent!important;backdrop-filter:none!important}
  `;
  document.head.append(style);
  const dialog = document.createElement('dialog');
  dialog.id='shotDeck';
  dialog.setAttribute('aria-label','Camera director');
  const host=document.createElement('div');
  dialog.append(host);
  document.body.append(dialog);
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML=`
  <style>
  *{box-sizing:border-box}
  :host{--hot:${a.color};--edge:#ffffff24;color:#ecf3fa;font:500 13px/1.3 system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:left;color-scheme:dark}
  #mat{position:absolute;inset:0;touch-action:none;cursor:grab;user-select:none}
  #mat:active{cursor:grabbing}
  .bar,footer{position:absolute;left:50%;transform:translateX(-50%);width:min(640px,calc(100% - 24px));background:linear-gradient(140deg,#132334f7,#09111ef7);border:1px solid #a9d6ff38;border-radius:16px;box-shadow:0 8px 28px #0006;backdrop-filter:blur(12px)}
  .bar{top:max(14px,env(safe-area-inset-top));padding:7px 8px 7px 16px;display:flex;gap:8px;align-items:center}
  footer{bottom:max(16px,env(safe-area-inset-bottom));padding:13px 15px}
  b{font-weight:700;font-size:11px;color:var(--hot);letter-spacing:1.7px;display:flex;align-items:center;gap:8px}
  #state{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#becddd;font-size:12px;margin-left:5px}
  button,select{border-radius:8px;background:#ffffff09;border:1px solid var(--edge);font:inherit;color:inherit;min-height:36px;padding:0 11px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;justify-content:center;white-space:nowrap}
  button:hover,select:hover{background:#ffffff18}
  select option{background:#142336}
  button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--hot);outline-offset:2px}
  button:disabled{opacity:.45;cursor:default}
  button.active,button[aria-pressed=true]{color:var(--hot);border-color:var(--hot);background:color-mix(in srgb,var(--hot) 10%,transparent)}
  #go{color:#081725;background:var(--hot);font-weight:750;min-width:104px}
  #go:hover{filter:brightness(1.08)}
  #close,#hide{padding:0 9px}
  .keys{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .cue{display:flex;gap:3px}
  .cue button:first-child{flex:1;min-width:0;justify-content:flex-start;gap:9px}
  .cue strong{font:700 12px ui-monospace,monospace;color:var(--hot)}
  .cue span{overflow:hidden;text-overflow:ellipsis;font-size:12px}
  .cue button:last-child{font-size:11px;padding:0 9px;color:#c4d6e9}
  #rail{width:100%;margin:9px 0;display:block;height:18px;accent-color:var(--hot);cursor:ew-resize}
  .row{display:flex;align-items:center;gap:7px}
   #resetShots{font-size:18px;padding:0 8px}output{font:12px ui-monospace,monospace;color:var(--hot);margin-left:auto;font-variant-numeric:tabular-nums}
  #tip{font-size:12px;color:#b4c6d9;display:block;text-align:center;margin:10px 0 0}
  .bare .bar,.bare footer{display:none}
  .bare #mat{cursor:none}
  @media(max-width:630px){.keys{gap:5px}.cue{gap:2px}.cue button:first-child{padding:0 4px;gap:5px;justify-content:center}.cue button:last-child{padding:0 6px}.row{gap:5px}#go{min-width:68px}button,select{padding:0 7px;font-size:12px}footer{padding:10px}.bar{padding-left:10px;gap:6px}output{display:none}#take{margin-left:auto}#tip{font-size:11px}.cue span{display:none}#state{font-size:11px}b{letter-spacing:1px}b svg{display:none}}
  @media(max-width:460px){.row{display:grid;grid-template-columns:1fr 1fr 1fr 36px}#take{grid-column:1/5;width:100%}#state{display:none}b{margin-right:auto}}
  @media(max-height:500px){.bar{top:6px;padding:4px 8px}footer{bottom:6px;padding:7px 10px}#tip{display:none}#rail{margin:3px 0}button,select{min-height:30px}}
  </style>
  <div id="deck">
    <div id="mat"></div>
    <div class="bar">
      <b>${movie} DIRECTOR</b><span id="state"></span>
      <button id="sim" title="Play or pause the simulation (Space)"></button>
      <button id="hide" aria-label="Hide controls" title="Hide controls (H). Tap to return.">${icon('M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5')}</button>
      <button id="close" aria-label="Exit Director" title="Restore original camera (Esc)">${icon('M6 6l12 12M6 18L18 6')}</button>
    </div>
    <footer>
      <div class="keys">${['A','B','C'].map((id,i)=>`<div class="cue"><button id="cue${i}" title="Go to shot ${id} (${i+1})"><strong>${id}</strong><span></span></button><button id="set${i}" aria-label="Set shot ${id}" title="Replace shot ${id} with this angle">Set</button></div>`).join('')}</div>
      <input id="rail" type="range" min="0" max="1000" value="0" aria-label="Camera path position">
      <div class="row">
        <button id="go">Glide</button>
        <select id="duration" aria-label="Full glide duration"><option value="4">4 sec</option><option value="8" selected>8 sec</option><option value="16">16 sec</option><option value="30">30 sec</option></select>
        <button id="loop" aria-pressed="false" title="Glide back and forth">Loop</button>
        <button id="resetShots" aria-label="Restore preset shots" title="Restore preset shots">↺</button>
        <output id="elapsed"></output>
        <button id="take" title="Start from A with controls hidden. Tap or press H to return.">${movie} Clean take</button>
      </div>
      <span id="tip" role="status"></span>
    </footer>
  </div>`;
  const get=id=>ui.getElementById(id);
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const mat=get('mat'),rail=get('rail');
  const tip=(a.orbit?'Drag to orbit':'Drag to pan')+' · Scroll or pinch to zoom · Set saves the view · Tap or H restores controls';
  let shots,original,key,t=0,moving=false,sign=1,previous=0,loop=false,free=false,raf;
  const fingers=new Map();
  const label=i=>get('cue'+i).querySelector('span');
  const bare=on=>{get('deck').classList.toggle('bare',on);if(on)dialog.focus()};
  function refresh(){
    for(let i=0;i<3;i++)get('cue'+i).classList.toggle('active',!free&&t===i/2);
    get('go').textContent=moving?'Stop':(t===1||free?'Replay':'Glide');
    get('tip').textContent=tip;
    sync();
  }
  function sync(){
    const len=+get('duration').value;
    const str=(t*len).toFixed(1)+' / '+len+' s';
    if(get('elapsed').textContent!==str)get('elapsed').textContent=str;
    if(+rail.value!==Math.round(1000*t))rail.value=Math.round(1000*t);
    const sim=a.playing()?'Pause sim':'Run sim';
    if(get('sim').textContent!==sim)get('sim').textContent=sim;
    const disabled=document.getElementById('play').disabled;
    if(get('sim').disabled!==disabled)get('sim').disabled=disabled;
  }
  function drawPath(){
    const i=t<.5?0:1, f=t*2-i, q=f*f*(3-2*f);
    const p=a.resolve(shots[i]),end=a.resolve(shots[i+1]);
    const delta=end[0]-p[0];
    const dx=a.orbit?Math.atan2(Math.sin(delta),Math.cos(delta)):delta;
    a.write([p[0]+dx*q,p[1]+(end[1]-p[1])*q,p[2]*Math.pow(end[2]/p[2],q)]);
  }
  function seek(value){
    moving=false;sign=1;free=false;t=clamp(value,0,1);drawPath();refresh();
  }
  function run(restart){
    if(!restart&&moving){moving=false;refresh();return}
    if(restart||free||t===1)seek(0);
    previous=performance.now();moving=true;refresh();
    for(let i=0;i<3;i++)get('cue'+i).classList.remove('active');
  }
  function tick(now){
    if(!dialog.open)return;
    if(a.interrupted?.()||key!==a.key()){exit();return}
    const travelling=moving;
    if(moving){
      t+=sign*Math.max(0,now-previous)/(1000*+get('duration').value);
      if(t>=1||t<=0&&sign<0){
        t=clamp(t,0,1);
        if(loop)sign=-sign;else{moving=false;sign=1;refresh()}
      }
    }
    if(travelling||!free&&a.track)drawPath();
    sync();previous=now;
    raf=requestAnimationFrame(tick);
  }
  function open(){
    if(dialog.open||document.querySelector('dialog[open]')||!a.ready())return;
    original=a.read();
    const same=key===a.key()&&shots;
    key=a.key();
    shots=a.presets(original).map((shot,i)=>same&&shots[i].custom?shots[i]:shot);
    root.setAttribute('data-director','');
    dialog.showModal();
    a.enter();
    for(let i=0;i<3;i++)label(i).textContent=shots[i].name;
    get('state').textContent=a.name;
    seek(0);bare(false);get('go').focus({preventScroll:true});
    raf=requestAnimationFrame(tick);
  }
  function exit(){
    if(!dialog.open)return;
    moving=false;fingers.clear();cancelAnimationFrame(raf);
    root.removeAttribute('data-director');
    dialog.close();
    if(key===a.key())a.write(original);
    a.leave();
  }
  button.onclick=open;
  dialog.oncancel=e=>{e.preventDefault();exit()};
  get('close').onclick=exit;
  get('sim').onclick=()=>{document.getElementById('play').click();sync()};
  get('loop').onclick=()=>{loop=!loop;get('loop').setAttribute('aria-pressed',String(loop));if(!loop)sign=1};
  get('resetShots').onclick=()=>{
    shots=a.presets(original);
    for(let i=0;i<3;i++)label(i).textContent=shots[i].name;
    seek(0);
    get('tip').textContent='Preset shots restored.';
  };
  get('go').onclick=()=>run(false);
  get('hide').onclick=()=>bare(true);
  get('take').onclick=()=>{run(true);bare(true)};
  rail.oninput=()=>seek(+rail.value/1000);
  for(let i=0;i<3;i++){
    get('cue'+i).onclick=()=>seek(i/2);
    get('set'+i).onclick=()=>{
      shots[i]={name:'Custom',pose:a.read(),custom:true};
      label(i).textContent=shots[i].name;
      seek(i/2);get('tip').textContent='Shot '+('ABC'[i])+' saved for this scene. Choose Clean take to play from A.';
    };
  }
  function adjust(dx,dy,zoom){
    free=true;moving=false;
    a.adjust(dx,dy,zoom);refresh();
  }
  const span=()=>{const [p,q]=fingers.values();return q?Math.hypot(p.x-q.x,p.y-q.y):0};
  mat.onpointerdown=e=>{
    if(get('deck').classList.contains('bare')){bare(false);return}
    mat.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  mat.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;
    const old=span(),dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(fingers.size===1)adjust(dx,dy,1);
    else if(old>2&&span()>2)adjust(0,0,span()/old);
  };
  mat.onlostpointercapture=mat.onpointercancel=mat.onpointerup=e=>fingers.delete(e.pointerId);
  mat.addEventListener('wheel',e=>{e.preventDefault();adjust(0,0,Math.exp(-clamp(e.deltaY,-200,200)*.0018))},{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    const k=e.key.toLowerCase();
    if(!dialog.open){
      if(k!=='c'||e.repeat||e.target.closest?.('input,select,textarea,[contenteditable]')||!a.ready()||document.querySelector('dialog[open]'))return;
      e.preventDefault();e.stopImmediatePropagation();open();return;
    }
    if(!['escape','c','h',' ','1','2','3','g','+','-','=','home','r'].includes(k))return;
    e.stopImmediatePropagation();
    if(!['escape','c','h',' ','1','2','3','g'].includes(k))return;
    e.preventDefault();if(e.repeat)return;
    if(k==='escape'||k==='c')exit();
    else if(k==='h')bare(!get('deck').classList.contains('bare'));
    else if(k===' ')get('sim').click();
    else if(k==='g')run(false);
    else seek((Number(k)-1)/2);
  },true);
  document.addEventListener('visibilitychange',()=>{if(dialog.open&&document.hidden){moving=false;bare(false);refresh()}});
}


let directorHome=null;
mountDirector({
  at:'#wars',name:'Atlas Front',color:'#ffcf7a',
  css:`
    html[data-director] body>:not(#shotDeck,#map,#countryLabels,#signature,.vignette){visibility:hidden!important}
    #head #openDirector{background:#ffffff08;border:1px solid #ffffff22;border-radius:8px}
    @media(max-width:680px){#head #openDirector{padding:0 4px;min-width:28px}}
  `,
  key:()=>world,playing:()=>playing,ready:()=>!modal,interrupted:()=>modal,
  enter:()=>{directorHome={...view};invalidate()},leave:()=>{directorHome=null;invalidate()},
  read:()=>[view.x,view.y,view.k/fitZoom],
  write:([x,y,k])=>{view={x,y,k:k*fitZoom};boundView();invalidate()},
  adjust(dx,dy,factor){
    view.x-=dx/view.k;view.y-=dy/view.k;view.k*=factor;boundView();invalidate();
  },
  presets(pose){
    const saved=readMapViews();
    const use=(i,fallback)=>saved[i]?{name:saved[i].label,pose:saved[i].global?[1,-25,1]:[saved[i].x,saved[i].y,saved[i].k/fitZoom]}:fallback;
    return [{name:'Start',pose},use(0,{name:'Europe',pose:[13,-48,4.3]}),use(1,{name:'East Asia',pose:[113,-34,3.2]})];
  },
  resolve:shot=>shot.pose
});

initGeometry();const customView=load();hud();resize();if(!customView)fullView();draw();
document.fonts.ready.then(invalidate);requestAnimationFrame(loop);
