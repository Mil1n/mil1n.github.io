"use strict";
// Local listening analytics. No track capture, recordings, telemetry or extra
// probes of station streams. Health comes from actual tuning attempts and catalog flags.
const RadioExperience = (() => {
  const num = n => Number.isFinite(n) && n >= 0 ? Math.min(n, 1e12) : 0;
  const stationKey = s => {
    if (!s) return "";
    const text = stationId(s) || s.name;
    let h = 2166136261;
    for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    return "s-" + (h >>> 0).toString(16);
  };
  function cleanStats(raw) {
    const rows = Array.isArray(raw?.rows) ? raw.rows : [];
    return { rows: rows.filter(r => r && /^s-[0-9a-f]{1,8}$/.test(r.id) && typeof r.name === "string")
      .slice(0, 500).map(r => ({
        id: r.id, name: r.name.slice(0,120), country: /^[A-Z]{2}$/.test(r.country || "") ? r.country : "",
        genre: String(r.genre || "").slice(0,48), ms: num(r.ms), sessions: Math.floor(num(r.sessions)), last: num(r.last)
      })) };
  }
  function cleanHealth(raw) {
    const rows = Array.isArray(raw) ? raw : [];
    return rows.filter(r => r && /^s-[0-9a-f]{1,8}$/.test(r.id) && ["ok","failed"].includes(r.status))
      .slice(0,500).map(r => ({id:r.id,status:r.status,at:num(r.at)}));
  }
  let stats = cleanStats(read("listen-stats-v1", {})), health = cleanHealth(read("signal-health-v1", []));
  let sampleAt = performance.now(), heard = null, lastPersist = 0;
  function record(s) {
    const id = stationKey(s);
    let r = stats.rows.find(x => x.id === id);
    if (!r) {
      r = {id, name:s.name, country:s.countrycode || "", genre:genre(s), ms:0, sessions:0, last:Date.now()};
      stats.rows.push(r);
      if (stats.rows.length > 500) stats.rows.sort((a,b)=>b.last-a.last).splice(500);
    }
    return r;
  }
  function persist() {save("listen-stats-v1", stats);lastPersist=Date.now();}
  function tick(p, force = false) {
    const now=performance.now(),delta=Math.max(0,Math.min(30000,now-sampleAt));sampleAt=now;
    // Count only time after playback actually started, not buffering, pause,
    // a silent mute, or a suspended/closed browser.
    if (heard && delta) {
      const row = record(heard);row.ms += delta;row.last = Date.now();
    }
    heard = p?.state === "playing" && p.audio && !p.audio.paused && p.audio.readyState >= 2 &&
      !p.muted && p.volume > 0 ? p.current : null;
    if (force || (Date.now() - lastPersist > 10000)) persist();
  }
  function started(s,p) {const r=record(s);r.sessions++;r.last=Date.now();mark(s,"ok");tick(p,true)}
  function mark(s,status) {
    if(!s)return;const id=stationKey(s);health=[{id,status,at:Date.now()},...health.filter(r=>r.id!==id)].slice(0,500);
    save("signal-health-v1",health);
    syncCards();
  }
  function status(s) {const r=health.find(x=>x.id===stationKey(s));return r&&Date.now()-r.at<7*86400000?r:null}
  function score(s){const r=status(s),d=directoryStatus(s);return (r?.status==="ok"?4:r?.status==="failed"?-4:0)+(d.state==="verified"?1:d.state==="unavailable"?-1:0)}
  function catalogLabel(s) {
    const d=directoryStatus(s);
    return ({verified:"◇ Каталог: доступна",unavailable:"◇ Каталог: недоступна",stale:"◇ Каталог: устарело",unknown:"○ Каталог: нет проверки"})[d.state] + (d.at?" · "+checkDate(d.at):"");
  }
  function playbackLabel(s) {
    const v=status(s);
    return v?.status==="ok"?"● Эфир запускался · "+checkDate(v.at):v?.status==="failed"?"● Сбой воспроизведения · "+checkDate(v.at):"";
  }
  function label(s){return [catalogLabel(s),playbackLabel(s)].filter(Boolean).join(" · ")}
  function className(s){return ({verified:"catalog",unavailable:"bad",stale:"stale",unknown:"unknown"})[directoryStatus(s).state]}
  function listenTime(ms){const secs=Math.floor(ms/1000);return secs>=3600?Math.floor(secs/3600)+" ч "+Math.floor(secs%3600/60)+" мин":secs>=60?Math.floor(secs/60)+" мин":secs+" с"}
  function barList(rows) {
    if(!rows.length)return '<p class="hint">Пока нет прослушиваний.</p>';
    const max=Math.max(1,...rows.map(r=>r.ms));return rows.slice(0,6).map(r=>'<div class="wrapped-row"><span>'+esc(r.name)+'</span><b>'+listenTime(r.ms)+'</b><i><em style="width:'+Math.min(100,r.ms/max*100).toFixed(1)+'%"></em></i></div>').join("")
  }
  function groups(key, transform=x=>x) {const map=new Map();for(const r of stats.rows)if(r[key]&&r.ms>0){const name=transform(r[key]);if(name)map.set(name,(map.get(name)||0)+r.ms)}return [...map.entries()].map(([name,ms])=>({name,ms})).sort((a,b)=>b.ms-a.ms)}
  function wrapped(p) {
    tick(p,true);const rows=stats.rows.filter(r=>r.ms>0).sort((a,b)=>b.ms-a.ms),total=rows.reduce((n,r)=>n+r.ms,0);
    openModal("Мой радиоотчёт",'<div class="wrapped"><p class="hint">Только локальная статистика. Время считается при воспроизведении без выключенного звука. Записи эфира не сохраняются.</p><div class="wrapped-kpis"><div><small>ПРОСЛУШАНО</small><strong>'+listenTime(total)+'</strong></div><div><small>СТАНЦИИ</small><strong>'+rows.length+'</strong></div><div><small>СТРАНЫ</small><strong>'+groups("country").length+'</strong></div></div><h3>Любимые станции</h3>'+barList(rows)+'<h3>Страны</h3>'+barList(groups("country",countryName))+'<h3>Жанры</h3>'+barList(groups("genre"))+'<button class="subtle" id="resetListenStats">Сбросить статистику</button></div>');
    $("resetListenStats").onclick=()=>confirmAction("Сбросить статистику?", "Сбросить",()=>{stats={rows:[]};heard=null;sampleAt=performance.now();persist();wrapped(p)});
  }
  function exportStats(){return cleanStats(stats)}
  function exportHealth(){return cleanHealth(health)}
  function mergedStats(other){const map=new Map(stats.rows.map(r=>[r.id,r]));for(const r of cleanStats(other).rows){const old=map.get(r.id);map.set(r.id,old?{...(old.last>r.last?old:r),ms:Math.max(old.ms,r.ms),sessions:Math.max(old.sessions,r.sessions),last:Math.max(old.last,r.last)}:r)}return cleanStats({rows:[...map.values()].sort((a,b)=>b.last-a.last)})}
  function mergedHealth(other){const map=new Map(health.map(r=>[r.id,r]));for(const r of cleanHealth(other)){if((map.get(r.id)?.at||0)<r.at)map.set(r.id,r)}return cleanHealth([...map.values()].sort((a,b)=>b.at-a.at))}
  function applyImported(s,h){stats=cleanStats(s);health=cleanHealth(h);sampleAt=performance.now();heard=null}
  return {tick,started,mark,status,score,label,catalogLabel,playbackLabel,className,wrapped,exportStats,exportHealth,mergedStats,mergedHealth,applyImported}
})();

