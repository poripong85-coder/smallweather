// 작은 날씨 · 우리의 정원 (장면 + 오늘의 마음 + 날씨 선물)
import { S, commit, today } from '../store.js';
import { dogById, COMMON } from '../data/dogs.js';
import { EXPS, PRESENTS } from '../data/world.js';
import { h, fill, rng, pick, esc } from '../util.js';
import { icon } from '../icons.js';
import { now, dateKey, seasonOf, hourOf, phaseOf, isSleepHour } from '../time.js';
import { ctxFor, noteGift, noteRest, notePresent, daysTogether } from '../diary.js';
import { track } from '../analytics.js';

export function moodLine(dog, d = now()) {
  const def = dogById(dog.id);
  const c = ctxFor(dog);
  const season = seasonOf(d);
  const phase = phaseOf(hourOf(d));
  const r = rng(dog.uid + dateKey(d) + phase);
  let pool = [...def.moods.any, ...def.moods[season], ...def.moods[season]];
  if (phase === 'night' || phase === 'dusk') pool = r() < 0.6 ? def.moods.night : pool;
  if (phase === 'morning' || phase === 'dawn') pool = r() < 0.5 ? def.moods.morning : pool;
  return fill(pick(r, pool), c);
}

export function homeView(app) {
  const scene = app.scene;
  const dog = S.dog;
  const def = dogById(dog.id);
  const c = ctxFor(dog);
  const el = h(`<section class="home">
    <div class="stage">
      <div class="note" aria-live="polite"></div>
      <div class="hint" hidden>${esc(fill('{dog이}', c))}를 톡 건드리거나, 꾹 눌러 곁에 앉아 보세요</div>
      <div class="rest-guide" hidden><p class="rg-main"></p><p class="rg-sub">화면을 톡 누르면 일어나요</p></div>
      <div class="farewell" hidden></div>
    </div>
    <div class="panel">
      <p class="mood" aria-live="polite"></p>
      <p class="days"></p>
      <div class="gifts" role="group" aria-label="날씨 선물하기">
        ${EXPS.map((e) => `<button class="gift" type="button" data-exp="${e.id}" aria-label="${e.ko} 선물하기">${icon(e.id)}<span>${e.ko}</span></button>`).join('')}
      </div>
    </div>
  </section>`);
  const stage = el.querySelector('.stage');
  const moodEl = el.querySelector('.mood');
  const noteEl = el.querySelector('.note');
  const hintEl = el.querySelector('.hint');
  const restEl = el.querySelector('.rest-guide');
  const daysEl = el.querySelector('.days');

  let sayTimer = 0;
  let current = '';
  const idleLine = () => {
    if (scene.dog && scene.dog.state === 'sleep' && isSleepHour(hourOf())) return fill(COMMON.sleeping, c);
    return moodLine(dog);
  };
  const say = (text, hold = 0) => {
    clearTimeout(sayTimer);
    if (text !== current) {
      current = text;
      moodEl.classList.add('fade');
      setTimeout(() => {
        moodEl.textContent = text;
        moodEl.classList.remove('fade');
      }, 220);
    }
    if (hold) sayTimer = setTimeout(() => say(idleLine()), hold);
  };
  let noteTimer = 0;
  const note = (text, ms = 3200) => {
    noteEl.textContent = text;
    noteEl.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => noteEl.classList.remove('show'), ms);
  };
  const dismissHint = () => {
    if (!S.flags.hinted) {
      S.flags.hinted = true;
      commit();
    }
    hintEl.hidden = true;
  };
  const updateDays = () => {
    daysEl.textContent = `함께한 지 ${daysTogether()}일`;
  };

  /* ---------- 장면 연결 ---------- */
  const mountScene = () => {
    scene.setDog(dog.id);
    scene.setCalm(S.prefs.calm);
    scene.setWorld({ season: seasonOf(), hour: hourOf(), theme: S.theme, garden: S.garden });
    scene.mount(stage);
    const d = today();
    if (d.presented && d.presentItem) scene.showPresent(d.presentItem);
    else scene.presentItem = null;
  };

  const maybePresent = () => {
    const d = today();
    if (d.presented || d.presentPending || !scene.dog || scene.resting) return;
    d.presentPending = true;
    setTimeout(() => {
      if (!scene.dog || scene.resting || !el.isConnected) {
        d.presentPending = false;
        return;
      }
      scene.bringPresent(PRESENTS[seasonOf()].id);
      say(fill('{dog이}가 무언가를 물고 총총 다가와요.', c), 8000);
    }, 1800);
  };

  scene.on = {
    pet: () => {
      dismissHint();
      say(fill(pick(Math.random, def.pets), c), 5000);
      track('pet');
    },
    come: () => {
      dismissHint();
      say(fill(pick(Math.random, COMMON.come), c), 4000);
    },
    rest: () => {
      dismissHint();
      restEl.hidden = false;
      el.classList.add('resting');
      say(fill(COMMON.restStart, c));
      track('rest_start');
      restLoop();
    },
    restEnd: (secs) => {
      restEl.hidden = true;
      el.classList.remove('resting');
      say(fill(COMMON.restEnd, c), 9000);
      if (secs > 8) {
        const e = noteRest();
        if (e) note(`일기에 적었어요 · ${e.title}`);
        maybePresent();
      }
      track('rest_end', { secs: Math.round(secs) });
    },
    actEnd: () => {
      const d = today();
      if (d.gifts >= 2) maybePresent();
    },
    present: () => {
      const d = today();
      const pr = PRESENTS[seasonOf()];
      d.presentItem = pr.id;
      d.presentPending = false;
      notePresent();
      say(fill(pr.line, c), 10000);
      note(`일기에 적었어요 · ${fill('{dog이}의 선물', c)}`);
      track('present');
    },
    gone: () => app.farewellDone?.(),
  };

  let restRaf = 0;
  const restMain = restEl.querySelector('.rg-main');
  function restLoop() {
    cancelAnimationFrame(restRaf);
    const tick = () => {
      if (!scene.resting) return;
      const t = scene.restT;
      let txt;
      if (t < 4) txt = fill(COMMON.restStart, c);
      else if (t > 34) txt = '고마워요. 함께 있어 줘서.';
      else txt = (t - 4) % 10 < 4 ? '천천히 들이쉬고' : '길게 내쉬어요';
      if (restMain.textContent !== txt) restMain.textContent = txt;
      restRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- 날씨 선물 ---------- */
  const activeTimers = {};
  el.querySelectorAll('.gift').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (dog.leaving) return;
      const exp = btn.dataset.exp;
      const re = def.reactions[exp];
      dismissHint();
      el.querySelectorAll('.gift').forEach((b) => b.classList.toggle('on', b === btn));
      clearTimeout(activeTimers.t);
      activeTimers.t = setTimeout(() => btn.classList.remove('on'), 16000);
      if (scene.dog && scene.dog.state === 'sleep') scene.dog.set('idle', 0.5);
      scene.gift(exp, re);
      say(fill(re.now, c), 11000);
      const d = today();
      d.gifts += 1;
      if (!d.kinds.includes(exp)) d.kinds.push(exp);
      const e = noteGift(exp);
      if (e) setTimeout(() => note(`일기에 적었어요 · ${e.title}`), 1600);
      track('gift', { exp });
    }),
  );

  /* ---------- 들어올 때 ---------- */
  el.onMount = (info = {}) => {
    mountScene();
    updateDays();
    const sleepy = isSleepHour(hourOf()) && !def.nightOwl;
    if (S.flags.arrive) {
      S.flags.arrive = false;
      commit();
      const W = scene.W || 360;
      scene.dog.place(-30, 0);
      scene.dog.walkTo(W * 0.48, false, () => scene.dog.react('wag', 2));
      say(fill(COMMON.arrive, c), 9000);
      note(dog.history?.length ? '새 집에서의 첫날이에요. 일기에 적어 두었어요.' : '함께한 첫날이에요. 일기 첫 장이 적혔어요.', 4200);
      if (!S.flags.hinted) setTimeout(() => (hintEl.hidden = false), 9000);
    } else if (dog.leaving) {
      say(fill('{dog이}가 새로운 계절로 떠날 준비를 해요.', c));
      setTimeout(() => scene.farewell(), 1200);
    } else if (info.firstToday && !sleepy) {
      setTimeout(() => scene.dog?.react('wag', 2), 500);
      say(fill(pick(Math.random, COMMON.greet), c), 7000);
      if (info.added?.some((e) => e.type === 'own')) note(fill('{dog이}가 혼자 보낸 평화로운 날들이 일기에 적혀 있어요.', c), 4800);
      else if (info.added?.length) note(`일기에 적었어요 · ${info.added.at(-1).title}`, 4000);
    } else {
      if (sleepy && scene.dog && scene.dog.state !== 'sleep') scene.dog.sleepNow();
      say(idleLine());
      if (!S.flags.hinted) setTimeout(() => (hintEl.hidden = false), 2500);
    }
    if (sleepy && !S.flags.arrive && scene.dog && !info.firstToday) scene.dog.sleepNow();
  };

  el.onTick = () => {
    updateDays();
    scene.setWorld({ season: seasonOf(), hour: hourOf() });
  };

  el.onUnmount = () => {
    cancelAnimationFrame(restRaf);
    clearTimeout(sayTimer);
    if (scene.resting) scene.endRest(true);
    scene.unmount();
  };

  el.showFarewell = (days) => {
    const f = el.querySelector('.farewell');
    f.hidden = false;
    f.innerHTML = `<div class="fw-card">
      <p class="fw-title">${esc(fill('{dog이}', c))}가 새로운 계절로 떠났어요.</p>
      <p class="fw-sub">함께한 ${days}일, 고마웠어요.<br>${esc(fill('{dog이}', c))}의 일기는 편지와 함께 새 가족에게 전해져요.</p>
      <button class="btn" type="button">처음 화면으로</button>
    </div>`;
    f.querySelector('button').addEventListener('click', () => app.finishFarewell());
  };

  return el;
}
