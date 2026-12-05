// 작은 날씨 · 자동으로 쌓이는 계절 일기
import { S, commit, today } from './store.js';
import { dogById } from './data/dogs.js';
import { EXPS, EXP_AFTER, SEASON_ARRIVE, ANNIV, ADOPT_ENTRY, REST_ENTRY, PRESENT_ENTRY_TITLE, PRESENTS, expById } from './data/world.js';
import { now, dateKey, addDays, dayDiff, fromKey, seasonOf, seasonKey, hourOf } from './time.js';
import { fill, rng, pick, uid } from './util.js';

export const ctxFor = (dog) => ({ dog: dog.name, from: dog.history?.at(-1)?.owner || '이전 반려인', me: S.owner || '당신' });

export function entriesFor(dogUid) {
  return S.diary.filter((e) => e.uid === dogUid).sort((a, b) => (a.at < b.at ? 1 : -1));
}

const hasKey = (key) => S.diary.some((e) => e.uid === S.dog?.uid && e.key === key);

/** 일기 한 장 추가. 같은 key 가 있으면 건너뛴다 */
export function addEntry(e, { save = true } = {}) {
  if (!S.dog) return null;
  if (e.key && hasKey(e.key)) return null;
  const d = e.date ? fromKey(e.date) : now();
  const entry = {
    id: uid(),
    uid: S.dog.uid,
    date: e.date || dateKey(),
    at: e.at || (e.date ? `${e.date}T${String(Math.floor(e.hour ?? 12)).padStart(2, '0')}:00` : now().toISOString()),
    season: e.season || seasonOf(d),
    hour: e.hour ?? hourOf(),
    theme: e.theme || S.theme,
    type: e.type,
    exp: e.exp || null,
    act: e.act || null,
    title: e.title,
    text: e.text,
    key: e.key || null,
    present: e.present || null,
  };
  S.diary.push(entry);
  if (save) commit();
  return entry;
}

/** 날씨를 선물했을 때 남기는 일기 (처음 → 계절의 처음 → 하루 한 번) */
export function noteGift(expId) {
  const dog = S.dog;
  const def = dogById(dog.id);
  const ex = expById(expId);
  const re = def.reactions[expId];
  const c = ctxFor(dog);
  const season = seasonOf(now());
  const sk = seasonKey();
  const day = dateKey();
  dog.tried = dog.tried || {};
  dog.tried[expId] = (dog.tried[expId] || 0) + 1;
  const r = rng(dog.uid + day + expId);
  const after = r() < 0.5 ? ' ' + pick(r, EXP_AFTER[expId]) : '';
  const base = { type: 'exp', exp: expId, act: re.act, text: fill(re.memo, c) + after };
  const mine = S.diary.filter((x) => x.uid === dog.uid);
  const firstE = mine.find((x) => x.key === `first:${expId}`);
  const seasonDone = hasKey(`season:${expId}:${sk}`) || (firstE && seasonKey(fromKey(firstE.date)) === sk);
  const dayDone = mine.some((x) => x.type === 'exp' && x.date === day);
  let e = null;
  if (!firstE) e = addEntry({ ...base, title: ex.first, key: `first:${expId}` }, { save: false });
  else if (!seasonDone) e = addEntry({ ...base, title: ex.titles[season], key: `season:${expId}:${sk}` }, { save: false });
  else if (!dayDone) e = addEntry({ ...base, title: ex.titles[season], key: `day:${day}` }, { save: false });
  commit();
  return e;
}

export function noteRest() {
  const d = today();
  d.rested = true;
  const c = ctxFor(S.dog);
  return addEntry({ type: 'rest', act: 'rest', title: REST_ENTRY[0], text: fill(REST_ENTRY[1], c), key: `rest:${dateKey()}` });
}

export function notePresent() {
  const d = today();
  d.presented = true;
  const season = seasonOf(now());
  const pr = PRESENTS[season];
  const c = ctxFor(S.dog);
  return addEntry({ type: 'present', act: 'sit', title: fill(PRESENT_ENTRY_TITLE, c), text: fill(pr.line, c).replace(' 당신에게 주는 선물이래요.', ' 오늘의 작은 선물이었어요.'), present: pr.id, key: `present:${dateKey()}` });
}

