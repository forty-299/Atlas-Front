'use strict';
const cv=document.getElementById('map'),gc=cv.getContext('2d',{alpha:false});
const bg=document.createElement('canvas'),base=bg.getContext('2d',{alpha:false});
const countryLabels=document.getElementById('countryLabels'),labelPaint=countryLabels.getContext('2d');
let W,H,px,cx,cy,fitZoom=1,dirty=true,view={x:0,y:-24,k:3},paths={},allShapes=[],visible=[],centers=[],labels=[],cursorKey='';
const toPixel=(x,y)=>[cx+(x-view.x)*view.k,cy+(y-view.y)*view.k];
const toMap=(x,y)=>[view.x+(x-cx)/view.k,view.y+(y-cy)/view.k];
const loc=(s,x,y)=>toPixel(s.x+x/s.k,s.y+y/s.k);
const fits=(x,y,r=30)=>x>-r&&x<W+r&&y>-r&&y<H+r;
const ink=['#7ecdff','#ff928e'],tint=['#297cd2','#ce4554'];
const hues=['#518d8b','#506f9b','#8779a2','#738f7b','#a67e68','#856c83','#b68d58','#54879e','#749eb0','#7480ad','#6c968b','#a68591'];
const paintByCode={RU:'#887aa4',US:'#487eaa',CA:'#bb7366',CN:'#b66b68',IN:'#cf9755',PK:'#579588',BR:'#52957d',AR:'#5599b9',AU:'#bd8e5b',TR:'#b36872',MX:'#629487',KZ:'#548eaa',IR:'#618e78',ID:'#9585ab',JP:'#bc746f',FR:'#507dac',DE:'#b28c55',GB:'#a36785',ZA:'#769461',EG:'#639693',SD:'#9c7864',DZ:'#8a77a4',MA:'#b9856a',LY:'#b19b62',NG:'#529681',CD:'#53809d',IT:'#77a180',ES:'#b97b67',VE:'#b58f65',CL:'#bc756e',CO:'#797ba4',PE:'#be7a71',BO:'#ab935f',SA:'#8d9d6b',AF:'#9480a0',TH:'#54799c',SE:'#7a84af',NO:'#b96d6b',FI:'#60959b',UA:'#718ba4'};
const anchors={US:[-100,38.2],CA:[-108,57.5],RU:[94,62],BR:[-51, -10],AR:[-65,-36],AU:[134,-25],CN:[104,35.6],IN:[78.4,22.6],GB:[-2.6,54],FR:[2.6,46.7],NO:[9,61],SE:[16,61],FI:[26,64],ID:[116,-3.2],JP:[138.2,36.65],PK:[69.15,29.3],GL:[-42,73],MX:[-102.8,24],ZA:[24,-30.3],ES:[-3.55,40],IT:[12.3,43],TR:[35,39],KZ:[67,48],NZ:[173,-41.5],DZ:[2,28],MA:[-6.6,32],CD:[23,-3.5],CL:[-71,-35],EG:[30,26],IR:[53,32],UA:[32,49],SA:[44,24],LY:[17,26.8],SD:[30,15],PE:[-75.5,-10],VE:[-66.5,7.5],CO:[-73,4],ET:[39.25,8.7],MG:[46.7,-19],AF:[65.7,33.5],MN:[103,46.5],NG:[8,9.5],NE:[9.5,17.6],PL:[19.25,52],DE:[10.5,51.1],MM:[96.4,21.5]};
const smallNames={GB:'United Kingdom',US:'United States',CD:'DR Congo',CF:'Central African Rep.',BA:'Bosnia',AE:'UAE',DO:'Dominican Rep.'};
const oceans=[['NORTH PACIFIC',-152,25],['SOUTH PACIFIC',-129,-27],['NORTH ATLANTIC',-38,32],['SOUTH ATLANTIC',-17,-27],['INDIAN OCEAN',75,-27],['ARABIAN SEA',65,16],['BAY OF BENGAL',88,14],['NORTH SEA',3.6,56],['MEDITERRANEAN SEA',17.6,35],['BLACK SEA',34,43.5],['CARIBBEAN SEA',-76,15],['PHILIPPINE SEA',135,20],['CORAL SEA',156,-18],['BERING SEA',-174,57]];
const smallArt=sprites.map(p=>new Path2D(p));
function shapePath(arr){
  let path=new Path2D();let x=arr[0],y=arr[1];path.moveTo(x,y);
  for(let i=2;i<arr.length;i+=2){
    x=arr[i];y=arr[i+1];path.lineTo(x,y);
  }
  path.closePath();return path;
}
// These Natural Earth additions are display-only: world ownership and the
// toy simulation's existing geometry and town objects remain unchanged.
function linePath(arr){
  const p=new Path2D();p.moveTo(arr[0],arr[1]);
  for(let i=2;i<arr.length;i+=2)p.lineTo(arr[i],arr[i+1]);
  return p;
}
let lakeShapes=[],visibleLakes=new Path2D(),mapPlaces=[],internationalPaths=[],currentBorders=new Path2D(),formerBorders=new Path2D(),provinceFrame=0;
// Old national lines become administrative boundaries after ownership changes.
// They remain dark map artwork, not active front lines.
function refreshSharedBorders(x0,y0,x1,y1){
  currentBorders=new Path2D();formerBorders=new Path2D();
  const own=new Map();
  const root=k=>{if(!own.has(k))own.set(k,sovereign(world,k));return own.get(k);};
  for(const p of internationalPaths){
    if(p.a>x1||p.c<x0||p.b>y1||p.d<y0)continue;
    const a=root(p.left),b=root(p.right);if(!a||!b)continue;
    (a===b?formerBorders:currentBorders).addPath(p.path);
  }
}
function paintSharedBorders(g,k,formerOnly=false){
  if(!formerOnly){g.strokeStyle='#102338b5';g.lineWidth=clamp(k*.14,.85,1.65)/k;g.stroke(currentBorders);}
  if(settings.provinces&&k>10){g.save();g.globalAlpha=clamp((k-10)/15,0,1);g.strokeStyle='#101f344f';g.lineWidth=.92/k;g.stroke(formerBorders);g.restore();}
}
function initCartography(){
  internationalPaths=sharedInternationalLines.map(([left,right,line])=>({...bounds(line),left,right,path:linePath(line)}));
  lakeShapes=decorativeLakes.map(([name,rank,rings])=>{
    const path=new Path2D();for(const a of rings)path.addPath(shapePath(a));
    return {...bounds(rings[0]),name,rank,path};
  });
  mapPlaces=decorativeCities.filter(([code,name,x,y])=>atlas[code]&&!atlas[code].cities.some(([n,a,b])=>n.toLowerCase()===name.toLowerCase()||Math.hypot(a-x,b-y)<.035));
}
function lakesInView(x0,y0,x1,y1,k){
  visibleLakes=new Path2D();let count=0;
  for(const l of lakeShapes){
    if(l.a>x1||l.c<x0||l.b>y1||l.d<y0||l.area*k*k<1.6)continue;
    visibleLakes.addPath(l.path);count++;
  }
  return count;
}
function paintLakes(g,k){
  g.fillStyle='#173d57';g.fill(visibleLakes,'evenodd');
  g.strokeStyle='#68a2bf50';g.lineWidth=.75/k;g.stroke(visibleLakes);
}
// Display-only spatial index. Keep the original cartographic priority order
// so equal-distance label suppression and all surviving markers stay identical.
let cityPlaceIndexSource=null,cityPlaceIndex=[];
function cityPlacesInRect(places,x0,y0,x1,y1){
 if(cityPlaceIndexSource!==places){
  cityPlaceIndexSource=places;
  cityPlaceIndex=places.map((row,i)=>({row,i,x:row[2]})).sort((a,b)=>a.x-b.x||a.i-b.i);
 }
 function lower(x){let a=0,b=cityPlaceIndex.length;while(a<b){const m=(a+b)>>>1;if(cityPlaceIndex[m].x<x)a=m+1;else b=m;}return a;}
 const first=lower(x0),last=lower(x1),matches=[];
 for(let i=first;i<last;i++){const p=cityPlaceIndex[i],y=p.row[3];if(y>=y0&&y<=y1)matches.push(p);}
 // Final toPixel/fits clipping uses the prior exact screen-space conditions.
 matches.sort((a,b)=>a.i-b.i);return matches.map(p=>p.row);
}
// Read the actual accessible pin's ring and label bounds, including responsive
// CSS and edge shifts. Only ordinary labels are suppressed; all city dots,
// geography and prior label priority are kept exactly as before.
function cityPinObstacles(){
  if(!locatedCity)return null;
  positionCityPin();
  const pin=document.getElementById('cityPin');
  if(pin.hidden)return null;
  return [pin.querySelector('i'),document.getElementById('cityPinLabel')].map(node=>{
    const r=node.getBoundingClientRect();
    return {left:r.left-4,right:r.right+4,top:r.top-4,bottom:r.bottom+4};
  });
}
function cityNameUnobstructed(pin,textLayer,name,x,y,width,font,height){
  if(!pin||!pin.length)return true;
  if(!pin.some(r=>y+height/2>r.top&&y-height/2<r.bottom))return true;
  textLayer.font=font;
  const w=Math.max(width,textLayer.measureText(name).width+6);
  return !pin.some(r=>x+w/2>r.left&&x-w/2<r.right&&y+height/2>r.top&&y-height/2<r.bottom);
}
// Text uses the crisp geography layer; the dots and their priority remain on the map.
function drawExtraCities(g,k,textLayer=g,pin=null){
  if(!settings.cities||settings.capitalCitiesOnly===true||k<35)return;
  // Expand the same 30px screen margin conservatively; final fits() stays unchanged.
  let places=mapPlaces;
  if(places.length>256&&k===view.k&&Number.isFinite(W)&&Number.isFinite(H)){
    const [x0,y0]=toMap(-30.01,-30.01),[x1,y1]=toMap(W+30.01,H+30.01);
    places=cityPlacesInRect(places,x0,y0,x1,y1);
  }
  for(const [code,name,x,y,rank] of places){
    if(rank>5&&k<90||rank>7&&k<160)continue;
    const [a,b]=toPixel(x,y);if(!fits(a,b)||warAt(world,code))continue;
    const markers=settings.cityMarkersOnly===true,width=markers?8:name.length*6+6;
    if(labels.some(l=>Math.abs(l.x-a)<(l.width+width)/2&&Math.abs(l.y-b)<20))continue;
    dot(g,a,b,1.8,'#f3e2b4','#203046',1);
    if(!markers&&(!pin||cityNameUnobstructed(pin,textLayer,name,a,b+11,width,'600 10px Inter,Arial',16)))nameAt(textLayer,name,a,b+11,'600 10px Inter,Arial','#e7edf1','#1b2938ae',2.3);
    labels.push({x:a,y:b+(markers?0:8),width});
  }
}
function drawMapCities(g,k,textLayer=g,pin=null){
  if(settings.cities&&k>7){
    for(const key of powers)if(!warAt(world,key)){
      const towns=atlas[key].cities;
      for(let j=0;j<towns.length;j++){
        if(j&&(k<18||settings.capitalCitiesOnly===true))continue;
        const [name,lon,y]=towns[j],[a,b]=toPixel(lon,y);if(!fits(a,b))continue;
        const markers=settings.cityMarkersOnly===true,width=markers?10:name.length*7+7;
        if(labels.some(l=>Math.abs(l.x-a)<(l.width+width)/2&&Math.abs(l.y-b)<25))continue;
        dot(g,a,b,j?2.6:3.7,'#ffedb8','#203046',1.4);
        if(!markers&&(!pin||cityNameUnobstructed(pin,textLayer,name,a,b+13,width,'700 12px Inter,Arial',18)))nameAt(textLayer,name,a,b+13,'700 12px Inter,Arial','#fcfaff','#1b2938ae',3);
        labels.push({x:a,y:b+(markers?0:9),width});
      }
    }
  }
  drawExtraCities(g,k,textLayer,pin);
}
function initGeometry(){
  initCartography();
  for(const [key,geo] of Object.entries(atlas)){
    const group=geo.shapes.map(arr=>({...bounds(arr),path:shapePath(arr),key})).sort((u,v)=>v.area-u.area);
    if(!group.length)continue;
    const {a,b,c,d,area}=group[0];
    const center=anchors[key]?[anchors[key][0],project(anchors[key][1])]:[(a+c)*.5,(b+d)*.5];
    paths[key]={group,center,span:c-a,area};allShapes.push(...group);
    if(geo.cities.length||key==='GL')centers.push(key);
  }
  centers.sort((a,b)=>paths[b].area-paths[a].area);
}
function placeWorld(g){
  g.translate(cx,cy);g.scale(view.k,view.k);g.translate(-view.x,-view.y);
}
function mapBottom(){
  const desk=document.getElementById('desk');return desk.hidden?H-16:desk.getBoundingClientRect().top;
}
function refreshArea(){
  cx=W/2;
  const top=document.getElementById('head').getBoundingClientRect().bottom;
  const end=mapBottom();
  cy=(top+end)/2;
  fitZoom=Math.max(.4,Math.min((W-10)/364,(end-top-10)/181));
}
// Independent text resolution: retain readable geography when adaptive
// graphics lowers world-map resolution. Bound the extra buffer to 5.2 MP.
function countryLabelScale(w,h,dpr,worldScale){
  return Math.max(worldScale,Math.min(dpr,1.5,Math.sqrt(5.2e6/Math.max(1,w*h))));
}
function resize(){
  W=innerWidth;H=innerHeight;px=FortyAtlasGraphics.canvasScale(W,H,devicePixelRatio||1,5.2e6);
  cv.width=bg.width=Math.round(W*px);cv.height=bg.height=Math.round(H*px);
  for(let g of [gc,base])g.setTransform(px,0,0,px,0,0);
  const labelScale=countryLabelScale(W,H,devicePixelRatio||1,px);
  const lw=Math.round(W*labelScale),lh=Math.round(H*labelScale);
  if(countryLabels.width!==lw||countryLabels.height!==lh){countryLabels.width=lw;countryLabels.height=lh;}
  labelPaint.setTransform(labelScale,0,0,labelScale,0,0);
  refreshArea();boundView();
}
function fullView(){
  refreshArea();view={x:1,y:-25,k:fitZoom};dirty=true;
}
function boundView(){
  view.k=clamp(view.k,fitZoom,1500);
  const lock=clamp(view.k/fitZoom-1,0,1);
  view.x=clamp(view.x,1-181*lock,1+179*lock);
  view.y=clamp(view.y,-25-92*lock,-25+100*lock);dirty=true;
}
function zoom(f,x=cx,y=cy,u=x,v=y){
  const pt=toMap(x,y);
  view.k=clamp(view.k*f,fitZoom,1500);
  view.x=pt[0]-(u-cx)/view.k;view.y=pt[1]-(v-cy)/view.k;
  boundView();
}
function frameBox(a,b,c,d){
  refreshArea();
  const high=document.getElementById('head').getBoundingClientRect().bottom+(H<520?28:53);
  const tall=Math.max(75,mapBottom()-high-15);
  const k=Math.min((W-(W<600?60:118))/Math.max(.15,c-a),tall/Math.max(.12,d-b))*.92;
  view={x:(a+c)/2,y:(b+d)/2-(high+tall/2-cy)/Math.min(k,1500),k};
  boundView();
}
function frameFront(s){frameBox(s.x,s.y,s.x+s.W/s.k,s.y+s.H/s.k)}
function frameKeys(keys){
  const group=[...new Set(keys.flatMap(k=>territoriesOf(world,k)))].flatMap(areaFor);
  if(!group.length)return fullView();
  frameBox(Math.min(...group.map(p=>p.a)),Math.min(...group.map(p=>p.b)),Math.max(...group.map(p=>p.c)),Math.max(...group.map(p=>p.d)));
}
function regionAt(x,y,strict=false){
  if(dirty)drawMap();
  const [a,b]=toMap(x,y);
  base.save();base.resetTransform();
  let target=null;
  for(const r of visible){
    if(a>=r.a&&a<=r.c&&b>=r.b&&b<=r.d&&base.isPointInPath(r.path,a,b)&&world.owners[r.key]){
      if(!target||r.area<target.area)target=r;
    }
  }
  if(target){
    const claimed=provinceClaimAt(world,target.key,a,b);
    // Map picking follows the tiny visual repair strips, while the underlying
    // simulation's province geometry remains the original board artwork.
    if(!claimed)for(const id of claimedProvinces(world)){
      if(provinceRows()[id][0]!==target.key)continue;
      const zone=settlementPathFor(id);if(!zone)continue;
      const bnd=zone.bounds;if(a>=bnd.a&&a<=bnd.c&&b>=bnd.b&&b<=bnd.d&&base.isPointInPath(zone.shape,a,b)){
        base.restore();return provinceOwner(world,id)||target.key;
      }
    }
    base.restore();return claimed||target.key;
  }
  base.restore();
  if(strict)return null;
  let closest=Infinity,near;
  for(const k of powers){
    const [,u,v]=atlas[k].cities[0],[px,py]=toPixel(u,v);
    const d=Math.hypot(px-x,py-y);if(d<closest&&d<12){closest=d;near=k}
  }
  return near||null;
}
function nameAt(g,str,x,y,font,color,outline,thick=2.4){
  g.font=font;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  if(outline){g.strokeStyle=outline;g.lineWidth=thick;g.strokeText(str,x,y)}
  g.fillStyle=color;g.fillText(str,x,y);
}
function dot(g,x,y,r,color,edge,width=1){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(color){g.fillStyle=color;g.fill()}if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
}
function ruler(){
  const km=111.2*Math.cos(degrees(view.y)*Math.PI/180)/view.k;
  const factor=10**Math.floor(Math.log10(km*112));
  const n=[5,2,1].map(z=>factor*z).find(z=>z/km<115)||factor;
  document.querySelector('#scale span').textContent=Number(n.toPrecision(2))+' km';
  document.querySelector('#scale b').style.width=n/km+'px';
}
function defaultNationColor(owner){return paintByCode[owner]||hues[(owner.charCodeAt(0)*7+owner.charCodeAt(1)*5)%hues.length];}
function countryFill(key){
  const owner=sovereign(world,key);
  if(!owner)return key==='GL'?'#49677b':'#49657b';
  return nationColorOverride(world,owner)||defaultNationColor(owner);
}
const alliancePalette=['#4ec4ac','#d8a763','#8d92ec','#df8db8','#80b9d4','#c3ce79','#e19b85','#a3acc4'];
function allianceColor(group){
  return alliancePalette[world.alliances.indexOf(group)%alliancePalette.length]||'#4ec4ac';
}
function displayFill(key){
  if(settings.civicView)return civicBands[civicBand(civicCompleted(world,key))].color;
  if(settings.treasuryView){const root=sovereign(world,key);return root?treasuryBands[treasuryBand(treasury(world,root))].color:'#536577';}
  if(!settings.allianceView)return countryFill(key);
  const group=allianceOf(world,key);return group?allianceColor(group):'#536577';
}
function drawUnitMark(x,y,type,size,fill,edge,isBase,angle=0,motion=null){
  if(!fits(x,y,size*2))return;
  gc.save();gc.translate(x,y);
  const glyph=smallArt[type]||smallArt[0];
  if(isBase){
    gc.fillStyle=fill;gc.strokeStyle=edge;gc.lineWidth=1.05;
    gc.beginPath();gc.roundRect(-size*1.12,-size*.82,size*2.24,size*1.64,2);gc.fill();gc.stroke();
    if(size>=3){gc.scale(size/35,size/27);gc.translate(-32,-20);gc.fillStyle='#f2f6fc';gc.fill(glyph,'evenodd')}
  }else{
    // Upright pictograms point north locally; rotate into the actual heading.
    // No backdrop circle: each mobile piece is an identifiable silhouette.
    gc.rotate((Number.isFinite(angle)?angle:0)+Math.PI/2);
    const z=Math.max(4.4,size*1.5);
    gc.scale(z/29,z/23);gc.translate(-32,-20);
    gc.lineJoin='round';gc.lineWidth=5;gc.strokeStyle='#112337';gc.stroke(glyph);
    gc.lineWidth=2.9;gc.strokeStyle=edge;gc.stroke(glyph);
    gc.fillStyle='#f0f4fa';gc.fill(glyph,'evenodd');
  }
  gc.restore();
}
// Draw at most one badge per alliance at a visible member anchor; smaller
// alternatives can be used if the largest is off-screen or overlaps labels.
function drawAllianceBadges(g,k,obstacles=[]){
 const drawn=new Set();if(!settings.allianceView||!settings.allianceLabels)return drawn;
 const top=document.getElementById('head').getBoundingClientRect().bottom+12,bottom=mapBottom()-14;
 const candidates=[];
 for(const key of centers){
  const a=paths[key],[x,y]=toPixel(...a.center);
  if(x<0||x>W||y<top||y>bottom||a.area*k*k<4)continue;
  candidates.push({key,x,y,area:a.area});
 }
 for(const {group,candidates:points} of allianceLabelCandidates(world,candidates)){
  const raw=allianceLabel(world,group),short=raw.length>25?raw.slice(0,24)+'…':raw;
  const label=short+' · '+group.length,face='700 12px Inter,Arial';g.font=face;
  const width=g.measureText(label).width+20;
  for(const point of points){
   const x=point.x,y=point.y-23;
   if(x-width/2<8||x+width/2>W-8||y-12<top||y+12>bottom||!labelClearance(obstacles,x,y,width,24))continue;
   if(labels.some(l=>Math.abs(l.x-x)<(l.width+width)/2+6&&Math.abs(l.y-y)<26))continue;
   g.save();g.fillStyle='#11293be8';g.strokeStyle=allianceColor(group);g.lineWidth=1.3;
   g.beginPath();g.roundRect(x-width/2,y-12,width,24,6);g.fill();g.stroke();
   nameAt(g,label,x,y,face,'#eef9ff',null);g.restore();
   labels.push({x,y,width});drawn.add(group);break;
  }
 }
 return drawn;
}
const settlementPaths=new Map();
let seamLoadStarted=false;
function ensureProvinceSeams(){
 if(seamLoadStarted||typeof provinceDisplaySeamRings!=='undefined')return;
 seamLoadStarted=true;
 // The extra cartography is not fetched or decoded for the initial game.
 // The relative classic script also works in the offline ZIP.
 const script=document.createElement('script');script.src='province-seams.js?rev=35';
 script.onload=()=>{settlementPaths.clear();invalidate();};
 document.head.append(script);
}
function settlementPathFor(id){
 if(settlementPaths.has(id))return settlementPaths.get(id);
 const row=provinceRows()[id];if(!row)return null;
 const rings=[...row[2],...(typeof provinceDisplaySeamRings==='undefined'?[]:provinceDisplaySeamRings(id))];
 const shape=new Path2D();for(const ring of rings)shape.addPath(shapePath(ring));
 const zone={shape,bounds:bounds(rings.flat())};settlementPaths.set(id,zone);return zone;
}
// Political cartography for fictional settled regions only. A unique colour
// encodes each sovereign, independent of the cosmetic map colour or alliance.
// Exact checks reject antialias blends rather than inventing tiny new states.
function decodedOwnerIds(rgba){
 const ids=new Uint16Array(rgba.length/4);
 for(let p=0,i=0;p<ids.length;p++,i+=4){
  const r=rgba[i];ids[p]=rgba[i+3]===0?0:rgba[i+3]===255&&r>0&&rgba[i+1]===(r*73&255)&&rgba[i+2]===(r*151&255)?r:256;
 }
 return ids;
}
function paintOwnerEdges(ids,w,h,out,selected=[]){
 // A pair sampled across each pixel handles a blended one-pixel seam.
 // Coast edges are already painted by the map; only highlight them on selection.
 const a=selected[0]||-1,b=selected[1]||-1;
 const pair=(u,v)=>{
  if(u===v||u===256||v===256)return 0;
  if(u===a||v===a)return 2;
  if(u===b||v===b)return 3;
  return u&&v?1:0;
 };
 const colors=[[0,0,0,0],[16,35,56,220],[126,205,255,240],[255,146,142,240]];
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,c=ids[i];let e=pair(ids[i-1],ids[i+1])||pair(ids[i-w],ids[i+w])||pair(c,ids[i+1])||pair(c,ids[i+w]);
  // Diagonal shores and narrow mixed-pixel seams.
  if(!e&&c===256)e=pair(ids[i-w-1],ids[i+w+1])||pair(ids[i-w+1],ids[i+w-1]);
  if(e){let j=i*4;out[j]=colors[e][0];out[j+1]=colors[e][1];out[j+2]=colors[e][2];out[j+3]=colors[e][3];}
 }
}
const displayOwnerIndices=new Map(Object.keys(atlas).sort().map((key,i)=>[key,i+1]));
let ownershipCanvas,ownershipContext,edgeCanvas,edgeContext;
function ownerMaskColor(key){
 const i=displayOwnerIndices.get(key)||254;
 return 'rgb('+i+','+(i*73&255)+','+(i*151&255)+')';
}
function paintSettledOwnershipEdges(g,nations,zones,lakeCount=0){
 // Recompute only when the static map is dirty and a claim is visible.
 // Resolution is bounded independently of simulation/graphics settings.
 const scale=Math.min(1.4,px,Math.sqrt(950000/Math.max(1,W*H)));
 const w=Math.max(2,Math.round(W*scale)),h=Math.max(2,Math.round(H*scale));
 if(!ownershipCanvas){
  ownershipCanvas=document.createElement('canvas');ownershipContext=ownershipCanvas.getContext('2d',{willReadFrequently:true});
  edgeCanvas=document.createElement('canvas');edgeContext=edgeCanvas.getContext('2d');
 }
 if(ownershipCanvas.width!==w||ownershipCanvas.height!==h){ownershipCanvas.width=edgeCanvas.width=w;ownershipCanvas.height=edgeCanvas.height=h;}
 const m=ownershipContext;m.resetTransform();m.clearRect(0,0,w,h);
 m.setTransform(w/W,0,0,h/H,0,0);placeWorld(m);
 for(const [root,path] of nations){m.fillStyle=ownerMaskColor(root);m.fill(path);}
 for(const z of zones){m.save();m.clip(z.parent);m.fillStyle=ownerMaskColor(z.root);m.fill(z.shape);m.restore();}
 m.resetTransform();
 const ids=decodedOwnerIds(m.getImageData(0,0,w,h).data);
 const edge=edgeContext.createImageData(w,h);
 paintOwnerEdges(ids,w,h,edge.data,picks.map(k=>displayOwnerIndices.get(k)));
 edgeContext.putImageData(edge,0,0);
 g.save();g.setTransform(px,0,0,px,0,0);g.imageSmoothingEnabled=true;g.drawImage(edgeCanvas,0,0,W,H);g.restore();
 // Borders retain the original ownership raster. For label placement only,
 // remove the visible lake artwork from the sample mask. The water overlay
 // is painted later on the actual map and must never contain country text.
 // Skip this second readback entirely when no lake is visible.
 let labelIds=ids;
 if(lakeCount>0){
  m.save();
  m.setTransform(w/W,0,0,h/H,0,0);placeWorld(m);
  m.globalCompositeOperation='destination-out';m.fillStyle='#fff';
  m.fill(visibleLakes,'evenodd');m.strokeStyle='#fff';m.lineWidth=.75/view.k;m.stroke(visibleLakes);
  m.restore();
  labelIds=decodedOwnerIds(m.getImageData(0,0,w,h).data);
 }
 return {ids:labelIds,w,h,sx:w/W,sy:h/H};
}

