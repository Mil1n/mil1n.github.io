export const THEMES = {
  aurora: ["#141c45","#466999","#69dce1","#e6f4f4","#ad8cf7"],
  sunset: ["#221d42","#743b67","#f67865","#ffd6a2","#fca46e"],
  ocean: ["#0b243e","#155b80","#3e9aab","#d6f7ee","#79cce5"],
  forest:["#172e38","#2e6261","#80b27c","#f1dfab","#b8d7a4"],
  candy: ["#392954","#a06fae","#faafc7","#fff4d9","#8ce3df"],
  mono: ["#111620","#39485d","#7c8ea5","#f3f5ff","#c3d3de"],
  midnight:["#090f26","#272257","#5b57ac","#e4e6ff","#8fe0f8"],
  desert:["#392b3e","#925b55","#d49a6c","#fff1ca","#f5c27b"],
};
export const RATIOS = {"1:1":[1080,1080],"16:9":[1920,1080],"9:16":[1080,1920],"3:2":[1536,1024],"2:3":[1024,1536]};
export const STYLES = ["auto","landscape","space","waves","geometric","poster","avatar"];
export const AI_SIZES = ["1024x1024","1536x1024","1024x1536"];
export const AI_QUALITIES = ["low","medium","high"];
export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const own = (obj,key) => Object.hasOwn(obj,key);
function bounded(value,n=500) { return typeof value === "string" ? value.trim().slice(0,n) : ""; }
function escape(s) { return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]); }
function hash(text) { let h=2166136261; for(const c of String(text)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0; }
function random(seed){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
const num = n=>Math.round(n*10)/10;
const point = (x,y)=>num(x)+","+num(y);
function matching(s,p){return p.test(s);}
export function interpret(prompt) {
  const s=bounded(prompt).toLowerCase().replace(/ё/g,"е");
  const space=matching(s,/космос|галактик|планет|звезд|лун|space|galaxy|planet|star|moon|nebula/u);
  const mountain=matching(s,/гор[аыуе]|скал|пейзаж|закат|forest|mountain|landscape|sunset|hill|лес|дерев|природ/u);
  const sea=matching(s,/мор[еяю]|океан|волн|coast|ocean|wave|sea\b|water/u);
  const avatar=matching(s,/аватар|профил|avatar|profile picture/u);
  const poster=matching(s,/постер|плакат|облож|poster|cover|typograph/u);
  const forest=matching(s,/forest|лес|дерев|pine/u);
  const moon=matching(s,/лун|moon|night|ноч/u);
  const aurora=matching(s,/северн|сияни|aurora|northern lights|neon/u);
  const des=matching(s,/пустын|дюн|desert|dune/u);
  let style=avatar?"avatar":poster?"poster":space?"space":mountain||des?"landscape":sea?"waves":"geometric";
  let palette=aurora?"aurora":moon||space?"midnight":forest?"forest":sea?"ocean":des?"desert":matching(s,/закат|sunset|warm|orange|оранж|красн|жар/u)?"sunset":matching(s,/пастел|pink|pastel|розов|candy/u)?"candy":matching(s,/mono|black and white|монохром|черно-бел|сер[аые]/u)?"mono":"aurora";
  return {style,palette,forest,sea,moon,aurora,des};
}
function circle(x,y,r,fill,opacity=1,stroke="",sw=1) {return `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="${fill}" opacity="${num(opacity*100)/100}"${stroke?` stroke="${stroke}" stroke-width="${sw}"`:""}/>`;}
function path(d,fill,opacity=1,stroke="",sw=1){return `<path d="${d}" fill="${fill}" opacity="${num(opacity*100)/100}"${stroke?` stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`:""}/>`;}
function stars(w,h,r,color,count=95, ymax=.6){let out="";const unit=Math.min(w,h);for(let i=0;i<count;i++){const x=r()*w,y=r()*h*ymax,sz=(.45+r()*1.7)*unit/1000;out+=circle(x,y,sz,color,.25+r()*.7);if(i%15===0)out+=path(`M${point(x-sz*3,y)} L${point(x+sz*3,y)} M${point(x,y-sz*3)} L${point(x,y+sz*3)}`,"none",.75,color,num(sz*.65));}return out;}
function grain(w,h,r,color){let out="";for(let i=0;i<330;i++)out+=circle(r()*w,r()*h,0.5+r()*1.2,color,.06+r()*.1);return out;}
function contours(w,h,r,colors,theme,poster=false){
  const u=Math.min(w,h),cx=w*(.5+(r()-.5)*.24),cy=h*(.45+(r()-.5)*.14);
  let out="";
  for(let i=0;i<7;i++){
    let rad=u*(.15+i*.073),d="";const phase=r()*6.283;
    for(let n=0;n<=84;n++){const a=n*Math.PI/42,b=rad*(1+.085*Math.sin(3*a+phase)+.055*Math.cos(5*a+phase));d+=(n?" L":"M")+point(cx+Math.cos(a)*b,cy+Math.sin(a)*b*.79);}
    out+=path(d+" Z","none",.12+i*.035,colors[(i+2)%colors.length],num(u*(i===5?.008:.0015)));
  }
  out+=circle(cx,cy,u*.12, "url(#sun)",.93);
  out+=circle(cx,cy,u*.16,"none",.65,colors[3],num(u*.0025));
  for(let i=0;i<9;i++){
    const x=r()*w,y=r()*h,rr=u*(.012+r()*.035);
    out+=circle(x,y,rr,"none",.5,colors[2],num(u*.0015));
    out+=circle(x,y,rr*.13,colors[3],.65);
  }
  if(!poster){const x=w*.07,y=h*.88;out+=path(`M${point(x,y)} L${point(x+u*.14,y)}`,"none",.55,colors[3],num(u*.002));}
  return out;
}
function landscape(w,h,r,c,p){
  let out="";
  const u=Math.min(w,h),sunX=w*(.33+r()*.38),sunY=h*(.24+r()*.1);
  out+=circle(sunX,sunY,u*.116,"url(#sun)",.95);
  out+=circle(sunX,sunY,u*.157,"none",.2,c[3],u*.002);
  if(p.moon||p.aurora)out+=stars(w,h,r,c[3],60,.46);
  if(p.aurora){
    for(let i=0;i<4;i++){const y=h*(.13+i*.08);out+=path(`M${point(-w*.1,y)} Q${point(w*.28,y+h*.16)} ${point(w*.52,y-h*.09)} T${point(w*1.1,y+h*.02)}`,"none",.12,c[2],num(u*(.05-i*.008)));}
  }
  for(let layer=0;layer<5;layer++){
    const base=h*(.55+layer*.091), amp=h*(p.des?.09:.18)*(1-layer*.075);
    let d=`M0,${num(h)}`;
    const segments=12+layer*2;
    for(let i=0;i<=segments;i++){
      const x=w*i/segments;const y=base-(.22+.78*r())*amp;d+=` L${point(x,y)}`;
    }
    out+=path(d+` L${num(w)},${num(h)} Z`,[c[2],c[1],c[4],c[1],c[0]][layer],[.62,.84,.83,.94,1][layer]);
  }
  if(p.forest){
    for(let i=0;i<24;i++){
      const x=(i/23)*w+(r()-.5)*w*.035,base=h*(.89+r()*.11),t=u*(.04+r()*.07),col=i%2?c[0]:c[1];
      out+=path(`M${point(x,base-t)} L${point(x-t*.29,base-t*.38)} L${point(x-t*.15,base-t*.41)} L${point(x-t*.37,base)} L${point(x+t*.37,base)} L${point(x+t*.15,base-t*.41)} L${point(x+t*.29,base-t*.38)} Z`,col,.94);
    }
  }
  return out;
}
function space(w,h,r,c,p){
  const u=Math.min(w,h),cx=w*(.47+r()*.12),cy=h*(.42+r()*.12),rad=u*.24;
  let out=stars(w,h,r,c[3],130,.96);
  for(let i=0;i<3;i++)out+=circle(cx,cy,rad*(1.28+i*.19),"none",.1+i*.025,c[2],u*.002);
  out+=`<g transform="rotate(-19 ${num(cx)} ${num(cy)})"><ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rad*1.7)}" ry="${num(rad*.52)}" fill="none" stroke="${c[2]}" stroke-width="${num(u*.013)}" opacity=".65"/></g>`;
  out+=circle(cx,cy,rad,"url(#planet)");
  out+=circle(cx-rad*.29,cy-rad*.25,rad*.06,c[3],.23);
  out+=circle(cx+rad*.31,cy+rad*.17,rad*.1,c[0],.17);
  out+=circle(cx-rad*.46,cy+rad*.22,rad*.074,c[0],.17);
  out+=`<g transform="rotate(-19 ${num(cx)} ${num(cy)})">`+path(`M${point(cx-rad*1.7,cy)} A${num(rad*1.7)},${num(rad*.52)} 0 0,0 ${point(cx+rad*1.7,cy)}`,"none",.9,c[3],u*.009)+"</g>";
  out+=circle(w*.83,h*.17,u*.043,"url(#sun)",.93);
  return out;
}
function waves(w,h,r,c,p){
  let out="",u=Math.min(w,h),sx=w*(.37+r()*.28),sy=h*.29;
  out+=circle(sx,sy,u*.105,"url(#sun)",.88);
  out+=circle(sx,sy,u*.145,"none",.25,c[3],u*.002);
  if(p.moon)out+=stars(w,h,r,c[3],60,.5);
  for(let i=0;i<8;i++){
    const y=h*(.47+i*.071),a=h*(.09+i*.006),phase=r()*.6;
    let d=`M${point(0,y)} C${point(w*.22,y-a)} ${point(w*.27,y+a)} ${point(w*.5,y-a*phase)} S${point(w*.83,y-a)} ${point(w,y+a*.3)}`;
    out+=path(d+` L${num(w)},${num(h)} L0,${num(h)} Z`,[c[4],c[3],c[2],c[1],c[4],c[1],c[2],c[0]][i],.86);
    out+=path(d,"none",.34,c[3],u*.0015);
  }
  return out;
}
function avatar(w,h,r,c,caption){
  const u=Math.min(w,h),cx=w*.5,cy=h*.49,rad=u*.31,initials=bounded(caption,24).split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]??"").join("").toUpperCase();
  let out=contours(w,h,r,c,{},true);
  out+=circle(cx,cy,rad,c[1],.96,c[3],u*.006);
  out+=circle(cx,cy,rad*.91,"url(#planet)");
  if(initials)out+=`<text x="${num(cx)}" y="${num(cy+u*.073)}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="${num(u*.22)}" fill="${c[3]}">${escape(initials)}</text>`;
  else {out+=circle(cx,cy-rad*.26,rad*.29,c[3],.9);out+=path(`M${point(cx-rad*.62,cy+rad*.57)} Q${point(cx-rad*.56,cy+rad*.09)} ${point(cx,cy+rad*.09)} Q${point(cx+rad*.56,cy+rad*.09)} ${point(cx+rad*.62,cy+rad*.57)} Z`,c[3],.9);}
  return out;
}
function captionSvg(w,h,c,caption,poster){
  const s=bounded(caption,70);if(!s)return "";
  const u=Math.min(w,h),size=clamp(w/(Math.max(10,Array.from(s).length)*.66),u*.022,u*(poster?.065:.042)),y=poster?h*.88:h*.92;
  return `<rect x="${num(w*.06)}" y="${num(y-size*1.3)}" width="${num(w*.88)}" height="${num(size*1.95)}" rx="${num(size*.3)}" fill="${c[0]}" opacity=".73"/><text x="${num(w*.5)}" y="${num(y)}" font-family="system-ui,sans-serif" font-weight="700" font-size="${num(size)}" text-anchor="middle" fill="${c[3]}">${escape(s)}</text>`;
}
export function generateScene(options={}) {
  const prompt=bounded(options.prompt), cap=bounded(options.caption,70), inferred=interpret(prompt);
  const style=STYLES.includes(options.style)&&options.style!=="auto"?options.style:inferred.style;
  const palette=own(THEMES,options.palette)?options.palette:inferred.palette;
  const ratio=own(RATIOS,options.ratio)?options.ratio:"1:1",[width,height]=RATIOS[ratio],c=THEMES[palette];
  const supplied=options.seed,valid=typeof supplied==="number"&&Number.isInteger(supplied)&&supplied>=0&&supplied<=0xffffffff;
  const seed=valid?supplied:hash(prompt);const r=random((seed^hash(prompt+"|"+style+"|"+palette+"|"+ratio))>>>0);
  let art="";
  if(style==="landscape")art=landscape(width,height,r,c,inferred);
  else if(style==="space")art=space(width,height,r,c,inferred);
  else if(style==="waves")art=waves(width,height,r,c,inferred);
  else if(style==="avatar")art=avatar(width,height,r,c,cap);
  else art=contours(width,height,r,c,inferred,style==="poster");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>
    <linearGradient id="bg" x2=".85" y2="1"><stop stop-color="${c[0]}"/><stop offset=".58" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient>
    <radialGradient id="sun" cx=".35" cy=".24"><stop stop-color="${c[3]}"/><stop offset="1" stop-color="${c[4]}"/></radialGradient>
    <radialGradient id="planet" cx=".28" cy=".22" r=".95"><stop stop-color="${c[3]}"/><stop offset=".27" stop-color="${c[2]}"/><stop offset=".65" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></radialGradient>
    <radialGradient id="halo"><stop stop-color="${c[2]}" stop-opacity=".25"/><stop offset="1" stop-color="${c[2]}" stop-opacity="0"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#bg)"/><ellipse cx="${num(width*.52)}" cy="${num(height*.38)}" rx="${num(width*.72)}" ry="${num(height*.62)}" fill="url(#halo)"/>${art}${grain(width,height,r,c[3])}${style!=="avatar"?captionSvg(width,height,c,cap,style==="poster"):""}</svg>`;
  return {svg,style,palette,ratio,width,height,seed,colors:[...c]};
}

