// Five prints for the five eras on Cardano's roadmap, 2000 by 2500, in two inks and black.
// This whole program is kept on Midgard beside the prints. DRAW(canvas, n) draws print n, from 0 to 4.
{
const W=2000,H=2500,TAU=Math.PI*2,PAPER="#f0eee9",INK="#17161a";
const dice=(s)=>{let a=1779033703^s.length;for(const c of s){a=Math.imul(a^c.charCodeAt(0),3432918353);a=a<<13|a>>>19}const n=()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};for(let i=0;i<9;i++)n();return{n,num:(l,h)=>l+n()*(h-l)}};
const P=(c)=>({c,box(k,x,y,w,h){c.fillStyle=k;c.fillRect(x,y,w,h)},disc(k,x,y,r){c.fillStyle=k;c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);c.fill()},
 ring(k,w,x,y,r,a=0,b=TAU){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.arc(x,y,Math.max(0,r),a,b);c.stroke()},
 line(k,w,p,cap="butt"){c.strokeStyle=k;c.lineWidth=w;c.lineCap=cap;c.lineJoin="round";c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}});

// Byron: seven nodes, each tied to every other. The network began as a circle of seven.
const byron=(t,{a,b})=>{t.box(INK,0,0,W,H);const cx=W/2,cy=H/2+30,R=780,pt=Array.from({length:7},(_,i)=>[cx+R*Math.sin(i*TAU/7),cy-R*Math.cos(i*TAU/7)]);
 for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){const d=Math.min(j-i,7-j+i),k=d===3?a:d===2?PAPER:b,[x,y]=pt[i],[u,v]=pt[j],L=Math.hypot(u-x,v-y),nx=-(v-y)/L,ny=(u-x)/L,n=d===3?5:d===2?3:7;for(let q=0;q<n;q++){const o=(q-(n-1)/2)*24;t.line(k,11,[[x+nx*o,y+ny*o],[u+nx*o,v+ny*o]])}}
 for(const[x,y]of pt){t.disc(INK,x,y,196);t.disc(PAPER,x,y,176);t.disc(INK,x,y,134);t.disc(a,x,y,96);t.disc(INK,x,y,30)}};

// Shelley: the circle opens. Seeds of every size carried off on one wind.
const shelley=(t,{a,b})=>{t.box(PAPER,0,0,W,H);const r=dice("shelley"),ox=330,oy=H-330,ang=(x,y)=>-.72+.62*Math.sin(x/520+y/900)+.42*Math.cos(y/430-x/1300);
 t.c.save();t.c.beginPath();t.c.rect(0,0,W,H);t.c.clip();const put=[],free=(x,y,q)=>put.every(([u,v,s])=>(u-x)**2+(v-y)**2>(q+s+9)**2);put.push([ox,oy,250]);
 for(let i=0;i<46000&&put.length<1700;i++){const x=r.num(-20,W+20),y=r.num(-20,H+20),far=Math.hypot(x-ox,y-oy)/2400,q=Math.max(9,(1-far)*(1-far)*105*r.num(.35,1)+7);if(free(x,y,q))put.push([x,y,q])}
 for(const[x,y,q]of put.slice(1)){let u=x,v=y;const tail=[[u,v]];for(let i=0;i<q*1.5+9;i++){const w=ang(u,v);u-=Math.cos(w)*4;v-=Math.sin(w)*4;tail.push([u,v])}for(let i=0;i<tail.length;i+=2)t.disc(b,...tail[i],q*.62*(1-i/tail.length))}
 for(const[x,y,q]of put.slice(1)){const h=r.n();t.disc(h<.3?a:INK,x,y,q);if(q>26)t.disc(PAPER,x,y,q*.36)}
 for(let i=0;i<7;i++)t.disc([INK,PAPER,a,PAPER,INK,PAPER,a][i],ox,oy,250-i*36);t.c.restore()};

// Goguen: a program drawn as itself. John Tromp's diagrams for Church's lambda calculus:
// each bar is a function, each upright a variable, each link one part handed to another.
const lam=(b)=>["l",b],app=(f,x)=>["a",f,x];
const V=(i)=>["v",i];
const lay=(e,env,x,y,o)=>{ // returns {w,h,x} with x the column of the head
 if(e[0]==="v"){const c={x,y0:env[env.length-1-e[1]].y,y1:y,of:env.length-1-e[1]};o.v.push(c);return{w:1,bot:y,at:x,cols:[c]}}
 if(e[0]==="l"){const bar={x,y,depth:env.length};o.b.push(bar);const r=lay(e[1],[...env,bar],x,y+1,o);bar.w=r.w;return r}
 const f=lay(e[1],env,x,y,o),g=lay(e[2],env,x+f.w,y,o),bot=Math.max(f.bot,g.bot)+1;for(const s of[f,g])o.s.push({x:s.at,y0:s.bot,y1:bot});o.j.push({x0:f.at,x1:g.at,y:bot});return{w:f.w+g.w,bot,at:f.at}};