// Keep a globe-scale country name away from the compact symbol at its
// map anchor. Only the text moves; map geometry and symbols never move.
function countryLabelPosition(x,y,width,font,offset,placed,screenW,top,bottom,selected,obstacles=[]){
  const ys=offset?[y-offset,y+offset+8]:[y];
  for(const py of ys){
    if(x-width/2<0||x+width/2>screenW||py-font/2-2<top||py+font/2+2>bottom||!labelClearance(obstacles,x,py,width,font))continue;
    if(!selected&&placed.some(l=>Math.abs(l.x-x)<(l.width+width)/2&&Math.abs(l.y-py)<font+6))continue;
    return {x,y:py,width};
  }
  return null;
}
// Find contiguous visible horizontal runs in the settled-owner raster.
 // Only build this index when there are visible transferred regions.
 function ownerLabelRuns(mask,top,bottom){
  const {ids,w,h,sy}=mask,byOwner=new Map(),stride=Math.max(1,Math.floor(6*sy));
  for(let y=Math.max(0,Math.ceil(top*sy));y<Math.min(h,Math.floor(bottom*sy));y+=stride){
   for(let x=0;x<w;){
    const id=ids[y*w+x],start=x++;
    while(x<w&&ids[y*w+x]===id)x++;
    if(!id||id===256||x-start<4)continue;
    if(!byOwner.has(id))byOwner.set(id,[]);
    byOwner.get(id).push([start,x-1,y]);
   }
  }
  return byOwner;
 }
 function ownedLabelRectangle(mask,id,x,y,width,font){
  const {ids,w,h,sx,sy}=mask;
  const left=Math.floor((x-width/2)*sx),right=Math.ceil((x+width/2)*sx),top=Math.floor((y-font/2-2)*sy),bottom=Math.ceil((y+font/2+2)*sy);
  if(left<0||right>=w||top<0||bottom>=h)return false;
  for(let r=top;r<=bottom;r++)for(let c=left;c<=right;c++)if(ids[r*w+c]!==id)return false;
  return true;
 }
 // Text has a two-pixel outline; obstacles are measured in CSS pixels.
 function labelClearance(obstacles,x,y,width,font){
  return !obstacles.some(r=>x+width/2>r.left&&x-width/2<r.right&&y+font/2+2>r.top&&y-font/2-2<r.bottom);
 }
 function mapLabelObstacles(){
  const boxes=[];
  for(const id of ['matchbar','time','nav','signature','scale','treasuryLegend','mapPrompt']){
   const e=document.getElementById(id);if(!e||e.hidden)continue;
   const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)continue;
   // The studio mark rotates within a square; reserve its full sweep.
   const pad=id==='signature'?Math.ceil(Math.hypot(r.width,r.height)/2-Math.min(r.width,r.height)/2)+4:4;
   boxes.push({left:r.left-pad,right:r.right+pad,top:r.top-pad,bottom:r.bottom+pad});
  }
  return boxes;
 }
 function settledLabelPosition(mask,runs,id,x,y,width,font,placed,top,bottom,selected,obstacles=[]){
  const {sx,sy}=mask,half=width/2;
  const candidates=[];
  for(const [a,b,row] of runs||[]){
   const py=(row+.5)/sy,left=(a+1)/sx+half,right=b/sx-half;
   if(left>right||py-font/2-2<top||py+font/2+2>bottom)continue;
   const mid=(left+right)/2,near=Math.max(left,Math.min(right,x));
   // Prefer original anchor when still owned, otherwise nearby intact land.
   const choices=near===mid?[mid]:[near,mid];
   // A blocked anchor can move horizontally along an owned land run.
   // Add only obstacle-edge alternatives when the preferred point is covered.
   if(!labelClearance(obstacles,near,py,width,font)){
    for(const r of obstacles)if(py+font/2+2>r.top&&py-font/2-2<r.bottom){
     for(const p of [r.left-half,r.right+half])if(p>=left&&p<=right&&!choices.includes(p))choices.push(p);
    }
   }
   for(const px of choices){
    if(!labelClearance(obstacles,px,py,width,font))continue;
    if(!selected&&placed.some(l=>Math.abs(l.x-px)<(l.width+width)/2&&Math.abs(l.y-py)<font+6))continue;
    candidates.push({x:px,y:py,width,score:(px-x)**2+(py-y)**2});
   }
  }
  candidates.sort((a,b)=>a.score-b.score||a.y-b.y||a.x-b.x);
  for(const q of candidates)if(ownedLabelRectangle(mask,id,q.x,q.y,width,font))return {x:q.x,y:q.y,width};
  return null;
 }
