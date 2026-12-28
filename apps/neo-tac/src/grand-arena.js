/* NeoTac Grand Arena: independent local feature host; never writes the legacy profile. */
const GrandArena = (() => {
  const tabs = [
    ['campaign','Кампания','Campaign','✦'],
    ['tournament','Турниры','Tournaments','🏆'],
    ['workshop','Мастерская','Workshop','◇'],
    ['replays','Повторы','Replays','▷'],
    ['bots','Арена ботов','Bot Arena','◉'],
  ];
  const prefix='neotac-grand-v1:';
  let active=null, cleanups=[];
  const validKey=k=>typeof k==='string' && /^[a-zA-Z0-9._:-]{1,80}$/.test(k);
  function load(k,fallback){
    if (!validKey(k)) return fallback;
    try{const text=localStorage.getItem(prefix+k);return text&&text.length<=2_000_000?JSON.parse(text):fallback;}catch{return fallback;}
  }
  function save(k,value){
    if (!validKey(k)) return false;
    try{const text=JSON.stringify(value);if(!text||text.length>2_000_000)throw Error('limit');localStorage.setItem(prefix+k,text);return true;}
    catch{if(active?.notice)active.notice.textContent=active.tr('Не удалось сохранить данные. Проверьте свободное место браузера.','Could not save. Check browser storage.');return false;}
  }
  function cleanup(){
    for(const fn of cleanups.splice(0)){try{fn();}catch{}}
  }
  function unmount(){
    cleanup();
    if(active)active.dialog.classList.remove('ga-dialog');
    active=null;
  }
  function mount(dialog,profile,initial='campaign'){
    unmount();
    const host=dialog.querySelector('#ga-host');
    if(!host)return;
    const lang=profile.lang==='en'?'en':'ru', tr=(ru,en)=>lang==='en'?en:ru;
    const readonlyProfile=JSON.parse(JSON.stringify(profile));
    const make=(tag,cls,label)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(label!==undefined)el.textContent=label;return el;};
    dialog.classList.add('ga-dialog');
    host.replaceChildren();
    const intro=make('div','ga-hero');
    intro.append(make('span','ga-eyebrow','NEOTAC / GRAND ARENA'),make('h3','',tr('Пять новых испытаний','Five new challenges')),make('p','',tr('Отдельное пространство для стратегии. Результаты не влияют на обычный XP или онлайн-рейтинг.','A separate strategy space. Results do not affect regular XP or online rating.')));
    const nav=make('div','ga-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Grand Arena');
    const site=make('div','ga-content');site.id='ga-content';site.setAttribute('role','tabpanel');site.tabIndex=0;
    const notice=make('p','ga-notice');notice.setAttribute('role','status');
    host.append(intro,nav,notice,site);
    active={dialog,notice,tr};
    const features=window.GrandFeatures||{};
    const ctx={root:site,lang,tr,load,save,profile:readonlyProfile,onCleanup:fn=>{if(typeof fn==='function')cleanups.push(fn);},saveReplay(entry){try{return !!features.replays?.add(ctx,entry);}catch{return false;}}};
    const buttons=[];
    function select(id){
      if(!tabs.some(t=>t[0]===id))id='campaign';
      cleanup(); site.replaceChildren();notice.textContent='';
      for(const b of buttons){const selected=b.dataset.grandTab===id;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;}
      site.setAttribute('aria-labelledby','ga-tab-'+id);
      try{
        const feature=features[id];
        if(!feature||typeof feature.mount!=='function')throw Error('Missing feature');
        feature.mount(ctx);
      }catch(err){console.error('Grand Arena feature',id,err);site.replaceChildren(make('p','ga-error',tr('Этот раздел не удалось открыть. Попробуйте ещё раз.','This section could not open. Try again.')));}
    }
    tabs.forEach(([id,ru,en,glyph])=>{
      const b=make('button','ga-tab',glyph+' '+tr(ru,en));b.type='button';b.id='ga-tab-'+id;b.dataset.grandTab=id;b.setAttribute('role','tab');b.setAttribute('aria-controls','ga-content');
      b.addEventListener('click',()=>select(id));
      b.addEventListener('keydown',e=>{const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!step)return;e.preventDefault();const n=(buttons.indexOf(b)+step+buttons.length)%buttons.length;buttons[n].focus();select(buttons[n].dataset.grandTab);});
      nav.append(b);buttons.push(b);
    });
    select(initial);
  }
  return {mount,unmount};
})();
