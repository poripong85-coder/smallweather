// 작은 날씨 · 나의 친구 (프로필, 이야기, 편지, 재입양)
import { S, commit } from '../store.js';
import { dogById, LOVE_WORD } from '../data/dogs.js';
import { EXPS } from '../data/world.js';
import { h, esc, fill, josa } from '../util.js';
import { icon } from '../icons.js';
import { snapshot } from '../scene/scene.js';
import { longDate, dateKey, seasonOf, hourOf } from '../time.js';
import { ctxFor, daysTogether, bookPages } from '../diary.js';
import { sheet, holdButton, copyText, toast } from '../ui.js';
import { encodeLetter, letterLink } from '../letter.js';
import { track } from '../analytics.js';
import { openGarden } from './sheets.js';

export function dogView(app) {
  const dog = S.dog;
  const def = dogById(dog.id);
  const c = ctxFor(dog);
  const nick = fill('{dog이}', c);
  const tried = dog.tried || {};
  const hero = snapshot({ w: 440, h: 250, season: seasonOf(), hour: hourOf(), theme: S.theme, garden: S.garden, dogId: dog.id, act: 'sit', dogX: 0.5, dogScale: 1.55 });
  const prev = dog.history || [];
  const el = h(`<section class="page mydog">
    <div class="page-hero tall"><img alt="${esc(dog.name)}의 모습" src="${hero}"></div>
    <h1 class="page-title">${esc(dog.name)}</h1>
    <p class="page-kind">${esc(def.species)}</p>
    <p class="page-sub">${esc(def.tagline)}</p>
    <div class="chips center">${def.tags.map(([k, n]) => `<span class="chip">${icon(k)}${n}</span>`).join('')}</div>

    <dl class="facts">
      <div><dt>함께한 날</dt><dd>${daysTogether()}일</dd></div>
      <div><dt>${prev.length ? '우리 집에 온 날' : '처음 만난 날'}</dt><dd>${longDate(dog.homeSince)}</dd></div>
      <div class="wide"><dt>좋아하는 일</dt><dd>${esc(def.habit)}</dd></div>
    </dl>

    <h2 class="sec-title">${esc(dog.name)}의 이야기</h2>
    <div class="story">${def.story.map((s) => `<p>${esc(s)}</p>`).join('')}</div>

    ${dog.letters?.length ? `
      <h2 class="sec-title">${esc(nick)}가 품고 온 편지</h2>
      ${dog.letters.slice().reverse().map((l) => `<div class="paper"><p>${esc(l.t).replace(/\n/g, '<br>')}</p><p class="sign">— ${esc(l.f)} 드림 · ${longDate(l.at)}</p></div>`).join('')}` : ''}

    <h2 class="sec-title">함께 알아 가는 마음</h2>
    <p class="sec-sub">날씨를 함께 겪을 때마다 ${esc(nick)}의 마음을 조금씩 알게 돼요.</p>
    <ul class="hearts">
      ${EXPS.map((e) => {
        const lv = def.reactions[e.id].lv;
        const known = tried[e.id] > 0;
        return `<li class="${known ? 'known' : ''}"><span class="hi">${icon(e.id)}</span><b>${e.ko}</b><span>${known ? LOVE_WORD[lv] : '아직 함께 겪어 보지 않았어요'}</span></li>`;
      }).join('')}
    </ul>

    <button class="row-btn" type="button" data-garden>${icon('sprout')}<span>정원 가꾸기<small>풍경 테마와 정원 소품</small></span>${icon('next')}</button>

    <div class="rehome-box">
      <h3>새로운 반려인 찾아주기</h3>
      <p>사정이 생겨 더 함께하기 어려워졌다면, ${esc(nick)}가 다정한 새 가족을 만날 수 있게 도와줄 수 있어요. 지금까지의 일기와 당신의 편지가 함께 전해져요.</p>
      <button class="link" type="button" data-rehome>알아보기</button>
    </div>

    ${S.past.length ? `
      <h2 class="sec-title">함께했던 친구들</h2>
      <ul class="past">${S.past.slice().reverse().map((p, i) => `<li><b>${esc(p.name)}</b><span>${p.days}일을 함께했어요 · ${longDate(p.leftAt)}</span>${p.code ? `<button class="link" type="button" data-copy="${S.past.length - 1 - i}">편지 링크 복사</button>` : ''}</li>`).join('')}</ul>` : ''}
  </section>`);
  el.querySelector('[data-garden]').addEventListener('click', () => openGarden(app));
  el.querySelector('[data-rehome]').addEventListener('click', () => openRehome(app));
  el.querySelectorAll('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = S.past[Number(b.dataset.copy)];
      const ok = await copyText(letterLink(p.code));
      toast(ok ? '편지 링크를 복사했어요.' : '복사하지 못했어요.');
    }),
  );
  return el;
}

