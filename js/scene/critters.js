// 작은 날씨 · 친구들 그리기 (크레용과 과슈로 칠한 그림책 느낌)
// 좌표: 몸은 오른쪽을 향하고 발바닥이 y=0. 얼굴은 3/4쯤 우리 쪽으로 돌린다.
// 선 없이 면으로만 칠한다: 부드러운 그러데이션 → 가장자리 털 가닥 → 크레용 결 → 종이 결.
// 눈은 아주 작은 까만 점, 사람처럼 웃는 입은 그리지 않는다.
import { TAU, rng, clamp, mix, rgba } from '../util.js';

const EYE = '#2a2421';

/* ------------------------------------------------------------ */
/*  색                                                          */
/* ------------------------------------------------------------ */

const tintCache = new Map();
function tint(a, b, t) {
  const k = a + b + t;
  let v = tintCache.get(k);
  if (!v) tintCache.set(k, (v = mix(a, b, t)));
  return v;
}
const alphaCache = new Map();
function alpha(c, a) {
  const k = c + '@' + a;
  let v = alphaCache.get(k);
  if (!v) alphaCache.set(k, (v = rgba(c, a)));
  return v;
}

/* ------------------------------------------------------------ */
/*  종이와 크레용 결                                            */
/* ------------------------------------------------------------ */

// 한 마리를 따로 칠한 뒤 결을 입혀 장면에 붙인다 (배경에는 결이 묻지 않게)
const BX = -52;
const BY = -76;
const BW = 110;
const BH = 90;
let cv = null;
let oc = null;
function surface(w, h) {
  if (!cv) {
    cv = document.createElement('canvas');
    oc = cv.getContext('2d');
  }
  if (cv.width < w || cv.height < h) {
    cv.width = Math.max(cv.width, w + 24);
    cv.height = Math.max(cv.height, h + 24);
  }
  return oc;
}

const grains = new Map();
/** 크레용이 종이 결을 건너뛰며 남기는 하얀 틈과 작은 알갱이 */
function grainFor(px) {
  const key = Math.max(1, Math.round(px * 2) / 2);
  let pat = grains.get(key);
  if (pat) return pat;
  const N = 220;
  const g = document.createElement('canvas');
  g.width = g.height = N;
  const c = g.getContext('2d');
  const r = rng('crayon-tooth');
  const s = Math.max(0.75, key * 0.32);
  c.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = r() * N;
    const y = r() * N;
    const l = s * (0.7 + r() * 2.8);
    const a = -0.8 + (r() - 0.5) * 0.7;
    c.strokeStyle = `rgba(255,251,240,${(0.22 + r() * 0.6).toFixed(2)})`;
    c.lineWidth = s * (0.45 + r() * 0.6);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  for (let i = 0; i < 900; i++) {
    const x = r() * N;
    const y = r() * N;
    const l = s * (0.5 + r() * 1.8);
    const a = -0.8 + (r() - 0.5) * 0.9;
    c.strokeStyle = `rgba(58,48,40,${(0.05 + r() * 0.14).toFixed(2)})`;
    c.lineWidth = s * (0.4 + r() * 0.5);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  pat = oc.createPattern(g, 'repeat');
  grains.set(key, pat);
  return pat;
}

/* ------------------------------------------------------------ */
/*  붓질 도구                                                   */
/* ------------------------------------------------------------ */

const PT = new Float32Array(64);
/** 손으로 그린 듯 살짝 울퉁불퉁한 타원 */
function wobPath(c, x, y, rx, ry, rot, J, j0, amt) {
  const n = 18;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const q = 1 + (J[(j0 + i * 7) & 255] - 0.5) * 2 * amt;
    const ex = Math.cos(a) * rx * q;
    const ey = Math.sin(a) * ry * q;
    PT[i * 2] = x + ex * cr - ey * sr;
    PT[i * 2 + 1] = y + ex * sr + ey * cr;
  }
  const mx = (i) => (PT[(i % n) * 2] + PT[((i + 1) % n) * 2]) / 2;
  const my = (i) => (PT[(i % n) * 2 + 1] + PT[((i + 1) % n) * 2 + 1]) / 2;
  c.moveTo(mx(n - 1), my(n - 1));
  for (let i = 0; i < n; i++) c.quadraticCurveTo(PT[i * 2], PT[i * 2 + 1], mx(i), my(i));
  c.closePath();
}

/** 가장자리 털 가닥: 아래쪽은 그늘색, 나머지는 바탕색. 털은 뒤로, 아래로 살짝 눕는다 */
function fringe(c, x, y, rx, ry, rot, col, sh, J, j0, len, dens, lw, flow) {
  const n = Math.max(10, Math.round((rx + ry) * 2.1 * dens));
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const low = new Path2D();
  const rest = new Path2D();
  for (let i = 0; i < n; i++) {
    const k1 = J[(j0 + i * 3) & 255];
    const k2 = J[(j0 + i * 3 + 1) & 255];
    const k3 = J[(j0 + i * 3 + 2) & 255];
    const a = ((i + k1 * 0.8) / n) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ex = ca * rx;
    const ey = sa * ry;
    let nx = ca * ry;
    let ny = sa * rx;
    let nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const X = x + ex * cr - ey * sr;
    const Y = y + ex * sr + ey * cr;
    const dx0 = nx * cr - ny * sr;
    const dy0 = nx * sr + ny * cr;
    let dx = dx0 - 0.3 * flow;
    let dy = dy0 + 0.26 * flow;
    const ja = (k3 - 0.5) * 0.55;
    const cj = Math.cos(ja);
    const sj = Math.sin(ja);
    let tx = dx * cj - dy * sj;
    let ty = dx * sj + dy * cj;
    nl = Math.hypot(tx, ty) || 1;
    tx /= nl;
    ty /= nl;
    const l = len * (0.35 + k2 * 0.7);
    const P = dy0 > 0.3 ? low : rest;
    P.moveTo(X - tx * l * 0.5, Y - ty * l * 0.5);
    P.quadraticCurveTo(X - ty * l * 0.2, Y + tx * l * 0.2, X + tx * l * 0.6, Y + ty * l * 0.6);
  }
  c.lineCap = 'round';
  c.lineWidth = lw;
  c.strokeStyle = sh;
  c.stroke(low);
  c.strokeStyle = col;
  c.stroke(rest);
}

/** 크레용으로 덧칠한 짧은 결 (아래는 그늘색, 위는 밝은색) */
function strokes(c, x, y, rx, ry, rot, sh, lit, J, j0, n) {
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const a = new Path2D();
  const b = new Path2D();
  for (let i = 0; i < n; i++) {
    const k1 = J[(j0 + 31 + i * 3) & 255];
    const k2 = J[(j0 + 32 + i * 3) & 255];
    const k3 = J[(j0 + 33 + i * 3) & 255];
    const ang = k1 * TAU;
    const rr = Math.sqrt(k2) * 0.74;
    const ex = Math.cos(ang) * rx * rr;
    const ey = Math.sin(ang) * ry * rr;
    const X = x + ex * cr - ey * sr;
    const Y = y + ex * sr + ey * cr;
    const l = 1.4 + k3 * 2.2;
    const P = ey > ry * 0.05 ? a : b;
    P.moveTo(X, Y);
    P.quadraticCurveTo(X - l * 0.3, Y + l * 0.45, X - l * 0.85, Y + l * 0.62);
  }
  c.lineCap = 'round';
  c.lineWidth = 0.55;
  c.globalAlpha = 0.4;
  c.strokeStyle = sh;
  c.stroke(a);
  c.globalAlpha = 0.5;
  c.strokeStyle = lit;
  c.stroke(b);
  c.globalAlpha = 1;
}

