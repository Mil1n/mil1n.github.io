'use strict';
// Original vector artwork for apps without their own logo and all OS utilities.
const shortcutArt={
 '@atlas-home':['#347d8d','#d5fff2','<circle cx="12" cy="12" r="9"/><path d="m12 4 2.5 5.5L20 12l-5.5 2.5L12 20l-2.5-5.5L4 12l5.5-2.5z"/>'],
 '@workspace-studio':['#505aa5','#e3e7ff','<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16M3 12h9"/>'],
 '@projects':['#2f8d77','#c5ffe7','<path d="M3 7h7l2 2h9v10H3zM7 13h10m-10 3h7"/>'],
 '@automation':['#b47a3a','#ffe8c7','<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M6.5 10v7h7.5m3.5-3V7H10m3.5 7 3 3-3 3"/>'],
 '@security':['#5b839c','#d7f0ff','<path d="M12 3 20 6v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-5"/>'],

 '@recovery':['#25897e','#d1fff0','<path d="M4 10a8 8 0 1 1 1 7m-1-7V4m0 6h6"/><path d="M12 7v5l3 2"/>'],
 '@performance':['#6f59b8','#efdcff','<path d="M3 16a9 9 0 1 1 18 0v3H3zM12 15l4-5M6 14h1m10 0h1m-6-7v1"/>'],
 '@tasks':['#367884','#ccfff4','<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 15l3-4 3 2 4-5m-10 9h10"/>'],
 '@assistant':['#238e88','#c8fffa','<path d="M5 5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 11h.01m4 0h.01m4 0h.01M12 2v3"/>'],
 '@workflow':['#22866a','#d7ffe9','<rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M6.5 10v7h7.5m3.5-3V7H10"/><path d="m11 14 3 3-3 3"/>'],
 '@progress':['#b47b31','#ffe7a4','<path d="M8 3h8v8a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 15v4m-5 2h10"/>'],
 '@transfer':['#4774c9','#d6e5ff','<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M9 15h6m-2-2 2 2-2 2"/>'],
 'my-project':['#4b8b68','#d8ffdf','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m7 9 2 2 3-4m-5 9 2 2 3-4m3-5h2m-2 7h2"/>'],
 'captcha':['#8b63bd','#f2dcff','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01"/>'],
 '@studio':['#9574e6','#e6d8ff','<path d="m9 8-4 4 4 4m6-8 4 4-4 4m-1-11-4 14"/>'],
 '@widgets':['#367bc9','#d0eaff','<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
 '@search':['#1389a7','#b8f5fb','<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>'],
 '@backup':['#4178d7','#dbe9ff','<path d="M5 8h14v11H5zM4 5h16v3H4zM9 12l3 3 3-3m-3 3v-4"/>'],
 '@offline':['#8e6530','#ffe3aa','<path d="M4 9a12 12 0 0 1 16 0M7 13a8 8 0 0 1 10 0M10 17a3 3 0 0 1 4 0M3 3l18 18"/><circle cx="12" cy="20" r=".6"/>'],
 '@games':['#854cba','#f3d9ff','<rect x="3" y="6" width="18" height="12" rx="5"/><path d="M7 10v4m-2-2h4m7-1h.01m3 3h.01"/>'],
 '@settings':['#536b80','#e5f1fc','<path d="m9 4 1-2h4l1 2 3 1 2 3-1 3 1 3-2 3-3 1-1 3h-4l-1-3-3-1-2-3 1-3-1-3 2-3z"/><circle cx="12" cy="11.5" r="3"/>'],
 '@id':['#2d8d85','#c4fff2','<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M5.5 16c.6-3 6.4-3 7 0m3-6h3m-3 4h3"/>'],
 '@office':['#3874c9','#c9e5ff','<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M7 7.5h.01m0 9h.01M11 7.5h6m-6 9h6"/>'],
 '@store':['#247f63','#c3ffdc','<path d="M4 9h16l-1.4 12H5.4L4 9zM8 9V7a4 4 0 0 1 8 0v2"/><path d="M9 15h6"/>'],
 '@notice':['#b7772c','#ffedc8','<path d="M18 9a6 6 0 0 0-12 0c0 5-2 6-2 7h16c0-1-2-2-2-7m-8 10a2 2 0 0 0 4 0"/>'],
 '@drive':['#277a9c','#c9f3ff','<path d="M3 8a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 14h8m-4-4v8"/>'],
 'Checkers':['#2f865c','#dcffe9','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 4v16m4-16v16m4-16v16M4 8h16M4 12h16M4 16h16" opacity=".45"/><circle cx="9" cy="9" r="3" fill="currentColor"/><circle cx="16" cy="16" r="3"/>'],
 '3D-Game-Vector':['#5251ac','#dbd9ff','<path d="m12 3 9 5-9 5-9-5zM3 8v9l9 5 9-5V8M12 13v9"/><path d="m6 11 3 2m6 1 3-2"/>'],
 'MAISON-ROYALE':['#ad7740','#fff0bf','<path d="m4 8 4 4 4-7 4 7 4-4-2 11H6Z"/><path d="M6 22h12M12 5V2"/>'],
 'Chat-Bot-Hacker':['#257e70','#c0ffdb','<path d="M12 3 20 6v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m9 9-3 3 3 3m6-6 3 3-3 3m-2-7-2 10"/>']
};
function vectorIcon(p){
 const item=shortcutArt[p.repo]||['#3b6b82','#d6f5ff','<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12h8m-4-4v8"/>'];const span=document.createElement('span');span.className='vector-shortcut';span.style.setProperty('--icon-fill',item[0]);span.style.setProperty('--icon-ink',item[1]);
 // Only built-in constant artwork enters this SVG; project data never becomes markup.
 span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+item[2]+'</svg>';return span
}
function shortcutContext(e,p){
 e.preventDefault();document.getElementById('shortcut-context')?.remove();const menu=node('div','shortcut-context');menu.id='shortcut-context';menu.setAttribute('role','menu');const title=node('b','',T(p.title));menu.append(title);
 const action=(ru,en,fn)=>{const a=button(uiLanguage==='en'?en:ru,uiLanguage==='en'?en:ru,'shortcut-action');a.setAttribute('role','menuitem');a.onclick=()=>{menu.remove();fn()};menu.append(a)};
 action('Открыть','Open',()=>open(p));if(p.slug){action(pins.includes(p.repo)?'Открепить от Dock':'Закрепить в Dock',pins.includes(p.repo)?'Unpin from Dock':'Pin to Dock',()=>togglePin(p));action('Убрать ярлык','Remove shortcut',()=>setShortcut(p.repo,false))}
 action('Восстановить порядок','Reset layout',()=>{positions={};saveWorkspace();applyIconPositions();toast('Ярлыки восстановлены')});
 document.body.append(menu);menu.style.left=Math.max(6,Math.min(e.clientX,innerWidth-menu.offsetWidth-6))+'px';menu.style.top=Math.max(6,Math.min(e.clientY,innerHeight-menu.offsetHeight-6))+'px';menu.querySelector('button').focus();function dismiss(x){if(!menu.contains(x.target)){menu.remove();document.removeEventListener('pointerdown',dismiss,true)}}setTimeout(()=>document.addEventListener('pointerdown',dismiss,true),0);menu.addEventListener('keydown',x=>{if(x.key==='Escape'){menu.remove();document.removeEventListener('pointerdown',dismiss,true)}else if(x.key==='ArrowDown'||x.key==='ArrowUp'){x.preventDefault();const list=[...menu.querySelectorAll('button')];list[(list.indexOf(document.activeElement)+(x.key==='ArrowDown'?1:list.length-1))%list.length]?.focus()}})
}
