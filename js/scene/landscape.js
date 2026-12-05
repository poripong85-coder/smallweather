// 작은 날씨 · 정지된 풍경 (하늘, 언덕, 나무, 덤불, 들판, 정원 소품)
// 평평한 수채 그림책 느낌: 큰 언덕 사선, 동글동글한 나무, 짙은 덤불 띠, 흰·노란 점 들꽃.
import { rng, mix, rgba, lerp, clamp, TAU } from '../util.js';

export const PAL = {
  spring: {
    skyTop: '#a8c5ea', skyBot: '#e3ecf2', far: '#c2d8c6', hill: '#cfe39d', hillB: '#bcd78a',
    trees: ['#93b877', '#9cc07e', '#88ad6b'], bush: '#5f9248', bushD: '#4b7c39', meadow: '#b3d486', meadowB: '#a4ca78',
    grass: '#7fae5c', flowers: ['#ffffff', '#ffffff', '#fbf7e4', '#f3d36b', '#f5c6cf'], speck: '#ffffff', ground: 'grass',
  },
  summer: {
    skyTop: '#91bde8', skyBot: '#dbeaf3', far: '#b2cfba', hill: '#b6d777', hillB: '#a3ca66',
    trees: ['#77a555', '#6f9d4f', '#80ad5d'], bush: '#478238', bushD: '#386e2c', meadow: '#9dc869', meadowB: '#8dbc5b',
    grass: '#6a9f48', flowers: ['#ffffff', '#ffffff', '#f6e27a', '#fbf7e4'], speck: '#ffffff', ground: 'grass',
  },
  autumn: {
    skyTop: '#b2c7de', skyBot: '#f0e9da', far: '#d3cdb2', hill: '#e2d497', hillB: '#d6c582',
    trees: ['#d39a52', '#c47b45', '#b9a14d', '#a8743f', '#d8b25c'], bush: '#9a8a44', bushD: '#837436', meadow: '#d7ca8b', meadowB: '#cbbb79',
    grass: '#ad9c5a', flowers: ['#ffffff', '#f1c35b', '#e8a15e'], speck: '#fff8e6', ground: 'leaves',
  },
  winter: {
    skyTop: '#b7cce0', skyBot: '#ecf0f1', far: '#d3dde2', hill: '#eaf0ee', hillB: '#dbe4e3',
    trees: ['#8ea69a', '#869f93', '#97ada1'], bush: '#a8bbb1', bushD: '#92a89e', meadow: '#f4f5f1', meadowB: '#e8ece9',
    grass: '#bec5b6', flowers: ['#d4746c', '#ffffff'], speck: '#ffffff', ground: 'snow',
  },
};

/* 하늘 시간표 (null 은 계절 기본색) */
const SKY_KEYS = [
  { h: 0, top: '#1a2544', bot: '#33446a', tint: '#2a3660', ta: 0.56, stars: 1 },
  { h: 4.7, top: '#1c2746', bot: '#38486e', tint: '#2a3660', ta: 0.54, stars: 1 },
  { h: 6.1, top: '#8d9ec8', bot: '#f1c6b5', tint: '#e7b6a4', ta: 0.16, stars: 0.15 },
  { h: 7.6, top: null, bot: null, tint: null, ta: 0, stars: 0 },
  { h: 16, top: null, bot: null, tint: null, ta: 0, stars: 0 },
  { h: 17.4, top: '#b0c1dc', bot: '#f5d5a5', tint: '#efc386', ta: 0.15, stars: 0 },
  { h: 18.7, top: '#59628f', bot: '#e2a38f', tint: '#8579a9', ta: 0.3, stars: 0.35 },
  { h: 19.9, top: '#1c2746', bot: '#38486e', tint: '#2a3660', ta: 0.54, stars: 1 },
  { h: 24, top: '#1a2544', bot: '#33446a', tint: '#2a3660', ta: 0.56, stars: 1 },
];

export function skyAt(season, hour) {
  const pal = PAL[season];
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].h <= hour) i++;
  const a = SKY_KEYS[i];
  const b = SKY_KEYS[i + 1];
  const t = clamp((hour - a.h) / (b.h - a.h));
  const tA = a.tint ?? b.tint ?? '#ffffff';
  const tB = b.tint ?? a.tint ?? '#ffffff';
  return {
    top: mix(a.top ?? pal.skyTop, b.top ?? pal.skyTop, t),
    bot: mix(a.bot ?? pal.skyBot, b.bot ?? pal.skyBot, t),
    tint: mix(tA, tB, t),
    ta: lerp(a.ta, b.ta, t),
    stars: lerp(a.stars, b.stars, t),
  };
}

