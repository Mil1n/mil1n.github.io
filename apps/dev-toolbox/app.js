import {jsonTool,textDiff,diffText,base64Encode,base64Decode,urlEncode,urlDecode,uuid,sha256,MAX_INPUT} from './core.mjs';
const $=id=>document.getElementById(id);
const copy={
ru:{tagline:'Локальная лаборатория разработчика',local:'● ЛОКАЛЬНО',headline:'Данные под контролем.',subheadline:'Проверяй, сравнивай и преобразуй текст прямо в браузере. Без отправки данных и сохранения истории.',diff:'± Сравнение',codec:'↔ Кодеки / хеш',jsonTitle:'Форматирование JSON',example:'Пример',source:'Исходные данные',result:'Результат',format:'Форматировать',validate:'Проверить',sort:'Сортировать ключи',compact:'Сжать',copy:'Копировать',download:'Скачать',clear:'Очистить',diffTitle:'Сравнение строк',diffLimit:'До 300 строк и 100 000 символов на поле. Сравнение построчное.',before:'До',after:'После',compare:'Сравнить',regexTitle:'Тестер регулярных выражений',regexLimit:'До 512 символов шаблона, 20 000 символов текста, 200 совпадений; прерывание через 700 мс.',pattern:'Шаблон',flags:'Флаги',test:'Найти совпадения',stop:'Остановить',codecTitle:'Кодирование и хеширование',codecNote:'Base64 и URL — кодирование, не шифрование. SHA-256 — необратимый хеш, UUID — случайный идентификатор.',b64e:'Base64 →',b64d:'← Base64',urle:'URL →',urld:'← URL',reuse:'Результат → ввод',privacy:'Данные живут только в открытой вкладке. Не вставляй реальные секреты, ключи или пароли.',ok:'Готово',valid:'JSON корректен.',invalid:'Ошибка',size:'Слишком большой ввод.',lines:'Не более 300 строк на поле.',depth:'Слишком глубокая вложенность для сортировки.',precision:'Числа за пределами безопасного диапазона. Форматирование отменено, чтобы избежать потери данных.',base64:'Некорректный Base64.',flags:'Недопустимые или повторяющиеся флаги (gimsuy).',matches:'Совпадений',capped:'Достигнут лимит',timeout:'Поиск прерван: превышено время.',stopped:'Поиск остановлен.',working:'Вычисление…',copied:'Скопировано.',manual:'Автокопирование недоступно. Выдели результат и скопируй вручную.',nothing:'Нет результата.',downloaded:'Файл подготовлен.',added:'добавлено',removed:'удалено',unchanged:'без изменений',clearDone:'Поля очищены.',noCrypto:'Для SHA-256 и UUID нужен безопасный контекст (HTTPS/localhost).'},
en:{tagline:'Local developer lab',local:'● LOCAL ONLY',headline:'Your data, in your control.',subheadline:'Validate, compare and transform text directly in your browser. No uploads and no saved history.',diff:'± Diff',codec:'↔ Encode / hash',jsonTitle:'JSON formatter',example:'Example',source:'Input',result:'Output',format:'Format',validate:'Validate',sort:'Sort keys',compact:'Minify',copy:'Copy',download:'Download',clear:'Clear',diffTitle:'Line comparison',diffLimit:'Up to 300 lines and 100,000 characters per input. Line-by-line comparison.',before:'Before',after:'After',compare:'Compare',regexTitle:'Regular expression tester',regexLimit:'Up to 512 pattern characters, 20,000 text characters, 200 matches; timeout after 700 ms.',pattern:'Pattern',flags:'Flags',test:'Find matches',stop:'Stop',codecTitle:'Encoding and hashing',codecNote:'Base64 and URL are encoding, not encryption. SHA-256 is a one-way hash; UUID is a random identifier.',b64e:'Base64 →',b64d:'← Base64',urle:'URL →',urld:'← URL',reuse:'Output → input',privacy:'Data lives only in this open tab. Do not paste real secrets, keys or passwords.',ok:'Done',valid:'Valid JSON.',invalid:'Error',size:'Input exceeds the size limit.',lines:'No more than 300 lines per input.',depth:'JSON nesting too deep for sorting.',precision:'Number outside the safe range. Formatting canceled to avoid data loss.',base64:'Invalid Base64.',flags:'Unsupported or repeated flags (gimsuy).',matches:'Matches',capped:'Limit reached',timeout:'Search stopped: time limit exceeded.',stopped:'Search stopped.',working:'Working…',copied:'Copied.',manual:'Automatic copy unavailable. Select the output and copy manually.',nothing:'No result.',downloaded:'File prepared.',added:'added',removed:'removed',unchanged:'unchanged',clearDone:'Fields cleared.',noCrypto:'SHA-256 and UUID require a secure context (HTTPS/localhost).'}
};
let language='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')language='en'}catch{}
let messages=new Map();
let worker=null,timer=null,codecSequence=0;
const t=id=>copy[language][id]??id;
function status(view,key,extra='',bad=false){
 messages.set(view,{key,extra,bad});
 const node=$(view+'-status');node.textContent=t(key)+(extra?' · '+extra:'');node.dataset.error=String(bad);
}
function report(view,error){
 const detail=error?.message||String(error);
 if(Object.hasOwn(copy[language],detail))status(view,detail,'',true);
 else status(view,'invalid',detail.slice(0,200),true);
}
function renderLanguage(){
 document.documentElement.lang=language;$('lang').textContent=language==='ru'?'EN':'RU';
 for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);
 for(const [view,data] of messages)status(view,data.key,data.extra,data.bad);
}
$('lang').onclick=()=>{language=language==='ru'?'en':'ru';renderLanguage()};
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>{
 for(const tab of document.querySelectorAll('[data-view]'))tab.setAttribute('aria-pressed',String(tab===button));
 for(const section of document.querySelectorAll('.view'))section.hidden=section.id!==button.dataset.view;
};
function clear(view){
 if(view==='regex')stopWorker();
 if(view==='codec')codecSequence++;
 for(const node of $(view).querySelectorAll('textarea,input'))node.value=node.id==='flags'?'g':'';
 if(view==='diff')$('diff-preview').replaceChildren();
 status(view,'clearDone');
}
for(const button of document.querySelectorAll('[data-clear]'))button.onclick=()=>clear(button.dataset.clear);
$('json-example').onclick=()=>{$('json-input').value='{"project":"MIL1N","ready":true,"features":["JSON","Diff","Regex"],"version":1}';$('json-output').value=''};
$('diff-example').onclick=()=>{$('diff-before').value='MIL1N OS\nStatus: development\nApps: browser';$('diff-after').value='MIL1N OS\nStatus: ready\nApps: browser\nApps: Dev Toolbox';$('diff-output').value='';$('diff-preview').replaceChildren()};
$('regex-example').onclick=()=>{stopWorker();$('pattern').value='\\bMIL1N(?: OS)?\\b';$('flags').value='g';$('regex-input').value='MIL1N OS, Milo, MIL1N, Dev Toolbox';$('regex-output').value=''};
$('codec-example').onclick=()=>{codecSequence++;$('codec-input').value='MIL1N · Привет, мир! 🌐';$('codec-output').value=''};
for(const button of document.querySelectorAll('[data-json]'))button.onclick=()=>{
 $('json-output').value='';
 try{const mode=button.dataset.json;$('json-output').value=jsonTool($('json-input').value,mode);status('json',mode==='validate'?'valid':'ok')}
 catch(error){report('json',error)}
};
$('compare').onclick=()=>{
 $('diff-output').value='';$('diff-preview').replaceChildren();
 try{
  const rows=textDiff($('diff-before').value,$('diff-after').value);$('diff-output').value=diffText(rows);
  const counts={same:0,add:0,remove:0};
  const nodes=rows.map(row=>{
   counts[row.kind]++;
   const line=document.createElement('div');line.className='diff-line '+row.kind;
   for(const text of [row.left??'',row.right??'',row.kind==='same'?' ':row.kind==='add'?'+':'−']){
    const span=document.createElement('span');span.textContent=text;line.append(span)
   }
   const code=document.createElement('code');code.textContent=row.text;line.append(code);
   return line;
  });
  $('diff-preview').append(...nodes);status('diff','ok','+'+counts.add+' / −'+counts.remove+' / ='+counts.same)
 }catch(error){report('diff',error)}
};
function stopWorker(){
 if(worker)worker.terminate();
 worker=null;clearTimeout(timer);timer=null;$('stop-regex').disabled=true;$('test-regex').disabled=false;
}
$('stop-regex').onclick=()=>{stopWorker();status('regex','stopped')};
$('test-regex').onclick=()=>{
 stopWorker();$('regex-output').value='';status('regex','working');
 try{
  const active=new Worker('./regex-worker.mjs',{type:'module'});worker=active;
  $('stop-regex').disabled=false;$('test-regex').disabled=true;
  active.onmessage=({data})=>{
   if(worker!==active)return;
   stopWorker();
   if(!data.ok){report('regex',new Error(data.error));return}
   $('regex-output').value=JSON.stringify(data.matches,null,2);status('regex','matches',String(data.matches.length)+(data.capped?' / 200 ('+t('capped')+')':''))
  };
  active.onerror=()=>{if(worker===active){stopWorker();status('regex','invalid','Worker',true)}};
  timer=setTimeout(()=>{if(worker===active){stopWorker();status('regex','timeout','',true)}},700);
  active.postMessage({pattern:$('pattern').value,flags:$('flags').value,text:$('regex-input').value});
 }catch(error){stopWorker();report('regex',error)}
};
for(const button of document.querySelectorAll('[data-codec]'))button.onclick=async()=>{
 const ticket=++codecSequence,mode=button.dataset.codec,input=$('codec-input').value;
 $('codec-output').value='';status('codec','working');
 try{
  let result;
  switch(mode){
   case 'b64e':result=base64Encode(input);break;
   case 'b64d':result=base64Decode(input);break;
   case 'urle':result=urlEncode(input);break;
   case 'urld':result=urlDecode(input);break;
   case 'uuid':if(!crypto?.randomUUID)throw new Error('noCrypto');result=uuid();break;
   case 'sha':if(!crypto?.subtle)throw new Error('noCrypto');result=await sha256(input);break;
  }
  if(ticket===codecSequence){$('codec-output').value=result;status('codec','ok')}
 }catch(error){if(ticket===codecSequence)report('codec',error)}
};
$('reuse').onclick=()=>{
 const output=$('codec-output').value;if(output.length>MAX_INPUT){status('codec','size','',true);return}
 codecSequence++;$('codec-input').value=output;$('codec-output').value='';status('codec','ok')
};
for(const button of document.querySelectorAll('[data-copy]'))button.onclick=async()=>{
 const field=$(button.dataset.copy),view=button.closest('.view').id,value=field.value;
 if(!value){status(view,'nothing');return}
 try{await navigator.clipboard.writeText(value);status(view,'copied')}
 catch{
  // Make read-only output selectable without deprecated execCommand.
  if(field.hidden)field.hidden=false;
  field.focus();field.select();status(view,'manual','',true)
 }
};
for(const button of document.querySelectorAll('[data-download]'))button.onclick=()=>{
 const value=$(button.dataset.download).value,view=button.closest('.view').id;
 if(!value){status(view,'nothing');return}
 const blob=new Blob([value],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download=button.dataset.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 status(view,'downloaded');
};
renderLanguage();
