// 작은 날씨 · 살아 있는 장면 (애니메이션 루프, 입력, 정지 그림)
import { TAU, rng, clamp, approach, mix, rgba } from '../util.js';
import { PAL, skyAt, celestial, geo, drawSky, drawLand, gardenSpot, drawGardenItem, drawPresent } from './landscape.js';
import { Weather } from './weather.js';
import { Pup, drawDog, drawButterfly, staticPose, basePose } from './dog.js';
import { dogById } from '../data/dogs.js';

const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

/* ---------- 종이 결 ---------- */
let grainCv = null;
function grain() {
  if (grainCv) return grainCv;
  grainCv = document.createElement('canvas');
  grainCv.width = grainCv.height = 160;
  const g = grainCv.getContext('2d');
  const img = g.createImageData(160, 160);
  const r = rng('grain');
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() < 0.5 ? 255 : 60;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.floor(r() * 22);
  }
  g.putImageData(img, 0, 0);
  return grainCv;
}

/* ---------- 구름 ---------- */
function cloudSprite(w, h, seed) {
  const c = document.createElement('canvas');
  const d = DPR();
  c.width = Math.ceil(w * d);
  c.height = Math.ceil(h * d);
  const g = c.getContext('2d');
  g.scale(d, d);
  const r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const x = w * (0.15 + r() * 0.7);
    const y = h * (0.45 + r() * 0.25);
    const rad = h * (0.22 + r() * 0.28);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.75)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
  return c;
}

function tuftsFor(W, H, season) {
  const r = rng('tuft' + season + Math.round(W));
  const n = Math.round(W / 26);
  const pal = PAL[season];
  const col = season === 'winter' ? '#c9ccb9' : mix(pal.meadowB, pal.grass, 0.55);
  const list = [];
  for (let i = 0; i < n; i++) {
    const x = (i + r() * 0.8) * (W / n);
    const blades = [];
    const k = season === 'winter' ? 0.6 : 1;
    const bn = 3 + Math.floor(r() * 3);
    for (let b = 0; b < bn; b++) blades.push({ a: (r() - 0.5) * 0.9, h: H * (0.03 + r() * 0.035) * k, w: 1.2 + r() * 1.2 });
    list.push({ x, blades, col: r() < 0.5 ? col : mix(col, '#ffffff', 0.12), ph: r() * TAU });
  }
  return list;
}

/* ---------------------------------------------------------- */