// A solar terminator drawn in the existing equirectangular map projection.
// An approximate celestial calculation, not a weather or location service.
const mapCities = {US:[-122,38],RU:[38,56],FR:[2,49],GB:[0,51.5],CH:[7,47],AT:[16,48],DE:[13,52],NL:[5,52],IS:[-22,64],BR:[-47,-24],CA:[-74,45],AU:[145,-38]};
function sunCoords(date) {
  const d=(date.getTime()-Date.UTC(date.getUTCFullYear(),0,1))/86400000+1;
  const gamma=2*Math.PI/365*(d-1);
  const dec=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
  const equation=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
  const min=date.getUTCHours()*60+date.getUTCMinutes()+date.getUTCSeconds()/60;
  return {dec,lon:((180-(min+equation)/4+540)%360)-180};
}
function sunAbove(lon,lat,sun){const rad=Math.PI/180;return Math.sin(lat*rad)*Math.sin(sun.dec)+Math.cos(lat*rad)*Math.cos(sun.dec)*Math.cos((lon-sun.lon)*rad)>0}
function updateLiveMap() {
  const world=$("world");if(!world||!world.querySelector("path[data-code]"))return;
  const enabled=$("daylightToggle").checked;let layer=world.querySelector("#nightLayer");
  if(!layer){layer=document.createElementNS(world.namespaceURI,"path");layer.id="nightLayer";layer.setAttribute("class","night-layer");layer.setAttribute("aria-hidden","true");world.insertBefore(layer,world.querySelector(".pin")||null)}
  const date=new Date(),sun=sunCoords(date);let d="";
  for(let y=0;y<750;y+=10){const lat=85-(y+5)/5;let start=-1;for(let x=0;x<=1800;x+=10){const dark=x<1800&&!sunAbove((x+5)/5-180,lat,sun);if(dark&&start<0)start=x;if(!dark&&start>=0){d+="M"+start+" "+y+"h"+(x-start)+"v10h-"+(x-start)+"z";start=-1}}}
  layer.setAttribute("d",d);layer.style.display=enabled?"":"none";
  $("utcClock").textContent=date.toLocaleTimeString("ru",{timeZone:"UTC",hour:"2-digit",minute:"2-digit"})+" UTC";
  $("cityTimes").replaceChildren(...Object.entries(mapCities).filter(([code])=>destinations[code]).map(([code,[lon,lat]])=>{
    const [city,tz]=destinations[code],day=sunAbove(lon,lat,sun),b=document.createElement("button");b.className="city-time";
    b.innerHTML='<span>'+countryFlag(code)+' '+esc(city)+'</span><b>'+date.toLocaleTimeString("ru",{timeZone:tz,hour:"2-digit",minute:"2-digit"})+'</b><small>'+(day?"☀ День":"☾ Ночь")+'</small>';
    b.onclick=()=>{countries.add(code);countryOptions();$("countrySelect").value=code;countryChange()};return b
  }));
}