/** 털뭉치 한 덩이: 빛 → 바탕 → 그늘 그러데이션 + 털 가닥 + 크레용 결 */
function part(c, x, y, rx, ry, rot, col, sh, J, j0, o = {}) {
  if (rx < 0.2 || ry < 0.2) return;
  const lit = o.lit || tint(col, '#ffffff', 0.32);
  const R = Math.max(rx, ry);
  const g = c.createRadialGradient(x - rx * 0.28, y - ry * 0.42, R * 0.05, x, y + ry * 0.12, R * 1.18);
  g.addColorStop(0, lit);
  g.addColorStop(0.5, col);
  g.addColorStop(1, o.edge || sh);
  c.fillStyle = g;
  c.beginPath();
  wobPath(c, x, y, rx, ry, rot, J, j0, o.wob ?? 0.045);
  c.fill();
  const fl = o.fl ?? 1.5;
  if (fl > 0) fringe(c, x, y, rx, ry, rot, col, o.fsh || sh, J, j0, fl, o.fd ?? 1, o.lw ?? 0.5, o.flow ?? 1);
  if (o.tex) strokes(c, x, y, rx, ry, rot, sh, lit, J, j0, o.tex);
}

/** 납작하게 얹는 무늬 (점박이, 배, 주둥이) */
function flat(c, x, y, rx, ry, rot, col, J, j0, fl = 0.9) {
  c.fillStyle = col;
  c.beginPath();
  wobPath(c, x, y, rx, ry, rot, J, j0, 0.06);
  c.fill();
  if (fl > 0) fringe(c, x, y, rx, ry, rot, col, col, J, j0 + 5, fl, 0.8, 0.6, 1);
}

/** 짧고 통통한 다리 + 동그란 발 (ang: 0이면 곧게 아래, +면 발이 뒤로) */
function limb(c, x, y, len, ang, w, col, sh, J, j0, o = {}) {
  if (len < 1) return;
  const dx = -Math.sin(ang);
  const dy = Math.cos(ang);
  part(c, x + dx * len * 0.5, y + dy * len * 0.5, w * 0.5, len * 0.5 + w * 0.2, ang, col, sh, J, j0, {
    fl: o.fl ?? 1.1, fd: 0.8, lw: 0.6, wob: 0.03, edge: o.edge,
  });
  if (o.foot === false) return;
  const fx = x + dx * (len - w * 0.2) + w * 0.14;
  const fy = y + dy * (len - w * 0.2);
  part(c, fx, fy, w * (o.footW ?? 0.6), w * 0.36, ang * 0.3, o.footCol || col, sh, J, j0 + 9, { fl: 0.8, fd: 0.7, lw: 0.55, wob: 0.03 });
}

/** 아주 작은 까만 점 눈: 또렷한 눈, 반쯤 감은 편안한 눈, 감은 눈 */
function eye(c, x, y, r, state, sx) {
  if (state === 'open') {
    c.fillStyle = EYE;
    c.beginPath();
    c.ellipse(x, y, r * sx, r * 1.08, 0, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.88)';
    c.beginPath();
    c.arc(x + r * 0.32 * sx, y - r * 0.4, r * 0.3, 0, TAU);
    c.fill();
  } else if (state === 'soft') {
    c.fillStyle = EYE;
    c.beginPath();
    c.ellipse(x, y + r * 0.12, r * sx * 1.05, r * 0.72, 0, 0, Math.PI);
    c.closePath();
    c.fill();
  } else {
    c.strokeStyle = EYE;
    c.lineWidth = r * 0.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - r * 1.15 * sx, y);
    c.quadraticCurveTo(x, y + r * 0.7, x + r * 1.15 * sx, y);
    c.stroke();
  }
}

/** 동그스름한 역삼각형 코 */
function nose(c, x, y, w, h, col, shine = 0.5) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x - w / 2, y - h * 0.3);
  c.quadraticCurveTo(x, y - h * 0.72, x + w / 2, y - h * 0.3);
  c.quadraticCurveTo(x + w * 0.4, y + h * 0.22, x, y + h * 0.5);
  c.quadraticCurveTo(x - w * 0.4, y + h * 0.22, x - w / 2, y - h * 0.3);
  c.fill();
  if (shine) {
    c.fillStyle = `rgba(255,255,255,${shine})`;
    c.beginPath();
    c.ellipse(x - w * 0.12, y - h * 0.28, w * 0.18, h * 0.12, -0.2, 0, TAU);
    c.fill();
  }
}

/* ------------------------------------------------------------ */
/*  걸음새                                                      */
/* ------------------------------------------------------------ */

function gaitOf(kind, p) {
  const a = p.legAmp || 0;
  const G = { lift: 0, pitch: 0, roll: 0, k: 0 };
  if (a < 0.02 || p.lie > 0.5) return G;
  const ph = p.legPhase;
  const s = Math.sin(ph);
  switch (kind) {
    case 'hop': // 깡충: 뒷발로 차고 올라 앞발로 내려앉는다
      G.k = s;
      G.lift = Math.max(0, s) * a * 12;
      G.pitch = -Math.cos(ph) * 0.18 * Math.min(1, a * 1.6);
      break;
    case 'bound': // 쪼르르: 낮고 빠르게 튀어 오른다
      G.k = s;
      G.lift = Math.max(0, s) * a * 8;
      G.pitch = -Math.cos(ph) * 0.22 * Math.min(1, a * 1.6);
      break;
    case 'waddle': // 뒤뚱뒤뚱
      G.lift = Math.abs(s) * a * 1.4;
      G.roll = s * 0.1 * Math.min(1, a * 1.8);
      break;
    case 'lumber': // 엉덩이를 흔들며 느릿느릿
      G.roll = s * 0.03 * a;
      break;
    default:
      break;
  }
  return G;
}

/* ------------------------------------------------------------ */
/*  네 발 친구 (강아지, 고양이, 아기곰, 토끼, 다람쥐)          */
/* ------------------------------------------------------------ */

