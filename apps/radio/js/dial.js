const HOST_LINES = {
  night: [
    ({ name, tags }) => `${name} уже в эфире. Неон чуть тише, мысли чуть громче — ${tags} ложится ровно в ночь.`,
    ({ name }) => `Остаёмся на связи с ${name}. Короткая пауза для города — и снова в музыку.`,
    ({ name, country }) => `${country} присылает сигнал через ночные окна. Это ${name}, включайся ближе.`,
    ({ tags }) => `Без лишних слов: ${tags} для тех, кто не спешит выключать город.`,
  ],
  day: [
    ({ name, tags }) => `${name} врывается в день. ${tags} на максимум — ловим ритм и двигаемся дальше.`,
    ({ name }) => `Включили ${name}. Хороший повод сделать громче и забрать этот темп себе.`,
    ({ country }) => `${country} на линии, и звучит бодро. Следующая волна уже заряжает маршрут.`,
    ({ tags }) => `Быстро, ярко, без пауз: ${tags} подкидывает энергии прямо сейчас.`,
  ],
  news: [
    ({ name, country }) => `${name} держит информационную линию из ${country}. Слушаем факты, контекст и голос города.`,
    ({ tags }) => `В эфире новостной радар: ${tags}. Проверяем, чем живёт этот час.`,
  ],
  retro: [
    ({ name }) => `${name} достаёт тёплый винил из памяти. Настраиваемся на ретро без пыли и суеты.`,
    ({ country, tags }) => `${country} звучит как открытка из прошлого: ${tags} и немного лампового шума.`,
  ],
  rock: [
    ({ name }) => `${name} поднимает усилители. Гитары на старте — держим громкость уверенно.`,
    ({ tags }) => `Риффы, драйв и ${tags}. Эта волна не просит разрешения быть громкой.`,
  ],
};

let hostMode = read("host-mode", "night");
let hostText = "";
let lastCover;
let lastAmbient;

function updateHost(s) {
  const lines = HOST_LINES[hostMode] || HOST_LINES.night;
  const context = { name: s.name, country: locationName(s), tags: genre(s) || "музыка" };
  hostText = random(lines.map(make => make(context)).filter(line => line !== hostText));
  if ($("hostLine")) $("hostLine").textContent = hostText;
}

function tune(s) {
  player.setMode("");
  player.play(s);
}

function togglePlayback() {
  if (player.active) player.pause();
  else if (player.state === "idle" && library.queue.length) nextStation();
  else player.play(player.current, { resume: player.state === "paused" });
}

function previousStation() {
  const previous = library.history.find(s => stationId(s) !== stationId(player.current));
  const index = visible.findIndex(s => stationId(s) === stationId(player.current));
  const fallback = visible[index > 0 ? index - 1 : visible.length - 1];
  if (previous || fallback) tune(previous || fallback);
}

let scanPool = [];
function nextStation(automatic = false) {
  const current = player.current;
  const allowed = s => !automatic || !player.failed.has(stationId(s));
  const prefer = list => {if (!automatic) return list;const healthy=list.filter(s => RadioExperience.status(s)?.status !== "failed");const candidates=healthy.length?healthy:list;return candidates.filter(s=>directoryStatus(s).state!=="unavailable").concat(candidates.filter(s=>directoryStatus(s).state==="unavailable"))};
  let next;
  if (player.mode === "travel") {
    const choices = prefer(starterStations.filter(s => s.countrycode !== current?.countrycode && allowed(s)));
    const code = random([...new Set(choices.map(s => s.countrycode))]);
    next = random(choices.filter(s => s.countrycode === code));
  } else if (player.mode === "scan") {
    next = random(prefer(scanPool.filter(s => stationId(s) !== stationId(current) && allowed(s))));
  } else {
    while (library.queue.length && !next) {
      const queued = removeQueue(0);
      if (allowed(queued)) next = queued;
    }
    const index = visible.findIndex(s => stationId(s) === stationId(current));
    if (!next) {const ordered=[];for(let i=1;i<=visible.length;i++){const candidate=visible[(index+i)%visible.length];if(allowed(candidate))ordered.push(candidate)}next=prefer(ordered)[0]}
  }
  if (!next) {
    if (!automatic) notify("Нет другой станции в этом списке");
    return false;
  }
  player.play(next, { automatic });
  return true;
}

function shuffleStation() {
  const station = random(visible.filter(s => stationId(s) !== stationId(player.current)));
  if (station) tune(station);
  else notify("В списке нет других станций");
}

function startMode(mode) {
  closeModal();
  if (player.mode === mode) return player.setMode("");
  if (mode === "scan") {
    scanPool = uniqueStations(visible);
    if (scanPool.length < 2) return notify("Для сканера нужны хотя бы две станции в списке");
  }
  player.setMode(mode);
  nextStation();
}

