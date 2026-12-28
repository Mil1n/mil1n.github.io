"use strict";
// Full library export; user data stays on this device. No recordings.
function fullLibraryBackup() {
  const hint=document.createElement("p");hint.className="hint";hint.textContent="Избранное, история, очередь, подборки, свои станции, настройки и местная статистика. В копии могут быть приватные адреса потоков. Не отправляйте её посторонним.";
  openModal("Резервная копия радио", [hint,menuButton("download","Скачать полную копию",exportFullLibrary),menuButton("upload","Импортировать и объединить",importFullLibrary)]);
}
function exportFullLibrary(){
  RadioExperience.tick(player,true);
  const payload={format:"radio-online-backup-v1",exportedAt:new Date().toISOString(),
    library:{...library, favoriteIds:[...favoriteIds]},
    settings:{theme:document.documentElement.dataset.theme,hostMode,volume:player.volume,muted:player.muted,autoFallback:player.autoFallback,advanced:$("advancedModeToggle").getAttribute("aria-expanded")==="true",daylight:$("daylightToggle").checked},
    stats:RadioExperience.exportStats(),health:RadioExperience.exportHealth()};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));
  a.download="radio-online-library.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);notify("Полная копия скачана")
}
function sanitizeFullLibrary(data){
  if(data?.format!=="radio-online-backup-v1"||!data.library||!data.settings)throw Error("Неверный формат копии");
  const raw=data.library,settings=data.settings;
  function rows(key,cap=1000){if(!Array.isArray(raw[key])||raw[key].length>cap)throw Error("Некорректный список "+key);const result=raw[key].map(normalizeStation);if(result.some(x=>!x))throw Error("В копии есть некорректная станция");return result}
  const favorites=rows("favorites"),history=rows("history",30),queue=rows("queue",30),custom=rows("custom");
  if(!Array.isArray(raw.playlists)||raw.playlists.length>100||!Array.isArray(raw.favoriteIds)||raw.favoriteIds.length>2000)throw Error("Некорректная библиотека");
  const playlists=raw.playlists.map(p=>{if(typeof p?.name!=="string"||!p.name.trim()||p.name.length>48||!Array.isArray(p.items)||p.items.length>1000)throw Error("Некорректная подборка");const items=p.items.map(normalizeStation);if(items.some(x=>!x))throw Error("Некорректная станция в подборке");return {name:p.name,items:uniqueStations(items)}});
  if(!["night","ocean","retro","light"].includes(settings.theme)||!Object.hasOwn(HOST_LINES,settings.hostMode)||!Number.isFinite(settings.volume)||settings.volume<0||settings.volume>1||typeof settings.muted!=="boolean"||typeof settings.advanced!=="boolean"||typeof settings.daylight!=="boolean"||(settings.autoFallback!==undefined&&typeof settings.autoFallback!=="boolean"))throw Error("Некорректные настройки");
  return {favorites,history,queue,custom,playlists,favoriteIds:raw.favoriteIds.filter(x=>typeof x==="string"&&x.length<=2300),settings,stats:data.stats,health:data.health}
}
function importFullLibrary(){
  const picker=document.createElement("input");picker.type="file";picker.accept=".json,application/json";
  picker.onchange=async()=>{
    try{
      const f=picker.files[0];if(!f)return;if(f.size>5_000_000)throw Error("Копия больше 5 МБ");
      const data=sanitizeFullLibrary(JSON.parse(await f.text()));
      const hint=document.createElement("p");hint.className="hint";hint.textContent="Существующие станции и подборки останутся. Одинаковые элементы объединятся, история и очередь сохранят свои ограничения. Настройки из копии будут применены; статистика объединится без суммирования дублей.";
      openModal("Объединить библиотеку?",[hint,
        menuButton("check","Импортировать и применить",()=>{try{applyFullBackup(data);closeModal();navigate("favorites");notify("Библиотека объединена")}catch(e){notify(e.message||"Не удалось сохранить копию")}},"primary"),
        menuButton("x","Отмена",closeModal)]);
    }catch(e){notify(e.message||"Не удалось прочитать копию")}
  };picker.click()
}
function applyFullBackup(d){
  RadioExperience.tick(player,true);
  const merged={favorites:uniqueStations([...library.favorites,...d.favorites]),history:uniqueStations([...library.history,...d.history]).slice(0,30),queue:uniqueStations([...library.queue,...d.queue]).slice(0,30),custom:uniqueStations([...library.custom,...d.custom]),playlists:library.playlists.map(p=>({name:p.name,items:[...p.items]}))};
  for(const p of d.playlists){const old=merged.playlists.find(q=>q.name===p.name);if(old)old.items=uniqueStations([...old.items,...p.items]);else merged.playlists.push(p)}
  const ids=new Set([...favoriteIds,...d.favoriteIds,...merged.favorites.map(stationId)]);
  const stats=RadioExperience.mergedStats(d.stats),health=RadioExperience.mergedHealth(d.health);
  const values={"favorite-stations":merged.favorites,"favorites":[...ids],history:merged.history,queue:merged.queue,custom:merged.custom,playlists:merged.playlists,
    "listen-stats-v1":stats,"signal-health-v1":health,theme:d.settings.theme,"host-mode":d.settings.hostMode,volume:d.settings.volume,muted:d.settings.muted,"advanced-mode":d.settings.advanced,"daylight-map":d.settings.daylight,"auto-fallback":d.settings.autoFallback??player.autoFallback};
  const old=new Map();try{for(const [k,v] of Object.entries(values)){const key="radio-online:"+k;old.set(key,localStorage.getItem(key));localStorage.setItem(key,JSON.stringify(v))}}catch{for(const [key,value] of old)try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{}throw Error("Не удалось сохранить. Освободите место в браузере.")}
  Object.assign(library,merged);favoriteIds.clear();ids.forEach(x=>favoriteIds.add(x));RadioExperience.applyImported(stats,health);
  document.documentElement.dataset.theme=d.settings.theme;hostMode=d.settings.hostMode;$("daylightToggle").checked=d.settings.daylight;$("advancedModeToggle").setAttribute("aria-expanded",d.settings.advanced);
  player.setFallback(d.settings.autoFallback??player.autoFallback);player.setVolume(d.settings.volume,d.settings.muted);renderDirectory();updatePlayer();updateLiveMap()
}