function drawQuad(c, L, sp, p, J, G) {
  const B = sp.body;
  const lie = clamp(p.lie);
  const sit = clamp(p.sit) * (1 - lie);
  const bow = clamp(p.bow || 0) * (1 - lie) * (1 - sit);
  const br = p.breath || 0;
  const col = L.body;
  const sh = L.shade;
  const fcol = tint(col, sh, 0.55);
  const fsh = tint(sh, '#241f1c', 0.14);
  const hop = sp.gait === 'hop' || sp.gait === 'bound';
  const haunch = B.hind === 'haunch';

  const cyS = -(B.leg + B.ry * 0.55);
  const cyL = -B.ry * 0.8;
  const cy = cyS + (cyL - cyS) * lie - bow * 1.3;
  const cx = B.cx;
  const A = -B.sitA * sit + 0.3 * bow + (G.pitch || 0) + (B.tilt || 0) * (1 - sit) * (1 - lie);
  const pvx = cx - B.rx * 0.6;
  const pvy = cy + B.ry * 0.62;
  const cA = Math.cos(A);
  const sA = Math.sin(A);
  const R = (x, y) => [pvx + (x - pvx) * cA - (y - pvy) * sA, pvy + (x - pvx) * sA + (y - pvy) * cA];

  const amp = p.legAmp;
  const ph = p.legPhase;
  const sw = (o) => Math.sin(ph + o) * amp;
  const lift = (o) => (hop ? 0 : Math.max(0, Math.cos(ph + o)) * amp * 2.4);
  const hk = hop ? G.k * Math.min(1, amp * 2) : 0; // + 공중, - 웅크림
  const legTop = cy + B.ry * 0.3;
  const hipX = cx - B.rx * 0.5;
  const shX = cx + B.rx * 0.5;
  const backLen = Math.max(0, -legTop) * (1 - sit * 0.85);
  const reach = -bow * 1.05;
  const dig = clamp(p.dig || 0);
  const digA = (o) => (dig ? (Math.sin(p.digPh + o) * 0.85 - 0.45) * dig : 0);
  const frontLen = (fy, a) => Math.min(B.leg * 2.8 + 4, Math.max(0, -fy) / Math.max(0.45, Math.cos(a)));
  const showLegs = lie < 0.85;
  const scratch = clamp(p.scratch || 0) * sit;
  const W = B.legW;
  const hindA = (o) => (hop ? Math.max(0, hk) * 1.1 + Math.min(0, hk) * 0.15 : sw(o));
  const foreA = (o) => (hop ? -Math.max(0, hk) * 0.75 : sw(o));
  const chestPaws = B.paws === 'chest' && sit > 0.5;

  // 먼 쪽 다리
  if (showLegs) {
    if (haunch) {
      part(c, hipX + 3.4 - Math.max(0, hk) * 3, -1.7, B.foot * 0.92, 1.9, Math.max(0, hk) * 0.7, fcol, fsh, J, 200, { fl: 0.8, lw: 0.55 });
    } else {
      limb(c, hipX + 1.5, legTop, backLen - lift(Math.PI), hindA(Math.PI), W, fcol, fsh, J, 200);
    }
    if (!chestPaws) {
      const [fx, fy] = R(shX - 1.2, legTop);
      const a = foreA(0) + reach + digA(Math.PI);
      limb(c, fx, fy, frontLen(fy, a) - lift(0) * (1 - dig), a, W * (B.foreW ?? 1), fcol, fsh, J, 210);
    }
  } else {
    part(c, cx + B.rx + 1.6, -2.4, W * 0.62, W * 0.36, 0, fcol, fsh, J, 212, { fl: 0.8, lw: 0.55 });
  }

  // 꼬리 (몸 뒤)
  const tb = R(cx - B.rx * 0.88, cy - B.ry * 0.2);
  if (sp.tail && !sp.tailFront) sp.tail(c, L, p, tb[0], tb[1], A, J, { lie, sit, hk });

  // 몸통
  const [bx, by] = R(cx, cy);
  part(c, bx, by, B.rx * (1 + lie * 0.08), (B.ry + br * 0.3) * (1 - lie * 0.08), A, col, sh, J, 0, { fl: B.fl ?? 1.8, tex: 9 });
  if (L.patch) {
    const [px, py] = R(cx - B.rx * 0.25, cy - B.ry * 0.45);
    part(c, px, py, B.rx * 0.42, B.ry * 0.42, A - 0.1, L.patch, tint(L.patch, sh, 0.5), J, 60, { fl: 1.1, lw: 0.6 });
  }
  if (L.belly) {
    c.save();
    c.beginPath();
    wobPath(c, bx, by, B.rx, B.ry, A, J, 0, 0.045);
    c.clip();
    const [ux, uy] = R(cx + B.rx * 0.35, cy + B.ry * 0.5);
    flat(c, ux, uy, B.rx * 0.55, B.ry * 0.55, A, L.belly, J, 70, 0);
    c.restore();
  }
  if (haunch) {
    const [tx, ty] = R(hipX - 0.8, cy + B.ry * 0.12);
    part(c, tx, ty, B.ry * 0.66, B.ry * 0.74, A, col, sh, J, 80, { fl: 1.4, tex: 4 });
  }
  if (sp.tail && sp.tailFront) sp.tail(c, L, p, tb[0], tb[1], A, J, { lie, sit, hk });

  // 앉았을 때 허벅지와 뒷발
  if (sit > 0.25 && !haunch) {
    part(c, hipX + 1, -B.ry * 0.62, B.ry * 0.66 * sit, B.ry * 0.6 * sit, 0, col, sh, J, 84, { fl: 1.3, tex: 3 });
    if (scratch < 0.3 && sit > 0.6) part(c, hipX + B.rx * 0.42, -1.7, W * 0.6, W * 0.34, 0, col, sh, J, 86, { fl: 0.8, lw: 0.55 });
  }

  // 가까운 쪽 다리
  if (showLegs) {
    if (haunch) {
      part(c, hipX + 4 - Math.max(0, hk) * 3.4, -1.8, B.foot, 2.1, Math.max(0, hk) * 0.8, col, sh, J, 220, { fl: 0.9, lw: 0.55 });
    } else if (scratch < 0.3) {
      limb(c, hipX - 1, legTop + 0.5, backLen - lift(0), hindA(0), W, col, sh, J, 220);
    }
    if (chestPaws) {
      // 앞발을 가슴께에 모으고 앉기
      const [qx, qy] = R(cx + B.rx * 0.82, cy - B.ry * 0.05);
      part(c, qx, qy, W * 0.55, W * 0.62, 0.3, col, sh, J, 232, { fl: 0.8, lw: 0.55 });
      part(c, qx + 1.4, qy + 1.2, W * 0.5, W * 0.55, 0.3, col, sh, J, 236, { fl: 0.8, lw: 0.55 });
    } else {
      const [fx, fy] = R(shX + 1, legTop + 0.5);
      const a = foreA(Math.PI) + reach + digA(0);
      limb(c, fx, fy, frontLen(fy, a) - lift(Math.PI) * (1 - dig), a, W * (B.foreW ?? 1), col, sh, J, 230);
    }
  } else {
    // 엎드리면 앞발은 앞으로, 뒷발은 옆구리에
    part(c, cx + B.rx + 3.4, -2.1, W * 0.66, W * 0.38, 0, col, sh, J, 240, { fl: 0.8, lw: 0.55 });
    part(c, hipX - 2, -2, W * (haunch ? 0.9 : 0.62), W * 0.36, 0, col, sh, J, 244, { fl: 0.8, lw: 0.55 });
  }

  // 뒷발로 귀 뒤 긁기
  if (scratch > 0.3) {
    limb(c, hipX + 3, cy + 1, (B.leg + 7) * scratch, -2.35 + Math.sin(p.scrPh) * 0.2, W * 0.9, col, sh, J, 250);
  }

  // 머리 (목을 축으로). 잠들면 턱을 앞발 위에 괸다
  const H = sp.head;
  const [nx, ny] = R(cx + B.rx * 0.6, cy - B.ry * 0.45);
  const chin = clamp(p.chin || 0) * lie;
  c.save();
  c.translate(nx + chin * 3, ny + chin * H.drop + br * 0.3);
  c.rotate((p.headUp || 0) + lie * 0.05 - bow * 0.28 + chin * 0.08 + (hop ? -G.pitch * 0.5 : 0));
  c.translate(H.x, H.y);
  c.rotate(p.headTilt || 0);
  drawHead(c, L, sp, p, J);
  c.restore();
}

