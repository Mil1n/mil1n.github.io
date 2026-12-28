"use strict";

const titles = {
  home: "Радиостанции", radio: "Моё радио", map: "Радиостанции", search: "Поиск",
  history: "История", favorites: "Избранное", custom: "Мои станции", queue: "Очередь",
};
const emptyMessages = {
  history: "Здесь появятся станции, которые вы слушали.",
  favorites: "Нажмите на сердце рядом со станцией, чтобы сохранить её здесь.",
  queue: "Нажмите «…» на станции и выберите «Добавить в очередь».",
  custom: "Если знаете прямую ссылку на поток, добавьте его кнопкой «Своя станция».",
};
const quickGenres = {
  "Все": [], "Поп": ["pop", "поп"], "Рок": ["rock", "рок"], "Электроника": ["electro", "dance", "house", "techno", "trance"],
  "Джаз": ["jazz", "джаз"], "Хип-хоп": ["hip hop", "hip-hop", "rap", "hiphop"], "Чилаут": ["chill", "ambient", "lounge"],
  "Классика": ["classical", "классик"], "Новости": ["news", "talk", "новости"],
};
const presets = {
  work: ["night", ["jazz", "chill", "ambient"], 64],
  road: ["day", ["pop", "rock", "dance"], 128],
  news: ["news", ["news", "talk"], 64],
  retro: ["retro", ["retro", "oldies", "80s", "90s"], 64],
  russian: ["day", [], 64],
  random: ["day", [], 0],
};
const isCatalog = () => ["home", "radio", "map", "search"].includes(view);
const activePlaylist = () => library.playlists[Number(view.split("-")[1])];
let view = "home", selectedGenre = "Все", preset = "";
let countries = new Set(starterStations.map(s => s.countrycode));
let stations = starterStations, visible = [], limit = 36;
let queryTimer, pending, mapScale = 1;
let lastCatalogAttempt = 0, lastManualRefresh = -Infinity;
let installPrompt;
const player = new RadioPlayer({
  onChange: () => { updatePlayer(); RadioStudio.observe(); }, onPlaying: rememberPlay, onNext: nextStation,
  onPrevious: previousStation, onMessage: notify,
});
player.current = library.history[0] || starterStations[0];

function countryOptions() {
  const select = $("countrySelect");
  const code = select.value;
  select.replaceChildren(new Option("Все страны", ""));
  [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b), "ru"))
    .forEach(c => select.add(new Option(countryName(c), c)));
  select.value = code;
  highlightMap();
}

async function loadCountries() {
  const add = rows => {
    if (!Array.isArray(rows)) return;
    for (const country of rows) {
      const code = country?.iso_3166_1 || country?.countrycode;
      if (/^[A-Z]{2}$/.test(code)) countries.add(code);
    }
    countryOptions();
  };
  add(read("countries-cache", {})?.data || []);
  try {
    const data = await catalog.request("/countries");
    add(data);
    save("countries-cache", { data, savedAt: Date.now() });
  } catch { /* The starting set and cached countries stay available. */ }
}

function highlightMap() {
  $("countryLabel").textContent = countryName($("countrySelect").value) || "Все страны";
  for (const path of all("#world path[data-code]")) {
    path.classList.toggle("available", countries.has(path.dataset.code));
    path.classList.toggle("selected", path.dataset.code === $("countrySelect").value);
  }
}

function loadMap() {
  if ($("world").childElementCount) return;
  if (typeof worldPaths === "undefined") {
    if ($("mapData")) return;
    const script = document.createElement("script");
    script.id = "mapData";
    script.src = "assets/world.js";
    script.onload = loadMap;
    script.onerror = () => {
      script.remove();
      $("mapTip").textContent = "Не удалось открыть карту. Выберите страну в списке.";
    };
    document.head.append(script);
    return;
  }
  for (const [code, d] of Object.entries(worldPaths)) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.dataset.code = code;
    const title = document.createElementNS(path.namespaceURI, "title");
    title.textContent = countryName(code);
    path.append(title);
    path.onclick = () => {
      countries.add(code);
      countryOptions();
      $("countrySelect").value = code;
      countryChange();
    };
    $("world").append(path);
  }
  // City markers for the travel routes, in the same projection as the countries.
  const cities = [[-122,38], [38,56], [2,49], [0,51.5], [7,47], [16,48], [13,52], [5,52],
    [-22,64], [-47,-24], [-74,45], [145,-38]];
  for (const [lon, lat] of cities) {
    const pin = document.createElementNS($("world").namespaceURI, "circle");
    pin.setAttribute("class", "pin");
    pin.setAttribute("cx", (lon + 180) * 5);
    pin.setAttribute("cy", (85 - lat) * 5);
    pin.setAttribute("r", 6);
    $("world").append(pin);
  }
  highlightMap();
  updateLiveMap();
  renderStationPins();
}