/* ---------------- 재입양 ---------------- */
export function openRehome(app) {
  const dog = S.dog;
  const c = ctxFor(dog);
  const nick = fill('{dog이}', c);
  const body = h(`<div class="rehome">
    <div class="step" data-step="1">
      <h2 class="sheet-title">새로운 반려인 찾아주기</h2>
      <p class="sheet-sub">작은 날씨에서는 함께하는 친구를 다른 아이로 바꿀 수 없어요. 대신, 더 이상 함께하기 어려울 때 ${esc(nick)}가 새 가족을 만날 수 있도록 편지를 써서 보낼 수 있어요.</p>
      <ul class="steps-list">
        <li>${icon('letter')}<span>새 반려인에게 전할 편지를 써요.</span></li>
        <li>${icon('book')}<span>${esc(nick)}의 이름과 일기 일부가 편지에 담겨요.</span></li>
        <li>${icon('share')}<span>편지 링크를 다정한 사람에게 전해 주세요. 링크를 연 사람이 서약하면 ${esc(nick)}를 맞이해요.</span></li>
      </ul>
      <p class="fine">편지를 보내면 ${esc(nick)}는 이 정원을 떠나요. 이 기기에는 함께했던 기록이 남아요.</p>
      <button class="btn wide" type="button" data-next>편지 쓰기</button>
    </div>
    <div class="step" data-step="2" hidden>
      <h2 class="sheet-title">새 반려인에게</h2>
      <p class="sheet-sub">${esc(nick)}가 좋아하는 것, 함께한 기억, 부탁하고 싶은 것을 적어 주세요.</p>
      <textarea class="letter-box" rows="7" maxlength="600" placeholder="${esc(nick)}는 비 오는 날을 좋아해요. 물웅덩이 앞에서 한참 서 있어도 기다려 주세요."></textarea>
      <button class="btn wide hold" type="button" disabled><span class="hold-fill" aria-hidden="true"></span><span class="hold-label">${icon('letter')} 꾹 눌러 편지와 함께 보내기</span></button>
      <button class="link" type="button" data-cancel>조금 더 함께할게요</button>
    </div>
    <div class="step" data-step="3" hidden>
      <h2 class="sheet-title">편지가 준비됐어요</h2>
      <p class="sheet-sub">아래 링크를 새 반려인에게 전해 주세요. 링크를 열 수 없다면 코드를 붙여 넣어도 돼요.</p>
      <div class="code-out"><span class="code-link"></span></div>
      <div class="row2">
        <button class="btn ghost" type="button" data-copy-link>${icon('copy')} 링크 복사</button>
        <button class="btn ghost" type="button" data-copy-code>${icon('copy')} 코드 복사</button>
      </div>
      <button class="btn ghost wide" type="button" data-share hidden>${icon('share')} 공유하기</button>
      <button class="btn wide" type="button" data-bye>작별 인사하기</button>
    </div>
  </div>`);
  const sh = sheet(body, { label: '새로운 반려인 찾아주기' });
  const show = (n) => body.querySelectorAll('.step').forEach((s) => (s.hidden = s.dataset.step !== String(n)));
  const ta = body.querySelector('.letter-box');
  const hold = body.querySelector('.hold');
  body.querySelector('[data-next]').addEventListener('click', () => {
    show(2);
    setTimeout(() => ta.focus(), 50);
  });
  body.querySelector('[data-cancel]').addEventListener('click', () => sh.close());
  ta.addEventListener('input', () => (hold.disabled = ta.value.trim().length < 2));
  let code = '';
  holdButton(hold, 1600, async () => {
    const today = dateKey();
    const days = daysTogether();
    const mem = bookPages(dog.uid).slice(-10).map((e) => ({ d: e.date, t: e.title, x: e.text, e: e.exp, a: e.act, s: e.season, h: Math.round(e.hour), k: e.type }));
    const payload = {
      v: 1, g: dog.uid, d: dog.id, n: dog.name, a: dog.adoptedAt,
      h: [...(dog.history || []), { o: S.owner || '이름 없는 반려인', s: dog.homeSince, u: today }],
      l: [...(dog.letters || []).slice(-4), { f: S.owner || '이전 반려인', t: ta.value.trim(), at: today }],
      m: mem, tr: dog.tried || {},
    };
    code = await encodeLetter(payload);
    S.past.push({ uid: dog.uid, id: dog.id, name: dog.name, days, leftAt: today, code });
    dog.leaving = true;
    commit();
    track('rehome_send', { days });
    const link = letterLink(code);
    body.querySelector('.code-link').textContent = link;
    if (navigator.share) body.querySelector('[data-share]').hidden = false;
    show(3);
  });
  body.querySelector('[data-copy-link]').addEventListener('click', async () => toast((await copyText(letterLink(code))) ? '편지 링크를 복사했어요.' : '복사하지 못했어요.'));
  body.querySelector('[data-copy-code]').addEventListener('click', async () => toast((await copyText(code)) ? '편지 코드를 복사했어요.' : '복사하지 못했어요.'));
  body.querySelector('[data-share]').addEventListener('click', async () => {
    try {
      await navigator.share({ title: `${dog.name}의 편지`, text: `${josa(dog.name, '이/가')} 새 가족을 기다리고 있어요.`, url: letterLink(code) });
    } catch (e) {
      /* 공유를 닫아도 괜찮아요 */
    }
  });
  body.querySelector('[data-bye]').addEventListener('click', () => {
    sh.close();
    app.go('home');
  });
}
