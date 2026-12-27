'use strict';
// These are additional recruiting centers used on the live map.
const extraCities={
  PK:[['Multan',71.47,30.2],['Peshawar',71.58,34.01],['Hyderabad',68.36,25.38],['Sukkur',68.85,27.71],['Gwadar',62.33,25.13,1]],
  IN:[['Jaipur',75.79,26.92],['Amritsar',74.87,31.63],['Jodhpur',73.02,26.24],['Lucknow',80.94,26.85],['Pune',73.86,18.52],['Bhopal',77.41,23.26],['Surat',72.83,21.17,1],['Nagpur',79.09,21.15]],
  FR:[['Toulouse',1.44,43.6],['Nantes',-1.55,47.22,1],['Dijon',5.04,47.32]],
  DE:[['Hanover',9.73,52.37],['Nuremberg',11.08,49.45],['Kiel',10.12,54.32,1]],
  US:[['Dallas',-96.8,32.78],['Detroit',-83.05,42.33],['Boston',-71.06,42.36,1],['Phoenix',-112.07,33.45],['Minneapolis',-93.26,44.98],['Portland',-122.67,45.52,1]],
  CA:[['Calgary',-114.07,51.05],['Québec',-71.21,46.81],['Victoria',-123.36,48.43,1]],
  GB:[['Cardiff',-3.18,51.48,1],['Leeds',-1.55,53.8],['Glasgow',-4.25,55.86,1]]
};
const names=['Infantry','Armor','Fighter','Artillery','Fort','Rockets','Fleet','Rally','Airstrike'];
function waterAt(lon,y){
  const row=coast[Math.floor((90-degrees(y))*10)]||[];
  const col=Math.floor((180+lon)*10);let a=0,b=row.length;
  while(a<b){const m=(a+b)>>1;if(row[m]<=col)a=m+1;else b=m}
  return !(a%2);
}
function nearCell(s,x,y,match,r=6){
  let best=Infinity,point=null;
  for(let j=Math.round(y)-r;j<=Math.round(y)+r;j++){
    if(j<1||j>=s.H-1)continue;
    for(let i=Math.round(x)-r;i<=Math.round(x)+r;i++){
      if(i<1||i>=s.W-1)continue;
      let d=(x-i)**2+(y-j)**2;
      if(d>=best||d>r*r||!match(j*s.W+i))continue;
      point={x:i,y:j};best=d;
    }
  }
  return point;
}
function launchSite(s,x,y){
  return nearCell(s,x,y,j=>!s.mask[j]&&waterAt(s.x+(j%s.W)/s.k,s.y+(j/s.W|0)/s.k),7);
}
function citiesOf(s){
  const towns=[];
  (s.territories||s.codes.map(key=>[key])).forEach((keys,side)=>keys.forEach(key=>{
    const locs=[...atlas[key].cities,...(extraCities[key]||[]).map(([n,x,y,p])=>[n,x,project(y),p])];
    locs.forEach(([name,lon,y,port],i)=>{
      const here=nearCell(s,(lon-s.x)*s.k,(y-s.y)*s.k,j=>s.mask[j]===(side?-1:1),i?5:12);
      if(!here||towns.some(t=>square(t,here)<1))return;
      towns.push({...here,name,port,capital:i===0&&key===s.codes[side],side,home:side,type:0,progress:0,spawn:3+towns.length%5});
    });
  }));
  return towns;
}
function resetOps(s){
  s.towns=citiesOf(s);s.rally=[null,null];s.cool=[0,0];s.alerts=[];s.captured=[0,0];s.kills=[0,0];s.peak=0;s.nextPlan=9;
  s.totals=[0,0];s.focusSide=s.focusSide??0;s.level=s.level??1;
}
function possible(s,x,y,side,type){
  if(s.win>=0)return 'Battle over';
  const i=fieldIndex(s,x,y),p={x,y};
  if(i<0)return 'Choose a spot in the battle area';
  if(type===7)return '';
  if(type===8){
    if(s.cool[side]>0)return 'Air support ready in '+Math.ceil(s.cool[side])+'s';
    if(![...s.bases,...s.towns].some(b=>b.side===side&&square(b,p)<95**2))return 'Out of range · strike closer to your territory';
    return '';
  }
  if(!s.mask[i]||s.control[i]*(side?-1:1)<.22)return 'Deploy inside your territory';
  if(s.bases.some(b=>square(b,p)<9))return 'Leave space between bases';
  if(type===6&&!launchSite(s,x,y))return 'Fleets need a coastal base';
  if(s.bases.length>=300)return 'Base limit reached';
  return '';
}
function assign(s,x,y,side,type){
  const error=possible(s,x,y,side,type);if(error)return error;
  if(type===7){s.rally[side]={x,y,end:s.time+16};return ''}
  if(type===8){
    s.cool[side]=16;
    const src=s.bases.filter(b=>b.side===side).sort((a,b)=>square(a,{x,y})-square(b,{x,y}))[0];
    if(src)s.shots.push({x:src.x,y:src.y,tx:x,ty:y,side,ttl:1.1,heavy:true,raid:true});
    for(let a of [...s.bases,...s.units])if(a.side!==side&&!airbornePiece(a)&&square(a,{x,y})<15**2)a.hp-=a.isBase?19:24;
    return '';
  }
  let base=baseAt(x,y,side,type);s.bases.push(base);s.roads=null;
  if(type!==4)newUnit(s,base);
  return '';
}
// Player convenience only: choose the nearest legal game-grid placement.
// Keep the exact same rules as a manually placed base.
function quickDeploy(s,side,type,x,y){
  if(!Number.isInteger(type)||type<0||(type>6&&type!==9))return {error:'Choose a unit'};
  if(s.win>=0)return {error:'Battle over'};
  if(s.bases.length>=300)return {error:'Base limit reached'};
  const sign=side?-1:1;
  let best=Infinity,point=null;
  for(const cells of s.land){
    for(const i of cells){
      if(s.control[i]*sign<.22)continue;
      const u=i%s.W,v=(i/s.W)|0,d=(u-x)**2+(v-y)**2;
      if(d>=best||possible(s,u,v,side,type))continue;
      point={x:u,y:v};best=d;
    }
  }
  if(!point)return {error:type===6?'No available friendly coastal site':'No free friendly land for deployment'};
  const error=assign(s,point.x,point.y,side,type);
  return error?{error}:{error:'',point};
}
function commandAI(s,team){
  const other=1-team,my=s.bases.filter(b=>b.side===team),enemy=s.bases.filter(b=>b.side===other);
  if(!my.length||!enemy.length)return;
  const front=enemy.reduce((best,v)=>{
    const d=Math.min(...my.map(b=>square(b,v)));
    return d<best.d?{v,d}:best;
  },{d:Infinity}).v;
  if(s.level>0&&randomFront(s)<.36*s.level)assign(s,front.x,front.y,team,8);
  const b=my.reduce((b,v)=>square(v,front)<square(b,front)?v:b);
  for(let k=0;k<12;k++){
    const x=b.x+randomFront(s)*20-10,y=b.y+randomFront(s)*20-10;
    const type=[0,1,2,3,4,5][Math.floor(randomFront(s)*6)];
    if(!assign(s,x,y,team,type))break;
  }
}
function updateOperations(s,dt){
  const parts=[0,0];
  for(const u of s.units)parts[u.side]++;
  s.totals=parts;s.peak=Math.max(s.peak,s.units.length);
  for(let side=0;side<2;side++){
    s.cool[side]=Math.max(0,s.cool[side]-dt);
    if(s.rally[side]?.end<=s.time)s.rally[side]=null;
  }
  if(s.focusSide>=0&&s.time>s.nextPlan){
    commandAI(s,1-s.focusSide);s.nextPlan=s.time+[17,11,7][s.level];
  }
  for(let town of s.towns){
    const i=fieldIndex(s,town.x,town.y);
    const over=s.control[i]*(town.side?-1:1)<-.28;
    town.progress=clamp(town.progress+(over?dt:-dt*1.8),0,2.5);
    if(town.progress>=2.49){
      town.progress=0;town.side=1-town.side;town.spawn=2.5;
      s.captured[town.side]++;
      s.alerts.push({x:town.x,y:town.y,side:town.side,text:town.name+' captured',end:s.time+3});
    }
    town.spawn-=dt;
    if(!over&&town.spawn<=0&&parts[town.side]<(s.unitLimit||295)){
      newUnit(s,town);parts[town.side]++;town.spawn=(town.capital?6:12)/s.rate;
    }
  }
  s.alerts=s.alerts.filter(e=>e.end>s.time);
  return parts;
}
// Ships follow a sea distance field to shore bombardment positions.
function seaRoad(s,foes){
  if(!s.sea){
    s.sea=new Uint8Array(s.mask.length);
    for(let i=s.W+1;i<s.mask.length-s.W;i++){
      if(i%s.W>0&&i%s.W<s.W-1&&!s.mask[i]&&waterAt(s.x+(i%s.W)/s.k,s.y+(i/s.W|0)/s.k))s.sea[i]=1;
    }
  }
  const field=new Int16Array(s.mask.length).fill(-1),q=new Int32Array(s.mask.length);
  let head=0,tail=0;
  for(const v of foes){
    const dock=nearCell(s,v.x,v.y,i=>s.sea[i],19);if(!dock)continue;
    const i=fieldIndex(s,dock.x,dock.y);if(field[i]>=0)continue;
    field[i]=0;q[tail++]=i;
  }
  const off=[-s.W,-1,1,s.W,-s.W-1,-s.W+1,s.W-1,s.W+1];
  while(head<tail){
    let i=q[head++];for(let d of off)if(s.sea[i+d]&&field[i+d]<0){field[i+d]=field[i]+1;q[tail++]=i+d}
  }
  return field;
}
function sail(s,u,tx,ty){
  const i=fieldIndex(s,u.x,u.y),w=s.W,road=s.naval[u.side];
  let best=Infinity,dest;
  for(let d of [-w-1,-w,-w+1,-1,1,w-1,w,w+1]){
    const j=i+d;if(!s.sea[j])continue;
    const v=road[j]<0?1e3:road[j];
    const next=v*3-tx*(j%w-u.x)-ty*((j/w|0)-u.y);
    if(next<best){best=next;dest=j}
  }
  if(!dest)return [0,0];
  const x=dest%w-u.x,y=(dest/w|0)-u.y,l=Math.hypot(x,y)||1;
  return [x/l,y/l];
}
