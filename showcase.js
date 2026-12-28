'use strict';
// Public metadata only. No private GitHub repositories, credentials or profile sessions.
const featureSlugs=['calculator','todo','snake','checkers','timer','milo'];
function renderShowcase(){const root=$('showcase-grid');if(!projects.length)return;root.replaceChildren(...featureSlugs.map(slug=>projects.find(p=>p.slug===slug)).filter(Boolean).map(p=>{
 const tile=node('article','showcase-card');const cap=node('a','showcase-image');cap.href=launchUrl(p);cap.target='_blank';cap.rel='noopener noreferrer';const img=document.createElement('img');img.src='previews/'+p.slug+'.webp';img.alt=p.title+' — screenshot';img.loading='lazy';cap.append(img,node('span','showcase-launch','↗'));cap.addEventListener('click',()=>saveRecent(p.repo));const copy=node('div','showcase-copy');copy.append(node('span','eyebrow',T(p.category)),node('h3','',p.title),node('p','',T(p.description)));const actions=node('div','showcase-actions');const go=anchor(T('Запустить ↗'),launchUrl(p),'primary',true);go.addEventListener('click',()=>saveRecent(p.repo));actions.append(go,anchor('GitHub ↗',repoUrl(p.repo),'secondary',true));copy.append(actions);tile.append(cap,copy);return tile
 }))}
