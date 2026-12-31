'use strict';
const $=id=>document.getElementById(id);
const owner='Mil1n',excluded=new Set(['mil1n','mil1n.github.io']);
const kindLabel={web:'В браузере',local:'Локальный режим',server:'Нужен сервер',download:'Установка',source:'Репозиторий'};
const palettes={'Инструменты':'#83e6ba','Продуктивность':'#b0a1ff','Игры':'#ffb56f','Медиа':'#79c3ff','AI и разработка':'#84d8ec','Веб-сервисы':'#c6a9f5','Windows':'#8baaff','Заготовки':'#a1aabc','Новые':'#95b9a2'};
const icons={'Инструменты':'<path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12"/><circle cx="12" cy="12" r="5"/>','Продуктивность':'<path d="M8 5h12v15H4V8l4-3Z"/><path d="M8 3v4m9-4v4M8 12l2 2 4-4M8 17h8"/>','Игры':'<rect x="3" y="6" width="18" height="12" rx="5"/><path d="M7 12h6m-3-3v6m6-4h.01m2 3h.01"/>','Медиа':'<path d="M5 4v16l15-8Z"/><path d="M2 8v8"/>','AI и разработка':'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-16-4 20"/>','Веб-сервисы':'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01m3 0h.01m-3 6h5m-5 4h10"/>','Windows':'<path d="M3 4h18v13H3zM8 21h8m-4-4v4"/>','Заготовки':'<path d="M3 5h7l2 3h9v12H3z"/>','Новые':'<path d="M12 3v18M3 12h18"/>'};
const storage={read(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let projects=[],snapshot=[],cat='Все',onlyFav=false,favs=new Set(storage.read('mil1n-hub:favs',[])),updated=new Map(),newRepos=[];
const repoUrl=name=>'https://github.com/'+owner+'/'+encodeURIComponent(name);
const safeRepo=n=>typeof n==='string'&&/^[a-zA-Z0-9._-]{1,100}$/.test(n)&&!excluded.has(n.toLowerCase());
const releases={
 'Steam-Achievement-Manager':{url:'https://github.com/Mil1n/Steam-Achievement-Manager/releases/latest',version:'Windows'},
 'Win11Tweaker':{url:'https://github.com/Mil1n/Win11Tweaker/releases/tag/v2.0.1',version:'v2.0.1'}
};
function svg(category){const el=document.createElement('span');el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(icons[category]||icons['Новые'])+'</svg>';return el.firstElementChild;}
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=T(text);return e}
function anchor(label,href,cls,external=false){const e=node('a',cls,label);e.href=href;if(external){e.target='_blank';e.rel='noopener noreferrer'}return e}
function card(p){
 const el=node('article','card');el.style.setProperty('--card-color',palettes[p.category]||palettes['Новые']);
 const top=node('div','cardtop');const art=node('div','app-icon');
 if(p.logo){let img=document.createElement('img');img.src=p.logo;img.alt='';img.loading='lazy';img.addEventListener('error',()=>{art.replaceChildren(svg(p.category))},{once:true});art.append(img)}else art.append(svg(p.category));
 top.append(art,node('span','badge '+p.kind,kindLabel[p.kind]||kindLabel.source));el.append(top,node('h3','',p.title),node('p','',p.description));
 const meta=node('div','meta');meta.append(node('span','',p.category),node('span','','·'),node('span','',releases[p.repo]?.version||p.sourceRepo||p.repo));el.append(meta);
 const actions=node('div','card-actions');
 if(p.slug)actions.append(anchor('Запустить ↗','apps/'+encodeURIComponent(p.slug)+'/', 'primary',true));
 else if(releases[p.repo])actions.append(anchor('Скачать ↗',releases[p.repo].url,'primary',true));
 else if(p.kind==='server')actions.append(anchor('Инструкция ↗',repoUrl(p.sourceRepo||p.repo)+'#readme','secondary',true));
 else if(p.kind==='download')actions.append(anchor('Установка ↗',repoUrl(p.sourceRepo||p.repo)+'#readme','secondary',true));
 if(p.repo==='Steam-Achievement-Manager')actions.append(anchor('Gaming Studio ↗','https://github.com/Mil1n/Steam-Achievement-Manager/releases/tag/gaming-studio-v2.0.0','secondary',true));
 if(p.distribution!=='browser-only'){const source=anchor('GitHub ↗',repoUrl(p.sourceRepo||p.repo),'secondary',true);actions.append(source);}
 const fav=node('button','iconbtn'+(favs.has(p.repo)?' favorited':''),favs.has(p.repo)?'★':'☆');fav.type='button';fav.title=T('Избранное');fav.setAttribute('aria-label',T((favs.has(p.repo)?'Убрать из избранного: ':'В избранное: ')+p.title));fav.setAttribute('aria-pressed',String(favs.has(p.repo)));
 fav.addEventListener('click',()=>{if(favs.has(p.repo))favs.delete(p.repo);else favs.add(p.repo);storage.write('mil1n-hub:favs',[...favs]);render()});actions.append(fav);el.append(actions);return el
}
function filters(){const groups=['Все','В браузере',...new Set(projects.map(p=>p.category))];if(!groups.includes(cat))cat='Все';$('filters').replaceChildren(...groups.map(c=>{const btn=node('button','filter',c);btn.type='button';btn.setAttribute('aria-pressed',String(cat===c));btn.addEventListener('click',()=>{cat=c;render()});return btn}))}
function render(){
 filters();const query=$('search').value.toLowerCase().trim();
 let list=projects.filter(p=>(cat==='Все'||(cat==='В браузере'&&p.slug)||p.category===cat)&&(!onlyFav||favs.has(p.repo))&&(!query||[p.title,p.sourceRepo||p.repo,p.repo,p.description,p.category,T(p.description),T(p.category)].some(s=>s.toLowerCase().includes(query))));
 if($('sort').value==='az')list.sort((a,b)=>a.title.localeCompare(b.title,locale));if($('sort').value==='new')list.sort((a,b)=>(updated.get(b.repo)||'').localeCompare(updated.get(a.repo)||''));
 $('cards').replaceChildren(...list.map(card));$('empty').hidden=list.length>0;
 $('results').textContent=T('Показано '+list.length+' из '+projects.length);
 $('total').textContent=projects.length;$('webcount').textContent=projects.filter(p=>p.slug).length;$('downloadcount').textContent=projects.filter(p=>p.kind==='download').length;
 $('favorites').setAttribute('aria-pressed',String(onlyFav));$('favorites').textContent=T((onlyFav?'★':'☆')+' Избранное'+(favs.size?' ('+favs.size+')':''));
}
function applyRemote(rows){
 const byName=new Map(snapshot.map(x=>[x.repo.toLowerCase(),x]));
 const byAlias=new Map(snapshot.flatMap(x=>(Array.isArray(x.repoAliases)?x.repoAliases:[]).filter(safeRepo).map(a=>[a.toLowerCase(),x])));
 const seen=new Set(),extra=[];
 for(const raw of rows){let name=raw.name;if(raw.private||!safeRepo(name)||raw.owner?.login?.toLowerCase()!==owner.toLowerCase()||seen.has(name.toLowerCase()))continue;seen.add(name.toLowerCase());updated.set(name,raw.pushed_at||raw.updated_at||'');
  const alias=byAlias.get(name.toLowerCase());const aliasMatch=alias&&String(alias.repositoryId)===String(raw.id);if(aliasMatch){seen.add(alias.repo.toLowerCase());updated.set(alias.repo,raw.pushed_at||raw.updated_at||'');}
  if(!byName.has(name.toLowerCase())&&!aliasMatch)extra.push({repo:name,title:name,category:'Новые',slug:null,description:(typeof raw.description==='string'?raw.description:'Новый публичный репозиторий.').slice(0,200),kind:'source',logo:null})
 }
 if(rows.length){projects=snapshot.filter(x=>seen.has(x.repo.toLowerCase())||(x.distribution==='browser-only'&&x.slug)).concat(extra);newRepos=extra}
 render()
}
async function loadRemote(force=false){
 $('refresh').disabled=true;$('syncstate').textContent=T('Обновление');
 try{
  let saved=storage.read('mil1n-hub:repos',null);
  if(!force&&saved&&Array.isArray(saved.rows)&&Date.now()-saved.time<900000){applyRemote(saved.rows);if(typeof profileDataFromCatalog==='function')profileDataFromCatalog(saved.rows,saved.time,false);$('syncstate').textContent=T('Синхр.');$('synclabel').textContent=T('Каталог GitHub · кеш');return}
  let rows=[];for(let page=1;page<=10;page++){
   let response=await fetch('https://api.github.com/users/Mil1n/repos?type=owner&per_page=100&page='+page,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error('GitHub HTTP '+response.status);let batch=await response.json();if(!Array.isArray(batch))throw Error('Unexpected GitHub response');rows.push(...batch);if(batch.length<100)break;
  }
  if(!rows.length)throw Error('Empty response');
  applyRemote(rows);if(typeof profileDataFromCatalog==='function')profileDataFromCatalog(rows,Date.now(),true);storage.write('mil1n-hub:repos',{rows,time:Date.now()});$('syncstate').textContent=T('Синхр.');$('synclabel').textContent=T('Обновлено из GitHub');
 }catch(e){$('syncstate').textContent=T('Локально');$('synclabel').textContent=T('Сохранённый каталог');render()}finally{$('refresh').disabled=false}
}
function setTheme(t){document.documentElement.dataset.theme=t;storage.write('mil1n-hub:theme',t);$('theme').setAttribute('aria-pressed',String(t==='light'))}
$('theme').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='light'?'dark':'light'));setTheme(storage.read('mil1n-hub:theme','dark'));
$('search').addEventListener('input',render);$('sort').addEventListener('change',render);$('favorites').addEventListener('click',()=>{onlyFav=!onlyFav;render()});$('reset').addEventListener('click',()=>{$('search').value='';cat='Все';onlyFav=false;render()});$('refresh').addEventListener('click',()=>loadRemote(true));
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();$('search').focus()}});
(async()=>{try{let r=await fetch('projects.json');if(!r.ok)throw Error('Catalog missing');snapshot=await r.json();projects=[...snapshot];render();await loadRemote()}catch(e){$('results').textContent=T('Не удалось загрузить каталог. Обновите страницу.');$('syncstate').textContent=T('Ошибка')}})();
