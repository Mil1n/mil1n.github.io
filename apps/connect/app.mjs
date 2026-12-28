import {KEY,TYPES,ROLES,readDevices,saveDevices,modifyDevices,filterDevices,demoDevices} from './model.mjs';
import {validateConnection,fetchHealth} from './health.mjs';
import {demoSnapshot,percentage} from '../server-monitor/model.mjs';
const $=id=>document.getElementById(id);
let lang='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')lang='en'}catch{}
const d={
 manual:['РУЧНОЕ УПРАВЛЕНИЕ · ТОЛЬКО ЧТЕНИЕ','MANUAL · READ ONLY'],headline:['Твои устройства в одном месте','Your devices, one place'],intro:['Компьютеры, Raspberry Pi и серверы. Веди локальный список, проверяй доступные метрики вручную и открывай инструменты MIL1N.','PCs, Raspberry Pis and servers. Keep a local inventory, check available metrics manually and access MIL1N tools.'],
 registered:['Устройств в списке','Registered devices'],checked:['Проверено в сеансе','Checked this session'],unknown:['Без успешной проверки','Not verified'],devices:['Мои устройства','My devices'],deviceHint:['Список создаёшь ты, обнаружения сети нет.','You manage this list; there is no network discovery.'],demoOn:['Показать демо','Show demo'],demoOff:['Мои устройства','My devices'],demoHint:['Синтетический пример, не твои устройства.','Synthetic examples, not your devices.'],all:['Все типы','All types'],search:['Поиск по названию','Search names'],
 add:['Добавить устройство','Add device'],edit:['Изменить устройство','Edit device'],name:['Название (без секретов)','Name (no secrets)'],type:['Тип','Type'],role:['Назначение','Role'],save:['Сохранить','Save'],cancel:['Отмена','Cancel'],remove:['Удалить','Remove'],storage:['В браузере сохраняются только названия, типы и назначение.','Only names, types and roles are stored in your browser.'],
 health:['Проверка состояния','Health check'],healthHint:['Вручную укажи уже настроенный адрес Server Monitor. Запрос отправляется только по кнопке.','Enter an already configured Server Monitor address. Requests only run when you press the button.'],target:['Устройство','Device'],endpoint:['HTTPS-адрес монитора','Monitor HTTPS address'],token:['Токен владельца','Owner token'],check:['Проверить метрики','Check metrics'],clear:['Очистить сеанс','Clear session'],privacy:['Адрес, токен, метрики и статусы не сохраняются после перезагрузки.','Address, token, metrics and statuses are not retained after reload.'],tools:['Инструменты','Tools'],monitor:['Подробный мониторинг ресурсов','Detailed resource monitoring'],sync:['Зашифрованный перенос выбранных данных','Encrypted transfer of selected data'],
 footer:['Нет удалённых команд, входа по SSH, поиска портов и доступа к файлам устройств.','No remote commands, SSH login, port discovery or access to device files.'],empty:['Список пока пуст. Добавь своё устройство или включи демо.','Your list is empty. Add a device or show demo.'],noMatch:['Не найдено','No matches'],none:['Сначала добавь устройство','Add a device first'],
 unverified:['Не проверено','Unverified'],checkedStatus:['Снимок получен','Snapshot received'],offline:['Нет подтверждённого ответа','No verified response'],demoStatus:['ДЕМО · синтетика','DEMO · synthetic'],busy:['Проверяем…','Checking…'],cpu:['CPU','CPU'],ram:['ОЗУ','RAM'],disk:['Диск /','Disk /'],verify:['Проверить','Check'],sample:['Снимок','Snapshot'],
 pc:['Компьютер','PC'],raspberry:['Raspberry Pi','Raspberry Pi'],server:['Сервер','Server'],nas:['NAS','NAS'],other:['Другое','Other'],work:['Работа','Work'],home:['Дом','Home'],development:['Разработка','Development'],storageRole:['Хранилище','Storage'],monitoring:['Мониторинг','Monitoring'],
 added:['Устройство сохранено','Device saved'],removed:['Устройство удалено из локального списка','Device removed from local list'],confirmRemove:['Удалить запись устройства? Никакие данные устройства не удаляются.','Remove this device entry? No data on the device is affected.'],confirmCheck:['Отправить токен указанному HTTPS-монитору для разового GET-запроса?','Send the token to the specified HTTPS monitor for one GET request?'],success:['Проверенный снимок получен. Это разовая проверка, не постоянное подключение.','Validated snapshot received. This is a one-time check, not an ongoing connection.'],cleared:['Адрес, токен и все снимки сеанса очищены','Session address, token and snapshots cleared'],
 invalidDevice:['Проверь название, тип и назначение','Review the name, type and role'],duplicate:['Устройство с таким названием уже есть','A device with this name exists'],limit:['Максимум 50 устройств','Maximum 50 devices'],notFound:['Устройство не найдено','Device not found'],saveError:['Не удалось сохранить локальный список','Could not save your local list'],endpointError:['Неверный адрес монитора (без учётных данных, параметров и фрагмента)','Invalid monitor address (no credentials, query or fragment)'],httpsError:['Требуется HTTPS; HTTP только между локальными тестовыми страницей и сервером','HTTPS required; HTTP only between local test page and server'],tokenError:['Токен 32–128 URL-безопасных символов','Token must contain 32–128 URL-safe characters'],authError:['Сервер отклонил запрос или токен','Server refused request or token'],metricError:['Некорректный формат ответа монитора','Invalid monitor response'],networkError:['Нет проверенного ответа: проверь адрес, HTTPS, токен и CORS','No verified response: check address, HTTPS, token and CORS']
};
const t=k=>d[k]?.[lang==='en'?1:0]??k;
const roleLabel=r=>t(r==='storage'?'storageRole':r);
let devices=readDevices(localStorage),demo=false,editId=null,notice='',checking=null,controller=null,snapshots=new Map(),failed=new Set();
const icons={pc:'▣',raspberry:'✣',server:'▤',nas:'▱',other:'◈'};
const setStatus=k=>{notice=k;$('status').textContent=k?t(k):''};
const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a};
const option=(value,label)=>Object.assign(document.createElement('option'),{value,textContent:label});
function selectOptions(node,entries,fallback){const old=node.value;node.replaceChildren(...entries.map(([v,l])=>option(v,l)));node.value=entries.some(([v])=>v===old)?old:fallback}
function localSave(next){try{devices=saveDevices(localStorage,next);return true}catch{setStatus('saveError');return false}}
function renderLabels(){
 document.documentElement.lang=lang;$('language').textContent=lang==='en'?'RU':'EN';document.querySelectorAll('[data-t]').forEach(x=>x.textContent=t(x.dataset.t));
 $('search').placeholder=t('search');$('search').setAttribute('aria-label',t('search'));$('filter').setAttribute('aria-label',t('type'));$('name').placeholder=lang==='en'?'My computer':'Мой компьютер';
 selectOptions($('type'),TYPES.map(x=>[x,t(x)]),'pc');selectOptions($('role'),ROLES.map(x=>[x,roleLabel(x)]),'work');selectOptions($('filter'),[['all',t('all')],...TYPES.map(x=>[x,t(x)])],'all');
 $('editorTitle').textContent=t(editId?'edit':'add');$('demo').textContent=t(demo?'demoOff':'demoOn');$('status').textContent=notice?t(notice):'';
}
function render(){
 renderLabels();
 $('registered').textContent=devices.length;$('checked').textContent=snapshots.size;$('unknown').textContent=devices.length-snapshots.size;
 selectOptions($('target'),devices.length?devices.map(x=>[x.id,x.name]):[['',t('none')]],devices[0]?.id??'');
 $('check').disabled=!devices.length||!!checking||demo;$('target').disabled=!!checking||demo;$('endpoint').disabled=!!checking||demo;$('token').disabled=!!checking||demo;$('check').textContent=t(checking?'busy':'check');
 const list=$('deviceList');list.replaceChildren();if(demo)list.append(el('p','',t('demoHint')));
 const view=filterDevices(demo?demoDevices():devices,$('search').value,$('filter').value);
 if(!view.length){list.append(el('p','',t(devices.length||demo?'noMatch':'empty')));return}
 for(const [i,x] of view.entries()){
  const card=el('article','device');card.dataset.id=x.id;
  const heading=el('div','deviceHead'),body=el('div','');heading.append(el('div','symbol',icons[x.type]),body);body.append(el('h3','',x.name),el('small','',t(x.type)+' · '+roleLabel(x.role)));card.append(heading);
  const sample=demo?demoSnapshot(i,new Date('2026-01-01T10:00:00Z')):snapshots.get(x.id),state=demo?'demo':checking===x.id?'busy':sample?'checked':failed.has(x.id)?'offline':'unverified';
  const badge=el('span','badge',t(state==='checked'?'checkedStatus':state==='demo'?'demoStatus':state));badge.dataset.state=state;card.append(badge);
  if(sample){
   const metrics=el('div','metrics');for(const [k,v] of [['cpu',sample.cpu.percent],['ram',percentage(sample.memory)],['disk',percentage(sample.disk)]]){const m=el('div','',t(k));m.append(el('strong','',v===null?'—':Math.round(v)+'%'));metrics.append(m)}card.append(metrics,el('small','',t('sample')+': '+new Date(sample.sampledAt).toLocaleString(lang==='en'?'en-US':'ru-RU')));
  }
  if(!demo){
   const actions=el('div','actions');
   for(const [label,cls,fn] of [['verify','secondary',()=>{$('target').value=x.id;$('endpoint').focus()}],['edit','secondary',()=>startEdit(x)],['remove','danger',()=>removeDevice(x)]]){
    const b=el('button',cls,t(label));b.type='button';b.disabled=!!checking;b.onclick=fn;actions.append(b)
   }
   card.append(actions)
  }
  list.append(card)
 }
}
function stopEdit(){editId=null;$('name').value='';$('type').value='pc';$('role').value='work';$('cancel').hidden=true;render()}
function startEdit(x){if(checking)return;editId=x.id;$('name').value=x.name;$('type').value=x.type;$('role').value=x.role;$('cancel').hidden=false;render();$('name').focus()}
function removeDevice(x){if(checking||!confirm(t('confirmRemove')))return;if(localSave(devices.filter(v=>v.id!==x.id))){snapshots.delete(x.id);failed.delete(x.id);if(editId===x.id)stopEdit();setStatus('removed');render()}}
$('editForm').onsubmit=e=>{e.preventDefault();if(checking)return;try{const next=modifyDevices(devices,{name:$('name').value,type:$('type').value,role:$('role').value},editId);if(localSave(next)){if(editId){snapshots.delete(editId);failed.delete(editId)}demo=false;stopEdit();setStatus('added');render()}}catch(err){setStatus(err.message)}};
$('cancel').onclick=stopEdit;$('language').onclick=()=>{lang=lang==='en'?'ru':'en';render()};
$('demo').onclick=()=>{if(checking)return;demo=!demo;$('search').value='';$('filter').value='all';render()};
$('search').oninput=render;$('filter').onchange=render;
function clearSession(){controller?.abort();controller=null;checking=null;snapshots.clear();failed.clear();$('endpoint').value='';$('token').value='';setStatus('cleared');render()}
$('clear').onclick=clearSession;
$('healthForm').onsubmit=async e=>{
 e.preventDefault();if(checking||demo)return;const id=$('target').value;if(!devices.some(x=>x.id===id))return;
 let url;const token=$('token').value;try{url=validateConnection($('endpoint').value,token,location.hostname)}catch(err){setStatus(err.message+'Error');return}
 if(!confirm(t('confirmCheck')))return;
 // One shot only: token has no session store and is removed from input before request.
 $('token').value='';checking=id;failed.delete(id);snapshots.delete(id);controller=new AbortController();const own=controller;const timer=setTimeout(()=>own.abort(),10000);setStatus('busy');render();
 try{const sample=await fetchHealth(url,token,own.signal);if(controller!==own)return;if(own.signal.aborted)throw Error('network');snapshots.set(id,sample);setStatus('success')}
 catch(err){if(controller!==own)return;failed.add(id);setStatus(['auth','metric','endpoint','https','token'].includes(err.message)?err.message+'Error':'networkError')}
 finally{clearTimeout(timer);if(controller===own){checking=null;controller=null;render()}}
};
window.addEventListener('pagehide',()=>{controller?.abort();$('endpoint').value='';$('token').value='';snapshots.clear();failed.clear()});
window.addEventListener('storage',e=>{if(e.key===KEY){if(checking)clearSession();devices=readDevices(localStorage);const ids=new Set(devices.map(x=>x.id));for(const k of snapshots.keys())if(!ids.has(k))snapshots.delete(k);for(const k of failed)if(!ids.has(k))failed.delete(k);if(editId&&!ids.has(editId))stopEdit();render()}});
render();
