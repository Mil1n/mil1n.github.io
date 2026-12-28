const SnakeCore = (() => {
  const difficulties = {
    easy: {
      label: "Easy",
      speed: 155,
      minSpeed: 95,
      speedStep: 1,
      obstacleEvery: 999,
      maxObstacles: 0,
      lives: 1,
    },
    normal: {
      label: "Normal",
      speed: 130,
      minSpeed: 80,
      speedStep: 2,
      obstacleEvery: 4,
      maxObstacles: 6,
      lives: 1,
    },
    hard: {
      label: "Hard",
      speed: 105,
      minSpeed: 65,
      speedStep: 3,
      obstacleEvery: 3,
      maxObstacles: 10,
      lives: 1,
    },
    insane: {
      label: "Insane",
      speed: 82,
      minSpeed: 48,
      speedStep: 4,
      obstacleEvery: 2,
      maxObstacles: 16,
      lives: 0,
    },
  };

  const modes = {
    survival: {
      label: "Survival",
      description: "Каждые 5 секунд растут стены. Берегись движущихся блоков.",
    },
    portal: {
      label: "Portal",
      description: "Фиолетовые кольца соединяют края арены.",
    },
    battle: {
      label: "Battle",
      description: "Переживи соперника под управлением ИИ.",
    },
    duo: {
      label: "Duo",
      description: "Стрелки против WASD. Побеждает последний выживший.",
    },
    campaign: {
      label: "Campaign",
      description: "Собери 3, 5 и 7 импульсов на трёх картах подряд.",
    },
    arcade: {
      label: "Arcade",
      description: "Бонусы, препятствия, ускорение и щиты.",
    },
    classic: {
      label: "Classic",
      description: "Только классическая еда и хвост.",
    },
    zen: {
      label: "Zen",
      description: "Стены переносят змейку на другую сторону.",
    },
    challenge: {
      label: "Challenge",
      description: "Играй на готовых картах с препятствиями.",
    },
    time: {
      label: "Time Attack",
      description: "Набери максимум за ограниченное время.",
    },
  };

  const foodTypes = {
    magnet: { score: 10, color: "#ff9843", ttl: 9000, label: "магнит" },
    normal: {
      score: 10,
      color: "#ff8fab",
      glow: "#ff89d5",
      ttl: 0,
      label: "+10",
    },
    golden: {
      score: 30,
      color: "#ffd166",
      glow: "#fff0a3",
      ttl: 6500,
      label: "+30",
    },
    slow: {
      score: 5,
      color: "#7bdff2",
      glow: "#9bf6ff",
      ttl: 8000,
      label: "замедление",
    },
    shield: {
      score: 5,
      color: "#b8f7d4",
      glow: "#d8ffe8",
      ttl: 9000,
      label: "щит",
    },
    poison: {
      score: -10,
      color: "#ef476f",
      glow: "#ff6b6b",
      ttl: 7000,
      label: "яд",
    },
    teleport: {
      score: 12,
      color: "#c77dff",
      glow: "#e0aaff",
      ttl: 9000,
      label: "телепорт",
    },
    double: {
      score: 8,
      color: "#f7ff58",
      glow: "#ffff99",
      ttl: 9000,
      label: "x2",
    },
    ghost: {
      score: 8,
      color: "#ffffff",
      glow: "#9bf6ff",
      ttl: 8500,
      label: "призрак",
    },
    shrink: {
      score: 6,
      color: "#80ffdb",
      glow: "#64dfdf",
      ttl: 8500,
      label: "сжатие",
    },
    freeze: {
      score: 6,
      color: "#a0c4ff",
      glow: "#bde0fe",
      ttl: 8500,
      label: "заморозка",
    },
  };

  const mapPresets = {
    none: { label: "Без карты", obstacles: [] },
    cross: {
      label: "Крест",
      obstacles: [
        [9, 6],
        [9, 7],
        [9, 8],
        [9, 11],
        [9, 12],
        [9, 13],
        [6, 9],
        [7, 9],
        [8, 9],
        [11, 9],
        [12, 9],
        [13, 9],
      ],
    },
    arena: {
      label: "Арена",
      obstacles: [
        [4, 4],
        [5, 4],
        [14, 4],
        [15, 4],
        [4, 15],
        [5, 15],
        [14, 15],
        [15, 15],
        [4, 5],
        [15, 5],
        [4, 14],
        [15, 14],
      ],
    },
    corridors: {
      label: "Коридоры",
      obstacles: [
        [5, 3],
        [5, 4],
        [5, 5],
        [5, 6],
        [5, 13],
        [5, 14],
        [5, 15],
        [14, 4],
        [14, 5],
        [14, 6],
        [14, 7],
        [14, 12],
        [14, 13],
        [14, 14],
        [10, 9],
        [10, 10],
      ],
    },
  };

  function currentLevel(score) {
    return Math.max(1, Math.floor(score / 50) + 1);
  }

  function formatTime(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function sortLeaders(leaders) {
    return [...leaders].sort((a, b) => b.score - a.score).slice(0, 5);
  }

  function missionForDate(date = new Date()) {
    const daySeed = Math.floor(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
    );
    const missions = [
      {
        id: "score-150",
        text: "Набери 150 очков",
        target: 150,
        metric: "score",
      },
      { id: "eat-12", text: "Съешь 12 импульсов", target: 12, metric: "eaten" },
      {
        id: "shield-2",
        text: "Собери 2 щита",
        target: 2,
        metric: "shieldFood",
      },
      {
        id: "golden-3",
        text: "Собери 3 золотых импульса",
        target: 3,
        metric: "goldenFood",
      },
      {
        id: "time-90",
        text: "Продержись 90 секунд",
        target: 90000,
        metric: "time",
      },
    ];
    return missions[daySeed % missions.length];
  }

  function nextCell(head, dir, grid, wrap = false) {
    let x = head.x + dir.x;
    let y = head.y + dir.y;
    if (wrap) {
      x = (x + grid) % grid;
      y = (y + grid) % grid;
    }
    return { x, y };
  }

  function collides(point, snake, obstacles, grid, ghost = false) {
    const wall =
      point.x < 0 || point.y < 0 || point.x >= grid || point.y >= grid;
    const body =
      !ghost && snake.some((s) => s.x === point.x && s.y === point.y);
    const obstacle = obstacles.some((o) => o.x === point.x && o.y === point.y);
    return { wall, body, obstacle, crashed: wall || body || obstacle };
  }

  // Portable, versioned map format. Reject duplicates, oversized inputs and blocked spawn.
  function decodeMap(raw) {
    if (typeof raw !== "string" || raw.length > 800 || !raw.startsWith("NEON-MAP/1:"))
      throw new Error("Неверный формат карты.");
    const body = raw.slice(11);
    const cells = body ? body.split(",").map(token => {
      if (!/^(?:[0-9]|1[0-9])\.(?:[0-9]|1[0-9])$/.test(token)) throw new Error("Координата вне поля.");
      return token.split(".").map(Number);
    }) : [];
    if (cells.length > 100 || new Set(cells.map(c => c.join("."))).size !== cells.length ||
        cells.some(([x,y]) => y === 10 && x >= 3 && x <= 6))
      throw new Error("Не больше 100 уникальных стен; стартовые клетки свободны.");
    return cells;
  }
  function encodeMap(cells) {
    if (!Array.isArray(cells)) throw new Error("Неверная карта.");
    const code = "NEON-MAP/1:" + cells.map(c => c.join(".")).join(",");
    decodeMap(code);
    return code;
  }
  function analyseMap(cells) {
    const walls = new Set(decodeMap(encodeMap(cells)).map(c=>c.join(".")));
    const reached = new Set(["5.10"]), queue=[[5,10]];
    for (let i=0;i<queue.length;i++) {
      const [x,y]=queue[i];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const a=x+dx,b=y+dy,k=a+"."+b;
        if(a<0||b<0||a>=20||b>=20||walls.has(k)||reached.has(k))continue;
        reached.add(k);queue.push([a,b]);
      }
    }
    return { walls:walls.size, free:400-walls.size, reachable:reached.size, isolated:400-walls.size-reached.size };
  }
  function editorTemplate(id) {
    const out=[];
    for(let y=2;y<18;y++)for(let x=2;x<18;x++){
      if(y===10&&x>=3&&x<=6)continue;
      if(id==="maze"&&x%4===0&&y%5!==0&&y!==10)out.push([x,y]);
      if(id==="rings"&&((x===2||x===17)&&y!==9&&y!==10||(y===2||y===17)&&x!==9&&x!==10))out.push([x,y]);
      if(id==="islands"&&[3,8,13].includes(x)&&[3,7,13,16].includes(y))out.push([x,y]);
    }
    return id==="blank"?[]:out;
  }
  const api = {
    decodeMap, encodeMap, analyseMap, editorTemplate,
    difficulties,
    modes,
    foodTypes,
    mapPresets,
    currentLevel,
    formatTime,
    sortLeaders,
    missionForDate,
    nextCell,
    collides,
  };
  return api;
})();

if (typeof module !== "undefined") module.exports = SnakeCore;