function renderStationPins() {
  const world=$("world");
  world.querySelectorAll(".station-pin").forEach(n=>n.remove());
  if (view!=="map"||!world.childElementCount)return;
  const located=visible.slice(0,200).filter(s=>Number.isFinite(s.geo_lat)&&Number.isFinite(s.geo_long)).slice(0,100);
  for(const s of located){
    const pin=document.createElementNS(world.namespaceURI,"circle");
    pin.setAttribute("class","station-pin");pin.setAttribute("cx",(s.geo_long+180)*5);pin.setAttribute("cy",Math.max(3,Math.min(747,(85-s.geo_lat)*5)));pin.setAttribute("r",5);
    pin.setAttribute("tabindex","0");pin.setAttribute("role","button");pin.setAttribute("aria-label",s.name);
    const title=document.createElementNS(world.namespaceURI,"title");title.textContent=s.name;pin.append(title);
    const show=()=>{const i=visible.indexOf(s);if(i>=limit){limit=i+1;renderDirectory()}document.querySelector('.station[data-index="'+i+'"]')?.scrollIntoView({block:'center',behavior:'smooth'})};
    pin.onclick=show;pin.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show()}};
    world.append(pin);
  }
  $("stationPinCount").textContent=located.length ? "Станций с координатами на карте: "+located.length : "Для текущего списка каталог не содержит координат.";
}

function scaleMap(scale) {
  const frame = $("world").parentElement;
  const x = (frame.scrollLeft + frame.clientWidth / 2) / frame.scrollWidth;
  const y = (frame.scrollTop + frame.clientHeight / 2) / frame.scrollHeight;
  mapScale = Math.max(1, Math.min(5, scale));
  $("world").style.width = `${mapScale * 100}%`;
  frame.scrollLeft = frame.scrollWidth * x - frame.clientWidth / 2;
  frame.scrollTop = frame.scrollHeight * y - frame.clientHeight / 2;
}

function status(message, retry = false) {
  $("statusLine").textContent = message;
  $("catalogRefresh").disabled = !!pending && message.startsWith("Обновляем");
  $("retry").hidden = !retry;
}

function fillFilter(id, title, values) {
  const el = $(id);
  const old = el.value;
  const options = [...new Set(values)].sort((a, b) => a.localeCompare(b, "ru"));
  el.replaceChildren(new Option(title, ""), ...options.map(tag => new Option(tag, tag)));
  if (old && !options.includes(old)) el.add(new Option(old,old));
  if (old) el.value = old;
}

function setStations(items) {
  stations = uniqueStations(items);
  // Older exports kept favourite IDs separately from station records.
  const stored = new Set(library.favorites.map(stationId));
  const recovered = stations.filter(s => favoriteIds.has(stationId(s)) && !stored.has(stationId(s)));
  if (recovered.length) {
    library.favorites.push(...recovered);
    saveFavorites();
  }
  fillFilter("genreFilter", "Все жанры", stations.flatMap(s => splitTags(s.tags)));
  fillFilter("languageFilter", "Все языки", stations.flatMap(s => splitTags(s.language)));
  renderDirectory();
}

