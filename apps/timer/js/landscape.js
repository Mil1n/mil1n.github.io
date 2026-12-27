// Draw once per page. Only CSS colour filters change when switching themes.
let landscape;
export function mountLandscape(container) {
  if (!container) return;
  if (!landscape) landscape = draw();
  container.prepend(landscape);
}

function draw() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 1800;
  canvas.height = 1300;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  let seed = 539;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fill = (style, x = 0, y = 0, w = 900, h = 650) => {
    ctx.fillStyle = style;
    ctx.fillRect(x, y, w, h);
  };
  const gradient = (top, bottom, stops) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  };
  fill(
    gradient(0, 650, [
      [0, '#0f1929'],
      [0.3, '#13283f'],
      [0.52, '#214560'],
      [0.66, '#538699'],
      [0.77, '#86b8b2'],
      [1, '#122232']
    ])
  );
  // Translucent curtains of light.
  for (let x = 0; x < 900; x++) {
    const y = 330 + 45 * Math.sin(x / 114) + 60 * Math.cos(x / 166);
    const strength = 0.33 + 0.15 * Math.cos(x / 19) + random() * 0.06;
    ctx.globalAlpha = strength;
    fill(
      gradient(y - 235, y + 40, [
        [0, '#4bdcca00'],
        [0.8, '#45ddbc70'],
        [1, '#55fde000']
      ]),
      x,
      0,
      1,
      600
    );
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 435; i++) {
    const x = random() * 900,
      y = random() * 390;
    const r = 0.2 + random() ** 5 * 1.15;
    ctx.globalAlpha = (0.2 + random() * 0.7) * (1 - y / 510);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#d6f7ff';
    ctx.fill();
    if (r > 1.2) {
      fill('#dcffff', x - 3, y, 6, 0.5);
      fill('#dcffff', x, y - 3, 0.5, 6);
    }
  }
  ctx.globalAlpha = 1;

  function pine(x, y, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    for (const side of [-1, 1]) {
      ctx.moveTo(x, y - h);
      for (let i = 1; i < 18; i++) {
        const a = i / 18;
        const w = h * (0.02 + a * (0.1 + random() * 0.13)) * side;
        ctx.lineTo(x + w * 0.36, y - h + (a - 0.09) * h);
        ctx.lineTo(x + w, y - h + a * h);
        ctx.lineTo(x + w * 0.65, y - h + (a - 0.01) * h);
      }
      ctx.lineTo(x + h * 0.017 * side, y + 1);
      ctx.lineTo(x, y + 1);
    }
    ctx.fill();
  }

  function ridge(heights, color, roughness, trees = 0) {
    const points = [];
    function segment(x, y, end, next) {
      const gap = end - x;
      if (gap < 2) {
        points.push([x, y]);
        return;
      }
      const mid = (y + next) / 2 + (random() - 0.5) * gap ** 0.8 * roughness;
      segment(x, y, x + gap / 2, mid);
      segment(x + gap / 2, mid, end, next);
    }
    const step = 904 / (heights.length - 1);
    for (let i = 1; i < heights.length; i++) {
      segment(step * (i - 1) - 2, heights[i - 1], step * i - 2, heights[i]);
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-2, 652);
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(902, 652);
    ctx.fill();
    if (trees) {
      points.forEach(([x, y]) => {
        if (random() < 0.65)
          pine(x, y + 4, trees * (0.12 + random() ** 3) * (0.2 + Math.abs(x - 450) / 450), color);
      });
    }
  }
  ridge([335, 370, 340, 390, 350, 413, 376, 360, 378, 327, 361, 310], '#38657b', 1.25);
  ridge([343, 363, 392, 377, 400, 440, 401, 426, 413, 389, 365, 370, 343], '#254c65', 0.95);
  ridge([375, 418, 421, 446, 467, 435, 405, 412, 380], '#17374d', 0.56, 20);
  ridge([405, 463, 472, 496, 484, 477, 455, 427, 414], '#102a3c', 0.55, 39);
  ridge([474, 515, 520, 548, 532, 491, 467], '#0a1d2c', 0.4, 66);
  ridge([497, 555, 586, 606, 574, 559, 518], '#071622', 0.42, 119);
  fill(
    gradient(360, 650, [
      [0, '#0b132000'],
      [1, '#0b121e']
    ])
  );
  const shadow = ctx.createRadialGradient(450, 289, 40, 450, 289, 315);
  shadow.addColorStop(0, '#0713259c');
  shadow.addColorStop(1, '#07132500');
  fill(shadow);
  return canvas;
}