export function noteAdoption(rehomed = false, fromName = '') {
  const c = ctxFor(S.dog);
  if (rehomed) {
    return addEntry({ type: 'adopt', act: 'sit', title: '새 집에 온 날', text: fill('{dog이}가 {from}님의 편지를 품고 우리 정원에 왔어요. 조심조심 꼬리를 흔들었어요.', { ...c, from: fromName || '이전 반려인' }), key: 'adopt' });
  }
  return addEntry({ type: 'adopt', act: 'stand', title: ADOPT_ENTRY[0], text: fill(ADOPT_ENTRY[1], c), key: 'adopt' });
}

/**
 * 하루의 첫 방문에 하는 일
 *  - 비어 있던 날들에 강아지가 혼자 보낸 하루를 몇 장 적어 둔다 (죄책감 대신 평화로운 소식)
 *  - 계절이 바뀌었으면 적는다
 *  - 함께한 날 기념일
 */
export function dailyCheck() {
  const dog = S.dog;
  if (!dog) return { firstToday: false, added: [] };
  const todayK = dateKey();
  const added = [];
  const c = ctxFor(dog);
  const def = dogById(dog.id);
  const firstToday = S.lastVisit !== todayK;
  if (firstToday && S.lastVisit) {
    const gap = dayDiff(S.lastVisit, todayK) - 1;
    if (gap > 0) {
      const days = [];
      if (gap <= 3) for (let i = 1; i <= gap; i++) days.push(addDays(S.lastVisit, i));
      else days.push(addDays(S.lastVisit, 1), addDays(S.lastVisit, Math.ceil((gap + 1) / 2)), addDays(todayK, -1));
      let lastTitle = '';
      for (const k of days) {
        const season = seasonOf(fromKey(k));
        const r = rng(dog.uid + k);
        let [title, text] = pick(r, def.ownDays[season]);
        if (title === lastTitle) [title, text] = def.ownDays[season].find((x) => x[0] !== title) || [title, text];
        lastTitle = title;
        const hour = 10 + Math.floor(r() * 6);
        const e = addEntry({ type: 'own', act: pick(r, ['sit', 'sniff', 'sleep', 'stand', 'gaze']), title, text: fill(text, c), date: k, hour, season, key: `own:${k}` }, { save: false });
        if (e) added.push(e);
      }
    }
  }
  // 계절 도착
  const sk = seasonKey();
  const adoptSeason = dog.homeSince ? seasonKey(fromKey(dog.homeSince)) : sk;
  if (sk !== adoptSeason && !hasKey(`arrive:${sk}`)) {
    const season = seasonOf(now());
    const [title, text] = SEASON_ARRIVE[season];
    const e = addEntry({ type: 'season', act: 'sit', title, text: fill(text, c), key: `arrive:${sk}` }, { save: false });
    if (e) added.push(e);
  }
  // 기념일
  const days = daysTogether();
  for (const n of Object.keys(ANNIV).map(Number)) {
    if (days >= n && !hasKey(`anniv:${n}`) && days - n < 14) {
      const [title, text] = ANNIV[n];
      const e = addEntry({ type: 'anniv', act: 'sit', title, text: fill(text, c), key: `anniv:${n}` }, { save: false });
      if (e) added.push(e);
    }
  }
  S.lastVisit = todayK;
  commit();
  return { firstToday, added };
}

export function daysTogether(dog = S.dog) {
  if (!dog) return 0;
  return dayDiff(dog.homeSince, dateKey()) + 1;
}

/** 그림책에 들어갈 장면 고르기 (최대 12장, 날짜순) */
export function bookPages(dogUid) {
  const all = entriesFor(dogUid).reverse();
  const score = (e) => ({ adopt: 10, anniv: 9, season: 8, present: 6, rest: 5, exp: e.key?.startsWith('first:') ? 7 : 4, own: 3 })[e.type] || 1;
  if (all.length <= 12) return all;
  const top = [...all].sort((a, b) => score(b) - score(a)).slice(0, 12);
  return all.filter((e) => top.includes(e));
}

export { EXPS };