function refreshCatalog({ preserveLimit = false, forceChecks = false } = {}) {
  clearTimeout(queryTimer);
  pending?.abort();
  if (!preserveLimit) limit = 36;
  if (!isCatalog()) return renderDirectory();
  const controller = new AbortController();
  pending = controller;
  const query = $("searchInput").value.trim();
  const code = $("countrySelect").value;
  const russian = $("russianGlobal").checked;
  const params = {};
  if (query) params.name = query;
  if (code) params.countrycode = code;
  if (russian) params.language = "russian";
  const cacheKey = russian ? "russian" : (code || "world");
  const cached = catalog.cached(cacheKey);
  const cachedAt = catalog.cachedAt(cacheKey);
  if (cachedAt) starterChecks.accept(cached, cachedAt);
  const local = uniqueStations([...starterStations, ...cached, ...(query ? [...library.custom, ...library.favorites] : [])])
    .filter(s => (!code || s.countrycode === code) &&
      (!russian || s.language.toLowerCase().includes("russian")) &&
      (!query || [s.name, s.tags, s.language, locationName(s)].join(" ").toLowerCase().includes(query.toLowerCase())));
  setStations(local);
  if (!navigator.onLine) {
    status("Устройство без сети · " + (cachedAt ? "копия от " + checkDate(cachedAt) : "встроенный список"), true);
    return;
  }
  lastCatalogAttempt = Date.now();
  status("Обновляем каталог…");
  const load = async () => {
    try {
      const remote = await catalog.stations(params, controller.signal);
      if (controller.signal.aborted) return;
      if (!query && !code && !russian && !remote.length) throw new Error("Пустой каталог");
      starterChecks.accept(remote);
      if (!query) catalog.remember(cacheKey, remote);
      const starters = local.filter(s => starterStations.includes(s) || query);
      setStations([...starters, ...remote]);
      status("Radio Browser · получен " + checkDate(Date.now()));
      void starterChecks.refresh(controller.signal, forceChecks, refreshChecks);
    } catch {
      if (controller.signal.aborted) return;
      status(cached.length ? "Каталог недоступен · копия от " + checkDate(cachedAt) :
        "Каталог недоступен · встроенный список", true);
      // A server outage is not a station failure. Cached timestamps remain intact.
    }
  };
  queryTimer = setTimeout(load, query ? 350 : 0);
}

function filteredStations() {
  const tags = presets[preset]?.[1] || quickGenres[selectedGenre];
  const genreTag = $("genreFilter").value;
  const lang = $("languageFilter").value;
  const min = Number($("bitrateFilter").value);
  const list = stations.filter(s => {
    const genres = splitTags(s.tags);
    return (!genreTag || genres.includes(genreTag)) &&
      (!tags.length || tags.some(tag => genres.some(g => g.includes(tag)))) &&
      (!lang || splitTags(s.language).includes(lang)) && s.bitrate >= min &&
      (!$("verifiedOnly").checked || directoryStatus(s).state === "verified");
  });
  const sort = $("sortSelect").value;
  const sorts = {
    votes: (a, b) => (b.votes || 0) - (a.votes || 0),
    name: (a, b) => a.name.localeCompare(b.name, "ru"),
    language: (a, b) => a.language.localeCompare(b.language),
    bitrate: (a, b) => b.bitrate - a.bitrate,
    stability: (a, b) => RadioExperience.score(b) - RadioExperience.score(a) || (b.votes || 0) - (a.votes || 0),
  };
  const ranked = view === "radio" ? recommend(list, library.history, library.favorites) : list;
  return sorts[sort] ? ranked.sort(sorts[sort]) : ranked;
}

function libraryControls() {
  const actions = $("libraryControls");
  actions.replaceChildren();
  const add = (symbol, text, click) => actions.append(menuButton(symbol, text, click, "subtle"));
  if (view === "favorites") {
    add("download", "Экспорт", exportFavorites);
    add("upload", "Импорт", importFavorites);
  } else if (view === "history" || view === "queue") {
    if (library[view].length) add("trash-2", "Очистить", () => confirmAction("Очистить список?", "Очистить", () => {
      library[view] = [];
      save(view, []);
      renderDirectory();
    }));
  } else if (view.startsWith("playlist-")) {
    add("trash-2", "Удалить", () => confirmAction("Удалить подборку?", "Удалить", () => {
      library.playlists.splice(library.playlists.indexOf(activePlaylist()), 1);
      save("playlists", library.playlists);
      navigate("home");
    }));
  } else if (view === "custom") add("plus", "Своя станция", customStation);
}

