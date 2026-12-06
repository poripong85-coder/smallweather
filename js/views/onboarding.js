// 작은 날씨 · 처음 만나기 (서약 → 아이 고르기 → 입양) 와 편지로 맞이하기
import { S, commit } from '../store.js';
import { DOGS, dogById } from '../data/dogs.js';
import { h, esc, fill, josa, casual, uid } from '../util.js';
import { icon } from '../icons.js';
import { snapshot, Scene } from '../scene/scene.js';
import { dateKey, longDate, dayDiff } from '../time.js';
import { sheet, holdButton, toast } from '../ui.js';
import { noteAdoption } from '../diary.js';
import { decodeLetter, clearLetterParam } from '../letter.js';
import { track } from '../analytics.js';

const PLEDGE = '나는 이 아이를 비교하지 않고,<br>계절을 함께 나누겠습니다.';

// 첫 화면은 시간과 상관없이 언제나 다정한 봄 아침의 들판
const FIRST_WORLD = { season: 'spring', hour: 9.6, theme: 'meadow', garden: { flowers: true } };

/* ---------- 1. 작은 친구를 만나기 전에 ---------- */
export function welcomeView(app) {
  const past = S.past.at(-1);
  const el = h(`<section class="onb">
    <div class="onb-hero live">
      <div class="onb-stage" aria-label="봄 아침 들판에서 하얀 강아지가 놀고 있어요"></div>
      <div class="onb-brand">${icon('cloud')}<span>작은 날씨</span></div>
    </div>
    <div class="onb-body">
      <h1 class="onb-title">작은 친구를 만나기 전에</h1>
      <p class="onb-lead">이곳의 동물 친구들은 수집하는 대상이 아니라,<br>함께 계절을 살아갈 작은 친구입니다.</p>
      ${past ? `<p class="onb-past">${esc(casual(past.name))}는 새로운 계절로 떠났어요. 마음이 준비되면, 새 친구를 만나도 괜찮아요.</p>` : ''}
      <ul class="principles">
        <li><span class="pi">${icon('heart')}</span><div><b>교체보다 함께하기</b><small>한 번 만난 아이와 끝까지 계절을 나눠요.</small></div></li>
        <li><span class="pi">${icon('mug')}</span><div><b>접속보다 다정함</b><small>매일 오지 않아도 괜찮아요. 아이는 자기만의 하루를 살아요.</small></div></li>
        <li><span class="pi">${icon('sprout')}</span><div><b>성장보다 경험하기</b><small>레벨도, 순위도 없어요. 함께 겪은 날씨만 남아요.</small></div></li>
      </ul>
      <div class="pledge-card">
        <span class="pledge-paw">${icon('paw')}</span>
        <h2>반려인 서약</h2>
        <p>${PLEDGE}</p>
      </div>
      <button class="btn wide" data-go-meet type="button">작은 친구 만나러 가기 ${icon('arrow')}</button>
      <button class="link" data-letter type="button">편지를 받았나요? 편지 코드로 아이 맞이하기</button>
    </div>
  </section>`);
  el.querySelector('[data-go-meet]').addEventListener('click', () => app.go('meet'));
  el.querySelector('[data-letter]').addEventListener('click', () => openLetterInput(app));
  // 살아 움직이는 작은 들판: 친구를 톡 누르면 반가워하고, 풀밭을 누르면 다가와요
  const scene = new Scene();
  scene.noRest = true;
  scene.setCalm(S.prefs.calm);
  scene.setDog('monggeul');
  scene.setWorld(FIRST_WORLD);
  el.onMount = () => scene.mount(el.querySelector('.onb-stage'));
  el.onUnmount = () => scene.unmount();
  return el;
}

/* ---------- 2. 오늘 만날 수 있는 아이들 ---------- */
// 저마다 가장 좋아하는 날씨 속에서 처음 만나요
const PORTRAIT = {
  monggeul: ['wind', 'zoom', 'spring'],
  bori: ['sun', 'bask', 'summer'],
  kongi: ['snow', 'gaze', 'winter'],
  bangul: ['drizzle', 'splash', 'spring'],
  boreum: ['star', 'gaze', 'autumn', 19.3],
  tori: ['leaf', 'sit', 'autumn'],
};

export function portrait(id, w = 150, hgt = 116) {
  const [exp, act, season, hour] = PORTRAIT[dogById(id).id] || ['sun', 'sit', 'spring'];
  return snapshot({ w, h: hgt, season, hour: hour ?? 13, exp, act: act === 'roll' ? 'hop' : act, dogId: id, dogX: 0.5, dogScale: (hgt * 0.62) / 56 });
}

