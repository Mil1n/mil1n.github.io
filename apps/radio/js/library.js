const library = {
  favorites: savedStations("favorite-stations"),
  history: savedStations("history"),
  queue: savedStations("queue"),
  custom: savedStations("custom"),
  playlists: read("playlists", []),
};
if (!Array.isArray(library.playlists)) library.playlists = [];
library.playlists = library.playlists.filter(p => p && typeof p.name === "string" && Array.isArray(p.items))
  .map(p => ({ name: p.name, items: uniqueStations(p.items.map(normalizeStation)) }));
const favoriteIds = new Set(library.favorites.map(stationId));
const oldIds = read("favorites", []);
if (Array.isArray(oldIds)) oldIds.forEach(id => favoriteIds.add(id));

function saveFavorites() {
  save("favorite-stations", library.favorites);
  save("favorites", [...favoriteIds]);
}

function toggleFavorite(s) {
  const id = stationId(s);
  if (favoriteIds.delete(id)) {
    library.favorites = library.favorites.filter(item => stationId(item) !== id);
  } else {
    favoriteIds.add(id);
    library.favorites.unshift(s);
  }
  saveFavorites();
  renderDirectory();
  updatePlayer();
}

function rememberPlay(station) {
  library.history = uniqueStations([station, ...library.history]).slice(0, 30);
  save("history", library.history);
  if (view === "history") renderDirectory();
  updateHost(station);
}

function addQueue(station) {
  closeModal();
  if (library.queue.length >= 30) return notify("В очереди уже 30 станций");
  library.queue.push(station);
  save("queue", library.queue);
  renderDirectory();
  notify(`${station.name} в очереди`);
}

function removeQueue(index) {
  const [station] = library.queue.splice(index, 1);
  save("queue", library.queue);
  renderDirectory();
  return station;
}

function confirmAction(title, text, action) {
  openModal(title, [
    menuButton("trash-2", text, () => { closeModal(); action(); }, "menu-item danger"),
    menuButton("x", "Отмена", closeModal),
  ]);
}

function playlistButtons() {
  return library.playlists.map((list, i) => {
    const key = "playlist-" + i;
    const button = menuButton("list-music", list.name, () => navigate(key));
    if (view === key) button.setAttribute("aria-current", "page");
    return button;
  });
}

function createPlaylist(station) {
  openModal("Новая подборка", `<form id="playlistForm">
    <label class="field">Название<input id="playlistName" placeholder="Например, для работы" maxlength="48" autofocus required></label>
    <button class="primary">Создать</button></form>`);
  $("playlistForm").onsubmit = event => {
    event.preventDefault();
    const name = $("playlistName").value.trim();
    if (!name || library.playlists.some(p => p.name === name)) {
      $("playlistName").setCustomValidity("Придумайте уникальное название");
      $("playlistName").reportValidity();
      return;
    }
    library.playlists.push({ name, items: station ? [station] : [] });
    save("playlists", library.playlists);
    if (station) {
      closeModal();
      renderDirectory();
      notify(`Добавлено в «${name}»`);
    } else navigate("playlist-" + (library.playlists.length - 1));
  };
  $("playlistName").oninput = event => event.target.setCustomValidity("");
}

function choosePlaylist(station) {
  const buttons = library.playlists.map(list => {
    const index = list.items.findIndex(s => stationId(s) === stationId(station));
    return menuButton(index < 0 ? "plus" : "check", list.name, () => {
      if (index < 0) list.items.push(station);
      else list.items.splice(index, 1);
      save("playlists", library.playlists);
      closeModal();
      renderDirectory();
      notify(index < 0 ? `Добавлено в «${list.name}»` : `Убрано из «${list.name}»`);
    });
  });
  openModal("Мои подборки", [...buttons, menuButton("folder-plus", "Создать подборку", () => createPlaylist(station))]);
}

function customStation() {
  openModal("Своя станция", `<form id="stationForm">
    <label class="field">Название<input id="customName" placeholder="Моя волна" maxlength="80" required autofocus></label>
    <label class="field">Прямая ссылка на аудиопоток<input type="url" id="customUrl" required maxlength="2000" placeholder="https://example.org/live.mp3"></label>
    <p class="hint">Лучше использовать HTTPS. Страницы сайтов и ссылки на плейлисты могут не воспроизводиться.</p>
    <button class="primary">Сохранить станцию</button></form>`);
  $("stationForm").onsubmit = event => {
    event.preventDefault();
    const s = normalizeStation({ name: $("customName").value, url: $("customUrl").value });
    if (!s || library.custom.some(item => item.url_resolved === s.url_resolved)) {
      $("customUrl").setCustomValidity(s ? "Эта ссылка уже сохранена" : "Укажите название и адрес HTTP или HTTPS без логина и пароля");
      $("customUrl").reportValidity();
      return;
    }
    library.custom.unshift(s);
    save("custom", library.custom);
    navigate("custom");
  };
  $("stationForm").oninput = () => $("customUrl").setCustomValidity("");
}

