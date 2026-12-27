const Arena = (() => {
  const { foodTypes, mapPresets, difficulties, nextCell, collides } =
    typeof module === "undefined" ? SnakeCore : require("./game-core");
  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const cells = Array.from({ length: 400 }, (_, i) => ({
    x: i % 20,
    y: Math.floor(i / 20),
  }));
  const choose = (list) => list[Math.floor(Math.random() * list.length)];
  function free(g) {
    const occupied = [
      ...g.walls,
      ...g.gates,
      ...g.players.flatMap((p) => p.body),
      ...g.food,
    ];
    return choose(cells.filter((c) => !occupied.some((o) => same(c, o))));
  }
  function player(second = false) {
    return {
      body: [0, 1, 2].map((i) => ({
        x: second ? 14 + i : 5 - i,
        y: second ? 13 : 10,
      })),
      dir: second ? 2 : 0,
      queue: [],
      score: 0,
      longest: 3,
      eaten: 0,
      shieldFood: 0,
      goldenFood: 0,
      combo: 0,
      last: -Infinity,
      ghost: 0,
      slow: 0,
      magnet: 0,
      shield: false,
      double: false,
    };
  }
  function stage(g, map) {
    g.walls = map
      .map(([x, y]) => ({ x, y }))
      .filter(
        (c) =>
          !g.gates.some((gate) => same(c, gate)) &&
          !g.players.some(
            (p) =>
              p.body.some((b) => same(c, b)) ||
              same(c, nextCell(p.body[0], directions[p.dir], 20)),
          ),
      );
    g.food = [];
    const first = { x: 8, y: 10 };
    g.food.push({
      ...(g.walls.some((c) => same(first, c)) ? free(g) : first),
      type: "normal",
    });
  }
  function create(
    mode = "arcade",
    difficulty = "normal",
    map = "none",
    custom = [],
  ) {
    const g = {
      mode,
      difficulty,
      players: [player()],
      time: 0,
      level: 1,
      over: "",
      gates:
        mode === "portal"
          ? [
              { x: 2, y: 4 },
              { x: 17, y: 15 },
            ]
          : [],
      freeze: 0,
      rush: 0,
    };
    if (["duo", "battle"].includes(mode)) g.players.push(player(true));
    if (mode === "campaign") map = "arena";
    if (mode === "classic") map = "none";
    if (mode === "challenge" && map === "none") map = "cross";
    stage(g, map === "custom" ? custom : mapPresets[map].obstacles);
    return g;
  }
  function turn(p, d) {
    const prev = p.queue.at(-1) ?? p.dir;
    if (directions[d] && p.queue.length < 2 && prev % 2 !== d % 2)
      p.queue.push(d);
  }
  function delay(g) {
    const d = difficulties[g.difficulty];
    return (
      Math.max(
        d.minSpeed,
        d.speed - d.speedStep * Math.max(...g.players.map((p) => p.eaten)),
      ) + (g.players.some((p) => p.slow > g.time) ? 55 : 0)
    );
  }
  function blocked(g, p, c) {
    return collides(
      c,
      g.players.flatMap((q) => q.body),
      p.ghost > g.time ? [] : g.walls,
      20,
      p.ghost > g.time,
    ).crashed;
  }
  function eat(g, p, type) {
    const value = foodTypes[type].score;
    p.combo = g.time - p.last < 3000 ? Math.min(5, p.combo + 1) : 1;
    p.last = g.time;
    p.eaten++;
    p.longest = Math.max(p.longest, p.body.length);
    p.score = Math.max(
      0,
      p.score +
        (value < 0
          ? value
          : value * (p.double ? 2 : 1) * (g.rush > g.time ? 2 : 1) +
            (p.combo - 1) * 2),
    );
    p.double = type === "double";
    if (type === "shield") {
      p.shield = true;
      p.shieldFood++;
    }
    if (type === "golden") p.goldenFood++;
    if (["ghost", "slow", "magnet"].includes(type)) p[type] = g.time + 6500;
    if (type === "freeze") g.freeze = g.time + 7000;
    if (type === "teleport") p.body[0] = free(g) || p.body[0];
    if (["poison", "shrink"].includes(type))
      p.body.length = Math.max(2, p.body.length - 2);
  }
  function tick(g, dt = delay(g)) {
    if (g.over) return;
    const before = g.time;
    g.time += dt;
    const every = (ms) => Math.floor(before / ms) !== Math.floor(g.time / ms);
    if (g.mode === "time" && g.time >= 60000) {
      g.over = "Время вышло";
      return;
    }
    const [a, b] = g.players;
    if (g.mode === "battle") {
      const distance = (c) =>
        Math.min(
          ...g.food.map((f) => Math.abs(f.x - c.x) + Math.abs(f.y - c.y)),
        );
      const options = directions
        .map((v, d) => ({ d, c: nextCell(b.body[0], v, 20) }))
        .filter((o) => !blocked(g, b, o.c));
      options.sort((x, y) => distance(x.c) - distance(y.c));
      if (options.length) turn(b, options[0].d);
    }
    const heads = g.players.map((p) => {
      p.dir = p.queue.shift() ?? p.dir;
      let c = nextCell(p.body[0], directions[p.dir], 20, g.mode === "zen");
      if (g.gates.some((o) => same(c, o))) c = g.gates.find((o) => !same(c, o));
      if (blocked(g, p, c) && p.shield) {
        p.shield = false;
        p.dir = directions.findIndex(
          (v) => !blocked(g, p, nextCell(p.body[0], v, 20)),
        );
        if (p.dir < 0) p.dir = 0;
        else c = nextCell(p.body[0], directions[p.dir], 20);
      }
      return c;
    });
    const dead = g.players.map((p, i) => blocked(g, p, heads[i]));
    if (b && same(...heads)) dead.fill(true);
    if (dead.some(Boolean)) {
      g.over = !b
        ? "Столкновение"
        : dead.every(Boolean)
          ? "Ничья"
          : dead[0]
            ? "Победа P2"
            : "Победа P1";
      return;
    }
    g.food = g.food.filter((f) => !f.until || f.until > g.time);
    g.players.forEach((p, i) => {
      const c = heads[i];
      p.body.unshift(c);
      const index = g.food.findIndex(
        (f) =>
          Math.abs(c.x - f.x) + Math.abs(c.y - f.y) <=
          (p.magnet > g.time ? 2 : 0),
      );
      if (index < 0) p.body.pop();
      else eat(g, p, g.food.splice(index, 1)[0].type);
    });
    if (g.mode === "campaign" && a.eaten >= [3, 8, 15][g.level - 1]) {
      if (g.level === 3) {
        g.over = "Кампания пройдена";
        return;
      }
      g.level++;
      Object.assign(a, { body: player().body, dir: 0, queue: [] });
      stage(g, mapPresets[g.level === 2 ? "cross" : "corridors"].obstacles);
    }
    const d = difficulties[g.difficulty];
    if (g.freeze <= g.time && g.mode === "survival") {
      if (every(5000) && g.walls.length < 100) {
        const c = free(g);
        if (c) g.walls.push({ ...c, dx: 1 });
      }
      if (every(650))
        for (const w of g.walls.filter((w) => w.dx)) {
          const c = { x: w.x + w.dx, y: w.y };
          if (blocked(g, { ghost: 0 }, c) || g.food.some((f) => same(c, f)))
            w.dx *= -1;
          else w.x = c.x;
        }
    }
    if (
      g.mode === "arcade" &&
      a.last === g.time &&
      a.eaten % d.obstacleEvery === 0 &&
      g.walls.length < d.maxObstacles &&
      g.freeze <= g.time
    ) {
      const c = free(g);
      if (c) g.walls.push(c);
    }
    if (!g.food.some((f) => f.type === "normal")) {
      const c = free(g);
      if (!c) {
        g.over = "Арена заполнена";
        return;
      }
      g.food.push({ ...c, type: "normal" });
    }
    if (g.mode !== "classic") {
      if (every(20000) && Math.random() < 0.35) g.rush = g.time + 6000;
      if (every(3500) && g.food.length < 3) {
        const c = free(g),
          type = choose(Object.keys(foodTypes).filter((t) => t !== "normal"));
        if (c) g.food.push({ ...c, type, until: g.time + foodTypes[type].ttl });
      }
    }
  }
  return { create, tick, delay, turn };
})();
if (typeof module !== "undefined") module.exports = Arena;