export function meetView(app) {
  let chosen = null;
  const el = h(`<section class="onb meet">
    <header class="meet-top">
      <button class="icon-btn" data-back type="button" aria-label="뒤로">${icon('back')}</button>
      <div class="meet-brand">${icon('cloud')}<span>작은 날씨</span></div>
      <span class="icon-btn" aria-hidden="true"></span>
    </header>
    <div class="meet-scroll">
      <h1 class="onb-title">오늘 만날 수 있는 아이들</h1>
      <p class="onb-lead">각자의 계절과 성격을 가진 친구들</p>
      <div class="dog-list" role="radiogroup" aria-label="함께할 아이">
        ${DOGS.map((d) => `
          <button class="dog-card" role="radio" aria-checked="false" data-id="${d.id}" type="button">
            <img alt="" src="${portrait(d.id)}">
            <div class="dc-body">
              <h2>${d.name}<small>${d.species}</small></h2>
              <p>${d.tagline}</p>
              <div class="chips">${d.tags.map(([k, n]) => `<span class="chip">${icon(k)}${n}</span>`).join('')}</div>
              <div class="dc-story">${d.story.map((s) => `<p>${s}</p>`).join('')}</div>
            </div>
          </button>`).join('')}
      </div>
    </div>
    <footer class="meet-foot">
      <p class="fine">${icon('info')} 입양 후에는 다른 아이로 교체할 수 없어요.</p>
      <button class="btn wide" data-adopt type="button" disabled>${icon('paw')}<span>함께할 아이를 골라 주세요</span></button>
    </footer>
  </section>`);
  const btn = el.querySelector('[data-adopt]');
  el.querySelectorAll('.dog-card').forEach((card) =>
    card.addEventListener('click', () => {
      chosen = card.dataset.id;
      el.querySelectorAll('.dog-card').forEach((c) => {
        const on = c === card;
        c.classList.toggle('on', on);
        c.setAttribute('aria-checked', on);
      });
      const def = dogById(chosen);
      btn.disabled = false;
      btn.querySelector('span').textContent = `${def.name} 입양하기`;
      setTimeout(() => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    }),
  );
  el.querySelector('[data-back]').addEventListener('click', () => app.go('welcome'));
  btn.addEventListener('click', () => chosen && openAdopt(app, dogById(chosen)));
  return el;
}

/* ---------- 3. 서약하고 입양하기 ---------- */
function openAdopt(app, def) {
  const body = h(`<div class="adopt">
    <img class="adopt-img" alt="" src="${portrait(def.id, 360, 200)}">
    <h2 class="sheet-title">${josa(def.name, '과/와')} 함께하기 전에</h2>
    <label class="field">
      <span>당신을 뭐라고 부를까요?</span>
      <input type="text" maxlength="12" placeholder="이름이나 별명 (비워 둬도 괜찮아요)" value="${esc(S.owner)}" autocomplete="nickname">
    </label>
    <div class="pledge-card small"><h2>반려인 서약</h2><p>${PLEDGE}</p></div>
    <button class="btn wide hold" type="button"><span class="hold-fill" aria-hidden="true"></span><span class="hold-label">${icon('paw')} 꾹 눌러 서약하기</span></button>
    <p class="fine center">입양 후에는 다른 아이로 바꿀 수 없어요. 사정이 생기면 새로운 반려인을 찾아 줄 수 있어요.</p>
  </div>`);
  const sh = sheet(body, { label: `${def.name} 입양` });
  holdButton(body.querySelector('.hold'), 1400, () => {
    S.owner = body.querySelector('input').value.trim();
    const today = dateKey();
    S.dog = { uid: uid(), id: def.id, name: def.name, adoptedAt: today, homeSince: today, history: [], letters: [], tried: {} };
    S.lastVisit = today;
    S.flags.arrive = true;
    commit();
    noteAdoption();
    track('adopt', { dog: def.id });
    setTimeout(() => {
      sh.close();
      app.go('home');
    }, 450);
  });
}

/* ---------- 편지로 맞이하기 ---------- */
export function openLetterInput(app) {
  const body = h(`<div>
    <h2 class="sheet-title">편지 코드로 아이 맞이하기</h2>
    <p class="sheet-sub">새로운 반려인을 찾던 분에게 받은 편지 링크나 코드를 붙여 넣어 주세요.</p>
    <textarea class="code-box" rows="5" placeholder="편지 링크 또는 코드"></textarea>
    <button class="btn wide" type="button" data-open>${icon('letter')} 편지 열기</button>
  </div>`);
  const sh = sheet(body, { label: '편지 열기' });
  body.querySelector('[data-open]').addEventListener('click', async () => {
    try {
      const obj = await decodeLetter(body.querySelector('textarea').value);
      sh.close();
      app.showLetter(obj);
    } catch (e) {
      toast('편지를 열지 못했어요. 코드를 다시 확인해 주세요.');
    }
  });
}

export function letterView(app, L) {
  const def = dogById(L.d);
  const last = L.h?.at(-1) || {};
  const from = last.o || '이전 반려인';
  const days = last.s && last.u ? dayDiff(last.s, last.u) + 1 : null;
  const letter = L.l?.at(-1);
  const ctx = { dog: L.n, from };
  const el = h(`<section class="onb letter-view">
    <div class="onb-hero"><img alt="" src="${portrait(def.id, 440, 260)}"></div>
    <div class="onb-body">
      <p class="eyebrow">${icon('letter')} 편지가 도착했어요</p>
      <h1 class="onb-title">새 가족을 기다리는 아이가 있어요</h1>
      <p class="onb-lead">${esc(fill('{dog이}', ctx))}는 ${esc(from)}님과 ${days ? `${days}일을` : '오랫동안'} 함께했어요.<br>${esc(def.tagline)}예요.</p>
      ${letter ? `<div class="paper"><p>${esc(letter.t || '').replace(/\n/g, '<br>')}</p><p class="sign">— ${esc(letter.f || from)} 드림</p></div>` : ''}
      ${(L.m || []).length ? `<h2 class="sec-title">${esc(fill('{dog이}', ctx))}의 기억</h2><ul class="memories">${L.m.slice(-4).reverse().map((m) => `<li><span class="chip-date">${longDate(m.d)}</span><b>${esc(m.t)}</b><p>${esc(m.x)}</p></li>`).join('')}</ul>` : ''}
      <div class="letter-act"></div>
    </div>
  </section>`);
  const act = el.querySelector('.letter-act');
  if (S.dog && !S.dog.leaving) {
    act.innerHTML = `<p class="fine center">지금은 ${esc(josa(S.dog.name, '과/와'))} 함께하고 있어요.<br>이 편지는 새로운 반려인을 위한 거예요. 다른 분에게 전해 주세요.</p>
      <button class="btn ghost wide" type="button" data-home>우리 정원으로 돌아가기</button>`;
    act.querySelector('[data-home]').addEventListener('click', () => {
      clearLetterParam();
      app.letter = null;
      app.go('home');
    });
  } else {
    act.innerHTML = `
      <label class="field"><span>당신을 뭐라고 부를까요?</span><input type="text" maxlength="12" placeholder="이름이나 별명 (비워 둬도 괜찮아요)" value="${esc(S.owner)}"></label>
      <div class="pledge-card small"><h2>반려인 서약</h2><p>${PLEDGE}</p></div>
      <button class="btn wide hold" type="button"><span class="hold-fill" aria-hidden="true"></span><span class="hold-label">${icon('paw')} 꾹 눌러 ${esc(fill('{dog이}', ctx))} 맞이하기</span></button>
      <button class="link" type="button" data-skip>지금은 괜찮아요</button>`;
    holdButton(act.querySelector('.hold'), 1400, () => adoptFromLetter(app, L, act.querySelector('input').value.trim()));
    act.querySelector('[data-skip]').addEventListener('click', () => {
      clearLetterParam();
      app.letter = null;
      app.go('welcome');
    });
  }
  return el;
}

function adoptFromLetter(app, L, owner) {
  const today = dateKey();
  S.owner = owner;
  const dogUid = L.g || uid();
  S.dog = { uid: dogUid, id: dogById(L.d).id, name: L.n, adoptedAt: L.a || today, homeSince: today, history: L.h || [], letters: L.l || [], tried: L.tr || {} };
  const seen = new Set(S.diary.filter((e) => e.uid === dogUid).map((e) => e.date + e.title));
  (L.m || []).forEach((m, i) => {
    if (seen.has(m.d + m.t)) return;
    S.diary.push({ id: uid(), uid: dogUid, date: m.d, at: `${m.d}T12:00`, season: m.s || 'spring', hour: m.h ?? 13, theme: 'meadow', type: m.k || 'own', exp: m.e || null, act: m.a || 'sit', title: m.t, text: m.x, key: `inherited:${m.d}:${i}`, inherited: true });
  });
  S.lastVisit = today;
  S.flags.arrive = true;
  commit();
  noteAdoption(true, L.h?.at(-1)?.o);
  track('rehome_receive', { dog: L.d });
  clearLetterParam();
  app.letter = null;
  setTimeout(() => app.go('home'), 400);
}
