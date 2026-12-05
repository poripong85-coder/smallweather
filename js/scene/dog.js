// 작은 날씨 · 강아지 (그리기 + 마음대로 지내는 하루 + 날씨 반응)
// 좌표: 오른쪽을 바라보는 옆모습, 발바닥이 y=0, 몸 길이 약 56 단위.
import { TAU, rng, approach, clamp } from '../util.js';

const EYE = '#2f2a26';

function jitter(seed) {
  const r = rng('fluff-' + seed);
  return Array.from({ length: 128 }, () => r());
}

function blobPath(ctx, cx, cy, rx, ry, puff, J, j0) {
  ctx.moveTo(cx + rx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  if (puff <= 0.3) return;
  const n = Math.max(8, Math.round((rx + ry) * 0.62));
  for (let i = 0; i < n; i++) {
    const k = J[(j0 + i) % J.length];
    const a = (i / n) * TAU + k * 0.35;
    const pr = puff * (0.78 + k * 0.5);
    const px = cx + Math.cos(a) * (rx - pr * 0.55);
    const py = cy + Math.sin(a) * (ry - pr * 0.55);
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, TAU);
  }
}

/** 털뭉치 하나: 윤곽 → 그늘 → 바탕 순서로 세 번 칠해 부드러운 입체감을 만든다 */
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

function leg(ctx, x, top, len, ang, col, L) {
  if (len < 1.2) return;
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(ang);
  const w = 6.6;
  ctx.fillStyle = L.line;
  ctx.save();
  ctx.scale(1.16, 1.03);
  capsule(ctx, w, len);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = col;
  capsule(ctx, w, len);
  ctx.fill();
  ctx.restore();
}

