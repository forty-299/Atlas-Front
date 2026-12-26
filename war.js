'use strict';
const powers=Object.keys(atlas).filter(k=>atlas[k].cities.length).sort((a,b)=>atlas[a].name.localeCompare(atlas[b].name));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const degrees=y=>-Math.atan(Math.sinh(y*.8*Math.PI/180))*180/Math.PI/.8;
const project=lat=>-Math.asinh(Math.tan(lat*Math.PI/180*.8))*180/Math.PI/.8;
const TROOPS=[84,32,37,28,25,23,28,26,24,22];
const MODES=['army','navy','air','recruit','fort'];
const LEVELS=['Cadet','Regular','Veteran'];
const coastMemo=new Map();
function overWater(a,b) {
  const key=[a.id,b.id].sort().join('>');
  if(coastMemo.has(key)) return coastMemo.get(key);
  let streak=0,wet=0,max=0,d=dist(a,b),n=Math.ceil(d*10);
  for(let i=1;i<n;i++){
    let y=(90-degrees(a.y+(b.y-a.y)*i/n))*10|0,x=(180+a.x+(b.x-a.x)*i/n)*10|0;
    const row=coast[y]||[];
    let j=0;while(j<row.length&&row[j]<=x)j++;
    if(j%2)streak=0;else {max=Math.max(max,++streak);wet++}
    if(max>=6)break;
  }
  const result=max>=6||wet>=2&&wet/n>.35;
  coastMemo.set(key,result);return result;
}
function mobilize(s,code,team) {
  s.sides[code]=team;
  atlas[code].cities.forEach(([name,x,y,port],i)=>{
    const c={name,x,y,code,port,side:team,capital:!i,id:code+i,units:TROOPS[i]||20,fort:0,wait:0,industry:0};
    s.cities.push(c);
  });
}
function royale(home='FR',rival='DE',level=1,count=5,sequence){
  const s=campaign(home,rival,level);
  s.royal=true;
  const others=powers.filter(k=>k!==home&&k!==rival);
  const weight=k=>{
    const [_,x,y]=atlas[k].cities[0];
    return Math.min(...s.cities.map(c=>dist(c,{x,y})))-Math.min(3,atlas[k].cities.length/1.6)
  };
  s.nations=sequence||[home,rival,...others.sort((a,b)=>weight(a)-weight(b)).slice(0,count-2)];
  s.plans=s.nations.map((code,j)=>{
    if(j>1)mobilize(s,code,j);

    return s.nextAI+j*1.17;
  });
  s.fallen=[];
  return s;
}
function upgrade(s,c,side=0){
  if(!c||c.side!==side||s.ended)return 'Select your own city';
  if(c.industry>=2)return 'Industry already at maximum';
  c.industry++;log(s,c,'Industry level '+c.industry,side,'industry');return '';
}
function campaign(home='FR',rival='DE',level=1) {
  const s={home,rival,level,sides:{},cities:[],orders:[],time:0,nextAI:[14,10,6][level],seed:31415,events:[],first:true,ended:'',wins:0,taken:0,losses:0};
  mobilize(s,home,0);mobilize(s,rival,1);return s;
}
const lookup=(s,id)=>s.cities.find(c=>c.id===id);
const owned=(s,side)=>s.cities.filter(c=>c.side===side);
const strength=c=>Math.floor(c.units)+Math.ceil(c.fort);
const force=(s,side)=>owned(s,side).reduce((x,c)=>x+Math.floor(c.units),0)+s.orders.reduce((x,o)=>x+(o.side===side?o.units:0),0);
const production=c=>(c.capital?1.05:.57)*(1+.35*c.industry);
const recruits=(s,side)=>owned(s,side).reduce((v,c)=>v+production(c),0);
const dispatch=(c,p)=>Math.max(0,Math.min(Math.floor(c.units)-1,Math.floor(c.units*p/100)));
function route(a,b,method){
  if(method==='air'||method==='navy')return {kind:method};
  return {kind:overWater(a,b)||dist(a,b)>25?'lift':'army'};
}
function obstacle(s,a,b,method,side,p) {
  if(!a||a.side!==side||s.ended)return 'Select one of your cities.';
  if(method==='recruit'||method==='fort'){
    if(method==='fort'&&a.fort>0)return 'A fort is already standing here.';
    if(method==='recruit'&&a.units>=160)return 'Garrison full. Move some troops first.';
    return '';
  }
  if(!b||a.id===b.id)return 'Choose another city.';
  if(method==='air'){
    if(a.wait>0)return 'Airfield ready in '+Math.ceil(a.wait)+'s.';
    if(b.side===side)return 'Choose an enemy city to strike.';
  } else{
    if(dispatch(a,p)<1)return 'Recruit troops or wait for reinforcements.';
    if(method==='navy'&&(!a.port||!b.port))return 'Fleets need a port at both ends. Try Army.';
  }
  return '';
}
function log(s,c,text,side,kind) {
  s.events.unshift({time:s.time,x:c.x,y:c.y,id:c.id,text,side,kind});s.events.length=Math.min(s.events.length,16);
}
function order(s,a,b,method='army',p=65,side=0) {
  const why=obstacle(s,a,b,method,side,p); if(why)return why;
  if(method==='recruit'||method==='fort'){
    const fort=method==='fort';
    if(fort)a.fort=30;else a.units+=30;
    log(s,a,fort?'Fort built':'+30 troops',side,method);return '';
  }
  const {kind}=route(a,b,method),amount=kind==='air'?0:dispatch(a,p);
  if(kind==='air')a.wait=10;
  a.units-=amount;
  const d=dist(a,b);
  const duration={army:2.1+Math.min(11,d*.58),lift:5+Math.min(12,d*.145),navy:2.5+Math.min(9,d*.24),air:1+Math.min(3,d*.11)}[kind];
  s.orders.push({side,from:a.id,to:b.id,units:amount,kind,age:0,duration});
  return '';
}
function damage(c,count){
  let soak=Math.min(c.fort,count);
  c.fort-=soak;c.units-=count-soak;
}
function arrival(s,o){
  const b=lookup(s,o.to);
  if(o.kind==='air'){
    if(b.side===o.side)return;
    const hit=Math.min(strength(b)-1,32);damage(b,hit);
    log(s,b,'Strike −'+hit,o.side,'air');return;
  }
  if(o.side===b.side){
    b.units+=o.units;log(s,b,'+'+o.units,b.side,'relief');return;
  }
  let n=o.units+(o.kind==='navy'?12:0),old=strength(b);
  damage(b,n);
  if(b.units<0){
    b.units=Math.max(1,-b.units);b.side=o.side;b.fort=0;b.wait=4;
    if(o.side===0)s.taken++;else s.losses++;
    log(s,b,b.name+(s.royal?' captured':o.side?' lost':' taken'),b.side,'capture');
  }else{
    b.units=Math.max(1,b.units);log(s,b,'Held · −'+Math.min(n,old),b.side,'held');
  }
}
function rand(s){
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296;
}
function opponent(s,team=1){
  const us=owned(s,team),them=s.cities.filter(c=>c.side!==team);if(!us.length||!them.length)return;
  const incoming=b=>s.orders.filter(o=>o.to===b.id&&o.side!==team).reduce((v,o)=>v+o.units,0);
  if(s.level>0){
    const defend=us.find(b=>incoming(b)>strength(b)&&!b.fort);
    if(defend&&rand(s)<.25*s.level)order(s,defend,null,'fort',0,team);
  }
  if(s.royal&&s.time>35&&s.level&&us.length)upgrade(s,us[0],team);
  let best=-Infinity,pick;
  const p=[52,67,78][s.level];
  for(const a of us)for(const b of them){
    const d=dist(a,b);
    let mode=a.port&&b.port&&overWater(a,b)?'navy':'army';
    if(obstacle(s,a,b,mode,team,p))continue;
    let score=dispatch(a,p)-strength(b)-Math.min(32,d*2.2)+rand(s)*[38,17,8][s.level]-(incoming(a)>0?15:0)+(b.capital?6:0);
    if(score>best){pick={a,b,mode};best=score}
  }
  if(!pick)return;
  const {a,b,mode}=pick;
  if(s.level&&dispatch(a,p)<strength(b)+4&&rand(s)<.55)order(s,a,b,'air',p,team);
  if(s.level>0&&a.units<95)order(s,a,null,'recruit',p,team);
  if(a.units>=8){
    // Use a second garrison when a full-strength city can absorb a solo attack.
    const push=s.time>90&&strength(b)>dispatch(a,p)&&s.level>0;
    if(push){
      const reserve=us.filter(x=>x!==a&&x.units>35&&!incoming(x)).sort((x,y)=>y.units-x.units)[0];
      if(reserve)order(s,reserve,b,'army',p,team);
    }
    order(s,a,b,mode,push?Math.max(82,p):p,team);
  }
}
function tick(s,dt){
  if(s.ended)return;
  s.time+=dt;
  for(const c of s.cities){
    c.wait=Math.max(0,c.wait-dt);
    if(c.units<125)c.units+=dt*production(c)*(c.side?[.75,1,1.15][s.level]:1);
  }
  for(const o of s.orders)o.age+=dt;
  // Opposing columns meet on the road before reaching their destinations.
  for(const a of s.orders)for(const b of s.orders){
    if(a.side>=b.side||a.kind!==b.kind||!a.units||!b.units||a.to!==b.from||b.to!==a.from||a.age/a.duration+b.age/b.duration<1)continue;
    const clash=Math.min(a.units,b.units);a.units-=clash;b.units-=clash;
    const x=lookup(s,a.from),y=lookup(s,a.to),t=Math.min(1,a.age/a.duration);
    log(s,{x:x.x+(y.x-x.x)*t,y:x.y+(y.y-x.y)*t},'Clash −'+clash,a.units?a.side:b.side,'battle');
  }
  s.orders=s.orders.filter(o=>{
    if(!o.units&&o.kind!=='air')return false;
    if(o.age<o.duration)return true;
    arrival(s,o);return false;
  });
  if(s.royal){
    const alive=s.nations.map((_,j)=>s.cities.some(c=>c.side===j)||s.orders.some(o=>o.side===j&&o.units));
    for(let i=0;i<alive.length;i++)if(!alive[i]&&!s.fallen.includes(i)){
      s.fallen.push(i);
      const town=s.cities.find(c=>c.code===s.nations[i]);
      log(s,town,atlas[s.nations[i]].name+' eliminated',town.side,'capture');
    }
    if(!alive[0])s.ended='defeat';
    else if(alive.filter(Boolean).length===1)s.ended='victory';
    else for(let team=1;team<alive.length;team++)if(alive[team]&&s.time>=s.plans[team]){
      opponent(s,team);s.plans[team]=s.time+[11,8.5,6][s.level]*(.9+.2*rand(s));
    }
    return;
  }
  for(let side=0;side<2;side++){
    if(!owned(s,side).length&&!s.orders.some(o=>o.side===side&&o.units)){
      s.ended=side?'victory':'defeat';return;
    }
  }
  if(s.time>=s.nextAI){
    opponent(s);s.nextAI=s.time+[10,7.3,5][s.level]*(.9+.2*rand(s));
  }
}
function expand(s,code){
  if(s.royal||!powers.includes(code)||code in s.sides||s.ended==='defeat')return false;
  if(s.ended==='victory')s.wins++;
  mobilize(s,code,1);s.ended='';s.rival=code;
  s.nextAI=s.time+7;return true;
}