function exportFavorites() {
  const payload = { app: "Radio Online", exportedAt: new Date().toISOString(), stations: library.favorites };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "radio-online-favorites.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function importFavorites() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error();
      const raw = JSON.parse(await file.text());
      const items = (Array.isArray(raw) ? raw : raw.stations).map(normalizeStation).filter(Boolean);
      if (!items.length) throw new Error();
      const count = library.favorites.length;
      library.favorites = uniqueStations([...library.favorites, ...items]);
      library.favorites.forEach(s => favoriteIds.add(stationId(s)));
      saveFavorites();
      renderDirectory();
      updatePlayer();
      notify(`Добавлено станций — ${library.favorites.length - count}`);
    } catch {
      notify("Нужен JSON с адресами станций до 5 МБ");
    }
  };
  picker.click();
}

function shareStation(station) {
  const url = new URL(location.href);
  const preset = starterStations.find(s => s.url_resolved === station.url_resolved);
  const params = preset ? { station: stationId(preset) } : {
    name: station.name, stream: station.url_resolved, country: station.countrycode,
  };
  url.hash = new URLSearchParams(params).toString();
  openModal("Поделиться станцией", `<div class="stack">
    <label class="field">${esc(station.name)}<input readonly id="shareUrl" value="${esc(url.href)}"></label>
    <p class="hint">${location.protocol === "file:" ? "Для открытия на другом устройстве нужен сайт с общедоступным адресом. " : ""}${preset ? "Ссылка откроет станцию без автозапуска." : "В ссылку входит адрес потока. Не отправляйте приватные ссылки с ключами доступа."}</p>
    <button id="copyLink" class="primary">${icon("copy")}Скопировать ссылку</button>
    <button id="nativeShare" class="subtle" hidden>${icon("share-2")}Поделиться</button></div>`);
  $("copyLink").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      closeModal();
      notify("Ссылка скопирована");
    } catch {
      $("shareUrl").select();
      $("copyLink").textContent = "Скопируйте выделенную ссылку";
    }
  };
  if (navigator.share) {
    $("nativeShare").hidden = false;
    $("nativeShare").onclick = () => navigator.share({ title: station.name, url: url.href }).catch(() => {});
  }
}

function readSharedStation() {
  const params = new URLSearchParams(location.hash.slice(1));
  const s = starterStations.find(item => stationId(item) === params.get("station")) ||
    normalizeStation({ name: params.get("name"), url: params.get("stream"), countrycode: params.get("country") });
  $("shared").hidden = !s;
  if (!s) return;
  $("sharedName").textContent = s.name;
  $("sharedHost").textContent = new URL(s.url_resolved).host;
  const dismiss = () => {
    $("shared").hidden = true;
    window.history.replaceState(null, "", location.href.split("#")[0]);
  };
  $("openShared").onclick = () => { dismiss(); tune(s); };
  $("closeShared").onclick = dismiss;
  $("shared").scrollIntoView({ block: "center" });
}

function stationMenu(s, index) {
  const buttons = [
    menuButton("play", "Слушать", () => {
      closeModal();
      // The directory may have refreshed while the menu was open.
      if (view === "queue" && library.queue[index] === s) removeQueue(index);
      tune(s);
    }),
    menuButton("list-plus", "Добавить в очередь", () => addQueue(s)),
    menuButton("folder-plus", "Мои подборки", () => choosePlaylist(s)),
    menuButton("share-2", "Поделиться", () => shareStation(s)),
  ];
  if (view === "queue") buttons.push(menuButton("list-minus", "Убрать из очереди", () => {
    closeModal();
    if (library.queue[index] === s) removeQueue(index);
  }));
  if (view === "custom" || view.startsWith("playlist-")) {
    buttons.push(menuButton("trash-2", "Убрать из списка", () => {
      const key = view === "custom" ? "custom" : "playlists";
      const items = key === "custom" ? library.custom : activePlaylist().items;
      items.splice(index, 1);
      save(key, library[key]);
      closeModal();
      renderDirectory();
    }, "menu-item danger"));
  }
  const info = document.createElement("p");
  info.className = "hint";
  info.textContent = [locationName(s), s.tags, s.language, s.bitrate && `${s.bitrate} кбит/с`,
    s.lastcheckok && "Проверена каталогом"].filter(Boolean).join(" · ");
  openModal(s.name, [info, ...buttons]);
}
