// 작은 날씨 · 애착 확인용 작은 기록 (베타)
// 기본은 이 기기에만 숫자를 세어 둬요. ENDPOINT 를 정하면 익명으로 보낼 수 있어요.
// 개발자 도구 콘솔에서 smallweather.metrics() 로 볼 수 있어요.

export const ENDPOINT = '';
const KEY = 'smallweather.metrics';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch (e) {
    return {};
  }
}
function write(m) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch (e) {
    /* 저장 못 해도 괜찮아요 */
  }
}

function anon() {
  const m = read();
  if (!m.anon) {
    m.anon = Math.random().toString(36).slice(2, 12);
    write(m);
  }
  return m.anon;
}

export function track(name, data = {}) {
  const m = read();
  m.counts = m.counts || {};
  m.counts[name] = (m.counts[name] || 0) + 1;
  if (name === 'visit_day') m.days = (m.days || 0) + 1;
  m.lastAt = new Date().toISOString();
  write(m);
  if (ENDPOINT && navigator.sendBeacon) {
    try {
      navigator.sendBeacon(ENDPOINT, JSON.stringify({ name, data, at: Date.now(), anon: anon() }));
    } catch (e) {
      /* 무시 */
    }
  }
}

let shownAt = Date.now();
document.addEventListener('visibilitychange', () => {
  const m = read();
  if (document.hidden) {
    m.seconds = (m.seconds || 0) + Math.round((Date.now() - shownAt) / 1000);
    write(m);
  } else shownAt = Date.now();
});

window.smallweather = Object.assign(window.smallweather || {}, { metrics: read });
