// 작은 날씨 · 강아지 (그리기 + 마음대로 지내는 하루 + 날씨 반응)
// 좌표: 오른쪽을 바라보는 옆모습, 발바닥이 y=0, 몸 길이 약 50 단위.
// 아기 강아지 비율: 큰 머리, 짧은 주둥이, 짧고 통통한 다리와 동그란 발, 복슬한 털.
import { TAU, rng, approach, clamp, mix, rgba } from '../util.js';

const EYE = '#2b2623';

function jitter(seed) {
  const r = rng('fluff-' + seed);
  return Array.from({ length: 256 }, () => r());
}

const rgbaCache = new Map();
function rgbaOf(col, a) {
  const k = col + a;
  if (!rgbaCache.has(k)) rgbaCache.set(k, rgba(col, a));
  return rgbaCache.get(k);
}

const hiCache = new Map();
function hiOf(col) {
  if (!hiCache.has(col)) hiCache.set(col, col[0] === '#' ? mix(col, '#ffffff', 0.42) : col);
  return hiCache.get(col);
}

/* ------------------------------------------------------------ */
/*  털                                                          */
/* ------------------------------------------------------------ */

/** 타원 둘레에 크고 작은 털 덩어리를 붙인 경로 */
function blobPath(ctx, cx, cy, rx, ry, puff, J, j0) {
  ctx.moveTo(cx + rx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  if (puff <= 0.3) return;
  const n = Math.max(9, Math.round((rx + ry) * 0.8));
  for (let i = 0; i < n; i++) {
    const k = J[(j0 + i) % J.length];
    const k2 = J[(j0 + i + 61) % J.length];
    const a = (i / n) * TAU + k * 0.3;
    const pr = puff * (0.6 + k2 * 0.62);
    const px = cx + Math.cos(a) * (rx - pr * 0.5);
    const py = cy + Math.sin(a) * (ry - pr * 0.5);
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, TAU);
  }
}

/** 털결: 곱슬이는 작은 동그라미, 부드러운 털은 짧은 붓질 */
function furMarks(ctx, cx, cy, rx, ry, L, J, j0, n) {
  ctx.save();
  ctx.strokeStyle = L.shade;
  ctx.globalAlpha = L.coat === 'curly' ? 0.5 : 0.4;
  ctx.lineWidth = 0.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = J[(j0 + i * 3 + 5) % J.length] * TAU;
    const r = 0.22 + J[(j0 + i * 3 + 6) % J.length] * 0.5;
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r * 0.9 + ry * 0.12;
    if (L.coat === 'curly') {
      ctx.moveTo(x + 1.15, y);
      ctx.arc(x, y, 1.15, 0, Math.PI * 1.3);
    } else {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 0.9, y + 1.1, x - 2, y + 1.6);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** 털뭉치 하나: 윤곽 → 그늘 → 바탕 → 빛 → 털결 순서로 칠해 복슬한 입체감을 만든다 */
function blob(ctx, cx, cy, rx, ry, col, L, J, j0, o = {}) {
  const puff = L.puff * (o.puff ?? 1);
  if (!o.noLine) {
    ctx.fillStyle = L.line;
    ctx.beginPath();
    blobPath(ctx, cx, cy, rx + 0.9, ry + 0.9, puff, J, j0);
    ctx.fill();
  }
  if (!o.flat) {
    ctx.fillStyle = o.shade || L.shade;
    ctx.beginPath();
    blobPath(ctx, cx, cy + 1.1, rx, ry, puff, J, j0);
    ctx.fill();
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  blobPath(ctx, cx - 0.3, cy - (o.flat ? 0 : 0.8), rx - (o.flat ? 0 : 0.6), ry - (o.flat ? 0 : 0.9), puff, J, j0);
  ctx.fill();
  if (o.hi) {
    // 햇빛이 닿는 위쪽만 부드럽게 밝게
    const gr = ctx.createRadialGradient(cx - rx * 0.28, cy - ry * 0.5, 0, cx - rx * 0.28, cy - ry * 0.5, Math.max(rx, ry) * 1.05);
    const hc = hiOf(col);
    gr.addColorStop(0, rgbaOf(hc, 0.7));
    gr.addColorStop(0.55, rgbaOf(hc, 0.22));
    gr.addColorStop(1, rgbaOf(hc, 0));
    ctx.fillStyle = gr;
    ctx.fill();
  }
  if (o.fur) furMarks(ctx, cx, cy, rx, ry, L, J, j0, o.fur);
}

function capsule(ctx, w, len) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(-r, len - r);
  ctx.arc(0, len - r, r, Math.PI, 0, true);
  ctx.lineTo(r, 0);
  ctx.arc(0, 0, r, 0, Math.PI, true);
  ctx.closePath();
}

/** 짧고 통통한 다리 + 동그란 발 */
function leg(ctx, x, top, len, ang, col, L) {
  if (len < 1.2) return;
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(ang);
  const w = 7.6;
  ctx.fillStyle = L.line;
  ctx.save();
  ctx.scale(1.14, 1.02);
  capsule(ctx, w, len + 0.3);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(1.3, len - 2.4, 4.9, 2.9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = col;
  capsule(ctx, w, len);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1.3, len - 2.55, 4.15, 2.3, 0, 0, TAU);
  ctx.fill();
  toes(ctx, 1.3, len - 2.55, L);
  ctx.restore();
}

function toes(ctx, x, y, L) {
  ctx.strokeStyle = L.line;
  ctx.lineWidth = 0.55;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 1.1, y - 0.6);
  ctx.lineTo(x + 1.25, y + 1.6);
  ctx.moveTo(x + 2.7, y - 0.3);
  ctx.lineTo(x + 2.8, y + 1.4);
  ctx.stroke();
}

/** 엎드리거나 앉았을 때 보이는 발 */
function paw(ctx, x, y, col, L, rx = 4.6, ry = 2.5) {
  ctx.fillStyle = L.line;
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 0.8, ry + 0.75, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y - 0.1, rx, ry, 0, 0, TAU);
  ctx.fill();
  toes(ctx, x, y - 0.1, L);
}