function updateTimers() {
  const { mode, state, current, sleepEnd } = player;
  if (mode) {
    const code = current?.countrycode;
    const remaining = state === "playing" ? player.deadline - Date.now() : player.remaining;
    $("modeTime").textContent = clock(remaining);
    if (mode === "travel" && destinations[code]) {
      const [city, timeZone, fact] = destinations[code];
      const time = new Date().toLocaleTimeString("ru", { timeZone, hour: "2-digit", minute: "2-digit" });
      $("heroTitle").textContent = `${countryFlag(code)} ${countryName(code)}`;
      $("heroText").textContent = `${city}, ${time}. ${fact}`;
      $("modeLabel").textContent = `${countryFlag(code)} ${city} · ${time}`;
    } else $("modeLabel").textContent = "Сканер эфира";
  }
  const timer = sleepEnd ? `Сон через ${clock(sleepEnd - Date.now())}` : "Таймер сна";
  $("timerBtn").title = timer;
  if ($("sleepTimerStatus")) $("sleepTimerStatus").textContent = timer;
}

function updatePlayer() {
  const { state, current: s, track, mode, muted, volume } = player;
  const percent = Math.round(volume * 100);
  const muteLabel = muted ? "Включить звук" : "Выключить звук";
  for (const [button, slider] of [[$("muteBtn"), $("volumeControl")], [$("fullMute"), $("fullVolume")]]) {
    if (!button || !slider) continue;
    button.innerHTML = icon(muted || !volume ? "volume-x" : "volume-2");
    button.title = muteLabel;
    button.setAttribute("aria-label", muteLabel);
    button.setAttribute("aria-pressed", String(muted));
    slider.value = String(percent);
    slider.setAttribute("aria-valuetext", percent + "%" + (muted ? " · без звука" : ""));
  }
  $("volumeValue").textContent = percent + "%";
  if (!s) return;
  const playing = state === "playing";
  const labels = {
    reconnecting: "Переподключение…", connecting: "Подключение…",
    offline: "Нет сети по данным браузера", error: "Не удалось включить эфир", paused: "Пауза",
  };
  const meta = track ? [track.artist, track.title].filter(Boolean).join(" — ") : summary(s);
  document.body.classList.toggle("is-playing", playing);
  $("currentName").textContent = s.name;
  $("currentInfo").textContent = labels[state] || meta;
  $("currentInfo").title = [labels[state] || meta, RadioExperience.label(s)].filter(Boolean).join(" · ");
  document.title = playing ? `${track?.title || s.name} · Radio Online` : "Radio Online — радио со всего мира";
  const coverKey = stationId(s) + (track?.cover || "");
  if (lastCover !== coverKey) {
    lastCover = coverKey;
    $("cover").innerHTML = artwork(s, track?.cover, true);
    if ($("fullCover")) $("fullCover").innerHTML = artwork(s, track?.cover);
  }
  if (playing && lastAmbient !== stationId(s)) {
    lastAmbient = stationId(s);
    $("ambient").innerHTML = artwork(s);
  }
  const favorite = favoriteIds.has(stationId(s));
  $("currentFav").setAttribute("aria-pressed", favorite);
  $("currentFav").title = favorite ? "Убрать из избранного" : "Добавить в избранное";
  $("timerBtn").classList.toggle("on", !!player.sleepEnd);
  const title = player.active ? "Пауза" : "Включить";
  for (const button of [$("playPauseBtn"), $("fullPlay")].filter(Boolean)) {
    button.innerHTML = icon(player.active ? "pause" : "play");
    button.setAttribute("aria-label", title);
    button.title = title;
  }
  if ($("fullName")) {
    $("fullName").textContent = s.name;
    $("trackMeta").textContent = labels[state] || meta;
    $("fullFav").setAttribute("aria-pressed", favorite);
  }
  $("modeBar").hidden = !mode;
  $("scanBtn").classList.toggle("on", mode === "scan");
  const travel = mode === "travel";
  $("travelBtn").innerHTML = travel ? `${icon("check")}Остаться на волне` : `${icon("play")}Начать путешествие`;
  if (!travel) {
    $("heroTitle").textContent = "Вокруг света";
    $("heroText").textContent = "Новая страна и станция каждые 3 минуты";
  }
  updateTimers();
  syncCards();
}

