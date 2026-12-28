'use strict';
// All positions use a square regional grid. Its mask comes from the two nations' vectors.
const classes=[
  // name, sides, run, range, health, damage, reload, spawn period, pressure
  ['Infantry',0,4.5,6.2,15,5,.78,7,1],
  ['Armor',4,3.5,8,34,10,1.15,12,1.7],
  ['Fighter',3,10.4,7,10,6,.73,13,.1],
  ['Artillery',-4,3.1,15,10,12,2.2,13,.55],
  ['Fort',6,0,11,85,9,1.12,0,1.6],
  ['Rockets',5,3,19,9,16,3.15,17,.45],
  ['Fleet',6,5.4,21,47,13,1.65,18,.38],
  null,null,
  ['Bomber',3,7,8,20,8,1.6,15,.1]
];
const airType=type=>type===2||type===9;
// Arcade piece layers: ground pieces and stationary bases cannot interact
// with airborne pieces; only the mobile fighter class can damage them.
const airbornePiece=p=>!!p&&!p.isBase&&airType(p.type);
const pieceCanInteract=(a,b)=>!!b&&b.hp>0&&(!airbornePiece(b)||(!a.isBase&&a.type===2));
const samePieceLayer=(a,b)=>airbornePiece(a)===airbornePiece(b);
const square=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
function bounds(arr){
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  for(let i=0;i<arr.length;i+=2){a=Math.min(a,arr[i]);b=Math.min(b,arr[i+1]);c=Math.max(c,arr[i]);d=Math.max(d,arr[i+1])}
  return {a,b,c,d,area:(d-b)*(c-a)};
}
function areaFor(key){
  let shapes=atlas[key].shapes.map(arr=>({...bounds(arr),arr})).sort((p,q)=>q.area-p.area);
  let sites=atlas[key].cities;
  const selected=shapes.filter((r,i)=>!i||sites.some(([_,x,y])=>x>=r.a-.35&&x<=r.c+.35&&y>=r.b-.35&&y<=r.d+.35));
  return selected;
}
function field(blue,red,res=308,territories=null){
  const codes=[blue,red],groups=territories||codes.map(k=>[k]);
  const selected=groups.flat().flatMap(areaFor);
  const lowX=Math.min(...selected.map(s=>s.a)),lowY=Math.min(...selected.map(s=>s.b));
  const dx=Math.max(...selected.map(s=>s.c))-lowX,dy=Math.max(...selected.map(s=>s.d))-lowY;
  const k=res/Math.max(dx,dy,.75),x=lowX-4/k,y=lowY-4/k;
  const W=Math.ceil(dx*k)+9,H=Math.ceil(dy*k)+9,N=W*H;
  const mask=new Int8Array(N),land=[[],[]];
  function fill(arr,sign){
    let rows=[];
    for(let i=0,j=arr.length-2;i<arr.length;j=i,i+=2){
      const ax=(arr[i]-x)*k,ay=(arr[i+1]-y)*k,bx=(arr[j]-x)*k,by=(arr[j+1]-y)*k;
      for(let line=Math.max(2,Math.ceil(Math.min(ay,by)));line<Math.min(H-2,Math.max(ay,by));line++){
        (rows[line]??=[]).push(ax+(line-ay)*(bx-ax)/(by-ay));
      }
    }
    rows.forEach((xs,line)=>{
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2){
        for(let col=Math.max(2,Math.ceil(xs[i]));col<Math.min(W-2,xs[i+1]);col++)mask[line*W+col]=sign;
      }
    });
  }
  groups.forEach((keys,side)=>keys.forEach(key=>atlas[key].shapes.forEach(arr=>fill(arr,side?-1:1))));
  for(let side=0;side<2;side++){
    let sign=side?-1:1;
    if(!mask.includes(sign)){
      const [_,cx,cy]=atlas[codes[side]].cities[0];
      let j=clamp(Math.round((cy-y)*k),2,H-3)*W+clamp(Math.round((cx-x)*k),2,W-3);
      if(mask[j]&&land[side].length===0){
        const alt=[j+1,j-1,j+W,j-W].find(u=>!mask[u]&&u%W>0&&u%W<W-1);
        if(alt!==undefined)j=alt;
      }
      mask[j]=sign;
    }
  }
  for(let i=0;i<N;i++)if(mask[i])land[mask[i]===1?0:1].push(i);
  return {codes,W,H,k,x,y,mask,land,...(territories?{territories:groups.map(a=>a.slice())}:{})};
}
function setupFront(blue='IN',red='PK',density=1,seed=6401,res=308,territories=null){
  const f=field(blue,red,res,territories);
  const s={...f,rng:seed,seed,density,bases:[],units:[],shots:[],time:0,ticks:0,win:-1,version:0,
    control:Float32Array.from(f.mask),press:new Float32Array(f.mask.length),serial:0,original:[],rate:1};
  resetOps(s);seedBases(s);
  return s;
}
function randomFront(s){s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;return s.rng/4294967296}
function baseAt(x,y,side,type=0){
  return {x,y,side,type,hp:type===4?85:25,spawn:0,cd:0,isBase:true};
}
function seedBases(s){
  s.bases=[];s.rng=s.seed;
  let max=Math.max(...s.land.map(v=>v.length));
  for(let side=0;side<2;side++){
    const land=s.land[side],count=Math.min(land.length,Math.round(s.density*(27+34*Math.sqrt(land.length/max))));
    if(!count)continue;
    for(let i=0;i<count;i++){
      let best=null,score=-1;
      for(let n=0;n<20;n++){
        const p=land[Math.floor(randomFront(s)*land.length)],point={x:p%s.W,y:p/s.W|0};
        let d=1e8;
        for(const b of s.bases)if(b.side===side)d=Math.min(d,square(point,b));
        if(d>score){best=point;score=d}
      }
      if(score<8)break;
      const roll=randomFront(s),type=roll<.63?0:roll<.75?1:roll<.82?2:roll<.9?3:roll<.97?4:5;
      if(s.towns.some(t=>square(t,best)<15)&&i>2)continue;
      s.bases.push(baseAt(best.x,best.y,side,type));
    }
  }
}
function fieldIndex(s,x,y){
  const i=Math.round(x),j=Math.round(y);
  return i>=0&&i<s.W&&j>=0&&j<s.H?j*s.W+i:-1;
}
// Pure geometry, independent of unit class or objective. A diagonal step
// may not squeeze through a blocked map corner.
function passableStep(s,x,y,nx,ny){
  const start=fieldIndex(s,x,y),end=fieldIndex(s,nx,ny);
  if(end<0||!s.mask[end])return false;
  if(start<0||!s.mask[start])return true;
  const a=Math.round(x),b=Math.round(y),c=Math.round(nx),d=Math.round(ny);
  return (a===c||b===d)||!!(s.mask[fieldIndex(s,c,b)]&&s.mask[fieldIndex(s,a,d)]);
}
function boundaryStep(s,u,nx,ny,fx,fy){
  if(passableStep(s,u.x,u.y,nx,ny))return {x:nx,y:ny,corrected:false};
  if(passableStep(s,u.x,u.y,fx,fy))return {x:fx,y:fy,corrected:true};
  return {x:u.x,y:u.y,corrected:true};
}
function beginFront(s){
  resetOps(s);s.naval=null;s.original=s.bases.map(b=>({...b}));s.units=[];s.shots=[];s.win=-1;
  s.control.set(s.mask);s.roads=null;s.rng=s.seed;s.time=0;s.ticks=0;s.serial=0;s.version++;
  for(let b of s.bases){b.spawn=.04+.64*randomFront(s);b.cd=0}
}
function newUnit(s,b){
  const type=b.type,theta=randomFront(s)*Math.PI*2;
  const p=type===6?launchSite(s,b.x,b.y):b;if(!p)return;
  s.units.push({x:p.x,y:p.y,side:b.side,type,hp:classes[type][4],cd:.3,angle:theta,phase:theta,id:s.serial++,dx:0,dy:0});
}
function spread(s){
  const {W,H,control,mask,press}=s;
  press.fill(0);
  function add(a,r,p){
    let x1=Math.max(1,Math.floor(a.x-r)),x2=Math.min(W-2,Math.ceil(a.x+r)),y1=Math.max(1,Math.floor(a.y-r)),y2=Math.min(H-2,Math.ceil(a.y+r));
    if(a.side)p=-p;
    for(let y=y1;y<=y2;y++){
      let val=r*r-(y-a.y)**2;
      for(let x=x1;x<=x2;x++){
        let d=val-(x-a.x)**2;
        if(d>0)press[y*W+x]+=p*d/(r*r);
      }
    }
  }
  for(const u of s.units)if(u.hp>0)add(u,8,classes[u.type][8]);
  for(const b of s.bases)add(b,b.type===4?8:4,b.type===4?1.5:.7);
  for(let i=W;i<control.length-W;i++)if(mask[i]){
    const old=control[i];
    let sum=0,n=0;
    if(mask[i-1]){n++;sum+=control[i-1]}
    if(mask[i+1]){n++;sum+=control[i+1]}
    if(mask[i-W]){n++;sum+=control[i-W]}
    if(mask[i+W]){n++;sum+=control[i+W]}
    control[i]=clamp(old+.085*(sum-n*old)+.22*press[i],-1,1);
  }
  s.version++;
}
// Abstract sandbox transport slots. No real vehicle capacities or route data.
// Small groups can still transfer without a transport game piece, but other
// pieces wait for a slot; ships and aircraft increase the abstract limit.
function transferStats(s){
  const used=[0,0],limit=[2,2];
  for(const u of s.units){
    if(u.hp<=0)continue;
    if(u.type===6||airType(u.type))limit[u.side]+=2;
    else if(!s.mask[fieldIndex(s,u.x,u.y)])used[u.side]++;
  }
  return {used,limit};
}
function allowGameTransfer(s,u,nx,ny,slots){
  if(!slots||u.type===6||airType(u.type))return true;
  const from=!!s.mask[fieldIndex(s,u.x,u.y)],to=!!s.mask[fieldIndex(s,nx,ny)];
  if(from&&!to){
    if(slots.used[u.side]>=slots.limit[u.side])return false;
    slots.used[u.side]++;
  }else if(!from&&to)slots.used[u.side]=Math.max(0,slots.used[u.side]-1);
  return true;
}
// World-map ownership changes require substantial coverage of the opposing
// original game color. A local match win alone is not national surrender.
// This is a fictional board-game rule; no real-world power data is used.
function worldMapSettlement(mask,control,winner){
  if(winner!==0&&winner!==1)return null;
  const own=winner===0?1:-1,other=-own;
  let ownCells=0,otherCells=0,captured=0;
  for(let i=0;i<mask.length;i++){
    if(mask[i]===own)ownCells++;
    else if(mask[i]===other){otherCells++;if(control[i]*own>=.5)captured++;}
  }
  const ratio=otherCells/Math.max(1,ownCells);
  const required=ratio>=8?.90:ratio>=3?.82:.72;
  const fraction=otherCells?captured/otherCells:0;
  return {winner,fraction,required,eligible:otherCells>0&&ratio<3&&fraction>=Math.max(required,.99),limitedSettlement:ratio>=3};
}
function stepFront(s){
  if(s.win>=0)return;
  const dt=.05;
  s.time=(++s.ticks)*dt;
  const parts=updateOperations(s,dt);
  for(const b of s.bases){
    b.spawn-=dt;
    if(b.type!==4&&b.spawn<=0&&parts[b.side]<(s.unitLimit||295)){
      newUnit(s,b);parts[b.side]++;b.spawn=classes[b.type][7]*(.85+randomFront(s)*.3)/s.rate;
    }
  }
  for(const shot of s.shots)shot.ttl-=dt;
  s.shots=s.shots.filter(o=>o.ttl>0);
  const teams=[[],[]],home=[[],[]],buckets=new Map();
  for(const u of s.units){
    teams[u.side].push(u);
    const bin=(u.y/4|0)*256+(u.x/4|0);
    if(!buckets.has(bin))buckets.set(bin,[]);
    buckets.get(bin).push(u);
  }
  for(const b of s.bases)home[b.side].push(b);
  if(s.units.some(u=>u.type===6)&&(!s.naval||s.ticks%60===0))s.naval=[seaRoad(s,home[1]),seaRoad(s,home[0])];
  if(!s.roads||s.ticks%30===0){
    s.roads=[roadMap(s,home[1]),roadMap(s,home[0])];
  }
  const transfer=s.worldTransfers?transferStats(s):null;
  for(const side of [0,1]){
    const foes=teams[1-side],enemy=home[1-side];
    const active=teams[side].concat(home[side].filter(b=>b.type===4));
    for(const u of active){
      if(u.hp<=0)continue;
      const spec=classes[u.type],range=spec[3];u.cd-=dt;
      const rally=s.rally[side];
      if(!pieceCanInteract(u,u.goal)||(u.id+s.ticks)%5===0||u.isBase){
        let best=Infinity,goal=null;
        for(const b of enemy){
          if(!pieceCanInteract(u,b))continue;
          let d=square(b,u);
          if(rally&&!u.isBase&&u.type!==6&&d>range**2)d+=square(rally,b)*2.7;
          if(d<best){best=d;goal=b}
        }
        let attention=Math.min(best*1.17,(range+9)**2);
        for(const v of foes){
          if(!pieceCanInteract(u,v))continue;
          const d=square(v,u);
          if(d<attention){attention=d;goal=v}
        }
        u.goal=goal;
      }
      const target=u.goal;if(!target)continue;
      const d=Math.sqrt(square(u,target))||.001;
      let tx=(target.x-u.x)/d,ty=(target.y-u.y)/d;
      const road=s.roads[side];
      if(d>range&&u.type===6)[tx,ty]=sail(s,u,tx,ty);
      else if(d>range)[tx,ty]=steer(s,u,tx,ty,road);
      u.angle=Math.atan2(ty,tx);
      if(d<range&&u.cd<=0&&pieceCanInteract(u,target)){
        u.cd=spec[6]*(.8+randomFront(s)*.4);
        target.hp-=spec[5];
        s.shots.push({x:u.x,y:u.y,tx:target.x,ty:target.y,side,ttl:.23,heavy:u.type>0});
      }
      if(u.isBase)continue;
      if(s.ticks%3===u.id%3){
        const bx=u.x/4|0,by=u.y/4|0;
        let sx=0,sy=0;
        for(let j=by-1;j<=by+1;j++)for(let i=bx-1;i<=bx+1;i++){
          const near=buckets.get(j*256+i);if(!near)continue;
          for(let v of near){
            if(v===u||v.side!==side||!samePieceLayer(u,v))continue;
            const ds=square(v,u);
            if(ds>13)continue;
            const sep=(3.6-Math.sqrt(ds))/(Math.sqrt(ds)+.03);
            sx+=sep*(u.x-v.x);sy+=sep*(u.y-v.y);
          }
        }
        u.dx=sx;u.dy=sy;
      }
      const sway=.17*Math.sin(u.phase+s.time*.91);
      const speed=spec[2]*(d<range*.76?0:1)*(s.mask[fieldIndex(s,u.x,u.y)]||airType(u.type)?1:1.7);
      let vx=speed*(tx-ty*sway)+(u.dx||0)*1.75,vy=speed*(ty+tx*sway)+(u.dy||0)*1.75;
      let norm=Math.max(1,Math.hypot(vx,vy)/(spec[2]*1.65));
      const nx=clamp(u.x+dt*vx/norm,1,s.W-2),ny=clamp(u.y+dt*vy/norm,1,s.H-2);
      if(u.type===6){if(s.sea[fieldIndex(s,nx,ny)]){u.x=nx;u.y=ny}}
      else if(airType(u.type)||road[fieldIndex(s,u.x,u.y)]<0){if(allowGameTransfer(s,u,nx,ny,transfer)){u.x=nx;u.y=ny}}
      else {
        // Generic map-piece collision: don't turn a blocked two-axis step
        // into an unrelated slide along the edge. Drop decorative sway and
        // crowd displacement first, preserving the existing movement vector.
        const fallbackX=clamp(u.x+dt*speed*tx,1,s.W-2);
        const fallbackY=clamp(u.y+dt*speed*ty,1,s.H-2);
        const next=boundaryStep(s,u,nx,ny,fallbackX,fallbackY);
        u.x=next.x;u.y=next.y;
        if(next.corrected){u.dx=0;u.dy=0;}
      }
    }
  }
  s.units=s.units.filter(a=>{if(a.hp<=0)s.kills[1-a.side]++;return a.hp>0});
  const lost=s.bases.filter(a=>a.hp<=0);
  if(lost.length){
    s.roads=s.naval=null;
    s.bases=s.bases.filter(a=>a.hp>0);
    for(let a of lost){
      s.shots.push({x:a.x,y:a.y,tx:a.x,ty:a.y,side:1-a.side,ttl:.44,heavy:true});
      for(let j=-9;j<=9;j++)for(let i=-9;i<=9;i++){
        const t=fieldIndex(s,a.x+i,a.y+j);if(s.mask[t]&&j*j+i*i<81)s.control[t]=a.side?1:-1;
      }
    }
    s.version++;
  }
  if(s.ticks%4===0)spread(s);
  if(s.ticks%10===0)stabilize(s);
  const alive=[0,1].map(side=>s.bases.some(b=>b.side===side));
  if(!alive[0]||!alive[1]){
    s.win=alive[0]?0:alive[1]?1:2;
    if(s.win<2&&s.worldTransfers){
      s.mapSettlement=worldMapSettlement(s.mask,s.control,s.win);
      if(!s.mapSettlement.eligible)s.win=2;
    }
    if(s.win<2)for(let i=0;i<s.control.length;i++)if(s.mask[i])s.control[i]=s.win?-1:1;
    s.version++;
  }else if(s.time>=360)s.win=2;
}