/** 끝이 동그스름한 세모 귀 */
function pointyEar(ctx, bx, by, w, h, lean, col, inner, L) {
  const path = (s, dy = 0) => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5 * s, dy);
    ctx.quadraticCurveTo(-w * 0.36 * s, -h * 0.72 * s + dy, -w * 0.06 * s, -h * s + dy);
    ctx.quadraticCurveTo(w * 0.1 * s, -h * 1.03 * s + dy, w * 0.2 * s, -h * 0.9 * s + dy);
    ctx.quadraticCurveTo(w * 0.44 * s, -h * 0.45 * s + dy, w * 0.5 * s, dy);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(lean);
  ctx.fillStyle = L.line;
  path(1.13, 0.4);
  ctx.fill();
  ctx.fillStyle = col;
  path(1);
  ctx.fill();
  ctx.fillStyle = inner;
  path(0.56, -1.2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------ */
/*  그리기                                                      */
/* ------------------------------------------------------------ */

/** 자세(pose)를 받아 강아지를 그린다 */
export function drawDog(ctx, L, J, p, scale) {
  const lie = clamp(p.lie);
  const sit = clamp(p.sit) * (1 - lie);
  const bow = clamp(p.bow || 0) * (1 - lie) * (1 - sit);
  const face = p.face ?? p.dir;
  ctx.save();
  ctx.translate(p.x, p.y);

  // 그림자
  const sh = 1 - Math.min(p.jump, 30) / 42;
  ctx.fillStyle = 'rgba(38,58,28,0.16)';
  ctx.beginPath();
  ctx.ellipse(face * 1.5 * scale, 0.6 * scale, 19 * sh * (1 + lie * 0.2) * scale, 3.4 * sh * scale, 0, 0, TAU);
  ctx.fill();

  // 돌아설 때는 잠깐 납작해졌다가 반대쪽으로 펴진다
  const fs = (face < 0 ? -1 : 1) * Math.max(0.14, Math.abs(face));
  ctx.scale(scale * fs, scale);
  ctx.translate(0, -p.jump - p.bob);
  // 뛰어오르면 길쭉, 내려앉으면 납작
  const sq = p.sq || 0;
  if (sq) ctx.scale(1 - sq * 0.5, 1 + sq);
  if (p.rot) {
    ctx.translate(0, -13);
    ctx.rotate(p.rot);
    ctx.translate(0, 13);
  }

  const br = p.breath || 0;
  const bodyY = -14.5 + lie * 5.6 - bow * 1.2;
  const sitA = -0.44 * sit + 0.3 * bow;
  const pvx = -10.5;
  const pvy = bodyY + 7;
  const cA = Math.cos(sitA);
  const sA = Math.sin(sitA);
  const R = (x, y) => {
    const dx = x - pvx;
    const dy = y - pvy;
    return [pvx + dx * cA - dy * sA, pvy + dx * sA + dy * cA];
  };
  const g = p.legAmp;
  const ph = p.legPhase;
  const sw = (o) => Math.sin(ph + o) * g;
  const lift = (o) => Math.max(0, Math.cos(ph + o)) * g * 2.4;
  const legTop = bodyY + 5.5;
  const backLen = Math.max(0, -legTop) * (1 - sit * 0.85);
  const reach = -bow * 1.05;
  const dig = clamp(p.dig || 0);
  const digA = (o) => (dig ? (Math.sin(p.digPh + o) * 0.85 - 0.45) * dig : 0);
  const frontLen = (fy, ang) => Math.min(16, Math.max(0, -fy) / Math.max(0.45, Math.cos(ang)));
  const showLegs = lie < 0.9;
  const scratch = clamp(p.scratch || 0) * sit;

  // 먼 쪽 다리
  if (showLegs) {
    leg(ctx, -8.5, legTop, backLen - lift(Math.PI), sw(Math.PI), L.shade, L);
    const [fx, fy] = R(9, legTop);
    const a = sw(0) + reach + digA(Math.PI);
    leg(ctx, fx, fy, frontLen(fy, a) - lift(0) * (1 - dig), a, L.shade, L);
  } else {
    paw(ctx, 13.6, -2.7, L.shade, L, 4.4, 2.4);
  }

  // 꼬리
  const [tx, ty] = R(-14.5, bodyY - 4);
  const tAng = (lie > 0.5 ? -2.8 : -2.2) + p.tail + sitA * 0.6 + bow * 0.35;
  const tc = L.tailCol || L.body;
  if (L.tail === 'pom') {
    blob(ctx, tx + Math.cos(tAng) * 5.2, ty + Math.sin(tAng) * 5.2, 5.9, 5.6, tc, L, J, 40, { puff: 0.8, hi: true });
  } else if (L.tail === 'plume') {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tAng);
    blob(ctx, 7.5, 0, 8.8, 4.4, tc, L, J, 44, { puff: 0.65, hi: true });
    ctx.restore();
  } else {
    // 말린 꼬리
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tAng + 2.25);
    ctx.lineCap = 'round';
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-3.2, -6.5, -2, -12.5, 4, -11.5);
      ctx.bezierCurveTo(8.5, -10.5, 7.5, -6, 4, -6.2);
    };
    ctx.strokeStyle = L.line;
    ctx.lineWidth = 8;
    path();
    ctx.stroke();
    ctx.strokeStyle = tc;
    ctx.lineWidth = 6.4;
    path();
    ctx.stroke();
    ctx.strokeStyle = hiOf(tc);
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1.6, -7);
    ctx.bezierCurveTo(-1.6, -10.5, 0.5, -12, 3.6, -11.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 몸통 (앉으면 엉덩이를 축으로 기울고, 기지개를 켜면 앞으로 숙인다)
  ctx.save();
  ctx.translate(pvx, pvy);
  ctx.rotate(sitA);
  ctx.translate(-pvx, -pvy);
  // 앞가슴 털: 몸통보다 먼저 그려 가슴만 복슬하게 삐져나오게
  blob(ctx, 12, bodyY + 1.5, 5.8, 7.4, L.belly || L.body, L, J, 75, { puff: 0.95 });
  blob(ctx, 0, bodyY, 15.5 * (1 + lie * 0.1), (11 + br * 0.3) * (1 - lie * 0.12), L.body, L, J, 0, { hi: true, fur: 8 });
  if (L.patch) blob(ctx, -4, bodyY - 4.5, 7.6, 5, L.patch, L, J, 60, { noLine: true, flat: true, puff: 0.6 });
  if (L.belly) blob(ctx, 8, bodyY + 3.5, 7.4, 6, L.belly, L, J, 70, { noLine: true, flat: true, puff: 0.6 });
  ctx.restore();

  // 앉았을 때 뒷다리 허벅지와 뒷발
  if (sit > 0.25) {
    blob(ctx, -7.5, -6.6, 7.4 * sit, 6.8 * sit, L.body, L, J, 80, { puff: 0.75, hi: true });
    if (scratch < 0.3 && sit > 0.6) paw(ctx, -2.4, -1.8, L.body, L, 4.3, 2.3);
  }

  // 가까운 쪽 다리
  if (showLegs) {
    if (scratch < 0.3) leg(ctx, -11, legTop + 0.5, backLen - lift(0), sw(0), L.body, L);
    const [fx, fy] = R(11.5, legTop + 0.5);
    const a = sw(Math.PI) + reach + digA(0);
    leg(ctx, fx, fy, frontLen(fy, a) - lift(Math.PI) * (1 - dig), a, L.body, L);
  } else {
    // 엎드리면 앞발은 앞으로, 뒷발은 옆구리에
    paw(ctx, 16.4, -1.9, L.body, L, 5.1, 2.6);
    paw(ctx, -12.4, -1.8, L.body, L, 4.6, 2.5);
  }

  // 뒷발로 귀 뒤 긁기
  if (scratch > 0.3) {
    leg(ctx, -5.5, -8.5, 13 * scratch, -2.35 + Math.sin(p.scrPh) * 0.2, L.body, L);
  }

  // 스카프
  const [nx, ny] = R(9.5, bodyY - 5);
  if (L.scarf) {
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(sitA * 0.5);
    ctx.fillStyle = L.scarf;
    ctx.beginPath();
    ctx.ellipse(2, 1.5, 5.4, 3.2, -0.5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.5, 2.5);
    ctx.lineTo(7, 1);
    ctx.lineTo(4, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(160,110,20,0.25)';
    ctx.beginPath();
    ctx.moveTo(3.5, 2);
    ctx.lineTo(7, 1);
    ctx.lineTo(4, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 머리 (목을 축으로). 잠들면 턱을 앞발 위에 괸다
  const chin = clamp(p.chin || 0) * lie;
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  ctx.save();
  ctx.translate(nx + chin * 3, ny + chin * 6.5 + br * 0.3);
  ctx.rotate(p.headUp + p.headTilt + lie * 0.05 - bow * 0.28 + chin * 0.1);

  // 먼 쪽 귀
  if (L.earType === 'floppy') {
    ctx.save();
    ctx.translate(1.2, -16);
    ctx.rotate(0.42 + ef * 0.65 - perk * 0.12);
    blob(ctx, 0, 6, 4.4, 8.2, L.shade, L, J, 100, { puff: 0.6, flat: true });
    ctx.restore();
  } else {
    pointyEar(ctx, 1.2, -18, 8, 10 * (1 + perk * 0.06), -0.16 - ef * 0.35 + perk * 0.08, L.shade, L.earIn ? mix(L.earIn, L.shade, 0.35) : L.shade, L);
  }
  // 뺨 털 (머리보다 먼저: 아래로 복슬하게 삐져나오게)
  blob(ctx, 3.8, -1.4, 7, 4.6, L.body, L, J, 150, { puff: 0.95 });
  // 주둥이 윤곽을 머리보다 먼저 깔아 실루엣을 깨끗하게
  ctx.fillStyle = L.line;
  ctx.beginPath();
  blobPath(ctx, 14.8, -5, 6.5, 5.5, L.puff * 0.45, J, 120);
  ctx.fill();
  // 머리
  blob(ctx, 6, -9, 12.5, 12, L.body, L, J, 110, { hi: true, fur: 6 });
  // 주둥이
  blob(ctx, 14.8, -5, 5.6, 4.6, L.muzzle || L.body, L, J, 120, { puff: 0.45, noLine: true, flat: true });
  if (L.muzzle) {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = hiOf(L.muzzle);
    ctx.beginPath();
    ctx.ellipse(14.6, -7.2, 3.2, 1.6, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 가까운 귀
  if (L.earType === 'floppy') {
    ctx.save();
    ctx.translate(4.2, -15.8);
    ctx.rotate(0.16 + ef * 0.85 - perk * 0.15);
    blob(ctx, 0, 6.8, 4.5, 8.3, L.ear, L, J, 104, { puff: 0.7 });
    ctx.restore();
  } else {
    pointyEar(ctx, 7.4, -18.8, 8.6, 10.4 * (1 + perk * 0.06), 0.2 - ef * 0.35 + perk * 0.08, L.ear, L.earIn || L.shade, L);
  }

  // 눈 — 강아지가 실제로 짓는 눈만: 또렷한 눈, 편안히 반쯤 감은 눈, 감은 눈
  const eye = p.blink ? 'closed' : p.eye;
  ctx.strokeStyle = EYE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (eye === 'open') {
    ctx.fillStyle = EYE;
    ctx.beginPath();
    ctx.ellipse(12.4, -10.2, 2, 2.35, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(13.1, -11.1, 0.85, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(11.8, -9.2, 0.38, 0, TAU);
    ctx.fill();
  } else if (eye === 'soft') {
    // 동그란 눈 위로 눈꺼풀이 둥글게 반쯤 내려온, 느긋하고 편안한 눈
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(12.4, -10, 2, 2.2, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = EYE;
    ctx.fillRect(10, -12.5, 5, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(13.05, -9.05, 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = L.body;
    ctx.beginPath();
    ctx.ellipse(12.4, -12.35, 3, 2.75, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(12.4, -12.35, 3, 2.75, 0, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(10.5, -9.7);
    ctx.quadraticCurveTo(12.4, -9.15, 14.3, -9.7);
    ctx.stroke();
  }
  // 코
  ctx.fillStyle = EYE;
  ctx.beginPath();
  ctx.ellipse(19.7, -6.5, 2.1, 1.65, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(19.2, -7.1, 0.7, 0.4, -0.3, 0, TAU);
  ctx.fill();
  // 입 — 사람처럼 웃는 입꼬리 없이, 코에서 내려와 뒤로 흐르는 입술선.
  // 많이 뛰었을 때만 아래턱이 내려가 헐떡이고, 하품할 때는 크게 벌린다.
  const m = p.mouth || 0;
  const yawn = p.yawn || 0;
  const open = m + yawn;
  if (open > 0.12) {
    const d = 2.2 * m + 4.2 * yawn;
    // 아래턱: 벌어진 만큼 내려온 둥근 턱
    const jaw = () => {
      ctx.beginPath();
      ctx.moveTo(14.6, -2.9);
      ctx.quadraticCurveTo(16.6, -3 + d * 0.75, 18.7, -3.2 + d);
      ctx.quadraticCurveTo(19.3, -1.7 + d, 17.6, -1.2 + d);
      ctx.quadraticCurveTo(15.5, -0.9 + d * 0.75, 14.1, -1.5 + d * 0.3);
      ctx.closePath();
    };
    ctx.fillStyle = L.muzzle || L.body;
    jaw();
    ctx.fill();
    ctx.strokeStyle = L.line;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // 입 안
    ctx.fillStyle = '#5a3936';
    ctx.beginPath();
    ctx.moveTo(15, -2.9);
    ctx.lineTo(19, -3.4);
    ctx.quadraticCurveTo(19.1, -3.3 + d, 18.7, -3.2 + d);
    ctx.quadraticCurveTo(16.6, -3 + d * 0.75, 14.8, -2.9);
    ctx.fill();
    // 혀: 헐떡일 땐 살짝 내밀고, 하품할 땐 동그랗게 말아 입 안에
    ctx.fillStyle = '#e39592';
    ctx.beginPath();
    if (yawn > m) ctx.ellipse(17.1, -3.1 + d * 0.72, 1.6, 0.75, 0.1, 0, TAU);
    else ctx.ellipse(17.4, -2.9 + d * 0.85, 1.25, 0.5 + 0.95 * m, 0.15, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(64,50,42,0.5)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(19.5, -4.9);
  ctx.lineTo(19.1, -3.4);
  if (open <= 0.12) ctx.quadraticCurveTo(17.1, -2.8, 15.2, -2.75);
  else ctx.lineTo(15.2, -2.9);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/* ------------------------------------------------------------ */
/*  행동                                                        */
/* ------------------------------------------------------------ */

export const ACT_LEN = {
  hop: 4.5, zoom: 6, splash: 6.5, bask: 8, gaze: 8, catch: 6, roll: 4.2, sniff: 5,
  tilt: 4, spin: 3.6, sit: 5.5, sleep: 8, shake: 4.4, wag: 2.2,
};

// 강아지마다 조금씩 다른, 혼자 있을 때 하는 일들 (data/dogs.js 의 quirks 로 덮어씀)
const QUIRKS = { stretch: 0.6, yawn: 0.5, scratch: 0.5, look: 1.2, loaf: 0.9, dig: 0.4, pounce: 0.5, butterfly: 0.6, shake: 0.3 };

export function basePose() {
  return {
    x: 0, y: 0, dir: 1, face: 1, jump: 0, bob: 0, lie: 0, sit: 0, bow: 0, chin: 0, rot: 0, sq: 0,
    headUp: 0, headTilt: 0, eye: 'open', blink: false, mouth: 0, yawn: 0, tail: 0, breath: 0,
    legPhase: 0, legAmp: 0, earFlap: 0, perk: 0, scratch: 0, scrPh: 0, dig: 0, digPh: 0,
  };
}

/** 정지 그림(일기, 그림책)용 자세 */
export function staticPose(act, x, y, dir = 1) {
  const p = Object.assign(basePose(), { x, y, dir, face: dir, tail: 0.25 });
  switch (act) {
    case 'hop': case 'spin': Object.assign(p, { jump: 8, eye: 'open', mouth: 0.5, tail: 0.5, legAmp: 0.3, legPhase: 1, earFlap: 0.35 }); break;
    case 'zoom': Object.assign(p, { eye: 'open', mouth: 0.6, legAmp: 0.75, legPhase: 1.2, bob: 1.5, earFlap: 0.3 }); break;
    case 'splash': Object.assign(p, { jump: 3, eye: 'open', mouth: 0.4, tail: 0.5, headUp: -0.15, earFlap: 0.2 }); break;
    case 'bask': Object.assign(p, { lie: 1, chin: 0.35, eye: 'soft', tail: 0.1 }); break;
    case 'gaze': Object.assign(p, { sit: 1, headUp: -0.42, perk: 1 }); break;
    case 'catch': Object.assign(p, { jump: 10, headUp: -0.5, mouth: 0.8, earFlap: 0.4 }); break;
    case 'roll': Object.assign(p, { lie: 1, eye: 'soft', rot: -0.5, mouth: 0.35 }); break;
    case 'sniff': Object.assign(p, { headUp: 0.4, legAmp: 0.25, legPhase: 0.6 }); break;
    case 'tilt': Object.assign(p, { sit: 0.9, headTilt: 0.26, perk: 1 }); break;
    case 'sit': Object.assign(p, { sit: 1, eye: 'soft' }); break;
    case 'sleep': case 'rest': Object.assign(p, { lie: 1, chin: 1, eye: 'closed', tail: 0.05 }); break;
    case 'shake': Object.assign(p, { eye: 'closed', rot: 0.08, earFlap: 0.5 }); break;
    case 'stretch': Object.assign(p, { bow: 1, eye: 'soft', tail: 0.6 }); break;
    case 'stand': default: break;
  }
  return p;
}

export class Pup {
  constructor(def) {
    this.def = def;
    this.L = def.look;
    this.J = jitter(def.id);
    this.p = basePose();
    this.state = 'idle';
    this.u = 0;
    this.timer = 2;
    this.ad = {};
    this.blinkT = 2 + Math.random() * 3;
    this.blinkLeft = 0;
    this.fxT = 0;
    this.placed = false;
    this.events = [];
    // 부드러운 움직임을 위한 작은 물리
    this.tailPh = 0;
    this.tailAmp = 0.2;
    this.tailUp = 0;
    this.earX = 0;
    this.earV = 0;
    this.prevY = 0;
    this.prevVy = 0;
    this.sq = 0;
    this.sqV = 0;
    this.wasAir = false;
    this.brPh = Math.random() * TAU;
    this.sp = 0;
    this.look = null;
    this.last = null;
    this.bf = null;
    this.bfAway = null;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  place(x, y) {
    this.p.x = x;
    this.p.y = y;
    this.placed = true;
  }

  set(state, timer = 3) {
    // 나비를 쫓다 다른 일을 하게 되면, 나비는 훨훨 날아간다
    if (this.bf) this.bfAway = { ...this.bf, vx: (Math.random() - 0.5) * 40, t: 0 };
    this.bf = null;
    this.state = state;
    this.u = 0;
    this.timer = timer;
    this.step = 0;
    this.ad = {};
    this.look = null;
  }

  walkTo(x, fast = false, then = null) {
    if (this.state !== 'walk') this.sp = 0;
    this.tx = x;
    this.fast = fast;
    this.then = then;
    this.set('walk', 99);
  }

  react(act, lv = 2) {
    this.act = act;
    this.lv = lv;
    this.set('react', ACT_LEN[act] * (0.7 + lv * 0.15));
  }

  pet() {
    if (this.state === 'rest' || this.state === 'leave') return;
    const wasSleeping = this.state === 'sleep';
    this.react('wag', 2);
    if (wasSleeping) this.timer = 1.6;
    this.emit('hearts');
  }

  rest(x) {
    this.restX = x;
    this.set('rest', 9999);
  }

  present(x) {
    this.presentX = x;
    this.set('present', 9999);
  }

  leave(W) {
    this.tx = W + 80;
    this.set('leave', 9999);
  }

  sleepNow() {
    this.set('sleep', 40 + Math.random() * 40);
    this.p.lie = 1;
    this.p.chin = 1;
  }

  earKick(v) {
    this.earV += v * (Math.random() < 0.5 ? 1 : -1) * 2.2;
  }

  next(env) {
    const d = this.def;
    if (env.sleepy && !d.nightOwl && Math.random() < 0.75) return this.set('sleep', 30 + Math.random() * 40);
    if (env.night && d.nightOwl && Math.random() < 0.5) return this.set('gazeSky', 10 + Math.random() * 8);
    const w = { ...d.idle, ...QUIRKS, ...(d.quirks || {}) };
    const warmDay = (env.season === 'spring' || env.season === 'summer') && env.nightLv < 0.3;
    if (!warmDay) w.butterfly = 0;
    if (env.nightLv > 0.5) {
      w.pounce *= 0.3;
      w.dig *= 0.3;
    }
    if (this.last && w[this.last]) w[this.last] *= 0.25; // 같은 일을 연달아 하지 않게
    const keys = Object.keys(w);
    let k = Math.random() * keys.reduce((s, key) => s + w[key], 0);
    let pick = keys[keys.length - 1];
    for (const key of keys) {
      if ((k -= w[key]) < 0) {
        pick = key;
        break;
      }
    }
    this.last = pick;
    const r = Math.random();
    const minX = env.W * 0.14;
    const maxX = env.W * 0.86;
    switch (pick) {
      case 'walk': {
        let tx = minX + r * (maxX - minX);
        if (Math.abs(tx - this.p.x) < env.W * 0.12) tx = this.p.x > env.W / 2 ? minX + Math.random() * env.W * 0.25 : maxX - Math.random() * env.W * 0.25;
        return this.walkTo(tx);
      }
      case 'sit': return this.set('sit', 4 + r * 6);
      case 'sniff': return this.set('sniff', 3.5 + r * 3);
      case 'nap':
        this.set('loaf', 12 + r * 10);
        this.ad.nap = true;
        return;
      case 'stretch': return this.set('stretch', 3.6);
      case 'yawn': return this.set('yawn', 2.8);
      case 'scratch': return this.set('scratch', 2.8);
      case 'look': return this.set('look', 4);
      case 'loaf': return this.set('loaf', 9 + r * 7);
      case 'dig': return this.set('dig', 3.6);
      case 'pounce': return this.set('pounce', 3);
      case 'butterfly': return this.set('butterfly', 9);
      case 'shake': return this.set('shake', 1.8);
      default: return this.set('idle', 2 + r * 4);
    }
  }

  /** 가만히 있을 때도: 고개를 들었다 내렸다, 갸웃, 귀 쫑긋 */
  idleLife(o, dt) {
    if (!this.look || this.u > this.look.until) {
      this.look = {
        up: (Math.random() - 0.6) * 0.3,
        tilt: Math.random() < 0.22 ? (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.12) : 0,
        perk: Math.random() < 0.3 ? 1 : 0,
        until: this.u + 1.2 + Math.random() * 2.4,
      };
    }
    o.headUp = this.look.up;
    o.headTilt = this.look.tilt;
    o.perk = this.look.perk;
    if (Math.random() < dt * 0.22) this.earKick(0.8);
  }

  update(dt, env) {
    const p = this.p;
    this.u += dt;
    this.timer -= dt;
    const S = env.S;
    const minX = env.W * 0.1;
    const maxX = env.W * 0.9;
    const o = {
      lie: 0, sit: 0, bow: 0, chin: 0, yawn: 0, scratch: 0, dig: 0, perk: 0,
      headUp: 0, headTilt: 0, mouth: 0, eye: 'open', jump: 0, rot: 0, bob: 0,
      legAmp: 0, tailSpeed: 3, tailAmp: 0.22, tailUp: 0, earFlap: 0,
    };
    const u = this.u;
    const ad = this.ad;

    switch (this.state) {
      case 'idle':
        this.idleLife(o, dt);
        if (this.timer <= 0) this.next(env);
        break;
      case 'walk': {
        const dx = this.tx - p.x;
        const target = (this.fast ? 62 : 22) * this.def.speed * S;
        // 출발할 땐 천천히 빨라지고, 다 와서는 천천히 멈춘다
        const near = clamp(Math.abs(dx) / (14 * S), 0.25, 1);
        this.sp = approach(this.sp, target * near, this.fast ? 5 : 3.5, dt);
        if (Math.abs(dx) < 1.5) {
          const then = this.then;
          this.then = null;
          if (then) then();
          else this.set('idle', 1 + Math.random() * 3);
        } else {
          p.dir = Math.sign(dx);
          p.x += p.dir * Math.min(Math.abs(dx), this.sp * dt);
          const k = clamp(this.sp / Math.max(1, target * near));
          p.legPhase += dt * (this.fast ? 17 : 9.5) * Math.max(0.8, this.def.speed) * (0.35 + 0.65 * k);
          o.legAmp = (this.fast ? 0.72 : 0.5) * Math.min(1, 0.35 + k);
          o.bob = Math.abs(Math.sin(p.legPhase)) * (this.fast ? 1.9 : 0.9);
          o.headUp = Math.sin(p.legPhase * 2) * 0.035 + (this.fast ? -0.05 : 0.02);
          o.tailAmp = this.fast ? 0.45 : 0.32;
          o.tailSpeed = this.fast ? 12 : 6;
          if (this.fast) {
            o.eye = 'open';
            o.mouth = 0.45;
          }
        }
        break;
      }
      case 'sit':
        o.sit = 1;
        this.idleLife(o, dt);
        o.tailAmp = 0.15;
        if (u % 6 > 4.6) o.eye = 'soft';
        if (this.timer <= 0) this.next(env);
        break;
      case 'gazeSky':
        o.sit = 1;
        o.perk = 1;
        o.headUp = -0.42 + Math.sin(u * 0.7) * 0.06;
        o.headTilt = Math.sin(u * 0.45) * 0.08;
        o.tailAmp = 0.1;
        if (Math.random() < dt * 0.4) this.emit('sparkle', { sky: true });
        if (this.timer <= 0) this.next(env);
        break;
      case 'sniff': {
        // 몇 걸음 가다 멈춰서 킁킁, 다시 몇 걸음
        const cyc = u % 2.2;
        if (cyc < 1.1) {
          p.x = clamp(p.x + p.dir * 9 * S * dt, minX, maxX);
          p.legPhase += dt * 6;
          o.legAmp = 0.28;
          o.headUp = 0.34;
        } else {
          o.headUp = 0.44 + Math.sin(u * 22) * 0.025;
        }
        o.tailAmp = 0.3;
        o.tailSpeed = 5;
        if (u > 3 && !ad.turned && Math.random() < 0.5) {
          ad.turned = true;
          p.dir *= -1;
        }
        if (this.timer <= 0) this.next(env);
        break;
      }
      case 'sleep':
        o.lie = 1;
        o.chin = 1;
        o.eye = 'closed';
        o.tailAmp = 0.03;
        o.tailSpeed = 1;
        if (Math.random() < dt * 0.1) this.earKick(0.5); // 꿈꾸는 귀
        this.fxT -= dt;
        if (this.fxT <= 0) {
          this.fxT = 2;
          this.emit('z');
        }
        if (this.timer <= 0) {
          if (env.sleepy && !this.def.nightOwl) this.timer = 30;
          else this.set('stretch', 3.6); // 일어나면 기지개부터
        }
        break;
      case 'stretch':
        // 앞으로 쭉 엎드려 기지개 → 하품 → 꼬리 살랑
        if (u < 2.3) {
          o.bow = 1;
          o.tailUp = 0.35;
          o.tailAmp = 0.12;
          o.tailSpeed = 4;
          if (u > 0.7 && u < 1.9) {
            o.yawn = 1;
            o.eye = 'closed';
            o.headUp = -0.2;
          } else o.eye = 'soft';
        } else {
          o.tailAmp = 0.35;
          o.tailSpeed = 8;
          if (!ad.k) {
            ad.k = 1;
            this.earKick(0.7);
          }
        }
        if (this.timer <= 0) this.next(env);
        break;
      case 'yawn':
        o.sit = 1;
        if (u > 0.4 && u < 1.8) {
          o.yawn = 1;
          o.eye = 'closed';
          o.headUp = -0.24;
        } else if (u >= 1.8 && u < 2.2) {
          o.mouth = 0.15;
          o.eye = 'soft';
        } else o.eye = u < 0.4 ? 'open' : 'soft';
        if (this.timer <= 0) this.next(env);
        break;
      case 'scratch': {
        o.sit = 1;
        const on = (u > 0.35 && u < 1.25) || (u > 1.55 && u < 2.3);
        o.scratch = on ? 1 : 0.35;
        o.headTilt = 0.22;
        o.headUp = 0.1;
        o.eye = on ? 'soft' : 'open';
        if (on) o.earFlap = Math.sin(p.scrPh) * 0.18;
        if (this.timer <= 0) this.next(env);
        break;
      }
      case 'look':
        // 쫑긋, 이쪽저쪽 둘러보기
        o.perk = 1;
        o.tailAmp = 0.18;
        o.tailSpeed = 4;
        if (u > 1.3 && !ad.t1) {
          ad.t1 = 1;
          p.dir *= -1;
          this.earKick(0.8);
        }
        if (u > 2.9 && !ad.t2) {
          ad.t2 = 1;
          p.dir *= -1;
          this.earKick(0.6);
        }
        o.headUp = u < 1.3 ? -0.14 : u < 2.9 ? -0.04 + Math.sin(u * 2.2) * 0.06 : 0;
        o.headTilt = u > 0.55 && u < 1.05 ? 0.2 : 0;
        if (this.timer <= 0) this.next(env);
        break;
      case 'loaf':
        // 눕기 전에 제자리에서 빙그르, 그다음 배를 깔고 엎드리기
        if ((ad.turns || 0) < 2) {
          p.legPhase += dt * 10;
          o.legAmp = 0.4;
          o.headUp = 0.25;
          p.x = clamp(p.x + p.dir * 9 * S * dt, minX, maxX);
          if (u > 0.55 * ((ad.turns || 0) + 1)) {
            ad.turns = (ad.turns || 0) + 1;
            p.dir *= -1;
          }
        } else {
          o.lie = 1;
          if (ad.nap) {
            o.chin = 1;
            o.eye = u > 3.2 ? 'closed' : 'soft';
            o.tailAmp = 0.04;
            if (u > 3.2) {
              this.fxT -= dt;
              if (this.fxT <= 0) {
                this.fxT = 2.2;
                this.emit('z');
              }
            }
          } else {
            if (Math.random() < dt * 0.15) ad.drowsy = !ad.drowsy;
            if (Math.random() < dt * 0.07) ad.chinDown = !ad.chinDown;
            o.chin = ad.chinDown ? 1 : 0;
            o.eye = ad.drowsy ? 'soft' : 'open';
            if (!ad.chinDown) this.idleLife(o, dt);
            o.tailAmp = u % 4.5 < 0.7 ? 0.3 : 0.04; // 가끔 꼬리로 툭툭
            o.tailSpeed = 10;
          }
        }
        if (this.timer <= 0) {
          if (Math.random() < 0.45) this.set('stretch', 3.6);
          else this.next(env);
        }
        break;
      case 'dig':
        // 앞발로 콩콩 땅 파기 → 킁킁
        o.headUp = 0.34;
        o.tailAmp = 0.45;
        o.tailSpeed = 10;
        if (u < 2.4) {
          o.dig = 1;
          p.digPh += dt * 18;
          if (Math.random() < dt * 10) this.emit('dirt');
        } else {
          o.headUp = 0.44 + Math.sin(u * 22) * 0.025;
        }
        if (this.timer <= 0) this.next(env);
        break;
      case 'pounce':
        // 엉덩이를 들썩이다가 폴짝
        if (u < 1.1) {
          o.bow = 1;
          o.perk = 1;
          o.tailUp = 0.4;
          o.tailAmp = 0.5;
          o.tailSpeed = 16;
          o.rot = Math.sin(u * 16) * 0.025;
        } else if (u < 1.65) {
          const k = (u - 1.1) / 0.55;
          o.jump = Math.sin(k * Math.PI) * 11;
          p.x = clamp(p.x + p.dir * 70 * S * dt, minX, maxX);
          o.headUp = -0.12 + k * 0.28;
          o.legAmp = 0.55;
          p.legPhase = 1.2;
          o.tailUp = 0.3;
        } else if (u < 2.1) {
          o.bow = 0.6;
          o.headUp = 0.32;
          o.mouth = 0.2;
        } else {
          o.tailAmp = 0.5;
          o.tailSpeed = 14;
          o.mouth = 0.35;
        }
        if (this.timer <= 0) this.next(env);
        break;
      case 'butterfly':
        this.chaseButterfly(o, dt, env, minX, maxX);
        if (this.timer <= 0) this.next(env);
        break;
      case 'shake': {
        const k = clamp(u / 1.1);
        if (k < 1) {
          o.rot = Math.sin(u * 42) * 0.1 * (1 - k);
          o.eye = 'closed';
          o.earFlap = Math.sin(u * 40) * 0.45;
        } else o.tailAmp = 0.3;
        if (this.timer <= 0) this.next(env);
        break;
      }
      case 'react':
        this.runAct(o, dt, env, minX, maxX);
        if (this.timer <= 0) {
          this.emit('actEnd', { act: this.act });
          this.set('idle', 1.5 + Math.random() * 2);
        }
        break;
      case 'rest': {
        const dx = this.restX - p.x;
        if (Math.abs(dx) > 2) {
          p.dir = Math.sign(dx);
          p.x += Math.sign(dx) * Math.min(Math.abs(dx), 40 * S * dt);
          p.legPhase += dt * 11;
          o.legAmp = 0.5;
          o.bob = Math.abs(Math.sin(p.legPhase));
        } else {
          o.lie = 1;
          o.chin = 0.6;
          o.eye = env.breath > 0.6 ? 'closed' : 'soft';
          o.tailAmp = 0.08;
          o.tailSpeed = 1.2;
        }
        break;
      }
      case 'present': {
        const dx = this.presentX - p.x;
        if (this.step === 0) {
          if (Math.abs(dx) > 2) {
            p.dir = Math.sign(dx);
            p.x += Math.sign(dx) * Math.min(Math.abs(dx), 34 * S * dt);
            p.legPhase += dt * 11;
            o.legAmp = 0.55;
            o.bob = Math.abs(Math.sin(p.legPhase));
            o.tailAmp = 0.45;
            o.tailSpeed = 9;
          } else {
            this.step = 1;
            this.u = 0;
            this.emit('drop');
          }
        } else {
          o.sit = 1;
          o.perk = 1;
          o.eye = this.u < 1.2 ? 'open' : 'soft';
          o.tailAmp = 0.6;
          o.tailSpeed = 18;
          if (this.u > 4.5) this.set('idle', 2);
        }
        break;
      }
      case 'leave': {
        p.dir = 1;
        p.x += 26 * S * dt;
        p.legPhase += dt * 9;
        o.legAmp = 0.5;
        o.bob = Math.abs(Math.sin(p.legPhase));
        o.tailAmp = 0.3;
        if (p.x > env.W + 60 && this.step === 0) {
          this.step = 1;
          this.emit('gone');
        }
        break;
      }
    }

    this.settle(o, dt, env);
  }

  /** 목표 자세로 부드럽게 다가가고, 귀·꼬리·몸에 작은 물리를 더한다 */
  settle(o, dt, env) {
    const p = this.p;
    const sdt = Math.min(dt, 1 / 30);

    // 눈 깜빡임
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blinkLeft = 0.13;
      this.blinkT = 2.5 + Math.random() * 4;
    }
    this.blinkLeft -= dt;
    p.blink = this.blinkLeft > 0 && o.eye === 'open';

    p.lie = approach(p.lie, o.lie, 5, dt);
    p.sit = approach(p.sit, o.sit, 6, dt);
    p.bow = approach(p.bow, o.bow, 6, dt);
    p.chin = approach(p.chin, o.chin, 2.5, dt);
    p.yawn = approach(p.yawn, o.yawn, 6, dt);
    p.scratch = approach(p.scratch, o.scratch, 10, dt);
    if (p.scratch > 0.4) p.scrPh += dt * 30;
    p.dig = approach(p.dig, o.dig, 10, dt);
    p.perk = approach(p.perk, o.perk, 6, dt);
    p.headUp = approach(p.headUp, o.headUp, 7, dt);
    p.headTilt = approach(p.headTilt, o.headTilt, 8, dt);
    p.mouth = approach(p.mouth, o.mouth, 10, dt);
    p.legAmp = approach(p.legAmp, o.legAmp, 10, dt);
    p.eye = o.eye;
    p.jump = o.jump;
    p.bob = approach(p.bob, o.bob, 22, dt);
    p.rot = o.rot;

    // 숨: 잘 때는 느리게, 뛰고 나면 빠르게, 함께 쉴 때는 당신의 숨에 맞춰
    const sleeping = this.state === 'sleep' || (this.state === 'loaf' && this.ad.nap);
    this.brPh += dt * (sleeping ? 1.3 : p.mouth > 0.3 ? 7.5 : 2.4);
    p.breath = this.state === 'rest' && p.lie > 0.5 ? (env.breath || 0) * 2 - 1 : Math.sin(this.brPh);

    // 꼬리: 위상을 쌓아서 빠르기가 바뀌어도 튀지 않게
    this.tailPh += dt * o.tailSpeed;
    this.tailAmp = approach(this.tailAmp, o.tailAmp, 5, dt);
    this.tailUp = approach(this.tailUp, o.tailUp, 4, dt);
    p.tail = Math.sin(this.tailPh) * this.tailAmp + this.tailUp;

    // 귀: 몸이 오르내리면 한 박자 늦게 출렁
    const Y = p.jump + p.bob;
    const vy = dt > 0 ? (Y - this.prevY) / dt : 0;
    this.prevY = Y;
    const earT = o.earFlap - clamp(vy * 0.012, -0.5, 0.5) + (env.wind || 0) * Math.sin(env.t * 9) * 0.25;
    this.earV += ((earT - this.earX) * 110 - this.earV * 9) * sdt;
    this.earX += this.earV * sdt;
    p.earFlap = clamp(this.earX, -0.7, 0.9);

    // 몸: 뛰어오르면 살짝 길쭉, 내려앉으면 폭신하게 납작
    const air = p.jump > 0.4;
    const sqT = air ? clamp(vy * 0.0035, -0.08, 0.12) : 0;
    if (this.wasAir && !air) this.sqV -= Math.min(2.2, Math.abs(this.prevVy) * 0.03 + 0.6);
    this.wasAir = air;
    this.prevVy = vy;
    this.sqV += ((sqT - this.sq) * 170 - this.sqV * 13) * sdt;
    this.sq += this.sqV * sdt;
    p.sq = clamp(this.sq, -0.22, 0.18);

    // 돌아서기
    p.face += clamp(p.dir - p.face, -dt * 8, dt * 8);

    // 날아가는 나비
    if (this.bfAway) {
      const b = this.bfAway;
      b.t += dt;
      b.ph += dt;
      b.x += b.vx * dt;
      b.y -= 38 * env.S * dt;
      if (b.t > 3) this.bfAway = null;
    }

    p.y = env.groundY(p.x);
  }

  /** 봄·여름 낮: 나비가 날아오면 바라보다가 깡충깡충 쫓아가고, 날아가면 앉아서 배웅 */
  chaseButterfly(o, dt, env, minX, maxX) {
    const p = this.p;
    const u = this.u;
    const S = env.S;
    const ad = this.ad;
    if (!ad.bf) {
      const fromLeft = p.dir < 0 ? Math.random() < 0.3 : Math.random() < 0.7;
      ad.bf = {
        x: fromLeft ? -20 : env.W + 20,
        h: 70 * S,
        ph: Math.random() * 9,
        col: ['#fbf6e4', '#f6e7a8', '#eef1fb', '#f8dfe0'][Math.floor(Math.random() * 4)],
      };
    }
    const bf = ad.bf;
    bf.ph += dt;
    let tx;
    let th;
    if (u < 2.6) {
      tx = p.x + p.dir * 24 * S;
      th = (42 + Math.sin(bf.ph * 2.3) * 6) * S;
    } else if (u < 6.8) {
      tx = p.x + Math.sin(bf.ph * 1.3) * 46 * S + p.dir * 12 * S;
      th = (30 + Math.sin(bf.ph * 2.9) * 10) * S;
    } else {
      tx = bf.x + (bf.x > env.W / 2 ? 1 : -1) * 90 * S;
      th = bf.h + 60 * S;
    }
    const spd = u < 6.8 ? 2.2 : 0.9;
    bf.x = approach(bf.x, clamp(tx, -40, env.W + 40), spd, dt);
    bf.h = approach(bf.h, th, spd, dt);
    this.bf = {
      x: bf.x + Math.sin(bf.ph * 7) * 3 * S,
      y: env.groundY(clamp(bf.x, 0, env.W)) - bf.h + Math.sin(bf.ph * 11) * 2 * S,
      ph: bf.ph,
      col: bf.col,
      s: S,
    };
    const dx = bf.x - p.x;
    const lookUp = -clamp(Math.atan2(bf.h - 28 * S, Math.abs(dx) + 1) * 0.6, -0.1, 0.55);
    o.perk = 1;
    if (u < 2.6) {
      o.headUp = lookUp;
      if (Math.abs(dx) > 6 * S) p.dir = Math.sign(dx);
      o.sit = u > 1.2 ? 1 : 0;
      o.tailAmp = 0.3;
      o.tailSpeed = 7;
    } else if (u < 6.8) {
      if (Math.abs(dx) > 10 * S) {
        p.dir = Math.sign(dx);
        p.x = clamp(p.x + p.dir * Math.min(Math.abs(dx), 46 * S * dt), minX, maxX);
        p.legPhase += dt * 15;
        o.legAmp = 0.6;
        o.bob = Math.abs(Math.sin(p.legPhase)) * 1.6;
      }
      const hp = (u - 2.6) % 0.9;
      if (Math.abs(dx) < 22 * S) {
        o.jump = hp < 0.45 ? Math.sin((hp / 0.45) * Math.PI) * 9 : 0;
        o.headUp = lookUp - 0.15;
      } else o.headUp = lookUp * 0.6;
      o.eye = 'open';
      o.mouth = 0.4;
      o.tailAmp = 0.55;
      o.tailSpeed = 15;
    } else {
      o.sit = 1;
      o.headUp = lookUp;
      o.tailAmp = 0.2;
      o.tailSpeed = 5;
    }
  }

  runAct(o, dt, env, minX, maxX) {
    const p = this.p;
    const u = this.u;
    const lv = this.lv;
    const S = env.S;
    const ad = this.ad;
    switch (this.act) {
      case 'hop':
        o.jump = Math.abs(Math.sin(u * 5.6)) * (4 + lv * 3);
        o.eye = 'open';
        o.mouth = 0.5;
        o.perk = 1;
        o.tailSpeed = 22;
        o.tailAmp = 0.6;
        o.legAmp = 0.25;
        p.legPhase = 1.3;
        if (Math.floor(u / 1.7) !== (ad.flip ?? 0)) {
          ad.flip = Math.floor(u / 1.7);
          p.dir *= -1;
        }
        p.x = clamp(p.x + p.dir * 10 * S * dt, minX, maxX);
        break;
      case 'zoom': {
        if (ad.tx == null) ad.tx = p.dir > 0 ? maxX : minX;
        const dx = ad.tx - p.x;
        if (Math.abs(dx) < 4) ad.tx = ad.tx > env.W / 2 ? minX : maxX;
        p.dir = Math.sign(dx) || p.dir;
        p.x += p.dir * Math.min(Math.abs(dx), 95 * S * dt * (0.8 + lv * 0.15));
        p.legPhase += dt * 20;
        o.legAmp = 0.8;
        o.bob = Math.abs(Math.sin(p.legPhase)) * 2.2;
        o.eye = 'open';
        o.mouth = 0.6;
        o.earFlap = 0.35;
        o.tailAmp = 0.5;
        o.tailSpeed = 14;
        break;
      }
      case 'splash': {
        const s = Math.sin(u * 6.5);
        o.jump = Math.abs(s) * (2.5 + lv);
        if ((ad.last ?? 1) * s < 0) this.emit('droplets');
        ad.last = s;
        o.eye = 'open';
        o.mouth = 0.4;
        o.tailSpeed = 14;
        o.tailAmp = 0.5;
        o.headUp = -0.12;
        break;
      }
      case 'bask':
        o.lie = 1;
        o.chin = u > 3 ? 0.4 : 0;
        o.eye = 'soft';
        o.tailAmp = 0.12;
        o.tailSpeed = 2;
        if (Math.random() < dt * 1.2) this.emit('sparkle');
        break;
      case 'gaze':
        o.sit = 1;
        o.perk = 1;
        o.headUp = -0.42 + Math.sin(u * 0.8) * 0.05;
        o.tailAmp = u % 3 > 2.2 ? 0.4 : 0.1;
        o.tailSpeed = 8;
        if (Math.random() < dt * 0.9) this.emit('sparkle', { sky: true });
        break;
      case 'catch': {
        const ph = u % 1.35;
        if (ph < 0.48) {
          o.jump = Math.sin((ph / 0.48) * Math.PI) * (10 + lv * 2);
          o.headUp = -0.55;
          o.mouth = ph > 0.18 ? 0.8 : 0.25;
        } else {
          o.headUp = -0.28;
          o.mouth = 0.15;
          o.perk = 1;
        }
        o.tailAmp = 0.45;
        o.tailSpeed = 10;
        break;
      }
      case 'roll':
        if (u < 0.5) {
          o.lie = 1;
        } else if (u < 2.9) {
          o.lie = 1;
          o.rot = -(((u - 0.5) / 1.2) * TAU);
          o.eye = 'soft';
          o.mouth = 0.35;
          p.x = clamp(p.x + p.dir * 16 * S * dt, minX, maxX);
          if (Math.random() < dt * 6) this.emit('leafpuff');
        } else {
          o.eye = 'soft';
          o.tailAmp = 0.5;
          o.tailSpeed = 14;
        }
        break;
      case 'sniff':
        o.headUp = 0.4 + Math.sin(u * 22) * 0.025;
        p.x = clamp(p.x + p.dir * 7 * S * dt, minX, maxX);
        p.legPhase += dt * 5;
        o.legAmp = 0.25;
        o.tailAmp = 0.35;
        o.tailSpeed = 6;
        if (u > 2.5 && !ad.turned) {
          ad.turned = true;
          p.dir *= -1;
        }
        break;
      case 'tilt':
        o.sit = 0.9;
        o.perk = 1;
        o.headTilt = Math.floor(u / 0.9) % 2 ? 0.28 : -0.22;
        o.tailAmp = 0.2;
        break;
      case 'spin':
        p.dir = Math.floor(u / 0.26) % 2 ? 1 : -1;
        o.jump = Math.abs(Math.sin(u * 12)) * 2.5;
        o.eye = 'open';
        o.mouth = 0.4;
        o.tailAmp = 0.6;
        o.tailSpeed = 20;
        break;
      case 'sit':
        o.sit = 1;
        o.eye = u % 3 < 2 ? 'open' : 'soft';
        o.tailAmp = 0.25;
        break;
      case 'sleep':
        o.lie = 1;
        o.chin = 1;
        o.eye = 'closed';
        this.fxT -= dt;
        if (this.fxT <= 0) {
          this.fxT = 1.6;
          this.emit('z');
        }
        break;
      case 'shake': {
        const k = u % 2.2;
        if (k < 1) {
          o.rot = Math.sin(u * 42) * 0.11 * (1 - k);
          o.eye = 'closed';
          o.earFlap = Math.sin(u * 40) * 0.45;
          if (Math.random() < dt * 14) this.emit('droplets', { few: true });
        } else {
          o.eye = 'open';
          o.tailAmp = 0.4;
          o.tailSpeed = 10;
        }
        break;
      }
      case 'wag':
        // 쓰다듬으면: 폴짝 반기고, 귀를 뒤로 눕히고, 눈을 가늘게
        o.jump = u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 5 : 0;
        o.eye = u < 0.7 ? 'open' : 'soft';
        o.earFlap = u > 0.5 ? 0.3 : 0;
        o.tailSpeed = 26;
        o.tailAmp = 0.7;
        break;
    }
  }

  hit(x, y, scale) {
    const p = this.p;
    return Math.abs(x - p.x) < 32 * scale && y < p.y + 8 && y > p.y - 52 * scale - p.jump * scale;
  }
}

/** 강아지가 쫓는 작은 나비 (장면에서 그린다) */
export function drawButterfly(ctx, b) {
  const s = b.s * 1.9;
  const f = Math.abs(Math.sin(b.ph * 16)) * 0.8 + 0.2;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = b.col;
  ctx.strokeStyle = 'rgba(90,80,60,0.45)';
  ctx.lineWidth = 0.6;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * f, 1);
    ctx.beginPath();
    ctx.ellipse(2.2 * s, -1.6 * s, 2.4 * s, 1.8 * s, -0.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(1.8 * s, 1.2 * s, 1.6 * s, 1.3 * s, 0.4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#6b5a48';
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.45 * s, 1.9 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