/* ------------------------------------------------------------ */
/*  얼굴                                                        */
/* ------------------------------------------------------------ */

function frame(sp, p) {
  const H = sp.head;
  const r = H.r;
  const turn = clamp(p.turn || 0);
  const th = 0.46 * (1 - turn);
  return {
    r,
    th,
    turn,
    X: (lon, rad = 1) => r * rad * Math.sin(lon + th),
    SX: (lon) => Math.max(0.62, Math.cos(lon + th)),
  };
}

function drawHead(c, L, sp, p, J) {
  const H = sp.head;
  const F = frame(sp, p);
  const r = F.r;
  const col = L.head || L.body;
  const sh = L.shade;
  // 몸에 지는 턱 밑 그늘
  c.fillStyle = alpha(sh, 0.5);
  c.beginPath();
  c.ellipse(-r * 0.15, r * 0.62, r * 0.8, r * 0.42, 0, 0, TAU);
  c.fill();
  sp.ears(c, L, p, F, J, 'back');
  part(c, 0, 0, r * H.rx, r * H.ry, 0, col, sh, J, 110, { fl: H.fl ?? 1.5, tex: 6, fd: 1.1 });
  sp.face(c, L, p, F, J);
  sp.ears(c, L, p, F, J, 'front');
  // 눈
  const st = p.blink ? 'closed' : p.eye;
  const ey = H.eyeY * r;
  if (L.eyeRing) {
    c.fillStyle = L.eyeRing;
    for (const lon of [-H.eyeLon, H.eyeLon]) {
      c.beginPath();
      c.ellipse(F.X(lon), ey, H.eyeR * 2 * F.SX(lon), H.eyeR * 1.9, 0, 0, TAU);
      c.fill();
    }
  }
  eye(c, F.X(-H.eyeLon), ey, H.eyeR, st, F.SX(-H.eyeLon));
  eye(c, F.X(H.eyeLon), ey - 0.15, H.eyeR * 0.94, st, F.SX(H.eyeLon));
  sp.nose(c, L, p, F, J);
}

