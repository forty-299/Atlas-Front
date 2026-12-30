'use strict';
// A world contains independent battlefields, each attached to its geographic coordinates.
function freshWorld(){
  return {time:0,owners:Object.fromEntries(powers.map(k=>[k,k])),wars:[],reports:[],serial:0,garrisons:{},provinceClaims:{},alliances:[],allianceNames:{},diplomaticEvents:[],bookmarks:[],observerNotes:[],nationColors:{},nationNames:{},treasuries:{},civic:{},revolts:freshRevolts(),ai:freshAI()};
}
// The source country polygons remain immutable. Political identities are
// sovereign owners, and all their territories form one contiguous or
// multipart country. Flatten old saved ownership chains without deleting land.
function sovereign(world,key){
  if(!world.owners[key])return null;
  const seen=new Set();
  let k=key;
  while(world.owners[k]&&world.owners[k]!==k){
    if(seen.has(k))return [...seen].sort()[0];
    seen.add(k);k=world.owners[k];
  }
  return k;
}
function normalizeOwners(world){
  const owners={...world.owners};
  for(const k of powers)if(owners[k])world.owners[k]=sovereign({owners},k);
  world.bookmarks=observerBookmarks(world);
  world.nationColors=normalizedNationColors(world);
  world.nationNames=normalizedNationNames(world);
  world.civic=normalizeCivic(world);
  world.revolts=normalizedRevolts(world);
  normalizeProvinceClaims(world);
}
// Political paint overrides belong to sovereign identities, not territories.
// Only an explicit player action changes these colors; other map layers
// retain their own colors. Invalid or retired identities are discarded.
const validNationColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
function normalizedNationColors(world){
 const colors=world.nationColors||{},out={};
 for(const k of powers)if(sovereign(world,k)===k&&validNationColor(colors[k]))out[k]=colors[k].toLowerCase();
 return out;
}
function nationColorOverride(world,key){
 const root=sovereign(world,key),color=root&&world.nationColors?.[root];
 return validNationColor(color)?color.toLowerCase():null;
}
function setNationColor(world,key,value){
 const root=sovereign(world,key);if(!root||!powers.includes(root))return 'Choose a sovereign nation.';
 if(value!==null&&!validNationColor(value))return 'Enter a six-digit hex color, such as #587eaa.';
 world.nationColors??={};
 if(value===null)delete world.nationColors[root];else world.nationColors[root]=value.toLowerCase();
 return '';
}
// Display names are cosmetic metadata, never geographic or political keys.
// Only letters, marks, numbers and limited punctuation are accepted; safe
// in legacy map and dialog labels, with no control characters or markup.
function validatedNationName(value){
 if(typeof value!=='string')return '';
 const v=value.trim();
 return v.length>=1&&v.length<=40&&/^[\p{L}\p{M}\p{N} .()’–-]+$/u.test(v)&&/[\p{L}\p{N}]/u.test(v)?v:'';
}
function normalizedNationNames(world){
 const names=world.nationNames||{},out={};
 for(const key of powers)if(sovereign(world,key)===key){
  const v=validatedNationName(names[key]);if(v)out[key]=v;
 }
 return out;
}
function nationNameOverride(world,key){return validatedNationName(world.nationNames?.[key]);}
function displayNationName(world,key){return nationNameOverride(world,key)||atlas[key]?.name||key;}
function setNationName(world,key,value){
 const root=sovereign(world,key);
 if(!root||!powers.includes(root))return 'Choose a sovereign nation.';
 const v=validatedNationName(value);
 if(value!==null&&!v)return 'Use 1–40 letters or numbers, spaces, periods, hyphens or parentheses.';
 world.nationNames??={};
 if(value===null||v===atlas[root].name)delete world.nationNames[root];else world.nationNames[root]=v;
 return '';
}
// Revolts are abstract political sandbox events. No combat is simulated.
// Civil disputes use a separate, abstract political contest. Existing map
// identities and institutions remain intact until an explicit settlement.
const revoltPalettes=[
 ['#17365c','#e9c46a','#ffffff'],['#115e59','#f5e9cd','#e5a548'],
 ['#782c48','#f6dbb7','#213447'],['#234b86','#eaa64d','#f8f8ee'],
 ['#4d3a76','#e4c76e','#f7f2ef'],['#155244','#df7850','#f7edd7'],
 ['#252e42','#64b9ad','#f6e0b1'],['#7b2934','#f4e5bf','#2c5369'],
 ['#184d70','#ef9a78','#f3f4f4'],['#3a5062','#d7c5ef','#fbdf97'],
 ['#263a55','#e2a638','#8bcfc5'],['#5b364e','#f2d5a9','#eaf4f0']
];
const REVOLT_PATTERNS=6,REVOLT_MARKS=4;
function validRevoltFlag(f){
 return f&&Number.isInteger(f.palette)&&f.palette>=0&&f.palette<revoltPalettes.length&&Number.isInteger(f.pattern)&&f.pattern>=0&&f.pattern<REVOLT_PATTERNS&&Number.isInteger(f.mark)&&f.mark>=0&&f.mark<REVOLT_MARKS;
}
const revoltFlagKey=f=>f.palette+':'+f.pattern+':'+f.mark;
function freshRevolts(time=0){return {enabled:true,nextAt:time+150,rng:379417222,serial:0,flags:{},civil:{}};}
function normalizedRevolts(world){
 const raw=world.revolts||{},out=freshRevolts(world.time||0);
 out.enabled=typeof raw.enabled==='boolean'?raw.enabled:true;
 out.nextAt=Number.isFinite(raw.nextAt)&&raw.nextAt>=0?raw.nextAt:out.nextAt;
 out.rng=Number.isInteger(raw.rng)&&raw.rng>=0&&raw.rng<=0xffffffff?raw.rng:out.rng;
 out.serial=Number.isSafeInteger(raw.serial)&&raw.serial>=0?raw.serial:0;
 for(const key of powers){const f=raw.flags?.[key];if(sovereign(world,key)===key&&validRevoltFlag(f))out.flags[key]={palette:f.palette,pattern:f.pattern,mark:f.mark};}
 for(const key of powers){
  const c=raw.civil?.[key],owner=sovereign(world,key);
  if(!c||!owner||c.owner!==owner||!validRevoltFlag(c.flag)||!Number.isFinite(c.support)||c.support<=0||c.support>=1||!Number.isFinite(c.started)||!Number.isFinite(c.nextAt))continue;
  const title=validatedNationName(c.name);if(!title)continue;
  out.civil[key]={key,owner,name:title,flag:{...c.flag},support:c.support,started:Math.max(0,c.started),nextAt:Math.max(0,c.nextAt),rng:Number.isInteger(c.rng)?c.rng>>>0:out.rng};
 }
 return out;
}
function revoltRandom(seed){return (Math.imul(seed,1664525)+1013904223)>>>0;}
function revoltFlag(world,key){const f=world.revolts?.flags?.[key];return validRevoltFlag(f)?f:null;}
function revoltFlagSVG(f){
 if(!validRevoltFlag(f))return '';
 const [a,b,c]=revoltPalettes[f.palette],rect=(color,x=0,y=0,w=30,h=20)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>';
 let art=rect(a),cx=15,cy=10;
 switch(f.pattern){
  case 0:art+=rect(b,0,13,30,7)+rect(c,0,12,30,1);cy=6;break;
  case 1:art+=rect(b,0,0,9,20)+rect(c,9,0,2,20);cx=20;break;
  case 2:art+='<path d="M0 0H30V5L0 20Z" fill="'+b+'"/><path d="M0 15 30 0V2L0 17Z" fill="'+c+'"/>';cx=23;cy=14;break;
  case 3:art+=rect(b,0,15,30,5)+rect(c,0,14,30,1);break;
  case 4:art+='<path d="M0 0L13 10 0 20Z" fill="'+b+'"/><path d="M0 2 10 10 0 18Z" fill="'+c+'"/>';cx=21;break;
  case 5:art+=rect(b,21,0,9,20)+rect(c,19,0,2,20);cx=10;break;
 }
 // Neutral abstract geometric emblems, not copied political insignia.
 const mark=['<path d="M0 -4.1 3 0 0 4.1 -3 0Z" />','<circle r="3.3"/>','<path d="M0 -4.1 3.8 2.8 -3.8 2.8Z"/>','<path d="M0 -4 1.2 -1.4 4 0 1.2 1.4 0 4 -1.2 1.4 -4 0 -1.2 -1.4Z"/>'][f.mark];
 art+='<g transform="translate('+cx+' '+cy+')" fill="'+c+'">'+mark+'</g>';
 return '<svg class="flag revoltFlag" viewBox="0 0 30 20" role="img" aria-label="Generated revolt flag">'+art+'</svg>';
}
function civilFor(world,key){return world.revolts?.civil?.[key]||null;}
function civilForOwner(world,key){return Object.values(world.revolts?.civil||{}).find(c=>c.owner===key)||null;}
function canRevolt(world,key){
 const owner=sovereign(world,key);
 return !powers.includes(key)||!owner?'Choose a mapped territory.':warAt(world,owner)?'Make peace before this political change.':civilForOwner(world,owner)?'Resolve the existing civil war first.':'';
}
function revoltOptions(world,key,kind='revolt'){
 const reason=canRevolt(world,key);if(reason)return {error:reason};
 const owner=sovereign(world,key),s=world.revolts||freshRevolts(world.time);
 const used=new Set([...Object.values(s.flags||{}),...Object.values(s.civil||{}).map(c=>c.flag)].filter(validRevoltFlag).map(revoltFlagKey));
 let seed=(s.rng^Math.imul(key.charCodeAt(0)*257+key.charCodeAt(1),2654435761)^Math.floor(world.time*20))>>>0;
 const n=revoltPalettes.length*REVOLT_PATTERNS*REVOLT_MARKS;
 seed=revoltRandom(seed);let i=seed%n,flag;
 for(let z=0;z<n;z++,i=(i+1)%n){
  flag={palette:Math.floor(i/(REVOLT_PATTERNS*REVOLT_MARKS)),pattern:Math.floor(i/REVOLT_MARKS)%REVOLT_PATTERNS,mark:i%REVOLT_MARKS};
  if(!used.has(revoltFlagKey(flag)))break;
 }
 const original=atlas[key].name,independence=owner!==key;
 const prefix=independence?'Free ':kind==='coup'?'New ':'Rebel ';
 const newName=validatedNationName(prefix+original)||validatedNationName(original)||key;
 return {key,owner,independence,flag,seed,newName,kind,previous:displayNationName(world,owner)};
}
function revoltMapColor(flag){
 const [a,b]=revoltPalettes[flag.palette];
 const rgb=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*.52+parseInt(b.slice(i,i+2),16)*.48).toString(16).padStart(2,'0'));
 return '#'+rgb.join('');
}
// Starting a revolt never changes the incumbent's flag, borders or treasury.
function startRevolt(world,key,source='observer',kind='revolt'){
 const plan=revoltOptions(world,key,kind);if(plan.error)return plan;
 const {owner,independence,flag,seed,newName,previous}=plan;
 const s=world.revolts??(world.revolts=freshRevolts(world.time));
 if(kind==='coup'&&independence)return {error:'A coup is only available inside an existing sovereign.'};
 if(kind==='coup'){
  world.nationNames??={};world.nationNames[key]=newName;
  world.nationColors??={};world.nationColors[key]=revoltMapColor(flag);
  s.flags[key]={...flag};s.rng=seed;s.serial++;
  diplomaticEvent(world,'revolt-government',[key],{oldName:previous,newName,source,flag:{...flag}});
  return plan;
 }
 s.civil??={};
 s.civil[key]={key,owner,name:newName,flag:{...flag},support:.24+(seed%15)/100,started:world.time,nextAt:world.time+15,rng:seed};
 s.rng=seed;s.serial++;
 diplomaticEvent(world,'civil-start',[owner,...(independence?[key]:[])],{oldName:previous,newName,source,flag:{...flag}});
 return plan;
}
// A fictional political resolution: no real-world combat or location model.
// Rebel support is a game score, not a measurement or a tactical forecast.
function settleCivil(world,key,outcome,source='observer'){
 const c=civilFor(world,key);
 if(!c||!['government','accord','faction'].includes(outcome))return false;
 const s=world.revolts;delete s.civil[key];s.serial++;
 const previous=displayNationName(world,c.owner);
 if(outcome==='faction'){
  if(c.owner!==key){
   const count=territoriesOf(world,c.owner).length,balance=treasury(world,c.owner),share=Math.floor(balance/count);
   world.treasuries??={};world.treasuries[c.owner]=balance-share;world.treasuries[key]=share;
   world.owners[key]=key;normalizeAlliances(world);
  }
  world.nationNames??={};world.nationNames[key]=c.name;
  world.nationColors??={};world.nationColors[key]=revoltMapColor(c.flag);
  s.flags[key]={...c.flag};
 }
 diplomaticEvent(world,'civil-end',[c.owner,...(c.owner!==key?[key]:[])],{oldName:previous,newName:c.name,outcome,source,flag:{...c.flag}});
 return true;
}
function civilTick(world){
 let changed=false;
 for(const c of Object.values(world.revolts?.civil||{})){
  if(world.time<c.nextAt)continue;
  c.rng=revoltRandom(c.rng);c.support=Math.max(.03,Math.min(.97,c.support+((c.rng%23)-11)/100));
  c.nextAt=world.time+15;changed=true;
  if(c.support>=.85)settleCivil(world,c.key,'faction','automatic');
  else if(c.support<=.10)settleCivil(world,c.key,'government','automatic');
  else if(world.time-c.started>=240)settleCivil(world,c.key,'accord','automatic');
 }
 return changed;
}
function revoltTick(world){
 const s=world.revolts??(world.revolts=freshRevolts(world.time));
 if(!s.enabled||world.time<s.nextAt)return false;
 s.rng=revoltRandom(s.rng);s.nextAt=world.time+120+(s.rng%91);
 const possible=powers.filter(k=>!canRevolt(world,k));
 const liberated=possible.filter(k=>sovereign(world,k)!==k);
 const eligible=liberated.length?liberated:possible;
 if(!eligible.length)return false;
 s.rng=revoltRandom(s.rng);
 return !startRevolt(world,eligible[s.rng%eligible.length],'automatic').error;
}
const territoriesOf=(world,key)=>{const root=sovereign(world,key);return root?powers.filter(k=>sovereign(world,k)===root):[]};

