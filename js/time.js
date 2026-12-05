// 작은 날씨 · 실제 시간과 계절
// 테스트용: 주소 뒤에 ?t=2027-04-12T14:30 을 붙이면 그 시각의 세계를 볼 수 있어요.

const params = new URLSearchParams(location.search);
const forced = params.get('t');
const forcedMs = forced ? new Date(forced).getTime() : NaN;
const offset = Number.isFinite(forcedMs) ? forcedMs - Date.now() : 0;

export const now = () => new Date(Date.now() + offset);
export const isForced = offset !== 0;

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_KO = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };

export const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d = now()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** b - a (일) */
export const dayDiff = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
export const addDays = (k, n) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

export function seasonOf(d = now()) {
  const m = d.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}
export function seasonStart(d = now()) {
  const m = d.getMonth();
  const y = d.getFullYear();
  if (m <= 1) return new Date(y - 1, 11, 1);
  const sm = m >= 11 ? 11 : m >= 8 ? 8 : m >= 5 ? 5 : 2;
  return new Date(y, sm, 1);
}
export const seasonDay = (d = now()) =>
  Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - seasonStart(d)) / 864e5) + 1;
export const seasonKey = (d = now()) => `${seasonStart(d).getFullYear()}-${seasonOf(d)}`;

const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
/** 5 → 다섯 번째, 20 → 스무 번째, 21 → 스물한 번째 */
export function ordinalKo(n) {
  if (n === 1) return '첫 번째';
  if (n >= 100) return `${n}번째`;
  const t = Math.floor(n / 10);
  const o = n % 10;
  const word = o === 0 ? (t === 2 ? '스무' : TENS[t]) : TENS[t] + ONES[o];
  return `${word} 번째`;
}

/** 12월 5일 · 겨울의 다섯 번째 날 */
export const headerLine = (d = now()) =>
  `${d.getMonth() + 1}월 ${d.getDate()}일 · ${SEASON_KO[seasonOf(d)]}의 ${ordinalKo(seasonDay(d))} 날`;

export const hourOf = (d = now()) => d.getHours() + d.getMinutes() / 60;
export function phaseOf(h) {
  if (h < 5 || h >= 20) return 'night';
  if (h < 7) return 'dawn';
  if (h < 11) return 'morning';
  if (h < 16.5) return 'day';
  if (h < 18.3) return 'golden';
  return 'dusk';
}
/** 화면을 밤 분위기로 바꿀 시간 */
export const isNightHour = (h) => h < 5.6 || h >= 19.4;
/** 강아지가 잠드는 깊은 밤 */
export const isSleepHour = (h) => h < 5.5 || h >= 22;

export const shortDate = (k) => k.slice(5).replace('-', '.');
export const longDate = (k) => k.replace(/-/g, '.');