function renderDirectory() {
  const browsing = isCatalog();
  visible = browsing ? filteredStations() : activePlaylist()?.items || library[view];
  $("pageTitle").textContent = titles[view] || activePlaylist().name;
  $("pageNote").hidden = view !== "radio";
  if (view === "radio") $("pageNote").textContent = library.history.length || library.favorites.length
    ? "Подобрали по жанрам, языкам и странам из истории и избранного."
    : "Послушайте пару станций или добавьте их в избранное, чтобы настроить рекомендации.";
  $("hero").hidden = view !== "home";
  $("mapPanel").hidden = view !== "map";
  $("catalogControls").hidden = $("genres").hidden = $("directoryStatus").hidden = !browsing;
  $("filters").hidden = !browsing || $("advancedModeToggle").getAttribute("aria-expanded") !== "true";
  for (const el of all("[data-view]")) {
    if (el !== document.body && el.dataset.view === view) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  }
  all("#genres button").forEach(b => b.setAttribute("aria-pressed", b.textContent === selectedGenre && !preset));
  all("[data-preset]").forEach(b => b.classList.toggle("on", b.dataset.preset === preset));
  $("playlists").replaceChildren(...playlistButtons());
  $("favCount").textContent = library.favorites.length || "";
  $("queueCount").textContent = library.queue.length || "";
  libraryControls();
  $("empty").hidden = !!visible.length;
  $("empty").textContent = emptyMessages[view] || (browsing ?
    "Станций нет. Попробуйте другой запрос, страну или жанр." : "Добавляйте станции через меню «…» → «Мои подборки».");
  $("showMore").hidden = visible.length <= limit;
  $("stationList").innerHTML = visible.slice(0, limit).map((s, i) => `
    <li class="station" data-index="${i}">
      <button class="station-main" data-action="play" aria-label="Слушать ${esc(s.name)}">
        ${artwork(s, "", true)}
        <span class="titles"><strong>${esc(s.name)}</strong><small>${esc(summary(s))}</small><small class="signal-badge ${RadioExperience.className(s)}" title="${esc(RadioExperience.catalogLabel(s))}">${esc(RadioExperience.catalogLabel(s))}</small><small class="playback-badge" ${RadioExperience.playbackLabel(s)?"":"hidden"}>${esc(RadioExperience.playbackLabel(s))}</small></span>
      </button>
      <button class="round fav" data-action="favorite">${icon("heart")}</button>
      <button class="round" data-action="more" aria-label="Меню станции ${esc(s.name)}" title="Очередь, подборки и ссылка">${icon("ellipsis")}</button>
    </li>`).join("");
  syncCards();
  renderStationPins();
}

function syncCards() {
  for (const el of all(".station")) {
    const id = stationId(visible[el.dataset.index]);
    const favorite = favoriteIds.has(id);
    const button = el.querySelector(".fav");
    button.setAttribute("aria-pressed", favorite);
    button.title = favorite ? "Убрать из избранного" : "Добавить в избранное";
    button.setAttribute("aria-label", button.title);
    const signal=el.querySelector(".signal-badge"),station=visible[el.dataset.index];
    if(signal){signal.textContent=signal.title=RadioExperience.catalogLabel(station);signal.className="signal-badge "+RadioExperience.className(station)}
    const played=el.querySelector(".playback-badge");
    if(played){played.textContent=played.title=RadioExperience.playbackLabel(station);played.hidden=!played.textContent;played.className="playback-badge "+(RadioExperience.status(station)?.status==="failed"?"bad":"ok")}
    el.classList.toggle("failed", player.failed.has(id));
    el.classList.toggle("active", player.state === "playing" && stationId(player.current) === id);
  }
}

function selectStation(index) {
  const s = view === "queue" ? removeQueue(index) : visible[index];
  if (stationId(s) === stationId(player.current) && player.active && view !== "queue") player.pause();
  else tune(s);
}

function resetFilters() {
  $("countrySelect").value = $("genreFilter").value = $("languageFilter").value = "";
  $("bitrateFilter").value = "0";
  $("sortSelect").value = "default";
  $("verifiedOnly").checked = $("russianGlobal").checked = false;
  selectedGenre = "Все";
  preset = "";
  highlightMap();
}

function countryChange() {
  const code = $("countrySelect").value;
  resetFilters();
  $("countrySelect").value = code;
  highlightMap();
  refreshCatalog();
}

function navigate(key) {
  closeModal();
  view = key;
  document.body.dataset.view = key;
  if (key !== "search") $("searchInput").value = "";
  resetFilters();
  if (key === "map") {loadMap();updateLiveMap()}
  refreshCatalog();
  window.scrollTo(0, 0);
  if (key === "search") $("searchInput").focus();
}

function mobileMenu() {
  const links = [["sparkles", "radio"], ["earth", "map"], ["list-music", "queue"], ["radio", "custom"]]
    .map(([symbol, key]) => menuButton(symbol, titles[key], () => navigate(key)));
  openModal("Ещё", [
    ...links,
    menuButton("radio", "Radio Studio", () => RadioStudio.open()),
    menuButton("history", "Радиоотчёт", () => RadioExperience.wrapped(player)),
    menuButton("download", "Копия библиотеки", fullLibraryBackup),
    menuButton("radar", player.mode === "scan" ? "Остановить сканер" : "Сканер эфира", () => startMode("scan")),
    menuButton("circle-plus", "Создать подборку", () => createPlaylist()),
    ...playlistButtons(),
    ...(installPrompt ? [menuButton("download", "Установить", install)] : []),
  ]);
}