// Province-level political ownership is separate from the abstract match board.
// Existing whole-country ownership remains the default for unclaimed regions.
const provinceRows=()=>typeof provinceBoard==="undefined"?{}:provinceBoard;
function provinceOwner(world,id){
 const row=provinceRows()[id];if(!row)return null;
 return sovereign(world,world.provinceClaims?.[id]||row[0]);
}
function normalizeProvinceClaims(world){
 const next={},rows=provinceRows();
 for(const [id,key] of Object.entries(world.provinceClaims||{})){
  const row=rows[id],root=sovereign(world,key);
  if(row&&root&&root!==sovereign(world,row[0]))next[id]=root;
 }
 world.provinceClaims=next;
}
function claimedProvinces(world,key=null){
 const root=key?sovereign(world,key):null,rows=provinceRows();
 return Object.keys(world.provinceClaims||{}).filter(id=>rows[id]&&(!root||provinceOwner(world,id)===root));
}
const provinceLabel=id=>provinceRows()[id]?.[1]||id;
// Peaceful diplomatic correction of an existing fictional map settlement.
// It does not start a conflict, choose a target, change credits or move pieces.
function previewRegionReturn(world,id){
 const row=provinceRows()[id];
 if(!row||!Object.hasOwn(world.provinceClaims||{},id))return {error:'This region is not part of a current settlement.'};
 const from=provinceOwner(world,id),to=sovereign(world,row[0]);
 if(!from||!to||from===to)return {error:'This region is already with its source country.'};
 if(warAt(world,from)||warAt(world,to))return {error:'Both countries must be at peace.'};
 return {id,from,to,label:provinceLabel(id)};
}
function returnSettledRegion(world,id,expected){
 const r=previewRegionReturn(world,id);if(r.error)return r.error;
 if(!expected||expected.from!==r.from||expected.to!==r.to)return 'Ownership changed. Open the treaty again.';
 delete world.provinceClaims[id];
 diplomaticEvent(world,'province-return',[r.to,r.from],{regions:[id]});
 return '';
}


// Observer-only inventory of current region transfers. No changes to ownership.
function settledRegionRows(world,key){
 const root=sovereign(world,key),rows=provinceRows();if(!root)return [];
 const out=[];
 for(const id of claimedProvinces(world)){
  const row=rows[id],current=provinceOwner(world,id),original=sovereign(world,row[0]);
  const direction=current===root?'gained':original===root?'lost':null;
  if(!direction)continue;
  out.push({id,label:provinceLabel(id),origin:row[0],current,direction});
 }
 return out;
}
function settledRegionFilter(world,rows,query='',direction='all',order='name'){
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const terms=norm(query).trim().split(/\s+/).filter(Boolean);
 const label=k=>displayNationName(world,k);
 const filtered=rows.filter(r=>(direction==='all'||r.direction===direction)&&terms.every(t=>norm([r.label,r.id,r.origin,r.current,atlas[r.origin]?.name,atlas[r.current]?.name,label(r.origin),label(r.current)].join(' ')).includes(t)));
 const compare=(a,b)=>a.label.localeCompare(b.label)||a.id.localeCompare(b.id);
 return filtered.sort(order==='country'?(a,b)=>label(a.origin).localeCompare(label(b.origin))||compare(a,b):order==='owner'?(a,b)=>label(a.current).localeCompare(label(b.current))||compare(a,b):compare);
}

