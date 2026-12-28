import {endpointURL,tokenValid,parseSnapshot,percentage,demoSnapshot,bytesLabel} from "./model.mjs";
const $=id=>document.getElementById(id);
const dic={
 ru:{title:"Мониторинг сервера",summaryEyebrow:"ПАНЕЛЬ РЕСУРСОВ",summaryTitle:"Состояние системы",refresh:"Обновить",demo:"Демо",disconnect:"Отключиться",connectionTitle:"Подключение",connectionHint:"Адрес HTTPS-прокси и выданный владельцем токен. Никаких запросов без подключения.",readOnly:"ТОЛЬКО ЧТЕНИЕ",endpoint:"Адрес HTTPS",token:"Токен доступа",connect:"Подключить",privacy:"Токен только в памяти этой страницы. После отключения или перезагрузки он удаляется.",poll:"Автообновление 15 сек.",metrics:"Ресурсы",metricsHint:"Текущий снимок · история только в этой вкладке.",cpu:"Процессор",memory:"ОЗУ",disk:"Диск /",temperature:"Температура",uptime:"Время работы",history:"История ресурсов",historyHint:"Последние 30 снимков; только текущий сеанс.",optional:"ОПЦИОНАЛЬНО",running:"Запущено",healthy:"Healthy",unhealthy:"Unhealthy",footer:"Метрики агрегированы. Управление сервером и команды отсутствуют.",demoStatus:"DEMO",demoMessage:"Демонстрационные синтетические данные. Сервер не подключён.",liveStatus:"ПОДКЛЮЧЕНО",liveMessage:"Данные получены с указанного сервера. Только чтение.",connectingStatus:"ПОДКЛЮЧЕНИЕ",connectingMessage:"Проверка выбранного адреса…",offlineStatus:"ОФЛАЙН",offlineMessage:"Сервер не подключён. Для примера выбери «Демо».",errorStatus:"СБОЙ ОБНОВЛЕНИЯ",staleMessage:"Обновить не удалось. Показан последний успешный снимок; автообновление остановлено.",endpointError:"Введите корректный адрес сервера без логина, пароля, параметров или фрагмента.",httpsError:"Допустим HTTPS. HTTP разрешён только при локальном тесте на loopback.",tokenError:"Нужен случайный URL-безопасный токен 32–128 символов.",authError:"Сервер отклонил токен или запрос CORS. Проверь токен и разрешённый origin.",networkError:"Не удалось получить данные. Проверь HTTPS, адрес, доступность и разрешённый origin.",metricError:"Сервер вернул непроверяемый формат метрик.",success:"Подключение проверено.",disconnected:"Отключено; токен и история очищены.",noData:"Недоступно",demoSample:"Синтетический снимок",liveSample:"Снимок",samples:"снимков",cores:"ядер (лог.)",waiting:"Ожидает второй снимок CPU",used:"исп.",total:"всего",available:"доступно",swapOff:"Swap не настроен",estimated:"доступно (оценка)",sensor:"Датчик CPU/SoC",boot:"С момента запуска",days:"д",hours:"ч",minutes:"мин",seconds:"с",dockerDisabled:"Сбор Docker выключен на сервере.",dockerUnavailable:"Docker недоступен. Команды и права не изменяются.",dockerAvailable:"Количество запущенных контейнеров; health-проверки необязательны.",chartEmpty:"Нет истории",chartOne:"Для графика нужно два снимка",chartLabel:"График загрузки процессора и памяти"},
 en:{title:"Server Monitor",summaryEyebrow:"RESOURCE DASHBOARD",summaryTitle:"System overview",refresh:"Refresh",demo:"Demo",disconnect:"Disconnect",connectionTitle:"Connection",connectionHint:"Owner-configured HTTPS proxy and access token. No requests until you connect.",readOnly:"READ ONLY",endpoint:"HTTPS endpoint",token:"Access token",connect:"Connect",privacy:"Token lives only in this page's memory. Disconnect or reload clears it.",poll:"Auto-refresh 15 sec.",metrics:"Resources",metricsHint:"Current snapshot · history stays in this tab.",cpu:"Processor",memory:"Memory",disk:"Disk /",temperature:"Temperature",uptime:"Uptime",history:"Resource history",historyHint:"Latest 30 snapshots; current session only.",optional:"OPTIONAL",running:"Running",healthy:"Healthy",unhealthy:"Unhealthy",footer:"Aggregate metrics only. No server controls or commands.",demoStatus:"DEMO",demoMessage:"Synthetic demonstration data. No server is connected.",liveStatus:"CONNECTED",liveMessage:"Data received from your chosen server. Read only.",connectingStatus:"CONNECTING",connectingMessage:"Checking the chosen endpoint…",offlineStatus:"OFFLINE",offlineMessage:"Not connected. Choose Demo to see an example.",errorStatus:"REFRESH FAILED",staleMessage:"Refresh failed. Showing the last successful snapshot; auto-refresh stopped.",endpointError:"Enter a valid server address without credentials, query or fragment.",httpsError:"HTTPS is required. HTTP is for loopback development only.",tokenError:"A random URL-safe token of 32–128 characters is required.",authError:"Server rejected authorization or CORS. Check token and allowed origin.",networkError:"Could not receive data. Check HTTPS, endpoint, availability and allowed origin.",metricError:"The server returned an invalid metrics format.",success:"Connection verified.",disconnected:"Disconnected; token and history cleared.",noData:"Unavailable",demoSample:"Synthetic snapshot",liveSample:"Snapshot",samples:"snapshots",cores:"logical cores",waiting:"Waiting for a second CPU sample",used:"used",total:"total",available:"available",swapOff:"Swap not configured",estimated:"available (estimated)",sensor:"CPU/SoC sensor",boot:"Since boot",days:"d",hours:"h",minutes:"m",seconds:"s",dockerDisabled:"Docker collection is disabled on server.",dockerUnavailable:"Docker unavailable. No commands or permissions are changed.",dockerAvailable:"Running containers only; health checks are optional.",chartEmpty:"No history",chartOne:"Two snapshots are needed for a chart",chartLabel:"History of processor and memory utilization"}
};
let lang="ru";
try{if(localStorage.getItem("mil1n-os:language")==="en")lang="en"}catch{}
const t=k=>dic[lang][k]??k;
const locale=()=>lang==="ru"?"ru-RU":"en-US";
const fmt=(v,d=1)=>typeof v==="number"?new Intl.NumberFormat(locale(),{maximumFractionDigits:d}).format(v):"—";
let mode="demo", sample=null, history=[], demoIndex=0, session=null, controller=null, pollTimer=null, busy=false, noticeKey="", noticeOK=false;