function install() {
  if (!installPrompt) return;
  closeModal();
  installPrompt.prompt();
  installPrompt = null;
  $("installBtn").hidden = true;
}

all("button[data-view]").forEach(b => { b.onclick = () => navigate(b.dataset.view); });
$("stationList").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  const i = Number(button.closest("li").dataset.index);
  if (button.dataset.action === "favorite") toggleFavorite(visible[i]);
  if (button.dataset.action === "more") stationMenu(visible[i], i);
  if (button.dataset.action === "play") selectStation(i);
};

$("searchInput").oninput = () => {
  if (view !== "search") navigate("search");
  else refreshCatalog();
};
$("countrySelect").onchange = countryChange;
$("russianGlobal").onchange = () => {
  $("countrySelect").value = "";
  preset = "";
  highlightMap();
  refreshCatalog();
};
$("advancedModeToggle").onclick = () => {
  const expanded = $("filters").hidden;
  $("filters").hidden = !expanded;
  $("advancedModeToggle").setAttribute("aria-expanded", expanded);
  save("advanced-mode", expanded);
};
$("resetFilters").onclick = () => { resetFilters(); refreshCatalog(); };
for (const id of ["genreFilter", "languageFilter", "bitrateFilter", "verifiedOnly", "sortSelect"]) {
  $(id).onchange = () => {
    if (id === "genreFilter") {
      selectedGenre = "Все";
      preset = "";
    }
    limit = 36;
    renderDirectory();
  };
}
for (const label of Object.keys(quickGenres)) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = () => {
    limit = 36;
    selectedGenre = label;
    $("genreFilter").value = "";
    preset = "";
    renderDirectory();
  };
  $("genres").append(button);
}
all("[data-preset]").forEach(button => {
  button.onclick = () => {
    resetFilters();
    preset = button.dataset.preset;
    hostMode = presets[preset][0];
    updateHost(player.current);
    $("bitrateFilter").value = presets[preset][2];
    if (preset === "russian") $("russianGlobal").checked = true;
    if (preset === "random") $("countrySelect").value = random([...countries]);
    highlightMap();
    refreshCatalog();
  };
});
$("zoomIn").onclick = () => scaleMap(mapScale + 1);
$("zoomOut").onclick = () => scaleMap(mapScale - 1);
$("zoomReset").onclick = () => scaleMap(1);
function refreshChecks() {
  if (isCatalog() && ($("verifiedOnly").checked || $("sortSelect").value === "stability")) renderDirectory();
  else syncCards();
}
function manualCatalogRefresh() {
  if (Date.now() - lastManualRefresh < 60000) { notify("Повторное обновление доступно через минуту"); return; }
  lastManualRefresh = Date.now();
  loadCountries(); refreshCatalog({ preserveLimit:true, forceChecks:true });
}
$("retry").onclick = $("catalogRefresh").onclick = manualCatalogRefresh;
function refreshVisibleCatalog() {
  if (document.hidden || !navigator.onLine || !isCatalog()) return;
  refreshChecks();
  if (Date.now() - lastCatalogAttempt >= CATALOG_REFRESH_INTERVAL) refreshCatalog({ preserveLimit:true });
}
document.addEventListener("visibilitychange", refreshVisibleCatalog);
window.addEventListener("online", () => { if (!document.hidden && isCatalog()) refreshCatalog({preserveLimit:true}); });
window.addEventListener("offline", () => { if (isCatalog()) refreshCatalog({preserveLimit:true}); });
setInterval(refreshVisibleCatalog, 60000);
$("showMore").onclick = () => { limit += 36; renderDirectory(); };
$("addStation").onclick = customStation;
$("newPlaylist").onclick = () => createPlaylist();
$("settingsBtn").onclick = settingsMenu;
$("menuBtn").onclick = mobileMenu;
$("playPauseBtn").onclick = togglePlayback;
$("prevStation").onclick = previousStation;
$("nextStation").onclick = () => nextStation();
$("shuffleStation").onclick = shuffleStation;
$("timerBtn").onclick = timerMenu;
$("muteBtn").onclick = () => player.setVolume(player.volume, !player.muted);
$("volumeControl").oninput = e => player.setVolume(e.target.value / 100);
$("expandPlayer").onclick = fullPlayer;
$("currentFav").onclick = () => toggleFavorite(player.current);
$("shareBtn").onclick = () => shareStation(player.current);
$("scanBtn").onclick = () => startMode("scan");
let listeningProfiles=read("filter-profiles-v1",[]);
if(!Array.isArray(listeningProfiles))listeningProfiles=[];
listeningProfiles=listeningProfiles.filter(p=>p&&typeof p.name==="string"&&p.name.length<=40&&p.filters&&typeof p.filters==="object").slice(0,20);
function showListeningProfiles() {
  $("profileSelect").replaceChildren(new Option("Мои профили прослушивания",""),...listeningProfiles.map((p,i)=>new Option(p.name,String(i))));
}
function profileFilters() {
  return {country:$("countrySelect").value,genre:$("genreFilter").value,language:$("languageFilter").value,bitrate:$("bitrateFilter").value,sort:$("sortSelect").value,verified:$("verifiedOnly").checked,russian:$("russianGlobal").checked};
}
$("saveListeningProfile").onclick=()=>{
  const name=prompt("Название профиля (до 40 символов)","")?.trim();
  if(!name)return;
  if(name.length>40||listeningProfiles.length>=20){notify("До 20 профилей и 40 символов в названии");return;}
  listeningProfiles.push({name,filters:profileFilters()});save("filter-profiles-v1",listeningProfiles);showListeningProfiles();
};
$("profileSelect").onchange=()=>{
  if($("profileSelect").value==="")return;
  const f=listeningProfiles[Number($("profileSelect").value)]?.filters;if(!f)return;
  resetFilters();
  if(/^[A-Z]{2}$/.test(f.country||"")){countries.add(f.country);countryOptions();$("countrySelect").value=f.country}
  for(const [id,field] of [["genreFilter","genre"],["languageFilter","language"]]){
    const select=$(id),value=typeof f[field]==="string"?f[field].slice(0,160):"";
    if(value&&!Array.from(select.options).some(o=>o.value===value))select.add(new Option(value,value));select.value=value;
  }
  for(const [id,field] of [["bitrateFilter","bitrate"],["sortSelect","sort"]])if(Array.from($(id).options).some(o=>o.value===f[field]))$(id).value=f[field];
  $("verifiedOnly").checked=f.verified===true;$("russianGlobal").checked=f.russian===true;
  highlightMap();refreshCatalog();
};
$("deleteListeningProfile").onclick=()=>{
  if($("profileSelect").value==="")return;
  const i=Number($("profileSelect").value);
  if(!confirm("Удалить выбранный профиль?"))return;
  listeningProfiles.splice(i,1);save("filter-profiles-v1",listeningProfiles);showListeningProfiles();
};
showListeningProfiles();
$("wrappedBtn").onclick = () => RadioExperience.wrapped(player);
$("fullBackupBtn").onclick = fullLibraryBackup;
$("daylightToggle").checked = read("daylight-map", true) !== false;
$("daylightToggle").onchange = () => {save("daylight-map", $("daylightToggle").checked);updateLiveMap()};
$("travelBtn").onclick = () => startMode("travel");
$("stay").onclick = () => player.setMode("");
$("modeLabel").onclick = () => {
  if (player.mode === "travel") navigate("home");
  else fullPlayer();
};
$("installBtn").onclick = install;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
  $("installBtn").hidden = false;
});
window.addEventListener("keydown", event => {
  if ($("modal").open || event.altKey || event.ctrlKey || event.metaKey ||
      ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (event.key === " " && document.activeElement.tagName !== "BUTTON") {
    event.preventDefault();
    togglePlayback();
  }
  if (event.code === "KeyN") nextStation();
  if (event.key === "/") {
    event.preventDefault();
    navigate("search");
  }
});
window.addEventListener("hashchange", readSharedStation);
document.documentElement.dataset.theme = read("theme", "night");
$("advancedModeToggle").setAttribute("aria-expanded", !!read("advanced-mode", false));
RadioStudio.init({
  player, library,
  stations: () => uniqueStations([player.current,...library.favorites,...library.history,...library.custom,
    ...library.playlists.flatMap(list => list.items),...library.queue,...visible,...stations,...starterStations]),
  tune, toggle:togglePlayback, next:() => nextStation(), previous:previousStation, notify
});
navigate("home");
updatePlayer();
readSharedStation();
loadCountries();
setInterval(updateTimers, 1000);
setInterval(()=>RadioExperience.tick(player),1000);
setInterval(()=>{if(view==="map")updateLiveMap()},60000);
window.addEventListener("pagehide",()=>RadioExperience.tick(player,true));
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./service-worker.js").catch(() => {});
}
