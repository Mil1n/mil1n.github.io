import {validateBatch,filterItems,formatTime,formatSize} from './core.mjs';
const $=id=>document.getElementById(id);
const tr={ru:{tagline:'Личный медиаплеер',local:'● ЛОКАЛЬНО',headline:'Твоя медиатека.',subtitle:'Видео, звук и фотографии с твоего устройства. Без загрузки на сервер.',session:'Только текущая сессия',library:'Медиатека',clear:'Очистить',add:'Выбрать файлы',drop:'или перетащить их сюда',search:'Найти файл…',addedSort:'По добавлению',nameSort:'По названию',sizeSort:'По размеру',all:'Все',video:'Видео',audio:'Аудио',image:'Фото',limits:'До 30 файлов и 2 ГиБ суммарно. Видео до 1 ГиБ, аудио до 250 МиБ, изображение до 30 МиБ. Поддержка кодеков зависит от браузера.',player:'Просмотр и воспроизведение',empty:'Выбери файл',emptyDesc:'Плеер начинает воспроизведение только по твоей команде.',audioReady:'Аудиофайл',play:'Воспроизвести',pause:'Пауза',volume:'Громкость',speed:'Скорость',zoom:'По размеру / 100%',footer:'Файлы существуют только в этой вкладке. Нет автоматического воспроизведения, внешнего каталога или загрузки музыки.',items:'файлов',noItems:'Нет файлов',noMatches:'Нет совпадений',added:'Файлы добавлены. Воспроизведение не запущено.',type:'Неподдерживаемый тип файла.',size:'Файл слишком большой.',count:'Не больше 30 файлов.',total:'Суммарный размер больше 2 ГиБ.',error:'Браузер не смог открыть этот файл или кодек.',remove:'Убрать',emptyFile:'Пустой файл.',previous:'Предыдущий файл',next:'Следующий файл',sort:'Сортировка',ended:'Воспроизведение завершилось.'},
en:{tagline:'Personal media player',local:'● LOCAL',headline:'Your media library.',subtitle:'Videos, audio and photos from your device. No uploads.',session:'Current session only',library:'Media library',clear:'Clear',add:'Choose files',drop:'or drag and drop them here',search:'Find a file…',addedSort:'Added order',nameSort:'By name',sizeSort:'By size',all:'All',video:'Video',audio:'Audio',image:'Photos',limits:'Up to 30 files and 2 GiB total. Video up to 1 GiB, audio 250 MiB, image 30 MiB. Codec support depends on browser.',player:'View and play',empty:'Choose a file',emptyDesc:'Playback starts only when you request it.',audioReady:'Audio file',play:'Play',pause:'Pause',volume:'Volume',speed:'Speed',zoom:'Fit / 100%',footer:'Files exist only in this tab. No autoplay, external catalog or music fetching.',items:'files',noItems:'No files',noMatches:'No matches',added:'Files added. Playback has not started.',type:'Unsupported file type.',size:'File is too large.',count:'At most 30 files.',total:'Total exceeds 2 GiB.',error:'Your browser could not open this file or codec.',remove:'Remove',emptyFile:'Empty file.',previous:'Previous file',next:'Next file',sort:'Sort',ended:'Playback ended.'}};
let lang='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')lang='en'}catch{}
const t=k=>tr[lang][k]??k,el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
let items=[],active=null,kind='all',seq=0,volume=.8,speed=1,statusKey='',statusError=false;
const video=$('video'),audio=$('audio'),img=$('image');
function status(k='',error=false){statusKey=k;statusError=error;$('status').textContent=t(k);$('status').dataset.error=String(error)}
function activeMedia(){return active?.kind==='audio'?audio:active?.kind==='video'?video:null}
function stop(){for(const m of [audio,video]){m.pause();m.removeAttribute('src');m.load();m.hidden=true}img.removeAttribute('src');img.hidden=true;$('audio-cover').hidden=true;$('stage').classList.remove('zoomed');$('player-error').hidden=true}
function draw(){
 const visible=filterItems(items,{query:$('search').value,kind,sort:$('sort').value});
 $('items').replaceChildren(...visible.map(item=>{
  const row=el('div','media-row'+(active===item?' selected':''));
  const button=el('button','media-select');button.type='button';button.dataset.id=item.id;button.setAttribute('aria-pressed',String(item===active));
  const txt=el('div','media-text');txt.append(el('strong','',item.file.name),el('small','',t(item.kind)+' · '+formatSize(item.file.size)));
  button.append(el('span','media-type',item.kind==='image'?'IMG':item.kind==='audio'?'AUD':'VID'),txt);button.onclick=()=>select(item);
  const remove=el('button','remove','×');remove.type='button';remove.setAttribute('aria-label',t('remove')+' '+item.file.name);remove.onclick=()=>removeFile(item);row.append(button,remove);return row
 }));
 if(!visible.length)$('items').append(el('p','muted',t(items.length?'noMatches':'noItems')));
 $('stats').textContent=items.length+' '+t('items')+' · '+formatSize(items.reduce((a,x)=>a+x.file.size,0));$('clear').disabled=!items.length;
 const index=items.indexOf(active);$('previous').disabled=index<=0;$('next').disabled=index<0||index>=items.length-1;
 for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
}
function meta(){if(!active)return;const m=activeMedia();const tags=[t(active.kind),formatSize(active.file.size)];if(m&&Number.isFinite(m.duration))tags.push(formatTime(m.duration));if(active.kind==='video'&&video.videoWidth)tags.push(video.videoWidth+' × '+video.videoHeight);if(active.kind==='image'&&img.naturalWidth)tags.push(img.naturalWidth+' × '+img.naturalHeight);$('metadata').replaceChildren(...tags.map(x=>el('span','',x)))}
function updatePlay(){const m=activeMedia();$('play').textContent=t(m&&!m.paused?'pause':'play');$('play').disabled=!m}
function select(item){
 // Assignment never calls play. Explicit user controls are the only playback path.
 stop();active=item;$('empty').hidden=!!item;$('current').hidden=!item;$('format').textContent=item?item.kind.toUpperCase():'MEDIA';status('');
 if(!item){draw();return}
 $('filename').textContent=item.file.name;const m=activeMedia();$('play').hidden=!m;$('volume-label').hidden=!m;$('speed-label').hidden=!m;$('zoom').hidden=!!m;
 if(m){m.volume=volume;m.playbackRate=speed;m.src=item.url;m.hidden=false;if(m===audio)$('audio-cover').hidden=false}
 else{img.src=item.url;img.alt=item.file.name;img.hidden=false}
 meta();updatePlay();draw()
}
function addFiles(list){
 const batch=Array.from(list);if(!batch.length)return;
 let added;try{added=validateBatch(items,batch)}catch(e){status(e.code==='empty'?'emptyFile':e.code||'type',true);return}
 const pending=[];try{for(const x of added)pending.push({...x,id:'f'+(++seq),url:URL.createObjectURL(x.file)})}catch{for(const x of pending)URL.revokeObjectURL(x.url);status('error',true);return}
 items.push(...pending);if(!active)select(pending[0]);else draw();status('added')
}
function removeFile(item){if(active===item){const i=items.indexOf(item);items=items.filter(x=>x!==item);select(items[Math.min(i,items.length-1)]||null)}else{items=items.filter(x=>x!==item);draw()}URL.revokeObjectURL(item.url)}
function clear(){stop();for(const x of items)URL.revokeObjectURL(x.url);items=[];select(null)}
$('files').onchange=e=>{addFiles(e.target.files);e.target.value=''};$('search').oninput=draw;$('sort').onchange=draw;$('clear').onclick=clear;
for(const b of document.querySelectorAll('[data-kind]'))b.onclick=()=>{kind=b.dataset.kind;draw()};
$('previous').onclick=()=>select(items[items.indexOf(active)-1]);$('next').onclick=()=>select(items[items.indexOf(active)+1]);
$('play').onclick=async()=>{const m=activeMedia();if(!m)return;if(!m.paused)m.pause();else try{await m.play()}catch{if(m===activeMedia())status('error',true)}updatePlay()};
$('volume').oninput=()=>{volume=Number($('volume').value);$('volume-value').textContent=Math.round(volume*100)+'%';const m=activeMedia();if(m)m.volume=volume};
$('speed').onchange=()=>{speed=Number($('speed').value);const m=activeMedia();if(m)m.playbackRate=speed};
for(const m of [audio,video]){
 m.addEventListener('loadedmetadata',()=>{if(m===activeMedia())meta()});m.addEventListener('play',()=>{if(m===activeMedia())updatePlay()});m.addEventListener('pause',()=>{if(m===activeMedia())updatePlay()});
 m.addEventListener('ended',()=>{if(m===activeMedia()){updatePlay();status('ended')}});
 m.addEventListener('volumechange',()=>{if(m!==activeMedia())return;volume=m.volume;$('volume').value=String(volume);$('volume-value').textContent=Math.round(volume*100)+'%'});
 m.addEventListener('error',()=>{if(m===activeMedia()&&m.hasAttribute('src')){$('player-error').textContent=t('error');$('player-error').hidden=false;status('error',true)}})
}
img.onload=()=>{if(active?.kind==='image')meta()};img.onerror=()=>{if(active?.kind==='image'&&img.hasAttribute('src'))status('error',true)};
$('zoom').onclick=()=>{$('stage').classList.toggle('zoomed')};
const drop=$('drop');for(const ev of ['dragenter','dragover'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('drag')});for(const ev of ['dragleave','drop'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('drag')});drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
window.addEventListener('pagehide',clear);
function translate(){document.documentElement.lang=lang;$('lang').textContent=lang==='ru'?'EN':'RU';for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);for(const e of document.querySelectorAll('[data-placeholder]'))e.placeholder=t(e.dataset.placeholder);$('previous').setAttribute('aria-label',t('previous'));$('next').setAttribute('aria-label',t('next'));$('sort').setAttribute('aria-label',t('sort'));$('volume').setAttribute('aria-label',t('volume'));draw();meta();updatePlay();status(statusKey,statusError)}
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';try{localStorage.setItem('mil1n-os:language',lang)}catch{}translate()};
translate();
