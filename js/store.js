// 작은 날씨 · 저장소
// 모든 기록은 이 기기의 브라우저(localStorage)에만 저장돼요. 쓸 수 없는 환경이면 메모리에서만 살아 있어요.
import { dateKey } from './time.js';
import { canonId } from './data/dogs.js';

const KEY = 'smallweather.v1';
const listeners = new Set();

export function fresh() {
  return {
    v: 1,
    owner: '',
    dog: null, // { uid, id, name, adoptedAt, homeSince, history:[], letters:[], tried:{} , leaving? }
    diary: [],
    lastVisit: null,
    theme: 'meadow',
    garden: { bowl: true },
    past: [],
    flags: {},
    prefs: { calm: false },
    daily: null,
    interest: {},
  };
}

let persistent = true;
function read() {
  try {
    const probe = '__sw_probe';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = Object.assign(fresh(), JSON.parse(raw));
      if (s.dog) s.dog.id = canonId(s.dog.id); // 예전 친구 이름표를 새 이름표로
      return s;
    }
  } catch (e) {
    persistent = false;
  }
  return fresh();
}

export const S = read();
export const isPersistent = () => persistent;

export function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    persistent = false;
  }
  listeners.forEach((f) => f(S));
}
export const onChange = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

export function replaceState(obj) {
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, fresh(), obj || {});
  commit();
}

/** 오늘 하루의 작은 메모 (선물 횟수 등). 날짜가 바뀌면 새로 시작 */
export function today() {
  const k = dateKey();
  if (!S.daily || S.daily.date !== k) {
    S.daily = { date: k, gifts: 0, kinds: [], presented: false, greeted: false, rested: false };
  }
  return S.daily;
}

export const exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
export function importCode(code) {
  const obj = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (!obj || obj.v !== 1) throw new Error('bad');
  replaceState(obj);
}
