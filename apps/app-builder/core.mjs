import {tr,lang} from './i18n.mjs';
export const KEY='mil1n-builder-v1', MAX_PROJECTS=12, MAX_WIDGETS=20, KINDS=['text','checklist','notes','form','stats'], THEMES=['midnight','violet','light'];
export const uid=()=>globalThis.crypto.randomUUID();
const txt=(x,max=1000)=>typeof x==='string'?x.slice(0,max):'';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)?x:uid();
const limited=(rows,max=15)=>Array.isArray(rows)?rows.filter(x=>typeof x==='string').slice(0,max).map(x=>txt(x,160)):[];
export function widget(raw){if(!raw||typeof raw!=='object'||!KINDS.includes(raw.kind))throw Error('Неизвестный тип блока');return {id:id(raw.id),kind:raw.kind,title:txt(raw.title,80)||tr('Новый блок'),body:txt(raw.body),items:limited(raw.items)}}
export function project(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.widgets)||raw.widgets.length>MAX_WIDGETS||!THEMES.includes(raw.theme)||typeof raw.title!=='string')throw Error('Некорректный проект');
 const ws=raw.widgets.map(widget),seen=new Set();for(const w of ws){if(seen.has(w.id))w.id=uid();seen.add(w.id)}
 return {id:id(raw.id),title:txt(raw.title,80)||tr('Без названия'),theme:raw.theme,widgets:ws};
}
export function sample(){return {id:uid(),title:tr('Мой личный помощник'),theme:'midnight',widgets:[{id:uid(),kind:'text',title:tr('Добро пожаловать'),body:tr('Личный план на день. Отметьте задачи и запишите идеи.'),items:[]},{id:uid(),kind:'checklist',title:tr('Мои задачи'),body:'',items:[tr('Проверить план'),tr('Сделать важное'),tr('Подвести итоги')]},{id:uid(),kind:'notes',title:tr('Заметки'),body:tr('Что важно сегодня?'),items:[]},{id:uid(),kind:'stats',title:tr('Цели'),body:'',items:[tr('Фокус | 60 минут'),tr('Приоритет | 1 задача')]}]}}
export const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const palettes={midnight:['#0c1727','#16243a','#eaf5fc','#86f4c9','#34526b'],violet:['#171129','#241b3d','#f2ebff','#c6a9ff','#574476'],light:['#edf4f4','#fff','#172b37','#176b56','#a1b5b7']};
export function html(raw){const p=project(raw),[bg,panel,fg,accent,border]=palettes[p.theme];
 const blocks=p.widgets.map(w=>{
  const heading='<h2>'+esc(w.title)+'</h2>';
  let content='';
  if(w.kind==='text')content='<p>'+esc(w.body)+'</p>';
  if(w.kind==='checklist')content=w.items.map(x=>'<label class="check"><input type="checkbox"> '+esc(x)+'</label>').join('');
  if(w.kind==='notes')content='<label for="n-'+w.id+'">'+esc(w.body||tr('Ваша заметка'))+'</label><textarea id="n-'+w.id+'" rows="4" placeholder="'+tr('Напишите здесь…')+'"></textarea>';
  if(w.kind==='form')content=w.items.map((x,i)=>'<label for="f-'+w.id+'-'+i+'">'+esc(x)+'</label><input id="f-'+w.id+'-'+i+'" type="text" autocomplete="off" maxlength="500">').join('');
  if(w.kind==='stats')content='<div class="stats">'+w.items.map(x=>{const [key,...v]=x.split('|');return '<div><small>'+esc(key.trim())+'</small><strong>'+esc(v.join('|').trim()||'—')+'</strong></div>'}).join('')+'</div>';
  return '<section>'+heading+content+'</section>'
 }).join('');
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>'+esc(p.title)+'</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:'+bg+';color:'+fg+';font:15px/1.6 system-ui,sans-serif}main{max-width:760px;margin:auto}h1{font-size:clamp(25px,6vw,42px);line-height:1.15;overflow-wrap:anywhere}h2{font-size:18px;margin:0 0 12px;overflow-wrap:anywhere}header{margin-bottom:20px}header small{color:'+accent+';font-weight:700;letter-spacing:2px}section{border:1px solid '+border+';background:'+panel+';padding:18px;border-radius:14px;margin:12px 0;overflow-wrap:anywhere}p{white-space:pre-wrap}label{display:block;font-size:13px;margin:9px 0}.check{padding:9px;border:1px solid '+border+';border-radius:8px}.check input{accent-color:'+accent+'}textarea,input[type=text]{font:inherit;display:block;width:100%;border:1px solid '+border+';color:'+fg+';background:'+bg+';border-radius:8px;padding:10px}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.stats div{padding:12px;background:'+bg+';border-radius:9px}.stats small,.stats strong{display:block}.stats strong{color:'+accent+';font-size:19px}footer{opacity:.7;font-size:12px;margin-top:24px}</style></head><body><main><header><small>MIL1N / PERSONAL APP</small><h1>'+esc(p.title)+'</h1></header>'+blocks+'<footer>Created in MIL1N App Builder · Local static app</footer></main></body></html>'
}