function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll("[data-i18n]").forEach(node=>{node.textContent=t(node.dataset.i18n)});
 $("language").textContent=lang==="ru"?"EN":"RU";$("language").setAttribute("aria-label",lang==="ru"?"English":"Русский");
 $("chart").setAttribute("aria-label",t("chartLabel"));
 render();
}
function text(id,value){$(id).textContent=value}
function setMeter(id,value){$(id).style.width=(typeof value==="number"?Math.max(0,Math.min(100,value)):0)+"%"}
function setNotice(key,ok=false){noticeKey=key;noticeOK=ok;renderNotice()}
function renderNotice(){
 text("notice",noticeKey?t(noticeKey):"");$("notice").dataset.ok=String(noticeOK);
}
function formatUptime(seconds){
 if(seconds===null||seconds===undefined)return "—";
 const d=Math.floor(seconds/86400),h=Math.floor(seconds%86400/3600),m=Math.floor(seconds%3600/60);
 return [d?d+t("days"):"",h?h+t("hours"):"",m?m+t("minutes"):"",!d&&!h&&!m?(seconds%60)+t("seconds"):""].filter(Boolean).join(" ");
}
function metricBytes(key,value){
 let pct=percentage(value);text(key+"Value",value===null||value===undefined?"—":value.totalBytes===0?"0%":fmt(pct,1)+"%");
 if(!value)text(key+"Detail",t("noData"));
 else if(key==="swap"&&value.totalBytes===0)text(key+"Detail",t("swapOff"));
 else if(key==="memory")text(key+"Detail",bytesLabel(value.availableBytes,locale())+" "+t(value.availableEstimated?"estimated":"available")+" / "+bytesLabel(value.totalBytes,locale()));
 else text(key+"Detail",bytesLabel(value.usedBytes,locale())+" / "+bytesLabel(value.totalBytes,locale())+" "+t("used"));
 setMeter(key+"Meter",pct);
}
const svgNS="http://www.w3.org/2000/svg";
function element(name,attributes={}){
 const x=document.createElementNS(svgNS,name);
 for(const [key,value] of Object.entries(attributes))x.setAttribute(key,String(value));
 return x;
}
function plot(){
 const svg=$("chart");svg.replaceChildren();
 for(const y of [2,80,158])svg.append(element("line",{x1:0,y1:y,x2:640,y2:y,stroke:"#354a60","stroke-width":1,"stroke-dasharray":"6 6","vector-effect":"non-scaling-stroke"}));
 const values=(fn,color)=>{
  let points=[];
  history.forEach((v,i)=>{
   let value=fn(v);
   if(value===null||value===undefined){if(points.length>1)svg.append(element("polyline",{points:points.join(" "),stroke:color,fill:"none","stroke-width":2.4,"vector-effect":"non-scaling-stroke","stroke-linejoin":"round","stroke-linecap":"round"}));points=[];return}
   const x=history.length===1?10:4+i/(history.length-1)*632;
   const y=158-value*1.56;
   points.push(x.toFixed(2)+","+y.toFixed(2));
   svg.append(element("circle",{cx:x,cy:y,r:3,fill:color}));
  });
  if(points.length>1)svg.append(element("polyline",{points:points.join(" "),stroke:color,fill:"none","stroke-width":2.4,"vector-effect":"non-scaling-stroke","stroke-linejoin":"round","stroke-linecap":"round"}));
 };
 values(v=>v.cpu.percent,"#70e1bd");values(v=>percentage(v.memory),"#8eaefb");
 text("chartNote",history.length===0?t("chartEmpty"):history.length===1?t("chartOne"):"");
}
function render(){
 $("status").dataset.mode=mode;text("statusText",t(mode+"Status"));
 text("sourceMessage",t({demo:"demoMessage",live:"liveMessage",connecting:"connectingMessage",offline:"offlineMessage",error:"staleMessage"}[mode]));
 text("sampleTime",sample?t(mode==="demo"?"demoSample":"liveSample")+": "+new Date(sample.sampledAt).toLocaleString(locale(),{dateStyle:"short",timeStyle:"medium"}):"—");
 text("endpointLabel",session&&mode!=="demo"?new URL(session.url).origin:"");
 text("historyCount",history.length+" / 30 "+t("samples"));
 const connected=!!session&&(mode==="live"||mode==="error");
 $("refresh").disabled=busy||!(mode==="demo"||connected);
 $("demo").disabled=busy;
 $("disconnect").hidden=!session&&mode!=="connecting";
 $("poll").disabled=busy||mode!=="live"||!session;
 if(mode!=="live")$("poll").checked=false;
 $("connect").disabled=busy;$("endpoint").disabled=busy;$("token").disabled=busy;
 text("cpuValue",sample?.cpu.percent!=null?fmt(sample.cpu.percent)+"%":"—");
 text("cpuDetail",sample?.cpu.percent==null?(sample?.cpu.cores!=null?t("waiting"):t("noData")):sample.cpu.cores!=null?fmt(sample.cpu.cores,0)+" "+t("cores"):"—");
 setMeter("cpuMeter",sample?.cpu.percent);
 for(const k of ["memory","swap","disk"])metricBytes(k,sample?.[k]);
 text("tempValue",sample?.temperatureC!=null?fmt(sample.temperatureC)+" °C":"—");
 text("tempDetail",sample?.temperatureC!=null?t("sensor"):t("noData"));
 setMeter("tempMeter",sample?.temperatureC!=null?sample.temperatureC:null);
 text("uptimeValue",formatUptime(sample?.uptimeSeconds));
 text("uptimeDetail",sample?.uptimeSeconds!=null?t("boot"):t("noData"));
 const d=sample?.docker;
 text("dockerStatus",d?t({disabled:"dockerDisabled",unavailable:"dockerUnavailable",available:"dockerAvailable"}[d.status]):t("noData"));
 for(const k of ["running","healthy","unhealthy"])text(k,d?.[k]!=null?fmt(d[k],0):"—");
 plot();renderNotice();
}
function update(value){
 sample=value;if(history.at(-1)?.sampledAt!==value.sampledAt)history=[...history,value].slice(-30);
 render();
}
function stopPolling(){
 clearInterval(pollTimer);pollTimer=null;$("poll").checked=false;
}
function clearConnection(){
 stopPolling();if(controller)controller.abort();controller=null;
 // Nothing sensitive or live is persisted. Erase token and results.
 if(session)session.token="";session=null;busy=false;sample=null;history=[];
 $("token").value="";
}
function demo(){
 clearConnection();mode="demo";demoIndex=7;setNotice("");
 const base=Date.now();
 history=Array.from({length:8},(_,i)=>demoSnapshot(i,new Date(base-(7-i)*15000)));
 sample=history.at(-1);render();
}
function disconnect(){
 clearConnection();mode="offline";setNotice("disconnected",true);render();
}
async function boundedJSON(response){
 if(!response.headers.get("content-type")?.includes("application/json")||!response.body)throw Error("metric");
 const declared=Number(response.headers.get("content-length"));
 if(declared>65536){await response.body.cancel();throw Error("metric")}
 const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,raw="";
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("metric")}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();return JSON.parse(raw)}
 catch{throw Error("metric")}finally{reader.releaseLock()}
}
async function requestSample(initial=false){
 if(!session||busy)return;
 const owner=session;controller=new AbortController();const ownController=controller;
 busy=true;if(initial){mode="connecting";setNotice("")}render();
 const timeout=setTimeout(()=>ownController.abort(),10000);
 try{
  const response=await fetch(owner.url,{method:"GET",mode:"cors",cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
    headers:{Authorization:"Bearer "+owner.token,Accept:"application/json"},signal:ownController.signal});
  if(response.status===401||response.status===403)throw Error("auth");
  if(!response.ok||response.redirected)throw Error("network");
  let next;
  try{next=parseSnapshot(await boundedJSON(response))}catch{throw Error("metric")}
  if(session!==owner)return;
  if(ownController.signal.aborted)throw Error("network");
  mode="live";setNotice(initial?"success":"",true);update(next);
 }catch(error){
  if(session!==owner)return;
  stopPolling();
  const key=error?.message==="auth"?"authError":error?.message==="metric"?"metricError":"networkError";
  if(initial||error?.message==="auth"){
   clearConnection();mode="offline";
  }else mode="error";
  setNotice(key);render();
 }finally{
  clearTimeout(timeout);
  if(session===owner){busy=false;controller=null;render()}
 }
}
$("connectForm").addEventListener("submit",event=>{
 event.preventDefault();if(busy)return;
 let url;const token=$("token").value.trim();
 try{url=endpointURL($("endpoint").value,location.hostname)}catch(error){setNotice(error.message==="https"?"httpsError":"endpointError");return}
 if(!tokenValid(token)){setNotice("tokenError");return}
 clearConnection();session={url,token};mode="connecting";requestSample(true);
});
$("disconnect").addEventListener("click",disconnect);
$("demo").addEventListener("click",demo);
$("refresh").addEventListener("click",()=>{
 if(mode==="demo"){demoIndex++;update(demoSnapshot(demoIndex))}
 else requestSample(false);
});
$("poll").addEventListener("change",()=>{
 clearInterval(pollTimer);pollTimer=null;
 if($("poll").checked&&mode==="live"&&session)pollTimer=setInterval(()=>{if(!document.hidden&&mode==="live"&&session&&!busy)requestSample(false)},15000);
});
$("language").addEventListener("click",()=>{lang=lang==="ru"?"en":"ru";translate()});
window.addEventListener("pagehide",()=>{
 clearConnection();mode="offline";
});
window.addEventListener("pageshow",event=>{if(event.persisted){mode="offline";render()}});
translate();demo();
