// 작은 날씨 · 정원 가꾸기(풍경 테마·정원 소품)와 설정
import { S, commit, exportCode, importCode, replaceState, isPersistent } from '../store.js';
import { THEMES, GARDEN } from '../data/world.js';
import { h, esc } from '../util.js';
import { icon } from '../icons.js';
import { snapshot } from '../scene/scene.js';
import { drawGardenItem } from '../scene/landscape.js';
import { seasonOf, hourOf } from '../time.js';
import { sheet, toast, holdButton, copyText, won } from '../ui.js';
import { track } from '../analytics.js';

function itemPreview(id) {
  const c = document.createElement('canvas');
  const d = 2;
  c.width = 64 * d;
  c.height = 64 * d;
  const g = c.getContext('2d');
  g.scale(d, d);
  const sizes = { house: 40, bench: 44, mailbox: 30, bowl: 34, flowers: 50, pinwheel: 40, lantern: 30 };
  const base = { house: 54, bench: 50, mailbox: 58, bowl: 44, flowers: 56, pinwheel: 58, lantern: 60 };
  drawGardenItem(g, id, 32, base[id], sizes[id], seasonOf(), 0.4);
  return c.toDataURL();
}

export function openGarden(app) {
  const season = seasonOf();
  const body = h(`<div class="garden">
    <h2 class="sheet-title">정원 가꾸기</h2>
    <p class="sheet-sub">작은 날씨는 동물 친구를 팔지 않아요. 풍경 테마와 정원, 계절 그림책으로 운영될 예정이에요. 지금은 베타 기간이라 모두 무료로 써 볼 수 있어요.</p>
    <h3 class="sub-title">풍경 테마</h3>
    <div class="theme-grid">
      ${THEMES.map((t) => `
        <button class="theme-card ${S.theme === t.id ? 'on' : ''}" type="button" data-theme="${t.id}" aria-pressed="${S.theme === t.id}">
          <img alt="" src="${snapshot({ w: 180, h: 120, season, hour: 13, theme: t.id, dogId: null })}">
          <span class="tc-name">${t.name}</span>
          <span class="tc-desc">${t.desc}</span>
          <span class="tc-price">${t.price ? `정식 출시 후 ${won(t.price)} · 베타 무료` : '기본 풍경'}</span>
        </button>`).join('')}
    </div>
    <h3 class="sub-title">정원 소품</h3>
    <div class="item-grid">
      ${GARDEN.map((g) => `
        <label class="item-card">
          <img alt="" src="${itemPreview(g.id)}">
          <span class="ic-body"><b>${g.name}</b><small>${g.desc}</small><small class="ic-price">${g.price ? `정식 ${won(g.price)} · 베타 무료` : '기본 소품'}</small></span>
          <input type="checkbox" class="switch" data-item="${g.id}" ${S.garden[g.id] ? 'checked' : ''} aria-label="${g.name} 놓기">
        </label>`).join('')}
    </div>
  </div>`);
  const sh = sheet(body, { label: '정원 가꾸기', cls: 'tall' });
  body.querySelectorAll('[data-theme]').forEach((b) =>
    b.addEventListener('click', () => {
      S.theme = b.dataset.theme;
      commit();
      body.querySelectorAll('[data-theme]').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-pressed', x === b);
      });
      app.refreshWorld();
      track('theme_try', { theme: S.theme });
    }),
  );
  body.querySelectorAll('[data-item]').forEach((inp) =>
    inp.addEventListener('change', () => {
      S.garden = { ...S.garden, [inp.dataset.item]: inp.checked };
      commit();
      app.refreshWorld();
      if (inp.checked) track('garden_try', { item: inp.dataset.item });
    }),
  );
  return sh;
}

