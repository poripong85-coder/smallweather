// 작은 날씨 · 친구들의 하루 (마음대로 지내는 하루 + 날씨 반응)
// 그리기는 critters.js 가 맡는다. 여기서는 자세(pose)만 정한다.
// 좌표: 오른쪽을 바라보는 모습, 발바닥이 y=0, 몸 길이 약 50 단위.
import { TAU, rng, approach, clamp } from '../util.js';
import { drawCritter } from './critters.js';

export const drawDog = drawCritter;

function jitter(seed) {
  const r = rng('fluff-' + seed);
  return Array.from({ length: 256 }, () => r());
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
    legPhase: 0, legAmp: 0, earFlap: 0, perk: 0, scratch: 0, scrPh: 0, dig: 0, digPh: 0, turn: 0, t: 0,
  };
}

/** 정지 그림(일기, 그림책)용 자세 */
export function staticPose(act, x, y, dir = 1) {
  const p = Object.assign(basePose(), { x, y, dir, face: dir, tail: 0.25, turn: 0.35 });
  switch (act) {
    case 'hop': case 'spin': Object.assign(p, { jump: 8, eye: 'open', mouth: 0.5, tail: 0.5, legAmp: 0.3, legPhase: 1, earFlap: 0.35 }); break;
    case 'zoom': Object.assign(p, { eye: 'open', mouth: 0.6, legAmp: 0.75, legPhase: 1.2, bob: 1.5, earFlap: 0.3 }); break;
    case 'splash': Object.assign(p, { jump: 3, eye: 'open', mouth: 0.4, tail: 0.5, headUp: -0.15, earFlap: 0.2 }); break;
    case 'bask': Object.assign(p, { lie: 1, chin: 0.35, tail: 0.1 }); break;
    case 'gaze': Object.assign(p, { sit: 1, headUp: -0.42, perk: 1 }); break;
    case 'catch': Object.assign(p, { jump: 10, headUp: -0.5, mouth: 0.8, earFlap: 0.4 }); break;
    case 'roll': Object.assign(p, { lie: 1, rot: -0.5, mouth: 0.35 }); break;
    case 'sniff': Object.assign(p, { headUp: 0.4, legAmp: 0.25, legPhase: 0.6 }); break;
    case 'tilt': Object.assign(p, { sit: 0.9, headTilt: 0.26, perk: 1, turn: 0.8 }); break;
    case 'sit': Object.assign(p, { sit: 1, turn: 0.7 }); break;
    case 'sleep': case 'rest': Object.assign(p, { lie: 1, chin: 1, eye: 'closed', tail: 0.05 }); break;
    case 'shake': Object.assign(p, { rot: 0.08, earFlap: 0.5 }); break;
    case 'stretch': Object.assign(p, { bow: 1, tail: 0.6 }); break;
    case 'stand': default: break;
  }
  return p;
}

