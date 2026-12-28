import {APP_TARGETS,MAX_APPS,targetApp} from "./protocol.mjs";
import {insideShell,openApps} from "./client.mjs";
import {PRESETS,parseCommand,plan,validMinutes,normalizeSaved} from "./workflow.mjs";
const $=id=>document.getElementById(id);
const app=document.body.dataset.app,flow=app==="flow";
const strings={
 ru:{tagline:flow?"Конструктор сценариев":"Локальный разбор команд",headline:flow?"Собери ритм работы.":"Команда → понятный план.",subtitle:flow?"Подготовь последовательность приложений, проверь план и открой всё одним подтверждённым запуском.":"Напиши обычную команду и проверь конкретные действия перед запуском. Без удалённой модели и скрытых операций.",local:"● ЛОКАЛЬНО",build:"Конструктор маршрута",presetsNote:"Выбери шаблон или добавь приложения вручную. Порядок открытий можно изменить.",addApp:"Добавить приложение",add:"＋ Добавить",noActions:"План пока пуст.",minutes:"Таймер (мин.)",timerNote:"0 — без таймера. Счётчик работает в этой вкладке.",prepare:"→ Подготовить план",clear:"Очистить",planTitle:"План действий",draft:"ЧЕРНОВИК",stagePlan:"План",stageConfirm:"Подтвердить",stageRun:"Запустить",planNote:"Открываются только указанные известные приложения. Ничего не выполняется внутри них автоматически.",planEmpty:"Подготовь план слева. Затем проверь шаги и подтверди запуск.",confirm:"Я проверил все шаги и разрешаю открыть только эти приложения и запустить указанный локальный таймер.",run:"▶ Запустить подтверждённый план",reset:"Сбросить",timerTitle:"Локальный таймер фокуса",stopTimer:"Стоп",savedTitle:"Мои сценарии",savedLocal:"ЛОКАЛЬНО",saveName:"Название текущего черновика",save:"Сохранить",saveNote:"Сохраняются только название, список известных приложений и длительность таймера. Загрузка сценария не запускает его.",commandTitle:"Команда своими словами",rules:"ПРАВИЛА",commandNote:"Понимает только известные RU/EN-команды открытия приложений и названия сценариев. Это детерминированный разбор текста, не удалённый ИИ.",commandLabel:"Что открыть?",grammar:"Формат: «открой приложение, приложение» или «open app and app». Допустимы только точные имена из каталога. Неизвестная часть отменяет весь план.",catalogTitle:"Поддерживаемые цели",known:"ИЗВЕСТНЫЕ",catalogNote:"Нажми приложение, чтобы подставить безопасный пример команды. Ничего не открывается до подтверждения.",footer:"Локальное планирование · только открытие приложений и таймер, без скриптов, сети и скрытых действий.",choose:"Выбери приложение",moveUp:"Переместить выше",moveDown:"Переместить ниже",remove:"Убрать",openApp:"Открыть",systemOnly:"Только внутри ОС",focusTime:"Запустить локальный таймер на {n} мин.",prepareDone:"План готов. Проверь каждый шаг.",invalid:"Нужен список из 1–5 разных приложений и целое число минут от 0 до 180.",max:"Можно выбрать до пяти приложений.",duplicate:"Это приложение уже в сценарии.",noSaved:"Сохранённых сценариев пока нет.",saved:"Сценарий сохранён в этом браузере.",saveInvalid:"Укажи название до 48 символов и корректные действия.",saveLimit:"Можно хранить до 20 сценариев.",saveFailed:"Браузер не разрешил сохранение. Черновик остался на месте.",removeSaved:"Удалить выбранный сохранённый сценарий?",deleted:"Сценарий удалён.",loaded:"Черновик загружен. Сначала подготовь план.",ready:"ПЛАН",confirmed:"ПОДТВЕРЖДЁН",running:"ЗАПУСК",finished:"ЗАВЕРШЁН",preparedMessage:"Проверь последовательность и подтверди.",confirmedMessage:"Разрешён только этот план. Нажми «Запустить».",runWait:"Отправляю один запрос операционной системе…",ok:"Открыто приложений: {n} из {total}.",partial:"Открыто {n} из {total}. Остальное не запущено: возможно, достигнут лимит окон.",unavailable:"ОС не смогла открыть приложения. Автоповтора нет.",timeout:"ОС не подтвердила запуск; часть окон могла открыться. Проверь их перед повтором.",rateLimit:"Слишком частый запуск. Подготовь новый план, если нужно.",standalone:"Самостоятельный режим. Ни одно окно не открыто автоматически. Открой нужные ссылки вручную.",fallbackLabel:"Ручное открытие ↗",timerRunning:"Сначала останови прежний таймер, если нужен новый.",timerDone:"Фокус завершён",timerStopped:"Таймер остановлен.",unknown:"Неизвестное имя приложения. Ничего не запущено; выбери точное имя из каталога.",unsupported:"Команда не поддерживается. Используй «открой …» или известный сценарий.",tooMany:"В одном плане допускается до пяти приложений.",tooLong:"Команда длиннее 240 символов.",empty:"Введи команду.",commandPlaceholder:"Например: открой задачи и калькулятор",savePlaceholder:"Например: Утро разработчика",newDraft:"Черновик изменён; требуется подтверждение нового плана."},
 en:{tagline:flow?"Workflow builder":"Local command parser",headline:flow?"Build your work rhythm.":"Command → clear plan.",subtitle:flow?"Prepare an app sequence, review the plan, and open everything with one confirmed run.":"Write an ordinary command and review the exact actions before launch. No remote model or hidden operations.",local:"● LOCAL",build:"Route builder",presetsNote:"Choose a template or add apps manually. You can reorder the launches.",addApp:"Add an app",add:"＋ Add",noActions:"The plan is empty.",minutes:"Timer (min.)",timerNote:"0 — no timer. Countdown runs in this tab.",prepare:"→ Prepare plan",clear:"Clear",planTitle:"Action plan",draft:"DRAFT",stagePlan:"Plan",stageConfirm:"Confirm",stageRun:"Run",planNote:"Only the listed known apps will open. Nothing is executed inside them automatically.",planEmpty:"Prepare a plan on the left. Then review each step and confirm the run.",confirm:"I reviewed the steps and authorize opening only these apps and starting the specified local timer.",run:"▶ Run confirmed plan",reset:"Reset",timerTitle:"Local focus timer",stopTimer:"Stop",savedTitle:"My workflows",savedLocal:"LOCAL",saveName:"Name of the current draft",save:"Save",saveNote:"Only the name, known app list and timer duration are stored. Loading a workflow does not launch it.",commandTitle:"Command in your own words",rules:"RULES",commandNote:"Understands only known RU/EN open-app commands and workflow names. Deterministic parsing, not a remote AI.",commandLabel:"What to open?",grammar:"Format: “open app, app” or “open app and app”. Only exact catalog names are allowed. An unknown part cancels the entire plan.",catalogTitle:"Supported targets",known:"KNOWN",catalogNote:"Click an app to insert a safe example. Nothing opens until you confirm.",footer:"Local planning · only opens apps and a timer, with no scripts, network or hidden operations.",choose:"Choose an app",moveUp:"Move up",moveDown:"Move down",remove:"Remove",openApp:"Open",systemOnly:"Only inside OS",focusTime:"Start a local {n}-minute timer.",prepareDone:"Plan ready. Review every step.",invalid:"Choose 1–5 different apps and an integer timer from 0 to 180 minutes.",max:"Choose up to five apps.",duplicate:"This app is already in the workflow.",noSaved:"No saved workflows yet.",saved:"Workflow saved in this browser.",saveInvalid:"Enter a name up to 48 characters and valid actions.",saveLimit:"Store up to 20 workflows.",saveFailed:"Browser did not allow storage. Your draft is still here.",removeSaved:"Delete this saved workflow?",deleted:"Workflow deleted.",loaded:"Draft loaded. Prepare a plan first.",ready:"PLANNED",confirmed:"CONFIRMED",running:"RUNNING",finished:"FINISHED",preparedMessage:"Review the sequence and confirm.",confirmedMessage:"Only this plan is authorized. Press Run.",runWait:"Sending one request to the operating system…",ok:"Opened {n} of {total} apps.",partial:"Opened {n} of {total}. The remainder did not launch, possibly due to window limits.",unavailable:"The shell could not open the apps. No automatic retry.",timeout:"The shell did not confirm the launch; some windows may have opened. Check before trying again.",rateLimit:"Too many launches. Prepare a new plan if needed.",standalone:"Standalone mode. No windows opened automatically. Open individual links manually.",fallbackLabel:"Open manually ↗",timerRunning:"Stop the earlier timer before starting a new one.",timerDone:"Focus completed",timerStopped:"Timer stopped.",unknown:"Unknown app name. Nothing launched; choose an exact name from the catalog.",unsupported:"Unsupported command. Use “open …” or a known workflow.",tooMany:"A plan can contain up to five apps.",tooLong:"Command exceeds 240 characters.",empty:"Enter a command.",commandPlaceholder:"For example: open tasks and calculator",savePlaceholder:"For example: Developer morning",newDraft:"Draft changed; confirm a new plan."}
};
let lang="ru";
try{lang=(localStorage.getItem("mil1n-"+app+":language")??localStorage.getItem("mil1n-os:language"))==="en"?"en":"ru";}catch{}
const t=(key,args={})=>Object.entries(args).reduce((s,[k,v])=>s.replace("{"+k+"}",String(v)),strings[lang][key]??key);
const label=id=>targetApp(id)?.[lang]??id;
const statusBag=new Map();
function status(id,key,error=false,args={}){
 statusBag.set(id,{key,error,args});$(id).textContent=t(key,args);$(id).dataset.error=String(error);
}
function clearStatus(id){statusBag.delete(id);$(id).textContent="";$(id).dataset.error="false";}
function el(tag,cls="",text=""){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function btn(text,fn,aria){const b=el("button","",text);b.type="button";b.onclick=fn;if(aria){b.setAttribute("aria-label",aria);b.title=aria;}return b;}
let draft=flow?[...PRESETS[0].apps]:[],prepared=null,confirmed=false,busy=false,executed=false,lastResult=null,deadline=0,timerId=null,timerMsg="";
let saved=[];
if(flow)try{saved=normalizeSaved(JSON.parse(localStorage.getItem("mil1n-flow:saved-v1")??"[]"));}catch{}
function renderLanguage(){
 document.documentElement.lang=lang;
 document.querySelectorAll("[data-t]").forEach(n=>n.textContent=t(n.dataset.t));
 $("lang").textContent=lang==="ru"?"EN":"RU";
 for(const [id,s] of statusBag)$(id).textContent=t(s.key,s.args);
 if(flow){
  $("workflowName").placeholder=t("savePlaceholder");renderPresets();renderDraft();renderSaved();
 }else{$("command").placeholder=t("commandPlaceholder");renderExamples();renderCatalog();}
 renderPlan();renderTimer();
}
function invalidate(show=false){
 if(busy)return;
 const had=!!prepared;
 prepared=null;confirmed=false;executed=false;lastResult=null;
 $("confirmPlan").checked=false;
 clearStatus("runStatus");
 if(show&&had)status("draftStatus","newDraft");
 renderPlan();
}
function renderPresets(){
 const root=$("presets");root.replaceChildren();
 for(const p of PRESETS)root.append(btn(p[lang],()=>{
  if(busy)return;draft=[...p.apps];$("minutes").value=String(p.minutes);invalidate();clearStatus("draftStatus");renderDraft();
 }));
}
function renderDraft(){
 if(!flow)return;
 $("stepCount").textContent=draft.length+" / "+MAX_APPS;
 const picker=$("appPicker"),selected=picker.value;
 picker.replaceChildren();
 const empty=el("option","",t("choose"));empty.value="";picker.append(empty);
 for(const a of APP_TARGETS){if(draft.includes(a.id))continue;const option=el("option","",a[lang]+(a.slug?"":" · "+t("systemOnly")));option.value=a.id;picker.append(option);}
 if([...picker.options].some(o=>o.value===selected))picker.value=selected;
 picker.disabled=busy||draft.length>=MAX_APPS;$("addApp").disabled=busy||draft.length>=MAX_APPS;
 $("minutes").disabled=busy;$("preparePlan").disabled=busy;$("clearDraft").disabled=busy;
 $("presets").querySelectorAll("button").forEach(b=>b.disabled=busy);
 const root=$("actionList");root.replaceChildren();
 draft.forEach((id,index)=>{
  const li=el("li","action"),ordinal=el("span","ordinal",String(index+1)),name=el("div","name",label(id));
  name.append(el("small","kind",targetApp(id).slug?t("openApp"):t("systemOnly")));
  const controls=el("div","row-actions");
  const up=btn("↑",()=>move(index,-1),t("moveUp")),down=btn("↓",()=>move(index,1),t("moveDown")),remove=btn("×",()=>{if(busy)return;draft.splice(index,1);invalidate(true);renderDraft()},t("remove"));
  up.disabled=busy||index===0;down.disabled=busy||index===draft.length-1;remove.disabled=busy;
  controls.append(up,down,remove);li.append(ordinal,name,controls);root.append(li);
 });
 $("noActions").hidden=draft.length>0;
}
function move(index,delta){if(busy)return;const next=index+delta;if(next<0||next>=draft.length)return;[draft[index],draft[next]]=[draft[next],draft[index]];invalidate(true);renderDraft();}
function addApp(){
 if(busy)return;
 const id=$("appPicker").value;
 if(!targetApp(id))return;
 if(draft.includes(id)){status("draftStatus","duplicate",true);return;}
 if(draft.length===MAX_APPS){status("draftStatus","max",true);return;}
 draft.push(id);invalidate(true);renderDraft();
}
function readDraft(){
 const raw=$("minutes").value;
 if(raw.trim()===""||!validMinutes(Number(raw)))throw Error("invalid");
 return plan(draft,Number(raw));
}
function prepare(next){
 if(busy)return;
 prepared=plan(next.apps,next.minutes);confirmed=false;executed=false;lastResult=null;
 $("confirmPlan").checked=false;clearStatus("runStatus");status("draftStatus","prepareDone");renderPlan();
}
function renderExamples(){
 const examples=lang==="ru"?["открой задачи и калькулятор","сценарий разработка","открой pdf studio, мИло","режим фокус"]:["open To-Do and Calculator","workflow development","open PDF Studio, Milo","workflow focus"];
 $("examples").replaceChildren(...examples.map(example=>{const b=btn(example,()=>{if(busy)return;$("command").value=example;invalidate(true)});b.disabled=busy;return b;}));
}
function renderCatalog(){
 $("catalogGrid").replaceChildren(...APP_TARGETS.map(a=>{const b=btn(a[lang],()=>{if(busy)return;$("command").value=(lang==="ru"?"открой ":"open ")+a[lang];invalidate(true);$("command").focus();});b.className="catalog-chip";b.append(el("small","",a.slug?a.id:t("systemOnly")));b.disabled=busy;return b;}));
}
function renderSaved(){
 const root=$("savedList");root.replaceChildren();
 if(!saved.length)root.append(el("p","muted",t("noSaved")));
 for(const item of saved){
  const row=el("div","saved-row"),load=btn(item.name+" · "+item.apps.length,()=>{if(busy)return;draft=[...item.apps];$("minutes").value=String(item.minutes);$("workflowName").value=item.name;invalidate();renderDraft();status("saveStatus","loaded");});
  const remove=btn("×",()=>{if(busy||!confirm(t("removeSaved")))return;if(writeSaved(saved.filter(x=>x.id!==item.id)))status("saveStatus","deleted");},t("remove"));load.className="load";remove.className="remove";load.disabled=busy;remove.disabled=busy;row.append(load,remove);root.append(row);
 }
 $("saveFlow").disabled=busy;$("workflowName").disabled=busy;
}
function writeSaved(next){try{localStorage.setItem("mil1n-flow:saved-v1",JSON.stringify(next));saved=next;renderSaved();return true;}catch{status("saveStatus","saveFailed",true);return false;}}
function saveFlow(){
 if(busy)return;
 let next;try{next=readDraft();}catch{status("saveStatus","saveInvalid",true);return;}
 const name=$("workflowName").value.trim();
 if(!name||name.length>48){status("saveStatus","saveInvalid",true);return;}
 if(saved.length>=20){status("saveStatus","saveLimit",true);return;}
 const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,"0")).join("");
 if(writeSaved([...saved,{id,name,...next}]))status("saveStatus","saved");
}
function renderPlan(){
 const has=!!prepared;
 $("runBadge").textContent=t(busy?"running":executed?"finished":confirmed?"confirmed":has?"ready":"draft");
 $("stagePlan").dataset.active=String(has);
 $("stageConfirm").dataset.active=String(confirmed||executed);
 $("stageRun").dataset.active=String(busy||executed);
 $("planEmpty").hidden=has;$("planSteps").hidden=!has;$("planSteps").replaceChildren();
 if(has){for(const id of prepared.apps)$("planSteps").append(el("li","",t("openApp")+": "+label(id)+(targetApp(id).slug?"":" · "+t("systemOnly"))));if(prepared.minutes)$("planSteps").append(el("li","",t("focusTime",{n:prepared.minutes})));}
 $("confirmPlan").disabled=!has||busy||executed;$("confirmPlan").checked=confirmed;
 $("runPlan").disabled=!has||!confirmed||busy||executed;$("resetPlan").disabled=!has||busy;
 renderFallback();
}
function renderFallback(){
 const root=$("fallback");root.replaceChildren();root.hidden=true;
 if(!lastResult||lastResult.code==="ok")return;
 // Never guess that an unconfirmed timeout means no windows opened. Offer
 // individual, explicit links only; user checks and chooses what to open.
 const remaining=lastResult.plan.apps.filter(id=>!lastResult.opened.includes(id));
 if(!remaining.length)return;
 root.hidden=false;
 for(const id of remaining){
  const a=targetApp(id);if(a.slug){const link=el("a","",label(id)+" · "+t("fallbackLabel"));link.href="/apps/"+a.slug+"/";link.target="_blank";link.rel="noopener noreferrer";root.append(link);}
  else root.append(el("span","",label(id)+" · "+t("systemOnly")));
 }
}
function setBusy(value){
 busy=value;
 if(flow){renderDraft();renderSaved();}else{$("command").disabled=busy;$("prepareCommand").disabled=busy;renderExamples();renderCatalog();}
 renderPlan();
}
function runStatus(result,total){
 const args={n:result.opened.length,total};
 const keys={ok:"ok",partial:"partial",unavailable:"unavailable",error:"unavailable",timeout:"timeout",standalone:"standalone","rate-limit":"rateLimit",replay:"rateLimit"};
 status("runStatus",keys[result.code]??"unavailable",!["ok","standalone"].includes(result.code),args);
}
function renderTimer(){
 const active=deadline>Date.now();
 $("localTimer").hidden=!active&&!timerMsg;
 $("stopTimer").disabled=!active;
 if(active){
  const secs=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  $("timerDisplay").textContent=String(Math.floor(secs/60)).padStart(2,"0")+":"+String(secs%60).padStart(2,"0");
 }else if(timerMsg)$("timerDisplay").textContent=t(timerMsg);
}
function tick(){if(deadline&&deadline<=Date.now()){deadline=0;timerMsg="timerDone";clearInterval(timerId);timerId=null;}renderTimer();}
function startTimer(minutes){deadline=Date.now()+minutes*60000;timerMsg="";clearInterval(timerId);timerId=setInterval(tick,250);tick();}
async function run(){
 if(!prepared||!confirmed||busy||executed)return;
 const snapshot=plan(prepared.apps,prepared.minutes);
 if(snapshot.minutes&&deadline>Date.now()){status("runStatus","timerRunning",true);return;}
 setBusy(true);status("runStatus","runWait");
 let result;
 try{result=await openApps(snapshot.apps);}catch{result={code:"unavailable",opened:[]};}
 executed=true;confirmed=false;lastResult={...result,plan:snapshot};
 if(snapshot.minutes&&["ok","standalone"].includes(result.code))startTimer(snapshot.minutes);
 setBusy(false);runStatus(result,snapshot.apps.length);
}
$("lang").onclick=()=>{lang=lang==="ru"?"en":"ru";try{localStorage.setItem("mil1n-"+app+":language",lang);}catch{}renderLanguage();};
$("confirmPlan").onchange=()=>{if(!prepared||busy||executed)return;confirmed=$("confirmPlan").checked;renderPlan();status("runStatus",confirmed?"confirmedMessage":"preparedMessage");};
$("resetPlan").onclick=()=>invalidate();$("runPlan").onclick=run;
$("stopTimer").onclick=()=>{if(deadline){deadline=0;clearInterval(timerId);timerId=null;timerMsg="timerStopped";renderTimer();}};
if(flow){
 $("minutes").value=String(PRESETS[0].minutes);
 $("addApp").onclick=addApp;$("clearDraft").onclick=()=>{if(busy)return;draft=[];$("minutes").value="0";invalidate();clearStatus("draftStatus");renderDraft()};
 $("minutes").oninput=()=>invalidate(true);
 $("preparePlan").onclick=()=>{try{prepare(readDraft());}catch{status("draftStatus","invalid",true);}};
 $("saveFlow").onclick=saveFlow;
}else{
 $("command").oninput=()=>invalidate(true);
 $("prepareCommand").onclick=()=>{
  const parsed=parseCommand($("command").value);
  if(parsed.error){invalidate();const keys={"too-long":"tooLong","too-many":"tooMany",unknown:"unknown",duplicate:"duplicate",empty:"empty",unsupported:"unsupported"};status("draftStatus",keys[parsed.error]??"unsupported",true);return;}
  prepare(parsed.plan);
 };
 $("command").addEventListener("keydown",event=>{if((event.ctrlKey||event.metaKey)&&event.key==="Enter"&&!busy){event.preventDefault();$("prepareCommand").click();}});
}
renderLanguage();
