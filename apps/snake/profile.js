const Profile = (() => {
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const legacy = read("neonSnakeCareerStats", {});
  const data = read("neon2", {
    xp: 0,
    coins: 0,
    owned: ["Mint", "Искры"],
    skin: "Mint",
    effect: "Искры",
    theme: "Cyberpunk",
    mode: "arcade",
    difficulty: localStorage.neonSnakeDifficulty || "normal",
    map: "none",
    custom: [],
    muted: read("neonSnakeMuted", false),
    best: read("neonSnakeBest", 0),
    games: legacy.games || 0,
    time: legacy.totalTime || 0,
    length: legacy.bestLength || 3,
    eaten: legacy.totalEaten || 0,
    leaders: read("neonSnakeLeaders", []),
    history: [],
    badges: [],
    name: "Pilot",
  });
  function valid(d) {
    const count = (n) => Number.isSafeInteger(n) && n >= 0;
    return (
      d &&
      [
        "xp",
        "coins",
        "best",
        "time",
        "games",
        "length",
        "eaten",
        "weekly",
      ].every((k) => count(d[k])) &&
      ["name", "skin", "theme", "effect", "mode", "difficulty", "map"].every(
        (k) => typeof d[k] === "string",
      ) &&
      ["owned", "badges"].every(
        (k) => Array.isArray(d[k]) && d[k].every((v) => typeof v === "string"),
      ) &&
      Array.isArray(d.history) &&
      d.history.every(count) &&
      Array.isArray(d.leaders) &&
      d.leaders.every(
        (l) => l && count(l.score) && (!l.mode || typeof l.mode === "string"),
      ) &&
      Array.isArray(d.custom) &&
      d.custom.length <= 100 &&
      d.custom.every(
        (c) =>
          Array.isArray(c) &&
          c.length === 2 &&
          c.every((n) => count(n) && n < 20),
      )
    );
  }
  function save() {
    localStorage.setItem("neon2", JSON.stringify(data));
  }
  function period() {
    const now = new Date();
    const day = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
    );
    const week = Math.floor((day + 3) / 7);
    if (data.week !== week) Object.assign(data, { week, weekly: 0 });
    if (data.day !== day) Object.assign(data, { day, daily: false });
  }
  function finish(g, i) {
    period();
    const p = g.players[i],
      mission = SnakeCore.missionForDate();
    const record = p.score > data.best;
    data.games++;
    data.time += g.time;
    data.eaten += p.eaten;
    data.length = Math.max(data.length, p.longest);
    data.best = Math.max(data.best, p.score);
    data.history = [...data.history, p.score].slice(-20);
    data.leaders = SnakeCore.sortLeaders([
      ...data.leaders,
      { score: p.score, mode: g.mode },
    ]);
    let reward = Math.floor(p.score / 5);
    if (
      !data.daily &&
      { ...p, time: g.time }[mission.metric] >= mission.target
    ) {
      reward += 25;
      data.daily = true;
    }
    if (data.weekly < 50 && data.weekly + p.eaten >= 50) reward += 100;
    data.weekly += p.eaten;
    data.coins += reward;
    data.xp += p.score + p.eaten * 5;
    for (const [badge, earned] of [
      ["Первый импульс", p.eaten],
      ["Сотня", p.score >= 100],
      ["Марафон", g.time >= 90000],
      ["Чемпион", g.over === "Кампания пройдена"],
      ["Охотник", g.mode === "battle" && g.over === "Победа P1"],
    ])
      if (earned && !data.badges.includes(badge)) data.badges.push(badge);
    save();
    return { record, reward };
  }
  period();
  return { data, save, finish, period, valid };
})();
