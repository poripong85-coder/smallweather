// 작은 날씨 · 계절 일기 + 사계절 그림책
import { S, commit } from '../store.js';
import { dogById } from '../data/dogs.js';
import { BOOK } from '../data/world.js';
import { h, esc, fill, josa } from '../util.js';
import { icon } from '../icons.js';
import { snapshot } from '../scene/scene.js';
import { SEASON_KO, shortDate, longDate, seasonOf, hourOf, fromKey, seasonStart, dateKey } from '../time.js';
import { entriesFor, bookPages, ctxFor, daysTogether } from '../diary.js';
import { sheet, toast, won } from '../ui.js';
import { track } from '../analytics.js';

const thumbOpts = (e, w, hh, dogId) => ({
  w, h: hh, season: e.season, hour: e.hour, theme: e.theme || 'meadow', garden: S.garden,
  dogId, act: e.act || 'stand', exp: e.exp, dogX: 0.5, dogScale: (hh * 0.42) / 56, present: e.present, seed: e.id,
});

function seasonLabel(e) {
  const d = fromKey(e.date);
  const y = seasonStart(d).getFullYear();
  return `${y}년 ${SEASON_KO[e.season]}`;
}

export function diaryView(app) {
  const dog = S.dog;
  const def = dogById(dog.id);
  const c = ctxFor(dog);
  const list = entriesFor(dog.uid);
  const groups = [];
  for (const e of list) {
    const label = seasonLabel(e);
    let g = groups.at(-1);
    if (!g || g.label !== label) groups.push((g = { label, items: [] }));
    g.items.push(e);
  }
  const hero = snapshot({ w: 440, h: 170, season: seasonOf(), hour: hourOf(), theme: S.theme, garden: S.garden, dogId: dog.id, act: 'bask', dogX: 0.5, dogScale: 1.1 });
  const el = h(`<section class="page diary">
    <div class="page-hero"><img alt="" src="${hero}"></div>
    <h1 class="page-title">${esc(dog.name)}의 계절 일기</h1>
    <p class="page-sub">함께한 순간들이 차곡차곡 쌓이고 있어요.</p>
    ${list.length ? '' : `<div class="empty">${icon('book')}<p>아직 적힌 이야기가 없어요.<br>오늘의 날씨를 선물해 보세요.</p></div>`}
    ${groups.map((g) => `
      <h2 class="sec-title">${g.label}</h2>
      <div class="entries">
        ${g.items.map((e) => `
          <button class="entry" type="button" data-id="${e.id}">
            <span class="thumb" data-thumb="${e.id}"></span>
            <span class="entry-body">
              <span class="chip-date">${shortDate(e.date)}</span>
              <span class="entry-title">${esc(e.title)}</span>
              <span class="entry-text">${esc(e.text)}</span>
              ${e.inherited ? '<span class="entry-from">이전 집에서의 기억</span>' : ''}
            </span>
          </button>`).join('')}
      </div>`).join('')}
    <button class="book-cta" type="button">
      <span class="book-ic">${icon('book')}</span>
      <span><b>사계절 그림책 만들기</b><small>일기를 골라 한 권의 그림책으로 엮어요</small></span>
      ${icon('next')}
    </button>
  </section>`);

  // 보이는 그림만 그리기
  const byId = Object.fromEntries(list.map((e) => [e.id, e]));
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) {
      if (!en.isIntersecting) continue;
      const span = en.target;
      io.unobserve(span);
      const e = byId[span.dataset.thumb];
      requestAnimationFrame(() => {
        span.style.backgroundImage = `url(${snapshot(thumbOpts(e, 168, 126, dog.id))})`;
        span.classList.add('ready');
      });
    }
  }, { root: null, rootMargin: '200px' });
  el.querySelectorAll('[data-thumb]').forEach((s) => io.observe(s));

  el.querySelectorAll('.entry').forEach((b) => b.addEventListener('click', () => openEntry(byId[b.dataset.id], dog)));
  el.querySelector('.book-cta').addEventListener('click', () => openBook(app));
  el.onUnmount = () => io.disconnect();
  track('diary_open');
  return el;
}

function openEntry(e, dog) {
  const img = snapshot(thumbOpts(e, 420, 300, dog.id));
  sheet(`<div class="entry-full">
    <img alt="" src="${img}">
    <p class="ef-date">${longDate(e.date)} · ${SEASON_KO[e.season]}${e.inherited ? ' · 이전 집에서의 기억' : ''}</p>
    <h2 class="ef-title">${esc(e.title)}</h2>
    <p class="ef-text">${esc(e.text)}</p>
  </div>`, { label: e.title });
}

