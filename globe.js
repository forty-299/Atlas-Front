'use strict';
// A world contains independent battlefields, each attached to its geographic coordinates.
function freshWorld(){
  return {time:0,owners:Object.fromEntries(powers.map(k=>[k,k])),wars:[],reports:[],serial:0,garrisons:{},alliances:[],diplomaticEvents:[],treasuries:{},ai:freshAI()};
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
}
const territoriesOf=(world,key)=>{const root=sovereign(world,key);return root?powers.filter(k=>sovereign(world,k)===root):[]};
const warTerritories=s=>s.territories?s.territories.flat():s.codes;
const warAt=(world,key)=>{const root=sovereign(world,key);return root?world.wars.find(b=>warTerritories(b).includes(key)||b.codes.some(k=>sovereign(world,k)===root)):undefined};
// Fictional diplomatic blocs: each sovereign may belong to one alliance.
function allianceOf(world,key){
  const root=sovereign(world,key);return root?(world.alliances||[]).find(g=>g.includes(root)):undefined;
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
function setTreasury(world,key,value){
  const root=sovereign(world,key),amount=Number(value);
  if(!root||value===''||!Number.isFinite(amount)||amount<0||amount>MAX_CREDITS)return 'Enter a balance from 0 to 1 trillion credits';
  world.treasuries??={};world.treasuries[root]=Math.round(amount);
  diplomaticEvent(world,'money',[root]);return '';
}
function diplomaticEvent(world,kind,codes){
  world.diplomaticEvents??=[];
  world.diplomaticEvents.unshift({kind,codes:[...codes],time:world.time});
  if(world.diplomaticEvents.length>96)world.diplomaticEvents.length=96;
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
  world.alliances=(world.alliances||[]).filter(g=>g!==A&&g!==B);
  const members=[...new Set([...(A||[a]),...(B||[b])])].sort();
  world.alliances.push(members);diplomaticEvent(world,'alliance',[a,b]);return '';
}
function leaveAlliance(world,key){
  const root=sovereign(world,key),group=allianceOf(world,root);if(!group)return 'Not in an alliance';
  world.alliances=world.alliances.filter(g=>g!==group);
  const rest=group.filter(k=>k!==root);if(rest.length>1)world.alliances.push(rest);
  diplomaticEvent(world,'leave',[root]);return '';
}
function normalizeAlliances(world){
  const seen=new Set(),groups=[];
  for(const group of world.alliances||[]){
    const next=[...new Set(group.filter(k=>powers.includes(k)&&sovereign(world,k)===k&&!seen.has(k)))].sort();
    if(next.length>1){groups.push(next);next.forEach(k=>seen.add(k))}
  }
  world.alliances=groups;
  world.diplomaticEvents??=[];
}
function canStart(world,a,b){
  if(!powers.includes(a)||!powers.includes(b))return 'Choose two countries';
  if(a===b)return 'Choose a different opponent';
  if(sovereign(world,a)===sovereign(world,b))return 'Both territories belong to the same nation';
  if(allies(world,a,b))return 'Leave the alliance before declaring war';
  if(warAt(world,a)||warAt(world,b))return 'A country can join one active war at a time';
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
function insideTerritory(world,key,x,y){return insideShapes(territoryShapes(world,key),x,y)}
function addStandingForce(world,key,type,x,y){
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
  const {side,...b}=baseAt(x,y,0,type);g.bases.push(b);
  if(type!==4)g.units.push({x:ux,y:uy,type,hp:classes[type][4],cd:0,angle:0,phase:0});
  return '';
}
function issuePeaceOrder(world,key,x,y,patrol=false){
  key=sovereign(world,key);
  if(!key||warAt(world,key))return 'Choose a country at peace';
  const g=world.garrisons[key];if(!g?.units.length)return 'Add or save mobile units first';
  const land=insideTerritory(world,key,x,y),sea=waterAt(x,y);
  if(!land&&!sea)return 'Choose your own land or open water';
  let count=0;
  for(const u of g.units){
    if(u.type===6?!sea:!land)continue;
    u.order={x,y,patrol,homeX:u.x,homeY:u.y,returning:false};count++;
  }
  return count? '': 'No compatible troops for this location';
}
function stopPeaceOrders(world,key){
  for(const u of world.garrisons[sovereign(world,key)]?.units||[])delete u.order;
}
function updatePeaceOrders(world,dt){
  for(const [key,g] of Object.entries(world.garrisons||{})){
    if(!g.units.some(u=>u.order)||warAt(world,key))continue;
    const shapes=territoryShapes(world,key);
    for(const u of g.units){
      const o=u.order;if(!o)continue;
      const dx=o.x-u.x,dy=o.y-u.y,d=Math.hypot(dx,dy),step=.22*dt;
      if(d<=step){
        u.x=o.x;u.y=o.y;
        if(!o.patrol){delete u.order;continue}
        [o.x,o.homeX]=[o.homeX,o.x];[o.y,o.homeY]=[o.homeY,o.y];continue;
      }
      const x=u.x+dx/d*step,y=u.y+dy/d*step;
      // Stop at an incompatible map tile rather than teleport through it.
      const valid=u.type===6?waterAt(x,y):insideShapes(shapes,x,y);
      if(!valid){delete u.order;continue}
      u.angle=Math.atan2(dy,dx);u.x=x;u.y=y;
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
  issuePeaceOrder(world,key,pt.x,pt.y,false);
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
  }else if(g&&g.units.length&&npcRand(world.ai)<.1&&!g.units.some(u=>u.order)){
    const p=npcLandPoint(world,key);if(p)issuePeaceOrder(world,key,p.x,p.y,true);
  }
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
      if(kind==='units'&&record.type===6&&
        (s.mask[j]||!waterAt(record.x,record.y))){remaining.push(record);continue}
      const {order,...data}=record;const unit={...data,x,y,side};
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
  const win=s.win;
  const result={id:s.id,codes:s.codes,owners:s.codes.map(k=>sovereign(world,k)),win,units:s.serial,time:world.time,duration:s.time};
  storeGarrisons(world,s,result.owners,win);
  if(win>=0&&win<2&&result.owners[0]!==result.owners[1]){
    const winner=result.owners[win],loser=result.owners[1-win];
    world.treasuries??={};world.treasuries[winner]=Math.min(MAX_CREDITS,treasury(world,winner)+treasury(world,loser));delete world.treasuries[loser];
    const acquired=territoriesOf(world,loser);
    for(const k of acquired)world.owners[k]=result.owners[win];
    normalizeOwners(world);normalizeAlliances(world);
  }
  diplomaticEvent(world,win===2?'peace':'annexation',win===2?result.codes:[result.owners[win],result.codes[1-win]]);
  if(world.ai){for(const k of result.owners)world.ai.cooldowns[k]=world.time+45;}
  world.wars.splice(world.wars.indexOf(s),1);world.reports.unshift(result);
  if(world.reports.length>48)world.reports.pop();
  return result;
}
function runWorld(world,onEnd,autonomous=false){
  world.time+=.05;updatePeaceOrders(world,.05);
  for(let j=world.wars.length-1;j>=0;j--){
    const s=world.wars[j];stepFront(s);
    if(s.win!==-1){const result=resolveConflict(world,s);if(onEnd)onEnd(result)}
  }
  return autonomous?npcTick(world):false;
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
