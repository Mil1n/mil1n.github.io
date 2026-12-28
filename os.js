'use strict';
// Enhancements to the existing hub; no backend, tokens or access to private projects.
const os$=id=>document.getElementById(id);
const launchUrl=p=>p.slug?'apps/'+encodeURIComponent(p.slug)+'/':releases[p.repo]?.url||repoUrl(p.repo);
let recent=storage.read('mil1n-os:recent',[]).filter(x=>typeof x==='string'),launchList=[],launchIndex=0;
function saveRecent(repo){recent=[repo,...recent.filter(x=>x!==repo)].slice(0,8);storage.write('mil1n-os:recent',recent);showRecent()}
function showRecent(){const items=recent.map(r=>projects.find(p=>p.repo===r)).filter(Boolean);os$('recent-section').hidden=!items.length;os$('recent-apps').replaceChildren(...items.map(p=>{const a=anchor('',launchUrl(p),'recent-pill',true);let icon=node('span','recent-glyph');icon.append(svg(p.category));a.append(icon,node('span','',p.title),node('span','muted','↗'));a.addEventListener('click',()=>saveRecent(p.repo));return a}))}
function openProject(p){if(!p)return;saveRecent(p.repo);os$('launcher').close();window.open(launchUrl(p),'_blank','noopener,noreferrer')}
function paintLauncher(){const q=os$('launcher-search').value.toLowerCase().trim();let matches=projects.filter(p=>!q||[p.title,p.repo,p.description,p.category,T(p.description),T(p.category)].some(x=>x.toLowerCase().includes(q)));
 if(!q)matches.sort((a,b)=>{const ia=recent.indexOf(a.repo),ib=recent.indexOf(b.repo);return (ia<0?100:ia)-(ib<0?100:ib)||Number(Boolean(b.slug))-Number(Boolean(a.slug))});
 launchList=matches.slice(0,12);launchIndex=Math.max(0,Math.min(launchIndex,launchList.length-1));
 os$('launcher-results').replaceChildren(...launchList.map((p,i)=>{const r=node('button','launch-row'+(i===launchIndex?' selected':''));r.type='button';r.setAttribute('role','option');r.setAttribute('aria-selected',String(i===launchIndex));r.id='launch-item-'+i;const glyph=node('span','recent-glyph');glyph.append(svg(p.category));const body=node('span','launch-body');body.append(node('b','',p.title),node('small','',T(p.category)+' · '+(p.slug?T('Запустить'):'GitHub')));r.append(glyph,body,node('span','muted','↵'));r.addEventListener('click',()=>openProject(p));return r}));
 if(!launchList.length)os$('launcher-results').append(node('p','empty','Ничего не найдено'));
 os$('launcher-search').setAttribute('aria-activedescendant',launchList.length?'launch-item-'+launchIndex:'');
 os$('launcher-results').querySelector('.selected')?.scrollIntoView({block:'nearest'});
}
function openLauncher(){if(os$('launcher').open){os$('launcher').close();return}launchIndex=0;os$('launcher-search').value='';os$('launcher').showModal();paintLauncher();os$('launcher-search').focus()}
os$('quick-open').addEventListener('click',openLauncher);os$('close-launcher').addEventListener('click',()=>os$('launcher').close());
os$('launcher-search').addEventListener('input',()=>{launchIndex=0;paintLauncher()});
os$('launcher-search').addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();launchIndex=(launchIndex+(e.key==='ArrowDown'?1:-1)+launchList.length)%Math.max(1,launchList.length);paintLauncher()}else if(e.key==='Enter'){e.preventDefault();openProject(launchList[launchIndex])}});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openLauncher()}});
os$('clear-recent').addEventListener('click',()=>{recent=[];storage.write('mil1n-os:recent',recent);showRecent()});
document.addEventListener('click',e=>{const a=e.target.closest?.('.card-actions a.primary');if(!a)return;const card=a.closest('.card');const title=card?.querySelector('h3')?.textContent;const project=projects.find(p=>p.title===title);if(project)saveRecent(project.repo)});
const observeRecent=new MutationObserver(()=>{showRecent();if(os$('launcher').open)paintLauncher()});observeRecent.observe(os$('cards'),{childList:true});
let installPrompt=null;
function standalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
function setInstallLabel(){os$('install-btn').textContent=T(standalone()?'✓ MIL1N OS установлен':'＋ Установить MIL1N OS');os$('install-btn').disabled=standalone()}
setInstallLabel();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;setInstallLabel()});
window.addEventListener('appinstalled',()=>{installPrompt=null;setInstallLabel()});
matchMedia('(display-mode: standalone)').addEventListener?.('change',setInstallLabel);
os$('install-btn').addEventListener('click',async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();await p.userChoice}catch{os$('install-dialog').showModal()}setInstallLabel()}else os$('install-dialog').showModal()});
os$('close-install').addEventListener('click',()=>os$('install-dialog').close());
let appVersions=[],manualVersions=[],remoteHeads={},versionChecking=false,onlyUpdates=false,lastCheck=0,versionStarted=false,portalVersion='—';
const short=s=>String(s||'').slice(0,8);
const validSha=s=>/^[0-9a-f]{40}$/i.test(s||'');
const checkCacheKey='mil1n-os:version-check-v1';
function fmtDate(x){if(!x)return '—';try{return new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'}).format(new Date(x))}catch{return '—'}}
function statusFor(p){const v=remoteHeads[p.repo];return v?.error?'unknown':validSha(v?.sha)?v.sha===p.publishedSha?'current':'new':'unchecked'}
let showAllPublished=false;
function paintPublished(){
 const builds=MilinBuilds.list([...appVersions,...manualVersions]),known=MilinBuilds.seen(),unread=builds.filter(p=>MilinBuilds.isUnread(p,known)).length;
 const summary=os$('published-summary'),list=os$('published-list');
 summary.replaceChildren(node('span','version-chip good',builds.length+' '+T('опубликовано')),node('span','version-chip '+(unread?'warn':'neutral'),unread+' '+T('не просмотрено')));
 os$('published-seen').disabled=!unread;
 os$('published-all').setAttribute('aria-pressed',String(showAllPublished));
 os$('published-all').textContent=T(showAllPublished?'Последние сборки':'Все сборки');
 list.replaceChildren(...(showAllPublished?builds:builds.slice(0,6)).map(p=>{
  const card=node('article','published-card'+(MilinBuilds.isUnread(p,known)?' unseen':''));
  const name=node('div','published-name');name.append(node('b','',p.title),node('small','muted',fmtDate(p.publishedAt)));
  const top=node('div','published-top');top.append(name,node('span','version-chip '+(MilinBuilds.isUnread(p,known)?'warn':'neutral'),MilinBuilds.isUnread(p,known)?'Не просмотрено':'Просмотрено'));
  const version=node('span','published-version',MilinBuilds.label(p));
  const actions=node('div','published-card-actions');
  const launch=anchor('Открыть ↗','/apps/'+encodeURIComponent(p.slug)+'/','primary',true);launch.addEventListener('click',()=>{MilinBuilds.mark([p]);saveRecent(p.repo)});
  const source=anchor('Коммит ↗',repoUrl(p.repo)+'/commit/'+p.publishedSha,'secondary',true);
  const mark=node('button','textbtn','✓');mark.type='button';mark.setAttribute('aria-label',T('Отметить просмотренным'));mark.title=T('Отметить просмотренным');mark.disabled=!MilinBuilds.isUnread(p,known);mark.addEventListener('click',()=>MilinBuilds.mark([p]));
  actions.append(launch);if(p.distribution!=='browser-only')actions.append(source);actions.append(mark);card.append(top,version,actions);return card;
 }));
 if(!builds.length)list.append(node('p','empty','Нет сведений об опубликованных сборках.'));
}
os$('published-all').addEventListener('click',()=>{showAllPublished=!showAllPublished;paintPublished()});
os$('published-seen').addEventListener('click',()=>MilinBuilds.mark([...appVersions,...manualVersions]));
window.addEventListener('milin-builds-seen',paintPublished);
window.addEventListener('storage',e=>{if(e.key===MilinBuilds.key)paintPublished()});
function paintVersions(){let newer=0,current=0,unknown=0;for(const p of appVersions){const s=statusFor(p);if(s==='new')newer++;else if(s==='current')current++;else unknown++}
 os$('version-summary').replaceChildren(node('span','version-chip good',current+' актуально'),node('span','version-chip '+(newer?'warn':'neutral'),newer+' к обновлению'),node('span','version-chip neutral',unknown+' не проверено'),node('span','version-chip portal','MIL1N OS '+portalVersion));
 os$('update-dot').hidden=!newer;
 os$('version-checked').textContent=T(versionChecking?'Проверяем GitHub…':lastCheck?'Проверено '+fmtDate(lastCheck):'Версии зафиксированы при публикации');
 const sorted=[...appVersions,...manualVersions].sort((a,b)=>Number(statusFor(b)==='new')-Number(statusFor(a)==='new')||a.title.localeCompare(b.title,locale)).filter(p=>!onlyUpdates||statusFor(p)==='new');
 os$('version-list').replaceChildren(...sorted.map(p=>{const v=remoteHeads[p.repo],s=statusFor(p);const row=node('article','version-row');const name=node('div','version-name');name.append(node('b','',p.title),node('small','muted',p.repo));if(p.distribution==='browser-only'){const shas=node('div','version-shas');shas.append(node('span','',MilinBuilds.label(p)));row.append(name,shas,node('span','version-state unchecked','Браузерная сборка'),anchor('Открыть ↗','/apps/'+encodeURIComponent(p.slug)+'/','secondary',true));return row;}
 const shas=node('div','version-shas');const a=node('span','', 'На сайте: '+short(p.publishedSha));const b=node('span','', 'В GitHub: '+(validSha(v?.sha)?short(v.sha):'—'));shas.append(a,b);
 const status=node('span','version-state '+s,{current:'Актуально',new:'Есть новая версия',unknown:'Не удалось проверить',unchecked:'Не проверено'}[s]);const url=s==='new'?repoUrl(p.repo)+'/compare/'+p.publishedSha+'...'+v.sha:repoUrl(p.repo)+'/commits/'+encodeURIComponent(p.branch);
 row.append(name,shas,status,anchor(s==='new'?'Что изменилось ↗':'История ↗',url,'secondary',true));return row}));
 if(!sorted.length&&onlyUpdates)os$('version-list').append(node('p','empty',newer?'Нет доступных строк.':'Новых версий не обнаружено среди проверенных приложений.'));
 os$('only-updates').setAttribute('aria-pressed',String(onlyUpdates));
}
async function checkVersions(force=false){if(versionChecking||!appVersions.length)return;versionChecking=true;os$('check-versions').disabled=true;paintVersions();
 try{
  const memo=storage.read(checkCacheKey,null);const signature=appVersions.map(p=>p.repo+":"+p.publishedSha).join("|");
  if(!force&&memo&&memo.signature===signature&&Date.now()-memo.time<3600000&&memo.heads&&typeof memo.heads==='object'){remoteHeads=memo.heads;lastCheck=memo.time;return}
  let results={};const queue=[...appVersions];let limited=false;
  await Promise.all(Array.from({length:4},async()=>{while(queue.length){const p=queue.shift();if(limited){results[p.repo]={error:'rate limit'};continue}
    try{const r=await fetch('https://api.github.com/repos/Mil1n/'+encodeURIComponent(p.repo)+'/commits/'+encodeURIComponent(p.branch),{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(10000)});
    if(!r.ok){if(r.status===403||r.status===429)limited=true;throw Error('HTTP '+r.status)}const data=await r.json();if(!validSha(data.sha))throw Error('Invalid SHA');results[p.repo]={sha:data.sha,date:data.commit?.committer?.date||data.commit?.author?.date||null}
    }catch(e){results[p.repo]={error:String(e)}}remoteHeads={...remoteHeads,...results};paintVersions()
  }}));
  remoteHeads=results;lastCheck=Date.now();storage.write(checkCacheKey,{time:lastCheck,heads:remoteHeads,signature})
 }finally{versionChecking=false;os$('check-versions').disabled=false;paintVersions()}
}
os$('check-versions').addEventListener('click',()=>checkVersions(true));os$('only-updates').addEventListener('click',()=>{onlyUpdates=!onlyUpdates;paintVersions()});
(async()=>{try{const r=await fetch('versions.json');if(!r.ok)throw Error('Versions unavailable');const data=await r.json();appVersions=data.apps.filter(p=>safeRepo(p.repo)&&validSha(p.publishedSha)&&typeof p.branch==='string'&&typeof p.title==='string');manualVersions=MilinBuilds.list(data.manualApps).filter(p=>p.distribution==='browser-only');portalVersion=data.portalVersion||portalVersion;paintPublished();if(data.lastCheckedAt&&data.latestHeads){lastCheck=Date.parse(data.lastCheckedAt)||0;for(const p of appVersions){const sha=data.latestHeads[p.repo];if(validSha(sha))remoteHeads[p.repo]={sha}}}paintVersions();const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!versionStarted){versionStarted=true;observer.disconnect();checkVersions()}},{rootMargin:'100px'});observer.observe(os$('updates'));if(location.hash==='#updates'){versionStarted=true;checkVersions()}}catch{os$('version-summary').textContent=T('Не удалось загрузить версии. Обновите страницу.')}})();
if('serviceWorker' in navigator){let reloading=false;window.addEventListener('load',async()=>{try{const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/'});function prompt(){if(reg.waiting&&navigator.serviceWorker.controller){os$('pwa-update').hidden=false;os$('apply-portal-update').onclick=()=>{reg.waiting?.postMessage('SKIP_WAITING')}}}prompt();reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')prompt()})});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!os$('pwa-update').hidden&&!reloading){reloading=true;location.reload()}})}catch(e){console.warn('Portal offline cache unavailable')}})}
