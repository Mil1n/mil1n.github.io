// Stable, intentionally narrow catalog. These IDs map to known shell entries,
// never user-controlled URLs, code, selectors, storage keys or network actions.
export const CHANNEL = "mil1n.native.v1";
export const MAX_APPS = 5;
export const SENDER_APPS = Object.freeze({"MIL1N-Flow":"flow","MIL1N-Command-Center":"command-center"});
const app = (id,slug,ru,en,aliases=[])=>Object.freeze({id,slug,ru,en,aliases:Object.freeze(aliases)});
export const APP_TARGETS=Object.freeze([
 app("Calculator","calculator","Калькулятор","Calculator",["счеты","math studio"]),
 app("Global-Converter","converter","Конвертер","Converter",["global converter","convert studio","конвертация"]),
 app("Password-Generator","password","MilinPass","MilinPass",["пароли","генератор паролей","password generator"]),
 app("Ultimate-Timer","timer","Таймер","Timer",["ultimate timer","таймер"]),
 app("Weather-Pulse","weather","Погода","Weather",["weatherpulse","weather pulse","прогноз погоды"]),
 app("To-Do","todo","Задачи","To-Do",["список задач","todo","to do","tasks"]),
 app("Habit-Tracker","habits","Привычки","Habits",["habit tracker","better","better."]),
 app("Chat-Bot","milo","Мило","Milo",["милo","чат-бот","чат бот","chat bot","assistant"]),
 app("my-project","project-board","Dev Center","Dev Center",["проектная доска","проекты","dev-center","mil1n dev center","project board"]),
 app("MIL1N-Dev-Toolbox","dev-toolbox","Dev Toolbox","Dev Toolbox",["инструменты разработчика","mil1n dev toolbox","dev-toolbox","toolbox"]),
 app("MIL1N-Finance","finance","Финансы","Finance",["бюджет","mil1n finance","budget"]),
 app("MIL1N-PDF-Studio","pdf-studio","PDF Studio","PDF Studio",["pdf","pdf редактор","pdf studio","mil1n pdf studio"]),
 app("MIL1N-Image-Studio","image-studio","Image Studio","Image Studio",["графика","изображения","mil1n image studio"]),
 app("MIL1N-Browser","browser","Браузер","Browser",["mil1n browser","навигатор"]),
 app("MIL1N-Server-Monitor","server-monitor","Монитор сервера","Server Monitor",["mil1n server monitor","server monitor","сервер"]),
 app("MIL1N-Sync","sync","Синхронизация","Sync",["mil1n sync"]),
 app("MIL1N-Vault","vault","Хранилище","Vault",["mil1n vault","сейф","защищенное хранилище","encrypted vault"]),
 app("MIL1N-Media-Center","media-center","Медиацентр","Media Center",["mil1n media center","media-center","медиа центр","медиа"]),
 app("MIL1N-Sheets","sheets","Таблицы","Sheets",["mil1n sheets","excel","таблицы","spreadsheets"]),
 app("MIL1N-Health-Center","health-center","Диагностика ОС","Health Center",["mil1n health center","диагностика","health","проверка приложений"]),
 app("MIL1N-Planner","planner","Planner","Planner",["mil1n planner","планировщик","календарь","calendar","agenda"]),
 app("MIL1N-Documents","documents","Документы","Documents",["mil1n documents","текстовый редактор","документы","word"]),
 app("MIL1N-Slides","slides","Презентации","Slides",["mil1n slides","слайды","презентация","powerpoint"]),
 app("MIL1N-Photo-Studio","photo-studio","Фото-студия","Photo Studio",["mil1n photo studio","фото","фоторедактор","photo editor"]),
 app("MIL1N-App-Builder","app-builder","Конструктор приложений","App Builder",["mil1n app builder","конструктор приложений","app-builder","no code"]),
 app("MIL1N-Lab","lab","Лаборатория","Lab",["mil1n lab","лаборатория","песочница","developer lab"]),
 app("MIL1N-Device-Hub","connect","Устройства","Device Hub",["mil1n device hub","device-hub","центр устройств","connect"]),
 app("Radio-Online","radio","Радио","Radio",["radio online","radio studio"]),
 app("@projects",null,"Project Manager","Project Manager",["project manager","atlas projects","проекты atlas"]),
 app("@workspace-studio",null,"Workspace Studio","Workspace Studio",["workspace studio","раскладки окон","layouts"]),
 app("@drive",null,"MIL1N Drive","MIL1N Drive",["файлы","drive","локальные файлы"]),
 app("@studio",null,"MIL1N Studio","MIL1N Studio",["редактор","studio","редактор кода"]),
 app("@widgets",null,"Виджеты","Widgets",["widgets","календарь"]),
 app("@workflow",null,"Сценарии ОС","OS Workflows",["сценарии","workflows"])
]);
const catalog=new Map(APP_TARGETS.map(a=>[a.id,a]));
export function targetApp(id){return typeof id==="string"?catalog.get(id):undefined;}
const plain=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
function exactKeys(obj,keys){
 return plain(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
}
export function validRequestId(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{16,80}$/.test(value);}
export function validApps(value){
 return Array.isArray(value)&&value.length>=1&&value.length<=MAX_APPS&&new Set(value).size===value.length&&value.every(id=>Boolean(targetApp(id)));
}
export function requestFor(apps,id){
 if(!validApps(apps)||!validRequestId(id))throw new Error("invalid-plan");
 return {channel:CHANNEL,type:"open-apps",version:1,requestId:id,apps:[...apps]};
}
export function validateRequest(value){
 return exactKeys(value,["channel","type","version","requestId","apps"])&&value.channel===CHANNEL&&value.type==="open-apps"&&value.version===1&&validRequestId(value.requestId)&&validApps(value.apps);
}
const codes=new Set(["ok","partial","unavailable","rate-limit","replay","error"]);
export function replyFor(id,code,opened=[]){
 if(!validRequestId(id)||!codes.has(code)||!Array.isArray(opened)||opened.length>MAX_APPS||new Set(opened).size!==opened.length||opened.some(x=>!targetApp(x)))throw new Error("invalid-reply");
 return {channel:CHANNEL,type:"result",version:1,requestId:id,code,opened:[...opened]};
}
export function validateReply(value,request){
 return validateRequest(request)&&exactKeys(value,["channel","type","version","requestId","code","opened"])&&value.channel===CHANNEL&&value.type==="result"&&value.version===1&&value.requestId===request.requestId&&codes.has(value.code)&&Array.isArray(value.opened)&&value.opened.length<=request.apps.length&&new Set(value.opened).size===value.opened.length&&value.opened.every(id=>request.apps.includes(id))&&(value.code!=="ok"||value.opened.length===request.apps.length);
}
export function validSender(value){
 if(!value||typeof value!=="object"||typeof value.id!=="string"||!Object.hasOwn(SENDER_APPS,value.id))return false;
 const prefix="/apps/"+SENDER_APPS[value.id]+"/";
 return value.path===prefix||value.path===prefix+"index.html";
}
export function validTarget(value,id){
 const expected=targetApp(id);
 if(!expected||!value||value.repo!==id)return false;
 return expected.slug?value.slug===expected.slug&&!value.system:
   !value.slug&&value.system===id.slice(1);
}