new MutationObserver(renderShowcase).observe($('cards'),{childList:true});renderShowcase();
let activitySnapshot=null,publicRows=[],commitRows=[],releaseRows=[],activityWhen=null,activityLive=false;
const validDate=d=>typeof d==='string'&&Number.isFinite(Date.parse(d));
const dateText=d=>validDate(d)?new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric'}).format(new Date(d)):'—';
const langColors={JavaScript:'#efdd67',TypeScript:'#72b4ff',Python:'#83d5e0','C#':'#ae90f5',CSS:'#d89af2',HTML:'#fb956d',Lua:'#7e8dfc'};
function cleanPublic(rows,api=false){return rows.filter(r=>r&&typeof r.name==='string'&&/^[a-zA-Z0-9._-]{1,100}$/.test(r.name)&&(!api||(r.private===false&&r.owner?.login?.toLowerCase()==='mil1n'))).map(r=>({name:r.name,language:typeof r.language==='string'?r.language:null,stars:Number.isFinite(api?r.stargazers_count:r.stars)?Math.max(0,api?r.stargazers_count:r.stars):null,forks:Number.isFinite(api?r.forks_count:r.forks)?Math.max(0,api?r.forks_count:r.forks):null,pushed_at:validDate(r.pushed_at)?r.pushed_at:null}))}
function profileDataFromCatalog(rows,at=Date.now(),live=true){if(!Array.isArray(rows)||!activitySnapshot)return;const data=cleanPublic(rows,true);if(!data.length)return;publicRows=data;activityWhen=new Date(at).toISOString();activityLive=live;paintActivity()}
function paintActivity(){
 const all=publicRows;const sum=k=>all.some(r=>r[k]===null)?'—':all.reduce((a,r)=>a+r[k],0);
 $('public-repos').textContent=all.length||'—';$('public-stars').textContent=sum('stars');$('public-forks').textContent=sum('forks');$('activity-source').textContent=T(activityLive?'Обновлено сейчас':'Снимок GitHub');$('activity-date').textContent=dateText(activityWhen);
 const counts={};for(const r of all)if(r.language)counts[r.language]=(counts[r.language]||0)+1;const total=Object.values(counts).reduce((a,b)=>a+b,0);const langs=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
 $('languages').replaceChildren(...langs.map(([name,count])=>{const row=node('div','language-row');const title=node('div','language-name');title.append(node('b','',name),node('span','muted',count+' / '+total));const track=node('div','language-track'),bar=node('i','');bar.style.width=(100*count/Math.max(1,total))+'%';bar.style.background=langColors[name]||'var(--accent)';track.append(bar);row.append(title,track);return row}));
 $('repo-activity').replaceChildren(...all.filter(r=>r.pushed_at).sort((a,b)=>b.pushed_at.localeCompare(a.pushed_at)).slice(0,5).map(r=>{const a=anchor('',repoUrl(r.name),'activity-row',true);a.append(node('b','',r.name),node('small','muted',dateText(r.pushed_at)));return a}));
 $('commit-timeline').replaceChildren(...commitRows.filter(r=>validSha(r.sha)&&validDate(r.date)&&typeof r.message==='string').slice(0,5).map(r=>{const a=anchor('','https://github.com/Mil1n/mil1n.github.io/commit/'+r.sha,'timeline-row',true);const body=node('div','');body.append(rawNode('b','',r.message),node('small','muted',r.sha.slice(0,7)+' · '+dateText(r.date)));a.append(node('span','timeline-dot',''),body);return a}));
 $('release-timeline').replaceChildren(...releaseRows.filter(r=>validDate(r.date)&&typeof r.tag==='string'&&['Steam-Achievement-Manager','Win11Tweaker'].includes(r.repo)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(r=>{const a=anchor('',repoUrl(r.repo)+'/releases/tag/'+encodeURIComponent(r.tag),'activity-row',true);a.append(rawNode('b','',r.repo+' · '+r.tag),node('small','muted',dateText(r.date)));return a}));
}
(async()=>{try{const r=await fetch('public-activity.json');if(!r.ok)throw Error('snapshot');activitySnapshot=await r.json();publicRows=cleanPublic(activitySnapshot.repos||[]);commitRows=activitySnapshot.commits||[];releaseRows=[...(activitySnapshot.releasesSAM||[]).map(r=>({...r,repo:'Steam-Achievement-Manager'})),...(activitySnapshot.releasesTweaker||[]).map(r=>({...r,repo:'Win11Tweaker'}))];activityWhen=activitySnapshot.checkedAt;paintActivity();const cached=storage.read('mil1n-hub:repos',null);if(cached&&Array.isArray(cached.rows)&&Date.now()-cached.time<900000)profileDataFromCatalog(cached.rows,cached.time,false)}catch{}})();
async function refreshActivity(){const button=$('refresh-activity');button.disabled=true;try{await loadRemote(true);const get=async path=>{const r=await fetch('https://api.github.com/repos/Mil1n/'+path,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('GitHub unavailable');return r.json()};
 const result=await Promise.allSettled([get('mil1n.github.io/commits?per_page=6'),get('Steam-Achievement-Manager/releases?per_page=3'),get('Win11Tweaker/releases?per_page=3')]);
 if(result[0].status==='fulfilled'&&Array.isArray(result[0].value))commitRows=result[0].value.map(x=>({sha:x.sha,date:x.commit?.committer?.date,message:String(x.commit?.message||'').split('\n')[0].slice(0,160)}));
 const all=[...releaseRows];for(const [i,repo] of [[1,'Steam-Achievement-Manager'],[2,'Win11Tweaker']])if(result[i].status==='fulfilled'&&Array.isArray(result[i].value)){for(let j=all.length-1;j>=0;j--)if(all[j].repo===repo)all.splice(j,1);all.push(...result[i].value.filter(x=>!x.draft).map(x=>({repo,tag:x.tag_name,date:x.published_at})))}
 releaseRows=all;paintActivity()
 }finally{button.disabled=false}}
$('refresh-activity').addEventListener('click',refreshActivity);
// An explicit command allowlist: this is a navigation UI, never eval, SSH or a shell.
const term=$('terminal'),termLog=$('terminal-log'),termInput=$('terminal-input');
const B=(ru,en)=>uiLanguage==='en'?en:ru;
const say=(text,cls='')=>{termLog.append(rawNode('div','term-line '+cls,text));while(termLog.children.length>120)termLog.firstChild.remove();termLog.scrollTop=termLog.scrollHeight};
function termHelp(){say(B('Команды: help, ls, open <проект>, repo <проект>, search <текст>, desktop, stats, theme, lang, clear','Commands: help, ls, open <project>, repo <project>, search <text>, desktop, stats, theme, lang, clear'))}
function openTerminal(){if(!term.open){term.showModal();if(!termLog.children.length){say('MIL1N OS / CLI · '+portalVersion,'term-accent');termHelp()}termInput.focus()}}
$('terminal-open').onclick=openTerminal;$('terminal-close').onclick=()=>term.close();
const commandHistory=[];let historyCursor=0;
termInput.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();historyCursor=Math.max(0,Math.min(commandHistory.length,historyCursor+(e.key==='ArrowUp'?-1:1)));termInput.value=commandHistory[historyCursor]||''}});
function projectFind(q){const needle=q.toLowerCase();return projects.find(p=>p.repo.toLowerCase()===needle||p.title.toLowerCase()===needle||p.slug===needle)||projects.find(p=>needle&&[p.title,p.repo].some(x=>x.toLowerCase().includes(needle)))}
$('terminal-form').addEventListener('submit',e=>{e.preventDefault();const raw=termInput.value.trim().slice(0,200);termInput.value='';if(!raw)return;commandHistory.push(raw);if(commandHistory.length>50)commandHistory.shift();historyCursor=commandHistory.length;say('mil1n@hub:~$ '+raw,'term-command');const match=raw.match(/^(\S+)(?:\s+(.+))?$/);const cmd=match[1].toLowerCase(),arg=(match[2]||'').trim().replace(/^["']|["']$/g,'');
 if(cmd==='help'||cmd==='?')termHelp();
 else if(cmd==='clear')termLog.replaceChildren();
 else if(cmd==='ls')say(projects.map(p=>p.repo).join(' · ')||B('Каталог ещё загружается.','Catalog is still loading.'));
 else if(cmd==='open'||cmd==='repo'){const p=projectFind(arg);if(!p){say(T('Нет проекта с таким названием.'),'term-error');return}if(cmd==='open'){saveRecent(p.repo);window.open(launchUrl(p),'_blank','noopener,noreferrer')}else if(p.distribution==='browser-only'){say(B('Доступна только браузерная сборка.','Only the browser build is available.'));return}else window.open(repoUrl(p.repo),'_blank','noopener,noreferrer');say(B('Открываю: ','Opening: ')+p.title)}
 else if(cmd==='search'){term.close();$('search').value=arg;cat='Все';onlyFav=false;render();location.hash='catalog';$('search').focus()}
 else if(cmd==='desktop')location.href='/desktop/';
 else if(cmd==='stats')say(B('Публичные репозитории: ','Public repositories: ')+$('public-repos').textContent+' · '+B('Звёзды: ','Stars: ')+$('public-stars').textContent+' · '+B('Форки: ','Forks: ')+$('public-forks').textContent)
 else if(cmd==='theme'){setTheme(document.documentElement.dataset.theme==='light'?'dark':'light');say(B('Тема изменена.','Theme changed.'))}
 else if(cmd==='lang')changeLanguage();
 else say(T('Неизвестная команда. Введите help.'),'term-error')
});