/** 자세(pose)를 받아 강아지를 그린다 */
export function drawDog(ctx, L, J, p, scale) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(scale * p.dir, scale);

  // 그림자
  const sh = 1 - Math.min(p.jump, 30) / 42;
  ctx.fillStyle = 'rgba(38,58,28,0.17)';
  ctx.beginPath();
  ctx.ellipse(1, 0.6, 21 * sh * (1 + p.lie * 0.18), 3.6 * sh, 0, 0, TAU);
  ctx.fill();

  ctx.translate(0, -p.jump - p.bob);
  if (p.rot) {
    ctx.translate(0, -14);
    ctx.rotate(p.rot);
    ctx.translate(0, 14);
  }

  const lie = clamp(p.lie);
  const sit = clamp(p.sit) * (1 - lie);
  const bodyY = -16 + lie * 6.8;
  const sitA = -0.42 * sit;
  const pvx = -13;
  const pvy = bodyY + 8;
  const R = (x, y) => {
    const dx = x - pvx;
    const dy = y - pvy;
    const c = Math.cos(sitA);
    const s = Math.sin(sitA);
    return [pvx + dx * c - dy * s, pvy + dx * s + dy * c];
  };
  const swing = p.legAmp;
  const a1 = Math.sin(p.legPhase) * swing;
  const a2 = Math.sin(p.legPhase + Math.PI) * swing;
  const legTop = bodyY + 6;
  const backLen = Math.max(0, -legTop) * (1 - sit * 0.8);

  // 뒤쪽(먼) 다리
  if (lie < 0.9) {
    leg(ctx, -11, legTop, backLen, a2, L.shade, L);
    const [fx, fy] = R(10, legTop);
    leg(ctx, fx, fy, -fy, a1, L.shade, L);
  }

  // 꼬리
  const [tx, ty] = R(-17.5, bodyY - 3.5);
  const tAng = (lie > 0.5 ? -2.75 : -2.25) + p.tail + sitA * 0.6;
  const tc = L.tailCol || L.body;
  if (L.tail === 'pom') {
    const ex = tx + Math.cos(tAng) * 5.5;
    const ey = ty + Math.sin(tAng) * 5.5;
    blob(ctx, ex, ey, 5.6, 5.4, tc, L, J, 40, { puff: 0.75, shade: L.shade });
  } else if (L.tail === 'plume') {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tAng);
    blob(ctx, 7, 0, 8, 3.8, tc, L, J, 44, { puff: 0.6 });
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
      ctx.bezierCurveTo(-3, -6, -2, -12, 4, -11);
      ctx.bezierCurveTo(8, -10, 7, -6, 4, -6);
    };
    ctx.strokeStyle = L.line;
    ctx.lineWidth = 6.4;
    path();
    ctx.stroke();
    ctx.strokeStyle = tc;
    ctx.lineWidth = 4.8;
    path();
    ctx.stroke();
    ctx.restore();
  }

  // 몸통 (앉으면 엉덩이를 축으로 기울어진다)
  ctx.save();
  ctx.translate(pvx, pvy);
  ctx.rotate(sitA);
  ctx.translate(-pvx, -pvy);
  blob(ctx, 0, bodyY, 18.5 * (1 + lie * 0.08), 11.5 * (1 - lie * 0.12), L.body, L, J, 0);
  if (L.patch) blob(ctx, -5, bodyY - 5, 8.5, 5.2, L.patch, L, J, 60, { noLine: true, flat: true, puff: 0.6 });
  if (L.belly) blob(ctx, 8.5, bodyY + 3, 8.5, 6.5, L.belly, L, J, 70, { noLine: true, flat: true, puff: 0.5 });
  ctx.restore();

  // 앉았을 때 뒷다리 허벅지
  if (sit > 0.25) {
    blob(ctx, -9, -6.5, 7.5 * sit, 6.5 * sit, L.body, L, J, 80, { puff: 0.7 });
  }

  // 앞쪽(가까운) 다리
  if (lie < 0.9) {
    leg(ctx, -14, legTop + 0.5, backLen, a1, L.body, L);
    const [fx, fy] = R(13.5, legTop + 0.5);
    leg(ctx, fx, fy, -fy, a2, L.body, L);
  } else {
    // 엎드리면 앞발이 앞으로
    blob(ctx, 19, -2.2, 5, 2.6, L.body, L, J, 90, { puff: 0.4 });
  }

  // 스카프
  const [nx, ny] = R(11, bodyY - 5);
  if (L.scarf) {
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(sitA * 0.5);
    ctx.fillStyle = L.scarf;
    ctx.beginPath();
    ctx.ellipse(1.5, 1.5, 5, 3, -0.5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1, 2.5);
    ctx.lineTo(6.5, 1);
    ctx.lineTo(3.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(160,110,20,0.25)';
    ctx.beginPath();
    ctx.moveTo(3, 2);
    ctx.lineTo(6.5, 1);
    ctx.lineTo(3.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 머리 (목을 축으로)
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(p.headUp + p.headTilt + lie * 0.08);
  if (L.earType === 'floppy') {
    ctx.save();
    ctx.translate(-0.5, -6.5);
    ctx.rotate(0.35 - p.earFlap * 0.6);
    blob(ctx, 0, 3.5, 4, 7.2, L.shade, L, J, 100, { puff: 0.55, flat: true });
    ctx.restore();
  } else {
    ctx.fillStyle = L.line;
    ctx.beginPath();
    ctx.moveTo(-1.5, -12.5);
    ctx.lineTo(1.5, -24.5 - p.earFlap * 2);
    ctx.lineTo(7, -15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L.shade;
    ctx.beginPath();
    ctx.moveTo(-0.8, -13);
    ctx.lineTo(1.6, -23.2 - p.earFlap * 2);
    ctx.lineTo(6.2, -15);
    ctx.closePath();
    ctx.fill();
  }
  blob(ctx, 6, -8, 10.5, 10, L.body, L, J, 110);
  blob(ctx, 14, -5, 6, 4.8, L.muzzle || L.body, L, J, 120, { puff: 0.45, noLine: !L.muzzle, flat: !L.muzzle });
  if (L.earType === 'floppy') {
    ctx.save();
    ctx.translate(1.5, -8.5);
    ctx.rotate(0.28 + p.earFlap);
    blob(ctx, 0, 5, 4.6, 8, L.ear, L, J, 8, { puff: 0.6, flat: true });
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(6.5, -15.5);
    ctx.rotate(-p.earFlap * 0.5);
    ctx.fillStyle = L.line;
    ctx.beginPath();
    ctx.moveTo(-5.3, 1);
    ctx.lineTo(-1, -11.2);
    ctx.lineTo(4.4, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L.ear;
    ctx.beginPath();
    ctx.moveTo(-4.6, 0.8);
    ctx.lineTo(-1, -10);
    ctx.lineTo(3.7, 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L.earIn || L.shade;
    ctx.beginPath();
    ctx.moveTo(-2.6, 0);
    ctx.lineTo(-0.9, -6.4);
    ctx.lineTo(1.6, -0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 눈 — 강아지가 실제로 짓는 눈만: 또렷한 눈, 편안히 반쯤 감은 눈, 감은 눈
  const eye = p.blink ? 'closed' : p.eye;
  ctx.strokeStyle = EYE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (eye === 'open') {
    ctx.fillStyle = EYE;
    ctx.beginPath();
    ctx.ellipse(11.4, -10, 1.45, 1.75, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(11.9, -10.7, 0.5, 0, TAU);
    ctx.fill();
  } else if (eye === 'soft') {
    // 눈꺼풀이 위에서 살짝 내려온, 느긋한 눈
    ctx.fillStyle = EYE;
    ctx.beginPath();
    ctx.ellipse(11.4, -9.75, 1.45, 1.35, 0, 0.12, Math.PI - 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(9.7, -9.65);
    ctx.quadraticCurveTo(11.4, -10.15, 13.1, -9.65);
    ctx.stroke();
  } else {
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9.8, -9.8);
    ctx.quadraticCurveTo(11.4, -9.4, 13, -9.8);
    ctx.stroke();
  }
  // 코
  ctx.fillStyle = EYE;
  ctx.beginPath();
  ctx.ellipse(19.4, -6.6, 2, 1.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(19, -7.2, 0.5, 0, TAU);
  ctx.fill();
  // 입 — 사람처럼 웃는 입꼬리 없이, 코에서 내려와 뒤로 흐르는 입술선.
  // 많이 뛰었을 때만 아래턱이 내려가고 혀가 살짝 나와 헐떡여요.
  const m = p.mouth;
  if (m > 0.12) {
    const d = 2.4 * m;
    ctx.fillStyle = '#5e3c38';
    ctx.beginPath();
    ctx.moveTo(14.9, -3.0);
    ctx.lineTo(18.9, -3.6);
    ctx.quadraticCurveTo(18.7, -3.4 + d, 17.7, -3.2 + d);
    ctx.quadraticCurveTo(16.2, -3.1 + d * 0.55, 14.9, -3.0);
    ctx.fill();
    ctx.fillStyle = '#e39592';
    ctx.beginPath();
    ctx.ellipse(17.1, -2.9 + d * 0.8, 1.25, 0.5 + 1.05 * m, 0.12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,80,78,0.45)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(17.1, -2.6 + d * 0.5);
    ctx.lineTo(17.15, -2.9 + d * 0.8 + 0.4 * m);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(64,50,42,0.5)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(19.3, -5.1);
  ctx.lineTo(18.9, -3.6);
  if (m <= 0.12) ctx.quadraticCurveTo(16.9, -3.05, 14.9, -3.0);
  else ctx.lineTo(14.9, -3.0);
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

export function basePose() {
  return {
    x: 0, y: 0, dir: 1, jump: 0, bob: 0, lie: 0, sit: 0, rot: 0, headUp: 0, headTilt: 0,
    eye: 'open', blink: false, mouth: 0, tail: 0, legPhase: 0, legAmp: 0, earFlap: 0,
  };
}

/** 정지 그림(일기, 그림책)용 자세 */
export function staticPose(act, x, y, dir = 1) {
  const p = Object.assign(basePose(), { x, y, dir, tail: 0.25 });
  switch (act) {
    case 'hop': case 'spin': Object.assign(p, { jump: 8, eye: 'open', mouth: 0.5, tail: 0.5, legAmp: 0.3, legPhase: 1 }); break;
    case 'zoom': Object.assign(p, { eye: 'open', mouth: 0.6, legAmp: 0.75, legPhase: 1.2, bob: 1.5, earFlap: 0.25 }); break;
    case 'splash': Object.assign(p, { jump: 3, eye: 'open', mouth: 0.4, tail: 0.5, headUp: -0.15 }); break;
    case 'bask': Object.assign(p, { lie: 1, eye: 'soft', tail: 0.1 }); break;
    case 'gaze': Object.assign(p, { sit: 1, headUp: -0.42 }); break;
    case 'catch': Object.assign(p, { jump: 10, headUp: -0.5, mouth: 0.8 }); break;
    case 'roll': Object.assign(p, { lie: 1, eye: 'soft', rot: -0.5, mouth: 0.35 }); break;
    case 'sniff': Object.assign(p, { headUp: 0.4, legAmp: 0.25, legPhase: 0.6 }); break;
    case 'tilt': Object.assign(p, { sit: 0.9, headTilt: 0.26 }); break;
    case 'sit': Object.assign(p, { sit: 1, eye: 'soft' }); break;
    case 'sleep': case 'rest': Object.assign(p, { lie: 1, eye: 'closed', headUp: 0.12 }); break;
    case 'shake': Object.assign(p, { eye: 'closed', rot: 0.08 }); break;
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
    this.blinkT = 2 + Math.random() * 3;
    this.blinkLeft = 0;
    this.fxT = 0;
    this.placed = false;
    this.events = [];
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
    this.state = state;
    this.u = 0;
    this.timer = timer;
    this.step = 0;
  }

  walkTo(x, fast = false, then = null) {
    this.tx = x;
    this.fast = fast;
    this.then = then;
    this.set('walk', 99);
  }

  react(act, lv = 2) {
    this.act = act;
    this.lv = lv;
    this.ad = {};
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
  }

  next(env) {
    const d = this.def;
    if (env.sleepy && !d.nightOwl && Math.random() < 0.75) return this.set('sleep', 30 + Math.random() * 40);
    if (env.night && d.nightOwl && Math.random() < 0.5) return this.set('gazeSky', 10 + Math.random() * 8);
    const w = d.idle;
    const total = w.walk + w.sit + w.sniff + w.nap + w.idle;
    let k = Math.random() * total;
    const minX = env.W * 0.14;
    const maxX = env.W * 0.86;
    if ((k -= w.walk) < 0) {
      let tx = minX + Math.random() * (maxX - minX);
      if (Math.abs(tx - this.p.x) < env.W * 0.12) tx = this.p.x > env.W / 2 ? minX + Math.random() * env.W * 0.25 : maxX - Math.random() * env.W * 0.25;
      return this.walkTo(tx);
    }
    if ((k -= w.sit) < 0) return this.set('sit', 4 + Math.random() * 6);
    if ((k -= w.sniff) < 0) return this.set('sniff', 3 + Math.random() * 3);
    if ((k -= w.nap) < 0) return this.set('sleep', 8 + Math.random() * 10);
    return this.set('idle', 2 + Math.random() * 4);
  }

  update(dt, env) {
    const p = this.p;
    this.u += dt;
    this.timer -= dt;
    const S = env.S;
    const minX = env.W * 0.1;
    const maxX = env.W * 0.9;
    const o = {
      lie: 0, sit: 0, headUp: 0, headTilt: 0, mouth: 0, eye: 'open', jump: 0, rot: 0,
      bob: Math.sin(env.t * 2.2) * 0.35, legAmp: 0, tailSpeed: 3, tailAmp: 0.25, earFlap: 0,
    };
    const u = this.u;

    switch (this.state) {
      case 'idle':
        if (this.timer <= 0) this.next(env);
        break;
      case 'walk': {
        const dx = this.tx - p.x;
        const sp = (this.fast ? 62 : 22) * this.def.speed * S;
        if (Math.abs(dx) < 1.5) {
          const then = this.then;
          this.then = null;
          if (then) then();
          else this.set('idle', 1 + Math.random() * 3);
        } else {
          p.dir = Math.sign(dx);
          p.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
          p.legPhase += dt * (this.fast ? 17 : 9) * Math.max(0.8, this.def.speed);
          o.legAmp = this.fast ? 0.7 : 0.5;
          o.bob = Math.abs(Math.sin(p.legPhase)) * (this.fast ? 1.8 : 1);
          o.tailAmp = 0.35;
          o.tailSpeed = 6;
          if (this.fast) {
            o.eye = 'open';
            o.mouth = 0.45;
            o.earFlap = Math.sin(env.t * 16) * 0.2;
          }
        }
        break;
      }
      case 'sit':
        o.sit = 1;
        if (u % 5 > 3.6) o.headTilt = 0.2;
        o.tailAmp = 0.15;
        if (this.timer <= 0) this.next(env);
        break;
      case 'gazeSky':
        o.sit = 1;
        o.headUp = -0.42;
        o.tailAmp = 0.1;
        if (Math.random() < dt * 0.4) this.emit('sparkle', { sky: true });
        if (this.timer <= 0) this.next(env);
        break;
      case 'sniff':
        o.headUp = 0.38 + Math.sin(u * 9) * 0.04;
        p.x = clamp(p.x + p.dir * 5 * S * dt, minX, maxX);
        p.legPhase += dt * 4;
        o.legAmp = 0.22;
        o.tailAmp = 0.3;
        o.tailSpeed = 5;
        if (this.timer <= 0) this.next(env);
        break;
      case 'sleep':
        o.lie = 1;
        o.eye = 'closed';
        o.headUp = 0.12;
        o.bob = Math.sin(env.t * 1.3) * 0.45;
        o.tailAmp = 0.04;
        o.tailSpeed = 1;
        this.fxT -= dt;
        if (this.fxT <= 0) {
          this.fxT = 1.8;
          this.emit('z');
        }
        if (this.timer <= 0) {
          if (env.sleepy && !this.def.nightOwl) this.timer = 30;
          else this.next(env);
        }
        break;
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
          o.eye = env.breath > 0.6 ? 'closed' : 'soft';
          o.headUp = 0.1;
          o.bob = -env.breath * 1.1;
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
            o.mouth = 0;
            o.tailAmp = 0.45;
            o.tailSpeed = 9;
          } else {
            this.step = 1;
            this.u = 0;
            this.emit('drop');
          }
        } else {
          o.sit = 1;
          o.eye = 'soft';
          o.mouth = 0;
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
    p.headUp = approach(p.headUp, o.headUp, 7, dt);
    p.headTilt = approach(p.headTilt, o.headTilt, 8, dt);
    p.mouth = approach(p.mouth, o.mouth, 10, dt);
    p.legAmp = approach(p.legAmp, o.legAmp, 10, dt);
    p.earFlap = approach(p.earFlap, o.earFlap + (env.wind || 0) * Math.sin(env.t * 9) * 0.25, 10, dt);
    p.eye = o.eye;
    p.jump = o.jump;
    p.bob = o.bob;
    p.rot = o.rot;
    p.tail = Math.sin(env.t * o.tailSpeed) * o.tailAmp;
    p.y = env.groundY(p.x);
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
        o.earFlap = Math.sin(env.t * 18) * 0.28;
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
        o.eye = 'soft';
        o.tailAmp = 0.12;
        o.tailSpeed = 2;
        o.bob = Math.sin(u * 1.4) * 0.5;
        if (Math.random() < dt * 1.2) this.emit('sparkle');
        break;
      case 'gaze':
        o.sit = 1;
        o.headUp = -0.42;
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
        o.headUp = 0.4 + Math.sin(u * 10) * 0.05;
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
        o.eye = 'closed';
        o.headUp = 0.12;
        o.bob = Math.sin(u * 1.3) * 0.45;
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
          o.earFlap = Math.sin(u * 40) * 0.4;
          if (Math.random() < dt * 14) this.emit('droplets', { few: true });
        } else {
          o.eye = 'open';
          o.tailAmp = 0.4;
          o.tailSpeed = 10;
        }
        break;
      }
      case 'wag':
        o.jump = u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 5 : 0;
        o.eye = u < 0.7 ? 'open' : 'soft';
        o.mouth = 0;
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
