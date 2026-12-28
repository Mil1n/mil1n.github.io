"use strict";
(() => {
  const validCode = code => typeof code === "string" && /^[A-Z]{2}$/.test(code);
  function summarize(raw) {
    const countries = new Map();
    let unknownMs = 0, totalMs = 0;
    for (const row of Array.isArray(raw?.rows) ? raw.rows : []) {
      if (!row || !Number.isFinite(row.ms) || row.ms <= 0) continue;
      const ms = Math.min(row.ms, 1e12);
      totalMs += ms;
      if (!validCode(row.country)) { unknownMs += ms; continue; }
      const entry = countries.get(row.country) || { code: row.country, ms: 0, stations: 0 };
      entry.ms += ms; entry.stations++;
      countries.set(row.country, entry);
    }
    const visited = [...countries.values()].sort((a,b) => b.ms - a.ms || a.code.localeCompare(b.code));
    return { visited, totalMs, unknownMs, deepestMs: visited[0]?.ms || 0 };
  }
  function achievements(stats) {
    const count = stats.visited.length;
    return [
      { label: "Первый штамп", description: "Прослушать эфир одной страны", current: count, target: 1, unit: "страны" },
      { label: "Радиотурист", description: "Посетить 3 страны", current: count, target: 3, unit: "страны" },
      { label: "Мировой маршрут", description: "Посетить 10 стран", current: count, target: 10, unit: "страны" },
      { label: "Глубокое погружение", description: "Накопить 30 минут в одной стране", current: Math.floor(stats.deepestMs / 60000), target: 30, unit: "мин" },
    ].map(a => ({ ...a, unlocked: a.current >= a.target }));
  }
  function duration(ms) {
    if (!(ms > 0)) return "0 с";
    const s = Math.floor(ms / 1000);
    if (!s) return "< 1 с";
    return s >= 3600 ? Math.floor(s/3600) + " ч " + Math.floor(s%3600/60) + " мин"
      : s >= 60 ? Math.floor(s/60) + " мин " + s%60 + " с" : s + " с";
  }
  function stationGroups(stations) {
    const map = new Map();
    for (const s of Array.isArray(stations) ? stations : []) {
      if (!s || !validCode(s.countrycode) || typeof s.name !== "string") continue;
      if (!map.has(s.countrycode)) map.set(s.countrycode, []);
      map.get(s.countrycode).push(s);
    }
    return map;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { summarize, achievements, duration, stationGroups };
  if (typeof RadioStudio === "undefined") return;
  const ns = "http://www.w3.org/2000/svg";
  const labels = new Intl.DisplayNames(["ru"], { type:"region" });
  const countryLabel = code => code === "US" ? "США" : labels.of(code) || code;
  const flag = code => validCode(code) ? [...code].map(c=>String.fromCodePoint(c.charCodeAt(0)+127397)).join("") : "";
  const el = (tag, cls, content) => {
    const n = document.createElement(tag); if (cls) n.className=cls;
    if (content !== undefined) n.textContent=content; return n;
  };
  const views = new WeakMap();
  function getStats() {
    try { return summarize(RadioExperience.exportStats()); } catch { return summarize({}); }
  }
  function mount(panel,ctx) {
    const root=el("section","expedition");
    const intro=el("header","expedition-intro");
    intro.append(el("small","","РАДИОПАСПОРТ / ЭКСПЕДИЦИИ"),el("h2","","Откройте мир через эфир"),
      el("p","","Штамп появляется после реально учтённого времени прослушивания без выключенного звука, а не при выборе станции. Данные берутся из текущей локальной статистики; импорт или сброс статистики меняет паспорт."));
    const kpis=el("div","expedition-kpis");
    const count=el("strong"), qualified=el("strong"), time=el("strong");
    for (const [label,value] of [["СТРАНЫ",count],["ДОСТИЖЕНИЯ",qualified],["ЭФИР С УКАЗАННОЙ СТРАНОЙ",time]]) {
      const tile=el("div","expedition-tile");tile.append(el("small","",label),value);kpis.append(tile);
    }
    const mapCard=el("div","expedition-map-card");
    mapCard.append(el("h3","","Карта маршрутов"),el("p","expedition-muted","Страны на карте можно выбирать. Легенда:"));
    const legend=el("div","expedition-legend");
    for(const [cls,t] of [["visited","Есть штамп"],["available","Есть станция в вашем каталоге"],["empty","Нет станции в текущем пуле"]]) {
      const item=el("span");item.append(el("i","expedition-dot "+cls),el("span","",t));legend.append(item);
    }
    const map=document.createElementNS(ns,"svg");map.setAttribute("viewBox","0 0 1800 750");map.setAttribute("class","expedition-map");
    // All map selections have an equivalent native keyboard-accessible country select.
    map.setAttribute("aria-hidden","true");map.setAttribute("focusable","false");
    const mapNotice=el("p","expedition-muted","Загружается карта…");
    const countryPicker=el("label","expedition-picker","Выберите страну");
    const select=el("select");countryPicker.append(select);
    mapCard.append(legend,map,mapNotice,countryPicker);
    const chosen=el("div","expedition-choice"), choiceTitle=el("h3"), choiceTime=el("p","expedition-muted"), stationList=el("div","expedition-stations");
    chosen.append(choiceTitle,choiceTime,stationList);
    const achievementsCard=el("section","expedition-tile"), achievementRows=el("div","expedition-achievements");
    achievementsCard.append(el("h3","","Достижения"),achievementRows);
    const passport=el("section","expedition-tile"), passportRows=el("div","expedition-passport");
    const missing=el("p","expedition-muted");
    passport.append(el("h3","","Штампы в паспорте"),missing,passportRows);
    root.append(intro,kpis,mapCard,chosen,achievementsCard,passport);
    panel.replaceChildren(root);
    const state={root,ctx,count,qualified,time,map,mapNotice,select,choiceTitle,choiceTime,stationList,achievementRows,passportRows,missing,
      selected:null,mapReady:false,paths:new Map(),optionsKey:null,stationKey:null,passportKey:null};
    views.set(panel,state);
    select.onchange=()=>{state.selected=select.value||null;state.stationKey=null;refresh(state);};
    refresh(state);
    function drawMap() {
      if (!root.isConnected || state.mapReady || typeof worldPaths === "undefined") return;
      for(const [code,d] of Object.entries(worldPaths)) {
        if (!validCode(code) || typeof d !== "string") continue;
        const path=document.createElementNS(ns,"path");path.setAttribute("d",d);
        path.dataset.code=code;
        const title=document.createElementNS(ns,"title");title.textContent=countryLabel(code);path.append(title);
        path.onclick=()=>{state.selected=code;state.stationKey=null;refresh(state);};
        map.append(path);state.paths.set(code,path);
      }
      state.mapReady=true;mapNotice.hidden=true;state.optionsKey=null;refresh(state);
    }
    if (typeof worldPaths !== "undefined") drawMap();
    else {
      // Reuse the application's loader and shared #mapData script. Never inject
      // the same lexical worldPaths declaration twice, even if tabs are opened rapidly.
      if (typeof loadMap === "function") loadMap();
      const script=document.getElementById("mapData");
      if (script) {
        script.addEventListener("load",drawMap,{once:true});
        script.addEventListener("error",()=>{mapNotice.textContent="Карта недоступна. Выберите страну в списке.";},{once:true});
      } else {
        mapNotice.textContent="Карта недоступна. Выберите страну в списке.";
      }
      if (typeof worldPaths !== "undefined") drawMap();
    }
  }
  function refresh(s) {
    const stats=getStats(), stamps=new Map(stats.visited.map(v=>[v.code,v])), pool=stationGroups(s.ctx.stations()), badges=achievements(stats);
    const codes=[...new Set([...s.paths.keys(),...stamps.keys(),...pool.keys()])].sort((a,b)=>countryLabel(a).localeCompare(countryLabel(b),"ru"));
    if (!s.selected || !codes.includes(s.selected)) s.selected=stats.visited[0]?.code || [...pool.keys()][0] || codes[0] || null;
    s.count.textContent=String(stamps.size);
    s.qualified.textContent=badges.filter(a=>a.unlocked).length+" / "+badges.length;
    s.time.textContent=duration(stats.totalMs-stats.unknownMs);
    const optionsKey=JSON.stringify(codes.map(c=>[c,stamps.has(c),pool.has(c)]));
    if(optionsKey!==s.optionsKey){
      s.optionsKey=optionsKey;
      const options=codes.map(c=>{const o=el("option","",(stamps.has(c)?"✓ ":"")+flag(c)+" "+countryLabel(c)+(pool.has(c)?" · станции":""));o.value=c;return o;});
      if(!options.length)options.push(el("option","","Нет стран"));
      s.select.replaceChildren(...options);
    }
    s.select.value=s.selected||"";
    for (const [code,path] of s.paths) {
      path.classList.toggle("visited",stamps.has(code));
      path.classList.toggle("available",pool.has(code));
      path.classList.toggle("selected",code===s.selected);
    }
    s.choiceTitle.textContent=s.selected?flag(s.selected)+" "+countryLabel(s.selected):"Выберите страну";
    const stamp=stamps.get(s.selected), stations=pool.get(s.selected)||[];
    s.choiceTime.textContent=(stamp?"Штамп · "+duration(stamp.ms)+" · "+stamp.stations+" станц.":"Штампа пока нет")+" · "+stations.length+" станц. в текущем пуле";
    const current=s.ctx.player?.current;
    const stationKey=JSON.stringify([s.selected,current?.stationuuid,current?.url_resolved,s.ctx.player?.state,stations.map(x=>[x.stationuuid,x.name,x.url_resolved])]);
    if(stationKey!==s.stationKey) {
      s.stationKey=stationKey;
      const cards=stations.length?stations.map(st=>{
        const item=el("div","expedition-station");
        const meta=el("div");meta.append(el("strong","",st.name),el("small","",String(st.tags||"Радио").slice(0,160)));
        const playing=current && (current.url_resolved===st.url_resolved || (st.stationuuid && current.stationuuid===st.stationuuid));
        const active=playing && s.ctx.player?.state==="playing";
        const button=el("button","expedition-play",active?"В эфире":"Слушать");
        button.type="button";button.disabled=!!active;
        button.onclick=()=>s.ctx.tune(st);
        item.append(meta,button);return item;
      }):[el("p","expedition-muted","В текущем каталоге нет станции этой страны. Можно выбрать другую страну или добавить станцию в основном каталоге.")];
      s.stationList.replaceChildren(...cards);
    }
    // Passive stats updates never reset the country select, station action focus or scrolling.
    if (!s.achievementRows.childElementCount) {
      for(const a of badges) {
        const card=el("article","expedition-badge"), name=el("strong","",a.label), desc=el("small","",a.description),
          value=el("span","expedition-badge-value"), progress=el("progress");
        progress.max=a.target;progress.setAttribute("aria-label",a.label);
        card.append(name,desc,progress,value);s.achievementRows.append(card);
      }
    }
    [...s.achievementRows.children].forEach((card,i)=>{
      const a=badges[i];card.classList.toggle("unlocked",a.unlocked);
      card.querySelector("progress").value=Math.min(a.current,a.target);
      card.querySelector(".expedition-badge-value").textContent=(a.unlocked?"✓ Получено · ":"")+a.current+" / "+a.target+" "+a.unit;
    });
    s.missing.textContent=stats.unknownMs>0?"Эфир без кода страны: "+duration(stats.unknownMs)+". Он не выдаёт штамп.":"Штамп учитывает только известный код страны в локальной статистике.";
    const passportKey=JSON.stringify(stats.visited.map(v=>[v.code,Math.floor(v.ms/1000),v.stations]));
    if(passportKey!==s.passportKey){
      s.passportKey=passportKey;
      if (!stats.visited.length) s.passportRows.replaceChildren(el("p","expedition-muted","Пока пусто. Выберите эфир и начните слушать."));
      else {
        // Preserve the actual interactive buttons when the order and membership are unchanged.
        const existing=new Map([...s.passportRows.querySelectorAll("button[data-code]")].map(b=>[b.dataset.code,b]));
        for(const v of stats.visited) {
          let button=existing.get(v.code);
          if(!button) {
            button=el("button","expedition-stamp");button.type="button";button.dataset.code=v.code;
            button.append(el("strong","",flag(v.code)+" "+countryLabel(v.code)),el("small"));
            button.onclick=()=>{s.selected=v.code;refresh(s);s.select.focus();};
          }
          existing.delete(v.code);
          button.lastElementChild.textContent=duration(v.ms)+" · "+v.stations+" станц.";
          if(!button.isConnected)s.passportRows.append(button);
        }
        for(const b of existing.values())b.remove();
        s.passportRows.querySelectorAll("p").forEach(n=>n.remove());
      }
    }
  }
  RadioStudio.register({id:"expeditions",title:"Радиоэкспедиции",icon:"🌍",mount,update(panel,ctx){const s=views.get(panel);if(s&&s.root.isConnected){s.ctx=ctx;refresh(s);}}});
})();