// Optional Web Audio graph for explicitly enabled, CORS-compatible streams.
// It is not enabled by default; a failed anonymous connection falls back to
// the normal HTMLAudio path for the same station. No radio audio is stored.
const RadioDSP = (() => {
  let context=null,enabled=false,unsupported=new Set(),graph=null,frame=0;
  const graphs=new WeakMap();
  const levels={bass:0,mid:0,treble:0};
  const key=s=>stationId(s);
  function enable(p) {
    if(enabled){enabled=false;if(p.active)p.play(p.current,{resume:true,plain:true});return}
    const C=window.AudioContext||window.webkitAudioContext;if(!C){notify("Браузер не поддерживает Web Audio");return}
    try{context ||= new C();context.resume().catch(()=>{});enabled=true;unsupported.clear();if(p.active)p.play(p.current,{resume:true});}catch{notify("Не удалось включить аудиообработку")}
  }
  function wants(s){return enabled&&context&&!unsupported.has(key(s))}
  function attach(audio){if(!context)return false;try{
    const source=context.createMediaElementSource(audio),bass=context.createBiquadFilter(),mid=context.createBiquadFilter(),treble=context.createBiquadFilter(),analyser=context.createAnalyser(),gain=context.createGain(),limiter=context.createDynamicsCompressor();
    bass.type="lowshelf";bass.frequency.value=180;mid.type="peaking";mid.frequency.value=1100;mid.Q.value=.8;treble.type="highshelf";treble.frequency.value=4500;
    analyser.fftSize=256;limiter.threshold.value=-2;source.connect(bass).connect(mid).connect(treble).connect(analyser).connect(limiter).connect(gain).connect(context.destination);
    const volume=()=>{gain.gain.value=audio.muted?0:audio.volume};audio.addEventListener("volumechange",volume);volume();graph={audio,source,bass,mid,treble,analyser,gain,limiter,volume};graphs.set(audio,graph);
    for(const k of Object.keys(levels))graph[k].gain.value=levels[k];return true
  }catch{return false}}
  function detach(audio){const g=graphs.get(audio);if(!g)return;audio.removeEventListener("volumechange",g.volume);for(const k of ["source","bass","mid","treble","analyser","gain","limiter"])try{g[k].disconnect()}catch{}graphs.delete(audio);if(graph===g)graph=null}
  function markUnsupported(s){unsupported.add(key(s))}
  function set(k,value){if(!Object.hasOwn(levels,k))return;levels[k]=Math.max(-10,Math.min(10,Number(value)||0));if(graph)graph[k].gain.value=levels[k]}
  function draw(){cancelAnimationFrame(frame);const canvas=$("spectrumCanvas");if(!canvas||!$("modal").open)return;
    const c=canvas.getContext("2d");c.clearRect(0,0,canvas.width,canvas.height);const bars=36;
    const values=graph&&player.state==="playing"?new Uint8Array(graph.analyser.frequencyBinCount):null;if(values)graph.analyser.getByteFrequencyData(values);
    for(let i=0;i<bars;i++){const value=values?values[Math.floor(i*(values.length-1)/bars)]/255:0;const h=Math.max(2,value*(canvas.height-10));c.fillStyle="#ffab70";c.fillRect(i*canvas.width/bars+2,canvas.height-h,canvas.width/bars-4,h)}
    if($("dspStatus"))$("dspStatus").textContent=!enabled?"Аудиообработка выключена":graph&&player.state==="playing"?"Активно · реальный спектр":unsupported.has(key(player.current))?"Поток не поддерживает CORS · обычное радио":"Ожидание совместимого потока";
    frame=requestAnimationFrame(draw)
  }
  function bind(p) {
    $("dspToggle").textContent=enabled?"Выключить обработку":"Включить эквалайзер";$("dspToggle").onclick=()=>{enable(p);if($("dspToggle"))$("dspToggle").textContent=enabled?"Выключить обработку":"Включить эквалайзер"};
    for(const k of Object.keys(levels)){const slider=$("eq-"+k);slider.value=levels[k];slider.oninput=e=>set(k,e.target.value)}
    $("eqReset").onclick=()=>{for(const k of Object.keys(levels)){set(k,0);$("eq-"+k).value=0}};
    $("theaterBtn").onclick=()=>{$("modal").classList.toggle("theater");$("theaterBtn").textContent=$("modal").classList.contains("theater")?"Обычный плеер":"На весь экран"};
    draw()
  }
  $("modal").addEventListener("close",()=>{cancelAnimationFrame(frame);$("modal").classList.remove("theater")});
  return {wants,attach,detach,markUnsupported,bind}
})();
