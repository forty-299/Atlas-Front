'use strict';
// Animation is independent of gameplay. It measures actual simulated motion,
// not camera position, so panning/zooming never makes stationary pieces walk.
const UnitMotion=(()=>{
 const data=new WeakMap();
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 function sample(u,now,scale){
   let a=data.get(u);
   if(!a||now<a.time){a={x:u.x,y:u.y,time:now,angle:Number.isFinite(u.angle)?u.angle:0,phase:0,moving:false};data.set(u,a);return a}
   const dt=now-a.time;if(dt<=0)return a;
   const dx=u.x-a.x,dy=u.y-a.y,dist=Math.hypot(dx,dy);
   a.moving=dist>1e-6&&dt<.8;
   const target=a.moving?Math.atan2(dy,dx):Number.isFinite(u.angle)?u.angle:a.angle;
   const diff=wrap(target-a.angle),turn=Math.min(1,dt*10);
   a.angle=wrap(a.angle+diff*turn);
   if(a.moving)a.phase=(a.phase+Math.min(2.5,dist*scale)*Math.PI*2)% (Math.PI*2);
   else a.phase=0;
   a.x=u.x;a.y=u.y;a.time=now;return a;
 }
 return {sample};
})();