export class Scene {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'scene-canvas';
    this.canvas.setAttribute('role', 'img');
    this.ctx = this.canvas.getContext('2d');
    this.weather = new Weather('live');
    this.fx = [];
    this.on = {};
    this.world = { season: 'spring', hour: 12, theme: 'meadow', garden: {} };
    this.dog = null;
    this.t = 0;
    this.running = false;
    this.restLv = 0;
    this.resting = false;
    this.restT = 0;
    this.puddle = { x: 0, a: 0, target: 0 };
    this.presentItem = null;
    this.pinA = 0;
    this.clouds = [];
    this.calm = false;
    this.loop = this.loop.bind(this);
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
  }

  mount(el) {
    el.prepend(this.canvas);
    this.ro.disconnect();
    this.ro.observe(el);
    this.resize();
    this.start();
  }

  unmount() {
    this.stop();
    this.ro.disconnect();
    this.canvas.remove();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
  }

  setCalm(v) {
    this.calm = !!v;
    this.weather.calm = this.calm;
  }

  setDog(id) {
    if (!id) {
      this.dog = null;
      return;
    }
    const def = dogById(id);
    if (this.dog && this.dog.def.id === def.id) return;
    this.dog = new Pup(def);
    this.dog.placed = false;
  }

  setWorld(w) {
    const prev = this.world;
    const next = { ...prev, ...w };
    const changed =
      next.season !== prev.season ||
      next.theme !== prev.theme ||
      JSON.stringify(next.garden) !== JSON.stringify(prev.garden) ||
      Math.abs(next.hour - prev.hour) > 0.08;
    this.world = next;
    if (changed || !this.landCv) this.rebuild();
  }

  resize() {
    const r = this.canvas.parentElement?.getBoundingClientRect();
    if (!r || r.width < 10 || r.height < 10) return;
    const W = Math.round(r.width);
    const H = Math.round(r.height);
    if (W === this.W && H === this.H && this.landCv) return;
    this.W = W;
    this.H = H;
    const d = DPR();
    this.canvas.width = Math.round(W * d);
    this.canvas.height = Math.round(H * d);
    this.G = geo(W, H, this.world.theme);
    this.S = clamp((Math.min(W, H * 0.9) * 0.23) / 56, 0.85, 2);
    this.clouds = [0, 1, 2].map((i) => ({
      img: cloudSprite(W * 0.55, H * 0.13, 'cloud' + i),
      w: W * 0.55,
      h: H * 0.13,
      x: (i * W) / 2.4 - W * 0.2,
      y: H * (0.03 + i * 0.075),
      v: 2.5 + i * 1.6,
    }));
    this.tufts = tuftsFor(W, H, this.world.season);
    this.rebuild();
    if (this.dog && !this.dog.placed) {
      const x = W * 0.48;
      this.dog.place(x, this.G.groundY(x));
    } else if (this.dog) {
      this.dog.p.x = clamp(this.dog.p.x, W * 0.1, W * 0.9);
    }
  }

  rebuild() {
    if (!this.W) return;
    const { W, H } = this;
    const d = DPR();
    const w = this.world;
    this.G = geo(W, H, w.theme);
    this.sky = skyAt(w.season, w.hour);
    this.cel = celestial(w.hour, W, H);
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * d);
      c.height = Math.round(H * d);
      const g = c.getContext('2d');
      g.scale(d, d);
      return [c, g];
    };
    const [sc, sg] = mk();
    drawSky(sg, W, H, this.sky, this.cel, w.season);
    const [lc, lg] = mk();
    drawLand(lg, W, H, { season: w.season, theme: w.theme, garden: w.garden });
    if (this.sky.ta > 0.01) {
      lg.globalCompositeOperation = 'source-atop';
      lg.fillStyle = rgba(this.sky.tint, this.sky.ta);
      lg.fillRect(0, 0, W, H);
      lg.globalCompositeOperation = 'source-over';
    }
    this.skyCv = sc;
    this.landCv = lc;
    this.tufts = tuftsFor(W, H, w.season);
    this.grainPat = this.ctx.createPattern(grain(), 'repeat');
  }

  env(dt) {
    const w = this.world;
    const nightLv = this.sky ? this.sky.stars : 0;
    return {
      W: this.W,
      H: this.H,
      t: this.t,
      dt,
      S: this.S,
      season: w.season,
      nightLv,
      night: nightLv > 0.6,
      sleepy: w.hour < 5.5 || w.hour >= 22,
      wind: this.weather.level('wind'),
      breath: this.breath || 0,
      groundY: this.G.groundY,
      meadowTop: this.G.meadowTop,
      bushTop: this.G.bushTop,
      hillTop: this.G.hillTop,
      landTop: this.G.landTop,
      cel: this.cel,
    };
  }

  /* ---------- 날씨와 강아지 ---------- */
  gift(kind, reaction) {
    this.weather.start(kind, 16);
    if (kind === 'drizzle' && this.dog) {
      this.puddle.x = clamp(this.dog.p.x, this.W * 0.2, this.W * 0.8);
      this.puddle.target = 1;
    }
    if (this.dog && reaction) {
      const dog = this.dog;
      if (this.resting) this.endRest(true);
      setTimeout(() => {
        if (reaction.act === 'splash') {
          this.puddle.x = dog.p.x;
          this.puddle.target = 1;
        }
        dog.react(reaction.act, reaction.lv);
      }, 700);
    }
  }

  startRest() {
    if (!this.dog || this.resting) return;
    this.resting = true;
    this.restT = 0;
    this.dog.rest(this.W * 0.5);
    this.weather.stopAll();
  }

  endRest(silent = false) {
    if (!this.resting) return;
    this.resting = false;
    const secs = this.restT;
    if (this.dog) this.dog.set('idle', 2);
    if (!silent) this.on.restEnd?.(secs);
  }

  bringPresent(item) {
    if (!this.dog) return;
    this.pendingPresent = item;
    this.dog.present(this.W * 0.5);
  }

  showPresent(item) {
    if (!item || !this.W) return;
    const x = this.W * 0.56;
    this.presentItem = { id: item, x, y: this.G.groundY(x) + this.H * 0.02 };
  }

  farewell() {
    if (this.dog) this.dog.leave(this.W);
  }

  /* ---------- 입력 ---------- */
  bindInput() {
    const c = this.canvas;
    let down = null;
    let holdTimer = null;
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    c.addEventListener('pointerdown', (e) => {
      const p = pos(e);
      down = { ...p, t: performance.now(), onDog: this.dog && this.dog.hit(p.x, p.y, this.S) };
      clearTimeout(holdTimer);
      if (this.resting) return;
      if (down.onDog && !this.noRest) {
        holdTimer = setTimeout(() => {
          if (!down) return;
          down.held = true;
          this.startRest();
          this.on.rest?.();
        }, 650);
      }
    });
    const up = (e) => {
      clearTimeout(holdTimer);
      if (!down) return;
      const d = down;
      down = null;
      if (d.held) return;
      const p = pos(e);
      if (Math.hypot(p.x - d.x, p.y - d.y) > 24) return;
      if (this.resting) {
        this.endRest();
        return;
      }
      if (!this.dog || this.dog.state === 'leave') return;
      if (d.onDog) {
        this.dog.pet();
        this.on.pet?.();
      } else if (p.y > this.G.meadowTop(p.x)) {
        const tx = clamp(p.x, this.W * 0.1, this.W * 0.9);
        this.fx.push({ type: 'tap', x: p.x, y: p.y, t: 0, max: 0.7 });
        if (this.dog.state !== 'react' && this.dog.state !== 'present') {
          this.dog.walkTo(tx, true, () => this.dog.react('wag', 2));
          this.on.come?.();
        }
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', () => {
      clearTimeout(holdTimer);
      down = null;
    });
    c.addEventListener('pointerleave', () => clearTimeout(holdTimer));
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ---------- 루프 ---------- */
  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.W && this.landCv) {
      this.update(dt);
      this.draw();
    }
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    this.t += dt;
    const env = this.env(dt);
    // 쉼: 4초 들이쉬고 6초 내쉬기
    if (this.resting) {
      this.restT += dt;
      const ph = this.restT % 10;
      this.breath = ph < 4 ? Math.sin((ph / 4) * Math.PI / 2) : Math.cos(((ph - 4) / 6) * Math.PI / 2);
    } else this.breath = approach(this.breath || 0, 0, 2, dt);
    this.restLv = approach(this.restLv, this.resting ? 1 : 0, 1.5, dt);
    env.breath = this.breath;
    this.weather.update(dt, env);
    if (this.dog) {
      const dog = this.dog;
      if (!dog.placed) dog.place(this.W * 0.48, this.G.groundY(this.W * 0.48));
      dog.update(dt, env);
      for (const ev of dog.events.splice(0)) this.handleDogEvent(ev);
    }
    // 웅덩이
    const pz = this.puddle;
    if (this.weather.level('drizzle') < 0.05 && !(this.dog && this.dog.act === 'splash' && this.dog.state === 'react')) pz.target = 0;
    pz.a = approach(pz.a, pz.target, pz.target ? 1.5 : 0.25, dt);
    // 바람개비
    this.pinA += dt * (0.5 + env.wind * 12);
    // 효과
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      if (f.vx) f.x += f.vx * dt;
      if (f.vy) f.y += f.vy * dt;
      if (f.g) f.vy += f.g * dt;
      if (f.t > f.max) this.fx.splice(i, 1);
    }
    // 구름
    for (const c of this.clouds) {
      c.x += c.v * dt * (1 + env.wind * 8);
      if (c.x > this.W + 20) c.x = -c.w - 20;
    }
  }

  handleDogEvent(ev) {
    const d = this.dog;
    const S = this.S;
    const hx = d.p.x + d.p.dir * 20 * S;
    const hy = d.p.y - (36 + d.p.jump) * S;
    const r = Math.random;
    switch (ev.type) {
      case 'hearts':
        for (let i = 0; i < 3; i++) this.fx.push({ type: 'heart', x: hx + (r() - 0.5) * 14, y: hy - i * 6, vx: (r() - 0.5) * 10, vy: -18 - r() * 10, t: -i * 0.15, max: 1.6, s: 3 + r() * 1.5 });
        break;
      case 'z':
        this.fx.push({ type: 'z', x: d.p.x + d.p.dir * 14 * S, y: d.p.y - 26 * S, vx: 6 * d.p.dir, vy: -10, t: 0, max: 2.2, s: 9 + r() * 3 });
        break;
      case 'sparkle':
        this.fx.push({ type: 'sparkle', x: ev.sky ? d.p.x + (r() - 0.3) * 60 * S : d.p.x + (r() - 0.5) * 40 * S, y: ev.sky ? d.p.y - (70 + r() * 40) * S : d.p.y - (20 + r() * 26) * S, vy: -6, t: 0, max: 1.2, s: 2.5 + r() * 2 });
        break;
      case 'droplets': {
        const n = ev.few ? 2 : 6;
        for (let i = 0; i < n; i++) this.fx.push({ type: 'drop', x: d.p.x + (r() - 0.5) * 30 * S, y: d.p.y - 2 - r() * (ev.few ? 20 : 3) * S, vx: (r() - 0.5) * 60, vy: -40 - r() * 50, g: 260, t: 0, max: 0.6, s: 1 + r() * 1.2 });
        break;
      }
      case 'dirt': {
        const snow = this.world.season === 'winter';
        const x = d.p.x + d.p.dir * 14 * S;
        this.fx.push({ type: 'dirt', x, y: d.p.y - 1, vx: -d.p.dir * (30 + r() * 55), vy: -45 - r() * 45, g: 280, t: 0, max: 0.7, s: (0.9 + r() * 1.1) * S, col: snow ? '#f3f6f8' : ['#8a6a48', '#a5835a', '#6f5a3e'][Math.floor(r() * 3)] });
        break;
      }
      case 'leafpuff':
        this.fx.push({ type: 'leaf', x: d.p.x + (r() - 0.5) * 30 * S, y: d.p.y - 4, vx: (r() - 0.5) * 50, vy: -50 - r() * 30, g: 120, t: 0, max: 0.9, s: 2.5 + r(), rot: r() * TAU, col: ['#d9944c', '#c9703f', '#e2b24f'][Math.floor(r() * 3)] });
        break;
      case 'drop':
        if (this.pendingPresent) {
          const x = d.p.x + d.p.dir * 26 * S;
          this.presentItem = { id: this.pendingPresent, x, y: this.G.groundY(x) + 3 };
          this.pendingPresent = null;
          for (let i = 0; i < 4; i++) this.fx.push({ type: 'sparkle', x: x + (r() - 0.5) * 20, y: this.presentItem.y - 8 - r() * 12, vy: -8, t: 0, max: 1.3, s: 2 + r() * 2 });
          this.on.present?.();
        }
        break;
      case 'actEnd':
        this.on.actEnd?.(ev.act);
        break;
      case 'gone':
        this.on.gone?.();
        break;
    }
  }

  draw() {
    const { ctx, W, H } = this;
    const d = DPR();
    const env = this.env(0);
    env.breath = this.breath;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.drawImage(this.skyCv, 0, 0, W, H);
    // 구름
    const night = env.nightLv;
    const dr = this.weather.level('drizzle');
    ctx.globalAlpha = (0.65 - night * 0.45) * (1 + dr * 0.4);
    for (const c of this.clouds) ctx.drawImage(c.img, c.x, c.y, c.w, c.h);
    ctx.globalAlpha = 1;
    this.weather.drawSky(ctx, env);
    ctx.drawImage(this.landCv, 0, 0, W, H);
    this.weather.drawOver(ctx, env);
    this.drawGround(ctx, env);
    if (this.dog) {
      drawDog(ctx, this.dog.L, this.dog.J, this.dog.p, this.S);
      if (this.dog.bf) drawButterfly(ctx, this.dog.bf);
      if (this.dog.bfAway) {
        ctx.globalAlpha = clamp(1.5 - this.dog.bfAway.t * 0.5);
        drawButterfly(ctx, this.dog.bfAway);
        ctx.globalAlpha = 1;
      }
    }
    this.drawFx(ctx);
    this.drawTufts(ctx, env);
    this.weather.drawFront(ctx, env);
    if (this.restLv > 0.01) {
      const g = ctx.createRadialGradient(W / 2, H * 0.7, H * 0.1, W / 2, H * 0.6, H * 0.9);
      g.addColorStop(0, 'rgba(20,24,40,0)');
      g.addColorStop(1, `rgba(20,24,40,${0.32 * this.restLv})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = this.grainPat;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  drawGround(ctx, env) {
    const { W, H } = this;
    const gd = this.world.garden || {};
    // 웅덩이
    if (this.puddle.a > 0.01) {
      const x = this.puddle.x;
      const y = this.G.groundY(x) + 2;
      const a = this.puddle.a;
      const rx = 34 * this.S;
      ctx.fillStyle = `rgba(150,182,198,${0.6 * a})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, rx * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(230,240,245,${0.45 * a})`;
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.35, y - rx * 0.04, rx * 0.35, rx * 0.05, 0, 0, TAU);
      ctx.fill();
      const ring = (this.t * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * a * (1 - ring)})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(x + rx * 0.3, y, rx * 0.15 + ring * rx * 0.4, (rx * 0.15 + ring * rx * 0.4) * 0.22, 0, 0, TAU);
      ctx.stroke();
    }
    // 등불
    if (gd.lantern && env.nightLv > 0.25) {
      const sp = gardenSpot('lantern', W, H, this.G);
      const s = Math.min(W, H * 0.85) * sp.k;
      const lx = sp.x;
      const ly = sp.y - s * 1.4;
      const a = env.nightLv * (0.85 + 0.15 * Math.sin(this.t * 2.3));
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 3.4);
      g.addColorStop(0, `rgba(255,226,150,${0.55 * a})`);
      g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - s * 3.4, ly - s * 3.4, s * 6.8, s * 6.8);
      ctx.fillStyle = `rgba(255,236,170,${a})`;
      ctx.fillRect(lx - s * 0.15, ly - s * 0.13, s * 0.3, s * 0.26);
    }
    // 바람개비
    if (gd.pinwheel) {
      const sp = gardenSpot('pinwheel', W, H, this.G);
      drawGardenItem(ctx, 'pinwheel', sp.x, sp.y, Math.min(W, H * 0.85) * sp.k, this.world.season, this.pinA);
    }
    if (this.presentItem) drawPresent(ctx, this.presentItem.id, this.presentItem.x, this.presentItem.y, this.S * 1.25);
  }

  drawTufts(ctx, env) {
    const { H } = this;
    ctx.lineCap = 'round';
    for (let i = 0; i < this.tufts.length; i++) {
      const tf = this.tufts[i];
      const sway = Math.sin(this.t * 1.3 + tf.ph) * 0.05 + env.wind * (0.35 + 0.12 * Math.sin(this.t * 5 + tf.ph));
      ctx.strokeStyle = tf.col;
      for (const b of tf.blades) {
        const a = b.a + sway;
        ctx.lineWidth = b.w;
        ctx.beginPath();
        ctx.moveTo(tf.x, H + 2);
        ctx.quadraticCurveTo(tf.x + Math.sin(a) * b.h * 0.4, H + 2 - b.h * 0.6, tf.x + Math.sin(a) * b.h, H + 2 - Math.cos(a) * b.h);
        ctx.stroke();
      }
    }
  }

  drawFx(ctx) {
    for (const f of this.fx) {
      if (f.t < 0) continue;
      const k = f.t / f.max;
      const a = 1 - k;
      switch (f.type) {
        case 'heart': {
          const s = f.s;
          ctx.fillStyle = `rgba(240,150,150,${a})`;
          ctx.beginPath();
          ctx.moveTo(f.x, f.y + s * 0.9);
          ctx.bezierCurveTo(f.x - s * 1.6, f.y - s * 0.2, f.x - s * 0.7, f.y - s * 1.4, f.x, f.y - s * 0.4);
          ctx.bezierCurveTo(f.x + s * 0.7, f.y - s * 1.4, f.x + s * 1.6, f.y - s * 0.2, f.x, f.y + s * 0.9);
          ctx.fill();
          break;
        }
        case 'z':
          ctx.fillStyle = `rgba(110,124,104,${a * 0.85})`;
          ctx.font = `${f.s}px "Gowun Dodum", sans-serif`;
          ctx.fillText('z', f.x, f.y);
          break;
        case 'sparkle': {
          const s = f.s * Math.sin(k * Math.PI);
          ctx.fillStyle = `rgba(255,244,190,${a})`;
          ctx.beginPath();
          ctx.moveTo(f.x, f.y - s * 2);
          ctx.quadraticCurveTo(f.x, f.y, f.x + s * 2, f.y);
          ctx.quadraticCurveTo(f.x, f.y, f.x, f.y + s * 2);
          ctx.quadraticCurveTo(f.x, f.y, f.x - s * 2, f.y);
          ctx.quadraticCurveTo(f.x, f.y, f.x, f.y - s * 2);
          ctx.fill();
          break;
        }
        case 'drop':
          ctx.fillStyle = `rgba(225,240,248,${a})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.s, 0, TAU);
          ctx.fill();
          break;
        case 'dirt':
          ctx.globalAlpha = a;
          ctx.fillStyle = f.col;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.s, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        case 'leaf':
          this.weather.leafShape(ctx, f.x, f.y, f.s, f.rot + f.t * 6, f.col, a);
          break;
        case 'tap':
          ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, 4 + k * 14, (4 + k * 14) * 0.4, 0, 0, TAU);
          ctx.stroke();
          break;
      }
    }
  }
}

