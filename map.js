'use strict';
const canvas=document.getElementById('map'),ctx=canvas.getContext('2d',{alpha:false});
const base=document.createElement('canvas'),g=base.getContext('2d',{alpha:false});
let w=0,h=0,px=1,dirty=true,places=[],view={x:5,y:-54,k:40},centerY=0,visible=[],visibleRegions=[],shapes={},targets=[],hover=null;
const sideColor=['#3385dc','#de554d'],light=['#82daff','#ff9287'],ink=['#123e7c','#902c2e'];
sideColor.push('#17956e','#a15dc5','#df913b','#c65494','#2499a5','#aca13c');
light.push('#9af8c7','#deb0ff','#ffe199','#ffb4dd','#8df3ff','#fff0a4');
ink.push('#0c593c','#582572','#834316','#842961','#08616b','#675f10');
const screen=(x,y)=>[(x-view.x)*view.k+w/2,(y-view.y)*view.k+centerY];
const unproject=(a,b)=>[view.x+(a-w/2)/view.k,view.y+(b-centerY)/view.k];
const onScreen=(a,b,r=70)=>a>-r&&b>-r&&a<w+r&&b<h+r;
const usable=()=>({top:h<=510?72:w<680?99:93,bottom:h<=510?124:w<680?195:155});
function size(){
  w=innerWidth;h=innerHeight;px=FortyAtlasGraphics.canvasScale(w,h,devicePixelRatio||1,5e6);
  canvas.width=base.width=Math.round(w*px);canvas.height=base.height=Math.round(h*px);
  ctx.setTransform(px,0,0,px,0,0);g.setTransform(px,0,0,px,0,0);
  let pad=usable();centerY=(h+pad.top-pad.bottom)/2;dirty=true;
}
function fit(cities,world=false){
  const pad=usable(),height=Math.max(96,h-pad.top-pad.bottom),width=w-(w>700?150:60);
  if(world){view={x:0,y:-16,k:Math.min((w-12)/360,(height+40)/202)}}
  else {
    let xs=cities.map(c=>c.x),ys=cities.map(c=>c.y),x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
    view.x=(x1+x2)/2;view.y=(y1+y2)/2;
    view.k=Math.min(width/Math.max(3,(x2-x1)*1.17),height/Math.max(3,(y2-y1)*1.25),180);
  }
  dirty=true;
}
function zoom(f,a=w/2,b=centerY,atX=a,atY=b){
  const [x,y]=unproject(a,b);
  view.k=clamp(view.k*f,Math.min(w/365,h/207),920);
  view.x=x-(atX-w/2)/view.k;view.y=y-(atY-centerY)/view.k;
  limit();
}
function limit(){
  view.x=clamp(view.x,-180,180);view.y=clamp(view.y,-117,68);dirty=true;
}
function pathFor(arr){
  let p=new Path2D();p.moveTo(arr[0],arr[1]); for(let i=2;i<arr.length;i+=2)p.lineTo(arr[i],arr[i+1]);p.closePath();return p;
}
function prepare(){
  for(let k in atlas){
    shapes[k]=[];
    let largest=0,place;
    for(const arr of atlas[k].shapes){
      let x1=180,y1=200,x2=-180,y2=-200;
      for(let i=0;i<arr.length;i+=2){
        x1=Math.min(x1,arr[i]);x2=Math.max(x2,arr[i]);y1=Math.min(y1,arr[i+1]);y2=Math.max(y2,arr[i+1]);
      }
      const span=x2-x1,area=span*(y2-y1);
      shapes[k].push({p:pathFor(arr),x1,x2,y1,y2,k,area});
      if(area>largest){largest=area;place={x:(x1+x2)/2,y:(y1+y2)/2,span,k,area}}
    }
    if(place&&atlas[k].cities.length)places.push(place);
  }
  places.sort((a,b)=>b.area-a.area);
}
const custom={FR:[2.15,46.78],DE:[10.83,51.25],GB:[-2.5,52.48],CH:[8.19,46.8],IT:[13,42.5],ES:[-3.66,39.96],PL:[19.43,52.1],NL:[5.52,52.7],AT:[14.25,47.5],CZ:[15.38,49.85],BE:[4.55,50.68],PT:[-8.13,39.61],US:[-98,38.42],CA:[-106,56],RU:[91,60],CN:[105,36],NO:[8,61.5],DK:[9.66,56.5],SE:[15.37,59.56],GR:[22.27,39.58],IE:[-8.27,53.16],HU:[19.58,47.11],AU:[134,-25],FI:[26.3,64.35],JP:[138.18,36.6]};
const oceanNames=[['BAY OF BISCAY',-5,45.45,-.2],['NORTH SEA',3,55.55,0],['ATLANTIC OCEAN',-28,34,-.28],['ATLANTIC OCEAN',-17,-17,-.28],['MEDITERRANEAN SEA',6,39.25,0],['BLACK SEA',34,43.52,0],['PACIFIC OCEAN',-140,8,0],['INDIAN OCEAN',78,-17,0],['ARABIAN SEA',65,14,0],['BALTIC SEA',18,55.9,0],['SOUTH CHINA SEA',114,13,0],['GULF OF MEXICO',-90,25,0]];
function regionAt(x,y){
  g.save();g.resetTransform();let id;
  for(const c of visibleRegions)if(x>=c.x1&&x<=c.x2&&y>=c.y1&&y<=c.y2&&g.isPointInPath(c.p,x,y)){id=c.k;break}
  g.restore();return id;
}
function mapTransform(c){
  c.translate(w/2,centerY);c.scale(view.k,view.k);c.translate(-view.x,-view.y);
}
// Divide each country's land into districts using the perpendicular bisectors of its cities.
function district(city,group){
  let poly=[[-181,-150],[181,-150],[181,150],[-181,150]];
  for(const other of group){
    if(other===city)continue;
    const dx=other.x-city.x,dy=other.y-city.y,mid=dx*(other.x+city.x)*.5+dy*(other.y+city.y)*.5;
    const plane=p=>p[0]*dx+p[1]*dy-mid;
    let next=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],u=plane(a),v=plane(b);
      if(u<=0)next.push(a);
      if(u*v<0){let t=u/(u-v);next.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
    }
    poly=next;
  }
  return pathFor(poly.flat());
}
function terrain(){
  dirty=false;let k=view.k,[x1,y1]=unproject(-5,-5),[x2,y2]=unproject(w+5,h+5);
  let ocean=g.createLinearGradient(0,0,0,h);ocean.addColorStop(0,'#122c43');ocean.addColorStop(.54,'#17415d');ocean.addColorStop(1,'#12334c');g.fillStyle=ocean;g.fillRect(0,0,w,h);
  visibleRegions=[];visible=[];let earth=new Path2D(),land={};
  for(const key in shapes){
    for(const r of shapes[key]){
      if(r.area*k*k<.3||r.x2<x1||r.y2<y1||r.x1>x2||r.y1>y2)continue;
      visibleRegions.push(r);
      if(!land[key]){land[key]=new Path2D();visible.push(key)}
      land[key].addPath(r.p);earth.addPath(r.p);
    }
  }
  g.save();mapTransform(g);g.lineJoin='round';
  for(let [width,col] of [[29,'#4085a020'],[15,'#4085a030'],[7,'#5fa6bc60'],[3,'#abd9d4b0']]){
    g.strokeStyle=col;g.lineWidth=width/k;g.stroke(earth);
  }
  const neutrals=['#779096','#809995','#889f99','#839998','#879f9f','#81999b','#788e95'];
  for(const key of visible){
    const p=land[key],group=state.cities.filter(c=>c.code===key);
    let color=neutrals[(key.charCodeAt(0)*31+key.charCodeAt(1))%neutrals.length];
    if(group.length)color=sideColor[group[0].side];
    g.fillStyle=color;g.fill(p);
    if(group.length>1){
      g.save();g.clip(p);
      for(const c of group){
        const part=district(c,group);
        if(c.side!==group[0].side){
          g.fillStyle=sideColor[c.side];g.fill(part);
          g.strokeStyle='#ffdfa5';g.lineWidth=1.9/k;g.stroke(part);
        }else{g.strokeStyle='#10203430';g.lineWidth=.8/k;g.stroke(part)}
      }
      g.restore();
    }
  }
  for(const key of visible){
    const p=land[key],active=key in state.sides;
    g.lineWidth=(active?2:1.05)/k;g.strokeStyle=active?'#1e2b3e':'#364846ad';g.stroke(p);
    if(active){
      g.save();g.clip(p);g.lineWidth=5/k;g.strokeStyle='#ffffff6e';g.stroke(p);g.restore();
    }
  }
  g.beginPath();let step=k<4?30:k<12?15:k<38?5:k<93?2:k<180?1:.5;
  for(let i=Math.ceil(x1/step)*step;i<=x2;i+=step){g.moveTo(i,y1);g.lineTo(i,y2)}
  for(let j=-85;j<86;j+=step){const t=project(j);g.moveTo(x1,t);g.lineTo(x2,t)}
  g.lineWidth=.68/k;g.strokeStyle='#e4f5ff1f';g.stroke();g.restore();
  // Water names and political labels are printed below the tactical symbols.
  g.textAlign='center';g.textBaseline='middle';
  for(let [title,x,y,r] of oceanNames){
    let [a,b]=screen(x,project(y));if(!onScreen(a,b,50)||k<10&&title.length<12)continue;
    g.save();g.translate(a,b);g.rotate(r);g.font='italic 12px Georgia';g.fillStyle='#afdcf587';
    g.fillText(title.split('').join(' '),0,0,Math.min(k*4.8,215));g.restore();
  }
  for(let item of places){
    let key=item.k;if(!land[key])continue;let active=key in state.sides;
    let [x,y]=custom[key]||[item.x,degrees(item.y)], [a,b]=screen(x,project(y));
    if(!onScreen(a,b,160))continue;
    let name=atlas[key].name.toUpperCase(),span=item.span*k;
    if(active&&k<25)continue;
    if(key==='GB')name='BRITAIN';
    if(span<name.length*(active?7:10)||k>400)continue;
    let font=Math.round(clamp(span/(name.length*1.85),active?15:10,active?31:19));
    let text=name.split('').join(' ');
    g.font='bold '+font+'px Arial';
    g.fillStyle=active?'#ffffffa1':'#132d32a6';
    g.shadowColor=active?'#172d5066':'#f6fbd552';g.shadowBlur=1;g.shadowOffsetY=1;
    g.fillText(text,a,b,Math.min(span*.76,font*name.length*.99));g.shadowBlur=g.shadowOffsetY=0;
  }
  g.font='600 11px Arial';
  const marks=[];
  if(k>24)for(const id of visible){
    if(id in state.sides||!atlas[id].cities.length)continue;
    let [name,x,y]=atlas[id].cities[0],[a,b]=screen(x,y);if(!onScreen(a,b)||name.length>14)continue;
    if(state.cities.some(c=>Math.abs(c.x-x)*k<74&&Math.abs(c.y-y)*k<49))continue;
    if(custom[id]&&Math.abs(project(custom[id][1])-y)*k<23)continue;
    if(marks.some(m=>Math.abs(m[0]-a)<(m[2]+name.length)*3.4+6&&Math.abs(b-m[1])<22))continue;
    marks.push([a,b,name.length]);
    g.fillStyle='#2c4143';g.beginPath();g.arc(a,b,2.9,0,Math.PI*2);g.fill();g.strokeStyle='#dcdfd3';g.lineWidth=1;g.stroke();
    g.fillStyle='#1f333a';g.fillText(name,a,b+12);
  }
  targets=makeTargets();
}
function makeTargets(){
  let list=state.cities.map(c=>{let [x,y]=screen(c.x,c.y);return {c,x,y,a:x,b:y}}).filter(t=>onScreen(t.x,t.y,44));
  const space=view.k<6?15:h<=510?33:w<660?42:48;
  for(let j=0;j<15;j++)for(let i=0;i<list.length;i++)for(let n=0;n<i;n++){
    let p=list[i],q=list[n],dx=p.a-q.a,dy=p.b-q.b||.01,d=Math.hypot(dx,dy);
    let needed=space*(1+.2*Math.abs(dy/d));
    if(d>=needed)continue;
    let f=(needed-d)*.51/d;
    p.a+=dx*f;p.b+=dy*f;q.a-=dx*f;q.b-=dy*f;
  }
  return list;
}
function circle(x,y,r,fill,stroke,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function pill(x,y,width,height,r,fill,stroke){
  ctx.beginPath();ctx.roundRect(x,y,width,height,r);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.25;ctx.stroke()}
}
function label(text,x,y,font,color,outline,width=3){
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  if(outline){ctx.lineWidth=width;ctx.strokeStyle=outline;ctx.strokeText(text,x,y)}
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function city(t,now){
  let {c,a,b,x,y}=t;
  if(view.k<6){
    if(Math.hypot(x-a,y-b)>6){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle='#fff9';ctx.lineWidth=1;ctx.stroke()}
    circle(a,b,c.capital?7:5,sideColor[c.side],chosen===c.id?'#ffd870':'white',chosen===c.id?2:1);
    if(chosen===c.id||hover===c.id)label(c.name+' '+strength(c),a,b-16,'bold 12px Arial','white','#122642');
    return;
  }
  const selected=c.id===chosen,focus=selected||hover===c.id;
  const small=w<680||h<=510,size=h<=510?12:small?13:16,r=c.capital?size+3:size;
  if(Math.hypot(a-x,b-y)>6){
    ctx.strokeStyle=ink[c.side];ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();circle(x,y,2.4,'white');
  }
  const glow=1+Math.sin(now/360);
  if(focus){
    circle(a,b,r+8+glow*2,'#ffe08526','#ffe0856b',1.4);
    circle(a,b,r+4,null,'#ffdb77',2.5);
  }
  ctx.shadowColor='#09142390';ctx.shadowOffsetY=2;ctx.shadowBlur=5;
  circle(a,b,r+1,'#142131','#0a162790',1.2);
  ctx.shadowOffsetY=ctx.shadowBlur=0;
  circle(a,b,r-1,ink[c.side],c.fort?'#ffd574':light[c.side],c.fort?3:1.75);
  if(c.capital){
    label('★',a,b-r-1,'bold 16px Arial','#ffe8a1','#222c3e',2.5)
  }
  if(c.port){
    const ax=a-r+1,ay=b+5;circle(ax,ay,6,'#152c45');label('⚓︎',ax,ay,'10px Arial','#bae9ff')
  }
  label(strength(c),a,b+.1,(small?'bold 15px':'bold 18px')+' Barlow,Arial','#fff');
  if(c.industry)label('+'+c.industry,a+r+6,b+5,'bold 11px Arial','#9dffbf','#132f36',3);
  if(c.fort)label('+'+c.fort,a+r+5,b-9,'bold 11px Arial','#ffdf79','#272230');
  let name=c.name,ty=b+r+(focus?14:11);
  const crowded=(h<=510&&view.k<18&&!c.capital)||targets.some(q=>q!==t&&Math.abs(q.a-a)<(name.length*3.7+17)&&Math.abs(q.b-ty)<25);
  if(!crowded||focus){
    let font='bold '+(small?11:13)+'px Arial';
    label(name,a,ty,font,selected?'#ffdf87':'white','#101d31',3.5);
  }
}
function cityPoint(c){
  let marker=targets.find(t=>t.c.id===c.id);
  return marker?[marker.a,marker.b]:screen(c.x,c.y);
}
function position(o,t) {
  const a=lookup(state,o.from),b=lookup(state,o.to);
  let [x,y]=cityPoint(a),[u,v]=cityPoint(b);
  let dx=u-x,dy=v-y,d=Math.hypot(dx,dy)||1,offset=(o.kind==='army'?0:Math.min(d*.18,84))*4*t*(1-t);
  return [x+dx*t+dy/d*offset,y+dy*t-dx/d*offset];
}
function column(o){
  let p=o.age/o.duration;
  ctx.beginPath();
  for(let j=0;j<=30;j++){const [x,y]=position(o,j/30);if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
  ctx.lineWidth=3;ctx.strokeStyle='#08142195';ctx.stroke();
  ctx.setLineDash([6,5]);ctx.lineWidth=2;ctx.strokeStyle=light[o.side];ctx.stroke();ctx.setLineDash([]);
  let [a,b]=position(o,p),[x,y]=position(o,p+.01),theta=Math.atan2(y-b,x-a);
  ctx.save();ctx.translate(a,b);ctx.rotate(theta);
  const [sx,sy]=position(o,0);
  let dots=Math.min(30,Math.ceil(o.units/2),Math.max(0,Math.floor((Math.hypot(a-sx,b-sy)-12)/6)*3));
  for(let i=0;i<dots;i++){
    let x1=-14-6*Math.floor(i/3),y1=(i%3-1)*5+Math.sin(i+o.age*6);
    circle(x1,y1,2.25,light[o.side],'#0b1527',.85);
  }
  const arrow=new Path2D(o.kind==='air'||o.kind==='lift'?'M14 0 L3 3 L-5 13 L-7 13 L-4 3 L-11 2 L-15 6 L-15 -6 L-11 -2 L-4 -3 L-7 -13 L-5 -13 L3 -3Z':o.kind==='navy'?'M14 0L6 6H-12L-14 0L-12 -6H6Z':'M13 0L-8 9L-4 0L-8 -9Z');
  ctx.fillStyle=light[o.side];ctx.strokeStyle='#142033';ctx.lineWidth=2;ctx.stroke(arrow);ctx.fill(arrow);ctx.restore();
  label(o.units||'✦',a,b-17,'bold 13px Arial','#fff',ink[o.side],4);
}
function paint(now){
  if(dirty)terrain();
  ctx.drawImage(base,0,0,w,h);
  for(const o of state.orders)pushFront(o);
  for(const o of state.orders)column(o);
  if(aim)aimLine();
  for(const t of targets)if(t.c.id!==chosen)city(t,now);
  const selected=targets.find(t=>t.c.id===chosen);if(selected)city(selected,now);
  for(const e of state.events){
    const v=state.time-e.time;if(v>2.1)continue;
    let [x,y]=e.id?cityPoint(lookup(state,e.id)):screen(e.x,e.y);ctx.globalAlpha=Math.min(1,(2.1-v)*1.2);
    if(v<.8)circle(x,y,15+v*55,null,e.kind==='capture'?'#fff3b6':light[e.side],3*(1-v));
    label(e.text,x,y-30-14*v,'bold 14px Arial',light[e.side],'#142132',4);ctx.globalAlpha=1;
  }
}
function nearest(x,y){
  let best=Infinity,id;
  for(const t of targets){
    const d=Math.min(Math.hypot(t.a-x,t.b-y),Math.hypot(t.a-x,(t.b+25-y)*1.7)+7);
    if(d<best&&d<(view.k<6?12:28)){best=d;id=t.c.id}
  }
  return id;
}


// Control is settled on capture. While forces advance, show how much of the
// defending district they contest. The width follows remaining unit strength.
function pushFront(o){
  if(!o.units||o.kind==='lift')return;
  const dest=lookup(state,o.to);
  if(dest.side===o.side)return;
  const p=o.age/o.duration, [a,b]=position(o,p);
  const radius=clamp(Math.sqrt(o.units)*.16*view.k,7,130);
  if(!onScreen(a,b,radius))return;
  ctx.save();
  let local=new Path2D();
  for(let r of visibleRegions)if(r.k===dest.code)local.addPath(r.p);
  mapTransform(ctx);ctx.clip(local);
  ctx.clip(district(dest,state.cities.filter(c=>c.code===dest.code)));
  ctx.setTransform(px,0,0,px,0,0);
  const [x,y]=position(o,0);
  ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);
  for(let j=1;j<=12;j++)ctx.lineTo(...position(o,p*j/12));
  ctx.strokeStyle=light[o.side]+'b0';ctx.lineWidth=radius;ctx.stroke();
  ctx.strokeStyle=sideColor[o.side]+'a0';ctx.lineWidth=radius-4;ctx.stroke();
  ctx.restore();
}
function aimLine(){
  const from=lookup(state,aim.from);if(!from)return;
  let [x,y]=cityPoint(from),[a,b]=aim.to?cityPoint(lookup(state,aim.to)):[aim.x,aim.y];
  const r=Math.atan2(b-y,a-x);
  ctx.save();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);
  ctx.strokeStyle='#172638b0';ctx.lineWidth=6;ctx.stroke();
  ctx.setLineDash([10,5]);ctx.lineWidth=3;ctx.strokeStyle='#ffdb70';ctx.stroke();ctx.setLineDash([]);
  ctx.translate(a,b);ctx.rotate(r);ctx.fillStyle='#ffdb70';
  ctx.fill(new Path2D('M-18 0L-34 10L-30 0L-34 -10Z'));ctx.restore();
}


window.addEventListener("forty-atlas-graphics",()=>{size();dirty=true});
