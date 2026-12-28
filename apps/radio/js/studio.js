"use strict";
// Integrates independently mounted Studio panels with the existing single player.
// Modules never need to fetch audio or launch a second player.
const RadioStudio = (() => {
  const tabs = ["receiver","expeditions","schedule","diary","diagnostics","car"];
  const modules = new Map();
  let ctx, active, panel, nav;
  let refreshing = false;
  const reported = new Set();
  function call(module, hook, ...args) {
    try { return module?.[hook]?.(...args); }
    catch (error) {
      // A failure in a Studio panel must not interrupt the original player.
      const key = module.id + "/" + hook;
      if (!reported.has(key)) {
        reported.add(key);
        console.error("Radio Studio",key,error);
      }
      if (hook === "mount" && panel) {
        const message = document.createElement("p");
        message.textContent = "Не удалось открыть раздел. Основной плеер продолжает работать.";
        panel.replaceChildren(message);
      }
    }
  }
  function register(module) {
    if (!module || !tabs.includes(module.id) || modules.has(module.id) || typeof module.mount !== "function")
      throw new Error("Invalid Radio Studio module");
    modules.set(module.id, module);
  }
  function isOpen() {
    return $("modal")?.open && $("modal").dataset.type === "studio" && panel?.isConnected;
  }
  function refresh() {
    if (!isOpen() || !active || refreshing) return;
    refreshing = true;
    try { call(active,"update",panel,ctx); }
    finally { refreshing = false; }
  }
  function select(id, focus = false) {
    const module = modules.get(id);
    if (!module || !panel?.isConnected) return;
    if (active === module) { refresh(); return; }
    if (active) call(active,"unmount",panel,ctx);
    active = module;
    panel.replaceChildren();
    panel.className = "studio-panel";
    panel.dataset.studioTab = id;
    $("modal").classList.toggle("studio-car", id === "car");
    for (const button of nav.children) {
      const current = button.dataset.studioTab === id;
      button.setAttribute("aria-pressed", String(current));
      if (current && focus) button.focus();
    }
    call(module,"mount",panel,ctx);
    refresh();
  }
  function open(id = "receiver") {
    if (!ctx) return;
    // Do not turn an existing full-player theater class into a competing layout.
    $("modal").classList.remove("theater");
    call(active,"unmount",panel,ctx);
    active = null;
    const shell = document.createElement("section");
    shell.className = "radio-studio";
    nav = document.createElement("nav");
    nav.className = "studio-tabs";
    nav.setAttribute("aria-label","Разделы Radio Studio");
    for (const key of tabs) {
      const module = modules.get(key);
      if (!module) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.studioTab = key;
      button.className = "studio-tab";
      const symbol = document.createElement("span");
      symbol.setAttribute("aria-hidden","true");
      symbol.textContent = module.icon || "";
      button.append(symbol,document.createTextNode(module.title));
      button.onclick = () => select(key,true);
      nav.append(button);
    }
    const intro = document.createElement("p");
    intro.className = "studio-intro";
    intro.textContent = "Шесть способов слушать мир. Один плеер, твоя библиотека.";
    panel = document.createElement("div");
    panel.id = "studioPanel";
    panel.className = "studio-panel";
    shell.append(intro,nav,panel);
    openModal("MIL1N Radio Studio 3.0",[shell],"studio");
    select(modules.has(id) ? id : tabs[0]);
  }
  function clean() {
    // dialog close is asynchronous; avoid cleaning a subsequently reopened studio.
    if (isOpen()) return;
    call(active,"unmount",panel,ctx);
    active = panel = nav = null;
    $("modal").classList.remove("studio-car");
  }
  function init(context) {
    ctx = context;
    $("studioBtn").onclick = () => open();
    $("studioHero").onclick = () => open();
    $("modal").addEventListener("close",clean);
    $("modal").addEventListener("cancel", () => queueMicrotask(clean));
    setInterval(() => {
      for (const m of modules.values()) call(m,"tick",ctx);
      refresh();
    },1000);
  }
  function observe() {
    if (!ctx) return;
    for (const m of modules.values()) call(m,"observe",ctx);
    refresh();
  }
  function attempt(audio) {
    if (!ctx) return;
    for (const m of modules.values()) call(m,"attempt",ctx,audio);
  }
  function release(audio) {
    if (!ctx) return;
    for (const m of modules.values()) call(m,"release",ctx,audio);
  }
  return {register,open,init,observe,attempt,release};
})();