/* ---------------------------------------------------------- */
/*  정지 그림 (일기, 그림책, 고르기 화면)                       */
/* ---------------------------------------------------------- */
const snapCache = new Map();

export function snapshot(o) {
  const key = JSON.stringify(o);
  if (snapCache.has(key)) return snapCache.get(key);
  const W = o.w;
  const H = o.h;
  const d = o.dpr || 2;
  const c = document.createElement('canvas');
  c.width = Math.round(W * d);
  c.height = Math.round(H * d);
  const ctx = c.getContext('2d');
  ctx.scale(d, d);
  const season = o.season || 'spring';
  const hour = o.hour ?? 13;
  const sky = skyAt(season, hour);
  const cel = celestial(hour, W, H);
  drawSky(ctx, W, H, sky, cel, season);
  // 구름 두 조각
  const cl = cloudSprite(W * 0.5, H * 0.12, 'snapcloud');
  ctx.globalAlpha = 0.6 - sky.stars * 0.4;
  ctx.drawImage(cl, W * 0.05, H * 0.05, W * 0.5, H * 0.12);
  ctx.drawImage(cl, W * 0.5, H * 0.13, W * 0.4, H * 0.1);
  ctx.globalAlpha = 1;
  const G = geo(W, H, o.theme || 'meadow');
  const wx = new Weather('snap' + (o.seed || ''));
  const env = {
    W, H, t: 3, dt: 0, S: 1, season, nightLv: sky.stars, night: sky.stars > 0.6, wind: o.exp === 'wind' ? 1 : 0,
    groundY: G.groundY, meadowTop: G.meadowTop, bushTop: G.bushTop, hillTop: G.hillTop, landTop: G.landTop, cel,
  };
  if (o.exp) wx.freeze(o.exp, env);
  wx.drawSky(ctx, env);
  // 땅
  const lc = document.createElement('canvas');
  lc.width = c.width;
  lc.height = c.height;
  const lg = lc.getContext('2d');
  lg.scale(d, d);
  drawLand(lg, W, H, { season, theme: o.theme || 'meadow', garden: o.garden || {} });
  if (sky.ta > 0.01) {
    lg.globalCompositeOperation = 'source-atop';
    lg.fillStyle = rgba(sky.tint, sky.ta);
    lg.fillRect(0, 0, W, H);
  }
  ctx.drawImage(lc, 0, 0, W, H);
  wx.drawOver(ctx, env);
  if (o.garden?.pinwheel) {
    const sp = gardenSpot('pinwheel', W, H, G);
    drawGardenItem(ctx, 'pinwheel', sp.x, sp.y, Math.min(W, H * 0.85) * sp.k, season, 0.4);
  }
  if (o.dogId) {
    const def = dogById(o.dogId);
    const S = o.dogScale ?? clamp((Math.min(W, H) * 0.24) / 56, 0.5, 3);
    const x = W * (o.dogX ?? 0.5);
    const y = G.groundY(x);
    if (o.act === 'splash' || o.exp === 'drizzle') {
      const rx = 34 * S;
      ctx.fillStyle = 'rgba(150,182,198,0.6)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, rx, rx * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(x + rx * 0.4, y + 2, rx * 0.3, rx * 0.06, 0, 0, TAU);
      ctx.stroke();
    }
    const pose = staticPose(o.act || 'stand', x, y, o.dir ?? 1);
    const J = new Pup(def).J;
    drawDog(ctx, def.look, J, pose, S);
    if (o.present) drawPresent(ctx, o.present, x + 30 * S, y + 3, S * 1.2);
  }
  // 앞쪽 풀
  const tf = tuftsFor(W, H, season);
  ctx.lineCap = 'round';
  for (const t of tf) {
    ctx.strokeStyle = t.col;
    for (const b of t.blades) {
      ctx.lineWidth = b.w;
      ctx.beginPath();
      ctx.moveTo(t.x, H + 2);
      ctx.quadraticCurveTo(t.x + Math.sin(b.a) * b.h * 0.4, H + 2 - b.h * 0.6, t.x + Math.sin(b.a) * b.h, H + 2 - Math.cos(b.a) * b.h);
      ctx.stroke();
    }
  }
  wx.drawFront(ctx, env);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  const url = c.toDataURL('image/jpeg', 0.88);
  snapCache.set(key, url);
  return url;
}

export { basePose };
