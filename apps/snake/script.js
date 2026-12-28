const $ = (id) => document.getElementById(id);
const { modes, mapPresets, foodTypes, difficulties, formatTime } = SnakeCore;
const { data: user, save } = Profile;
const canvas = $("game"),
  ctx = canvas.getContext("2d");
const skins = {
  Mint: "#53ffcf",
  Plasma: "#ff68bd",
  Solar: "#ffcc59",
  Ice: "#8acaff",
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let g,
  running = false,
  paused = false,
  editing = false,
  room = null,
  seat = 0,
  last = 0,
  elapsed = 0,
  particles = [],
  previous = [],
  pending = [],
  busy = false;
function text(id, value) {
  if ($(id).textContent === String(value)) return;
  $(id).textContent = value;
}
function message(value) {
  text("message", value);
}
function options(id, values) {
  for (const [key, v] of Object.entries(values))
    $(id).add(new Option(v.label || v, key));
  $(id).value = user[id];
  if (!$(id).value) user[id] = $(id).value = $(id).options[0].value;
  $(id).onchange = () => {
    user[id] = $(id).value;
    save();
    if (id === "theme") document.body.dataset.theme = user.theme;
    else preview();
  };
}
options("mode", modes);
options("difficulty", difficulties);
options("map", { ...mapPresets, custom: "Своя карта" });
options(
  "theme",
  Object.fromEntries(
    ["Cyberpunk", "Matrix", "Synthwave", "Space"].map((t) => [t, t]),
  ),
);
document.body.dataset.theme = user.theme;
function tab(id) {
  for (const b of document.querySelectorAll("[data-tab]")) {
    $(b.dataset.tab).hidden = b.dataset.tab !== id;
    b.classList.toggle("active", b.dataset.tab === id);
  }
  message("");
  refresh();
}
for (const b of document.querySelectorAll("[data-tab]"))
  b.onclick = () => tab(b.dataset.tab);
function refresh() {
  Profile.period();
  const level = Math.floor(user.xp / 100) + 1;
  const rank = ["Bronze", "Silver", "Gold", "Diamond", "Neon Legend"][
    Math.min(4, Math.floor((level - 1) / 5))
  ];
  text("rank", rank + " • LV " + level + "　◈ " + user.coins);
  text("sound", user.muted ? "🔇" : "🔊");
  text(
    "missions",
    (user.daily ? "✓" : "○") +
      " Сегодня · " +
      SnakeCore.missionForDate().text +
      " (+25 ◈)\n" +
      (user.weekly >= 50 ? "✓" : "○") +
      " Неделя · Импульсы " +
      user.weekly +
      "/50 (+100 ◈)",
  );
  text(
    "career",
    user.xp +
      " XP • " +
      user.games +
      " партий • " +
      formatTime(user.time) +
      "\nИмпульсов " +
      user.eaten +
      " • Макс. длина " +
      user.length +
      "\n" +
      user.badges.join("  /  "),
  );
  text(
    "leaders",
    user.leaders
      .map((l, i) =>
        [i + 1, modes[l.mode]?.label || "Arcade", l.score].join("　"),
      )
      .join("\n") || "Сыграй первую партию",
  );
  $("chart").replaceChildren(
    ...user.history.map((v) => {
      const bar = document.createElement("i");
      bar.style.height =
        Math.max(3, (100 * v) / Math.max(1, ...user.history)) + "%";
      bar.title = v;
      return bar;
    }),
  );
  $("items").replaceChildren();
  for (const [field, title, items] of [
    ["skin", "Скины", Object.keys(skins)],
    ["effect", "Эффекты", ["Искры", "Кольца", "Квадраты"]],
  ]) {
    const h = document.createElement("h3");
    h.textContent = title;
    $("items").append(h);
    for (const item of items) {
      const b = document.createElement("button");
      const owned = user.owned.includes(item);
      b.textContent =
        item + (user[field] === item ? " ✓" : owned ? "" : " · 25 ◈");
      b.style.color = skins[item] || "white";
      b.onclick = () => {
        if (!owned) {
          if (user.coins < 25) return message("Нужно 25 монет");
          user.coins -= 25;
          user.owned.push(item);
        }
        user[field] = item;
        save();
        refresh();
        message("");
      };
      $("items").append(b);
    }
  }
}
for (const f of Object.values(foodTypes)) {
  const row = document.createElement("div");
  row.textContent = "● " + f.label;
  row.style.color = f.color;
  $("legend").append(row);
}
$("sound").onclick = () => {
  user.muted = !user.muted;
  save();
  refresh();
  tone(500);
};
function overlay(title, hint, button, tag) {
  $("overlay").hidden = false;
  text("headline", title);
  text("hint", hint);
  text("startBtn", button);
  text("tag", tag);
}
function lock() {
  for (const id of [
    "mode",
    "difficulty",
    "map",
    "edit",
    "host",
    "join",
    "load",
  ])
    $(id).disabled = running || busy || (editing && id !== "edit");
  $("map").disabled ||= ["classic", "campaign"].includes(user.mode);
  $("importMap").disabled = $("exportMap").disabled = running || busy || editing;
  $("saveSlot").disabled=$("loadSlot").disabled=running||busy||editing;
  $("pauseBtn").disabled = !running || !!room;
  $("exit").disabled = !running;
}
let undoMaps=[],redoMaps=[];
function mapAudit(){
  const m=SnakeCore.analyseMap(user.custom);
  text("mapAudit", "Стен: "+m.walls+" · доступно "+m.reachable+"/"+m.free+" клеток"+(m.isolated?" · изолировано "+m.isolated:" · всё поле связано"));
  $("undoWall").disabled=!undoMaps.length;$("redoWall").disabled=!redoMaps.length;
}
function replaceWalls(next,record=true){
  if(record){undoMaps.push(user.custom.map(c=>[...c]));undoMaps=undoMaps.slice(-100);redoMaps=[];}
  user.custom=next;
  g=Arena.create("challenge",user.difficulty,"custom",user.custom);
  mapAudit();
}
$("useTemplate").onclick=()=>{if(editing)replaceWalls(SnakeCore.editorTemplate($("mapTemplate").value));};
$("undoWall").onclick=()=>{if(!editing||!undoMaps.length)return;redoMaps.push(user.custom);replaceWalls(undoMaps.pop(),false);};
$("redoWall").onclick=()=>{if(!editing||!redoMaps.length)return;undoMaps.push(user.custom);replaceWalls(redoMaps.pop(),false);};
function slots(){try{const values=JSON.parse(localStorage.getItem("neon-map-slots-v1")||"[]");return [0,1,2].map(i=>{try{return SnakeCore.encodeMap(SnakeCore.decodeMap(values[i]));}catch{return null;}});}catch{return [null,null,null];}}
$("saveSlot").onclick=()=>{
 if(running||busy||editing)return;
 try{const values=slots(),i=Number($("mapSlot").value);if(values[i]&&!confirm("Заменить карту в слоте?"))return;values[i]=SnakeCore.encodeMap(user.custom);localStorage.setItem("neon-map-slots-v1",JSON.stringify(values));text("slotStatus","Слот "+(i+1)+" сохранён.");}catch(e){text("slotStatus",e.message);}
};
$("loadSlot").onclick=()=>{
 if(running||busy||editing)return;
 const i=Number($("mapSlot").value),raw=slots()[i];
 if(!raw){text("slotStatus","Слот пуст.");return;}
 if(user.custom.length&&!confirm("Заменить текущую карту?"))return;
 user.custom=SnakeCore.decodeMap(raw);user.mode=$("mode").value="challenge";user.map=$("map").value="custom";save();preview();text("slotStatus","Карта из слота "+(i+1)+" загружена.");
};
function preview() {
  g = Arena.create(user.mode, user.difficulty, user.map, user.custom);
  seat = 0;
  trail.length = 0;
  previous = [];
  particles = [];
  overlay(
    "Neon Snake",
    modes[user.mode].description,
    "Начать игру　 →",
    modes[user.mode].label + " / 02",
  );
  lock();
}
$("exportMap").onclick = () => {
  try {
    $("mapCode").value = SnakeCore.encodeMap(user.custom);
    $("mapCode").select();
    message("Код готов. Скопируй его, чтобы поделиться.");
  } catch (error) { message(error.message); }
};
$("importMap").onclick = () => {
  if (running || busy || editing) return;
  try {
    const next = SnakeCore.decodeMap($("mapCode").value.trim());
    if (user.custom.length && !confirm("Заменить текущую карту?")) return;
    user.custom = next;
    user.mode = $("mode").value = "challenge";
    user.map = $("map").value = "custom";
    save();
    preview();
    message("Карта загружена.");
  } catch (error) { message(error.message); }
};
$("edit").onclick = () => {
  editing = !editing;
  if (editing) {
    user.mode = $("mode").value = "challenge";
    user.map = $("map").value = "custom";
  }
  save();
  preview();
  $("overlay").hidden = editing;
  $("clear").hidden = !editing; $("editorTools").hidden=!editing;
  if(editing){undoMaps=[];redoMaps=[];mapAudit();}
  text("edit", editing ? "Сохранить карту" : "＋　Редактор карты");
  message(
    editing
      ? "Нажимай на клетки, чтобы ставить или убирать стены. До 100 блоков."
      : "",
  );
};
$("clear").onclick = () => {
  if(editing)replaceWalls([]);
};
function start() {
  if (paused) return pause();
  if (running || busy || editing) return;
  preview();
  running = true;
  elapsed = 0;
  last = performance.now();
  $("overlay").hidden = true;
  tone(420);
  lock();
}
function pause() {
  if (!running || room) return;
  paused = !paused;
  if (paused) overlay("Пауза", "P / Esc", "Продолжить", modes[g.mode].label);
  else $("overlay").hidden = true;
  text("pauseBtn", paused ? "▷　Продолжить" : "Ⅱ　Пауза");
  last = performance.now();
}
function end(reason, credit = true) {
  if (!running) return;
  const p = g.players[seat];
  const result = credit ? Profile.finish(g, seat) : { reward: 0 };
  if (credit && user.publish && p.score)
    api("score", {
      key: localStorage.playerId,
      name: user.name,
      score: p.score,
      mode: g.mode,
    }).catch(() => message("Рейтинг недоступен"));
  if (room) message(reason);
  running = false;
  paused = false;
  room = null;
  pending = [];
  tone(result.record ? 880 : 110);
  burst(p.body[0], result.record ? "#ffd166" : "#ff5489", 70);
  overlay(
    result.record ? "Рекорд!" : "Финиш",
    reason + " • " + p.score + " очков • +" + result.reward + " ◈",
    "Играть локально　 →",
    modes[g.mode].label,
  );
  text("pauseBtn", "Ⅱ　Пауза");
  refresh();
  lock();
}
$("startBtn").onclick = start;
$("adventure-link").addEventListener("click", event => {
  if ((running || editing || busy) && !confirm("Перейти в Adventure? Незавершённая игра или редактирование будет остановлено.")) event.preventDefault();
});
$("pauseBtn").onclick = pause;
$("exit").onclick = () => end("Выход", !room);
document.onvisibilitychange = () => {
  if (document.hidden && !paused) pause();
};
function steer(d, second = false) {
  if (!running || paused) return;
  if (room) {
    if (pending.length < 2) pending.push(d);
  } else Arena.turn(g.players[second && g.mode === "duo" ? 1 : 0], d);
}
document.onkeydown = (e) => {
  if (
    ["INPUT", "SELECT"].includes(e.target.tagName) ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  const i = [
    "ArrowRight",
    "ArrowDown",
    "ArrowLeft",
    "ArrowUp",
    "KeyD",
    "KeyS",
    "KeyA",
    "KeyW",
  ].indexOf(e.code);
  if (i >= 0) {
    e.preventDefault();
    steer(i % 4, i >= 4);
  }
  if (["KeyP", "Escape"].includes(e.code) && !e.repeat) pause();
};
for (const b of document.querySelectorAll("[data-dir]"))
  b.onpointerdown = () => steer(+b.dataset.dir);
let origin;
canvas.onpointerdown = (e) => {
  if (editing) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((20 * (e.clientX - r.left)) / r.width),
      y = Math.floor((20 * (e.clientY - r.top)) / r.height);
    if (y === 10 && x >= 3 && x <= 6) return;
    const i = user.custom.findIndex(([a, b]) => a === x && b === y);
    const next=user.custom.map(c=>[...c]);
    if (i >= 0) next.splice(i, 1);
    else if(x>=0&&x<20&&y>=0&&y<20&&next.length<100)next.push([x,y]);
    else return;
    replaceWalls(next);
  } else {
    origin = e;
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointerup = (e) => {
  if (editing || !origin) return;
  const x = e.clientX - origin.clientX,
    y = e.clientY - origin.clientY;
  if (Math.max(Math.abs(x), Math.abs(y)) > 12)
    steer(Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3);
  origin = null;
};
function burst(c, color, n = 18) {
  if (reduced) return;
  for (let i = 0; i < n; i++)
    particles.push({
      x: c.x * 30 + 15,
      y: c.y * 30 + 15,
      vx: Math.random() * 8 - 4,
      vy: Math.random() * 8 - 4,
      color,
      life: 1,
    });
}
function circle(x, y, r, color, outline = false) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  if (outline) ctx.stroke();
  else ctx.fill();
}
function tile(x, y, color, r = 7) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x * 30 + 2, y * 30 + 2, 26, 26, r);
  ctx.fill();
}
const trail = [];
function rememberStep() {
  previous = g.players.map((p) => p.body.slice());
  if (reduced) return;
  g.players.forEach((p, index) =>
    trail.unshift({ cell: p.body.at(-1), index, time: g.time }),
  );
  trail.length = Math.min(12, trail.length);
}
function draw(now) {
  ctx.clearRect(0, 0, 600, 600);
  const t = reduced ? 0 : now / 500;
  ctx.fillStyle = "#192039";
  for (let i = 0; i < 600; i += 30) {
    ctx.fillRect(i, 0, 1, 600);
    ctx.fillRect(0, i, 600, 1);
  }
  if (!running && !editing && !g.over) {
    for (let i = 0; i < 50; i++) {
      const x = (i * 83 + t * 12) % 600,
        y = 30 + ((i * 137) % 540);
      circle(x, y, 1.5, i % 2 ? "#9760ff" : "#46ffdc");
    }
    for (let i = 0; i < 23; i++) {
      const x = 18 - i * 0.78;
      ctx.globalAlpha = 1 - i / 27;
      tile(x, 3 + 1.4 * Math.sin(x * 0.52 + t), skins[user.skin], 11);
      tile(19 - x, 16 + 1.4 * Math.sin(x * 0.52 + t), "#ae85ff", 11);
    }
    ctx.globalAlpha = 1;
  }
  for (const w of g.walls) tile(w.x, w.y, w.dx ? "#e98b59" : "#57648a", 4);
  if (!editing) {
    for (const c of g.gates)
      circle(
        c.x * 30 + 15,
        c.y * 30 + 15,
        11 + Math.sin(t * 4),
        "#ae85ff",
        true,
      );
    for (const f of g.food) {
      ctx.shadowBlur = 22;
      ctx.shadowColor = foodTypes[f.type].color;
      circle(
        f.x * 30 + 15,
        f.y * 30 + 15,
        9 + Math.sin(t * 5),
        ctx.shadowColor,
      );
      ctx.shadowBlur = 0;
    }
  }
  if (running)
    for (const { cell, index, time } of trail) {
      const age = g.time - time;
      if (age < 0 || age > 600) continue;
      ctx.globalAlpha = 0.32 * (1 - age / 600);
      ctx.shadowColor = index
        ? "#ff75b1"
        : g.players.length > 1
          ? skins.Mint
          : skins[user.skin];
      ctx.shadowBlur = 18;
      circle(
        cell.x * 30 + 15,
        cell.y * 30 + 15,
        11 * (1 - age / 600),
        ctx.shadowColor,
      );
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  g.players.forEach((p, j) => {
    const color = j
      ? "#ff75b1"
      : g.players.length > 1
        ? skins.Mint
        : skins[user.skin];
    const fraction =
      running && !reduced
        ? Math.min(
            1,
            (room ? Math.max(0, now - room.frame) : elapsed) / Arena.delay(g),
          )
        : 1;
    for (let i = p.body.length - 1; i >= 0; i--) {
      const c = p.body[i],
        o = previous[j]?.[i] || c;
      const k = Math.abs(o.x - c.x) + Math.abs(o.y - c.y) > 1 ? 1 : fraction;
      const x = o.x + (c.x - o.x) * k,
        y = o.y + (c.y - o.y) * k;
      ctx.globalAlpha =
        (p.ghost > g.time ? 0.45 : 1) * (1 - (0.65 * i) / p.body.length);
      ctx.shadowBlur = 14;
      ctx.shadowColor = color;
      tile(x, y, color, 10);
      ctx.shadowBlur = 0;
      if (!i) {
        for (const d of [-1, 1])
          circle(
            x * 30 + 15 + (p.dir % 2 ? d * 5 : p.dir === 0 ? 5 : -5),
            y * 30 + 15 + (p.dir % 2 ? (p.dir === 1 ? 5 : -5) : d * 5),
            2.6,
            "#08101b",
          );
        if (p.shield) circle(x * 30 + 15, y * 30 + 15, 17, "white", true);
      }
    }
    ctx.globalAlpha = 1;
  });
  for (const p of particles) {
    ctx.globalAlpha = p.life;
    if (user.effect === "Квадраты") {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 6, 6);
    } else
      circle(
        p.x,
        p.y,
        user.effect === "Кольца" ? 9 : 3,
        p.color,
        user.effect === "Кольца",
      );
    p.life -= 0.025;
    p.x += p.vx;
    p.y += p.vy;
  }
  particles = particles.filter((p) => p.life > 0);
  ctx.globalAlpha = 1;
  const p = g.players[seat];
  text("score", g.players.map((p) => p.score).join(" : "));
  text("best", user.best);
  text("clock", formatTime(g.mode === "time" ? 60999 - g.time : g.time));
  text(
    "status",
    [
      room
        ? "Ты P" + (seat + 1)
        : g.mode === "campaign"
          ? "Этап " + g.level + "/3"
          : modes[g.mode].label,
      p.combo > 1 && g.time - p.last < 3000 ? "×" + p.combo : "",
      g.rush > g.time ? "Лихорадка ×2" : "",
      p.double ? "×2" : "",
      p.magnet > g.time ? "Магнит" : "",
      p.ghost > g.time ? "Призрак" : "",
      g.freeze > g.time ? "Лёд" : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
}
function frame(now) {
  if (running && !paused && !room) {
    elapsed += Math.max(0, now - last);
    while (elapsed >= Arena.delay(g) && running) {
      const dt = Arena.delay(g);
      elapsed -= dt;
      rememberStep();
      Arena.tick(g, dt);
      for (const p of g.players)
        if (p.last === g.time) {
          tone(660);
          burst(p.body[0], skins[user.skin]);
        }
      if (g.over) end(g.over);
    }
  }
  last = now;
  draw(now);
  requestAnimationFrame(frame);
}
function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
localStorage.playerId ||= secret();
localStorage.cloudKey ||= secret();
$("key").value = localStorage.cloudKey;
$("name").value = user.name;
$("name").onchange = () => {
  user.name = $("name").value.trim() || "Pilot";
  save();
};
$("publish").checked = !!user.publish;
$("publish").onchange = () => {
  user.publish = $("publish").checked;
  save();
};
async function api(route, body = {}) {
  const response = await fetch("api/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error();
  return response.json();
}
function action(id, fn) {
  $(id).onclick = async () => {
    if (busy) return;
    busy = true;
    lock();
    try {
      message("");
      await fn();
    } catch {
      message("Проверь сервер, код комнаты или ключ.");
    } finally {
      busy = false;
      lock();
    }
  };
}
action("top", async () => {
  const rows = await api("top");
  text(
    "scores",
    rows
      .map((r, i) => i + 1 + ". " + r.name + " · " + r.mode + " · " + r.score)
      .join("\n") || "Пока пусто",
  );
});
action("copy", async () => {
  await navigator.clipboard.writeText($("key").value);
  message("Ключ скопирован");
});
action("save", async () => {
  const key = $("key").value.trim();
  await api("save", { key, data: JSON.stringify(user) });
  localStorage.cloudKey = key;
  message("Копия сохранена");
});
action("load", async () => {
  const key = $("key").value.trim();
  const { data } = await api("load", { key });
  const restored = JSON.parse(data);
  if (!Profile.valid(restored) || !Object.hasOwn(skins, restored.skin))
    throw Error();
  if (confirm("Заменить местный прогресс облачной копией?")) {
    restored.publish = false;
    localStorage.neon2 = JSON.stringify(restored);
    localStorage.cloudKey = key;
    location.reload();
  }
});
$("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(user)], { type: "application/json" }),
  );
  link.download = "neon-snake.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
async function poll(session) {
  if (room !== session) return;
  try {
    const state = await api("play", {
      code: session.code,
      key: session.key,
      dir: pending.shift(),
    });
    if (room !== session) return;
    if (state.game.players[seat].eaten > g.players[seat].eaten) {
      tone(660);
      burst(state.game.players[seat].body[0], seat ? "#ff75b1" : skins.Mint);
    }
    if (state.game.time !== g.time) {
      rememberStep();
      session.frame = performance.now();
    }
    g = state.game;
    if (state.ready && session.waiting) {
      session.waiting = false;
      message("Старт через 2 секунды • Ты P" + (seat + 1));
      tone(660);
    }
    if (g.over) return end(g.over);
    if (g.time > 0 && !session.started) {
      session.started = true;
      message("Идёт матч • Ты P" + (seat + 1));
    }
    setTimeout(() => poll(session), 65);
  } catch {
    if (room === session) end("Соединение потеряно", false);
  }
}
for (const id of ["host", "join"])
  action(id, async () => {
    const session = await api(id === "host" ? "create" : "join", {
      code: $("code").value.trim(),
    });
    session.frame = performance.now();
    session.waiting = true;
    room = session;
    seat = room.index;
    running = true;
    trail.length = 0;
    previous = [];
    g = Arena.create("duo");
    $("code").value = room.code;
    $("overlay").hidden = true;
    message(
      "Комната " +
        room.code +
        " • Ты P" +
        (seat + 1) +
        (seat ? "" : " • Передай код другу"),
    );
    tone(420);
    poll(room);
  });
tab("setup");
preview();
requestAnimationFrame(frame);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => message("Офлайн-кэш недоступен"));