/** 벌린 입: 헐떡임(강아지·곰)과 하품. 다문 입은 그리지 않는다 */
function openMouth(c, x, y, p, pant, w = 1) {
  const m = (p.mouth || 0) * pant;
  const yawn = p.yawn || 0;
  const open = m + yawn;
  if (open < 0.12) return;
  const d = 1.2 * m + 3 * yawn;
  c.fillStyle = '#5b3a37';
  c.beginPath();
  c.ellipse(x, y + d * 0.45, (1.4 + yawn * 0.9) * w, 0.5 + d * 0.55, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#e8999a';
  c.beginPath();
  if (yawn > m) c.ellipse(x, y + d * 0.72, 1.1 * w, 0.5 + yawn * 0.35, 0, 0, TAU);
  else c.ellipse(x + 0.2, y + d * 0.8 + 0.6 * m, 1.05 * w, 0.55 + 1.1 * m, 0.08, 0, TAU);
  c.fill();
}

function whiskers(c, x, y, sx, col) {
  c.strokeStyle = col;
  c.lineWidth = 0.32;
  c.lineCap = 'round';
  c.beginPath();
  for (const s of [-1, 1]) {
    const k = s < 0 ? 1 : sx;
    for (let i = 0; i < 3; i++) {
      const yy = y + (i - 1) * 0.9;
      c.moveTo(x + s * 1.6 * k, yy);
      c.quadraticCurveTo(x + s * 4.5 * k, yy - 0.5 + i * 0.3, x + s * 7.5 * k, yy + (i - 1) * 1.1);
    }
  }
  c.stroke();
}

/* ---------- 귀 ---------- */

function earPos(F, lon, h) {
  return [F.X(lon, 0.86), -F.r * h];
}

/** 축 늘어진 복슬 귀 (강아지) */
function floppyEars(c, L, p, F, J, layer) {
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  const r = F.r;
  const ear = L.ear || L.body;
  const sh = L.shade;
  if (layer === 'back') {
    const [x, y] = earPos(F, 1.2, 0.5);
    c.save();
    c.translate(x, y);
    c.rotate(-0.28 - ef * 0.6 + perk * 0.15);
    part(c, 0, r * 0.38, r * 0.24, r * 0.46, 0, tint(ear, sh, 0.45), sh, J, 100, { fl: 1.6 });
    c.restore();
  } else {
    const [x, y] = earPos(F, -1.25, 0.48);
    c.save();
    c.translate(x, y);
    c.rotate(0.2 + ef * 0.75 - perk * 0.15);
    c.fillStyle = alpha(sh, 0.5);
    c.beginPath();
    c.ellipse(0.9, r * 0.46, r * 0.26, r * 0.48, 0, 0, TAU);
    c.fill();
    part(c, 0, r * 0.4, r * 0.25, r * 0.48, 0, ear, sh, J, 104, { fl: 1.8, tex: 3 });
    c.restore();
  }
}

/** 세모 귀 (고양이) */
function pointEars(c, L, p, F, J, layer) {
  if (layer !== 'back') return;
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  const r = F.r;
  const tri = (lon, k, lean, colr, inner, j) => {
    const [x, y] = earPos(F, lon, 0.62);
    const w = r * 0.62 * k;
    const h = r * (0.78 + perk * 0.06) * k;
    c.save();
    c.translate(x, y);
    c.rotate(lean);
    const path = (s, dy = 0) => {
      c.beginPath();
      c.moveTo(-w * 0.5 * s, dy + 1);
      c.quadraticCurveTo(-w * 0.32 * s, -h * 0.6 * s + dy, -w * 0.02 * s, -h * s + dy);
      c.quadraticCurveTo(w * 0.32 * s, -h * 0.5 * s + dy, w * 0.5 * s, dy + 1);
      c.closePath();
    };
    c.fillStyle = colr;
    path(1);
    c.fill();
    fringe(c, 0, -h * 0.42, w * 0.38, h * 0.5, 0, colr, L.shade, J, j, 1, 0.8, 0.6, 0.5);
    c.fillStyle = inner;
    path(0.56, -h * 0.08);
    c.fill();
    c.restore();
  };
  const back = (L.earCol2 || L.patch || L.body);
  tri(1.0, 0.9, 0.32 - ef * 0.4 + perk * 0.06, tint(back, L.shade, 0.35), tint(L.inner, L.shade, 0.35), 100);
  tri(-0.95, 1, -0.3 - ef * 0.4 - perk * 0.06, L.earCol || L.body, L.inner, 104);
}

/** 동그란 귀 (아기곰) */
function roundEars(c, L, p, F, J, layer) {
  if (layer !== 'back') return;
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  const r = F.r;
  for (const [lon, k, j] of [[1.0, 0.88, 100], [-0.95, 1, 104]]) {
    const [x, y] = earPos(F, lon, 0.7 + perk * 0.04);
    const er = r * 0.3 * k;
    const ox = (lon > 0 ? 1 : -1) * ef * 1.2;
    const colr = lon > 0 ? tint(L.body, L.shade, 0.4) : L.body;
    part(c, x + ox, y - ef * 0.8, er, er * 0.95, 0, colr, L.shade, J, j, { fl: 1.2 });
    flat(c, x + ox + (lon > 0 ? -0.3 : 0.4), y - ef * 0.8 + er * 0.12, er * 0.52, er * 0.5, 0, lon > 0 ? tint(L.inner, L.shade, 0.3) : L.inner, J, j + 2, 0.5);
  }
}

/** 기다란 귀 (토끼): 쫑긋 서거나, 엎드리면 등 뒤로 눕는다 */
function longEars(c, L, p, F, J, layer) {
  if (layer !== 'back') return;
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  const lie = clamp(p.lie);
  const r = F.r;
  for (const [lon, k, base, j] of [[0.7, 0.92, 0.24, 100], [-0.55, 1, -0.08, 104]]) {
    const [x, y] = earPos(F, lon, 0.62);
    const len = r * 1.18 * k * (1 + perk * 0.05);
    const ang = base - ef * 0.55 - perk * 0.1 + lie * (lon > 0 ? -1.15 : -1.25) * (1 - (p.perk || 0) * 0.5);
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    const colr = lon > 0 ? tint(L.body, L.shade, 0.35) : L.body;
    part(c, 0, -len * 0.5, r * 0.26 * k, len * 0.56, 0, colr, L.shade, J, j, { fl: 0.9, lw: 0.6 });
    flat(c, 0.2, -len * 0.5, r * 0.12 * k, len * 0.42, 0, lon > 0 ? tint(L.inner, L.shade, 0.3) : L.inner, J, j + 3, 0);
    c.restore();
  }
}

/** 동그란 작은 귀 + 끝의 털 (다람쥐) */
function tuftEars(c, L, p, F, J, layer) {
  if (layer !== 'back') return;
  const ef = p.earFlap || 0;
  const perk = p.perk || 0;
  const r = F.r;
  for (const [lon, k, j] of [[0.95, 0.88, 100], [-0.9, 1, 104]]) {
    const [x, y] = earPos(F, lon, 0.7);
    c.save();
    c.translate(x, y);
    c.rotate((lon > 0 ? 0.25 : -0.2) - ef * 0.4 + perk * (lon > 0 ? -0.05 : 0.05));
    const colr = lon > 0 ? tint(L.body, L.shade, 0.35) : L.body;
    part(c, 0, -r * 0.22, r * 0.24 * k, r * 0.34 * k, 0, colr, L.shade, J, j, { fl: 1.5, lw: 0.65, flow: -0.6 });
    flat(c, 0.2, -r * 0.18, r * 0.12 * k, r * 0.2 * k, 0, L.inner, J, j + 2, 0);
    c.restore();
  }
}

/* ---------- 얼굴 (주둥이, 코) ---------- */

function dogFace(c, L, p, F, J) {
  const r = F.r;
  // 볼 털: 얼굴 아래로 복슬하게
  part(c, F.X(-0.2, 0.55), r * 0.5, r * 0.5, r * 0.3, 0, L.head || L.body, L.shade, J, 150, { fl: 1.8, fd: 1 });
  part(c, F.X(0.05, 0.62), r * 0.3, r * 0.34, r * 0.25, 0, L.muzzle || L.body, L.shade, J, 120, { fl: 1, lw: 0.6 });
}
function dogNose(c, L, p, F) {
  const r = F.r;
  const x = F.X(0.04, 0.92);
  const y = r * 0.16;
  nose(c, x, y, 3, 2.2, L.nose || EYE);
  openMouth(c, x, y + 1.7, p, 1);
}

function catFace(c, L, p, F, J) {
  const r = F.r;
  // 이마의 크림색 무늬
  if (L.patch) flat(c, F.X(-0.75, 0.55), -r * 0.55, r * 0.42, r * 0.3, -0.3, L.patch, J, 160, 0.8);
  part(c, F.X(0, 0.7), r * 0.3, r * 0.3, r * 0.22, 0, L.muzzle || L.body, L.shade, J, 120, { fl: 0.9, lw: 0.55 });
}
function catNose(c, L, p, F) {
  const r = F.r;
  const x = F.X(0.02, 0.9);
  const y = r * 0.2;
  nose(c, x, y, 2, 1.4, L.nose, 0.35);
  openMouth(c, x, y + 1.3, p, 0.4, 0.8);
  whiskers(c, x, y + 1.2, F.SX(0.5), alpha(L.whisker || '#8a8078', 0.55));
}

function bearFace(c, L, p, F, J) {
  const r = F.r;
  part(c, F.X(0.06, 0.66), r * 0.32, r * 0.42, r * 0.31, 0, L.muzzle, tint(L.muzzle, L.shade, 0.35), J, 120, { fl: 1, lw: 0.6, tex: 2 });
}
function bearNose(c, L, p, F) {
  const r = F.r;
  const x = F.X(0.08, 0.98);
  const y = r * 0.2;
  nose(c, x, y, 3.6, 2.5, L.nose);
  c.strokeStyle = alpha('#3b2f28', 0.45);
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(x, y + 1.2);
  c.lineTo(x, y + 2.3);
  c.stroke();
  openMouth(c, x, y + 2.4, p, 0.8);
}

function rabbitFace(c, L, p, F, J) {
  const r = F.r;
  part(c, F.X(-0.25, 0.5), r * 0.42, r * 0.55, r * 0.32, 0, L.body, L.shade, J, 150, { fl: 1.4 });
  part(c, F.X(0.02, 0.7), r * 0.32, r * 0.32, r * 0.24, 0, L.belly || L.body, L.shade, J, 120, { fl: 0.9, lw: 0.55 });
}
function rabbitNose(c, L, p, F) {
  const r = F.r;
  const tw = Math.sin((p.t || 0) * 13) * (Math.sin((p.t || 0) * 0.9) > 0.2 ? 0.25 : 0); // 코 오물오물
  const x = F.X(0.02, 0.92);
  const y = r * 0.2 + tw;
  nose(c, x, y, 1.9, 1.3, L.nose, 0.3);
  c.strokeStyle = alpha('#8a6d70', 0.55);
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(x, y + 0.6);
  c.lineTo(x, y + 1.5);
  c.stroke();
  openMouth(c, x, y + 1.6, p, 0, 0.7);
  whiskers(c, x, y + 1.1, F.SX(0.5), alpha('#ffffff', 0.7));
}

function squirrelFace(c, L, p, F, J) {
  const r = F.r;
  // 도토리를 넣은 듯 동그란 볼
  part(c, F.X(-0.15, 0.55), r * 0.4, r * 0.48, r * 0.34, 0, L.belly, tint(L.belly, L.shade, 0.4), J, 150, { fl: 1.2 });
  part(c, F.X(0.05, 0.7), r * 0.26, r * 0.28, r * 0.2, 0, L.belly, tint(L.belly, L.shade, 0.3), J, 120, { fl: 0.8, lw: 0.55 });
}
function squirrelNose(c, L, p, F) {
  const r = F.r;
  const x = F.X(0.04, 0.93);
  const y = r * 0.12;
  nose(c, x, y, 2, 1.4, L.nose, 0.35);
  openMouth(c, x, y + 1.4, p, 0.3, 0.75);
}

/* ---------- 꼬리 ---------- */

function bez(P, t) {
  const u = 1 - t;
  return [
    u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0],
    u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1],
  ];
}
function bezD(P, t) {
  const u = 1 - t;
  return [
    3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]),
    3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]),
  ];
}

