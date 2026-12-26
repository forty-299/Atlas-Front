'use strict';
// A world contains independent battlefields, each attached to its geographic coordinates.
function freshWorld(){
  return {time:0,owners:Object.fromEntries(powers.map(k=>[k,k])),wars:[],reports:[],serial:0,garrisons:{}};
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
function canStart(world,a,b){
  if(!powers.includes(a)||!powers.includes(b))return 'Choose two countries';
  if(a===b)return 'Choose a different opponent';
  if(sovereign(world,a)===sovereign(world,b))return 'Both territories belong to the same nation';
  if(warAt(world,a)||warAt(world,b))return 'This territory is already fighting';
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
      const unit={...record,x,y,side};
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
  s.unitLimit=180;
  s.id=id;s.focusSide=-1;
  beginFront(s);
  world.garrisons??={};
  restoreGarrison(world,s,0);restoreGarrison(world,s,1);
  s.original=s.bases.map(b=>({...b}));s.roads=s.naval=null;
  world.wars.push(s);
  return s;
}
function resolveConflict(world,s){
  if(!world.wars.includes(s))return;
  const win=s.win;
  const result={id:s.id,codes:s.codes,owners:s.codes.map(k=>sovereign(world,k)),win,units:s.serial,time:world.time,duration:s.time};
  storeGarrisons(world,s,result.owners,win);
  if(win>=0&&win<2&&result.owners[0]!==result.owners[1]){
    const acquired=territoriesOf(world,result.owners[1-win]);
    for(const k of acquired)world.owners[k]=result.owners[win];
    normalizeOwners(world);
  }
  world.wars.splice(world.wars.indexOf(s),1);world.reports.unshift(result);
  if(world.reports.length>48)world.reports.pop();
  return result;
}
function runWorld(world,onEnd){
  world.time+=.05;
  for(let j=world.wars.length-1;j>=0;j--){
    const s=world.wars[j];stepFront(s);
    if(s.win!==-1){const result=resolveConflict(world,s);if(onEnd)onEnd(result)}
  }
}
function cleanUnit({goal,...unit}){return unit}
const keepFields=['id','codes','territories','density','seed','rng','time','ticks','serial','cool','captured','kills','rally','towns','totals','nextPlan','peak','rate','unitLimit'];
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
    beginFront(s);Object.assign(s,w);s.focusSide=-1;
    let n=0;
    for(let i=0;i<s.control.length;i++)if(s.mask[i])s.control[i]=(pressure.charCodeAt(n++)-35)/45-1;
    if(n!==pressure.length)throw Error('Invalid pressure field');
    return s;
  });
  const world={...data,wars,owners:{...data.owners},garrisons:data.garrisons||{}};
  normalizeOwners(world);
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