export function openSettings(app) {
  const body = h(`<div class="settings">
    <h2 class="sheet-title">설정</h2>
    <label class="field">
      <span>반려인 이름</span>
      <input type="text" maxlength="12" value="${esc(S.owner)}" placeholder="이름이나 별명">
    </label>
    <label class="toggle-row">
      <span><b>움직임 줄이기</b><small>날씨 효과를 잔잔하게 보여요</small></span>
      <input type="checkbox" class="switch" data-calm ${S.prefs.calm ? 'checked' : ''}>
    </label>

    <h3 class="sub-title">작은 날씨의 약속</h3>
    <ul class="promise">
      <li>경쟁도, 순위도, 레벨도 없어요.</li>
      <li>알림으로 부르지 않아요. 오고 싶을 때 오면 돼요.</li>
      <li>친구들은 배고프거나 아프지 않아요. 자기만의 하루를 평화롭게 살아요.</li>
      <li>동물 친구를 팔지 않아요.</li>
    </ul>
    <button class="link" type="button" data-pledge>반려인 서약 다시 읽기</button>

    <h3 class="sub-title">기록 옮기기</h3>
    <p class="fine">기록은 이 기기의 브라우저에만 저장돼요.${isPersistent() ? '' : ' 지금 환경에서는 저장소를 쓸 수 없어서, 창을 닫으면 기록이 사라져요.'} 다른 기기로 옮기려면 백업 코드를 복사해 붙여 넣으세요.</p>
    <div class="row2">
      <button class="btn ghost" type="button" data-export>${icon('copy')} 백업 코드 복사</button>
      <button class="btn ghost" type="button" data-import>백업 불러오기</button>
    </div>
    <div class="import-box" hidden>
      <textarea class="code-box" rows="4" placeholder="백업 코드"></textarea>
      <button class="btn wide" type="button" data-import-go>불러오기</button>
    </div>

    <h3 class="sub-title">모든 기록 지우기</h3>
    <p class="fine">함께하는 친구와 일기가 모두 사라지고 되돌릴 수 없어요. 다른 반려인에게 보내려면 ‘나의 친구 → 새로운 반려인 찾아주기’를 이용해 주세요.</p>
    <button class="btn danger wide hold" type="button"><span class="hold-fill" aria-hidden="true"></span><span class="hold-label">꾹 눌러 모두 지우기</span></button>
  </div>`);
  const sh = sheet(body, { label: '설정', cls: 'tall' });
  const name = body.querySelector('input[type=text]');
  name.addEventListener('change', () => {
    S.owner = name.value.trim();
    commit();
    toast('이름을 바꿨어요.');
  });
  body.querySelector('[data-calm]').addEventListener('change', (e) => {
    S.prefs.calm = e.target.checked;
    commit();
    app.scene.setCalm(S.prefs.calm);
  });
  body.querySelector('[data-pledge]').addEventListener('click', () =>
    sheet(`<div class="pledge-read">
      <span class="pledge-paw">${icon('paw')}</span>
      <h2 class="sheet-title center">반려인 서약</h2>
      <p class="pledge-big">나는 이 아이를 비교하지 않고,<br>계절을 함께 나누겠습니다.</p>
      <ul class="principles compact">
        <li><span class="pi">${icon('heart')}</span><div><b>교체보다 함께하기</b></div></li>
        <li><span class="pi">${icon('mug')}</span><div><b>접속보다 다정함</b></div></li>
        <li><span class="pi">${icon('sprout')}</span><div><b>성장보다 경험하기</b></div></li>
      </ul>
    </div>`, { label: '반려인 서약' }),
  );
  body.querySelector('[data-export]').addEventListener('click', async () => toast((await copyText(exportCode())) ? '백업 코드를 복사했어요.' : '복사하지 못했어요.'));
  body.querySelector('[data-import]').addEventListener('click', () => (body.querySelector('.import-box').hidden = false));
  body.querySelector('[data-import-go]').addEventListener('click', () => {
    try {
      importCode(body.querySelector('.import-box textarea').value);
      sh.close();
      toast('기록을 불러왔어요.');
      app.route(true);
    } catch (e) {
      toast('백업 코드를 읽지 못했어요.');
    }
  });
  holdButton(body.querySelector('.hold'), 2200, () => {
    replaceState({});
    sh.close();
    toast('모든 기록을 지웠어요.');
    app.go('welcome');
  });
}
