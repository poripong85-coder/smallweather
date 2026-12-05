// 작은 날씨 · 선물하는 날씨 (햇살, 보슬비, 바람, 낙엽, 눈, 별빛) + 계절의 잔잔한 기운
import { TAU, rng, clamp, approach } from '../util.js';

const KINDS = ['sun', 'drizzle', 'wind', 'leaf', 'snow', 'star'];
const LEAF_COLS = ['#d9944c', '#c9703f', '#e2b24f', '#b5603a', '#d8a646'];
const PETAL_COLS = ['#fbe3e8', '#ffffff', '#f7d3dc'];

export class Weather {
  constructor(seed = 'w') {
    this.r = rng(seed);
    this.ch = {};
    for (const k of KINDS) this.ch[k] = { I: 0, target: 0, hold: 0, parts: [], t: 0, spawn: 0 };
    this.ambient = [];
    this.snowAcc = 0;
    this.wisps = [];
    this.stars = [];
    this.shoot = null;
    this.calm = false;
  }

  start(kind, dur = 16) {
    for (const k of KINDS) {
      const c = this.ch[k];
      if (k === kind) {
        c.target = 1;
        c.hold = dur;
      } else if (c.target > 0) {
        c.target = 0;
        c.hold = 0;
      }
    }
  }

  stopAll() {
    for (const k of KINDS) {
      this.ch[k].target = 0;
      this.ch[k].hold = 0;
    }
  }

  level(kind) {
    return this.ch[kind].I;
  }

  /** 정지 그림용: 해당 날씨를 화면 가득 채운 상태로 만든다 */
  freeze(kind, env) {
    const c = this.ch[kind];
    c.I = 1;
    c.target = 1;
    const n = { drizzle: 70, snow: 60, leaf: 18, sun: 22, star: 12, wind: 14 }[kind] || 0;
    for (let i = 0; i < n; i++) this.spawn(kind, env, true);
    if (kind === 'snow') this.snowAcc = 0.7;
    if (kind === 'wind') for (let i = 0; i < 5; i++) this.addWisp(env, true);
  }

  ensureStars(env) {
    if (this.stars.length && this.starW === env.W && this.starH === env.H) return;
    const r = rng('stars');
    this.starW = env.W;
    this.starH = env.H;
    this.stars = Array.from({ length: Math.round(env.W * env.H / 2400) + 30 }, () => ({
      x: r() * env.W,
      y: r() * env.H * 0.5,
      s: 0.5 + r() * 1.3,
      ph: r() * TAU,
      sp: 1 + r() * 2.5,
    }));
  }

  addWisp(env, anywhere = false) {
    const r = this.r;
    this.wisps.push({
      x: anywhere ? r() * env.W : -env.W * 0.4,
      y: env.H * (0.15 + r() * 0.75),
      len: env.W * (0.18 + r() * 0.3),
      v: env.W * (0.6 + r() * 0.5),
      curl: (r() - 0.5) * env.H * 0.05,
      w: 0.8 + r() * 1.6,
      a: 0.25 + r() * 0.35,
    });
  }