// Distance to each army's supply network, with an extra cost for crossing water.
// Isolated pockets without defenders gradually return to the nearer army.
function supply(s,side){
  const {W,H,mask}=s,N=mask.length;
  const d=new Float32Array(N).fill(2000);
  for(const b of s.bases)if(b.side===side)d[fieldIndex(s,b.x,b.y)]=0;
  for(const u of s.units)if(u.side===side&&!airType(u.type)&&u.type!==6)d[fieldIndex(s,u.x,u.y)]=2;
  for(let i=W+1;i<N-W-1;i++){
    let q=mask[i]?1:2.3;
    d[i]=Math.min(d[i],d[i-1]+q,d[i-W]+q,d[i-W-1]+q*1.41,d[i-W+1]+q*1.41);
  }
  for(let i=N-W-2;i>W;i--){
    let q=mask[i]?1:2.3;
    d[i]=Math.min(d[i],d[i+1]+q,d[i+W]+q,d[i+W+1]+q*1.41,d[i+W-1]+q*1.41);
  }
  return d;
}
function stabilize(s){
  const a=supply(s,0),b=supply(s,1);
  for(let i=0;i<a.length;i++)if(s.mask[i]){
    const support=b[i]-a[i];
    if(Math.abs(support)>2)s.control[i]=clamp(s.control[i]+clamp(support*.017,-.45,.45),-1,1);
  }
}

