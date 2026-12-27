'use strict';
const cvs=document.getElementById('map'),ctx=cvs.getContext('2d',{alpha:false});
const sea=document.createElement('canvas'),ocean=sea.getContext('2d',{alpha:false});
let W,H,ratio,cx,cy,cam={x:0,y:0,k:1},baseline=1,neutralDirty=true,drawNeeded=true;
let edgePath,prevVersion=-1,countries,provinces,places,homePaths;
const landColor=['#2865a5','#ae3945'],faint=['#b8dcff','#ffd1ce'],bright=['#79c2ff','#ff9690'];
const transform=(x,y)=>[(x-s.x)*s.k,(y-s.y)*s.k];
const screen=(x,y)=>[(x-cam.x)*cam.k+cx,(y-cam.y)*cam.k+cy];
const gridAt=(a,b)=>[cam.x+(a-cx)/cam.k,cam.y+(b-cy)/cam.k];
function landPath(shapes){
  const p=new Path2D();
  for(const a of shapes){
    p.moveTo((a[0]-s.x)*s.k,(a[1]-s.y)*s.k);
    for(let j=2;j<a.length;j+=2)p.lineTo((a[j]-s.x)*s.k,(a[j+1]-s.y)*s.k);
    p.closePath();
  }
  return p;
}
let provinceFills=[];
function mapPrep(){
  provinceFills=Array.from({length:4},()=>new Path2D());
  countries=new Path2D();provinces=new Path2D();places=[];homePaths=[];
  for(const code of s.codes){
    let p=landPath(atlas[code].shapes);
    homePaths.push(p);countries.addPath(p);
    for(const [i,arr] of (regions[code]||[]).entries()){
      const p=landPath([arr]);provinces.addPath(p);provinceFills[i%4].addPath(p);
    }
  }
  places=s.towns;  prevVersion=-1;
  focusMap();
}
function invalidate(){neutralDirty=drawNeeded=true}
function resizeMap(preserveCamera=false){
  W=innerWidth;H=innerHeight;ratio=FortyAtlasGraphics.canvasScale(W,H,devicePixelRatio||1,5300000);
  cvs.width=sea.width=Math.round(W*ratio);cvs.height=sea.height=Math.round(H*ratio);
  for(const c of [ctx,ocean])c.setTransform(ratio,0,0,ratio,0,0);
  if(preserveCamera===true)invalidate();else focusMap();
}
function focusMap(full=false){
  const top=document.getElementById('head').getBoundingClientRect().bottom+13;
  const end=document.getElementById('desk').getBoundingClientRect().top-12;
  cx=W/2;cy=(top+end)/2;
  cam.x=s.W/2;cam.y=s.H/2;
  baseline=Math.max(.15,Math.min((W-24)/s.W,(end-top)/s.H));cam.k=baseline;
  if(!full&&s.codes.includes('IN')&&s.codes.includes('PK')){
    let phone=W/H<.86;
    [cam.x,cam.y]=transform(phone?73.05:74.3,project(phone?28.86:28.75));
    cam.k=Math.min(W/(s.k*(phone?16.4:22)),(end-top)/(s.k*(phone?17.8:16.4)));
  }
  invalidate();
}
function zoom(f,a=cx,b=cy,atX=a,atY=b){
  let [x,y]=gridAt(a,b);
  cam.k=clamp(cam.k*f,baseline*.6,baseline*24);
  cam.x=x-(atX-cx)/cam.k;cam.y=y-(atY-cy)/cam.k;invalidate();
}
function placeMap(c){c.translate(cx,cy);c.scale(cam.k,cam.k);c.translate(-cam.x,-cam.y)}
const baseArt=sprites.map(a=>new Path2D(a));
const geoLayers=Object.entries(atlas).map(([k,v])=>({k,regions:v.shapes.map(a=>({...bounds(a),a0:a}))}));
const markers={AF:[65.2,33.78],IR:[58.6,29.4],TM:[58.1,38.45],CN:[84.7,32.2],NP:[84.3,28.55],PK:[68.8,28.82],IN:[78.9,25.41],FR:[2.24,47.4],DE:[10.66,50.57],RU:[91,60],US:[-99,39],CA:[-108,56],GB:[-2.5,54.1],KZ:[66,49],IT:[12.43,43.24],ES:[-3.9,39.25],TR:[35.4,39.1],AU:[134,-25],BD:[90.38,24.39],OM:[56.74,20.32]};
const markedOceans=[['ARABIAN SEA',66.55,20.5],['BAY OF BENGAL',87.7,15.71],['NORTH SEA',3,55.6],['NORTH ATLANTIC',-29,42.3],['MEDITERRANEAN SEA',14,35],['BLACK SEA',34,43.55],['PACIFIC OCEAN',-138,13],['INDIAN OCEAN',75,-15],['GULF OF MEXICO',-91,24.21]];
let visibleLand;
function textMap(c,str,x,y,size,color,outline=''){
  c.font='700 '+size+'px Inter,Arial';c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
  if(outline){c.lineWidth=3;c.strokeStyle=outline;c.strokeText(str,x,y)}
  c.fillStyle=color;c.fillText(str,x,y);
}
function background(){
  const grad=ocean.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#09263c');grad.addColorStop(1,'#123654');
  ocean.fillStyle=grad;ocean.fillRect(0,0,W,H);
  ocean.save();placeMap(ocean);
  const [a,b]=gridAt(0,0),[c,d]=gridAt(W,H);
  const x0=a/s.k+s.x,y0=b/s.k+s.y,x1=c/s.k+s.x,y1=d/s.k+s.y;
  const k=cam.k*s.k;
  let earth=new Path2D();visibleLand=[];
  for(const geo of geoLayers){
    const arr=geo.regions.filter(r=>r.area*k*k>.25&&r.a<x1&&r.c>x0&&r.b<y1&&r.d>y0);
    if(!arr.length)continue;
    const path=landPath(arr.map(r=>r.a0));
    earth.addPath(path);visibleLand.push({key:geo.k,path});
  }
  ocean.lineJoin='round';
  for(const [width,col] of [[40,'#468ea115'],[24,'#2683ae25'],[11,'#48aed134'],[3,'#6cc5dc69']]){
    ocean.lineWidth=width/cam.k;ocean.strokeStyle=col;ocean.stroke(earth);
  }
  ocean.fillStyle='#314352';ocean.fill(earth);
  ocean.lineWidth=1.2/cam.k;ocean.strokeStyle='#101f2ca6';ocean.stroke(earth);
  let step=k<3?30:k<12?10:k<32?5:k<75?2.5:k<160?1:.5;
  ocean.beginPath();
  for(let x=Math.ceil(x0/step)*step;x<x1;x+=step){
    let t=(x-s.x)*s.k;ocean.moveTo(t,b);ocean.lineTo(t,d)
  }
  for(let y=-85;y<87;y+=step){
    let t=(project(y)-s.y)*s.k;if(t<b||t>d)continue;ocean.moveTo(a,t);ocean.lineTo(c,t)
  }
  ocean.lineWidth=.7/cam.k;ocean.strokeStyle='#b4ddfa24';ocean.stroke();
  ocean.restore();
  for(const {key} of visibleLand){
    if(!markers[key]||s.codes.includes(key)||k<9)continue;
    const [x,y]=screen(...transform(markers[key][0],project(markers[key][1])));
    if(k>95)continue;
    textMap(ocean,atlas[key].name.toUpperCase().split('').join(' '),x,y,clamp(k*.34,10,16),'#bacadb82','#20304556');
  }
  if(k>7)for(const [name,x,y] of markedOceans){
    const [u,v]=screen(...transform(x,project(y)));
    ocean.fillStyle='#abdbf18c';ocean.textAlign='center';ocean.font='italic 14px Georgia';
    ocean.fillText(name.split('').join(' '),u,v,Math.min(240,k*5.6));
  }
  const lat=degrees(cam.y/s.k+s.y),km=111.2*Math.cos(lat*Math.PI/180)/k;
  const range=10**Math.floor(Math.log10(km*105)),n=[5,2,1].map(z=>range*z).find(z=>z/km<=105)||range;
  document.querySelector('#scale span').textContent=Number(n.toPrecision(2))+' km';
  document.querySelector('#scale b').style.width=n/km+'px';
  neutralDirty=false;
}
function glyph(c,n,r){
  c.beginPath();
  if(!n)c.arc(0,0,r,0,Math.PI*2);
  else for(let i=0;i<=Math.abs(n);i++){
    let a=2*Math.PI*i/Math.abs(n)+(n===4?Math.PI/4:-Math.PI/2);
    let x=Math.cos(a)*r*(n===4?1.26:1),y=Math.sin(a)*r*(n===4?1.26:1);
    if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  c.closePath();
}
const plane=new Path2D('M7 0L1 1.5L-2 6L-3 6L-2 1.5L-6 1L-7 2L-7 -2L-6 -1L-2 -1.5L-3 -6L-2 -6L1 -1.5Z');
const terrainCanvas=document.createElement('canvas'),tctx=terrainCanvas.getContext('2d',{alpha:false});
function ground(){
  if(terrainCanvas.width!==cvs.width||terrainCanvas.height!==cvs.height){
    terrainCanvas.width=cvs.width;terrainCanvas.height=cvs.height;
  }
  const g=tctx;
  g.setTransform(ratio,0,0,ratio,0,0);
  if(neutralDirty)background();
  g.drawImage(sea,0,0,W,H);
  const [x0,y0]=gridAt(0,0),[x1,y1]=gridAt(W,H);
  g.save();placeMap(g);g.lineJoin='round';
  g.fillStyle=landColor[0];g.fill(countries);
  g.save();g.clip(countries);
  if(started)edgePath=contours(s);
  else edgePath=homePaths[1];
  g.fillStyle=landColor[1];g.fill(edgePath,'evenodd');
  if(prefs.terrain)for(let i=0;i<provinceFills.length;i++){
    g.fillStyle=['#0b264013','#fffcef0b','#0b20330a','#fdf7ff16'][i];g.fill(provinceFills[i]);
  }
  if(prefs.borders){
    g.strokeStyle='#07162370';g.lineWidth=.93/cam.k;g.stroke(provinces);
    g.lineWidth=.7/cam.k;g.strokeStyle='#ffffff26';g.translate(0,1/cam.k);g.stroke(provinces);g.translate(0,-1/cam.k);
  }
  if(!started){g.save();g.clip(homePaths[0]);}
  g.lineWidth=10/cam.k;g.strokeStyle='#10203b40';g.stroke(edgePath);
  g.lineWidth=4.8/cam.k;g.strokeStyle='#ffdf9b60';g.stroke(edgePath);
  g.lineWidth=2.3/cam.k;g.strokeStyle='#fff3cf';g.stroke(edgePath);if(!started)g.restore();
  g.restore();
  for(let j=0;j<2;j++){
    g.strokeStyle=started?'#d2e0ee6b':j?'#fea8a0a1':'#a5daffa1';g.lineWidth=1.15/cam.k;g.stroke(homePaths[j]);
  }
  g.restore();
  prevVersion=s.version;
}
function roundDot(x,y,r,col,line,thick=1){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(col){ctx.fillStyle=col;ctx.fill()}
  if(line){ctx.lineWidth=thick;ctx.strokeStyle=line;ctx.stroke()}
}
function markBase(base,size){
  const {type,side}=base;
  const [x,y]=screen(base.x,base.y);
  if(x< -24||x>W+24||y< -24||y>H+24)return;
  const under=side?'#6f1826':'#123769',trim=side?'#ffb6ae':'#addbff';
  ctx.save();ctx.translate(x,y);
  const r=type?size*1.6:size*.84;
  if(!type){roundDot(0,1.25,r+1,'#07182f5e');roundDot(0,0,r,under,trim,1.55);roundDot(0,0,r*.36,'#f8fcff')}
  else{
    ctx.beginPath();ctx.roundRect(-r*1.21,1-r,r*2.42,r*2,3);
    ctx.fillStyle='#0d14268e';ctx.fill();
    ctx.beginPath();ctx.roundRect(-r*1.16,-r,r*2.32,r*1.9,3);
    ctx.fillStyle=under;ctx.fill();ctx.strokeStyle=trim;ctx.lineWidth=1.35;ctx.stroke();
    ctx.save();ctx.scale(r/30,r/28);ctx.translate(-32,-21);ctx.fillStyle='#fcfaff';ctx.fill(baseArt[type],'evenodd');ctx.restore();
  }
  let v=base.hp/(type===4?85:25);
  if(v<1){
    ctx.fillStyle='#290e13';ctx.fillRect(-r-2,r+3,2*r+4,3);ctx.fillStyle='#ffd478';ctx.fillRect(-r-2,r+3,(2*r+4)*v,3);
  }
  ctx.restore();
}
function markCity(town,used){
  const [x,y]=screen(town.x,town.y);
  if(x< -50||x>W+50||y< -20||y>H+30)return;
  const r=town.capital?9:4;
  const col=town.side?'#8f1d31':'#17396e',ring=town.capital?'#ffe3a3':'#ecf7ff';
  if(town.progress){
    ctx.beginPath();ctx.arc(x,y,r+5,-1.57,2*Math.PI*town.progress/2.5-1.57);
    ctx.strokeStyle=bright[1-town.side];ctx.lineWidth=3;ctx.stroke();
  }
  roundDot(x,y,r+1.15,'#101928','#101928',1);
  roundDot(x,y,r,col,ring,town.capital?1.8:1.5);
  if(town.capital){ctx.save();ctx.translate(x,y);ctx.beginPath();
    for(let j=0;j<10;j++){let rad=j%2?2.9:6.5,az=j*Math.PI/5-1.57;ctx.lineTo(rad*Math.cos(az),rad*Math.sin(az))}
    ctx.fillStyle=ring;ctx.fill();ctx.restore();
  }
  if(!prefs.cities||cam.k<.72&&!town.capital)return;
  const sz=(town.capital?16:13)-(W<680?2:0);
  const width=town.name.length*sz*.63;
  const positions=[[x,y-r-12],[x,y+r+12],[x+r+width/2+4,y],[x-r-width/2-4,y]];
  const p=positions.find(([a,b])=>a>width/2&&a<W-width/2&&!used.some(([u,v,w])=>Math.abs(a-u)<(w+width)/2+3&&Math.abs(b-v)<17));
  if(!p&&!town.capital)return;
  const [a,b]=p||positions[0];used.push([a,b,width]);
  textMap(ctx,town.name,a,b,sz,town.capital?'#ffe5ad':'#fff','#101b30cc');
}
function paintFront(){
  if(neutralDirty||prevVersion!==s.version)ground();
  ctx.drawImage(terrainCanvas,0,0,W,H);
  const size=clamp(Math.sqrt(cam.k)*(W<660?2.6:2.85),2.4,9);
  ctx.lineJoin='round';ctx.lineCap='round';
  const used=[];
  if(prefs.bases||!started)for(const b of s.bases){
    markBase(b,size);
    const [x,y]=screen(b.x,b.y);used.push([x,y,b.type?size*3:size*1.5]);
  }
  for(const u of s.units){
    const [x,y]=screen(u.x,u.y);if(x<-20||y< -20||x>W+20||y>H+20)continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(u.angle);
    const r=size*.68;
    ctx.strokeStyle=faint[u.side];ctx.fillStyle=u.side?'#bd1e37':'#125da9';ctx.lineWidth=1.1;
    if(u.type===2){ctx.scale(r/2.7,r/2.7);ctx.stroke(plane);ctx.fill(plane)}
    else{
      if(u.type===6||!s.mask[fieldIndex(s,u.x,u.y)]){ctx.beginPath();ctx.moveTo(r*2.6,0);ctx.lineTo(r,r);ctx.lineTo(-r*1.55,r);ctx.lineTo(-r*1.55,-r);ctx.lineTo(r,-r);ctx.closePath()}
      else glyph(ctx,classes[u.type][1],r*(u.type?1.32:1));
      ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*(u.type?2.7:2.1),0);ctx.lineWidth=u.type?2:1.5;ctx.stroke();
    }
    ctx.restore();
  }
  if(prefs.fire)for(const p of s.shots){
    const [x,y]=screen(p.x,p.y),[a,b]=screen(p.tx,p.ty),k=Math.min(1,p.ttl/.23);
    if(p.raid){roundDot(a,b,15*cam.k*(1.1-p.ttl),'#ffb44942','#ffcf75',2);continue}
    ctx.beginPath();ctx.moveTo(a+(x-a)*k,b+(y-b)*k);ctx.lineTo(a,b);
    ctx.strokeStyle=p.side?'#ff937cb0':'#ceebffbb';ctx.lineWidth=p.heavy?1.8:1;ctx.stroke();
    roundDot(a,b,(p.heavy?4:2.4)*k,p.ttl>.14?'#fff6cc':'#ffa452');
  }
  for(let t of s.towns)if(t.capital)markCity(t,used);
  for(let t of s.towns)if(!t.capital)markCity(t,used);
  for(const [side,point] of s.rally.entries())if(point){
    const [x,y]=screen(point.x,point.y);
    roundDot(x,y,18+Math.sin(s.time*4)*3,'#fbd26b38','#ffe290',2);
    ctx.save();ctx.translate(x-16,y-19);ctx.scale(.5,.5);ctx.fillStyle='#ffe290';ctx.fill(baseArt[7]);ctx.restore();
  }
  for(const a of s.alerts){const [x,y]=screen(a.x,a.y);textMap(ctx,a.text,x,y-50+(a.end-s.time)*8,14,'#ffe198','#0a1628')}
  if(pointer&&(!started||s.focusSide>=0)){
    let [a,b]=pointer,[x,y]=gridAt(a,b);let index=fieldIndex(s,x,y);
    const ok=erasing||(!started?s.mask[index]:!possible(s,x,y,s.focusSide,tool));
    const r=erasing?13:tool===8?15*cam.k:Math.max(9,size*1.5);
    roundDot(a,b,r,ok?'#ffcb461a':'#ff594929',ok?'#ffde8a':'#ff8e84',1.6);
  }
  drawNeeded=false;
}

window.addEventListener("forty-atlas-graphics",()=>resizeMap(true));