const provinceGeometry=new Map();
function provinceContains(id,x,y){
 const row=provinceRows()[id];if(!row)return false;
 if(!provinceGeometry.has(id))provinceGeometry.set(id,row[2].map(arr=>({...bounds(arr),arr})));
 return insideShapes(provinceGeometry.get(id),x,y);
}
function provinceClaimAt(world,country,x,y){
 const rows=provinceRows();
 for(const id in world.provinceClaims||{}){
  if(rows[id]?.[0]===country&&provinceContains(id,x,y))return provinceOwner(world,id);
 }
 return null;
}
// Award abstract settlement points only after a completed local board match.
// Neutral deterministic ordering, no military targets or geographic scoring.
// Every newly transferred region shares a mapped edge with existing winner
// territory or a region already transferred in this settlement.
// Pure board topology: do not split one existing connected ownership
// component into multiple disconnected pieces during a region transfer.
// Existing islands and enclaves remain valid; no political or military data.
function keepsRegionComponent(rows,control,id,owner){
 const links=rows[id][3].filter(n=>control.get(n)===owner);
 if(links.length<2)return true;
 const remaining=new Set(links.slice(1)),visited=new Set([id,links[0]]),queue=[links[0]];
 for(let p=0;p<queue.length&&remaining.size;p++){
  for(const n of rows[queue[p]][3]){
   if(visited.has(n)||control.get(n)!==owner)continue;
   visited.add(n);remaining.delete(n);queue.push(n);
  }
 }
 return remaining.size===0;
}
function connectedProvinceSettlement(world,winner,loser,fraction){
 winner=sovereign(world,winner);loser=sovereign(world,loser);
 const rows=provinceRows(),ids=Object.keys(rows).sort();
 if(!winner||!loser||winner===loser||!Number.isFinite(fraction)||fraction<=0)return [];
 const control=new Map(ids.map(id=>[id,provinceOwner(world,id)]));
 const owned=ids.filter(id=>control.get(id)===winner);
 const available=ids.filter(id=>control.get(id)===loser);
 // A partial settlement must leave at least one region with the other country.
 // One region for a positive partial result, then one per ten points of
 // abstract map score. If the board lacks separate regions, leave it intact.
 const budget=Math.min(available.length-1,Math.max(1,Math.floor(Math.min(1,fraction)*10+1e-9)));
 if(budget<=0)return [];
 const frontier=new Set();
 const addNeighbors=id=>{for(const other of rows[id][3])if(control.get(other)===loser)frontier.add(other)};
 owned.forEach(addNeighbors);
 const awarded=[];
 while(frontier.size&&awarded.length<budget){
  // Only consider the neutral sorted candidate list; a rejected connector
  // may become removable later, so reconsider it after a successful transfer.
  const id=[...frontier].sort().find(k=>control.get(k)===loser&&keepsRegionComponent(rows,control,k,loser));
  if(!id)break;
  frontier.delete(id);
  control.set(id,winner);awarded.push(id);addNeighbors(id);
 }
 world.provinceClaims??={};
 for(const id of awarded)world.provinceClaims[id]=winner;
 normalizeProvinceClaims(world);
 return awarded;
}