export class Pup {
  /** 가려는 쪽으로 얼마나 돌아섰는지 (0: 아직 반대쪽, 1: 다 돌아섬). 덜 돌았으면 덜 나아간다. */
  fwd() {
    return clamp(this.p.face * this.p.dir * 1.25 - 0.1);
  }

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
        turn: Math.random() < 0.28 ? 1 : 0,
        until: this.u + 1.2 + Math.random() * 2.4,
      };
    }
    o.headUp = this.look.up;
    o.headTilt = this.look.tilt;
    o.perk = this.look.perk;
    o.turn = this.look.turn;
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
      legAmp: 0, tailSpeed: 3, tailAmp: 0.22, tailUp: 0, earFlap: 0, turn: 0, yaw: null,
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
          // 아직 돌아서는 중이면 제자리에서 발만 옮기며 몸을 돌린다
          p.x += p.dir * Math.min(Math.abs(dx), this.sp * dt * this.fwd());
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
          p.x = clamp(p.x + p.dir * 9 * S * dt * this.fwd(), minX, maxX);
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
          if (ad.a0 == null) ad.a0 = ad.ang = p.face < 0 ? Math.PI : 0;
          ad.ang += dt * 5;
          ad.turns = Math.floor((ad.ang - ad.a0) / Math.PI);
          o.yaw = ad.turns < 2 ? Math.cos(ad.ang) : (ad.a0 ? -1 : 1);
          p.dir = o.yaw >= 0 ? 1 : -1;
          p.x = clamp(p.x + Math.cos(ad.ang) * 9 * S * dt, minX, maxX);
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
          p.x += Math.sign(dx) * Math.min(Math.abs(dx), 40 * S * dt * this.fwd());
          p.legPhase += dt * 11;
          o.legAmp = 0.5;
          o.bob = Math.abs(Math.sin(p.legPhase));
        } else {
          o.lie = 1;
          o.chin = 0.6;
          o.turn = 0.7;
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
            p.x += Math.sign(dx) * Math.min(Math.abs(dx), 34 * S * dt * this.fwd());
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
          o.turn = 1;
          o.eye = this.u < 1.2 ? 'open' : 'soft';
          o.tailAmp = 0.6;
          o.tailSpeed = 18;
          if (this.u > 4.5) this.set('idle', 2);
        }
        break;
      }
      case 'leave': {
        p.dir = 1;
        p.x += 26 * S * dt * this.fwd();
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
    p.blink = this.blinkLeft > 0 && o.eye !== 'closed';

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
    p.turn = approach(p.turn, o.turn, 4, dt);
    p.t += dt;
    // 표정은 짓지 않는다: 눈은 늘 같은 점, 정말 잠들었을 때만 감는다
    const asleep =
      this.state === 'sleep' ||
      (this.state === 'loaf' && this.ad.nap) ||
      (this.state === 'react' && this.act === 'sleep') ||
      (this.state === 'rest' && p.lie > 0.5);
    p.eye = asleep && o.eye === 'closed' ? 'closed' : 'open';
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

    // 돌아서기: 천천히 몸을 돌린다 (그리기에서 정면을 지나 반대쪽으로)
    if (o.yaw != null) p.face = o.yaw;
    else p.face += clamp(p.dir - p.face, -dt * 3.2, dt * 3.2);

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
        p.x = clamp(p.x + p.dir * Math.min(Math.abs(dx), 46 * S * dt * this.fwd()), minX, maxX);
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
        p.x = clamp(p.x + p.dir * 10 * S * dt * this.fwd(), minX, maxX);
        break;
      case 'zoom': {
        if (ad.tx == null) ad.tx = p.dir > 0 ? maxX : minX;
        const dx = ad.tx - p.x;
        if (Math.abs(dx) < 4) ad.tx = ad.tx > env.W / 2 ? minX : maxX;
        p.dir = Math.sign(dx) || p.dir;
        p.x += p.dir * Math.min(Math.abs(dx), 95 * S * dt * (0.8 + lv * 0.15) * this.fwd());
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
          p.x = clamp(p.x + p.dir * 16 * S * dt * this.fwd(), minX, maxX);
          if (Math.random() < dt * 6) this.emit('leafpuff');
        } else {
          o.eye = 'soft';
          o.tailAmp = 0.5;
          o.tailSpeed = 14;
        }
        break;
      case 'sniff':
        o.headUp = 0.4 + Math.sin(u * 22) * 0.025;
        p.x = clamp(p.x + p.dir * 7 * S * dt * this.fwd(), minX, maxX);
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
        o.turn = 0.8;
        o.headTilt = Math.floor(u / 0.9) % 2 ? 0.28 : -0.22;
        o.tailAmp = 0.2;
        break;
      case 'spin': {
        // 제자리에서 몸을 빙그르 돌린다 (옆 → 정면 → 반대 옆 → 뒤)
        ad.ang = (ad.ang ?? (p.face < 0 ? Math.PI : 0)) + dt * 6.5;
        o.yaw = Math.cos(ad.ang);
        p.dir = o.yaw >= 0 ? 1 : -1;
        o.jump = Math.abs(Math.sin(u * 6.5)) * 2.5;
        p.legPhase += dt * 12;
        o.legAmp = 0.3;
        o.eye = 'open';
        o.mouth = 0.4;
        o.tailAmp = 0.6;
        o.tailSpeed = 20;
        break;
      }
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
        o.turn = 1;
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