function fullPlayer() {
  if (!hostText) updateHost(player.current);
  openModal("Эфир", `<div class="stack compact">
    <div id="fullCover">${artwork(player.current, player.track?.cover)}</div>
    <div><h3 id="fullName"></h3><p class="hint" id="trackMeta"></p></div>
    <div class="actions">
      <button class="round" id="fullRandom" aria-label="Случайная">${icon("shuffle")}</button>
      <button class="round" id="fullPrev" aria-label="Предыдущая">${icon("skip-back")}</button>
      <button class="round primary" id="fullPlay"></button>
      <button class="round" id="fullNext" aria-label="Следующая">${icon("skip-forward")}</button>
      <button class="round" id="fullTimer" aria-label="Таймер сна">${icon("moon")}</button>
    </div>
    <div class="actions">
      <button class="round" id="fullMute" aria-label="Звук"></button>
      <input id="fullVolume" aria-label="Громкость" type="range" min="0" max="100">
    </div>
    <div class="actions">
      <button class="round" id="fullFav" aria-label="Избранное">${icon("heart")}</button>
      <button class="round" id="fullQueue" aria-label="В очередь">${icon("list-plus")}</button>
      <button class="round" id="fullList" aria-label="В подборку">${icon("folder-plus")}</button>
      <button class="round" id="fullShare" aria-label="Поделиться">${icon("share-2")}</button>
    </div>
    <section class="pro-player"><div class="pro-head"><b>PRO PLAYER</b><button id="theaterBtn" class="subtle">На весь экран</button></div><canvas id="spectrumCanvas" width="640" height="130" aria-label="Спектр звука"></canvas><p class="hint" id="dspStatus">Аудиообработка выключена</p><button id="dspToggle" class="subtle">Включить эквалайзер</button><div class="eq-sliders"><label>Бас<input id="eq-bass" type="range" min="-10" max="10" value="0"></label><label>Середина<input id="eq-mid" type="range" min="-10" max="10" value="0"></label><label>Верх<input id="eq-treble" type="range" min="-10" max="10" value="0"></label></div><button id="eqReset" class="text-btn">Сбросить эквалайзер</button><p class="hint">Для совместимых потоков. При ограничении CORS приложение вернётся к обычному радио.</p></section>
    <p id="hostLine">${esc(hostText)}</p>
    <button id="newHostLine" class="text-btn">Новая реплика ведущего</button>
  </div>`, "player");
  $("fullPlay").onclick = togglePlayback;
  $("fullRandom").onclick = shuffleStation;
  $("fullPrev").onclick = previousStation;
  $("fullNext").onclick = () => nextStation();
  $("fullFav").onclick = () => toggleFavorite(player.current);
  $("fullShare").onclick = () => shareStation(player.current);
  $("fullQueue").onclick = () => addQueue(player.current);
  $("fullList").onclick = () => choosePlaylist(player.current);
  $("fullTimer").onclick = timerMenu;
  $("fullMute").onclick = () => $("muteBtn").click();
  $("fullVolume").oninput = e => player.setVolume(e.target.value / 100);
  $("newHostLine").onclick = () => updateHost(player.current);
  RadioDSP.bind(player);
  updatePlayer();
}

function timerMenu() {
  const status = document.createElement("p");
  status.id = "sleepTimerStatus";
  openModal("Таймер сна", [status, ...[15, 30, 60, 90, 0].map(minutes =>
    menuButton(minutes ? "moon" : "x", minutes ? `${minutes} мин` : "Выключить таймер", () => {
      player.setSleep(minutes);
      closeModal();
      notify(minutes ? `Остановим эфир через ${minutes} мин` : "Таймер выключен");
    }))]);
  updateTimers();
}

function settingsMenu() {
  openModal("Настройки", `<div class="stack">
    <label class="field">Оформление<select id="themeSelect">
      <option value="night">Night Neon</option><option value="ocean">Ocean</option>
      <option value="retro">Retro FM</option><option value="light">Light</option>
    </select></label>
    <label class="field">Ведущий в плеере<select id="hostMode">
      <option value="night">Ночной</option><option value="day">Дневной</option><option value="rock">Рок</option>
      <option value="news">Новости</option><option value="retro">Ретро</option>
    </select></label>
    <label class="field"><span><input id="autoFallback" type="checkbox" ${player.autoFallback?"checked":""}> Автопереход на другую станцию при сбое</span></label>
    <p class="hint">Если отключено, при сбое плеер останется на выбранной станции. Громкость и список не изменятся.</p>
    <button class="subtle" id="radioBackup">Копия библиотеки</button>
    <button class="subtle" id="sleepTimer">${icon("moon")}Таймер сна</button>
    <p class="hint">Пробел — воспроизведение или пауза. N — следующая станция. / — поиск.</p>
  </div>`);
  $("themeSelect").value = document.documentElement.dataset.theme;
  $("themeSelect").onchange = e => {
    document.documentElement.dataset.theme = e.target.value;
    save("theme", e.target.value);
  };
  $("hostMode").value = hostMode;
  $("hostMode").onchange = e => {
    hostMode = e.target.value;
    save("host-mode", hostMode);
    updateHost(player.current);
  };
  $("autoFallback").onchange = e => player.setFallback(e.target.checked);
  $("sleepTimer").onclick = timerMenu;
  $("radioBackup").onclick = fullLibraryBackup;
}
