import {generateScene,endpointUrl,validBearer,AI_SIZES,AI_QUALITIES,collectImage} from "./core.mjs";
const $=id=>document.getElementById(id);
const strings={
 ru:{tagline:"Лаборатория изображений",headline:"От идеи к изображению.",subtitle:"Создавай уникальные векторные иллюстрации и обои, подбирай цвета и экспортируй в PNG или SVG.",localBadge:"● ЛОКАЛЬНО",compose:"Композиция",engine:"ПРОЦЕДУРНО",localNote:"Локальный редактор понимает ключевые слова и рисует процедурную графику. Это не нейросеть; фотореализм и точное изображение сложных сцен недоступны.",prompt:"Описание",mountain:"Горы",space:"Космос",ocean:"Океан",abstract:"Абстракция",style:"Стиль",auto:"Авто",landscape:"Пейзаж",waves:"Волны",geometric:"Геометрия",poster:"Постер",avatar:"Аватар",palette:"Палитра",aurora:"Сияние",sunset:"Закат",forest:"Лес",candy:"Пастель",mono:"Монохром",midnight:"Полночь",desert:"Пустыня",ratio:"Размер",seed:"Seed (0–4294967295)",caption:"Надпись / инициалы (необязательно)",generate:"✦ Создать локально",variant:"↻ Вариант",preview:"Предпросмотр",png:"↓ Скачать PNG",svg:"↓ Скачать SVG",backLocal:"Вернуть локальное",privacyNote:"Описание, seed и изображения не сохраняются в браузере автоматически. Локальное создание и экспорт не обращаются к интернету.",aiTitle:"Настоящий ИИ через свой сервер",optional:"ОПЦИЯ · ПЛАТНО",aiNote:"Не подключён по умолчанию. Нужен ваш приватный шлюз MIL1N Image и настроенный владельцем OpenAI API. Только запрос и выбранные параметры ИИ отправляются на указанный вами сервер. Каждый запуск требует подтверждения возможной оплаты; никаких автоматических попыток и повторов.",enable:"Включить внешнее создание изображений на эту сессию",endpoint:"Адрес своего приватного шлюза (HTTPS или loopback HTTP)",token:"Токен доступа шлюза (НЕ OpenAI API key)",aiSize:"Размер ИИ",quality:"Качество ИИ",low:"Низкое",medium:"Среднее",high:"Высокое",generateAI:"✦ Запросить ИИ (возможна плата)",cancelAI:"Отменить ожидание",aiLimits:"Сеть/ключи/модель должны быть настроены владельцем. Цена зависит от модели и качества; студия не оценивает стоимость. Отмена ожидания не отменяет расходы на уже отправленный запрос. ИИ получает только описание, размер и качество; seed, палитра и надпись относятся к локальному редактору. ИИ выдаёт PNG; процедурный SVG остаётся отдельным.",footer:"MIL1N Image Studio · локальная графика + необязательный приватный сервер",promptPlaceholder:"Например: горный лес под северным сиянием",captionPlaceholder:"Например: MIL1N",localReady:"Локальная композиция готова.",invalidSeed:"Введите целое число от 0 до 4294967295.",randomSeed:"Новый случайный seed",exportWait:"Готовлю PNG…",exportDone:"Изображение готово к скачиванию.",exportError:"Не удалось экспортировать изображение.",invalidEndpoint:"Укажите HTTPS-адрес приватного шлюза с путём /v1/generate (HTTP только на loopback). Без параметров и логина в адресе.",invalidBearer:"Введите токен шлюза 32–128 допустимых символов, не API-ключ OpenAI.",needPrompt:"Введите описание до 500 символов.",aiDisabled:"Внешний режим выключен.",aiCancel:"Запрос не отправлен.",aiWaiting:"Запрос отправлен; ожидаю изображение от шлюза…",aiDone:"Изображение ИИ получено.",aiStopped:"Ожидание остановлено. Уже отправленный запрос мог быть обработан и оплачен.",aiAuth:"Шлюз не разрешил доступ. Проверьте токен и Origin.",aiLimit:"Шлюз достиг лимита запросов. Повторов нет.",aiUnavailable:"Шлюз или модель недоступны. Локальный режим работает.",aiError:"Не удалось получить подтверждённое PNG-изображение. Проверьте адрес, CORS и сервер; автоматических повторов нет.",aiMode:"● ИИ / СЕРВЕР",aiResult:"ИИ · внешний шлюз",confirm:"Отправить описание на {host} через ваш приватный шлюз в OpenAI API? Размер: {size}, качество: {quality}. Это может привести к списанию средств. Отправить один запрос?",alt:"Предпросмотр изображения"},
 en:{tagline:"Image laboratory",headline:"From idea to image.",subtitle:"Create original vector illustrations and wallpapers, choose colors, and export PNG or SVG.",localBadge:"● LOCAL",compose:"Composition",engine:"PROCEDURAL",localNote:"The local editor recognizes keywords and draws procedural graphics. It is not a neural model and cannot create photorealistic or exact complex scenes.",prompt:"Description",mountain:"Mountains",space:"Space",ocean:"Ocean",abstract:"Abstract",style:"Style",auto:"Auto",landscape:"Landscape",waves:"Waves",geometric:"Geometry",poster:"Poster",avatar:"Avatar",palette:"Palette",aurora:"Aurora",sunset:"Sunset",forest:"Forest",candy:"Pastel",mono:"Monochrome",midnight:"Midnight",desert:"Desert",ratio:"Size",seed:"Seed (0–4294967295)",caption:"Caption / initials (optional)",generate:"✦ Create locally",variant:"↻ Variation",preview:"Preview",png:"↓ Download PNG",svg:"↓ Download SVG",backLocal:"Restore local",privacyNote:"Description, seed and images are not saved automatically. Local creation and export make no internet requests.",aiTitle:"Real AI through your own server",optional:"OPTION · PAID",aiNote:"Disabled by default. Requires your private MIL1N Image gateway and owner-configured OpenAI API. Only the prompt and AI parameters go to the server you enter. Each call requires separate confirmation of potential charges; no automatic attempts or retries.",enable:"Enable external image generation for this session",endpoint:"Your private gateway URL (HTTPS or loopback HTTP)",token:"Gateway access token (NOT an OpenAI API key)",aiSize:"AI image size",quality:"AI quality",low:"Low",medium:"Medium",high:"High",generateAI:"✦ Request AI (charges may apply)",cancelAI:"Cancel waiting",aiLimits:"The owner must configure networking, credentials and model. Price depends on model and quality; the studio does not estimate costs. Canceling the wait cannot undo charges for a submitted request. AI gets only the prompt, size and quality; seed, palette and caption belong to the local editor. AI returns PNG; procedural SVG stays separate.",footer:"MIL1N Image Studio · local graphics + optional private gateway",promptPlaceholder:"For example: mountains and a forest under the aurora",captionPlaceholder:"For example: MIL1N",localReady:"Local composition ready.",invalidSeed:"Enter an integer from 0 to 4294967295.",randomSeed:"New random seed",exportWait:"Preparing PNG…",exportDone:"Image ready for download.",exportError:"Could not export image.",invalidEndpoint:"Enter your private HTTPS gateway with path /v1/generate (HTTP only on loopback). No login or query in the URL.",invalidBearer:"Enter a 32–128 character gateway token, not an OpenAI API key.",needPrompt:"Enter a description up to 500 characters.",aiDisabled:"External mode is disabled.",aiCancel:"Request was not sent.",aiWaiting:"Request submitted; waiting for the gateway image…",aiDone:"AI image received.",aiStopped:"Waiting stopped. The submitted request may already have run and incurred charges.",aiAuth:"Gateway denied access. Check the token and Origin.",aiLimit:"Gateway request limit reached. No retries.",aiUnavailable:"Gateway or model unavailable. Local mode still works.",aiError:"Could not obtain a verified PNG image. Check the URL, CORS and gateway; no automatic retries.",aiMode:"● AI / SERVER",aiResult:"AI · external gateway",confirm:"Send the description to {host} via your private gateway to the OpenAI API? Size: {size}, quality: {quality}. This may incur charges. Send one request?",alt:"Generated preview"}
};
let lang="ru";
try{lang=(localStorage.getItem("mil1n-image-studio:language")??localStorage.getItem("mil1n-os:language"))==="en"?"en":"ru";}catch{}
const t=k=>strings[lang][k]??k;
const presets={
 mountain:{ru:"Горный лес, северное сияние над вершинами",en:"Mountain forest beneath the northern lights",style:"landscape",palette:"aurora"},
 space:{ru:"Планета с кольцами, звёзды и космос",en:"A ringed planet, stars and deep space",style:"space",palette:"midnight"},
 ocean:{ru:"Океан, волны, тёплый закат",en:"Ocean waves at a warm sunset",style:"waves",palette:"ocean"},
 abstract:{ru:"Геометрические линии, пастельные цвета",en:"Geometric lines in pastel colors",style:"geometric",palette:"candy"}
};
let local=null,current=null,previewUrl="",controller=null,status={key:"",error:false},aiStatus={key:"",error:false};
function announce(id,key,error=false){if(id==="status")status={key,error};else aiStatus={key,error};$(id).textContent=t(key);$(id).dataset.error=String(error);}
function renderStrings(){
 document.documentElement.lang=lang;
 document.querySelectorAll("[data-t]").forEach(el=>{el.textContent=t(el.dataset.t);});
 $("lang").textContent=lang==="ru"?"EN":"RU";$("prompt").placeholder=t("promptPlaceholder");$("caption").placeholder=t("captionPlaceholder");
 $("randomize").title=t("randomSeed");$("randomize").setAttribute("aria-label",t("randomSeed"));$("image").alt=t("alt");
 $("status").textContent=status.key?t(status.key):"";$("aiStatus").textContent=aiStatus.key?t(aiStatus.key):"";
 renderMeta();
}
function renderMeta(){
 if(!current)return;
 $("modeBadge").textContent=t(current.mode==="ai"?"aiMode":"localBadge");
 $("imageSize").textContent=current.width+" × "+current.height;
 $("resultInfo").textContent=current.mode==="ai"?t("aiResult"):`${t(current.style)} · ${t(current.palette)} · Seed ${current.seed}`;
 $("swatches").replaceChildren();
 for(const color of current.colors??[]){
   const canvas=document.createElement("canvas");canvas.width=24;canvas.height=24;canvas.className="swatch";canvas.title=color;canvas.setAttribute("aria-label",color);canvas.getContext("2d").fillStyle=color;canvas.getContext("2d").fillRect(0,0,24,24);$("swatches").append(canvas);
 }
 $("downloadSvg").disabled=current.mode!=="local";$("backLocal").hidden=current.mode==="local"||!local;
}
function display(item){
 if(previewUrl)URL.revokeObjectURL(previewUrl);
 previewUrl=URL.createObjectURL(item.blob);current=item;$("image").src=previewUrl;renderMeta();
}
function generate(){
 const seed=Number($("seed").value);
 if($("seed").value.trim()===""||!Number.isInteger(seed)||seed<0||seed>0xffffffff){announce("status","invalidSeed",true);return;}
 const scene=generateScene({prompt:$("prompt").value,style:$("style").value,palette:$("palette").value,ratio:$("ratio").value,caption:$("caption").value,seed});
 local={...scene,mode:"local",blob:new Blob([scene.svg],{type:"image/svg+xml;charset=utf-8"})};
 display(local);announce("status","localReady");
}
function randomSeed(){const n=crypto.getRandomValues(new Uint32Array(1))[0];$("seed").value=String(n);}
function download(blob,name){
 const link=document.createElement("a"),url=URL.createObjectURL(blob);link.href=url;link.download=name;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
async function localPng(item){
 const image=new Image(),url=URL.createObjectURL(item.blob);
 try{
  image.src=url;await image.decode();
  const canvas=document.createElement("canvas");canvas.width=item.width;canvas.height=item.height;
  canvas.getContext("2d").drawImage(image,0,0,item.width,item.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("png")),"image/png"));
 }finally{URL.revokeObjectURL(url);}
}
$("lang").onclick=()=>{lang=lang==="ru"?"en":"ru";try{localStorage.setItem("mil1n-image-studio:language",lang);}catch{}renderStrings();};
document.querySelectorAll("[data-preset]").forEach(button=>button.onclick=()=>{const p=presets[button.dataset.preset];$("prompt").value=p[lang];$("style").value=p.style;$("palette").value=p.palette;generate();});
$("generate").onclick=generate;$("randomize").onclick=()=>randomSeed();$("variant").onclick=()=>{randomSeed();generate();};
$("backLocal").onclick=()=>{if(local)display(local);};
$("downloadSvg").onclick=()=>{if(current?.mode==="local"){download(current.blob,`mil1n-${current.seed}.svg`);announce("status","exportDone");}};
$("downloadPng").onclick=async()=>{
 if(!current)return;const item=current;$("downloadPng").disabled=true;
 try{announce("status","exportWait");const blob=item.mode==="ai"?item.blob:await localPng(item);download(blob,item.mode==="ai"?"mil1n-ai.png":`mil1n-${item.seed}.png`);announce("status","exportDone");}
 catch{announce("status","exportError",true);}finally{$("downloadPng").disabled=false;}
};
$("aiEnabled").onchange=()=>{
 const enabled=$("aiEnabled").checked;$("aiFields").hidden=!enabled;
 if(!enabled){if(controller)controller.abort();$("bearer").value="";$("endpoint").value="";announce("aiStatus","aiDisabled");}
};
$("cancelAI").onclick=()=>{controller?.abort();};
$("generateAI").onclick=async()=>{
 if(!$("aiEnabled").checked||controller)return;
 let url;try{url=endpointUrl($("endpoint").value);}catch{announce("aiStatus","invalidEndpoint",true);return;}
 const bearer=$("bearer").value;
 if(!validBearer(bearer)){announce("aiStatus","invalidBearer",true);return;}
 const prompt=$("prompt").value.trim(),size=$("aiSize").value,quality=$("quality").value;
 if(!prompt||prompt.length>500||!AI_SIZES.includes(size)||!AI_QUALITIES.includes(quality)){announce("aiStatus","needPrompt",true);return;}
 const confirmation=t("confirm").replace("{host}",new URL(url).origin).replace("{size}",size).replace("{quality}",t(quality));
 if(!window.confirm(confirmation)){announce("aiStatus","aiCancel");return;}
 const abort=new AbortController();controller=abort;const timer=setTimeout(()=>abort.abort(),125000);
 $("generateAI").disabled=true;$("cancelAI").disabled=false;announce("aiStatus","aiWaiting");
 try{
  const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+bearer},body:JSON.stringify({prompt,size,quality,confirmPaid:true}),credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:abort.signal});
  if(!res.ok){const key=[401,403].includes(res.status)?"aiAuth":res.status===429?"aiLimit":[502,503,504].includes(res.status)?"aiUnavailable":"aiError";announce("aiStatus",key,true);return;}
  const result=await collectImage(res,size);if(abort.signal.aborted)return;
  // Decode before presenting; dimensions must match the validated header.
  const test=new Image(),object=URL.createObjectURL(result.blob);
  try{test.src=object;await test.decode();if(test.naturalWidth!==result.width||test.naturalHeight!==result.height)throw new Error("image");}finally{URL.revokeObjectURL(object);}
  if(abort.signal.aborted)return;display({...result,mode:"ai"});announce("aiStatus","aiDone");
 }catch{announce("aiStatus",abort.signal.aborted?"aiStopped":"aiError",true);}
 finally{clearTimeout(timer);controller=null;$("generateAI").disabled=false;$("cancelAI").disabled=true;}
};
window.addEventListener("pagehide",(event)=>{$("bearer").value="";$("endpoint").value="";$("aiEnabled").checked=false;$("aiFields").hidden=true;controller?.abort();if(!event.persisted&&previewUrl)URL.revokeObjectURL(previewUrl);});
$("prompt").value=presets.mountain[lang];$("style").value="auto";$("palette").value="auto";
renderStrings();generate();