const warTerritories=s=>s.territories?s.territories.flat():s.codes;
const warAt=(world,key)=>{const root=sovereign(world,key);return root?world.wars.find(b=>warTerritories(b).includes(key)||b.codes.some(k=>sovereign(world,k)===root)):undefined};
// Fictional diplomatic blocs: each sovereign may belong to one alliance.
function allianceOf(world,key){
  const root=sovereign(world,key);return root?(world.alliances||[]).find(g=>g.includes(root)):undefined;
}
// Names are cosmetic metadata keyed by sorted membership, migrated whenever a
// bloc changes. Older saves have no names and retain the numbered labels.
const allianceKey=group=>group.slice().sort().join(':');
const validAllianceName=value=>typeof value==='string'&&value.trim().length<=40&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
function customAllianceName(world,group){
 return group?validAllianceName(world.allianceNames?.[allianceKey(group)]):'';
}
function allianceLabel(world,group){
 return customAllianceName(world,group)||'Alliance '+(world.alliances.indexOf(group)+1);
}
function renameAlliance(world,key,value){
 const group=allianceOf(world,key);
 if(!group)return 'This country no longer belongs to an alliance';
 if(typeof value!=='string'||value.trim().length>40||/[\u0000-\u001f\u007f]/.test(value))return 'Use up to 40 printable characters';
 const before=customAllianceName(world,group),after=value.trim();
 if(before===after)return '';
 world.allianceNames??={};
 const id=allianceKey(group);
 if(after)world.allianceNames[id]=after;else delete world.allianceNames[id];
 diplomaticEvent(world,'alliance-name',[...group],{before,after});
 return '';
}
function allies(world,a,b){const g=allianceOf(world,a);return !!g&&g.includes(sovereign(world,b))}
function bilateralWar(world,a,b){
  const x=sovereign(world,a),y=sovereign(world,b);
  if(!x||!y||x===y)return null;
  return world.wars.find(w=>w.codes.includes(x)&&w.codes.includes(y))||null;
}
// Fictional editable sandbox currency; not real national financial data.
const MAX_CREDITS=1e12;
function treasury(world,key){
  const root=sovereign(world,key);return root?(world.treasuries?.[root]??1000):0;
}
// Fixed, fictional credit ranges: never derived from real economic data.
const treasuryBands=[
 {min:0,label:'0–499',color:'#4b5680'},
 {min:500,label:'500–999',color:'#5879a1'},
 {min:1000,label:'1k–4,999',color:'#439da1'},
 {min:5000,label:'5k–49,999',color:'#73b98a'},
 {min:50000,label:'50k–499,999',color:'#c4c678'},
 {min:500000,label:'500k+',color:'#ecc875'}
];
function treasuryBand(value){
 for(let i=treasuryBands.length-1;i>=0;i--)if(value>=treasuryBands[i].min)return i;
 return 0;
}
// Compare just displayed color bands, so a running world only redraws its
// treasury map when a color actually changes (rather than each credit tick).
function treasuryMapSignature(world){
 return powers.filter(k=>sovereign(world,k)===k).map(k=>k+treasuryBand(treasury(world,k))).join('|');
}
// Observer bookmarks belong to this world and its checkpoints, never to an
// occupying power. Retired sovereigns are removed rather than transferred.
function observerBookmarks(world){
 const keys=Array.isArray(world.bookmarks)?world.bookmarks:[];
 return [...new Set(keys.filter(k=>typeof k==='string'&&powers.includes(k)&&sovereign(world,k)===k))];
}
function toggleBookmark(world,key){
 if(!powers.includes(key)||sovereign(world,key)!==key)return false;
 const keys=observerBookmarks(world),i=keys.indexOf(key);
 if(i<0)keys.push(key);else keys.splice(i,1);
 world.bookmarks=keys;return i<0;
}
// A bounded, plain-text observer journal belongs to the current timeline.
const MAX_OBSERVER_NOTES=30,MAX_OBSERVER_NOTE_LENGTH=400;
function observerNotes(world){
 const raw=Array.isArray(world.observerNotes)?world.observerNotes:[];
 return raw.filter(n=>n&&Number.isFinite(n.time)&&n.time>=0&&typeof n.text==='string'&&n.text.trim()&&n.text.length<=MAX_OBSERVER_NOTE_LENGTH)
  .slice(0,MAX_OBSERVER_NOTES).map(n=>({time:n.time,text:n.text}));
}
// Filter by note contents, retaining original index for safe deletion.
function journalMatches(notes,query='',order='newest'){
 const terms=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
 const rows=notes.map((n,index)=>({...n,index})).filter(n=>terms.every(t=>n.text.toLowerCase().includes(t)));
 return order==='oldest'?rows:rows.reverse();
}
function journalExportText(notes,formatTime){
 return 'Atlas Front — Observer journal\n\n'+notes.map(n=>'World time '+formatTime(n.time)+'\n'+n.text).join('\n\n---\n\n')+'\n';
}
// Spreadsheet export: preserve order and quote every text cell. Prefix an
// apostrophe on formula-like input, so notes remain literal spreadsheet text.
function journalExportCsv(notes,formatTime){
 const cell=value=>{
  let s=String(value);
  if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
 };
 return 'world_time,display_time,note\r\n'+notes.map(n=>[n.time,formatTime(n.time),n.text].map(cell).join(',')).join('\r\n')+(notes.length?'\r\n':'');
}
function appendObserverNote(world,text){
 const notes=observerNotes(world);
 if(typeof text!=='string'||!text.trim()||text.length>MAX_OBSERVER_NOTE_LENGTH)return 'Write 1–400 characters.';
 if(notes.length>=MAX_OBSERVER_NOTES)return 'Journal is full. Remove a note before adding another.';
 notes.push({time:world.time,text:text.trim()});world.observerNotes=notes;return '';
}
// Edit only the selected entry; a stale list cannot overwrite a different
// note after a checkpoint restore or a deletion. Keep its original world time.
function editObserverNote(world,index,text,expected){
 const notes=observerNotes(world),current=notes[index];
 if(!Number.isInteger(index)||!current||!expected||current.time!==expected.time||current.text!==expected.text)return 'This note changed. Reopen the journal.';
 if(typeof text!=='string'||!text.trim()||text.length>MAX_OBSERVER_NOTE_LENGTH)return 'Write 1–400 characters.';
 notes[index]={time:current.time,text:text.trim()};world.observerNotes=notes;return '';
}
function removeObserverNote(world,index){
 const notes=observerNotes(world);
 if(!Number.isInteger(index)||index<0||index>=notes.length)return false;
 notes.splice(index,1);world.observerNotes=notes;return true;
}
// Read-only political ledger: one row per sovereign, never double-counts
// annexed territory or invents real financial data.
function nationLedger(world){
 const counts=new Map();
 for(const k of powers){const root=sovereign(world,k);if(root)counts.set(root,(counts.get(root)||0)+1);}
 const bookmarked=new Set(observerBookmarks(world));
 const membership=new Map();
 (world.alliances||[]).forEach((group,i)=>group.forEach(k=>membership.set(k,{index:i+1,label:allianceLabel(world,group)})));
 return [...counts].map(([key,territories])=>({key,name:displayNationName(world,key),originalName:atlas[key].name,capital:atlas[key].cities[0][0],credits:treasury(world,key),territories,bookmarked:bookmarked.has(key),alliance:membership.get(key)?.index||0,allianceLabel:membership.get(key)?.label||''}));
}
function ledgerFilter(rows,query='',sort='name',relation='all',onlyBookmarks=false){
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const match=norm(query.trim());
 return rows.filter(r=>(!onlyBookmarks||r.bookmarked)&&(relation==='all'||(relation==='allied'?!!r.alliance:!r.alliance))&&norm(r.name+' '+(r.originalName||'')+' '+r.capital+' '+r.key+' '+r.allianceLabel).includes(match))
  .sort((a,b)=>(sort==='high'?b.credits-a.credits:sort==='low'?a.credits-b.credits:sort==='territories'?b.territories-a.territories:0)||a.name.localeCompare(b.name));
}
// Aggregate the existing sovereign ledger into political blocs. No pooled
// money is created; balances and territory ownership remain independent.
function allianceDashboard(world){
 const ledger=nationLedger(world),byKey=new Map(ledger.map(r=>[r.key,r]));
 return (world.alliances||[]).map(group=>{
  const members=[...new Set(group)].map(k=>byKey.get(k)).filter(Boolean);
  return {key:members[0]?.key,label:allianceLabel(world,group),members,credits:members.reduce((n,r)=>n+r.credits,0),territories:members.reduce((n,r)=>n+r.territories,0)};
 }).filter(r=>r.members.length>1);
}
// Rank visible geographic label anchors for each current bloc. Candidates
// come from the map projection; retired territory aliases resolve to sovereigns.
function allianceLabelCandidates(world,candidates){
 const membership=new Map(),groups=(world.alliances||[]).map(group=>({group,candidates:[]}));
 for(const row of groups)for(const key of row.group)membership.set(key,row);
 for(const point of candidates){
  const row=membership.get(sovereign(world,point.key));
  if(row&&Number.isFinite(point.area)&&point.area>0&&Number.isFinite(point.x)&&Number.isFinite(point.y))row.candidates.push(point);
 }
 return groups.filter(row=>row.candidates.length).map(row=>({...row,candidates:row.candidates.slice().sort((a,b)=>b.area-a.area||a.key.localeCompare(b.key))}));
}
function filterAllianceDashboard(rows,query='',sort='default'){
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const q=norm(query.trim());
 const result=rows.filter(r=>norm(r.label+' '+r.members.map(m=>m.name+' '+(m.originalName||'')+' '+m.capital+' '+m.key).join(' ')).includes(q));
 if(sort==='credits')result.sort((a,b)=>b.credits-a.credits||a.label.localeCompare(b.label));
 else if(sort==='members')result.sort((a,b)=>b.members.length-a.members.length||a.label.localeCompare(b.label));
 else if(sort==='name')result.sort((a,b)=>a.label.localeCompare(b.label));
 return result;
}
// Snapshot observed diplomatic relationships, not recommendations or real-world data.
function nationRelations(world,key){
 const root=sovereign(world,key);
 if(!root)return [];
 return nationLedger(world).filter(r=>r.key!==root).map(r=>({
  key:r.key,name:r.name,originalName:r.originalName,capital:r.capital,allianceLabel:r.allianceLabel,
  relation:bilateralWar(world,root,r.key)?'conflict':allies(world,root,r.key)?'allied':'neutral'
 })).sort((a,b)=>a.name.localeCompare(b.name));
}
function filterNationRelations(rows,query='',relation='all'){
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const q=norm(query.trim());
 return rows.filter(r=>(relation==='all'||r.relation===relation)&&norm(r.name+' '+(r.originalName||'')+' '+r.capital+' '+r.key+' '+r.allianceLabel).includes(q));
}
function setTreasury(world,key,value){
  const root=sovereign(world,key),amount=Number(value);
  if(!root||value===''||!Number.isFinite(amount)||amount<0||amount>MAX_CREDITS)return 'Enter a balance from 0 to 1 trillion credits';
  const before=treasury(world,root),after=Math.round(amount);
  if(before===after)return '';
  world.treasuries??={};world.treasuries[root]=after;
  diplomaticEvent(world,'money',[root],{before,after});return '';
}
// Observer-only fictional credits. A transfer moves an existing balance,
// unlike Set money; it must not create credits or partially apply on rejection.
function previewTreasuryTransfer(world,from,to,value){
 const a=sovereign(world,from),b=sovereign(world,to),amount=Number(value);
 if(!a||!b||a===b)return {error:'Choose two different sovereign nations.'};
 if(typeof value!=='number'&&(typeof value!=='string'||!/^\d+$/.test(value.trim())))return {error:'Enter a positive whole number of credits.'};
 if(!Number.isSafeInteger(amount)||amount<=0||amount>MAX_CREDITS)return {error:'Enter a positive whole number of credits.'};
 const fromBefore=treasury(world,a),toBefore=treasury(world,b);
 if(![fromBefore,toBefore].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_CREDITS))return {error:'Invalid balance.'};
 if(amount>fromBefore)return {error:'Not enough credits in the source treasury.'};
 if(toBefore+amount>MAX_CREDITS)return {error:'Recipient would exceed the 1 trillion credit limit.'};
 return {a,b,amount,fromBefore,toBefore,fromAfter:fromBefore-amount,toAfter:toBefore+amount};
}
function transferTreasury(world,from,to,value){
 const result=previewTreasuryTransfer(world,from,to,value);
 if(result.error)return result.error;
 const {a,b,amount,fromBefore,toBefore,fromAfter,toAfter}=result;
 world.treasuries??={};world.treasuries[a]=fromAfter;world.treasuries[b]=toAfter;
 diplomaticEvent(world,'transfer',[a,b],{amount,fromBefore,toBefore,fromAfter,toAfter});
 return '';
}
// Civilian development is a fictional, observer-driven economy, entirely
// independent of battle logic, territory scoring, unit production and AI.
const CIVIC_TYPES={
 library:{label:'Libraries',cost:140,duration:16},
 park:{label:'Public parks',cost:100,duration:12},
 clinic:{label:'Community clinics',cost:200,duration:22}
};
const MAX_CIVIC_LEVEL=5;
function civicType(type){return Object.hasOwn(CIVIC_TYPES,type)?CIVIC_TYPES[type]:null;}
function civicProfile(world,key){
 const root=sovereign(world,key),raw=world.civic?.[root],levels={},projects={};
 for(const type of Object.keys(CIVIC_TYPES)){
  const level=raw?.levels?.[type],p=raw?.projects?.[type],def=civicType(type);
  levels[type]=Number.isInteger(level)&&level>=0&&level<=MAX_CIVIC_LEVEL?level:0;
  if(levels[type]<MAX_CIVIC_LEVEL&&p&&p.level===levels[type]+1&&p.cost===def.cost*p.level&&Number.isFinite(p.start)&&p.start>=0&&p.start<=world.time&&p.finish===p.start+def.duration*p.level)projects[type]={level:p.level,cost:p.cost,start:p.start,finish:p.finish};
 }
 return {levels,projects};
}
function normalizeCivic(world){
 const out={};
 for(const key of Object.keys(world.civic||{}))if(powers.includes(key)&&sovereign(world,key)===key){
  const row=civicProfile(world,key);
  if(Object.values(row.levels).some(Boolean)||Object.keys(row.projects).length)out[key]=row;
 }
 return out;
}
function civicStats(world,key){
 const r=civicProfile(world,key);
 return {...r,completed:Object.values(r.levels).reduce((a,b)=>a+b,0),active:Object.keys(r.projects).length};
}
function civicPreview(world,key,type){
 const root=sovereign(world,key),def=civicType(type);
 if(!root||!powers.includes(root)||!def)return {error:'Choose a nation and civic project.'};
 const row=civicProfile(world,root),level=row.levels[type]+1;
 if(row.projects[type])return {error:'This project is already under construction.'};
 if(level>MAX_CIVIC_LEVEL)return {error:'Maximum development level reached.'};
 const cost=def.cost*level,duration=def.duration*level,balance=treasury(world,root);
 if(!Number.isSafeInteger(balance)||balance<cost||balance>MAX_CREDITS)return {error:'Not enough valid fictional credits.'};
 return {root,type,level,cost,duration,before:balance,after:balance-cost};
}
function startCivicProject(world,key,type){
 const r=civicPreview(world,key,type);if(r.error)return r.error;
 const row=civicProfile(world,r.root);
 row.projects[type]={level:r.level,cost:r.cost,start:world.time,finish:world.time+r.duration};
 world.civic??={};world.civic[r.root]=row;
 world.treasuries??={};world.treasuries[r.root]=r.after;
 diplomaticEvent(world,'civic-start',[r.root],{project:type,level:r.level,amount:r.cost});
 return '';
}
function civicProgress(world,p){return Math.max(0,Math.min(1,(world.time-p.start)/(p.finish-p.start)));}
function civicRefund(world,p){return Math.max(0,Math.floor(p.cost*(1-civicProgress(world,p))+1e-8));}
function cancelCivicProject(world,key,type){
 const root=sovereign(world,key);if(!root||!civicType(type))return 'Choose an active project.';
 const row=civicProfile(world,root),p=row.projects[type];if(!p||world.time+1e-8>=p.finish)return 'This project is no longer under construction.';
 const refund=civicRefund(world,p),balance=treasury(world,root);
 if(!Number.isSafeInteger(balance)||balance<0||balance+refund>MAX_CREDITS)return 'The treasury cannot hold this refund.';
 delete row.projects[type];if(Object.values(row.levels).some(Boolean)||Object.keys(row.projects).length)world.civic[root]=row;else delete world.civic[root];world.treasuries??={};world.treasuries[root]=balance+refund;
 diplomaticEvent(world,'civic-cancel',[root],{project:type,level:p.level,amount:refund});
 return '';
}
function tickCivic(world){
 let changed=false;
 for(const [key,row] of Object.entries(world.civic||{})){
  if(!Object.keys(row.projects).length)continue;
  if(sovereign(world,key)!==key){delete world.civic[key];continue;}
  for(const [type,p] of Object.entries(row.projects))if(world.time+1e-8>=p.finish){
   row.levels[type]=p.level;delete row.projects[type];
   diplomaticEvent(world,'civic-complete',[key],{project:type,level:p.level,amount:p.cost,completedAt:p.finish});changed=true;
  }
 }
 return changed;
}
// Fixed bands for fictional public-service levels, never real country data.
const civicBands=Object.freeze([
 {min:0,label:'0',color:'#48596e'},
 {min:1,label:'1–4',color:'#437b96'},
 {min:5,label:'5–9',color:'#39acaa'},
 {min:10,label:'10–14',color:'#90c78b'},
 {min:15,label:'15 · complete',color:'#f1c86e'}
]);
function civicCompleted(world,key){
 const root=sovereign(world,key);if(!root)return 0;
 const levels=world.civic?.[root]?.levels;let n=0;
 for(const type of Object.keys(CIVIC_TYPES)){const v=levels?.[type];if(Number.isInteger(v)&&v>=0&&v<=MAX_CIVIC_LEVEL)n+=v;}
 return n;
}
function civicBand(value){for(let i=civicBands.length-1;i>=0;i--)if(value>=civicBands[i].min)return i;return 0;}
function civicMapSignature(world){
 return powers.filter(k=>sovereign(world,k)===k).map(k=>k+civicBand(civicCompleted(world,k))).join('|');
}
function civicDashboard(world,query='',status='all',sort='active'){
 const rows=nationLedger(world).map(r=>({...r,...civicStats(world,r.key)}));
 const q=query.trim().toLowerCase();
 return rows.filter(r=>(!q||[r.key,r.name,r.originalName,r.capital].join(' ').toLowerCase().includes(q))&&(status==='all'||(status==='active'?r.active>0:status==='completed'?r.completed>0:!r.active&&!r.completed))).sort((a,b)=>(sort==='active'?b.active-a.active||b.completed-a.completed:sort==='completed'?b.completed-a.completed||b.active-a.active:0)||a.name.localeCompare(b.name));
}

