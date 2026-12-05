// 작은 날씨 · 공용 화면 조각 (시트, 토스트, 꾹 누르기 버튼, 복사)
import { $, h } from './util.js';
import { icon } from './icons.js';

let toastTimer = 0;
export function toast(text, ms = 2600) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function sheet(content, { onClose, cls = '', label = '' } = {}) {
  const back = h(`<div class="sheet-back">
    <div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1">
      <div class="grab" aria-hidden="true"></div>
      <button class="icon-btn sheet-x" type="button" aria-label="닫기">${icon('close')}</button>
      <div class="sheet-body"></div>
    </div>
  </div>`);
  const body = back.querySelector('.sheet-body');
  if (typeof content === 'string') body.innerHTML = content;
  else body.append(content);
  $('#layer').append(back);
  requestAnimationFrame(() => back.classList.add('show'));
  let closed = false;
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  function close() {
    if (closed) return;
    closed = true;
    back.classList.remove('show');
    setTimeout(() => back.remove(), 300);
    document.removeEventListener('keydown', onKey);
    onClose?.();
  }
  back.addEventListener('click', (e) => {
    if (e.target === back) close();
  });
  back.querySelector('.sheet-x').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  setTimeout(() => back.querySelector('.sheet').focus({ preventScroll: true }), 60);
  return { el: back.querySelector('.sheet'), body, close };
}

/** 꾹 누르고 있어야 완료되는 버튼 (서약, 보내기처럼 마음을 쓰는 순간에) */
export function holdButton(btn, ms, onDone) {
  let start = 0;
  let raf = 0;
  let done = false;
  const set = (p) => btn.style.setProperty('--p', p.toFixed(3));
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / ms);
    set(p);
    if (p >= 1) {
      done = true;
      btn.classList.remove('holding');
      btn.classList.add('done');
      onDone();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const begin = (e) => {
    if (done || btn.disabled) return;
    e.preventDefault();
    start = performance.now();
    btn.classList.add('holding');
    raf = requestAnimationFrame(tick);
  };
  const end = () => {
    if (done) return;
    cancelAnimationFrame(raf);
    btn.classList.remove('holding');
    set(0);
  };
  btn.addEventListener('pointerdown', begin);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => btn.addEventListener(t, end));
  btn.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) begin(e);
  });
  btn.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') end();
  });
  btn.addEventListener('click', (e) => e.preventDefault());
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  return { reset: () => { done = false; btn.classList.remove('done'); set(0); } };
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e2) {
      return false;
    }
  }
}

export const won = (n) => '₩' + n.toLocaleString('ko-KR');