/* ---------------- 그림책 ---------------- */
export function openBook(app) {
  const dog = S.dog;
  const c = ctxFor(dog);
  const pages = bookPages(dog.uid);
  const days = daysTogether();
  const ownerLine = S.owner ? `${josa(S.owner, '과/와')} 함께한 ${days}일` : `함께한 ${days}일의 기록`;
  const cover = snapshot({ w: 420, h: 300, season: seasonOf(), hour: 13, theme: S.theme, garden: S.garden, dogId: dog.id, act: 'sit', dogX: 0.5, dogScale: 1.6 });
  const back = h(`<div class="book" role="dialog" aria-modal="true" aria-label="사계절 그림책">
    <header class="book-top">
      <button class="icon-btn" data-x type="button" aria-label="닫기">${icon('close')}</button>
      <span class="book-name">${esc(dog.name)}의 사계절</span>
      <span class="book-count" aria-live="polite"></span>
    </header>
    <div class="pages" tabindex="0">
      <article class="pg cover">
        <div class="pg-art"><img alt="" src="${cover}"></div>
        <div class="pg-text">
          <p class="pg-kicker">작은 날씨 그림책</p>
          <h2 class="pg-title big">${esc(dog.name)}의 사계절</h2>
          <p class="pg-body">${esc(ownerLine)}</p>
        </div>
      </article>
      ${pages.map((e, i) => `
        <article class="pg">
          <div class="pg-art"><img alt="" data-src="${i}"></div>
          <div class="pg-text">
            <p class="pg-kicker">${longDate(e.date)} · ${SEASON_KO[e.season]}</p>
            <h2 class="pg-title">${esc(e.title)}</h2>
            <p class="pg-body">${esc(e.text)}</p>
          </div>
        </article>`).join('')}
      <article class="pg end">
        <div class="pg-text">
          <p class="pg-kicker">마지막 장</p>
          <h2 class="pg-title">함께한 지 ${days}일</h2>
          <p class="pg-body">특별한 일이 없어도 좋았어요.<br>같은 하늘 아래, 같은 날씨를 겪었으니까요.</p>
          <p class="pg-pledge">나는 이 아이를 비교하지 않고,<br>계절을 함께 나누겠습니다.</p>
        </div>
      </article>
    </div>
    <footer class="book-foot">
      <div class="book-nav">
        <button class="icon-btn" data-prev type="button" aria-label="이전 장">${icon('back')}</button>
        <button class="icon-btn" data-next type="button" aria-label="다음 장">${icon('next')}</button>
      </div>
      <div class="book-actions">
        <button class="btn ghost small" data-print type="button" aria-label="인쇄하거나 PDF로 저장">${icon('print')} 인쇄</button>
        <button class="btn small" data-order type="button">${icon('book')} 실물 책</button>
      </div>
    </footer>
  </div>`);
  document.querySelector('#layer').append(back);
  document.body.classList.add('printing-book');
  requestAnimationFrame(() => back.classList.add('show'));
  const scroller = back.querySelector('.pages');
  const pgs = [...back.querySelectorAll('.pg')];
  // 그림은 천천히 하나씩
  const imgs = [...back.querySelectorAll('img[data-src]')];
  let k = 0;
  const paint = () => {
    if (k >= imgs.length || !back.isConnected) return;
    const im = imgs[k];
    const e = pages[Number(im.dataset.src)];
    im.src = snapshot(thumbOpts(e, 420, 300, dog.id));
    k++;
    setTimeout(paint, 16);
  };
  setTimeout(paint, 120);
  const count = back.querySelector('.book-count');
  const current = () => Math.round(scroller.scrollLeft / scroller.clientWidth);
  const upd = () => (count.textContent = `${current() + 1} / ${pgs.length}`);
  upd();
  scroller.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
  const goTo = (i) => pgs[Math.max(0, Math.min(pgs.length - 1, i))].scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  back.querySelector('[data-prev]').addEventListener('click', () => goTo(current() - 1));
  back.querySelector('[data-next]').addEventListener('click', () => goTo(current() + 1));
  const onKey = (e) => {
    if (e.key === 'ArrowRight') goTo(current() + 1);
    if (e.key === 'ArrowLeft') goTo(current() - 1);
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  function close() {
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('printing-book');
    back.classList.remove('show');
    setTimeout(() => back.remove(), 300);
  }
  back.querySelector('[data-x]').addEventListener('click', close);
  back.querySelector('[data-print]').addEventListener('click', () => {
    // 모든 그림을 먼저 채운 뒤 인쇄
    while (k < imgs.length) {
      const im = imgs[k];
      im.src = snapshot(thumbOpts(pages[Number(im.dataset.src)], 420, 300, dog.id));
      k++;
    }
    track('book_print');
    try {
      window.print();
    } catch (e) {
      toast('이 화면에서는 인쇄를 쓸 수 없어요.');
    }
  });
  back.querySelector('[data-order]').addEventListener('click', () => {
    S.interest.book = (S.interest.book || 0) + 1;
    commit();
    track('book_interest');
    sheet(`<div>
      <h2 class="sheet-title">${BOOK.name}</h2>
      <p class="sheet-sub">${esc(dog.name)}의 일기를 두꺼운 종이에 인쇄해 한 권의 그림책으로 만들어 드리는 서비스를 준비하고 있어요.</p>
      <div class="price-row"><span>예상 가격</span><b>${won(BOOK.price)}</b></div>
      <p class="fine">아직 주문은 받지 않아요. 관심을 남겨 주셔서 고마워요. 이 마음은 제작 여부를 정하는 데 쓰여요.</p>
    </div>`, { label: BOOK.name });
  });
  track('book_open', { pages: pages.length });
}