// Keep water labels at their geographic anchors, only when the entire
// rendered text fits the visible map and clears its fixed overlays.
function drawOceanLabels(g,k,top,bottom,obstacles=[]){
 if(!settings.labels||k<2)return;
 const font=clamp(k*2.8,11,15),maxWidth=Math.min(k*(k<8?27:11),190);
 g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle='#9ccce587';g.font='italic '+font+'px Georgia';
 for(const [i,[name,x,y]] of oceans.entries()){
  if(k<8&&i>4)break;
  const [a,b]=toPixel(x,project(y));
  if(!fits(a,b,180))continue;
  const str=name.split('').join(' '),width=Math.min(g.measureText(str).width,maxWidth)+4,height=font+2;
  if(a-width/2<0||a+width/2>W||b-height/2-2<top||b+height/2+2>bottom||!labelClearance(obstacles,a,b,width,height))continue;
  if(labels.some(l=>Math.abs(l.x-a)<(l.width+width)/2&&Math.abs(l.y-b)<18))continue;
  g.fillText(str,a,b,maxWidth);
 }
 g.restore();
}
function drawMap(){
  provinceFrame++;
  dirty=false;const g=base,k=view.k;
  const [x0,y0]=toMap(-1,-1),[x1,y1]=toMap(W+1,H+1);
  let gradient=g.createLinearGradient(0,0,0,H);gradient.addColorStop(0,'#102740');gradient.addColorStop(.6,'#143957');gradient.addColorStop(1,'#112d45');
  g.fillStyle=gradient;g.fillRect(0,0,W,H);
  g.save();placeWorld(g);
  if(settings.grid){
    const step=k<5?15:k<12?10:k<30?5:k<74?2:k<160?1:k<500?.5:.1;
    g.beginPath();
    for(let i=Math.ceil(x0/step)*step;i<=x1;i+=step){g.moveTo(i,y0);g.lineTo(i,y1)}
    for(let y=-88;y<=88;y+=step){
      const v=project(y);if(v<y0||v>y1)continue;
      g.moveTo(x0,v);g.lineTo(x1,v)
    }
    g.lineWidth=.7/k;g.strokeStyle='#8bbeda24';g.stroke();
  }
  const earth=new Path2D(),selection=new Map(),land=new Map();visible=[];
  for(const r of allShapes){
    if(r.a>x1||r.c<x0||r.b>y1||r.d<y0||r.area*k*k<.18)continue;
    visible.push(r);if(!land.has(r.key))land.set(r.key,new Path2D());
    const p=r.path;
    land.get(r.key).addPath(p);earth.addPath(p);
  }
  g.lineJoin='round';g.lineCap='round';
  const step=clamp(k/7,.36,1);
  for(const [width,col] of [[24,'#50a6cf13'],[13,'#58b5dd1f'],[6,'#6ec3e434']]){
    g.lineWidth=width*step/k;g.strokeStyle=col;g.stroke(earth);
  }
  // Paint the union per sovereign: stroke first, fill second. The fill
  // covers shared internal strokes, while the exterior border remains.
  const nations=new Map();
  for(const [key,path] of land){
    const root=sovereign(world,key)||key;
    if(!nations.has(root))nations.set(root,new Path2D());
    nations.get(root).addPath(path);
  }
  // Single outside/coast outline instead of repeated country polygon strokes.
  g.strokeStyle='#152839bb';g.lineWidth=2*clamp(k*.19,.62,1.23)/k;g.stroke(earth);
  for(const [root,path] of nations){
    g.fillStyle=displayFill(root);g.fill(path);
    if(picks.includes(root))selection.set(root,path);
  }
  if(!settings.allianceView&&!settings.treasuryView&&!settings.civicView)for(const [key,path] of land){
    const c=civilFor(world,key);if(!c)continue;
    const shape=paths[key]?.group[0];if(!shape)continue;
    const split=shape.c-(shape.c-shape.a)*c.support;
    g.save();g.clip(path);g.fillStyle=revoltMapColor(c.flag);g.globalAlpha=.82;
    g.fillRect(split,y0,Math.max(0,x1-split),y1-y0);
    g.globalAlpha=1;g.strokeStyle='#f4ddad';g.lineWidth=1.2/k;g.setLineDash([4/k,4/k]);
    g.beginPath();g.moveTo(split,y0);g.lineTo(split,y1);g.stroke();g.restore();
  }
  for(const [key,path] of land){
    if(settings.provinces&&k>10&&sharedAdminLines[key]){
      g.save();g.clip(path);
      const set=paths[key];
      if(!set.sub)set.sub=sharedAdminLines[key].map(a=>({...bounds(a),path:linePath(a)}));
      set.visibleProvinces=new Path2D();set.provinceFrame=provinceFrame;
      g.globalAlpha=clamp((k-10)/15,0,1);g.strokeStyle='#101f344f';g.lineWidth=.92/k;
      for(let p of set.sub){
        if(p.a>x1||p.c<x0||p.b>y1||p.d<y0)continue;
        set.visibleProvinces.addPath(p.path);
      }
      g.stroke(set.visibleProvinces);g.restore();
    }
  }
  // Paint settled map provinces only, clipped to the original game land.
  // Cache paths lazily so unclaimed regions add no work to normal redraws.
  const settlementGroups=new Map(),paintedSettlements=[];
  for(const id of claimedProvinces(world)){
    const row=provinceRows()[id],root=provinceOwner(world,id),parent=land.get(row[0]);
    if(!root||!parent)continue;
    const zone=settlementPathFor(id);
    const b=zone.bounds;if(b.a>x1||b.c<x0||b.b>y1||b.d<y0)continue;
    // Same-owner neighbouring tiles share a single fill, suppressing
    // hairline antialias seams before the ownership border pass.
    const groupKey=row[0]+':'+root;
    let group=settlementGroups.get(groupKey);
    if(!group){group={parent,root,shape:new Path2D()};settlementGroups.set(groupKey,group);}
    group.shape.addPath(zone.shape);
  }
  for(const zone of settlementGroups.values()){
    g.save();g.clip(zone.parent);g.fillStyle=displayFill(zone.root);g.fill(zone.shape);g.restore();paintedSettlements.push(zone);
  }
  const lakeCount=lakesInView(x0,y0,x1,y1,k);
  let ownerLabelMask=null;
  if(paintedSettlements.length){ensureProvinceSeams();ownerLabelMask=paintSettledOwnershipEdges(g,nations,paintedSettlements,lakeCount);}
  paintLakes(g,k);
  refreshSharedBorders(x0,y0,x1,y1);paintSharedBorders(g,k,paintedSettlements.length>0);
  for(let [key,path] of paintedSettlements.length?[]:selection){
    const side=picks.indexOf(key);
    // Draw only the portion outside the selected union. This suppresses
    // internal source borders when connected territories are selected.
    const outside=new Path2D();outside.rect(x0-10,y0-10,x1-x0+20,y1-y0+20);outside.addPath(path);
    g.save();g.clip(outside,'evenodd');g.strokeStyle=ink[side];g.lineWidth=4.6/k;g.stroke(path);g.restore();
  }
  g.restore();
  labels=[];
  labelPaint.clearRect(0,0,W,H);
  const labelTop=document.getElementById('head').getBoundingClientRect().bottom+5,labelBottom=mapBottom()-5;
  const obstacles=mapLabelObstacles();
  const labeledAlliances=drawAllianceBadges(g,k,obstacles);
  const labelGroups=new Map(),settledRuns=ownerLabelMask?ownerLabelRuns(ownerLabelMask,labelTop,labelBottom):null;
  for(const key of centers){
    const root=sovereign(world,key)||key;
    // The largest source polygon supplies a readable anchor on land.
    if(!labelGroups.has(root))labelGroups.set(root,{anchor:key,area:0,span:0});
    const item=labelGroups.get(root);item.area+=paths[key].area;item.span=Math.max(item.span,paths[key].span);
  }
  const ordered=[...new Set([...picks.filter(Boolean),...labelGroups.keys()])];
  for(let owner of ordered){
    const item=labelGroups.get(owner),ownerId=displayOwnerIndices.get(owner),runs=settledRuns?.get(ownerId);
    if(!item||(!nations.has(owner)&&!runs?.length))continue;
    const key=item.anchor,a=paths[key],span=runs?.length?runs.reduce((max,[l,r])=>Math.max(max,(r-l+1)/ownerLabelMask.sx),0):item.span*k;
    const selected=picks.includes(owner);
    if(!selected&&labeledAlliances.has(allianceOf(world,owner)))continue;
    const [x,y]=toPixel(...a.center);
    if((!runs?.length&&!fits(x,y,10))||warAt(world,owner)&&k>8)continue;
    const name=(nationNameOverride(world,owner)||smallNames[owner]||atlas[owner].name).toUpperCase();
    let font=clamp(Math.sqrt(span)*1.16,11,19);
    if(k>80&&span>W*1.6)continue;
    if((!settings.labels||span<name.length*5.45||span<32)&&!selected)continue;
    const str=span>name.length*13&&name.length<13?name.split('').join(' '):name;
    const face='700 '+Math.round(font)+'px Barlow, Arial';labelPaint.font=face;
    const width=labelPaint.measureText(str).width+10;
    const offset=k<9?24:selected&&span<35?19:0;
    const label=ownerLabelMask
      ?settledLabelPosition(ownerLabelMask,runs,ownerId,x,y-offset,width,font,labels,labelTop,labelBottom,selected,obstacles)
      :countryLabelPosition(x,y,width,font,offset,labels,W,labelTop,labelBottom,selected,obstacles);
    if(!label)continue;
    if(!ownerLabelMask&&selected&&span<35)dot(g,x,y,8,tint[picks.indexOf(owner)],'#fff',2);
    nameAt(labelPaint,str,label.x,label.y,face,selected?'#fff':'#f4f6f2ee','#14243ad9',2.6);
    labels.push(label);
  }
  drawOceanLabels(g,k,labelTop,labelBottom,obstacles);
  drawMapCities(g,k,labelPaint,cityPinObstacles());
  for(const c of Object.values(world.revolts?.civil||{})){
    if(!paths[c.key])continue;const [x,y]=toPixel(...paths[c.key].center);if(!fits(x,y,30))continue;
    const label='CIVIL WAR · '+Math.round(c.support*100)+'%';
    g.save();g.font='700 10px Inter,Arial';const width=g.measureText(label).width+12;
    g.fillStyle='#17283bea';g.strokeStyle=revoltMapColor(c.flag);g.lineWidth=1.4;
    g.beginPath();g.roundRect(x-width/2,y-32,width,19,5);g.fill();g.stroke();nameAt(g,label,x,y-22,'700 10px Inter,Arial','#fff',null);g.restore();
  }
  ruler();
}
function drawLink(A,B,color){
  const [x,y]=A,[u,v]=B,d=Math.hypot(u-x,v-y);
  if(d<36||d>W*1.4)return;
  const bx=(x+u)/2,by=(y+v)/2-Math.min(d*.32,110);
  gc.save();gc.beginPath();gc.moveTo(x,y);gc.quadraticCurveTo(bx,by,u,v);
  gc.strokeStyle='#09172588';gc.lineWidth=4;gc.stroke();
  gc.setLineDash([5,5]);gc.strokeStyle=color;gc.lineWidth=2;gc.stroke();
  gc.translate(u,v);gc.rotate(Math.atan2(v-by,u-bx));gc.fillStyle=color;
  gc.beginPath();gc.moveTo(0,0);gc.lineTo(-12,5);gc.lineTo(-12,-5);gc.fill();gc.restore();
}
function isStrategic(s){return Math.max(s.W,s.H)*view.k/s.k<Math.min(W*.42,250)}
function drawBattle(s){
  const p=view.k/s.k,w=s.W*p,h=s.H*p,[x,y]=toPixel(s.x,s.y);
  if(x>W||y>H||x+w<0||y+h<0)return;
  const strategic=isStrategic(s);
  if(!strategic&&s.ticks>0&&!settings.allianceView&&!settings.treasuryView&&!settings.civicView){
    if(s.pathVersion!==s.version){s.pathVersion=s.version;s.frontLine=contours(s)}
    gc.save();placeWorld(gc);
    if(!s.clip){
      s.clip=new Path2D();
      for(const key of warTerritories(s))for(const r of paths[key].group)if(r.a<s.x+s.W/s.k&&r.c>s.x&&r.b<s.y+s.H/s.k&&r.d>s.y)s.clip.addPath(r.path);
    }
    gc.clip(s.clip);
    gc.translate(s.x,s.y);gc.scale(1/s.k,1/s.k);
    gc.beginPath();gc.rect(0,0,s.W,s.H);gc.clip();
    gc.fillStyle=countryFill(s.codes[0]);gc.fillRect(0,0,s.W,s.H);gc.fillStyle=countryFill(s.codes[1]);gc.fill(s.frontLine,'evenodd');
    if(settings.provinces&&view.k>10){
      gc.save();gc.scale(s.k,s.k);gc.translate(-s.x,-s.y);
      gc.lineJoin='round';gc.lineWidth=.92/view.k;
      gc.strokeStyle='#06193465';gc.globalAlpha=clamp((view.k-10)/15,0,1);
      for(const k of warTerritories(s))if(paths[k].provinceFrame===provinceFrame&&paths[k].visibleProvinces)gc.stroke(paths[k].visibleProvinces);
      gc.restore();
    }
    gc.lineJoin='round';gc.lineWidth=6/p;gc.strokeStyle='#ffdc8758';gc.stroke(s.frontLine);
    gc.lineWidth=2/p;gc.strokeStyle='#fff3b9';gc.stroke(s.frontLine);
    gc.save();gc.scale(s.k,s.k);gc.translate(-s.x,-s.y);paintLakes(gc,view.k);paintSharedBorders(gc,view.k);gc.restore();
    gc.restore();
  }
  if(strategic){
    const a=s.codes.map(k=>toPixel(...paths[k].center));drawLink(a[0],a[1],'#ffdb78');
    const tx=x+w/2,ty=y+h/2;
    dot(gc,tx,ty,13,'#142333','#ffda8f',1.6);
    nameAt(gc,'⚔︎',tx,ty,'bold 17px Arial','#ffcb72');
    return;
  }
  const r=clamp(Math.sqrt(p)*2.55,1.75,7.4);
  for(const b of s.bases){
    const [a,c]=loc(s,b.x,b.y);drawUnitMark(a,c,b.type,r*1.35,b.side?'#712b39':'#153e65',ink[b.side],true);
  }
  for(const u of [...s.units.filter(u=>!airbornePiece(u)),...s.units.filter(airbornePiece)]){
    const [a,b]=loc(s,u.x,u.y);if(!fits(a,b,96))continue;const m=UnitMotion.sample(u,world.time,.18);drawUnitMark(a,b,u.type,Math.max(2.3,r*(airbornePiece(u)?1.12:.85)),u.side?'#8e2230':'#143d8d',ink[u.side],false,m.angle,m);
  }
  for(let sh of s.shots){
    const [a,b]=loc(s,sh.tx,sh.ty);
    if(sh.raid){dot(gc,a,b,p*15*(1.12-sh.ttl),'#ffb74240','#fcde93',1.8);continue}
    const [xx,yy]=loc(s,sh.x,sh.y);
    gc.beginPath();gc.moveTo(xx,yy);gc.lineTo(a,b);gc.strokeStyle=sh.side?'#ff92919c':'#c3e8ff9c';gc.lineWidth=1.3;gc.stroke();
    dot(gc,a,b,sh.heavy?3.2:1.8,'#ffdf93');
  }
  const marked=[];
  for(let c of s.towns){
    const [a,b]=loc(s,c.x,c.y);if(!fits(a,b))continue;
    dot(gc,a,b,c.capital?7:3.5,c.side?'#862037':'#113579',c.capital?'#ffe29b':'#ebf8ff',1.5);
    if(c.capital)nameAt(gc,'★',a,b,'12px Arial','#ffdc84');
    if(!settings.cities||(!c.capital&&marked.some(m=>Math.abs(a-m[0])<74&&Math.abs(b-m[1])<26)))continue;
    nameAt(gc,c.name,a,b-17,'700 '+(c.capital?15:12)+'px Inter,Arial','#fff5da','#162737c9',3.5);
    marked.push([a,b]);
  }
  for(const pt of s.rally)if(pt){
    const [a,b]=loc(s,pt.x,pt.y);dot(gc,a,b,14+2*Math.sin(world.time*4),'#ffcf6728','#ffdc76',2);
    nameAt(gc,'⚑',a,b,'18px Arial','#ffe398');
  }
}
function drawGarrisons(){
  const r=clamp(Math.sqrt(view.k)*.8,2.9,8.4);
  for(const [key,g] of Object.entries(world.garrisons||{})){
    const color=displayFill(key),total=g.bases.length+g.units.length;
    // At globe scale, a compact count keeps standing forces visible instead
    // of stacking hundreds of unreadable individual symbols.
    if(view.k<9&&total){
      const [x,y]=toPixel(...paths[key].center);
      if(fits(x,y)){drawUnitMark(x,y,4,6,'#172c40',color,true);nameAt(gc,String(total),x,y+13,'bold 10px Arial','#eee','#172737',2)}
      continue;
    }
    for(const b of g.bases){const [x,y]=toPixel(b.x,b.y);drawUnitMark(x,y,b.type,r*1.25,'#1d3047',color,true)}
    for(const u of [...g.units.filter(u=>!airbornePiece(u)),...g.units.filter(airbornePiece)]){if(u.peaceReserve)continue;const [x,y]=toPixel(u.x,u.y);if(!fits(x,y,96))continue;const m=UnitMotion.sample(u,world.time,11);drawUnitMark(x,y,u.type,Math.max(3,r*(airbornePiece(u)?1.05:.75)),'#24384c',color,false,m.angle,m)}
  }
}
function draw(){
  if(dirty)drawMap();
  gc.drawImage(bg,0,0,W,H);
  if(picks[0]&&picks[1]){
    drawLink(...picks.map(k=>toPixel(...atlas[k].cities[0].slice(1,3))),allies(world,...picks)?'#4ec4ac':'#ffdd82');
  }
  drawGarrisons();
  for(const s of world.wars)drawBattle(s);
  if(cursorKey&&!current()&&!claimedProvinces(world).some(id=>provinceOwner(world,id)===cursorKey||sovereign(world,provinceRows()[id][0])===cursorKey)){
    gc.save();placeWorld(gc);gc.strokeStyle='#ffdfa1';gc.lineWidth=3.8/view.k;
    const united=new Path2D();for(const key of territoriesOf(world,cursorKey))for(let r of paths[key].group)united.addPath(r.path);
    const [x0,y0]=toMap(-4,-4),[x1,y1]=toMap(W+4,H+4),outside=new Path2D();
    outside.rect(x0,y0,x1-x0,y1-y0);outside.addPath(united);
    gc.clip(outside,'evenodd');gc.stroke(united);gc.restore();
  }
}

window.addEventListener("forty-atlas-graphics",()=>{resize();invalidate()});
