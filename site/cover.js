// Turns a cover's list of shapes into a 32 by 32 picture. Colours are numbers 0 to 15.
//   ["rect", x, y, width, height, colour]
//   ["disc", centre x, centre y, radius, colour]
//   ["line", x1, y1, x2, y2, colour]  (two pixels thick)
globalThis.COVER_COLOURS = ["#ffffff","#1b1a22","#8a8794","#d8d4cb","#c4203f","#ff7a2f","#ffcf2b","#fff2a8","#157a4a","#7ccf4f","#1f4fd1","#5cc4f0","#6a2fa0","#f08cc0","#7a4524","#e9b58a"];
globalThis.coverPixels = (shapes) => {
  const px = new Array(1024).fill(0);
  const dot = (x, y, c) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) px[y * 32 + x] = c; };
  for (const [kind, ...v] of shapes) {
    if (kind === "rect") { const [x, y, w, h, c] = v; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c); }
    if (kind === "disc") { const [x, y, r, c] = v; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) dot(x + i, y + j, c); }
    if (kind === "line") {
      const [x1, y1, x2, y2, c] = v, n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
      for (let k = 0; k <= n; k++) { const x = Math.round(x1 + (x2 - x1) * k / n), y = Math.round(y1 + (y2 - y1) * k / n); dot(x, y, c); dot(x + 1, y, c); dot(x, y + 1, c); dot(x + 1, y + 1, c); }
    }
  }
  return px;
};
// The picture's shapes, drawn smoothly and then printed as coloured newspaper dots.
globalThis.printCover=(canvas,shapes,inks,W=1200,H=600)=>{const k=H/32,src=document.createElement('canvas');src.width=W;src.height=H;const s=src.getContext('2d',{willReadFrequently:true}),bg=shapes[0],ox=(W-H)/2;
 s.fillStyle=inks[bg.at(-1)];s.fillRect(0,0,W,H);s.lineCap='round';
 for(const [t,...v] of shapes.slice(1)){const c=inks[v.at(-1)];s.fillStyle=s.strokeStyle=c;
  if(t==='rect'){const full=v[0]<=0&&v[2]>=32;full?s.fillRect(0,v[1]*k,W,v[3]*k):s.fillRect(ox+v[0]*k,v[1]*k,v[2]*k,v[3]*k)}
  if(t==='disc'){s.beginPath();s.arc(ox+(v[0]+.5)*k,(v[1]+.5)*k,(v[2]+.5)*k,0,7);s.fill()}
  if(t==='line'){s.lineWidth=2*k;s.beginPath();s.moveTo(ox+(v[0]+1)*k,(v[1]+1)*k);s.lineTo(ox+(v[2]+1)*k,(v[3]+1)*k);s.stroke()}}
 DATUM_ART.print(canvas,src)};