const goguen=(t,{a,b})=>{t.box(INK,0,0,W,H);
 // Factorial, tied to itself by the Y combinator, in de Bruijn indices.
 const Y=lam(app(lam(app(V(1),app(V(0),V(0)))),lam(app(V(1),app(V(0),V(0)))))),T=lam(lam(V(1))),F=lam(lam(V(0))),one=lam(lam(app(V(1),V(0))));
 const zero=(n)=>app(app(n,lam(lam(lam(V(0))))),T),mul=(m,n)=>lam(app(m,app(n,V(0)))),up=(e,d=0)=>e[0]==="v"?V(e[1]>=d?e[1]+1:e[1]):e[0]==="l"?lam(up(e[1],d+1)):app(up(e[1],d),up(e[2],d));
 const pred=lam(lam(lam(app(app(app(V(2),lam(lam(app(V(0),app(V(1),V(3)))))),lam(V(1))),lam(V(0))))));
 const fac=app(Y,lam(lam(app(app(zero(V(0)),one),mul(up(V(0)),up(app(V(1),app(pred,V(0)))))))));
 const o={b:[],v:[],s:[],j:[]},r=lay(fac,[],0,0,o),rows=r.bot+1,m=120,sx=(W-2*m)/(r.w-.42),sy=(H-2*m)/(rows-.4),X=(c)=>m+c*sx+sx*.29,YY=(q)=>m+q*sy,th=sx*.46,hh=sy*.42;
 const box=(k,x0,x1,y0,y1)=>t.box(k,x0,y0,x1-x0,y1-y0);
 for(const v of o.v)box(v.of%3===1?b:PAPER,X(v.x)-th/2,X(v.x)+th/2,YY(v.y0),YY(v.y1)+hh);
 for(const s of o.s)box(PAPER,X(s.x)-th/2,X(s.x)+th/2,YY(s.y0),YY(s.y1)+hh);
 for(const j of o.j)box(PAPER,X(j.x0)-th/2,X(j.x1)+th/2,YY(j.y),YY(j.y)+hh);
 for(const q of o.b)box(a,X(q.x)-sx*.36,X(q.x+q.w-1)+sx*.36,YY(q.y),YY(q.y)+hh)};

// Basho: five, seven, five. Seventeen drops in one pond, each ring passing through the rest.
const basho=(t,{a,b})=>{const S=[],w=W/2,h=H/2,m=document.createElement("canvas");m.width=w;m.height=h;[5,7,5].forEach((n,row)=>{for(let i=0;i<n;i++)S.push([W*(i+.5)/n,H*(row*2+1)/6])});
 const c=m.getContext("2d"),im=c.createImageData(w,h),d=im.data,rgb=(k)=>[1,3,5].map((i)=>parseInt(k.slice(i,i+2),16)),A=rgb(a),B=rgb(b),K=rgb(INK),Q=rgb(PAPER);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){let s=0,near=1e9;for(const[u,v]of S){const q=Math.sqrt((x*2-u)**2+(y*2-v)**2);s+=Math.cos(q/15.5)*Math.exp(-q/330);if(q<near)near=q}
  const k=near<34?A:near<58?Q:s>1.05?A:s>.12?Q:s>-.85?B:K;d[i]=k[0];d[i+1]=k[1];d[i+2]=k[2];d[i+3]=255}c.putImageData(im,0,0);t.c.imageSmoothingEnabled=false;t.c.drawImage(m,0,0,W,H)};

// Voltaire: the chamber. Three bodies, one floor, and every seat has a say.
const voltaire=(t,{a,b})=>{t.box(INK,0,0,W,H);t.c.save();t.c.beginPath();t.c.rect(0,0,W,H);t.c.clip();const r=dice("voltaire!"),cx=W/2,cy=H-215;let ring=0;
 const bands=[[330,1,62],[560,5,40],[1130,15,31]];
 bands.forEach(([r0,n,q],band)=>{for(let i=0;i<n;i++,ring++){const R=r0+i*q*2.42,m=band?Math.floor(Math.PI*R/(q*2.42)):6;for(let s=0;s<=m;s++){const w=Math.PI+(s)*Math.PI/m,x=cx+Math.cos(w)*R,y=cy+Math.sin(w)*R,f=s/m,edge=.6+.1*Math.sin(ring*.8+band*2),h=r.n(),k=band===0?PAPER:f<edge-.05+(h-.5)*.16?a:f<edge+.07+(h-.5)*.1?PAPER:b;t.disc(k,x,y,q);if(k===PAPER&&band)t.disc(INK,x,y,q*.62)}}});
 t.disc(PAPER,cx,cy,190);t.disc(INK,cx,cy,140);t.disc(a,cx,cy,88);t.c.restore()};

// Printed as newspaper dots, like every picture in The Datum.
const print=(out,flat,g)=>{out.width=W;out.height=H;const d=flat.getContext("2d").getImageData(0,0,W,H).data,o=out.getContext("2d");o.fillStyle=PAPER;o.fillRect(0,0,W,H);o.globalAlpha=.5;o.drawImage(flat,0,0);o.globalAlpha=1;
 const u=g*Math.SQRT1_2,runs=new Map();for(let n=0,y=0;y<=H+g;y=++n*u)for(let x=n%2?u:0;x<=W+g;x+=2*u){const q=(Math.min(H-1,y|0)*W+Math.min(W-1,x|0))*4,k=d[q]<<16|d[q+1]<<8|d[q+2];if(!runs.has(k))runs.set(k,[]);runs.get(k).push(x,y)}
 for(const[k,at]of runs){const R=k>>16,G=k>>8&255,B=k&255,l=(R*.3+G*.59+B*.11)/255;if(l>.9)continue;o.fillStyle=`rgb(${R},${G},${B})`;const s=g*(.4+.3*(1-l));o.beginPath();for(let i=0;i<at.length;i+=2){o.moveTo(at[i]+s,at[i+1]);o.arc(at[i],at[i+1],s,0,TAU)}o.fill()}};
const PRINTS=[[byron,"#ff4b1f","#1f3dff"],[shelley,"#00a7c4","#f0b7c8"],[goguen,"#f2c500","#7a4dff"],[basho,"#ff3b2f","#00a88f"],[voltaire,"#ff3fa4","#4b6bff"]];
globalThis.DRAW=(canvas,n)=>{const[draw,a,b]=PRINTS[n],flat=document.createElement("canvas");flat.width=W;flat.height=H;draw(P(flat.getContext("2d",{willReadFrequently:true})),{a,b});print(canvas,flat,5)};
}
