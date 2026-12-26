import {createRequire} from "module";import {mkdirSync,writeFileSync} from "fs";
const pw=createRequire("/tmp/pw/x.js")("playwright");mkdirSync("results",{recursive:true});let log="";
const FIX=".frame{flex:none;position:relative}.frame .tall{position:absolute;inset:0;max-width:none;max-height:none}";
const b=await pw.webkit.launch();log+="webkit "+b.version()+"\n";
for(const fix of [false,true])for(const [w,h] of [[320,640],[375,812],[390,844],[430,932],[768,1024],[844,390]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,isMobile:true,hasTouch:true}),p=await c.newPage();
 if(fix)await p.route("http://127.0.0.1:4199/",async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text()).replace("</head>",`<style>${FIX}</style></head>`)})});
 await p.goto("http://127.0.0.1:4199/");let ok=true;
 await p.waitForFunction(()=>[...document.querySelectorAll("#wall img.tall")].filter(x=>x.naturalWidth).length==5,null,{timeout:60000}).catch(()=>ok=false);
 const r=await p.evaluate(()=>[...document.querySelectorAll("#wall article")].map(x=>{const g=e=>{const q=e.getBoundingClientRect();return [q.top,q.bottom,q.width].map(Math.round)};return{card:g(x),frame:g(x.querySelector(".frame")),img:g(x.querySelector(".frame").firstChild),title:g(x.querySelector("h3")),end:g(x.lastElementChild)}}));
 const bad=[];r.forEach((a,i)=>{if(a.frame[1]>a.title[0])bad.push(i+" frame over title");if(a.end[1]>a.card[1]+1)bad.push(i+" spills "+(a.end[1]-a.card[1]));if(Math.abs((a.frame[1]-a.frame[0])/a.frame[2]-1.25)>.02)bad.push(i+" frame shape "+(a.frame[1]-a.frame[0])+"/"+a.frame[2])});
 log+=`${fix?"fixed":"now"} ${w} loaded=${ok} ${bad.join("; ")||"clean"}\n`;if(w==390)log+=JSON.stringify(r)+"\n";
 if(w==390||w==768)await p.locator("#wall").screenshot({path:`results/${fix?"fixed":"now"}-${w}.png`}).catch(e=>log+=e+"\n");await c.close()}
await b.close();writeFileSync("results/log.txt",log);
// again