export function celestial(hour, W, H) {
  if (hour >= 5.7 && hour <= 19.2) {
    const u = (hour - 5.7) / 13.5;
    const warm = clamp(Math.max(0.16 - u, u - 0.8) / 0.16);
    return { kind: 'sun', x: W * (0.1 + 0.56 * u), y: H * (0.25 - 0.16 * Math.sin(u * Math.PI)), r: Math.min(W, H) * 0.045, warm };
  }
  return { kind: 'moon', x: W * 0.24, y: H * 0.11, r: Math.min(W, H) * 0.035, warm: 0 };
}

/** 풍경의 뼈대: 언덕 윗선, 덤불 윗선, 들판 윗선, 강아지가 걷는 선 */
export function geo(W, H, theme = 'meadow') {
  const u = (x) => clamp(x / W, -0.05, 1.05);
  const sea = theme === 'seaside';
  const hill0 = sea ? 0.585 : 0.5;
  const hillK = sea ? 0.43 : 0.37;
  const hillTop = (x) => H * (hill0 - hillK * Math.pow(Math.max(0, u(x)), 0.92));
  const farTop = (x) => H * (0.44 - 0.09 * Math.sin(Math.min(1, Math.max(0, x / (W * 0.8))) * Math.PI * 0.95));
  return {
    hillTop,
    farTop,
    seaY: H * 0.395,
    /** 땅이 시작되는 선 (먼 언덕이나 바다까지 포함) */
    landTop: (x) => Math.min(hillTop(x), sea ? H * 0.395 : x <= W * 0.8 ? farTop(x) : Infinity),
    bushTop: (x) => H * (0.665 - 0.13 * u(x)) + Math.sin(x * 0.045) * 2.2 + Math.sin(x * 0.13 + 1) * 1.2,
    meadowTop: (x) => H * (0.738 - 0.125 * u(x)) + Math.sin(x * 0.03 + 2) * 2 + Math.sin(x * 0.11) * 1,
    groundY: (x) => H * (0.85 - 0.095 * u(x)),
  };
}

/* ---------------- 하늘 ---------------- */
export function drawSky(ctx, W, H, sky, cel, season) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, sky.top);
  g.addColorStop(1, sky.bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 붓으로 스친 듯한 옅은 구름 결
  const r = rng('wisp' + season);
  ctx.lineCap = 'round';
  const wispA = 1 - sky.stars * 0.75;
  for (let i = 0; i < 6; i++) {
    const y = H * (0.04 + r() * 0.3);
    const x0 = -W * 0.15 + r() * W * 0.6;
    const len = W * (0.3 + r() * 0.5);
    ctx.strokeStyle = `rgba(255,255,255,${(0.16 + r() * 0.26) * wispA})`;
    ctx.lineWidth = 0.8 + r() * 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.quadraticCurveTo(x0 + len * 0.5, y - H * 0.02 * r(), x0 + len, y - H * (0.015 + r() * 0.05));
    ctx.stroke();
  }

  if (cel.kind === 'sun') {
    const core = mix('#fff7da', '#ffd59a', cel.warm);
    const glow = ctx.createRadialGradient(cel.x, cel.y, 0, cel.x, cel.y, cel.r * 6);
    glow.addColorStop(0, rgba(core, 0.55));
    glow.addColorStop(0.35, rgba(core, 0.18));
    glow.addColorStop(1, rgba(core, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rgba(core, 0.85);
    ctx.beginPath();
    ctx.arc(cel.x, cel.y, cel.r, 0, TAU);
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(cel.x, cel.y, 0, cel.x, cel.y, cel.r * 7);
    glow.addColorStop(0, 'rgba(250,244,214,0.35)');
    glow.addColorStop(1, 'rgba(250,244,214,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    // 초승달: 작은 캔버스에서 둥근 달을 그리고 한쪽을 지운다
    const m = document.createElement('canvas');
    const R = Math.ceil(cel.r * 2 + 4);
    m.width = m.height = R * 2;
    const mg = m.getContext('2d');
    mg.scale(2, 2);
    mg.fillStyle = '#f7f1d6';
    mg.beginPath();
    mg.arc(R / 2, R / 2, cel.r, 0, TAU);
    mg.fill();
    mg.globalCompositeOperation = 'destination-out';
    mg.beginPath();
    mg.arc(R / 2 + cel.r * 0.5, R / 2 - cel.r * 0.22, cel.r * 0.9, 0, TAU);
    mg.fill();
    ctx.drawImage(m, cel.x - R / 2, cel.y - R / 2, R, R);
  }
}

/* ---------------- 나무 ---------------- */
function tree(ctx, x, y, w, h, col, snow) {
  ctx.fillStyle = rgba(col, 0.92);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.bezierCurveTo(x - w * 0.58, y - h * 0.55, x - w * 0.3, y - h, x, y - h);
  ctx.bezierCurveTo(x + w * 0.3, y - h, x + w * 0.58, y - h * 0.55, x + w * 0.5, y);
  ctx.quadraticCurveTo(x, y + h * 0.07, x - w * 0.5, y);
  ctx.fill();
  // 그늘진 오른쪽
  ctx.fillStyle = rgba(mix(col, '#203018', 0.35), 0.28);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.04, y + h * 0.03);
  ctx.bezierCurveTo(x + w * 0.12, y - h * 0.5, x + w * 0.1, y - h * 0.86, x + w * 0.02, y - h * 0.99);
  ctx.bezierCurveTo(x + w * 0.3, y - h, x + w * 0.58, y - h * 0.55, x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
  // 빛이 닿는 가장자리
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(0.8, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h * 0.3);
  ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.78, x - w * 0.12, y - h * 0.95);
  ctx.stroke();
  if (snow) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.4, y - h * 0.6);
    ctx.bezierCurveTo(x - w * 0.34, y - h * 0.92, x - w * 0.18, y - h * 1.01, x, y - h * 1.01);
    ctx.bezierCurveTo(x + w * 0.18, y - h * 1.01, x + w * 0.36, y - h * 0.9, x + w * 0.42, y - h * 0.6);
    ctx.quadraticCurveTo(x + w * 0.2, y - h * 0.68, x, y - h * 0.62);
    ctx.quadraticCurveTo(x - w * 0.2, y - h * 0.7, x - w * 0.4, y - h * 0.6);
    ctx.fill();
  }
}