/** 곡선을 따라 굵기가 변하는 한 덩어리 꼬리. 털은 꼬리 끝 쪽으로 흐른다 */
function tube(c, P, rad, col, sh, J, j0, o = {}) {
  const N = 20;
  const S = [];
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [x, y] = bez(P, t);
    let [dx, dy] = bezD(P, t);
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const r = rad(t) * (1 + (J[(j0 + i * 5) & 255] - 0.5) * 0.1);
    S.push({ x, y, dx, dy, r, t });
    x0 = Math.min(x0, x - r);
    y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r);
    y1 = Math.max(y1, y + r);
  }
  const lit = tint(col, '#ffffff', 0.3);
  const gx = (x0 + x1) / 2;
  const gy = (y0 + y1) / 2;
  const R = Math.max(x1 - x0, y1 - y0) / 2;
  const g = c.createRadialGradient(gx - R * 0.3, gy - R * 0.45, R * 0.05, gx, gy + R * 0.1, R * 1.15);
  g.addColorStop(0, lit);
  g.addColorStop(0.5, col);
  g.addColorStop(1, sh);
  const outline = () => {
    c.beginPath();
    S.forEach((s, i) => (i ? c.lineTo(s.x - s.dy * s.r, s.y + s.dx * s.r) : c.moveTo(s.x - s.dy * s.r, s.y + s.dx * s.r)));
    const e = S[N];
    const aT = Math.atan2(e.dy, e.dx);
    c.arc(e.x, e.y, e.r, aT + Math.PI / 2, aT - Math.PI / 2, true);
    for (let i = N; i >= 0; i--) c.lineTo(S[i].x + S[i].dy * S[i].r, S[i].y - S[i].dx * S[i].r);
    const b = S[0];
    const a0 = Math.atan2(b.dy, b.dx);
    c.arc(b.x, b.y, b.r, a0 - Math.PI / 2, a0 + Math.PI / 2, true);
    c.closePath();
  };
  c.fillStyle = g;
  outline();
  c.fill();
  // 끝 색 (다람쥐, 고양이)
  if (o.tip) {
    c.save();
    outline();
    c.clip();
    const a = bez(P, 0.62);
    const b = bez(P, 1);
    const tg = c.createLinearGradient(a[0], a[1], b[0], b[1]);
    tg.addColorStop(0, alpha(o.tip, 0));
    tg.addColorStop(1, alpha(o.tip, 0.95));
    c.fillStyle = tg;
    c.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
    c.restore();
  }
  // 털 가닥
  const low = new Path2D();
  const rest = new Path2D();
  const tipP = new Path2D();
  const len = o.fl ?? 1.4;
  S.forEach((s, i) => {
    for (const side of [-1, 1]) {
      for (let m = 0; m < 3; m++) {
        const k1 = J[(j0 + i * 7 + m * 3 + (side > 0 ? 1 : 0)) & 255];
        const k2 = J[(j0 + i * 7 + m * 3 + 2) & 255];
        const nx = -s.dy * side;
        const ny = s.dx * side;
        const off = (m - 1) * 0.35 + (k1 - 0.5) * 0.3;
        const X = s.x + nx * s.r + s.dx * off;
        const Y = s.y + ny * s.r + s.dy * off;
        let tx = nx * 0.75 + s.dx * 0.62 + (k2 - 0.5) * 0.3;
        let ty = ny * 0.75 + s.dy * 0.62 + (k1 - 0.5) * 0.3;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const l = len * (0.4 + k2 * 0.8);
        const Pp = o.tip && s.t > 0.72 ? tipP : ny > 0.3 ? low : rest;
        Pp.moveTo(X - tx * l * 0.45, Y - ty * l * 0.45);
        Pp.quadraticCurveTo(X + ty * l * 0.15, Y - tx * l * 0.15, X + tx * l * 0.6, Y + ty * l * 0.6);
      }
    }
  });
  const e = S[N];
  for (let m = 0; m < 7; m++) {
    const a = Math.atan2(e.dy, e.dx) + (m - 3) * 0.32;
    const l = len * (0.5 + J[(j0 + 90 + m) & 255] * 0.7);
    const X = e.x + Math.cos(a) * e.r;
    const Y = e.y + Math.sin(a) * e.r;
    (o.tip ? tipP : rest).moveTo(X - Math.cos(a) * l * 0.4, Y - Math.sin(a) * l * 0.4);
    (o.tip ? tipP : rest).lineTo(X + Math.cos(a) * l * 0.6, Y + Math.sin(a) * l * 0.6);
  }
  c.lineCap = 'round';
  c.lineWidth = o.lw ?? 0.5;
  c.strokeStyle = sh;
  c.stroke(low);
  c.strokeStyle = col;
  c.stroke(rest);
  if (o.tip) {
    c.strokeStyle = o.tip;
    c.stroke(tipP);
  }
  // 안쪽 크레용 결: 꼬리를 따라 길게
  if (o.tex) {
    const a = new Path2D();
    const b = new Path2D();
    for (let i = 0; i < o.tex; i++) {
      const k1 = J[(j0 + 140 + i * 3) & 255];
      const k2 = J[(j0 + 141 + i * 3) & 255];
      const s = S[Math.min(N - 1, Math.floor(k1 * N))];
      const off = (k2 - 0.5) * 1.5 * s.r;
      const X = s.x - s.dy * off;
      const Y = s.y + s.dx * off;
      const l = 1.6 + k2 * 2;
      ((-s.dy * off) * 0 + s.dx * off > 0 ? a : b).moveTo(X, Y);
      ((-s.dy * off) * 0 + s.dx * off > 0 ? a : b).lineTo(X + s.dx * l, Y + s.dy * l);
    }
    c.lineWidth = 0.5;
    c.globalAlpha = 0.4;
    c.strokeStyle = sh;
    c.stroke(a);
    c.globalAlpha = 0.5;
    c.strokeStyle = lit;
    c.stroke(b);
    c.globalAlpha = 1;
  }
}

const rot2 = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** 등 위로 동그랗게 말린 복슬 꼬리 (강아지) */
function plumeTail(c, L, p, x, y, A, J, s) {
  const a = (p.tail || 0) * 0.9 + A * 0.5 - s.lie * 0.5;
  const P = (dx, dy) => {
    const [u, v] = rot2(dx, dy, a);
    return [x + u, y + v];
  };
  tube(c, [P(1, 1), P(-5, -3), P(-7.5, -10.5), P(-1.5, -12.5)], (t) => 2.6 + 2.2 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) - t * 0.6, L.tailCol || L.body, L.shade, J, 40, { fl: 2, tex: 4 });
}