// A multi-source land-distance field for each destination army. Unreachable
// islands use automatic transports, shown as triangles outside the two regions.
function roadMap(s,opposing){
  const {mask,W}=s;
  const travel=new Int16Array(mask.length).fill(-1),queue=new Int32Array(mask.length);
  let head=0,tail=0;
  const steps=[-W-1,-W,-W+1,-1,1,W-1,W,W+1];
  for(const b of opposing){
    let i=fieldIndex(s,b.x,b.y);travel[i]=0;queue[tail++]=i;
  }
  while(head<tail){
    const i=queue[head++];
    for(const off of steps){
      if(mask[i+off]&&travel[i+off]===-1&&passableStep(s,i%W,(i/W)|0,(i+off)%W,((i+off)/W)|0)&&Math.abs((i+off)%W-i%W)<=1){
        travel[i+off]=travel[i]+1;queue[tail++]=i+off;
      }
    }
  }
  return travel;
}
function steer(s,u,tx,ty,road){
  const i=fieldIndex(s,u.x,u.y);
  if(!road||airType(u.type)||road[i]<=0||i<0)return [tx,ty];
  let danger=false;
  for(let step=1;step<=6;step++){
    if(!s.mask[fieldIndex(s,u.x+step*tx,u.y+step*ty)]){danger=true;break}
  }
  if(!danger)return [tx,ty];
  let best=-1e6,ax=0,ay=0;
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
    const j=i+y*s.W+x;
    if(j<0||j>=road.length||!x&&!y||road[j]<0||road[j]>=road[i]||!passableStep(s,i%s.W,(i/s.W)|0,i%s.W+x,((i/s.W)|0)+y))continue;
    const score=(x*tx+y*ty)/Math.hypot(x,y);
    if(score>best){ax=(j%s.W)-u.x;ay=(j/s.W|0)-u.y;best=score}
  }
  const r=Math.hypot(ax,ay)||1;
  return [ax/r,ay/r];
}