export function endpointUrl(value) {
  const raw=bounded(value,500);let url;
  try {url=new URL(raw);}catch{throw new Error("endpoint");}
  if(url.username||url.password||url.search||url.hash||url.pathname!=="/v1/generate")throw new Error("endpoint");
  if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(url.hostname)))throw new Error("endpoint");
  return url.href;
}
export function validBearer(value){return typeof value==="string"&&/^[A-Za-z0-9._~-]{32,128}$/.test(value)&&!/^sk-/i.test(value);}
export function validatePng(data,expectedSize){
  if(!(data instanceof Uint8Array)||data.length<33||data.length>MAX_IMAGE_BYTES)throw new Error("image");
  const signature=[137,80,78,71,13,10,26,10];
  if(signature.some((v,i)=>data[i]!==v)||data[12]!==73||data[13]!==72||data[14]!==68||data[15]!==82)throw new Error("image");
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  if(view.getUint32(8)!==13)throw new Error("image");
  const w=view.getUint32(16),h=view.getUint32(20);
  if(!AI_SIZES.includes(w+"x"+h)||expectedSize&&w+"x"+h!==expectedSize)throw new Error("image");
  return {width:w,height:h};
}
export async function collectImage(response,expectedSize){
  if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="image/png"||!response.body)throw new Error("response");
  const declared=Number(response.headers.get("content-length"));if(declared>MAX_IMAGE_BYTES)throw new Error("image");
  const reader=response.body.getReader(), chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_IMAGE_BYTES)throw new Error("image");chunks.push(value);}}
  catch(err){try{await reader.cancel();}catch{}throw err;}
  const bytes=new Uint8Array(total);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
  const {width,height}=validatePng(bytes,expectedSize);
  return {blob:new Blob([bytes],{type:"image/png"}),width,height};
}