/** 길게 휘어 올라간 꼬리 (고양이): 앉거나 엎드리면 발 옆으로 감는다 */
function catTail(c, L, p, x, y, A, J, s) {
  const w = (p.tail || 0) * 6;
  const down = Math.max(s.sit, s.lie);
  const L0 = [[0, 0], [-8, 1], [-12 + w * 0.3, -12 + w * 0.2], [-6 + w, -21]];
  const L1 = [[0, 0], [-6, 6], [-2, 10], [9 + w * 0.4, 10.2]];
  const pts = L0.map((q, i) => [x + q[0] + (L1[i][0] - q[0]) * down, y + q[1] + (L1[i][1] - q[1]) * down]);
  tube(c, pts, (t) => 2.5 - t * 0.35, L.tailCol || L.body, L.shade, J, 40, { fl: 1, tip: L.tailTip, tex: 4 });
}
/** 동그랗고 작은 꼬리 (아기곰) */
function stubTail(c, L, p, x, y, A, J) {
  part(c, x - 1 + (p.tail || 0) * 0.6, y + 0.5, 2.8, 2.6, 0, L.body, L.shade, J, 40, { fl: 1.2 });
}

/** 솜뭉치 꼬리 (토끼) */
function cottonTail(c, L, p, x, y, A, J) {
  part(c, x - 0.5 + (p.tail || 0) * 0.5, y + 1 - Math.abs(p.tail || 0) * 0.6, 3.6, 3.3, 0, L.tailCol || '#ffffff', tint(L.tailCol || '#ffffff', L.shade, 0.45), J, 40, { fl: 1.6 });
}

/** 커다란 S자 꼬리 (다람쥐): 뛸 때는 뒤로 흐르고, 엎드리면 등에 얹는다 */
function bushyTail(c, L, p, x, y, A, J, s) {
  const sway = (p.tail || 0) * 0.3;
  const a = sway - A * 0.3 + Math.max(0, s.hk) * 0.45 - s.lie * 0.6;
  const fl = (p.tail || 0) * 3.5;
  const P = (dx, dy) => {
    const [u, v] = rot2(dx, dy, a);
    return [x + u, y + v];
  };
  tube(
    c,
    [P(1, 2), P(-12, 0), P(-15 + fl, -20), P(-3 + fl * 1.3, -25)],
    (t) => 2.8 + 3.6 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5) - t * 0.4,
    L.tailCol || L.body, L.shade, J, 40, { fl: 1.6, lw: 0.5, tex: 8, tip: L.tailTip },
  );
}

/* ------------------------------------------------------------ */
/*  아기 오리                                                   */
/* ------------------------------------------------------------ */

function drawDuck(c, L, sp, p, J, G) {
  const lie = clamp(p.lie);
  const sit = clamp(p.sit) * (1 - lie);
  const bow = clamp(p.bow || 0) * (1 - lie) * (1 - sit);
  const nest = Math.max(lie, sit * 0.85);
  const br = p.breath || 0;
  const col = L.body;
  const sh = L.shade;
  const amp = p.legAmp;
  const ph = p.legPhase;
  const cy = -12.5 + nest * 4.8 + bow * 1.6;
  const A = -0.08 + bow * 0.38 + nest * 0.05;

  // 물갈퀴 발
  if (nest < 0.8) {
    for (const [o, x0, near] of [[Math.PI, 2.6, false], [0, -1.4, true]]) {
      const lf = Math.max(0, Math.cos(ph + o)) * amp * 3.4;
      const fx = x0 + Math.sin(ph + o) * amp * 3.6;
      const fc = near ? L.feet : tint(L.feet, L.feetShade, 0.7);
      const fs = tint(L.feet, L.feetShade, 0.9);
      c.strokeStyle = fc;
      c.lineWidth = 1.7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x0 * 0.7, cy + 8);
      c.lineTo(fx, -1.6 - lf);
      c.stroke();
      part(c, fx + 1.5, -1.1 - lf, 3.3, 1.4, -0.04 + lf * 0.1, fc, fs, J, near ? 200 : 210, { fl: 0, wob: 0.06 });
    }
  }

  // 꼬리 깃
  part(c, -12 - nest * 0.5, cy - 3.4, 3.6, 2.4, -0.55 + (p.tail || 0) * 0.6, col, sh, J, 40, { fl: 1.6 });
  // 몸통 (솜털 공)
  part(c, -1, cy, 12.4, 10 + br * 0.25, A, col, sh, J, 0, { fl: 2, tex: 9, fd: 1.15 });
  part(c, 5, cy + 1.6, 6.4, 6.8, A, L.light, tint(L.light, sh, 0.45), J, 20, { fl: 1.5 });

  // 날개: 기분이 좋거나 놀라면 파닥
  const ef = p.earFlap || 0;
  c.save();
  c.translate(2.4, cy - 4.2);
  c.rotate(-0.12 - Math.max(-0.2, ef) * 1.15 + bow * 0.35);
  part(c, -5.4, 3.6, 7, 4.3, -0.28, tint(col, sh, 0.22), sh, J, 170, { fl: 1.5, tex: 3 });
  c.restore();

  // 머리 (목을 축으로)
  const chin = clamp(p.chin || 0) * lie;
  const dab = clamp(p.dig || 0);
  const preen = clamp(p.scratch || 0) * sit;
  c.save();
  c.translate(5.4 + chin * 1.2, cy - 5.8 + chin * 3.4 + br * 0.25);
  c.rotate(
    (p.headUp || 0) * (1 - dab) + dab * (0.9 + Math.sin(p.digPh) * 0.3) - bow * 0.2 + chin * 0.4 +
      preen * (0.95 + Math.sin(p.scrPh) * 0.1) + (G.roll || 0) * -0.6,
  );
  c.translate(2.4, -8.6 - (p.perk || 0) * 1.1);
  c.rotate(p.headTilt || 0);
  duckHead(c, L, sp, p, J);
  c.restore();
}

