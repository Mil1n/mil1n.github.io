'use strict';
// Local catalog; no API requests, account access, game writes or background downloads.
window.Mil1nNexusGames=(()=>{
 const states=new WeakMap();
 const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
 const releases=[
  {repo:'Steam-Achievement-Manager',title:'SAM Gaming Studio',version:'2.0.0',tag:'gaming-studio-v2.0.0',description:['Отдельная программа для игровой библиотеки и статистики Steam. Настройка в самой программе.','Separate Steam library and statistics utility. Configure it inside the utility.'],logo:'project-icons/steam-achievement-manager.svg'},
  {repo:'Win11Tweaker',title:'MIL1N Windows Studio',version:'1.0.1',tag:'windows-studio-v1.0.1',description:['Диагностика ПК, мониторинг ресурсов, профили и резервные копии.','PC diagnostics, resource monitoring, profiles and backups.'],logo:'project-icons/win11tweaker.svg'}
 ];
 const tags={'Snake-Game':['Аркада','Arcade'],'Tic-Tac-Toe-Game':['Логика','Puzzle'],'Guess-The-Number-Game':['Логика','Puzzle'],Checkers:['Стратегия','Strategy'],Chess:['Стратегия','Strategy'],'3D-Game-Vector':['Экшен','Action'],'Echo-Arena-Survival':['Экшен','Action'],'MAISON-ROYALE':['Мини-игры','Mini-games']};
 const en={'Рекорд':'Best score','Игр':'Games','Достижений':'Achievements','Побед':'Wins','Поражений':'Losses','Ничьих':'Draws','Раундов':'Rounds','Лучшая серия':'Best streak','Ходов разобрано':'Moves analyzed','Лучших ходов':'Best moves','Исправлено ошибок':'Mistakes corrected','Сохранённые партии':'Saved games','Решено задач':'Puzzles solved','Побед в дуэлях':'Duel wins','Забегов':'Runs','Рекорд очков':'Best score','Уровень опыта':'Experience','Побед над боссами':'Boss wins','Сохранённые раунды':'Saved rounds','Мини-игр':'Mini-games'};
 const achievementEn=[['First step','Complete your first local game'],['Explorer','Play three different games'],['Winner','Win in NeoTac, Guess, VECTOR or Echo Arena'],['Century','Score 100 in Neon Snake'],['Tactician','Find 10 best checkers moves'],['Grandmaster','Solve five Chess Prime puzzles'],['Collector','Unlock ten game achievements'],['Full collection','Play all seven original games']];
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 function render(panel,ctx){
  const t=ctx.translate||((a,b)=>a),english=t('РУ','EN')==='EN',locale=english?'en':'ru';
  const nfmt=new Intl.NumberFormat(locale);
  const dur=s=>{const h=Math.floor(s/3600),m=Math.floor(s/60)%60,sec=s%60;return (h?h+t(' ч ',' h '):'')+(m?m+t(' мин ',' m '):'')+(!h&&!m||sec&&!h?sec+t(' с',' s'):'')};
  const old=states.get(panel);
  const state=old||{query:'',filter:'all',sort:'catalog',view:'cards',expanded:new Set(),section:'library'};
  states.set(panel,state);
  // Only refresh if data actually changed, to preserve focus, filters, and scroll.
  const catalog=ctx.apps.filter(p=>p.category==='Игры'&&p.slug);
  const map=new Map(ctx.data.rows.map(r=>[r.repo,r]));
  const rows=catalog.map(app=>({...map.get(app.repo),repo:app.repo,title:app.title,app,launches:count(ctx.launches[app.repo]),data:!!map.get(app.repo)?.data}));
  const key=JSON.stringify([ctx.data,rows.map(r=>[r.repo,r.title,r.launches,r.app.logo,r.app.description]),english]);
  if(state.key===key&&panel.querySelector('.nexus-gaming'))return;
  state.key=key;
  const scroll=panel.scrollTop, focus=panel.contains(document.activeElement)?document.activeElement?.dataset?.ngControl:null;
  const root=el('div','nexus-gaming');
  const heading=el('header','ng-hero');heading.append(el('span','ng-eyebrow','MIL1N OS / NEXUS'),el('h2','', 'Gaming Hub'),el('p','',t('Твоя игровая библиотека. Прогресс сохраняется в играх этого браузера. Steam не подключён.','Your game library. Progress stays in games in this browser. Steam is not connected.')));
  root.append(heading);
  const overview=el('div','ng-overview');
  const progress=rows.filter(r=>r.played>0).length;
  const total=rows.reduce((s,r)=>s+r.launches,0), bad=rows.reduce((s,r)=>s+count(r.badges),0);
  const timed=rows.filter(r=>typeof r.recordedSeconds==='number');
  for(const [v,label,detail] of [[progress+' / '+rows.length,t('С прогрессом','With progress'),t('Игры и задачи','Games & puzzles')],[nfmt.format(bad),t('Достижения','Achievements'),t('В сохранённых играх','In saved games')],[nfmt.format(total),t('Запуски через ОС','OS launches'),t('Не игровое время','Not playtime')],[timed.length?dur(timed.reduce((s,r)=>s+r.recordedSeconds,0)):t('Нет данных','No data'),t('Учтённое время','Recorded time'),t('Только доступные игры','Supported games only')+' · '+timed.length]]){
   const b=el('div','ng-stat');b.append(el('strong','',v),el('b','',label),el('small','',detail));overview.append(b)
  } root.append(overview);
  const most=[...rows].sort((a,b)=>b.launches-a.launches)[0];
  const mostBadges=[...rows].sort((a,b)=>count(b.badges)-count(a.badges))[0];
  const insight=el('div','ng-insight');
  insight.append(el('strong','',t('Игровой обзор','Library insights')));
  if(most?.launches>0)insight.append(el('span','',t('Чаще всего запускалась: ','Most launched: ')+most.title+' · '+nfmt.format(most.launches)));
  if(count(mostBadges?.badges)>0)insight.append(el('span','',t('Больше достижений: ','Most achievements: ')+mostBadges.title+' · '+nfmt.format(mostBadges.badges)));
  if(!most?.launches&&!count(mostBadges?.badges))insight.append(el('span','',t('Начни играть, чтобы здесь появились показатели локальной библиотеки.','Start playing to see insights from your local library.')));
  root.append(insight);
  const nav=el('nav','ng-tabs'),area=el('div','ng-content');nav.setAttribute('aria-label',t('Разделы игровой библиотеки','Library sections'));
  function action(label,fn,control){const b=el('button','ng-button',label);b.type='button';b.onclick=fn;if(control)b.dataset.ngControl=control;return b}
  for(const [id,label] of [['library',t('Библиотека','Library')],['achievements',t('Достижения','Achievements')],['windows',t('Windows / Steam','Windows / Steam')]]){
   const b=action(label,()=>{state.section=id;showSection()},id);nav.append(b);
  } root.append(nav,area);
  function showSection(){
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.ngControl===state.section));
   area.replaceChildren();
   if(state.section==='achievements'){
    const earned=ctx.data.achievements.filter(x=>x.earned).length;
    area.append(el('h3','ng-heading',t('Общие достижения','Milestones')+' · '+earned+' / '+ctx.data.achievements.length));
    const grid=el('div','ng-awards');
    ctx.data.achievements.forEach((a,i)=>{const c=el('article','ng-award'+(a.earned?'':' ng-locked')),copy=el('div');copy.append(el('strong','',english?(achievementEn[i]?.[0]||a.title):a.title),el('small','',english?(achievementEn[i]?.[1]||a.text):a.text));c.append(el('span','ng-medal',a.earned?a.icon:'○'),copy,el('span','ng-award-state',a.earned?t('Открыто','Unlocked'):t('Закрыто','Locked')));grid.append(c)});area.append(grid);return;
   }
   if(state.section==='windows'){
    area.append(el('h3','ng-heading',t('Дополнительные приложения','Companion utilities')),el('p','ng-sub',t('Официальные страницы релизов MIL1N. Установка и аккаунты не управляются из ОС.','Official MIL1N releases. Installation and accounts are not managed by the OS.')));
    const grid=el('div','ng-grid');
    releases.forEach(r=>{const card=el('article','ng-card');const head=el('div','ng-card-head'),copy=el('div');copy.append(el('h3','',r.title),el('span','ng-chip','Windows · v'+r.version));head.append(ctx.icon(r,true),copy);card.append(head,el('p','ng-sub',t(...r.description)));const link=el('a','ng-button ng-primary',t('Страница релиза ↗','Release page ↗'));link.href='https://github.com/Mil1n/'+r.repo+'/releases/tag/'+r.tag;link.target='_blank';link.rel='noopener noreferrer';card.append(link);grid.append(card)});area.append(grid);return;
   }
   const controls=el('div','ng-controls'), search=el('input','ng-search');search.type='search';search.placeholder=t('Найти игру…','Find a game…');search.value=state.query;search.setAttribute('aria-label',search.placeholder);search.dataset.ngControl='search';
   const filters=el('select','ng-select');filters.setAttribute('aria-label',t('Фильтр игр','Filter games'));filters.dataset.ngControl='filter';
   const sorts=el('select','ng-select');sorts.setAttribute('aria-label',t('Сортировка','Sort games'));sorts.dataset.ngControl='sort';
   for(const [v,l] of [['all',t('Все игры','All games')],['progress',t('С прогрессом','With progress')],['launched',t('Запускались','Launched')],['new',t('Без прогресса','No progress')]]){const o=el('option','',l);o.value=v;filters.append(o)}filters.value=state.filter;
   for(const [v,l] of [['catalog',t('Каталог','Catalog')],['name',t('По названию','Name')],['launches',t('По запускам','Launch count')],['badges',t('По достижениям','Achievements')]]){const o=el('option','',l);o.value=v;sorts.append(o)}sorts.value=state.sort;
   const view=action(state.view==='cards'?t('Список','List'):t('Карточки','Cards'),()=>{state.view=state.view==='cards'?'list':'cards';view.textContent=state.view==='cards'?t('Список','List'):t('Карточки','Cards');draw()},'view');
   controls.append(search,filters,sorts,view);
   const result=el('p','ng-results'),grid=el('div','ng-grid');
   area.append(controls,result,grid,el('p','ng-sub',t('Запуски не означают завершённые партии. Время и история только из доступных локальных сохранений, без рейтингов Steam и данных других устройств.','Launches do not mean completed matches. Time and history come only from available local saves, with no Steam rankings or data from other devices.')));
   function draw(){
    const q=state.query.trim().toLocaleLowerCase(locale);
    const list=rows.filter(r=>(!q||[r.title,r.repo,...(tags[r.repo]||[])].some(a=>a.toLocaleLowerCase(locale).includes(q)))&&(state.filter==='all'||state.filter==='progress'&&r.played>0||state.filter==='launched'&&r.launches>0||state.filter==='new'&&!(r.played>0)));
    if(state.sort==='name')list.sort((a,b)=>a.title.localeCompare(b.title,locale));if(state.sort==='launches')list.sort((a,b)=>b.launches-a.launches);if(state.sort==='badges')list.sort((a,b)=>count(b.badges)-count(a.badges));
    result.textContent=t('Найдено: ','Found: ')+list.length+' / '+rows.length;grid.className='ng-grid'+(state.view==='list'?' ng-list':'');grid.replaceChildren();
    if(!list.length){grid.append(el('p','ng-empty',t('Игры не найдены. Измени поиск или фильтр.','No games found. Change your search or filter.')));return}
    list.forEach(r=>{
     const card=el('article','ng-card');card.dataset.repo=r.repo;
     const h=el('header','ng-card-head'),copy=el('div');copy.append(el('h3','',r.title),el('span','ng-chip',tags[r.repo]?t(...tags[r.repo]):t('Игра','Game')));h.append(ctx.icon(r.app,true),copy);card.append(h);
     const badge=el('span','ng-state'+(r.played>0?' ng-active':''),r.played>0?t('Есть прогресс','Progress saved'):r.data?t('Есть сохранение','Save exists'):t('Нет сохранения','No save'));card.append(badge);
     const m=el('dl','ng-metrics');
     function metric(label,value){m.append(el('dt','',label),el('dd','',value))}
     metric(t('Запуски ОС','OS launches'),nfmt.format(r.launches));
     if(r.data)for(const [label,value] of (r.metrics||[]))metric(t(label,en[label]||label),nfmt.format(value));
     metric(t('Учтённое время','Recorded time'),typeof r.recordedSeconds==='number'?dur(r.recordedSeconds):t('Нет данных','No data'));
     card.append(m);
     if(r.history?.length){const history=el('details','ng-history');history.open=state.expanded.has(r.repo);history.ontoggle=()=>history.open?state.expanded.add(r.repo):state.expanded.delete(r.repo);history.append(el('summary','',t('История сохранённых результатов','Saved result history')+' · '+r.history.length));
      const entries=el('ol');r.history.forEach(entry=>{const l=el('li'),parts=[];if(entry.day)parts.push(entry.day);else if(entry.date!==null&&entry.date!==undefined)parts.push(new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(entry.date));if(entry.daily)parts.push(t('Число дня','Daily number'));if(entry.outcome)parts.push(({win:t('Победа','Win'),loss:t('Поражение','Loss'),draw:t('Ничья','Draw')})[entry.outcome]);if(entry.score!==null&&entry.score!==undefined)parts.push(t('Очки: ','Score: ')+nfmt.format(entry.score));if(entry.duration!=null)parts.push(dur(entry.duration));l.textContent=parts.join(' · ');entries.append(l)});history.append(entries);card.append(history)
     } else card.append(el('p','ng-sub',t('История недоступна','History unavailable')));
     card.append(action(t('Играть ↗','Play ↗'),()=>ctx.open(r.app),'play-'+r.repo));grid.append(card);
    });
   }
   search.oninput=()=>{state.query=search.value;draw()};filters.onchange=()=>{state.filter=filters.value;draw()};sorts.onchange=()=>{state.sort=sorts.value;draw()};draw();
  }
  showSection();panel.replaceChildren(root);panel.scrollTop=scroll;if(focus){const target=Array.from(panel.querySelectorAll('[data-ng-control]')).find(n=>n.dataset.ngControl===focus);target?.focus({preventScroll:true})}
 }
 return {render};
})();
