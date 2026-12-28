export const MAX=20000;
export const TEMPLATES={
counter:{html:'<main class="card">\n  <h1>My counter</h1>\n  <p>Click to increase the value.</p>\n  <output id="value">0</output>\n  <button id="plus">+ 1</button>\n</main>',css:'body { background: #e8f4fa; color: #17283a; font-family: system-ui; }\n.card { margin: 24px auto; padding: 24px; max-width: 290px; background: white; border-radius: 20px; text-align: center; }\noutput { display: block; font-size: 50px; font-weight: bold; color: #0979a0; }\nbutton { padding: 10px 24px; border: 0; border-radius: 10px; background: #0979a0; color: white; }',js:'counter("plus", "value");'},
card:{html:'<section class="card">\n  <h1 id="heading">Hello, Lab!</h1>\n  <p id="message">A mini-app built with MIL1N.</p>\n  <button id="change">Say hello</button>\n</section>',css:'body { font-family: system-ui; background: #dce8f8; color: #25334e; }\n.card { margin: 24px auto; max-width: 280px; padding: 24px; border-radius: 15px; background: white; }\nbutton { padding: 12px; color: white; background: #4a59ae; border: 0; border-radius: 8px; }',js:'onClick("change", "message", "Welcome to MIL1N Lab!");'},
empty:{html:'<main>\n  <h1 id="title">Hello</h1>\n</main>',css:'body { font-family: system-ui; }',js:'text("title", "Hello, MIL1N!");'}
};
export function validProject(o){return !!o&&typeof o==='object'&&Object.keys(o).sort().join(',')==='css,html,js'&&['html','css','js'].every(k=>typeof o[k]==='string'&&o[k].length<=MAX);}
const tags=new Set('main section article header footer div span p h1 h2 h3 h4 h5 h6 strong em b i small output button ul ol li pre code blockquote hr br table thead tbody tr th td label'.split(' '));
const identifier=/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/;
export function cleanHTML(source){
 const template=document.createElement('template');template.innerHTML=source;
 const ids=new Set();let count=0;
 function check(node,depth=0){
  if(++count>500||depth>32)throw Error('HTML: too many elements');
  if(node.nodeType===3)return;
  if(node.nodeType!==1||!tags.has(node.localName))throw Error('HTML: unsupported node '+(node.localName||node.nodeName));
  for(const a of node.attributes){
   if(a.name==='id'){if(!identifier.test(a.value)||a.value==='lab-commands'||ids.has(a.value))throw Error('HTML: invalid / duplicate id');ids.add(a.value);}
   else if(a.name==='class'){if(!a.value.trim().split(/\s+/).every(v=>identifier.test(v)))throw Error('HTML: invalid class');}
   else if(a.name==='title'||a.name==='aria-label'){if(a.value.length>200)throw Error('HTML: long label');}
   else throw Error('HTML: unsupported attribute '+a.name);
  }
  for(const child of node.childNodes)check(child,depth+1);
 }
 for(const node of template.content.childNodes)check(node);
 return {html:template.innerHTML,ids};
}
const props=new Set('color background background-color display position top right bottom left width height min-width max-width min-height max-height margin margin-top margin-right margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left border border-width border-color border-style border-radius font font-size font-weight font-style font-family line-height letter-spacing text-align text-decoration text-transform box-shadow opacity overflow gap row-gap column-gap flex flex-direction flex-wrap align-items justify-content grid-template-columns grid-template-rows place-items list-style list-style-type cursor'.split(' '));
export function cleanCSS(raw){
 // only CSS declarations for simple selectors; no at-rules, escapes, resource functions, or custom properties
 if(/[<>@\\'"\[\]\/]/.test(raw)||/url|image|expression|var\s*\(/i.test(raw))throw Error('CSS: resource / unsupported syntax');
 let rest=raw.trim(),out='',n=0;
 while(rest){const m=/^([a-zA-Z0-9.#:_*,\s-]{1,250})\{([^{}]*)\}\s*/.exec(rest);if(!m||++n>100)throw Error('CSS: invalid rules');
 let decl='';for(const part of m[2].split(';')){if(!part.trim())continue;const d=/^\s*([a-z-]+)\s*:\s*([a-zA-Z0-9#.,%()\s+-]{1,250})\s*$/.exec(part);if(!d||!props.has(d[1]))throw Error('CSS: unsupported declaration '+part.trim().slice(0,40));if(/[a-zA-Z-]+\(/.test(d[2])&&!/^(?:rgba?|hsla?)\([0-9,.%\s+-]+\)$/.test(d[2]))throw Error('CSS: unsupported function');decl+=d[1]+':'+d[2]+';';}
 out+=m[1]+'{'+decl+'}';rest=rest.slice(m[0].length).trim();
 }return out;
}
export function parseProgram(raw,ids){
 const commands=[];for(const entry of raw.split(/\r?\n/)){const line=entry.trim();if(!line||line.startsWith('//'))continue;
 const m=/^(text|onClick|counter)\s*\((.*)\)\s*;?$/.exec(line);if(!m||commands.length>=100)throw Error('JS: use only the documented helper calls');
 let args;try{args=JSON.parse('['+m[2]+']');}catch{throw Error('JS: arguments must be JSON strings');}
 const count=m[1]==='onClick'?3:2;
 if(args.length!==count||!args.every(a=>typeof a==='string'&&a.length<=1000)||!ids.has(args[0])||(m[1]!=='text'&&!ids.has(args[1])))throw Error('JS: unknown id or invalid arguments');
 commands.push([m[1],...args]);
 }return commands;
}
const esc=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
// Only this constant interpreter may execute inline. Project commands are inert
// escaped JSON. The fixed CSP hash also works in a blob iframe while offline.
const PREVIEW_RUNTIME="'use strict';\n{\n const commands=JSON.parse(document.getElementById('lab-commands').textContent);\n const by=id=>document.getElementById(id);\n for(const [op,a,b,c] of commands){\n  if(op==='text')by(a).textContent=b;\n  else if(op==='onClick')by(a).addEventListener('click',()=>{by(b).textContent=c;});\n  else if(op==='counter'){let n=0;by(b).textContent=n;by(a).addEventListener('click',()=>{by(b).textContent=++n;});}\n }\n}\n";
const PREVIEW_HASH="sha256-FZrpTSfPfZrM++gTxFHZgnOCuFzxulVfueYZ5qfgSJc=";
export function makePreview(project){if(!validProject(project))throw Error('Invalid project');const {html,ids}=cleanHTML(project.html),css=cleanCSS(project.css),commands=parseProgram(project.js,ids);
 const policy="'"+PREVIEW_HASH+"'";
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src '+policy+'; style-src \'unsafe-inline\'; connect-src \'none\'; img-src \'none\'; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><style>'+css+'</style></head><body>'+html+'<script id="lab-commands" type="application/json">'+esc(commands)+'</script><script>'+PREVIEW_RUNTIME+'</script></body></html>';
}
export const FIXTURES={ok:[200,{id:42,name:'Demo user',role:'visitor'}],missing:[404,{error:'Not found'}],limit:[429,{error:'Too many requests',retryAfter:60}]};
export function fixture(method,key){if(!['GET','HEAD'].includes(method)||!Object.hasOwn(FIXTURES,key))throw Error('Invalid request');const [status,data]=FIXTURES[key];return 'SIMULATED HTTP '+status+'\nContent-Type: application/json'+(status===429?'\nRetry-After: 60':'')+'\n\n'+(method==='HEAD'?'(no body)':JSON.stringify(data,null,2));}
export async function publicRequest(method,key,fetcher=fetch){const urls={projects:'/projects.json',versions:'/versions.json'};if(!Object.hasOwn(urls,key)||!['GET','HEAD'].includes(method))throw Error('Only listed public endpoints are allowed');const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);
 try{const response=await fetcher(urls[key],{method,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
 let text='';if(method==='GET'&&response.body){const reader=response.body.getReader(),decoder=new TextDecoder();let size=0;while(true){const {done,value}=await reader.read();if(done)break;const remaining=32768-size;if(value.length>remaining){text+=decoder.decode(value.slice(0,remaining));await reader.cancel();text+='\n… [32 KiB limit]';break;}size+=value.length;text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}
 return 'PUBLIC HTTP '+response.status+'\nContent-Type: '+(response.headers.get('content-type')||'—')+'\n\n'+(method==='HEAD'?'(no body)':text);}
 finally{clearTimeout(timer);}
}