  spawn(kind, env, anywhere = false) {
    const r = this.r;
    const { W, H } = env;
    const c = this.ch[kind];
    switch (kind) {
      case 'drizzle':
        c.parts.push({ x: r() * W * 1.2 - W * 0.1, y: anywhere ? r() * H : -20 - r() * H * 0.3, l: 8 + r() * 10, v: 420 + r() * 220, a: 0.35 + r() * 0.35 });
        break;
      case 'snow':
        c.parts.push({ x: r() * W, y: anywhere ? r() * H : -8 - r() * 40, s: 0.8 + r() * 2.2, v: 18 + r() * 30, ph: r() * TAU, sw: 8 + r() * 14 });
        break;
      case 'leaf': {
        const landY = env.groundY(r() * W) + (r() - 0.3) * H * 0.12;
        c.parts.push({ x: r() * W, y: anywhere ? r() * landY : -12 - r() * 60, s: 3 + r() * 2.6, v: 26 + r() * 30, ph: r() * TAU, sw: 14 + r() * 18, rot: r() * TAU, vr: (r() - 0.5) * 4, col: LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], landY, landed: 0 });
        break;
      }
      case 'sun':
        c.parts.push({ x: r() * W, y: anywhere ? r() * H : H * (0.4 + r() * 0.6), s: 0.8 + r() * 1.6, v: 6 + r() * 12, ph: r() * TAU, life: anywhere ? r() * 6 : 0, max: 5 + r() * 4 });
        break;
      case 'star': {
        const y = env.bushTop(W / 2) + r() * (H - env.bushTop(W / 2));
        c.parts.push({ x: r() * W, y, bx: 0, by: 0, ph: r() * TAU, sp: 0.4 + r() * 0.8, s: 1 + r() * 1.4 });
        break;
      }
      case 'wind': {
        const season = env.season;
        const type = season === 'autumn' ? 'leaf' : season === 'winter' ? 'powder' : season === 'summer' ? 'seed' : 'petal';
        c.parts.push({ x: anywhere ? r() * W : -10 - r() * 40, y: H * (0.2 + r() * 0.75), v: 120 + r() * 140, ph: r() * TAU, rot: r() * TAU, vr: 3 + r() * 5, s: 2 + r() * 2, type, col: type === 'leaf' ? LEAF_COLS[Math.floor(r() * LEAF_COLS.length)] : PETAL_COLS[Math.floor(r() * PETAL_COLS.length)] });
        break;
      }
    }
  }

  update(dt, env) {
    const k = this.calm ? 0.45 : 1;
    for (const kind of KINDS) {
      const c = this.ch[kind];
      if (c.hold > 0) {
        c.hold -= dt;
        if (c.hold <= 0) c.target = 0;
      }
      c.I = approach(c.I, c.target, c.target > c.I ? 1.2 : 0.6, dt);
      if (c.I < 0.002 && c.target === 0) c.I = 0;
      c.t += dt;
      const want = { drizzle: 110, snow: 90, leaf: 26, sun: 26, star: 16, wind: 18 }[kind] * c.I * k;
      // 새로 뿌리기
      if (c.parts.length < want) {
        c.spawn += dt * want * (kind === 'drizzle' ? 6 : kind === 'wind' ? 1.4 : 0.8);
        while (c.spawn > 1 && c.parts.length < want) {
          c.spawn -= 1;
          this.spawn(kind, env);
        }
      }
      this.move(kind, c, dt, env);
    }
    // 바람 결
    const wI = this.ch.wind.I;
    if (wI > 0.05 && this.wisps.length < 7 * wI && this.r() < dt * 3) this.addWisp(env);
    this.wisps = this.wisps.filter((w) => {
      w.x += w.v * dt;
      return w.x < env.W * 1.4;
    });
    // 쌓이는 눈
    const sI = this.ch.snow.I;
    this.snowAcc = clamp(this.snowAcc + (sI > 0.3 ? dt * 0.05 : -dt * 0.02));
    // 별똥별
    const starLv = Math.max(this.ch.star.I, env.nightLv * 0.5);
    if (!this.shoot && starLv > 0.4 && this.r() < dt * 0.25 * starLv) {
      this.shoot = { x: env.W * (0.2 + this.r() * 0.6), y: env.H * (0.04 + this.r() * 0.18), t: 0 };
    }
    if (this.shoot) {
      this.shoot.t += dt;
      if (this.shoot.t > 0.9) this.shoot = null;
    }
    this.updateAmbient(dt, env);
  }

  move(kind, c, dt, env) {
    const { W, H } = env;
    const t = c.t;
    const parts = c.parts;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      let dead = false;
      switch (kind) {
        case 'drizzle':
          q.y += q.v * dt;
          q.x -= q.v * 0.12 * dt;
          if (q.y > H + 10) {
            dead = true;
            if (c.I > 0.2 && this.r() < 0.5) {
              const rx = this.r() * W;
              const top = env.meadowTop(rx);
              this.ambient.push({ type: 'ripple', x: rx, y: top + this.r() * (H - top), t: 0, max: 0.6 });
            }
          }
          break;
        case 'snow':
          q.y += q.v * dt;
          q.x += Math.sin(t * 1.2 + q.ph) * q.sw * dt;
          if (q.y > H + 6) dead = true;
          break;
        case 'leaf':
          if (q.landed) {
            q.landed += dt;
            if (q.landed > 5) dead = true;
          } else {
            q.y += q.v * dt;
            q.x += Math.sin(t * 1.4 + q.ph) * q.sw * dt + (env.wind || 0) * 60 * dt;
            q.rot += q.vr * dt;
            if (q.y >= q.landY) {
              q.landed = 0.001;
              q.y = q.landY;
            }
          }
          break;
        case 'sun':
          q.y -= q.v * dt;
          q.x += Math.sin(t + q.ph) * 4 * dt;
          q.life += dt;
          if (q.life > q.max) dead = true;
          break;
        case 'star':
          q.bx = Math.sin(t * q.sp + q.ph) * 14;
          q.by = Math.cos(t * q.sp * 0.8 + q.ph) * 8;
          if (c.I === 0) dead = true;
          break;
        case 'wind':
          q.x += q.v * dt;
          q.y += Math.sin(t * 3 + q.ph) * 30 * dt;
          q.rot += q.vr * dt;
          if (q.x > W + 20) dead = true;
          break;
      }
      if (dead || (c.I === 0 && c.target === 0 && kind !== 'leaf')) parts.splice(i, 1);
    }
  }

  updateAmbient(dt, env) {
    const r = this.r;
    const { W, H } = env;
    const amb = this.ambient;
    const calm = this.calm ? 0.4 : 1;
    // 계절의 잔잔한 기운
    if (r() < dt * 0.5 * calm) {
      if (env.season === 'autumn' && amb.filter((a) => a.type === 'leaf').length < 4) {
        amb.push({ type: 'leaf', x: r() * W, y: -10, v: 22 + r() * 14, ph: r() * TAU, rot: r() * TAU, s: 3 + r() * 2, col: LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], land: env.groundY(W / 2) + r() * H * 0.1 });
      } else if (env.season === 'winter' && amb.filter((a) => a.type === 'flake').length < 14) {
        amb.push({ type: 'flake', x: r() * W, y: -6, v: 14 + r() * 14, ph: r() * TAU, s: 0.8 + r() * 1.4 });
      } else if (env.season === 'spring' && amb.filter((a) => a.type === 'petal').length < 4) {
        amb.push({ type: 'petal', x: -10, y: H * (0.2 + r() * 0.5), v: 20 + r() * 20, ph: r() * TAU, rot: 0, s: 2 + r() * 1.4 });
      }
    }
    if (env.season === 'summer' && env.nightLv > 0.5 && amb.filter((a) => a.type === 'firefly').length < 10 * calm) {
      const y = env.bushTop(W / 2) + r() * (H - env.bushTop(W / 2));
      amb.push({ type: 'firefly', x: r() * W, y, ph: r() * TAU, t: 0, max: 8 + r() * 6 });
    }
    for (let i = amb.length - 1; i >= 0; i--) {
      const a = amb[i];
      a.t = (a.t || 0) + dt;
      let dead = false;
      switch (a.type) {
        case 'ripple':
          dead = a.t > a.max;
          break;
        case 'leaf':
          if (a.y < a.land) {
            a.y += a.v * dt;
            a.x += Math.sin(a.t * 1.5 + a.ph) * 16 * dt;
            a.rot += dt * 2;
          } else dead = a.t > 14;
          break;
        case 'flake':
          a.y += a.v * dt;
          a.x += Math.sin(a.t + a.ph) * 8 * dt;
          dead = a.y > H;
          break;
        case 'petal':
          a.x += a.v * dt;
          a.y += Math.sin(a.t * 2 + a.ph) * 14 * dt + 6 * dt;
          a.rot += dt * 3;
          dead = a.x > W + 10;
          break;
        case 'firefly':
          a.x += Math.sin(a.t * 0.7 + a.ph) * 10 * dt;
          a.y += Math.cos(a.t * 0.5 + a.ph) * 6 * dt;
          dead = a.t > a.max;
          break;
      }
      if (dead) amb.splice(i, 1);
    }
  }

  /* ---------- 그리기 ---------- */

  /** 하늘 층 (언덕보다 뒤) */
  drawSky(ctx, env) {
    const { W, H, t } = env;
    this.ensureStars(env);
    const dr = this.ch.drizzle.I;
    const st = this.ch.star.I;
    const nightLv = env.nightLv;
    const dayDark = st * (1 - nightLv);
    if (dr > 0) {
      ctx.fillStyle = `rgba(140,156,172,${0.32 * dr})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (dayDark > 0) {
      ctx.fillStyle = `rgba(26,36,70,${0.62 * dayDark})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.ch.snow.I > 0) {
      ctx.fillStyle = `rgba(232,238,244,${0.18 * this.ch.snow.I})`;
      ctx.fillRect(0, 0, W, H);
    }
    // 별
    const starLv = clamp(nightLv + st) * (1 - dr * 0.85);
    if (starLv > 0.02) {
      for (const s of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        ctx.fillStyle = `rgba(255,250,228,${starLv * tw * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s * (st > 0 ? 1.15 : 1), 0, TAU);
        ctx.fill();
        if (s.s > 1.45) {
          ctx.strokeStyle = `rgba(255,250,228,${starLv * tw * 0.45})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(s.x - s.s * 2.6, s.y);
          ctx.lineTo(s.x + s.s * 2.6, s.y);
          ctx.moveTo(s.x, s.y - s.s * 2.6);
          ctx.lineTo(s.x, s.y + s.s * 2.6);
          ctx.stroke();
        }
      }
    }
    if (this.shoot) {
      const s = this.shoot;
      const k = s.t / 0.9;
      const x = s.x + k * W * 0.25;
      const y = s.y + k * H * 0.08;
      const g = ctx.createLinearGradient(x, y, x - W * 0.12, y - H * 0.04);
      g.addColorStop(0, `rgba(255,252,235,${(1 - k) * 0.9})`);
      g.addColorStop(1, 'rgba(255,252,235,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - W * 0.12, y - H * 0.04);
      ctx.stroke();
    }
  }

  /** 땅 위에 덮이는 빛과 기운 (강아지보다 뒤) */
  drawOver(ctx, env) {
    const { W, H, t } = env;
    const dr = this.ch.drizzle.I;
    const st = this.ch.star.I;
    const sun = this.ch.sun.I;
    const dayDark = st * (1 - env.nightLv);
    const land = () => {
      ctx.beginPath();
      ctx.moveTo(-10, H + 2);
      for (let i = 0; i <= 30; i++) {
        const x = -10 + ((W + 20) * i) / 30;
        ctx.lineTo(x, (env.landTop || env.hillTop)(x));
      }
      ctx.lineTo(W + 10, H + 2);
      ctx.closePath();
    };
    if (dr > 0) {
      ctx.fillStyle = `rgba(110,130,148,${0.14 * dr})`;
      land();
      ctx.fill();
    }
    if (dayDark > 0) {
      ctx.fillStyle = `rgba(26,36,70,${0.46 * dayDark})`;
      land();
      ctx.fill();
    }
    // 쌓인 눈
    if (this.snowAcc > 0.01) {
      ctx.save();
      land();
      const g = ctx.createLinearGradient(0, H * 0.2, 0, H);
      g.addColorStop(0, `rgba(255,255,255,${0.2 * this.snowAcc})`);
      g.addColorStop(1, `rgba(255,255,255,${0.55 * this.snowAcc})`);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    // 햇살
    if (sun > 0) {
      const cx = env.cel.kind === 'sun' ? env.cel.x : W * 0.25;
      const cy = env.cel.kind === 'sun' ? env.cel.y : H * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 1.1);
      g.addColorStop(0, `rgba(255,232,170,${0.2 * sun})`);
      g.addColorStop(0.5, `rgba(255,226,160,${0.07 * sun})`);
      g.addColorStop(1, 'rgba(255,226,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // 빛줄기
      const L = Math.max(W, H) * 1.4;
      for (let i = 0; i < 6; i++) {
        const a = 0.35 + i * 0.22 + Math.sin(t * 0.25 + i) * 0.04;
        const spread = 0.045 + (i % 2) * 0.03;
        const gg = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * L, cy + Math.sin(a) * L);
        gg.addColorStop(0, `rgba(255,240,200,${0.09 * sun})`);
        gg.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - spread) * L, cy + Math.sin(a - spread) * L);
        ctx.lineTo(cx + Math.cos(a + spread) * L, cy + Math.sin(a + spread) * L);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // 물결 (빗방울이 떨어진 자리)
    for (const a of this.ambient) {
      if (a.type !== 'ripple') continue;
      const k = a.t / a.max;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 2 + k * 7, 0.8 + k * 2.2, 0, 0, TAU);
      ctx.stroke();
    }
    // 내려앉은 낙엽
    for (const q of this.ch.leaf.parts) if (q.landed) this.leafShape(ctx, q.x, q.y, q.s, q.rot, q.col, clamp(1 - (q.landed - 3.5) / 1.5));
    for (const a of this.ambient) if (a.type === 'leaf' && a.y >= a.land) this.leafShape(ctx, a.x, a.y, a.s, a.rot, a.col, clamp(1 - (a.t - 10) / 4));
  }

  leafShape(ctx, x, y, s, rot, col, alpha = 1, flip = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(flip, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.9, s, 0);
    ctx.quadraticCurveTo(0, s * 0.9, -s, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,30,0.35)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.lineTo(s * 0.9, 0);
    ctx.stroke();
    ctx.restore();
  }

  /** 맨 앞 (강아지보다 앞) */
  drawFront(ctx, env) {
    const { W, H, t } = env;
    // 바람 결
    for (const w of this.wisps) {
      ctx.strokeStyle = `rgba(255,255,255,${w.a * this.ch.wind.I})`;
      ctx.lineWidth = w.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.bezierCurveTo(w.x + w.len * 0.3, w.y - w.curl, w.x + w.len * 0.7, w.y + w.curl, w.x + w.len, w.y - w.curl * 0.5);
      ctx.stroke();
    }
    // 비
    const dr = this.ch.drizzle;
    if (dr.parts.length) {
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (const q of dr.parts) {
        ctx.strokeStyle = `rgba(255,255,255,${q.a * Math.max(0.3, dr.I)})`;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x + q.l * 0.12, q.y - q.l);
        ctx.stroke();
      }
    }
    // 눈
    for (const q of this.ch.snow.parts) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.s, 0, TAU);
      ctx.fill();
    }
    // 낙엽
    for (const q of this.ch.leaf.parts) if (!q.landed) this.leafShape(ctx, q.x, q.y, q.s, q.rot, q.col, 1, Math.cos(t * 3 + q.ph));
    // 바람에 날리는 것들
    for (const q of this.ch.wind.parts) {
      if (q.type === 'leaf') this.leafShape(ctx, q.x, q.y, q.s + 0.6, q.rot, q.col, 1, Math.cos(q.rot));
      else if (q.type === 'seed') {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 0.6;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot * 0.2);
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.28;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 4, Math.sin(a) * 4);
          ctx.stroke();
        }
        ctx.restore();
      } else if (q.type === 'powder') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.s * 0.6, 0, TAU);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.fillStyle = q.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, q.s, q.s * 0.55 * Math.abs(Math.cos(q.rot)) + 0.4, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    // 햇살 먼지
    for (const q of this.ch.sun.parts) {
      const a = Math.sin((q.life / q.max) * Math.PI) * this.ch.sun.I;
      ctx.fillStyle = `rgba(255,243,196,${0.85 * a})`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.s, 0, TAU);
      ctx.fill();
    }
    // 반딧불이 (별빛)
    const st = this.ch.star.I;
    for (const q of this.ch.star.parts) this.glow(ctx, q.x + q.bx, q.y + q.by, q.s, (0.5 + 0.5 * Math.sin(t * 3 * q.sp + q.ph)) * st);
    // 계절의 기운
    for (const a of this.ambient) {
      if (a.type === 'leaf' && a.y < a.land) this.leafShape(ctx, a.x, a.y, a.s, a.rot, a.col, 0.95, Math.cos(a.t * 3 + a.ph));
      else if (a.type === 'flake') {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.s, 0, TAU);
        ctx.fill();
      } else if (a.type === 'petal') {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rot);
        ctx.fillStyle = 'rgba(251,226,232,0.95)';
        ctx.beginPath();
        ctx.ellipse(0, 0, a.s, a.s * 0.55 * Math.abs(Math.cos(a.rot)) + 0.4, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (a.type === 'firefly') {
        const k = Math.sin((a.t / a.max) * Math.PI);
        this.glow(ctx, a.x, a.y, 1.2, k * (0.5 + 0.5 * Math.sin(a.t * 3 + a.ph)));
      }
    }
  }

  glow(ctx, x, y, s, a) {
    if (a <= 0.01) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 6);
    g.addColorStop(0, `rgba(248,236,150,${0.55 * a})`);
    g.addColorStop(1, 'rgba(248,236,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - s * 6, y - s * 6, s * 12, s * 12);
    ctx.fillStyle = `rgba(255,250,210,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
}

export { KINDS };
