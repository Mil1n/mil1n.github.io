import { wallTime } from "./units.js";
const MIN = 60000, HOUR = 60 * MIN;
const KEY = "mil1n.convert.studio.clocks.v1";
const CITIES = {
  UTC: ["UTC", "UTC", "UTC"],
  "Europe/Moscow": ["Москва", "Moscow", "Москва"],
  "Europe/London": ["Лондон", "London", "Лондон"],
  "Europe/Kyiv": ["Киев", "Kyiv", "Київ"],
  "Europe/Paris": ["Париж", "Paris", "Париж"],
  "Europe/Berlin": ["Берлин", "Berlin", "Берлін"],
  "Europe/Helsinki": ["Хельсинки", "Helsinki", "Гельсінкі"],
  "Europe/Istanbul": ["Стамбул", "Istanbul", "Стамбул"],
  "America/New_York": ["Нью-Йорк", "New York", "Нью-Йорк"],
  "America/Chicago": ["Чикаго", "Chicago", "Чикаго"],
  "America/Los_Angeles": ["Лос-Анджелес", "Los Angeles", "Лос-Анджелес"],
  "America/Toronto": ["Торонто", "Toronto", "Торонто"],
  "America/Sao_Paulo": ["Сан-Паулу", "São Paulo", "Сан-Паулу"],
  "Asia/Dubai": ["Дубай", "Dubai", "Дубай"],
  "Asia/Almaty": ["Алматы", "Almaty", "Алмати"],
  "Asia/Kolkata": ["Дели", "Delhi", "Делі"],
  "Asia/Kathmandu": ["Катманду", "Kathmandu", "Катманду"],
  "Asia/Tokyo": ["Токио", "Tokyo", "Токіо"],
  "Asia/Shanghai": ["Шанхай", "Shanghai", "Шанхай"],
  "Asia/Singapore": ["Сингапур", "Singapore", "Сінгапур"],
  "Asia/Seoul": ["Сеул", "Seoul", "Сеул"],
  "Australia/Sydney": ["Сидней", "Sydney", "Сідней"],
  "Australia/Lord_Howe": ["Лорд-Хау", "Lord Howe", "Лорд-Хау"],
  "Pacific/Auckland": ["Окленд", "Auckland", "Окленд"],
  "Africa/Johannesburg": ["Йоханнесбург", "Johannesburg", "Йоганнесбург"],
};
const zoneSupported = z => { try { new Intl.DateTimeFormat("en", {timeZone:z}); return typeof z === "string" && z.length > 0; } catch { return false; } };
export function wallCandidates(value, zone) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) || !zoneSupported(zone)) throw new RangeError("invalid");
  const utc = Date.parse(value + "Z");
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0,16) !== value) throw new RangeError("invalid");
  const matches = new Set();
  // Sample both sides of zone transitions, including fractional-hour offsets.
  for (let hours=-48; hours<=48; hours+=6) {
    const probe = utc + hours * HOUR;
    const offset = Date.parse(wallTime(probe,zone)+"Z") - probe;
    const instant = utc - offset;
    if (Number.isFinite(instant) && wallTime(instant,zone) === value) matches.add(instant);
  }
  return [...matches].sort((a,b)=>a-b);
}
export function localWorking(instant, zone) {
  const local = wallTime(instant, zone);
  const weekday = new Date(local.slice(0,10)+"T00:00:00Z").getUTCDay();
  const hour = Number(local.slice(11,13));
  return weekday > 0 && weekday < 6 && hour >= 9 && hour < 18;
}
export function clockOverview(instant,zones) {
  if (!Number.isFinite(instant) || !Array.isArray(zones) || !zones.length || zones.length > 9 || !zones.every(zoneSupported)) throw new RangeError("invalid");
  return Array.from({length:24},(_,i)=>{
    const at = instant + i*HOUR;
    const cells = zones.map(zone=>({zone, wall:wallTime(at,zone), working:localWorking(at,zone)}));
    return {at, cells, common:cells.every(c=>c.working)};
  });
}
export function calendarEvent({start,duration,title,now=Date.now(),uid="meeting-"+Math.random().toString(36).slice(2)+"@mil1n.local"}) {
  if (!Number.isFinite(start) || !Number.isInteger(duration) || duration<5 || duration>480 || !Number.isFinite(now)) throw new RangeError("invalid");
  const stamp = t=>new Date(t).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
  const clean = s=>String(s).replace(/[\x00-\x1f\x7f]/g," ").trim();
  const escape = s=>clean(s).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,");
  const summary=escape(Array.from(clean(title || "")).slice(0,120).join("") || "Meeting");
  const encoder = new TextEncoder();
  const fold = line=>{
    let result="", width=0;
    for(const char of line) {
      const size=encoder.encode(char).length;
      if(width+size>75){result+="\r\n ";width=1;}
      result+=char;width+=size;
    }
    return result;
  };
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//MIL1N//Convert Studio//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT",
    "UID:"+escape(uid).slice(0,120),"DTSTAMP:"+stamp(now),"DTSTART:"+stamp(start),"DTEND:"+stamp(start+duration*MIN),"SUMMARY:"+summary,
    "END:VEVENT","END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
}
const L={
  title:["Мировые часы и встреча","World clock & meeting","Світовий годинник і зустріч"],
  desc:["Сравните местное время и запланируйте встречу. Всё обрабатывается в браузере.","Compare local times and plan a meeting. Everything stays in your browser.","Порівняйте місцевий час і заплануйте зустріч. Усе обробляється в браузері."],
  source:["Исходный город","Source city","Початкове місто"], time:["Местные дата и время","Local date and time","Місцеві дата й час"],
  now:["Сейчас","Now","Зараз"], add:["Добавить город","Add city","Додати місто"], remove:["Убрать","Remove","Вилучити"],
  save:["Сохранить избранные города","Save favorite cities","Зберегти обрані міста"], saved:["Города сохранены на этом устройстве.","Cities saved on this device.","Міста збережено на цьому пристрої."],
  saveFail:["Хранилище недоступно.","Storage unavailable.","Сховище недоступне."],
  invalid:["Проверьте дату и часовой пояс.","Check the date and time zone.","Перевірте дату й часовий пояс."],
  gap:["Такого местного времени нет: перевод часов пропустил этот момент. Выберите другое время.","This local time does not exist: a clock change skipped it. Choose another time.","Такого місцевого часу немає: переведення годинника пропустило цей момент. Оберіть інший час."],
  fold:["Это местное время повторяется при переводе часов. Выберите конкретный момент:","This local time occurs twice during a clock change. Choose the exact instant:","Цей місцевий час повторюється при переведенні годинника. Оберіть точний момент:"],
  choose:["Выберите момент","Choose instant","Оберіть момент"], titleInput:["Название встречи","Meeting title","Назва зустрічі"],
  defaultTitle:["Встреча","Meeting","Зустріч"], duration:["Длительность (мин)","Duration (min)","Тривалість (хв)"],
  export:["Скачать .ics","Download .ics","Завантажити .ics"],
  exportNote:["Файл содержит время в UTC. Приглашения не отправляются.","The file contains UTC times. No invitations are sent.","Файл містить час у UTC. Запрошення не надсилаються."],
  overview:["Следующие 24 часа","Next 24 hours","Наступні 24 години"],
  working:["Зелёный: местный будний день, 09:00–18:00. Общая строка проверяет момент, не всю длительность встречи.","Green: local weekday, 09:00–18:00. Shared rows check the instant, not the entire meeting duration.","Зелений: місцевий будній день, 09:00–18:00. Спільний рядок перевіряє момент, а не всю тривалість зустрічі."],
  common:["Все работают","All working","Усі працюють"], select:["Выбрать это время","Choose this time","Обрати цей час"], date:["Местное время","Local time","Місцевий час"],
  cap:["До восьми городов сравнения.","Up to eight comparison cities.","До восьми міст порівняння."],
  favorites:["Избранные города","Favorite cities","Обрані міста"], restore:["Восстановить избранное","Restore favorites","Відновити обрані"],
  end:["Конец","End","Кінець"], start:["Начало","Start","Початок"],
};
const defaults={source:"Europe/Moscow",targets:["Europe/London","America/New_York","Asia/Tokyo"]};
function stored() {
  try {
    const data=JSON.parse(localStorage.getItem(KEY)||"null");
    if (data && zoneSupported(data.source) && Array.isArray(data.targets)) return {source:data.source,targets:[...new Set(data.targets.filter(zoneSupported))].filter(z=>z!==data.source).slice(0,8)};
  }catch{}
  return null;
}
function make(tag, text, cls) { const el=document.createElement(tag); if (text!==undefined) el.textContent=text; if(cls)el.className=cls; return el; }
export function mountClocks(container,ctx={}) {
  const lang = ["ru","en","uk"].includes(ctx.lang) ? ctx.lang : "ru";
  const idx=["ru","en","uk"].indexOf(lang);
  const t=k=>L[k][idx], city=z=>CITIES[z]?.[idx]||z.replace(/_/g," ");
  const all=[...new Set([...Object.keys(CITIES),...(Intl.supportedValuesOf?.("timeZone")||[])])].filter(zoneSupported);
  let pref=stored()||defaults, source=pref.source, targets=[...pref.targets], chosen=null, currentStart=null;
  const root=make("section",undefined,"studio-clocks");
  const style=make("style",`
    .studio-clocks{color:var(--ink,#181b30);min-width:0;display:grid;gap:14px}
    .studio-clocks h2,.studio-clocks h3,.studio-clocks p{margin:0}
    .studio-clocks .clk-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))}
    .studio-clocks label{display:grid;gap:5px;font-weight:650;min-width:0}
    .studio-clocks input,.studio-clocks select,.studio-clocks button{font:inherit;min-width:0;width:100%;padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:8px;color:inherit;background:var(--field,#f6f7fa)}
    .studio-clocks button{cursor:pointer;background:var(--shade,#e6e5fa)}
    .studio-clocks button:disabled{opacity:.5;cursor:default}
    .studio-clocks .clk-row{display:flex;flex-wrap:wrap;gap:8px}
    .studio-clocks .clk-row>*{flex:1 1 125px;min-width:0}
    .studio-clocks .clk-card{min-width:0;background:var(--paper,#fff);padding:12px;border:1px solid var(--line,#ddd);border-radius:12px;display:grid;gap:8px;overflow-wrap:anywhere}
    .studio-clocks .clk-big{font-size:1.55rem;font-weight:800;font-variant-numeric:tabular-nums}
    .studio-clocks .clk-muted{color:var(--muted,#666);font-size:.87em}
    .studio-clocks .clk-alert{color:var(--warn,#aa5211)}
    .studio-clocks .clk-scroll{overflow:auto;max-width:100%;border:1px solid var(--line,#ddd);border-radius:8px}
    .studio-clocks table{border-collapse:collapse;min-width:100%;font-size:.85em}
    .studio-clocks td,.studio-clocks th{border-bottom:1px solid var(--line,#ddd);padding:6px;white-space:nowrap;text-align:left}
    .studio-clocks .clk-working{color:var(--green,#087d58);font-weight:750;background:color-mix(in srgb,var(--green,#087d58) 10%,transparent)}
    .studio-clocks [hidden]{display:none!important}
  `);
  const heading=make("h2",t("title")), desc=make("p",t("desc"),"clk-muted");
  const sourceSelect=make("select"), addSelect=make("select"), time=make("input");time.type="datetime-local";time.step="60";time.value=wallTime(Date.now(),source);
  function options(select, omit=[]) {
    select.replaceChildren();
    for(const zone of [...new Set([...all,source,...targets])]) {
      if(omit.includes(zone))continue;
      const option=make("option",city(zone)+(city(zone)===zone?"":" · "+zone));option.value=zone;select.append(option);
    }
  }
  options(sourceSelect);sourceSelect.value=source;
  const label=(title,node)=>{const a=make("label",title);a.append(node);return a;};
  const btn=(title,fn)=>{const b=make("button",title);b.type="button";b.onclick=fn;return b;};
  const controls=make("div",undefined,"clk-grid"), nowButton=btn(t("now"),()=>{time.value=wallTime(Date.now(),source);chosen=null;render();});
  controls.append(label(t("source"),sourceSelect),label(t("time"),time),nowButton);
  const status=make("p",undefined,"clk-alert");status.setAttribute("role","status");
  const choice=make("select"), choiceLabel=label(t("fold"),choice);choiceLabel.hidden=true;
  const cards=make("div",undefined,"clk-grid");
  const row=make("div",undefined,"clk-row"), addButton=btn(t("add"),()=>{if(targets.length<8&&addSelect.value&&!targets.includes(addSelect.value)&&addSelect.value!==source)targets.push(addSelect.value);render();});
  row.append(label(t("add"),addSelect),addButton);
  const saveStatus=make("p",undefined,"clk-muted");saveStatus.setAttribute("role","status");
  const favorites=make("div",undefined,"clk-row");
  const restore=btn(t("restore"),()=>{const saved=stored();if(!saved)return;source=saved.source;targets=saved.targets;sourceSelect.value=source;chosen=null;render();});
  favorites.append(btn(t("save"),()=>{try{localStorage.setItem(KEY,JSON.stringify({source,targets}));saveStatus.textContent=t("saved");restore.disabled=false;}catch{saveStatus.textContent=t("saveFail");}}),restore);restore.disabled=!stored();
  const title=make("input"), duration=make("input");title.type="text";title.maxLength=120;title.value=t("defaultTitle");duration.type="number";duration.min="5";duration.max="480";duration.step="1";duration.value="30";
  const exportButton=btn(t("export"),()=>{
    if(currentStart===null||!duration.checkValidity())return;
    const mins=Number(duration.value);
    if(!Number.isInteger(mins)||mins<5||mins>480)return;
    const blob=new Blob([calendarEvent({start:currentStart,duration:mins,title:title.value})],{type:"text/calendar;charset=utf-8"});
    const url=URL.createObjectURL(blob), a=make("a");a.href=url;a.download="mil1n-meeting.ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const calendar=make("div",undefined,"clk-grid");calendar.append(label(t("titleInput"),title),label(t("duration"),duration),exportButton);
  const overview=make("div",undefined,"clk-scroll");overview.tabIndex=0;overview.setAttribute("aria-label",t("overview"));
  root.append(style,heading,desc,controls,status,choiceLabel,cards,row,make("p",t("cap"),"clk-muted"),favorites,saveStatus,calendar,make("p",t("exportNote"),"clk-muted"),make("h3",t("overview")),make("p",t("working"),"clk-muted"),overview);
  function render() {
    status.textContent="";
    options(addSelect,[source,...targets]);addButton.disabled=targets.length>=8||!addSelect.options.length;
    choiceLabel.hidden=true;currentStart=null;cards.replaceChildren();overview.replaceChildren();exportButton.disabled=true;
    const zones=[source,...targets];
    let candidates=[];
    try{candidates=wallCandidates(time.value,source);}catch{status.textContent=t("invalid");}
    if(!candidates.length&&!status.textContent)status.textContent=t("gap");
    if(candidates.length>1){
      choiceLabel.hidden=false;choice.replaceChildren();
      const empty=make("option",t("choose"));empty.value="";choice.append(empty);
      for(const at of candidates){const item=make("option",new Date(at).toISOString().slice(0,16).replace("T"," ")+" UTC");item.value=String(at);choice.append(item);}
      choice.value=candidates.includes(chosen)?String(chosen):"";
    }
    currentStart=candidates.length===1?candidates[0]:candidates.includes(chosen)?chosen:null;
    const mins=Number(duration.value);
    exportButton.disabled=currentStart===null||!Number.isInteger(mins)||mins<5||mins>480;
    for(const zone of zones){
      const card=make("div",undefined,"clk-card");
      card.append(make("strong",city(zone)));
      if(currentStart!==null){
        const date=wallTime(currentStart,zone);
        card.append(make("span",date.slice(11),"clk-big"),make("span",date.slice(0,10)+" · "+zone,"clk-muted"));
        if(!exportButton.disabled)card.append(make("span",t("end")+": "+wallTime(currentStart+mins*MIN,zone).replace("T"," "),"clk-muted"));
      }else card.append(make("span","—","clk-big"));
      if(zone!==source)card.append(btn(t("remove"),()=>{targets=targets.filter(z=>z!==zone);render();}));
      cards.append(card);
    }
    if(currentStart===null)return;
    const table=make("table"),thead=make("thead"),tr=make("tr");tr.append(make("th",t("select")));
    for(const zone of zones)tr.append(make("th",city(zone)));
    thead.append(tr);table.append(thead);const body=make("tbody");
    for(const r of clockOverview(currentStart,zones)){
      const line=make("tr"),action=make("td"), jump=btn(r.common?"✓ "+t("common"):"→",()=>{
        time.value=wallTime(r.at,source);chosen=r.at;render();
      });jump.setAttribute("aria-label",t("select")+" "+wallTime(r.at,source));action.append(jump);line.append(action);
      for(const cell of r.cells)line.append(make("td",cell.wall.replace("T"," "),cell.working?"clk-working":undefined));
      body.append(line);
    }
    table.append(body);overview.append(table);
  }
  sourceSelect.onchange=()=>{source=sourceSelect.value;targets=targets.filter(z=>z!==source);chosen=null;render();};
  time.onchange=()=>{chosen=null;render();};choice.onchange=()=>{chosen=choice.value?Number(choice.value):null;render();};
  duration.oninput=render;container.replaceChildren(root);render();
  return ()=>root.remove();
}