function edgePath(ctx, W, H, fn) {
  ctx.beginPath();
  ctx.moveTo(-12, H + 2);
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const x = -12 + ((W + 24) * i) / steps;
    ctx.lineTo(x, fn(x));
  }
  ctx.lineTo(W + 12, H + 2);
  ctx.closePath();
}

/* ---------------- 땅 전체 ---------------- */
export function drawLand(ctx, W, H, o) {
  const season = o.season;
  const theme = o.theme || 'meadow';
  const pal = PAL[season];
  const G = geo(W, H, theme);
  const r = rng(`land-${theme}-${season}-${Math.round(W)}x${Math.round(H)}`);
  const winter = season === 'winter';
  const area = W * H;

  /* 1. 먼 풍경 */
  if (theme === 'seaside') {
    const hy = H * 0.395;
    const sea = ctx.createLinearGradient(0, hy, 0, H * 0.56);
    const seaTop = winter ? '#a9bfcc' : season === 'autumn' ? '#9fbccb' : '#93bfd6';
    sea.addColorStop(0, seaTop);
    sea.addColorStop(1, mix(seaTop, '#e6f1f2', 0.45));
    ctx.fillStyle = sea;
    ctx.fillRect(0, hy, W, H - hy);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hy + 0.5);
    ctx.lineTo(W, hy + 0.5);
    ctx.stroke();
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const y = hy + 4 + r() * H * 0.14;
      const x = r() * W * 0.8;
      const l = 3 + r() * 12 * (y - hy) / (H * 0.1);
      ctx.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`;
      ctx.lineWidth = 0.8 + r() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + l, y);
      ctx.stroke();
    }
    // 멀리 작은 섬
    ctx.fillStyle = mix(pal.far, seaTop, 0.35);
    ctx.beginPath();
    ctx.ellipse(W * 0.12, hy + 1, W * 0.08, H * 0.018, 0, Math.PI, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = pal.far;
    ctx.beginPath();
    ctx.moveTo(-12, H);
    for (let i = 0; i <= 30; i++) {
      const x = -12 + ((W * 0.8 + 12) * i) / 30;
      ctx.lineTo(x, G.farTop(x));
    }
    ctx.lineTo(W * 0.8, H);
    ctx.closePath();
    ctx.fill();
    const farTrees = theme === 'forest' ? 26 : 7;
    for (let i = 0; i < farTrees; i++) {
      const x = r() * W * 0.62;
      const top = G.farTop(x);
      const y = top + H * (0.01 + r() * 0.05);
      const h = H * (0.03 + r() * 0.025) * (theme === 'forest' ? 1.4 : 1);
      tree(ctx, x, y, h * 0.55, h, mix(pal.trees[0], pal.far, 0.55), winter);
    }
  }

  /* 2. 큰 언덕 */
  edgePath(ctx, W, H, G.hillTop);
  const hg = ctx.createLinearGradient(0, H * 0.12, 0, H * 0.72);
  const hillCol = theme === 'canola' && !winter ? mix(pal.hill, '#ece27e', 0.45) : pal.hill;
  hg.addColorStop(0, hillCol);
  hg.addColorStop(1, pal.hillB);
  ctx.fillStyle = hg;
  ctx.fill();
  // 언덕 윗선의 빛
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const x = (W * i) / 40;
    if (i === 0) ctx.moveTo(x, G.hillTop(x) + 1);
    else ctx.lineTo(x, G.hillTop(x) + 1);
  }
  ctx.stroke();

  // 언덕 위의 반짝이는 점들
  const specks = Math.round(area / 650);
  for (let i = 0; i < specks; i++) {
    const x = r() * W;
    const top = G.hillTop(x) + 3;
    const bot = G.bushTop(x) - 2;
    if (bot <= top) continue;
    const y = top + r() * (bot - top);
    ctx.fillStyle = rgba(pal.speck, 0.18 + r() * 0.4);
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + r() * 1, 0, TAU);
    ctx.fill();
  }
  if (theme === 'canola' && !winter) {
    for (let i = 0; i < area / 70; i++) {
      const x = r() * W;
      const top = G.hillTop(x) + 4;
      const bot = G.bushTop(x) - 2;
      if (bot <= top) continue;
      const y = top + Math.pow(r(), 0.8) * (bot - top);
      const d = (y - H * 0.12) / (H * 0.6);
      ctx.fillStyle = r() < 0.85 ? rgba('#f2d457', 0.75 + r() * 0.25) : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(x, y, 0.7 + d * 2.2 * r(), 0, TAU);
      ctx.fill();
    }
  }

  /* 3. 언덕의 나무들 */
  const count = { meadow: 15, seaside: 8, forest: 30, canola: 9 }[theme] ?? 15;
  const trees = [];
  for (let i = 0; i < count * 3 && trees.length < count; i++) {
    const x = -W * 0.02 + r() * W * 1.04;
    const top = G.hillTop(x) + H * 0.035;
    const bot = G.bushTop(x) - H * 0.008;
    if (bot - top < H * 0.03) continue;
    const y = top + Math.pow(r(), 0.85) * (bot - top);
    if (trees.some((t) => Math.abs(t.x - x) < W * 0.05 && Math.abs(t.y - y) < H * 0.03)) continue;
    const d = clamp((y - H * 0.14) / (H * 0.5));
    const hgt = H * (0.045 + 0.065 * d) * (theme === 'forest' ? 1.25 : 1) * (0.85 + r() * 0.3);
    trees.push({ x, y, h: hgt, col: pal.trees[Math.floor(r() * pal.trees.length)] });
  }
  trees.sort((a, b) => a.y - b.y).forEach((t) => tree(ctx, t.x, t.y, t.h * 0.56, t.h, t.col, winter));

  /* 4. 덤불 띠 */
  edgePath(ctx, W, H, G.bushTop);
  ctx.fillStyle = pal.bush;
  ctx.fill();
  ctx.lineCap = 'round';
  const fringe = Math.round(W * 1.8);
  for (let i = 0; i < fringe; i++) {
    const x = r() * W;
    const y0 = G.bushTop(x) + 2 + r() * 5;
    const len = 3 + r() * 9;
    ctx.strokeStyle = rgba(r() < 0.5 ? pal.bush : pal.bushD, 0.6 + r() * 0.4);
    ctx.lineWidth = 0.8 + r() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (r() - 0.5) * 4, y0 - len);
    ctx.stroke();
  }
  for (let i = 0; i < W * 1.2; i++) {
    const x = r() * W;
    const y = G.bushTop(x) + 4 + r() * (G.meadowTop(x) - G.bushTop(x));
    ctx.strokeStyle = rgba(pal.bushD, 0.35 + r() * 0.35);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 2, y - 2 - r() * 5);
    ctx.stroke();
  }
  if (winter) {
    for (let i = 0; i < W * 0.9; i++) {
      const x = r() * W;
      const y = G.bushTop(x) - 3 + r() * 6;
      ctx.fillStyle = `rgba(255,255,255,${0.6 + r() * 0.4})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + r() * 1.6, 0, TAU);
      ctx.fill();
    }
  }
  if (theme === 'forest') {
    // 오른쪽 끝의 키 큰 나무
    tree(ctx, W * 0.97, G.meadowTop(W * 0.97) + 4, W * 0.22, H * 0.42, mix(pal.trees[1], '#2c4a2a', 0.25), winter);
    tree(ctx, W * 0.86, G.meadowTop(W * 0.86) + 6, W * 0.15, H * 0.3, mix(pal.trees[0], '#2c4a2a', 0.15), winter);
  }

  /* 5. 들판 */
  edgePath(ctx, W, H, G.meadowTop);
  const mg = ctx.createLinearGradient(0, H * 0.6, 0, H);
  const meadowCol = theme === 'canola' && !winter ? mix(pal.meadow, '#dfe08a', 0.3) : pal.meadow;
  mg.addColorStop(0, meadowCol);
  mg.addColorStop(1, pal.meadowB);
  ctx.fillStyle = mg;
  ctx.fill();
  // 덤불 쪽으로 솟은 들풀
  for (let i = 0; i < W * 1.4; i++) {
    const x = r() * W;
    const y0 = G.meadowTop(x) + 3;
    const len = 3 + r() * 8;
    ctx.strokeStyle = rgba(mix(meadowCol, '#ffffff', r() * 0.15), 0.85);
    ctx.lineWidth = 0.8 + r() * 1;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (r() - 0.5) * 3, y0 - len);
    ctx.stroke();
  }
  // 들판의 풀결
  const blades = Math.round(area / (winter ? 900 : 260));
  for (let i = 0; i < blades; i++) {
    const x = r() * W;
    const top = G.meadowTop(x);
    const y = top + 4 + r() * (H - top);
    const d = (y - top) / (H - top);
    ctx.strokeStyle = rgba(pal.grass, 0.18 + r() * 0.35);
    ctx.lineWidth = 0.7 + d * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 3, y - (2 + d * 7) * (0.6 + r() * 0.6));
    ctx.stroke();
  }
  if (winter) {
    // 눈 위의 파란 그늘
    for (let i = 0; i < 9; i++) {
      const x = r() * W;
      const y = G.meadowTop(x) + r() * (H - G.meadowTop(x));
      ctx.fillStyle = 'rgba(170,190,205,0.12)';
      ctx.beginPath();
      ctx.ellipse(x, y, W * (0.08 + r() * 0.12), H * 0.012, -0.12, 0, TAU);
      ctx.fill();
    }
  }
  if (pal.ground === 'leaves') {
    for (let i = 0; i < area / 900; i++) {
      const x = r() * W;
      const top = G.meadowTop(x);
      const y = top + 4 + r() * (H - top);
      ctx.fillStyle = rgba(pal.trees[Math.floor(r() * pal.trees.length)], 0.8);
      ctx.beginPath();
      ctx.ellipse(x, y, 1.8 + r() * 1.6, 1 + r() * 0.8, r() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  // 들꽃
  const fl = Math.round(area / (winter ? 2600 : season === 'autumn' ? 320 : 170)) * (theme === 'canola' ? 2 : 1);
  for (let i = 0; i < fl; i++) {
    const x = r() * W;
    const top = G.meadowTop(x);
    const y = top + 5 + Math.pow(r(), 0.65) * (H - top - 4);
    const d = (y - top) / (H - top);
    const size = (0.6 + d * 2.1) * (0.6 + r() * 0.6);
    let col = pal.flowers[Math.floor(r() * pal.flowers.length)];
    if (theme === 'canola' && !winter && r() < 0.6) col = '#f2d35a';
    ctx.fillStyle = col;
    if (size > 2 && !winter) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * size * 0.75, y + Math.sin(a) * size * 0.6, size * 0.55, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = col === '#ffffff' || col === '#fbf7e4' ? '#f0c95a' : '#fff6d6';
      ctx.beginPath();
      ctx.arc(x, y, size * 0.38, 0, TAU);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.75 + r() * 0.25;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.7, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  /* 6. 정원 소품 (정지된 것들) */
  const gd = o.garden || {};
  const s = Math.min(W, H * 0.85);
  const order = ['mailbox', 'house', 'lantern', 'bench', 'bowl', 'flowers'];
  for (const id of order) {
    if (!gd[id]) continue;
    const spot = gardenSpot(id, W, H, G);
    drawGardenItem(ctx, id, spot.x, spot.y, s * spot.k, season);
  }
}

/** 소품 자리 (x, 바닥 y, 크기 비율) */
export function gardenSpot(id, W, H, G = geo(W, H)) {
  // k: 정원 크기에 대한 소품 크기
  switch (id) {
    case 'house': return { x: W * 0.17, y: G.groundY(W * 0.17) - H * 0.045, k: 0.28 };
    case 'lantern': return { x: W * 0.355, y: G.groundY(W * 0.355) - H * 0.04, k: 0.13 };
    case 'bench': return { x: W * 0.73, y: G.groundY(W * 0.73) - H * 0.035, k: 0.21 };
    case 'mailbox': return { x: W * 0.91, y: G.groundY(W * 0.91) - H * 0.05, k: 0.12 };
    case 'bowl': return { x: W * 0.4, y: G.groundY(W * 0.4) + H * 0.06, k: 0.09 };
    case 'flowers': return { x: W * 0.13, y: H * 0.975, k: 0.26 };
    case 'pinwheel': return { x: W * 0.88, y: H * 0.965, k: 0.16 };
    default: return { x: W / 2, y: H * 0.9, k: 0.1 };
  }
}

function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(40,60,30,0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.18, 0, 0, TAU);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 정원 소품 하나 그리기. (x, y) 는 바닥 가운데, s 는 너비 기준 크기 */
export function drawGardenItem(ctx, id, x, y, s, season, t = 0, extra = {}) {
  const winter = season === 'winter';
  ctx.save();
  switch (id) {
    case 'house': {
      const w = s;
      const h = s * 0.8;
      shadow(ctx, x, y, w * 0.5);
      ctx.fillStyle = '#d0aa80';
      rr(ctx, x - w * 0.38, y - h * 0.6, w * 0.76, h * 0.6, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,80,50,0.16)';
      ctx.fillRect(x + w * 0.12, y - h * 0.6, w * 0.26, h * 0.6);
      ctx.strokeStyle = 'rgba(120,80,50,0.25)';
      ctx.lineWidth = 0.8;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x - w * 0.38, y - (h * 0.6 * i) / 4);
        ctx.lineTo(x + w * 0.38, y - (h * 0.6 * i) / 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#9d6b57';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y - h * 0.56);
      ctx.lineTo(x, y - h * 1.05);
      ctx.lineTo(x + w * 0.5, y - h * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y - h * 0.56);
      ctx.lineTo(x, y - h * 1.05);
      ctx.lineTo(x - w * 0.02, y - h * 0.94);
      ctx.lineTo(x - w * 0.4, y - h * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5e4637';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.12, y);
      ctx.lineTo(x - w * 0.12, y - h * 0.26);
      ctx.arc(x, y - h * 0.26, w * 0.12, Math.PI, 0);
      ctx.lineTo(x + w * 0.12, y);
      ctx.closePath();
      ctx.fill();
      if (winter) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.moveTo(x - w * 0.52, y - h * 0.55);
        ctx.lineTo(x, y - h * 1.07);
        ctx.lineTo(x + w * 0.52, y - h * 0.55);
        ctx.lineTo(x + w * 0.4, y - h * 0.6);
        ctx.lineTo(x, y - h * 0.97);
        ctx.lineTo(x - w * 0.4, y - h * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'bench': {
      const w = s;
      shadow(ctx, x, y, w * 0.5);
      ctx.fillStyle = '#8c6a50';
      ctx.fillRect(x - w * 0.4, y - w * 0.22, w * 0.06, w * 0.22);
      ctx.fillRect(x + w * 0.34, y - w * 0.22, w * 0.06, w * 0.22);
      ctx.fillStyle = '#b48a64';
      rr(ctx, x - w * 0.48, y - w * 0.27, w * 0.96, w * 0.08, 2);
      ctx.fill();
      ctx.fillStyle = '#a77f5b';
      rr(ctx, x - w * 0.46, y - w * 0.52, w * 0.92, w * 0.07, 2);
      ctx.fill();
      rr(ctx, x - w * 0.46, y - w * 0.41, w * 0.92, w * 0.07, 2);
      ctx.fill();
      ctx.fillStyle = '#8c6a50';
      ctx.fillRect(x - w * 0.38, y - w * 0.52, w * 0.05, w * 0.27);
      ctx.fillRect(x + w * 0.33, y - w * 0.52, w * 0.05, w * 0.27);
      if (winter) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        rr(ctx, x - w * 0.48, y - w * 0.31, w * 0.96, w * 0.05, 2);
        ctx.fill();
        rr(ctx, x - w * 0.46, y - w * 0.555, w * 0.92, w * 0.04, 2);
        ctx.fill();
      }
      break;
    }
    case 'mailbox': {
      const w = s;
      shadow(ctx, x, y, w * 0.35);
      ctx.fillStyle = '#9b7a5d';
      ctx.fillRect(x - w * 0.06, y - w * 0.85, w * 0.12, w * 0.85);
      ctx.fillStyle = '#d98a72';
      rr(ctx, x - w * 0.32, y - w * 1.2, w * 0.64, w * 0.4, w * 0.18);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      rr(ctx, x - w * 0.28, y - w * 1.17, w * 0.3, w * 0.12, w * 0.06);
      ctx.fill();
      ctx.fillStyle = '#7f5a48';
      ctx.fillRect(x + w * 0.24, y - w * 1.38, w * 0.05, w * 0.3);
      ctx.fillStyle = '#f2c35e';
      ctx.fillRect(x + w * 0.24, y - w * 1.38, w * 0.18, w * 0.1);
      if (winter) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        rr(ctx, x - w * 0.33, y - w * 1.25, w * 0.66, w * 0.1, w * 0.05);
        ctx.fill();
      }
      break;
    }
    case 'bowl': {
      const w = s;
      shadow(ctx, x, y + w * 0.02, w * 0.55);
      ctx.fillStyle = '#88a9bf';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y - w * 0.22);
      ctx.quadraticCurveTo(x - w * 0.45, y, x, y);
      ctx.quadraticCurveTo(x + w * 0.45, y, x + w * 0.5, y - w * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a7c4d6';
      ctx.beginPath();
      ctx.ellipse(x, y - w * 0.22, w * 0.5, w * 0.12, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = winter ? '#e9f1f4' : '#d4ebf3';
      ctx.beginPath();
      ctx.ellipse(x, y - w * 0.21, w * 0.4, w * 0.08, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(x - w * 0.14, y - w * 0.22, w * 0.1, w * 0.025, 0, 0, TAU);
      ctx.fill();
      break;
    }
    case 'flowers': {
      const w = s;
      const fr = rng('flowers' + season);
      const kinds = {
        spring: { petals: ['#f2a9b8', '#f6d36e', '#f7c4cf'], leaf: '#6f9f50', tall: 0.42 },
        summer: { petals: ['#f3c74e', '#f6d76a'], leaf: '#5d8f42', tall: 0.62, center: '#8a6a3a' },
        autumn: { petals: ['#f3b7c8', '#ffffff', '#e9a3be'], leaf: '#8a9a4e', tall: 0.5 },
        winter: { petals: ['#d4605a', '#c94f4f'], leaf: '#4f7a52', tall: 0.3 },
      }[season];
      for (let i = 0; i < 9; i++) {
        const fx = x - w * 0.5 + fr() * w;
        const ht = w * kinds.tall * (0.6 + fr() * 0.5);
        ctx.strokeStyle = kinds.leaf;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(fx, y);
        ctx.quadraticCurveTo(fx + (fr() - 0.5) * 6, y - ht * 0.5, fx + (fr() - 0.5) * 4, y - ht);
        ctx.stroke();
        ctx.fillStyle = kinds.leaf;
        ctx.beginPath();
        ctx.ellipse(fx + 3, y - ht * 0.35, 3.4, 1.4, -0.6, 0, TAU);
        ctx.fill();
        const px = fx + (fr() - 0.5) * 4;
        const py = y - ht;
        const col = kinds.petals[Math.floor(fr() * kinds.petals.length)];
        const pr = w * 0.035 * (season === 'summer' ? 1.5 : 1);
        ctx.fillStyle = col;
        if (season === 'spring') {
          ctx.beginPath();
          ctx.moveTo(px - pr, py);
          ctx.quadraticCurveTo(px - pr, py - pr * 2.1, px, py - pr * 1.6);
          ctx.quadraticCurveTo(px + pr, py - pr * 2.1, px + pr, py);
          ctx.quadraticCurveTo(px, py + pr * 0.9, px - pr, py);
          ctx.fill();
        } else {
          const n = season === 'summer' ? 9 : 6;
          for (let p = 0; p < n; p++) {
            const a = (p / n) * TAU;
            ctx.beginPath();
            ctx.ellipse(px + Math.cos(a) * pr, py + Math.sin(a) * pr, pr * 0.75, pr * 0.42, a, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = kinds.center || '#f3d36b';
          ctx.beginPath();
          ctx.arc(px, py, pr * 0.55, 0, TAU);
          ctx.fill();
        }
        if (winter) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.arc(px - 1, py - pr * 0.8, pr * 0.6, 0, TAU);
          ctx.fill();
        }
      }
      break;
    }
    case 'lantern': {
      const w = s;
      shadow(ctx, x, y, w * 0.3);
      ctx.fillStyle = '#6f5c4c';
      ctx.fillRect(x - w * 0.05, y - w * 1.25, w * 0.1, w * 1.25);
      ctx.fillStyle = '#5f4f42';
      rr(ctx, x - w * 0.22, y - w * 1.62, w * 0.44, w * 0.08, 2);
      ctx.fill();
      ctx.fillStyle = extra.lit ? '#ffe9a8' : '#efe4c2';
      rr(ctx, x - w * 0.17, y - w * 1.55, w * 0.34, w * 0.3, 3);
      ctx.fill();
      ctx.strokeStyle = '#6f5c4c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - w * 0.17, y - w * 1.55, w * 0.34, w * 0.3);
      ctx.fillStyle = '#5f4f42';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.24, y - w * 1.6);
      ctx.lineTo(x, y - w * 1.78);
      ctx.lineTo(x + w * 0.24, y - w * 1.6);
      ctx.closePath();
      ctx.fill();
      if (winter) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.moveTo(x - w * 0.25, y - w * 1.6);
        ctx.lineTo(x, y - w * 1.8);
        ctx.lineTo(x + w * 0.25, y - w * 1.6);
        ctx.lineTo(x, y - w * 1.7);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'pinwheel': {
      const w = s;
      ctx.strokeStyle = '#8d7a62';
      ctx.lineWidth = Math.max(1.2, w * 0.04);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - w);
      ctx.stroke();
      const cols = ['#f2b5a6', '#f5d77a', '#a9cfe6', '#b9dba0'];
      ctx.translate(x, y - w);
      ctx.rotate(t);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.36, -w * 0.06);
        ctx.quadraticCurveTo(w * 0.3, w * 0.18, 0, w * 0.04);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.05, 0, TAU);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/** 강아지가 물어 오는 선물 그리기 */
export function drawPresent(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(40,60,30,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 6, 1.4, 0, 0, TAU);
  ctx.fill();
  if (id === 'dandelion') {
    ctx.strokeStyle = '#6f9f50';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(0, -1, 3, -2);
    ctx.stroke();
    ctx.fillStyle = '#f4cf48';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      ctx.beginPath();
      ctx.ellipse(4 + Math.cos(a) * 2.2, -2.5 + Math.sin(a) * 2.2, 1.3, 0.7, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#e9b93a';
    ctx.beginPath();
    ctx.arc(4, -2.5, 1.2, 0, TAU);
    ctx.fill();
  } else if (id === 'clover') {
    ctx.strokeStyle = '#4f8a3b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(1, -2);
    ctx.stroke();
    ctx.fillStyle = '#5f9a47';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      ctx.beginPath();
      ctx.arc(2 + Math.cos(a) * 1.9, -3 + Math.sin(a) * 1.9, 1.8, 0, TAU);
      ctx.fill();
    }
  } else if (id === 'maple') {
    ctx.fillStyle = '#d4553e';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * TAU;
      const a2 = a + TAU / 10;
      ctx.lineTo(Math.cos(a) * 5, -3 + Math.sin(a) * 4.4);
      ctx.lineTo(Math.cos(a2) * 2, -3 + Math.sin(a2) * 1.8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9c3b2a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(0, 1);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#8a6141';
    ctx.beginPath();
    ctx.ellipse(0, -3, 3.2, 4.2, 0.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#6b4a31';
    ctx.lineWidth = 0.7;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-3 + i * 0.4, -3 + i * 1.6);
      ctx.lineTo(3 + i * 0.4, -3.6 + i * 1.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}