function diplomaticEvent(world,kind,codes,details={}){
  world.diplomaticEvents??=[];
  world.diplomaticEvents.unshift({kind,codes:[...codes],time:world.time,...details});
  if(world.diplomaticEvents.length>96)world.diplomaticEvents.length=96;
}
// Read-only view: identities are the historical country codes, not today's owners.
const diplomacyCategories={alliance:['alliance','leave','alliance-name'],economy:['money','transfer'],civic:['civic-start','civic-cancel','civic-complete'],conflict:['justify','cancel','ai-war','war','peace','annexation','province-settlement','province-return'],revolt:['revolt-independence','revolt-government','civil-start','civil-end']};
function diplomacyHistory(world,key=null,category='all'){
  const kinds=diplomacyCategories[category];
  return (world.diplomaticEvents||[]).filter(e=>
    (!key||e.codes.includes(key)||e.affected?.includes(key))&&
    (!kinds||kinds.includes(e.kind)));
}
// Search the rendered descriptions and historical country identifiers.
function diplomacyMatches(events,query='',order='newest',describe=e=>e.kind){
 const terms=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
 const rows=events.filter(e=>{
  const codes=[...e.codes,...(e.affected||[])];
  const hay=[describe(e),e.kind,...codes.flatMap(k=>[k,atlas[k]?.name||''])].join(' ').toLowerCase();
  return terms.every(t=>hay.includes(t));
 });
 return order==='oldest'?rows.slice().reverse():rows;
}
function diplomacyExportText(events,formatTime,describe){
 return 'Atlas Front — Filtered diplomacy timeline\n\n'+events.map(e=>'World time '+formatTime(e.time)+'\n'+describe(e)).join('\n\n---\n\n')+'\n';
}
function canAlly(world,a,b){
  a=sovereign(world,a);b=sovereign(world,b);
  if(!a||!b||a===b)return 'Choose two different countries';
  if(allies(world,a,b))return 'Already allied';
  const A=allianceOf(world,a)||[a],B=allianceOf(world,b)||[b];
  if(A.some(x=>B.some(y=>bilateralWar(world,x,y))))return 'Make peace between the opposing countries first';
  return '';
}
function formAlliance(world,a,b){
  const why=canAlly(world,a,b);if(why)return why;
  a=sovereign(world,a);b=sovereign(world,b);
  const A=allianceOf(world,a),B=allianceOf(world,b);
  const label=customAllianceName(world,A)||customAllianceName(world,B);
  world.allianceNames??={};for(const g of [A,B])if(g)delete world.allianceNames[allianceKey(g)];
  world.alliances=(world.alliances||[]).filter(g=>g!==A&&g!==B);
  const members=[...new Set([...(A||[a]),...(B||[b])])].sort();
  world.alliances.push(members);if(label)world.allianceNames[allianceKey(members)]=label;diplomaticEvent(world,'alliance',[a,b],{affected:members.slice()});return '';
}
function leaveAlliance(world,key){
  const root=sovereign(world,key),group=allianceOf(world,root);if(!group)return 'Not in an alliance';
  const label=customAllianceName(world,group);
  world.allianceNames??={};delete world.allianceNames[allianceKey(group)];
  world.alliances=world.alliances.filter(g=>g!==group);
  const rest=group.filter(k=>k!==root);if(rest.length>1){world.alliances.push(rest);if(label)world.allianceNames[allianceKey(rest)]=label;}
  diplomaticEvent(world,'leave',[root],{affected:group.slice()});return '';
}
function normalizeAlliances(world){
  const seen=new Set(),groups=[],names={};
  for(const group of world.alliances||[]){
    const next=[...new Set(group.filter(k=>powers.includes(k)&&sovereign(world,k)===k&&!seen.has(k)))].sort();
    if(next.length>1){groups.push(next);next.forEach(k=>seen.add(k));const label=customAllianceName(world,group);if(label)names[allianceKey(next)]=label;}
  }
  world.alliances=groups;world.allianceNames=names;
  world.diplomaticEvents??=[];
}
function canStart(world,a,b){
  if(!powers.includes(a)||!powers.includes(b))return 'Choose two countries';
  if(a===b)return 'Choose a different opponent';
  if(sovereign(world,a)===sovereign(world,b))return 'Both territories belong to the same nation';
  if(allies(world,a,b))return 'Leave the alliance before declaring war';
  if(warAt(world,a)||warAt(world,b))return 'A country can join one active war at a time';
  if(civilForOwner(world,sovereign(world,a))||civilForOwner(world,sovereign(world,b)))return 'Resolve the civil war before another conflict.';
  return '';
}
// Peace-time storage uses world-map coordinates, independent of a battle's grid.
// Only living objects are stored. Never retain references to combat targets.
function storeAsset(s,asset){
  const {side,id,dx,dy,goal,...record}=asset;
  return {...record,x:s.x+asset.x/s.k,y:s.y+asset.y/s.k};
}
function emptyGarrison(){return {bases:[],units:[]}}
function savedCounts(world,key){
  const g=world.garrisons?.[sovereign(world,key)];
  return g?[g.bases.length,g.units.length]:null;
}
// Peacetime movements are abstract map animations, not geographic routing.
// Only existing fictional game pieces move. Buildings never move.
const peaceGeometry=new Map();
function territoryShapes(world,key){
  const out=[];
  for(const code of territoriesOf(world,key)){
    if(!peaceGeometry.has(code))peaceGeometry.set(code,atlas[code].shapes.map(arr=>({...bounds(arr),arr})));
    out.push(...peaceGeometry.get(code));
  }
  return out;
}
function insideShapes(shapes,x,y){
  for(const b of shapes){
    if(x<b.a||x>b.c||y<b.b||y>b.d)continue;
    let inside=false,arr=b.arr;
    for(let i=0,j=arr.length-2;i<arr.length;j=i,i+=2){
      const a=arr[i],c=arr[j],d=arr[i+1],e=arr[j+1];
      if((d>y)!==(e>y)&&x<(c-a)*(y-d)/(e-d)+a)inside=!inside;
    }
    if(inside)return true;
  }
  return false;
}
function insideTerritory(world,key,x,y){
  for(const id in world.provinceClaims||{}){
    if(!provinceContains(id,x,y))continue;
    const country=provinceRows()[id][0];
    if(!peaceGeometry.has(country))peaceGeometry.set(country,atlas[country].shapes.map(arr=>({...bounds(arr),arr})));
    if(insideShapes(peaceGeometry.get(country),x,y))return provinceOwner(world,id)===sovereign(world,key);
  }
  return insideShapes(territoryShapes(world,key),x,y);
}
function addStandingForce(world,key,type,x,y,manualSpawner=false){
  key=sovereign(world,key);
  if(!key||warAt(world,key))return 'Choose a country at peace';
  if(!Number.isInteger(type)||type<0||(type>6&&type!==9)||!insideTerritory(world,key,x,y))return 'Tap land belonging to the selected country';
  let ux=x,uy=y;
  if(type===6){
    const points=[.06,.15,.3].flatMap(r=>Array.from({length:12},(_,j)=>[x+Math.cos(j*Math.PI/6)*r,y+Math.sin(j*Math.PI/6)*r]));
    const dock=points.find(([a,b])=>waterAt(a,b));if(!dock)return 'Fleet pieces need a coastal location';
    [ux,uy]=dock;
  }
  const g=world.garrisons[key]??(world.garrisons[key]=emptyGarrison());
  if(g.bases.length>=300)return 'Standing base limit reached';
  const {side,...b}=baseAt(x,y,0,type);if(manualSpawner&&type!==4){b.manualSpawner=true;b.peaceSpawn=classes[type][7];}g.bases.push(b);
  if(type!==4)g.units.push({x:ux,y:uy,type,hp:classes[type][4],cd:0,angle:0,phase:0});
  return '';
}
// Sandbox spawner placement uses the existing game rules in both modes.
function placeGameSpawner(world,key,type,x,y){
  key=sovereign(world,key);
  if(!key||!Number.isInteger(type)||type<0||(type>6&&type!==9)||!Number.isFinite(x)||!Number.isFinite(y))return 'Choose a country and piece type';
  const s=warAt(world,key);
  if(!s)return addStandingForce(world,key,type,x,y,true);
  const side=s.codes.indexOf(key);if(side<0)return 'Country no longer belongs to this game';
  const error=assign(s,(x-s.x)*s.k,(y-s.y)*s.k,side,type);
  if(!error&&type!==4){const b=s.bases.at(-1);b.manualSpawner=true;b.peaceSpawn=classes[type][7];b.spawn=classes[type][7];}
  return error;
}
function updateGameSpawners(world,dt){
  // Only explicit sandbox spawners repeat during peace. Existing AI behavior
  // and older save data remain unchanged. Use a bounded game-object budget.
  for(const [key,g] of Object.entries(world.garrisons||{})){
    if(g.units.length>=180||!g.bases.some(b=>b.manualSpawner)||warAt(world,key))continue;
    for(const b of g.bases){
      if(g.units.length>=180)break;
      if(!b.manualSpawner||b.type===4||b.hp<=0||!classes[b.type])continue;
      b.peaceSpawn=(Number.isFinite(b.peaceSpawn)?b.peaceSpawn:classes[b.type][7])-dt;
      if(b.peaceSpawn>0)continue;
      b.peaceSpawn=classes[b.type][7];
      if(!insideTerritory(world,key,b.x,b.y))continue;
      let x=b.x,y=b.y;
      if(b.type===6){
        const point=[.06,.15,.3].flatMap(r=>Array.from({length:12},(_,j)=>[x+Math.cos(j*Math.PI/6)*r,y+Math.sin(j*Math.PI/6)*r])).find(([a,c])=>waterAt(a,c));
        if(!point)continue;
        [x,y]=point;
      }
      g.units.push({x,y,type:b.type,hp:classes[b.type][4],cd:0,angle:0,phase:0});
    }
  }
}
function issuePeaceOrder(world,key,x,y,patrol=false,source="player"){
  key=sovereign(world,key);
  if(!key||warAt(world,key))return 'Choose a country at peace';
  const g=world.garrisons[key];if(!g?.units.length)return 'Add or save mobile units first';
  const land=insideTerritory(world,key,x,y),sea=waterAt(x,y);
  if(!land&&!sea)return 'Choose your own land or open water';
  let count=0;
  for(const u of g.units){
    if(u.peaceReserve)continue;
    if(u.type===6?!sea:airType(u.type)?false:!land)continue;
    if(source!=="player"&&u.order&&(u.order.source??"player")==="player")continue;
    delete u.peaceReturn;delete u.autoHoldUntil;delete u.peaceRetryAt;delete u.peaceEdge;
    if(source==="player")u.peaceDuty=patrol?"patrol":"home";
    u.order={x,y,patrol,homeX:u.x,homeY:u.y,returning:false,source};count++;
  }
  return count? '': 'No compatible troops for this location';
}
// At peace, idle map tokens go back to an existing home marker or repeat
// a local decorative loop. This changes no battle statistics or AI decisions.
function peacePointAllowed(shapes,u,x,y){
  return u.type===6?waterAt(x,y):insideShapes(shapes,x,y);
}
function peaceSegmentAllowed(shapes,u,x,y){
  const d=Math.hypot(x-u.x,y-u.y);
  if(d<1e-9)return true;
  const n=Math.max(1,Math.min(96,Math.ceil(d/.035)));
  for(let j=1;j<=n;j++){const f=j/n;if(!peacePointAllowed(shapes,u,u.x+(x-u.x)*f,u.y+(y-u.y)*f))return false;}
  return true;
}
// Settlement cleanup for symbolic map pieces: a marker left outside its
// own valid map area has no ordinary peace loop. Rehome it at an existing
// compatible marker, or retain it in an off-map reserve until one is available.
// No battle routing, combat effects, or additional game pieces are involved.
function repairStrandedPeacePiece(world,g,u,shapes){
  const legal=peacePointAllowed(shapes,u,u.x,u.y);
  if(legal&&!u.peaceReserve)return true;
  if((u.peaceRepairAt||0)>world.time)return false;
  delete u.order;delete u.peaceRetryAt;delete u.peaceEdge;
  let home=null;
  for(const b of g.bases){
    if(b.hp<=0||b.type===4||!insideShapes(shapes,b.x,b.y))continue;
    if(u.type!==6){home=[b.x,b.y];break;}
    if(b.type!==6)continue;
    // Same decorative dock points used by ordinary fleet markers.
    for(const r of [.06,.15,.3]){
      for(let j=0;j<12;j++){
        const x=b.x+Math.cos(j*Math.PI/6)*r,y=b.y+Math.sin(j*Math.PI/6)*r;
        if(waterAt(x,y)){home=[x,y];break;}
      }
      if(home)break;
    }
    if(home)break;
  }
  if(!home){u.peaceReserve=true;u.peaceRepairAt=world.time+.5;return false;}
  [u.x,u.y]=home;delete u.peaceReserve;delete u.peaceRepairAt;
  u.peaceDuty='home';u.peaceReturn=true;
  return true;
}
function peaceHome(g,u){
  if(u.type===6)return null;
  return g.bases.find(b=>b.hp>0&&b.type!==4&&Math.hypot(b.x-u.x,b.y-u.y)<.025)||null;
}
// Choose a decorative waypoint on the current game polygon outline.
// The toy animation never evaluates opponents, terrain, equipment, or tactics.
function peaceOutlinePoint(shapes,u,index){
  if(u.type===6)return null;
  const shape=shapes.find(p=>insideShapes([p],u.x,u.y));
  if(!shape)return null;
  const points=(shape.arr.length/2)|0;
  if(points<3)return null;
  for(let i=0;i<8;i++){
    const j=2*((Math.floor(points*(i+.5)/8)+index*17)%points);
    const dx=shape.arr[j]-u.x,dy=shape.arr[j+1]-u.y,d=Math.hypot(dx,dy);
    if(d<.09)continue;
    const f=Math.max(.72,1-Math.min(.08,d*.08)/d);
    const x=u.x+dx*f,y=u.y+dy*f;
    if(peaceSegmentAllowed(shapes,u,x,y))return {x,y};
  }
  return null;
}
function peaceDuty(u,index){
  return u.peaceReturn?'home':u.peaceDuty==='home'||u.peaceDuty==='patrol'?u.peaceDuty:index%2===0?'patrol':'home';
}
function idlePeaceOrder(world,g,u,shapes,index=0){
  const duty=u.peaceDuty=peaceDuty(u,index);
  if(duty==='home'&&peaceHome(g,u))return;
  if((u.peaceRetryAt||0)>world.time)return;
  delete u.autoHoldUntil;
  if(duty==='patrol'&&!u.peaceEdge){
    const edge=peaceOutlinePoint(shapes,u,index);
    if(edge){
      u.order={...edge,patrol:false,homeX:u.x,homeY:u.y,returning:false,source:'peace-edge',
        pace:Math.max(.22,Math.min(.66,Math.hypot(edge.x-u.x,edge.y-u.y)/10))};
      return;
    }
    u.peaceEdge=true;
  }
  const home=duty==='home'&&u.type!==6?g.bases.find(b=>b.hp>0&&b.type!==4&&peaceSegmentAllowed(shapes,u,b.x,b.y)):null;
  if(home){
    u.order={x:home.x,y:home.y,patrol:false,homeX:u.x,homeY:u.y,returning:true,source:'peace-home',
      pace:Math.max(.22,Math.min(.66,Math.hypot(home.x-u.x,home.y-u.y)/10))};
    return;
  }
  // No usable home or outline marker: repeat a short local display loop.
  for(const r of [.14,.065,.025]){
    for(let n=0;n<12;n++){
      const a=(n+index*5)*Math.PI/6,x=u.x+Math.cos(a)*r,y=u.y+Math.sin(a)*r;
      if(!peaceSegmentAllowed(shapes,u,x,y))continue;
      u.order={x,y,patrol:true,homeX:u.x,homeY:u.y,returning:false,source:'peace-loop'};
      return;
    }
  }
  u.peaceRetryAt=world.time+.5;
}
function peaceDutySummary(g){
  const counts={returning:0,patrolling:0,home:0,waiting:0,reserve:0};
  if(!g)return counts;
  for(const u of g.units){
    const o=u.order;
    if(u.peaceReserve)counts.reserve++;
    else if(o?.source==='peace-home')counts.returning++;
    else if(o)counts.patrolling++;
    else if(peaceHome(g,u))counts.home++;
    else counts.waiting++;
  }
  return counts;
}
function resumePeaceDuties(world,key){
  key=sovereign(world,key);const g=world.garrisons[key];
  if(!g||warAt(world,key))return;
  const shapes=territoryShapes(world,key);
  for(let i=0;i<g.units.length;i++){
    const u=g.units[i];delete u.peaceReturn;delete u.peaceDuty;delete u.peaceEdge;delete u.peaceRetryAt;delete u.order;
    delete u.peaceRepairAt;if(repairStrandedPeacePiece(world,g,u,shapes))idlePeaceOrder(world,g,u,shapes,i);
  }
}
function stopPeaceOrders(world,key){
  key=sovereign(world,key);const g=world.garrisons[key];
  if(!g||warAt(world,key))return;
  const shapes=territoryShapes(world,key);
  for(let i=0;i<g.units.length;i++){
    const u=g.units[i];delete u.order;delete u.autoHoldUntil;delete u.peaceRetryAt;
    u.peaceReturn=true;u.peaceDuty="home";delete u.peaceEdge;delete u.peaceRepairAt;if(repairStrandedPeacePiece(world,g,u,shapes))idlePeaceOrder(world,g,u,shapes,i);
  }
}
function updatePeaceOrders(world,dt){
  for(const [key,g] of Object.entries(world.garrisons||{})){
    if(!g.units.length||warAt(world,key))continue;
    const shapes=territoryShapes(world,key);
    for(let i=0;i<g.units.length;i++){
      const u=g.units[i];
      // Migrate older automatic local loops; never replace explicit player orders.
      if(u.peaceDuty==null){
        u.peaceDuty=peaceDuty(u,i);
        if(['ai-roam','peace-loop'].includes(u.order?.source))delete u.order;
      }
      if((u.peaceReserve||!u.order)&&!repairStrandedPeacePiece(world,g,u,shapes))continue;
      if(!u.order)idlePeaceOrder(world,g,u,shapes,i);
      const o=u.order;if(!o)continue;
      const dx=o.x-u.x,dy=o.y-u.y,d=Math.hypot(dx,dy),step=(Number.isFinite(o.pace)?Math.max(.22,Math.min(.66,o.pace)):.22)*dt;
      const x=d<=step?o.x:u.x+dx/d*step,y=d<=step?o.y:u.y+dy/d*step;
      const valid=airType(u.type)||(u.type===6?waterAt(x,y):insideShapes(shapes,x,y));
      if(!valid){if(o.source==='peace-edge')u.peaceEdge=true;delete u.order;delete u.peaceRetryAt;if(repairStrandedPeacePiece(world,g,u,shapes))idlePeaceOrder(world,g,u,shapes,i);continue}
      if(d>1e-9)u.angle=Math.atan2(dy,dx);
      u.x=x;u.y=y;
      if(d<=step){
        if(!o.patrol){if(o.source==='peace-edge')u.peaceEdge=true;delete u.order;idlePeaceOrder(world,g,u,shapes,i);continue}
        [o.x,o.homeX]=[o.homeX,o.x];[o.y,o.homeY]=[o.homeY,o.y];
      }
    }
  }
}
// Deterministic, lightweight fictional national behavior. Borders determine
// diplomatic neighbors only; no real military, economic or strategic data.
function freshAI(){return {enabled:true,rng:719391,cursor:0,nextAt:1,planAt:9,plans:[],cooldowns:{}}}
function npcRand(ai){ai.rng=(Math.imul(ai.rng,1664525)+1013904223)>>>0;return ai.rng/4294967296}
function neighborSovereigns(world,key){
  const root=sovereign(world,key);
  if(!root||typeof gameNeighbors==='undefined')return [];
  return [...new Set(territoriesOf(world,root).flatMap(k=>gameNeighbors[k]||[]).map(k=>sovereign(world,k)))].filter(k=>k&&k!==root);
}
function npcLandPoint(world,key){
  const shapes=territoryShapes(world,key).sort((a,b)=>b.area-a.area),shape=shapes[0];
  if(!shape)return null;
  for(let i=0;i<16;i++){
    const x=shape.a+(shape.c-shape.a)*npcRand(world.ai),y=shape.b+(shape.d-shape.b)*npcRand(world.ai);
    if(insideShapes(shapes,x,y))return {x,y};
  }
  const [_,x,y]=atlas[key].cities[0];return insideShapes(shapes,x,y)?{x,y}:null;
}
function npcStage(world,key,other){
  const from=npcLandPoint(world,key),b=areaFor(other)[0];
  if(!from||!b)return;
  // A coarse visual staging point in the direction of another game region.
  // This is not a route solver or an optimized military location.
  const tx=(b.a+b.c)/2,ty=(b.b+b.d)/2,shapes=territoryShapes(world,key);
  let pt=from;
  for(let n=1;n<=16;n++){
    const x=from.x+(tx-from.x)*n/16,y=from.y+(ty-from.y)*n/16;
    if(!insideShapes(shapes,x,y))break;pt={x,y};
  }
  issuePeaceOrder(world,key,pt.x,pt.y,false,"ai-stage");
}
// Game-piece roaming: pick distinct, short, reachable display waypoints on
// the existing sandbox geometry. No terrain/equipment/tactical data is used.
function npcPatrol(world,key){
  const g=world.garrisons[key];if(!g?.units.length||warAt(world,key))return 0;
  const shape=territoryShapes(world,key),used=g.units.filter(u=>u.order).map(u=>u.order);
  let assigned=0;
  for(const u of g.units){
    if(assigned>=4)break;
    if(u.order||u.type===6||u.peaceReserve||u.peaceReturn||u.peaceDuty==="home")continue;
    for(let trial=0;trial<7;trial++){
      const a=npcRand(world.ai)*Math.PI*2,r=.10+npcRand(world.ai)*.42;
      const x=u.x+Math.cos(a)*r,y=u.y+Math.sin(a)*r;
      if(used.some(p=>Math.hypot(x-p.x,y-p.y)<.09))continue;
      let valid=true;
      for(let step=1;step<=6;step++){const f=step/6;if(!insideShapes(shape,u.x+(x-u.x)*f,u.y+(y-u.y)*f)){valid=false;break}}
      if(!valid)continue;
      u.peaceDuty="patrol";u.order={x,y,patrol:true,homeX:u.x,homeY:u.y,returning:false,source:"ai-roam"};
      used.push(u.order);assigned++;break;
    }
    // The normal peace loop will return unassigned pieces to home.
  }
  return assigned;
}
function npcBuild(world,key){
  world.treasuries??={};world.treasuries[key]=Math.min(MAX_CREDITS,treasury(world,key)+12);
  if(warAt(world,key))return;
  const g=world.garrisons[key];
  // All nations can develop without spawning unbounded objects.
  if((g?.bases.length||0)<7&&treasury(world,key)>=30){
    const p=npcLandPoint(world,key);
    if(p){
      const types=[0,0,1,4,2,3,5,9],type=!g?.bases.length?0:types[Math.floor(npcRand(world.ai)*types.length)];
      if(!addStandingForce(world,key,type,p.x,p.y))world.treasuries[key]-=30;
    }
  }else if(g&&g.units.length<16&&treasury(world,key)>=10&&g.bases.length){
    const bases=g.bases.filter(b=>b.type!==4&&b.type!==6);
    if(bases.length){
      const b=bases[Math.floor(npcRand(world.ai)*bases.length)];
      if(insideTerritory(world,key,b.x,b.y)){
        g.units.push({x:b.x,y:b.y,type:b.type,hp:classes[b.type][4],angle:0,cd:0,phase:0});world.treasuries[key]-=10;
      }
    }
  }
  // Peace duties are scheduled every game tick independently of country AI.
}
function npcTick(world){
  const ai=world.ai??(world.ai=freshAI());
  if(!ai.enabled||world.time<ai.nextAt)return false;
  ai.nextAt=world.time+2;
  const nations=powers.filter(k=>sovereign(world,k)===k);
  if(!nations.length)return false;
  // Bounded round-robin budget: every living nation is visited.
  for(let n=0;n<Math.min(8,nations.length);n++)npcBuild(world,nations[(ai.cursor++)%nations.length]);
  ai.cursor%=nations.length;
  let changed=false;
  ai.plans=ai.plans.filter(plan=>{
    if(sovereign(world,plan.a)!==plan.a||sovereign(world,plan.b)!==plan.b||canStart(world,plan.a,plan.b)||!neighborSovereigns(world,plan.a).includes(plan.b)){
      diplomaticEvent(world,'cancel',[plan.a,plan.b]);changed=true;return false;
    }
    if(world.time>=plan.ready&&world.wars.length<4){
      if(startConflict(world,plan.a,plan.b)){
        diplomaticEvent(world,'ai-war',[plan.a,plan.b]);changed=true;return false;
      }
    }
    return true;
  });
  if(world.time>=ai.planAt&&ai.plans.length<3&&world.wars.length<4){
    ai.planAt=world.time+12;
    const busy=new Set(ai.plans.flatMap(p=>[p.a,p.b]));
    const eligible=nations.filter(k=>!busy.has(k)&&!warAt(world,k)&&(ai.cooldowns[k]||0)<=world.time);
    // Random game diplomacy, not target scoring. Filter only by the map's
    // neighbor graph, alliance state, existing wars and cooldown.
    const pairs=eligible.flatMap(a=>neighborSovereigns(world,a).filter(b=>eligible.includes(b)&&!canStart(world,a,b)).map(b=>[a,b]));
    if(pairs.length){
      const [a,b]=pairs[Math.floor(npcRand(ai)*pairs.length)];
      ai.plans.push({a,b,start:world.time,ready:world.time+24});
      if(!world.garrisons[a]?.units.length)npcBuild(world,a);
      if(!world.garrisons[b]?.units.length)npcBuild(world,b);
      npcStage(world,a,b);diplomaticEvent(world,'justify',[a,b]);changed=true;
    }
  }
  return changed;
}
function restoreGarrison(world,s,side){
  const key=s.codes[side],g=world.garrisons[key];
  if(!g)return; // First conflict: normal starting bases for a new nation.
  // On later declarations, existing assets replace freshly seeded ones.
  s.bases=s.bases.filter(b=>b.side!==side);
  for(const kind of ['bases','units']){
    const remaining=[];
    for(const record of g[kind]){
      const x=(record.x-s.x)*s.k,y=(record.y-s.y)*s.k;
      // Keep distant assets in reserve at their exact map position.
      if(x<1||y<1||x>s.W-2||y>s.H-2){remaining.push(record);continue}
      const j=fieldIndex(s,x,y);
      if(kind==='units'&&record.peaceReserve){remaining.push(record);continue}
      if(kind==='units'&&record.type===6&&
        (s.mask[j]||!waterAt(record.x,record.y))){remaining.push(record);continue}
      const {order,peaceEdge,peaceRetryAt,...data}=record;const unit={...data,x,y,side};
      if(kind==='units'){unit.id=s.serial++;unit.dx=0;unit.dy=0}
      s[kind].push(unit);
    }
    g[kind]=remaining;
  }
}
function storeGarrisons(world,s,owners,win){
  world.garrisons??={};
  for(let side=0;side<2;side++){
    const key=owners[side],to=win>=0&&win<2?owners[win]:key;
    const src=world.garrisons[key]??emptyGarrison();
    const dest=world.garrisons[to]??(world.garrisons[to]=emptyGarrison());
    if(key!==to){
      for(const kind of ['bases','units'])dest[kind].push(...src[kind]);
      delete world.garrisons[key];
    }
    for(const kind of ['bases','units']){
      dest[kind].push(...s[kind].filter(a=>a.side===side&&a.hp>0).map(a=>storeAsset(s,a)));
    }
  }
}
function startConflict(world,a,b,density=.64){
  if(canStart(world,a,b))return null;
  const id=++world.serial,seed=4367+id*313;
  a=sovereign(world,a);b=sovereign(world,b);
  const groups=[territoriesOf(world,a),territoriesOf(world,b)];
  const s=setupFront(a,b,density,seed,235,groups);
  s.unitLimit=180;s.worldTransfers=true;
  s.id=id;s.focusSide=-1;
  beginFront(s);
  world.garrisons??={};
  restoreGarrison(world,s,0);restoreGarrison(world,s,1);
  s.original=s.bases.map(b=>({...b}));s.roads=s.naval=null;
  world.wars.push(s);diplomaticEvent(world,'war',[a,b]);
  return s;
}
function resolveConflict(world,s){
  if(!world.wars.includes(s))return;
  const win=s.mapSettlement&&!s.mapSettlement.eligible?2:s.win;
  const result={id:s.id,codes:s.codes,owners:s.codes.map(k=>sovereign(world,k)),win,units:s.serial,time:world.time,duration:s.time};
  if(s.mapSettlement)result.mapSettlement={...s.mapSettlement};
  // A local winner who has not earned a full-map result keeps neither the
  // losing country's sovereign identity nor its treasury. Transfer map
  // regions by connected settlement points instead.
  if(result.mapSettlement&&!result.mapSettlement.eligible){
    const local=result.mapSettlement.winner;
    const acquired=connectedProvinceSettlement(world,result.owners[local],result.owners[1-local],result.mapSettlement.fraction);
    result.provinceSettlement={winner:result.owners[local],loser:result.owners[1-local],regions:acquired};
  }
  storeGarrisons(world,s,result.owners,win);
  if(win>=0&&win<2&&result.owners[0]!==result.owners[1]){
    const winner=result.owners[win],loser=result.owners[1-win];
    world.treasuries??={};world.treasuries[winner]=Math.min(MAX_CREDITS,treasury(world,winner)+treasury(world,loser));delete world.treasuries[loser];
    const acquired=territoriesOf(world,loser);
    for(const k of acquired)world.owners[k]=result.owners[win];
    normalizeOwners(world);normalizeAlliances(world);world.observerNotes=observerNotes(world);
  }
  if(result.provinceSettlement?.regions.length){
    const p=result.provinceSettlement;
    diplomaticEvent(world,'province-settlement',[p.winner,p.loser],{regions:p.regions.slice()});
  }else diplomaticEvent(world,win===2?'peace':'annexation',win===2?result.codes:[result.owners[win],result.codes[1-win]]);
  if(world.ai){for(const k of result.owners)world.ai.cooldowns[k]=world.time+45;}
  world.wars.splice(world.wars.indexOf(s),1);world.reports.unshift(result);
  if(world.reports.length>48)world.reports.pop();
  return result;
}
function runWorld(world,onEnd,autonomous=false){
  world.time+=.05;updatePeaceOrders(world,.05);updateGameSpawners(world,.05);
  for(let j=world.wars.length-1;j>=0;j--){
    const s=world.wars[j];stepFront(s);
    if(s.win!==-1){const result=resolveConflict(world,s);if(onEnd)onEnd(result)}
  }
  const civil=civilTick(world),civic=tickCivic(world);
  if(!autonomous)return civil||civic;
  const change=npcTick(world),revolt=revoltTick(world);return change||revolt||civil||civic;
}
function cleanUnit({goal,...unit}){return unit}
const keepFields=['id','codes','territories','density','seed','rng','time','ticks','serial','cool','captured','kills','rally','towns','totals','nextPlan','peak','rate','unitLimit','worldTransfers'];
function packWorld(world){
  const wars=world.wars.map(s=>{
    const out=Object.fromEntries(keepFields.map(k=>[k,s[k]]));
    out.bases=s.bases.map(cleanUnit);out.units=s.units.map(cleanUnit);
    // Compact the pressure field so several wars can be resumed on mobile.
    let str='';for(let i=0;i<s.control.length;i++)if(s.mask[i])str+=String.fromCharCode(35+Math.round((1+s.control[i])*45));
    out.pressure=str;return out;
  });
  return {...world,wars};
}
function unpackWorld(data){
  const wars=data.wars.map(({pressure,...w})=>{
    const s=setupFront(...w.codes,w.density,w.seed,235,w.territories||null);
    beginFront(s);Object.assign(s,w);s.focusSide=-1;s.worldTransfers=true;
    let n=0;
    for(let i=0;i<s.control.length;i++)if(s.mask[i])s.control[i]=(pressure.charCodeAt(n++)-35)/45-1;
    if(n!==pressure.length)throw Error('Invalid pressure field');
    return s;
  });
  const world={...data,wars,owners:{...data.owners},garrisons:data.garrisons||{},treasuries:data.treasuries||{},ai:{...freshAI(),...(data.ai||{})}};
  normalizeOwners(world);normalizeAlliances(world);
  // Preserve legacy saves; if an older alias appears, merge it exactly once.
  for(const [key,g] of Object.entries(world.garrisons)){
    const root=sovereign(world,key);
    if(root&&root!==key){
      const dest=world.garrisons[root]??(world.garrisons[root]=emptyGarrison());
      for(const kind of ['bases','units'])dest[kind].push(...g[kind]);
      delete world.garrisons[key];
    }
  }
  return world;
}

// Local sandbox snapshots use the same packed format as the normal autosave.
// They never mutate the running world or share its storage key.
function checkpointPayload(world){
  return JSON.stringify({schema:1,world:packWorld(world)});
}
function checkpointInfo(raw){
  if(!raw)return null;
  try{
    const data=JSON.parse(raw),w=data.world;
    if(data.schema!==1||!w||!Number.isFinite(w.time)||w.time<0||!Array.isArray(w.wars)||!Array.isArray(w.alliances)||!w.owners)return null;
    return {time:w.time,wars:w.wars.length,alliances:w.alliances.length};
  }catch{return null}
}
function restoreCheckpoint(raw){
  if(!checkpointInfo(raw))throw Error('Checkpoint unavailable or invalid');
  return unpackWorld(JSON.parse(raw).world);
}
