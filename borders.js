// March the signed control field and join shared edge intersections into smooth contours.
function contours(s){
  const {mask,control,W:w,H:h}=s;
  const z=control.slice();
  for(let pass=0;pass<2;pass++){
    let src=z.slice();
    for(let i=w+1;i<z.length-w-1;i++){
      if(!mask[i]){
        z[i]=src[i]||src[i-1]||src[i+1]||src[i-w]||src[i+w]||0;
      }else z[i]=.5*src[i]+.125*(src[i-1]+src[i+1]+src[i-w]+src[i+w]);
    }
  }
  for(let i=0;i<z.length;i++)if(i<w||i>=z.length-w||i%w===0||i%w===w-1||!z[i])z[i]=1;
  const edges=new Map(),path=new Path2D();
  function connect(a,b){
    if(!edges.has(a))edges.set(a,[]);
    if(!edges.has(b))edges.set(b,[]);
    edges.get(a).push(b);edges.get(b).push(a);
  }
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const i=y*w+x,a=z[i]>0,b=z[i+1]>0,c=z[i+w+1]>0,d=z[i+w]>0;
    if(a===b&&a===c&&a===d)continue;
    let cuts=[];
    if(a!==b)cuts.push(i*2);if(b!==c)cuts.push(i*2+3);
    if(c!==d)cuts.push((i+w)*2);if(d!==a)cuts.push(i*2+1);
    connect(cuts[0],cuts[1]);if(cuts.length>2)connect(cuts[2],cuts[3]);
  }
  function point(e){
    let i=e>>1,v=e&1,f=z[i]/(z[i]-z[i+(v?w:1)]);
    return [i%w+(v?0:f),Math.floor(i/w)+(v?f:0)];
  }
  for(let start of edges.keys()){
    let ring=[],prev=-1,a=start;
    while(edges.has(a)){
      ring.push(point(a));let ns=edges.get(a);edges.delete(a);
      let next=ns[0]===prev?ns[1]:ns[0];prev=a;a=next;
    }
    if(ring.length<3)continue;
    let last=ring.at(-1),first=ring[0];
    path.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
    for(let i=0;i<ring.length;i++){
      const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];
      path.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2);
    }
    path.closePath();
  }
  return path;
}