function duckHead(c, L, sp, p, J) {
  const F = frame(sp, p);
  const r = F.r;
  const col = L.head || L.body;
  const sh = L.shade;
  // 목
  part(c, -1.6, r * 0.62, r * 0.55, r * 0.6, 0, col, sh, J, 140, { fl: 1.5 });
  part(c, 0, 0, r, r * 0.96, 0, col, sh, J, 110, { fl: 1.8, tex: 5, fd: 1.15 });
  // 정수리의 솜털 몇 가닥
  c.strokeStyle = col;
  c.lineWidth = 0.7;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const x = F.X(-0.6 + i * 0.32, 0.4);
    c.moveTo(x, -r * 0.9);
    c.quadraticCurveTo(x - 0.4, -r * 1.12, x - 1.4 + i * 0.4, -r * 1.22);
  }
  c.stroke();
  // 눈
  const st = p.blink ? 'closed' : p.eye;
  eye(c, F.X(-0.55), -r * 0.08, 1.15, st, F.SX(-0.55));
  eye(c, F.X(0.55), -r * 0.1, 1.08, st, F.SX(0.55));
  // 부리: 벌리면 아래 부리가 내려간다
  const open = clamp((p.mouth || 0) * 0.6 + (p.yawn || 0));
  const side = F.th / 0.46;
  const bx = F.X(0, 0.86) + side * 2.6;
  const by = r * 0.22;
  const rx = 3.4 + side * 0.6;
  part(c, bx + side * 0.4, by + 1.1 + open * 1.8, rx * 0.86, 1.25, open * 0.3, L.billShade, tint(L.billShade, '#8a4a20', 0.3), J, 180, { fl: 0, wob: 0.04 });
  part(c, bx, by, rx, 1.9, -0.05 * side, L.bill, L.billShade, J, 184, { fl: 0, wob: 0.04 });
  c.fillStyle = alpha('#8a4a20', 0.55);
  c.beginPath();
  c.ellipse(bx + side * 1.2 - 0.6, by - 0.7, 0.35, 0.22, 0, 0, TAU);
  c.fill();
}

/* ------------------------------------------------------------ */
/*  종류별 생김새                                               */
/* ------------------------------------------------------------ */

const SPECIES = {
  dog: {
    draw: drawQuad, gait: 'walk', shadow: 19, size: 1,
    body: { cx: -1, rx: 14, ry: 10.6, leg: 6.6, legW: 7.4, sitA: 0.5, fl: 2.1 },
    head: { x: 5, y: -8.4, r: 12, rx: 1.04, ry: 0.96, drop: 6.5, eyeLon: 0.5, eyeY: -0.05, eyeR: 1.32, fl: 2 },
    ears: floppyEars, face: dogFace, nose: dogNose, tail: plumeTail,
  },
  cat: {
    draw: drawQuad, gait: 'walk', shadow: 19, size: 1,
    body: { cx: -1, rx: 14.4, ry: 8.4, leg: 9, legW: 5.6, sitA: 0.62, fl: 1 },
    head: { x: 4.6, y: -7.4, r: 10.4, rx: 1.06, ry: 0.94, drop: 7, eyeLon: 0.5, eyeY: -0.02, eyeR: 1.22, fl: 1 },
    ears: pointEars, face: catFace, nose: catNose, tail: catTail,
  },
  bear: {
    draw: drawQuad, gait: 'lumber', shadow: 20, size: 1,
    body: { cx: -1, rx: 15, ry: 11.6, leg: 6.6, legW: 8.6, sitA: 0.5, fl: 0.95 },
    head: { x: 5, y: -8.2, r: 12, rx: 1.04, ry: 0.97, drop: 6.5, eyeLon: 0.5, eyeY: -0.1, eyeR: 1.35, fl: 0.9 },
    ears: roundEars, face: bearFace, nose: bearNose, tail: stubTail,
  },
  rabbit: {
    draw: drawQuad, gait: 'hop', shadow: 17, size: 1.02,
    body: { cx: -1.5, rx: 12.4, ry: 9.6, leg: 3.4, legW: 3.8, foreW: 0.9, sitA: 0.66, tilt: 0.06, hind: 'haunch', foot: 6.2, fl: 1.2 },
    head: { x: 4.4, y: -7.4, r: 9.4, rx: 1.06, ry: 0.95, drop: 5.5, eyeLon: 0.56, eyeY: -0.06, eyeR: 1.22, fl: 1.1 },
    ears: longEars, face: rabbitFace, nose: rabbitNose, tail: cottonTail,
  },
  squirrel: {
    draw: drawQuad, gait: 'bound', shadow: 14, size: 1.08,
    body: { cx: -0.5, rx: 9.8, ry: 8.4, leg: 4.4, legW: 3.6, foreW: 0.85, sitA: 0.78, tilt: -0.28, hind: 'haunch', foot: 4.8, paws: 'chest', fl: 1.2 },
    head: { x: 4, y: -7.4, r: 8.6, rx: 1.04, ry: 0.96, drop: 5, eyeLon: 0.52, eyeY: -0.08, eyeR: 1.2, fl: 1.1 },
    ears: tuftEars, face: squirrelFace, nose: squirrelNose, tail: bushyTail,
  },
  duck: {
    draw: drawDuck, gait: 'waddle', shadow: 14, size: 1.08,
    head: { r: 8.8 },
  },
};

export const SPECIES_NAME = { dog: '강아지', cat: '고양이', bear: '아기곰', duck: '오리', rabbit: '토끼', squirrel: '다람쥐' };

/* ------------------------------------------------------------ */
/*  장면에 붙이기                                               */
/* ------------------------------------------------------------ */

/** 따로 칠한 그림 위에 빛과 종이 결을 입힌다 */
function finish(c, L, w, h, px) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  const y0 = (-46 - BY) * px;
  const y1 = (2 - BY) * px;
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(255,247,226,0.18)');
  g.addColorStop(0.5, 'rgba(255,247,226,0)');
  g.addColorStop(1, 'rgba(78,84,120,0.2)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = L.grain ?? 0.6;
  c.fillStyle = grainFor(px);
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}

/** 자세(pose)를 받아 친구를 그린다 */
export function drawCritter(ctx, L, J, p, scale) {
  const sp = SPECIES[L.species] || SPECIES.dog;
  const k = scale * (sp.size || 1);
  const face = p.face ?? p.dir;
  const G = gaitOf(sp.gait, p);
  const hopping = sp.gait === 'hop' || sp.gait === 'bound';
  const up = p.jump + (hopping ? G.lift : p.bob + G.lift);
  ctx.save();
  ctx.translate(p.x, p.y);

  // 그림자
  const shk = 1 - Math.min(up, 30) / 42;
  ctx.fillStyle = 'rgba(38,58,28,0.15)';
  ctx.beginPath();
  ctx.ellipse(face * 1.5 * k, 0.6 * k, sp.shadow * shk * (1 + p.lie * 0.2) * k, 3.3 * shk * k, 0, 0, TAU);
  ctx.fill();

  // 돌아설 때는 잠깐 납작해졌다가 반대쪽으로 펴진다
  const fs = (face < 0 ? -1 : 1) * Math.max(0.14, Math.abs(face));
  ctx.scale(k * fs, k);
  ctx.translate(0, -up);
  const sq = p.sq || 0;
  if (sq) ctx.scale(1 - sq * 0.5, 1 + sq);
  const rot = (p.rot || 0) + (G.roll || 0);
  if (rot) {
    ctx.translate(0, -12);
    ctx.rotate(rot);
    ctx.translate(0, 12);
  }

  const m = ctx.getTransform();
  const px = clamp(Math.hypot(m.c, m.d), 1, 7);
  const w = Math.ceil(BW * px);
  const h = Math.ceil(BH * px);
  const c = surface(w, h);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, w, h);
  c.setTransform(px, 0, 0, px, -BX * px, -BY * px);
  sp.draw(c, L, sp, p, J, G);
  finish(c, L, w, h, px);
  ctx.drawImage(cv, 0, 0, w, h, BX, BY, w / px, h / px);
  ctx.restore();
}
