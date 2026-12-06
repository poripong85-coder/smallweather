// 작은 날씨 · 앱 뼈대 (화면 전환, 하루의 시계, 시작)
import { S, commit, today } from './store.js';
import { $, h } from './util.js';
import { icon } from './icons.js';
import { now, headerLine, hourOf, isNightHour, dateKey } from './time.js';
import { Scene } from './scene/scene.js';
import { dailyCheck, daysTogether } from './diary.js';
import { welcomeView, meetView, letterView } from './views/onboarding.js';
import { homeView } from './views/home.js';
import { diaryView } from './views/diary.js';
import { dogView } from './views/dog.js';
import { openGarden, openSettings } from './views/sheets.js';
import { decodeLetter, pendingLetterCode } from './letter.js';
import { dogById } from './data/dogs.js';
import { toast } from './ui.js';
import { track } from './analytics.js';

const SHELL_VIEWS = ['home', 'diary', 'dog'];
const ONB_VIEWS = ['welcome', 'meet'];

const app = {
  scene: new Scene(),
  view: null,
  viewName: null,
  letter: null,
  lastDay: dateKey(),

  go(name) {
    if (location.hash.slice(1) === name) this.route(true);
    else location.hash = name;
  },

  route(force = false) {
    let name = location.hash.slice(1);
    if (this.letter) name = 'letter';
    else if (!S.dog) name = ONB_VIEWS.includes(name) ? name : 'welcome';
    else if (!SHELL_VIEWS.includes(name)) name = 'home';
    if (S.dog?.leaving && name !== 'letter') name = 'home';
    if (!force && name === this.viewName) return;
    this.show(name);
  },

  show(name) {
    const shell = $('#shell');
    const viewEl = $('#view');
    if (this.view?.onUnmount) this.view.onUnmount();
    viewEl.innerHTML = '';
    $('#layer').querySelectorAll('.sheet-back, .book').forEach((n) => n.remove());
    document.body.classList.remove('printing-book');
    let el;
    let info = {};
    const bare = !SHELL_VIEWS.includes(name);
    shell.classList.toggle('bare', bare);
    if (name === 'letter') el = letterView(this, this.letter);
    else if (name === 'welcome') el = welcomeView(this);
    else if (name === 'meet') el = meetView(this);
    else {
      info = dailyCheck();
      if (info.firstToday) track('visit_day', { days: daysTogether() });
      if (name === 'home') el = homeView(this);
      else if (name === 'diary') el = diaryView(this);
      else el = dogView(this);
    }
    el.classList.add('view-enter');
    viewEl.append(el);
    requestAnimationFrame(() => el.classList.remove('view-enter'));
    this.view = el;
    this.viewName = name;
    $$tabs(name);
    this.tick();
    el.onMount?.(info);
    viewEl.scrollTop = 0;
  },

  refreshWorld() {
    this.scene.setWorld({ theme: S.theme, garden: { ...S.garden } });
  },

  showLetter(obj) {
    this.letter = obj;
    this.route(true);
  },

  farewellDone() {
    const past = S.past.at(-1);
    this.view?.showFarewell?.(past?.days ?? daysTogether());
  },

  finishFarewell() {
    S.dog = null;
    S.lastVisit = null;
    commit();
    this.go('welcome');
  },

  tick() {
    const d = now();
    $('#date').textContent = headerLine(d);
    document.documentElement.classList.toggle('night', isNightHour(hourOf(d)) && SHELL_VIEWS.includes(this.viewName));
    if (dateKey(d) !== this.lastDay) {
      this.lastDay = dateKey(d);
      if (S.dog && this.viewName === 'home') this.route(true);
    }
    this.view?.onTick?.();
  },
};

function $$tabs(name) {
  // 세 번째 탭은 함께 사는 친구의 종류로 불러요 (나의 고양이, 나의 아기곰…)
  const mine = document.querySelector('.tab[data-view="dog"] span');
  if (mine) mine.textContent = S.dog ? `나의 ${dogById(S.dog.id).species}` : '나의 친구';
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.dataset.view === name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
}

function buildShell() {
  const root = $('#app');
  root.innerHTML = '';
  root.append(
    h(`<div class="shell" id="shell">
      <header class="top">
        <p class="top-date" id="date"></p>
        <div class="top-actions">
          <button class="icon-btn" type="button" id="btn-garden" aria-label="정원 가꾸기">${icon('sprout')}</button>
          <button class="icon-btn" type="button" id="btn-settings" aria-label="설정">${icon('gear')}</button>
        </div>
      </header>
      <main class="view" id="view"></main>
      <nav class="tabs" aria-label="작은 날씨">
        <a class="tab" href="#home" data-view="home">${icon('home')}<span>우리의 정원</span></a>
        <a class="tab" href="#diary" data-view="diary">${icon('book')}<span>계절 일기</span></a>
        <a class="tab" href="#dog" data-view="dog">${icon('heart')}<span>나의 친구</span></a>
      </nav>
      <div id="layer"></div>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    </div>`),
  );
  $('#btn-garden').addEventListener('click', () => openGarden(app));
  $('#btn-settings').addEventListener('click', () => openSettings(app));
}

async function boot() {
  buildShell();
  const code = pendingLetterCode();
  if (code) {
    try {
      app.letter = await decodeLetter(code);
    } catch (e) {
      toast('편지를 열지 못했어요. 링크를 다시 확인해 주세요.', 4000);
    }
  }
  window.addEventListener('hashchange', () => app.route());
  app.route(true);
  setInterval(() => app.tick(), 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) app.scene.stop();
    else {
      app.tick();
      if (app.viewName === 'home') app.scene.start();
    }
  });
  window.smallweather = Object.assign(window.smallweather || {}, { app, state: S, today });
}

boot();
