(function(){
  const ui=window.GMAcademyUI;
  const host=document.getElementById('ac-content');
  const modules={campaign:window.GMCampaign,tournament:window.GMTournament,workshop:window.GMWorkshop,analysis:window.GMAnalysis,profile:window.GMProfile};
  const panels=new Map();
  const hash=()=>location.hash.slice(1);
  function showTotals(){
    try{
      const status=window.GMProfile.readResult();
      if(!status.ok){document.getElementById('ac-star-total').textContent='—';document.getElementById('ac-solved-total').textContent='Прогресс недоступен';return;}
      const data=status.state;
      const records=Object.values(data.puzzles||{});
      document.getElementById('ac-star-total').textContent=records.reduce((sum,p)=>sum+(p.stars||0),0)+' ★';
      document.getElementById('ac-solved-total').textContent=records.filter(p=>p.stars>0).length+' задач решено';
    }catch{}
  }
  const ctx=Object.freeze({...ui,profile:()=>window.GMProfile.read(),record:event=>{
    const result=window.GMProfile.record(event);showTotals();
    if(result?.ok===false){const notice=document.getElementById('ac-storage-status');notice.hidden=false;notice.textContent='Не удалось сохранить результат в локальном профиле. Проверьте доступ к хранилищу браузера.';}
    return result;
  }});
  function route(){
    const raw=hash(),name=raw.split('?')[0]||'campaign';
    const target=Object.hasOwn(modules,name)?name:'campaign';
    for(const link of document.querySelectorAll('[data-tab]')){if(link.dataset.tab===target)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
    // Keep active training sessions mounted as tabs are changed. They cannot affect the original game.
    const reimport=(target==='workshop'||target==='analysis')&&raw.includes('?')&&panels.get(target)?.raw!==raw;
    if(target==='profile'||reimport){
      const old=panels.get(target);if(old){old.cleanup?.();old.element.remove();panels.delete(target);}
    }
    for(const p of panels.values())p.element.hidden=true;
    if(!panels.has(target)){
      const element=ui.el('section','ac-view');element.dataset.view=target;
      host.append(element);let cleanup;
      try{
        if(!modules[target]||typeof modules[target].mount!=='function')throw Error('Раздел временно недоступен');
        cleanup=modules[target].mount(element,ctx);
      }catch(error){element.replaceChildren(ui.el('p','ac-status',error instanceof Error?error.message:'Не удалось открыть раздел'));}
      panels.set(target,{element,cleanup:typeof cleanup==='function'?cleanup:null,raw});
    }
    panels.get(target).element.hidden=false;
    const placeholder=host.querySelector(':scope > p');placeholder?.remove();
    showTotals();
  }
  addEventListener('hashchange',route);
  document.addEventListener('gmprofilechange',showTotals);
  route();
})();
