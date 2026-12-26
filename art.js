'use strict';
const lineArt={
  menu:'M3 5h18M3 12h18M3 19h18',close:'M5 5l14 14M19 5L5 19',down:'M6 9l6 6 6-6',
  focus:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 11v2',
  layers:'M2 7L12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
  world:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M2 12h20M12 2C6 7 6 17 12 22 18 17 18 7 12 2Z',
  battle:'M3 3l5 1 12 12-4 4L4 8ZM14 20l6-6m-2 4 4 4M9 14l-5 5m3-3-3-3m10-5 4-4 4-1-1 4-4 4',
  cog:'M9 5l.7-3h4.6l.7 3 1.7.9 3-1 2.3 4-2.2 2.1v2l2.2 2.1-2.3 4-3-1-1.7.9-.7 3H9.7L9 19l-1.7-.9-3 1-2.3-4L4.2 13v-2L2 8.9l2.3-4 3 1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  volume:'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6M19 5q6 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  remove:'M3 12l9-9q1-1 2 0l7 7q1 1 0 2l-9 9H8l-6-6q-1-1 1-3M7 8l9 9M10 21h12',
  undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  reset:'M3 11a9 9 0 1 1 1 6M3 4v7h7',rewind:'M3 5v14m9-14-8 7 8 7zm9 0-8 7 8 7z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9q0-3 3-3c4 0 4 4 2 5l-2 2v1m0 3v.4',
  play:'M6 3v18l15-9z',pause:'M5 4h4v16H5zM15 4h4v16h-4z',
  coin:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  live:'M3 7v10M7 5v14M12 3v18m5-16v14m4-12v10'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+lineArt[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)));
// Compact field manual silhouettes. Each shape is also used on the map.
const sprites=[
  // Infantry helmet with strap and band
  'M11 27V23C11 12 20 6 30 6h3V4h5v3q14 3 15 17l4 4-5 2-16 1-2 7-6 1-5-4-1-4-13-1-2-2ZM15 21l33-2v2l-33 2ZM28 30h4l-1 5-3-1Z',
  'M5 24l6-6h11l-2-2H14l4-6h7V7h-3V5h13v2h-6v3h10l4 2h13v-1h6v4h-6v-1H43l-3 4h9l8 6ZM3 26h53l-2 5-7 5H12l-8-6ZM11 28a3 3 0 1 0 .01 0M21 28a3 3 0 1 0 .01 0M31 28a3 3 0 1 0 .01 0M41 28a3 3 0 1 0 .01 0M49 28h2l-5 5z',
  'M54 3l-4 10-7 7 3 15-4 2-10-12-10 5-1 7-3 1-3-7-8-4 1-2 8-1 8-9-15-6 2-3 21 2 12-5ZM43 9l-5 5 2 1 5-5Z',
  'M4 31h9l10-8-4-5 8-4 4 2L52 5l1-2 7-2 2 5-8 3-1-1-21 12 6 3-2 5H17L7 35H2ZM20 28a9 9 0 1 0 18 0 9 9 0 1 0-18 0M25 28a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  'M7 20l5-10h12V3h3v7h13l8 2 7 8ZM8 22h45l4 11H4Zm12 2v4h20v-4ZM2 34h58v3H2Z',
  'M12 25l4-10 22-9L53 3l-9 9-21 11-4 5ZM13 22l-9 7 7 1 2 6 8-10ZM38 15l-1 9-6-6M30 8l-6-5-5 9M4 36h5l-6 3Z',
  'M3 23h37l6-3h15l-7 11H9ZM13 21v-4h7v-5h5V7h3V2h2v5h5v4h-3v4h7v6ZM42 18v-3h5l7-3 1 2-6 2v2ZM3 34l10-2 10 2 9-2 10 2 9-2 10 2v3l-9-2-10 2-10-2-10 2-9-2-10 2Z',
  'M16 3h4v34h-4ZM22 4h28l-7 8 7 9H22Z',
  'M28 6h7V1h-7ZM28 39h7v-6h-7ZM12 18h7v4h-7ZM45 18h7v4h-7ZM32 5a15 15 0 1 0 .01 0M32 8a12 12 0 1 0 .01 0M32 15a5 5 0 1 0 .01 0'
];
const symbol=k=>'<svg class="unit" viewBox="0 0 64 40" aria-hidden="true"><path fill-rule="evenodd" d="'+sprites[k]+'"/></svg>';
function flagArt(code){
  let rect=(fill,x=0,y=0,w=30,h=20)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
  const tri=(a,b,c,rot=false)=>[a,b,c].map((k,i)=>rot?rect(k,i*10,0,10):rect(k,0,i*6.666,30,6.7)).join('');
  const white='#fff',green='#07532c',red='#ec3344',blue='#244b9a',gold='#ffcf44';
  const art={
    PK:rect(white)+rect(green,7)+ '<circle cx="18" cy="10" r="6" fill="white"/><circle cx="20" cy="8.6" r="5.45" fill="'+green+'"/><path d="M21 5l.6 2 2-.15-1.6 1.25.65 2L21 9l-1.55 1.1.55-2-1.55-1.25 2 .15Z" fill="white"/>',
    IN:tri('#ff943c',white,'#189041')+'<circle cx="15" cy="10" r="2.55" stroke="#132984" fill="none" stroke-width=".65"/><path d="M15 7.7v4.6M12.7 10h4.6m-4-1.7 3.4 3.4m0-3.4-3.4 3.4" stroke="#142879" stroke-width=".6"/>',
    FR:tri(blue,white,red,true),DE:tri('#111',red,gold),JP:rect(white)+'<circle cx="15" cy="10" r="6" fill="#cf193d"/>',
    IT:tri('#169861',white,red,true),PL:rect(white)+rect(red,0,10),NL:tri(red,white,blue),UA:rect(blue)+rect(gold,0,10),
    RU:tri(white,blue,red),BE:tri('#17181a',gold,red,true),AT:tri(red,white,red),IE:tri('#149769',white,'orange',true),
    US:rect(white)+Array.from({length:7},(_,j)=>rect('#c72c43',0,j*3.077,30,1.55)).join('')+rect('#193876',0,0,13,10.77)+Array.from({length:15},(_,j)=>rect(white,1.2+2.4*(j%5),1.4+3.4*(j/5|0),1,1)).join(''),
    CA:rect(red)+rect(white,7,0,16,20)+'<path fill="#df2436" d="M15 3l1.7 4 2-1-1 4 4-1-2 2 1 1-5.5 2.5v3h-1v-3L9 12l1-1-2-2 4 1-1-4 2 1Z"/>'
  }[code];
  if(art)return '<svg class="flag" viewBox="0 0 30 20">'+art+'</svg>';
  return '<i class="emoji">'+[...code].map(l=>String.fromCodePoint(l.charCodeAt(0)+127397)).join('')+'</i>';
}
