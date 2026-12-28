(function(){
  "use strict";
  const LIMIT=48, KEY="studio-schedule-v1";
  const DAYS=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
  const TIME=/^([01]\d|2[0-3]):[0-5]\d$/;
  const ID=/^[a-zA-Z0-9_-]{1,120}$/;
  const SLOT=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

  // Station UUIDs are preferred. Custom stations lack one; derive a stable opaque
  // local identifier, never persist their URL, and reject ambiguous matches.
  function fingerprint(s){
    const mask=(1n<<64n)-1n, prime=1099511628211n;
    let a=14695981039346656037n,b=7809847782465536322n;
    for(const c of s){const n=BigInt(c.codePointAt(0));a=((a^n)*prime)&mask;b=((b^(n+257n))*prime)&mask;}
    return a.toString(16).padStart(16,"0")+b.toString(16).padStart(16,"0");
  }
  function scheduleStationId(s){
    if(typeof s?.stationuuid==="string" && ID.test(s.stationuuid))return "i_"+s.stationuuid;
    if(typeof s?.url_resolved==="string" && s.url_resolved.length>0 && s.url_resolved.length<=2000)
      return "h_"+fingerprint(s.url_resolved);
    return "";
  }
  function indexStations(pool){
    const index=new Map(), ambiguous=new Set();
    for(const s of Array.isArray(pool)?pool:[]){
      const id=scheduleStationId(s);
      if(!id || ambiguous.has(id))continue;
      if(index.has(id) && index.get(id).url_resolved!==s.url_resolved){index.delete(id);ambiguous.add(id);}
      else if(!index.has(id))index.set(id,s);
    }
    return index;
  }
  function validSlot(slot){
    return !!slot && typeof slot.id==="string" && SLOT.test(slot.id) &&
      typeof slot.station==="string" && /^(?:i_[A-Za-z0-9_-]{1,120}|h_[a-f0-9]{32})$/.test(slot.station) &&
      typeof slot.time==="string" && TIME.test(slot.time) && Array.isArray(slot.days) &&
      slot.days.length>=1 && slot.days.length<=7 && slot.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6) &&
      new Set(slot.days).size===slot.days.length;
  }
  function conflict(slot,slots){
    return slots.some(other=>other.id!==slot.id && other.time===slot.time && other.days.some(d=>slot.days.includes(d)));
  }
  function normalizeSlots(raw){
    const slots=[];
    if(!Array.isArray(raw))return slots;
    for(const s of raw.slice(0,LIMIT)){
      if(!validSlot(s)||slots.some(x=>x.id===s.id)||conflict(s,slots))continue;
      slots.push({id:s.id,station:s.station,time:s.time,days:[...s.days].sort((a,b)=>a-b)});
    }
    return slots;
  }
  function dayKey(date){
    return [String(date.getFullYear()).padStart(4,"0"),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  }
  function minuteKey(date){
    return String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0");
  }
  function eligible(player,visible){
    return visible===true && player?.state==="playing" && !player.mode && !player.sleepEnd && player.audio?.paused===false && player.audio.readyState>=2 && !player.audio.ended;
  }
  class ScheduleClock {
    constructor(){this.armed=false;this.previous=null;this.lastFired=new Map();}
    arm(value){this.armed=!!value;this.previous=null;}
    invalidate(){this.previous=null;}
    // A due event is only considered across a continuously observed boundary.
    // No wake/sleep catch-up, nor activation in the middle of a minute.
    tick(now,slots,{visible,player}){
      if(!this.armed || !Number.isFinite(+now)){this.previous=null;return null;}
      const stamp=+now,minute=Math.floor(stamp/60000),day=dayKey(now),time=minuteKey(now);
      const current={stamp,minute,day,time,offset:now.getTimezoneOffset(),eligible:eligible(player,visible)};
      const prev=this.previous;this.previous=current;
      if(!prev || !prev.eligible || !current.eligible || stamp<=prev.stamp || stamp-prev.stamp>2500 || minute!==prev.minute+1 || prev.offset!==current.offset)return null;
      // Wall-clock jumps (including DST) cannot create an automatic missed slot.
      const expected=new Date(prev.stamp+60000);
      if(dayKey(expected)!==day || minuteKey(expected)!==time || prev.time===time)return null;
      const slot=slots.find(s=>s.time===time && s.days.includes(now.getDay()) && (!this.lastFired.has(s.id)||this.lastFired.get(s.id)<day));
      if(!slot)return null;
      this.lastFired.set(slot.id,day);
      return slot;
    }
  }

  if(typeof module!=="undefined"&&module.exports){
    module.exports={scheduleStationId,indexStations,validSlot,normalizeSlots,conflict,eligible,ScheduleClock,LIMIT};
    return;
  }
  const clock=new ScheduleClock();
  let slots=normalizeSlots(read(KEY,[]));
  const controls=new WeakMap();
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function button(text,handler,cls="subtle"){const b=el("button",cls,text);b.type="button";b.onclick=handler;return b;}
  function persist(next){
    try{
      // Do not signal success unless the bounded data really was saved.
      localStorage.setItem("radio-online:"+KEY,JSON.stringify(next));slots=next;
      const ids=new Set(slots.map(s=>s.id));for(const id of clock.lastFired.keys())if(!ids.has(id))clock.lastFired.delete(id);
      return true;
    }catch{return false;}
  }
  function describe(player){
    if(!clock.armed)return "Выключено до явного включения на этой странице.";
    if(!eligible(player,document.visibilityState==="visible"))return "Включено · ожидание активного эфира без специальных режимов.";
    return "Включено · переключение только в назначенную минуту.";
  }
  function uuid(){
    if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
    const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const hex=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  }
  function mount(panel,ctx){
    panel.classList.add("radio-schedule");
    const title=el("h2","","Расписание эфира");
    const info=el("p","radio-schedule-note","Задайте переключения по дням недели и местному времени. Расписание работает только на открытой видимой странице во время активного эфира. Не запускает остановленное радио, не догоняет пропущенное время и не прерывает сканирование, путешествие или таймер сна.");
    const status=el("p","radio-schedule-status");
    const arm=button("Включить расписание",()=>{clock.arm(!clock.armed);renderStatus();},"primary");
    const armRow=el("div","radio-schedule-actions");armRow.append(arm,status);
    const form=el("form","radio-schedule-form"),heading=el("h3","","Новая запись");
    const time=el("input"),station=el("select"),dayset=el("fieldset","radio-schedule-days");
    time.type="time";time.required=true;station.required=true;
    dayset.append(el("legend","","Дни недели"));
    const days=[1,2,3,4,5,6,0].map(d=>{
      const label=el("label"),check=el("input");check.type="checkbox";check.value=String(d);label.append(check,document.createTextNode(DAYS[d]));dayset.append(label);return check;
    });
    let editing=null,index=new Map();
    const saveBtn=el("button","primary","Добавить");saveBtn.type="submit";
    const cancel=button("Отмена",()=>reset());cancel.hidden=true;
    const actions=el("div","radio-schedule-actions");actions.append(saveBtn,cancel);
    const message=el("p","radio-schedule-message");message.setAttribute("role","status");
    const label=(txt,field)=>{const l=el("label","radio-schedule-field");l.append(el("span","",txt),field);return l;};
    form.append(heading,label("Время",time),label("Станция",station),dayset,actions,message);
    actions.append(button("Обновить список станций",()=>renderList()));
    const list=el("div","radio-schedule-list");
    panel.replaceChildren(title,info,armRow,form,list);
    function renderStatus(){
      arm.textContent=clock.armed?"Выключить расписание":"Включить расписание";
      arm.setAttribute("aria-pressed",String(clock.armed));status.textContent=describe(ctx.player);
      for(const b of list.querySelectorAll("button[data-tune]"))b.disabled=!!ctx.player.mode||!!ctx.player.sleepEnd;
    }
    function refreshStations(nextIndex=indexStations(ctx.stations())){
      index=nextIndex;
      const keep=station.value||slots.find(s=>s.id===editing)?.station||"";
      station.replaceChildren();
      const empty=el("option","","Выберите станцию");empty.value="";station.append(empty);
      for(const [id,s] of index){const opt=el("option","",String(s.name||"Без названия"));opt.value=id;station.append(opt);}
      if(keep&&!index.has(keep)&&editing){const opt=el("option","","Недоступная станция");opt.value=keep;station.append(opt);}
      station.value=keep; if(station.selectedIndex<0)station.value="";
    }
    function reset(){
      editing=null;heading.textContent="Новая запись";saveBtn.textContent="Добавить";cancel.hidden=true;
      time.value="09:00";for(const d of days)d.checked=Number(d.value)>=1&&Number(d.value)<=5;
      station.value="";message.textContent="";refreshStations();
    }
    function edit(slot){
      editing=slot.id;heading.textContent="Изменить запись";saveBtn.textContent="Сохранить";cancel.hidden=false;
      refreshStations();station.value=slot.station;time.value=slot.time;for(const d of days)d.checked=slot.days.includes(Number(d.value));
      message.textContent="";time.focus();
    }
    function renderList(nextIndex=indexStations(ctx.stations())){
      refreshStations(nextIndex);list.replaceChildren();
      if(!slots.length)list.append(el("p","radio-schedule-note","Расписание пока пустое."));
      for(const slot of [...slots].sort((a,b)=>a.time.localeCompare(b.time))){
        const row=el("article","radio-schedule-row"),detail=el("div","radio-schedule-detail");
        const resolved=index.get(slot.station);
        detail.append(el("strong","radio-schedule-time",slot.time),el("small","",[1,2,3,4,5,6,0].filter(d=>slot.days.includes(d)).map(d=>DAYS[d]).join(" · ")),
          el("p","",resolved?String(resolved.name||"Без названия"):"Станция недоступна в текущем каталоге"));
        const buttons=el("div","radio-schedule-actions");
        if(resolved){
          const tune=button("Включить сейчас",()=>{
            if(ctx.player.mode||ctx.player.sleepEnd)return ctx.notify("Сначала завершите специальный режим или таймер сна.");
            const fresh=indexStations(ctx.stations()).get(slot.station);
            if(fresh)ctx.tune(fresh);else ctx.notify("Станция больше недоступна.");
          });
          tune.dataset.tune="1";buttons.append(tune);
        }
        buttons.append(button("Изменить",()=>edit(slot)),button("Удалить",()=>{
          if(!confirm("Удалить запись расписания?"))return;
          if(!persist(slots.filter(s=>s.id!==slot.id)))return message.textContent="Не удалось сохранить изменения.";
          if(editing===slot.id)reset();renderList();
        }));
        row.append(detail,buttons);list.append(row);
      }
      renderStatus();
    }
    form.onsubmit=e=>{
      e.preventDefault();
      const slot={id:editing||uuid(),station:station.value,time:time.value,days:days.filter(d=>d.checked).map(d=>Number(d.value))};
      if(!validSlot(slot))return message.textContent="Укажите время, станцию и хотя бы один день.";
      if(!editing && slots.length>=LIMIT)return message.textContent="Лимит: 48 записей.";
      if(!indexStations(ctx.stations()).has(slot.station)&&slots.find(s=>s.id===editing)?.station!==slot.station)return message.textContent="Станция больше недоступна.";
      if(conflict(slot,slots))return message.textContent="На это время уже есть запись в один из выбранных дней.";
      const next=editing?slots.map(s=>s.id===editing?slot:s):[...slots,slot];
      if(!persist(normalizeSlots(next)))return message.textContent="Не удалось сохранить расписание.";
      reset();renderList();message.textContent="Запись сохранена.";
    };
    function updatePool(){
      // Do not replace active form controls or a focused row. The next tick
      // after focus leaves will update the list, preserving entered values.
      if(panel.contains(document.activeElement) && document.activeElement!==arm)return;
      const next=indexStations(ctx.stations());
      if(next.size!==index.size || [...next].some(([id,s])=>!index.has(id)||index.get(id).name!==s.name||index.get(id).url_resolved!==s.url_resolved))renderList(next);
    }
    controls.set(panel,{renderStatus,updatePool});
    reset();renderList();
  }
  document.addEventListener("visibilitychange",()=>clock.invalidate());
  window.addEventListener("pagehide",()=>clock.arm(false));
  RadioStudio.register({
    id:"schedule",title:"Расписание",icon:"🕒",mount,
    update(panel){const c=controls.get(panel);c?.renderStatus();c?.updatePool();},
    unmount(panel){panel.classList.remove("radio-schedule");controls.delete(panel);},
    observe(ctx){if(!eligible(ctx.player,document.visibilityState==="visible"))clock.invalidate();},
    tick(ctx){
      const due=clock.tick(new Date(),slots,{visible:document.visibilityState==="visible",player:ctx.player});
      if(!due)return;
      const station=indexStations(ctx.stations()).get(due.station);
      if(!station)return ctx.notify("Расписание: станция недоступна, переключение пропущено.");
      if(scheduleStationId(ctx.player.current)===due.station)return;
      // Check immediately before invoking the existing player action.
      if(eligible(ctx.player,document.visibilityState==="visible")){ctx.tune(station);ctx.notify("Расписание: "+station.name);}
    }
  });
})();
