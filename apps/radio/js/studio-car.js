/* Radio Studio: parked-only high-contrast large-control interface.
 * This module delegates playback to RadioStudio's existing context only.
 */
(function () {
  "use strict";
  const roots = new WeakMap();
  const labels = Object.freeze({
    idle: "Эфир не запущен", paused: "Пауза", playing: "В эфире",
    connecting: "Подключение…", reconnecting: "Переподключение…",
    offline: "Нет сети", error: "Нет подключения",
  });
  const activeStates = new Set(["playing", "connecting", "reconnecting", "offline"]);
  function stationKey(station) {
    return station && (station.url_resolved || station.stationuuid || station.name) || "";
  }
  function cleanText(value, fallback = "", max = 120) {
    if (typeof value !== "string") return fallback;
    const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
    return text ? text.slice(0, max) : fallback;
  }
  function favoritesOf(library) {
    const seen = new Set();
    return (Array.isArray(library?.favorites) ? library.favorites : []).filter((s) => {
      const key = stationKey(s);
      if (!key || seen.has(key) || !cleanText(s.name)) return false;
      seen.add(key);
      return true;
    }).slice(0, 4);
  }
  function textIfChanged(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }
  function update(panel, ctx) {
    const ui = roots.get(panel);
    if (!ui || !ctx?.player) return;
    const { player } = ctx;
    const current = player.current;
    const active = typeof player.active === "boolean" ? player.active : activeStates.has(player.state);
    textIfChanged(ui.station, cleanText(current?.name, "Станция не выбрана"));
    textIfChanged(ui.status, labels[player.state] || "Эфир не запущен");
    ui.status.dataset.state = Object.hasOwn(labels, player.state) ? player.state : "idle";
    const track = player.track;
    const trackText = [cleanText(track?.artist), cleanText(track?.title)].filter(Boolean).join(" — ");
    textIfChanged(ui.details, trackText || cleanText(current?.tags, "", 90));
    ui.details.hidden = !ui.details.textContent;

    textIfChanged(ui.play.icon, active ? "Ⅱ" : "▶");
    textIfChanged(ui.play.label, active ? "Пауза" : "Включить");
    ui.play.button.setAttribute("aria-label", active ? "Пауза" : "Включить");
    ui.play.button.disabled = typeof ctx.toggle !== "function";
    ui.previous.button.disabled = typeof ctx.previous !== "function";
    ui.next.button.disabled = typeof ctx.next !== "function";

    const hasVolume = typeof player.setVolume === "function" && Number.isFinite(player.volume);
    ui.volumeGroup.hidden = !hasVolume;
    ui.mute.button.disabled = !hasVolume;
    const muted = !!player.muted;
    textIfChanged(ui.mute.icon, muted ? "🔇" : "🔊");
    textIfChanged(ui.mute.label, muted ? "Включить звук" : "Без звука");
    ui.mute.button.setAttribute("aria-pressed", String(muted));
    ui.mute.button.setAttribute("aria-label", muted ? "Включить звук" : "Отключить звук");
    if (hasVolume) {
      const volume = Math.round(Math.max(0, Math.min(1, player.volume)) * 100);
      if (ui.volume.value !== String(volume)) ui.volume.value = String(volume);
      textIfChanged(ui.volumeValue, volume + "%");
    }

    const favorites = favoritesOf(ctx.library);
    const signature = JSON.stringify(favorites.map(s => [stationKey(s), cleanText(s.name)]));
    if (ui.favoritesSignature !== signature) {
      // Rebuild only when favorite names or membership change, not on heartbeat updates.
      ui.favoritesSignature = signature;
      ui.favoriteButtons = [];
      ui.favoriteList.replaceChildren();
      for (const station of favorites) {
        const button = ui.make("button", "studio-car-favorite");
        button.type = "button";
        button.textContent = cleanText(station.name, "Радиостанция");
        button.addEventListener("click", () => {
          // Explicit click only; never start playback on mount or update.
          const latest = favoritesOf(ctx.library).find(s => stationKey(s) === stationKey(station));
          if (latest && typeof ctx.tune === "function") ctx.tune(latest);
          update(panel, ctx);
        });
        ui.favoriteButtons.push({ station, button });
        ui.favoriteList.append(button);
      }
    }
    const selectedKey = stationKey(current);
    for (const { station, button } of ui.favoriteButtons) {
      if (selectedKey && stationKey(station) === selectedKey) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
      button.disabled = typeof ctx.tune !== "function";
    }
    ui.empty.hidden = favorites.length > 0;
    ui.favoriteList.hidden = favorites.length === 0;
  }
  function mount(panel, ctx) {
    const d = panel.ownerDocument || document;
    const make = (tag, cls, value) => {
      const element = d.createElement(tag);
      if (cls) element.className = cls;
      if (value !== undefined) element.textContent = value;
      return element;
    };
    const root = make("section", "studio-car");
    root.setAttribute("aria-label", "Панель автомобильного режима");
    const header = make("header", "studio-car-header");
    header.append(make("h2", "", "🚗 Автомобильный режим"));
    header.append(make("p", "studio-car-warning", "Настраивайте радио только когда автомобиль припаркован. Не пользуйтесь этим экраном за рулём."));
    root.append(header);

    const now = make("div", "studio-car-now");
    const state = make("p", "studio-car-status");
    state.setAttribute("role", "status");
    state.setAttribute("aria-live", "polite");
    const station = make("h3", "studio-car-station");
    const details = make("p", "studio-car-details");
    now.append(state, station, details); root.append(now);

    const controls = make("div", "studio-car-controls");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Управление воспроизведением");
    function control(symbol, labelText, className, action) {
      const button = make("button", "studio-car-control " + (className || ""));
      button.type = "button";
      button.setAttribute("aria-label", labelText);
      const icon = make("span", "studio-car-symbol", symbol);
      icon.setAttribute("aria-hidden", "true");
      const label = make("span", "studio-car-button-label", labelText);
      button.append(icon, label);
      button.addEventListener("click", () => { action(); update(panel, ctx); });
      return { button, icon, label };
    }
    const previous = control("⏮", "Предыдущая", "", () => ctx.previous?.());
    const play = control("▶", "Включить", "studio-car-primary", () => ctx.toggle?.());
    const next = control("⏭", "Следующая", "", () => ctx.next?.());
    controls.append(previous.button, play.button, next.button); root.append(controls);

    const volumeGroup = make("div", "studio-car-volume");
    volumeGroup.setAttribute("role", "group");
    volumeGroup.setAttribute("aria-label", "Управление звуком");
    const mute = control("🔊", "Без звука", "studio-car-mute", () => {
      const p = ctx.player;
      if (typeof p?.setVolume === "function" && Number.isFinite(p.volume)) {
        p.setVolume(p.volume, !p.muted);
      }
    });
    const sliderWrap = make("label", "studio-car-slider");
    const sliderTitle = make("span", "studio-car-volume-title", "Громкость");
    const volume = make("input");
    volume.type = "range"; volume.min = "0"; volume.max = "100"; volume.step = "1";
    volume.setAttribute("aria-label", "Громкость");
    const volumeValue = make("span", "studio-car-volume-value");
    sliderWrap.append(sliderTitle, volume, volumeValue); volumeGroup.append(mute.button, sliderWrap); root.append(volumeGroup);
    volume.addEventListener("input", () => {
      const p = ctx.player, value = Number(volume.value);
      if (typeof p?.setVolume === "function" && Number.isFinite(value)) {
        p.setVolume(Math.max(0, Math.min(1, value / 100)), !!p.muted);
      }
      update(panel, ctx);
    });

    const quick = make("section", "studio-car-quick");
    quick.append(make("h3", "", "Избранное · первые 4"));
    const empty = make("p", "studio-car-empty", "Пока нет избранных станций. Добавьте их заранее в основном плеере.");
    const favoriteList = make("div", "studio-car-favorite-list");
    quick.append(empty, favoriteList); root.append(quick);
    panel.replaceChildren(root);
    roots.set(panel, { make, station, status: state, details, previous, play, next, mute, volumeGroup, volume, volumeValue,
      empty, favoriteList, favoritesSignature: null, favoriteButtons: [] });
    update(panel, ctx);
  }
  RadioStudio.register({ id: "car", title: "Режим автомобиля", icon: "🚗", mount, update });
})();
