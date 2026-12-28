// Empirical model spread, not a calibrated forecast confidence interval.
// API contract: https://open-meteo.com/en/docs/ensemble-api
export const ENSEMBLE_MODEL='gfs_seamless';
export const EXPECTED_MEMBERS=31;
const FIELD='temperature_2m_max', MIN_MEMBERS=5;
const MEMBER_NAMES=[FIELD,...Array.from({length:30},(_,i)=>FIELD+'_member'+String(i+1).padStart(2,'0'))];
const endpoint='https://ensemble-api.open-meteo.com/v1/ensemble';
const dateValid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const numberValid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=-150&&v<=100;
export const validPlace=p=>!!p&&typeof p.latitude==='number'&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&typeof p.longitude==='number'&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;
export function ensembleUrl(place){
  if(!validPlace(place))throw Error('Неверные координаты');
  return endpoint+'?'+new URLSearchParams({latitude:String(place.latitude),longitude:String(place.longitude),daily:FIELD,models:ENSEMBLE_MODEL,forecast_days:'7',timezone:'auto',temperature_unit:'celsius'});
}
export function quantile(values,p){
  const sorted=values.filter(numberValid).slice().sort((a,b)=>a-b);
  if(!sorted.length||!Number.isFinite(p)||p<0||p>1)return null;
  const x=(sorted.length-1)*p,lo=Math.floor(x),hi=Math.ceil(x);return sorted[lo]+(sorted[hi]-sorted[lo])*(x-lo);
}
export function summarizeEnsemble(payload){
  const daily=payload?.daily,units=payload?.daily_units,times=daily?.time;
  if(payload?.error||!Array.isArray(times)||times.length<1||times.length>7||!times.every((t,i)=>dateValid(t)&&(i===0||t>times[i-1])))throw Error('Некорректный ответ ансамбля');
  const series=MEMBER_NAMES.filter(k=>Array.isArray(daily[k]));
  if(!series.length)throw Error('Нет данных участников ансамбля');
  // The actual API sends a unit for every series. Reject contradictory or
  // unknown units instead of silently interpreting Fahrenheit as Celsius.
  for(const key of series){if((units?.[key]??units?.[FIELD])!=='°C')throw Error('Неожиданные единицы температуры');}
  const rows=times.map((date,index)=>{
    const values=series.map(k=>daily[k][index]).filter(numberValid);const count=values.length;
    if(count<MIN_MEMBERS)return {date,count,p10:null,p50:null,p90:null,min:null,max:null,spread:null};
    const p10=quantile(values,.1),p50=quantile(values,.5),p90=quantile(values,.9);
    return {date,count,p10,p50,p90,min:Math.min(...values),max:Math.max(...values),spread:p90-p10};
  });
  return {rows,seriesCount:series.length,timezone:typeof payload.timezone==='string'?payload.timezone:'не указан',expected:EXPECTED_MEMBERS,usable:rows.filter(r=>r.p50!==null).length};
}
const toUnit=(value,units,delta=false)=>value===null?null:units==='imperial'?value*1.8+(delta?0:32):value;
export function displayValue(value,units='metric',delta=false){
  const converted=toUnit(value,units,delta);if(converted===null||!Number.isFinite(converted))return '—';
  return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1,minimumFractionDigits:0}).format(Object.is(converted,-0)?0:converted)+'°'+(units==='imperial'?'F':'C');
}
const placeKey=p=>validPlace(p)?`${p.latitude}|${p.longitude}`:'';
const dayLabel=day=>new Date(day+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
export function mountConfidence(root,context){
  const d=root.ownerDocument,w=d.defaultView;
  let key='',data=null,receivedAt=null,days=7,selected=0,status='',loading=false,controller=null,requestId=0,disposed=false;
  const el=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
  const btn=(label,fn)=>{const e=el('button',label,'intel-conf-button');e.type='button';e.addEventListener('click',fn);return e;};
  const place=()=>context.getPlace?.()??null;
  const unit=()=>context.getUnits?.()==='imperial'?'imperial':'metric';
  function syncPlace(){const now=placeKey(place());if(now!==key){key=now;requestId++;controller?.abort();controller=null;loading=false;data=null;receivedAt=null;selected=0;status=now?'Выбран новый город. Нажмите кнопку, чтобы получить ансамблевый прогноз.':'Выберите населённый пункт.';}}
  async function fetchEnsemble(){
    syncPlace();const current=place();if(!validPlace(current)||loading)return;
    if(w.navigator?.onLine===false){status='Нет подключения к интернету. Новые данные не загружены.';render();return;}
    const id=++requestId,requested=key;controller?.abort();const abort=new AbortController();controller=abort;
    loading=true;status='Загружаются сценарии ансамбля…';render();
    let timedOut=false;const timer=w.setTimeout(()=>{timedOut=true;abort.abort();},15000);
    try{
      const response=await w.fetch(ensembleUrl(current),{signal:abort.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const result=summarizeEnsemble(await response.json());
      if(disposed||requestId!==id||requested!==placeKey(place())||abort.signal.aborted)return;
      data=result;receivedAt=new Date();selected=0;status=result.usable?(result.usable<result.rows.length?'Часть дней недоступна: недостаточно участников.':'Ансамблевый прогноз загружен.'):'Нет дней с достаточным количеством данных.';
    }catch(error){
      if(disposed||requestId!==id||requested!==placeKey(place()))return;
      status=timedOut?'Сервис не ответил вовремя. Повторите вручную.':'Не удалось получить ансамблевый прогноз. Проверьте сеть или попробуйте позже.';
      if(data)status+=' Показаны ранее загруженные данные для этого города.';
    }finally{w.clearTimeout(timer);if(!disposed&&requestId===id){loading=false;controller=null;syncPlace();render();}}
  }
  function render(){
    if(disposed)return;root.replaceChildren();const panel=el('section','','intel-confidence');root.append(panel);
    const current=place(),name=validPlace(current)?String(current.name||'Выбранное место'):'Место не выбрано';
    panel.append(el('div','АНСАМБЛЬ / GFS','intel-conf-kicker'),el('h3','Разброс прогноза температуры'),el('p',`${name} · суточный максимум температуры воздуха на высоте 2 м.`),el('p','Сравнение сценариев NOAA GFS Ensemble Seamless (31 участник). Чем шире диапазон, тем сильнее различаются сценарии модели. Это не вероятность погоды, не гарантия и не подтверждение точности прогноза.','intel-conf-note'));
    const actions=el('div','','intel-conf-actions');const load=btn(loading?'Загрузка…':'Загрузить ансамбль',()=>void fetchEnsemble());load.disabled=loading||!key;actions.append(load);
    const link=el('a','Источник и методика');link.href='https://open-meteo.com/en/docs/ensemble-api';link.target='_blank';link.rel='noopener noreferrer';actions.append(link);panel.append(actions,el('small','По нажатию координаты выбранного места передаются Open-Meteo. Модуль их не сохраняет. Автоматических запросов нет.'));
    const message=el('p',status||'Нажмите «Загрузить ансамбль», чтобы сравнить прогнозы.','intel-conf-status');message.setAttribute('role','status');panel.append(message);
    if(!data)return;
    const summary=el('p',`Получено рядов: ${data.seriesCount}/${data.expected}. Часовой пояс: ${data.timezone}. Получено ${receivedAt.toLocaleString('ru-RU')}. Это время загрузки, а не время расчёта модели.`,'intel-conf-meta');panel.append(summary);
    const range=el('select');range.setAttribute('aria-label','Количество дней');for(let n=3;n<=7;n++){const opt=el('option',n+' дн.');opt.value=String(n);range.append(opt);}range.value=String(days);range.onchange=()=>{days=Number(range.value);selected=Math.min(selected,Math.max(0,Math.min(days,data.rows.length)-1));render();};const label=el('label','Горизонт просмотра: ');label.append(range);panel.append(label);
    const shown=data.rows.slice(0,days),plotted=shown.filter(r=>r.p50!==null);
    if(shown.length<days)panel.append(el('p',`Доступно только ${shown.length} из ${days} запрошенных дней.`,'intel-conf-note'));
    if(plotted.length){
      const lower=Math.min(...plotted.map(r=>r.min)),upper=Math.max(...plotted.map(r=>r.max)),span=Math.max(upper-lower,1),base=lower-(span*.06),width=(upper-lower)+span*.12||1;
      const chart=el('div','','intel-conf-chart');chart.setAttribute('aria-label','Диаграмма распределения прогнозов');
      const scale=el('div','','intel-conf-scale');scale.append(el('span',displayValue(lower,unit())),el('span',displayValue(upper,unit())));chart.append(scale);
      for(const [index,row] of shown.entries()){
        const line=btn('',()=>{selected=index;render();});line.className='intel-conf-day';line.setAttribute('aria-pressed',String(index===selected));line.setAttribute('aria-label',`${dayLabel(row.date)}: ${row.p50===null?'недостаточно данных':`P10 ${displayValue(row.p10,unit())}, медиана ${displayValue(row.p50,unit())}, P90 ${displayValue(row.p90,unit())}, ${row.count} участников`}`);
        line.append(el('strong',dayLabel(row.date)));const track=el('div','','intel-conf-track');
        if(row.p50===null)track.append(el('small','Нет данных'));else{
          const pos=value=>100*(value-base)/width,all=el('span','','intel-conf-whisker'),band=el('span','','intel-conf-band'),median=el('span','','intel-conf-median');
          all.style.left=pos(row.min)+'%';all.style.width=Math.max(.4,pos(row.max)-pos(row.min))+'%';band.style.left=pos(row.p10)+'%';band.style.width=Math.max(.5,pos(row.p90)-pos(row.p10))+'%';median.style.left=pos(row.p50)+'%';track.append(all,band,median);
        }line.append(track,el('span',row.p50===null?'—':displayValue(row.p50,unit()),'intel-conf-median-label'));chart.append(line);
      }panel.append(chart,el('small','Тонкая линия — минимум–максимум; полоса — P10–P90; отметка — медиана P50. Каждый день можно выбрать.'));
    }
    const row=shown[selected];if(row){const details=el('div','','intel-conf-details');details.append(el('h4',dayLabel(row.date)+' · сценарии'),el('p',`Доступно участников: ${row.count}/${EXPECTED_MEMBERS}${row.count<EXPECTED_MEMBERS?' (неполные данные)':''}.`));
      if(row.p50===null)details.append(el('p',`Для расчёта нужен минимум ${MIN_MEMBERS} участников; оценка не построена.`));else details.append(el('p',`P10: ${displayValue(row.p10,unit())} · P50: ${displayValue(row.p50,unit())} · P90: ${displayValue(row.p90,unit())}`),el('p',`Разброс P90−P10: ${displayValue(row.spread,unit(),true)}. Полный диапазон: ${displayValue(row.min,unit())} – ${displayValue(row.max,unit())}.`));panel.append(details);}
    const wrap=el('div','','intel-conf-table-wrap');const table=el('table');const caption=el('caption','Суточные максимумы по доступным сценариям');table.append(caption);const head=el('thead'),headers=el('tr');for(const name of ['День','P10','P50','P90','Участники']){const th=el('th',name);th.scope='col';headers.append(th);}head.append(headers);table.append(head);const tbody=el('tbody');for(const r of shown){const tr=el('tr'),th=el('th',dayLabel(r.date));th.scope='row';tr.append(th);for(const v of [r.p10,r.p50,r.p90])tr.append(el('td',displayValue(v,unit())));tr.append(el('td',`${r.count}/${EXPECTED_MEMBERS}`));tbody.append(tr);}table.append(tbody);wrap.append(table);panel.append(wrap,el('p','P10, P50 и P90 — интерполированные процентили доступных прогнозов: они характеризуют распределение сценариев этой модели, не статистический доверительный интервал реальной температуры и не независимые наблюдения. При неполном наборе сценариев выводы ограничены.','intel-conf-note'));
  }
  syncPlace();render();return {update(){syncPlace();render();},dispose(){disposed=true;requestId++;controller?.abort();}};
}
