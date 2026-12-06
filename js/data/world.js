// 작은 날씨 · 세계의 재료 (자연 경험, 풍경 테마, 정원 소품, 선물, 계절 문장)

/** 여섯 가지 자연 경험 */
export const EXPS = [
  { id: 'sun', ko: '햇살', gift: '햇살을 선물했어요',
    titles: { spring: '봄볕', summer: '여름 햇살', autumn: '가을볕', winter: '겨울 햇살' }, first: '첫 햇살' },
  { id: 'drizzle', ko: '보슬비', gift: '보슬비를 선물했어요',
    titles: { spring: '봄비', summer: '여름비', autumn: '가을비', winter: '겨울비' }, first: '첫 비' },
  { id: 'wind', ko: '바람', gift: '바람을 선물했어요',
    titles: { spring: '봄바람', summer: '여름 바람', autumn: '가을바람', winter: '겨울바람' }, first: '첫 바람' },
  { id: 'leaf', ko: '낙엽', gift: '낙엽을 선물했어요',
    titles: { spring: '봄날의 잎사귀', summer: '여름 끝의 잎사귀', autumn: '낙엽 산책', winter: '마지막 잎새' }, first: '첫 낙엽' },
  { id: 'snow', ko: '눈', gift: '눈을 선물했어요',
    titles: { spring: '봄눈', summer: '한여름의 눈', autumn: '이른 눈', winter: '눈 오는 날' }, first: '첫눈' },
  { id: 'star', ko: '별빛', gift: '별빛을 선물했어요',
    titles: { spring: '봄밤의 별', summer: '여름밤의 별', autumn: '가을밤의 별', winter: '겨울 별자리' }, first: '별 헤는 밤' },
];
export const expById = (id) => EXPS.find((e) => e.id === id);

/** 같은 경험이라도 매번 조금 다르게 남도록 덧붙이는 문장 */
export const EXP_AFTER = {
  sun: ['털 끝까지 따뜻해졌어요.', '그림자가 동그랗게 짧아졌어요.'],
  drizzle: ['빗소리가 오래 남았어요.', '풀잎마다 작은 물방울이 맺혔어요.'],
  wind: ['풀들이 한쪽으로 누웠다 일어났어요.', '구름이 빨리 지나갔어요.'],
  leaf: ['바스락 소리가 정원에 가득했어요.', '잎사귀 하나가 등에 붙어 있었어요.'],
  snow: ['발자국이 금세 지워졌어요.', '세상이 아주 조용해졌어요.'],
  star: ['별 하나가 유난히 반짝였어요.', '밤공기가 맑았어요.'],
};

/** 풍경 테마 (수익 모델 1) — 베타 기간에는 모두 무료로 써 볼 수 있어요 */
export const THEMES = [
  { id: 'meadow', name: '초록 언덕', desc: '작은 날씨의 처음 풍경. 언덕과 덤불, 들꽃이 있어요.', price: 0 },
  { id: 'seaside', name: '바닷가 언덕', desc: '언덕 너머로 파도가 반짝이는 풍경이에요.', price: 2900 },
  { id: 'forest', name: '달빛 숲', desc: '키 큰 나무들이 둘러싼 고요한 숲속 정원이에요.', price: 2900 },
  { id: 'canola', name: '노란 들판', desc: '들꽃이 언덕까지 가득 피어나는 들판이에요.', price: 2900 },
];

/** 정원 소품 (수익 모델 2: 정원 확장) */
export const GARDEN = [
  { id: 'bowl', name: '물그릇', desc: '언제나 시원한 물 한 그릇', price: 0 },
  { id: 'house', name: '작은 나무집', desc: '비 오는 날 쉬어 갈 수 있는 집', price: 1900 },
  { id: 'bench', name: '나무 벤치', desc: '함께 앉아 노을을 보는 자리', price: 1200 },
  { id: 'flowers', name: '계절 꽃밭', desc: '계절마다 다른 꽃이 피어요', price: 1500 },
  { id: 'pinwheel', name: '바람개비', desc: '바람이 불면 빙글빙글 돌아요', price: 900 },
  { id: 'lantern', name: '작은 등불', desc: '해가 지면 은은하게 켜져요', price: 1200 },
  { id: 'mailbox', name: '우체통', desc: '언젠가 계절 편지가 도착할 곳', price: 1200 },
];

/** 그림책 (수익 모델 3) */
export const BOOK = { price: 19000, name: '실물 계절 그림책' };

/** 친구가 당신에게 물어 오는 작은 선물 */
export const PRESENTS = {
  spring: { id: 'dandelion', name: '민들레 한 송이', line: '{dog이}가 민들레 한 송이를 물어 왔어요. 당신에게 주는 선물이래요.' },
  summer: { id: 'clover', name: '네잎클로버', line: '{dog이}가 네잎클로버를 물어 왔어요. 당신에게 주는 선물이래요.' },
  autumn: { id: 'maple', name: '빨간 단풍잎', line: '{dog이}가 빨간 단풍잎을 물어 왔어요. 당신에게 주는 선물이래요.' },
  winter: { id: 'pinecone', name: '작은 솔방울', line: '{dog이}가 작은 솔방울을 물어 왔어요. 당신에게 주는 선물이래요.' },
};

/** 계절이 바뀌었을 때 일기 */
export const SEASON_ARRIVE = {
  spring: ['봄이 왔어요', '언덕에 연둣빛이 번졌어요. {dog이}는 새로 돋은 풀 냄새를 오래 맡았어요.'],
  summer: ['여름이 왔어요', '그늘이 진해지고 풀이 키가 컸어요. {dog이}는 시원한 자리를 먼저 찾아냈어요.'],
  autumn: ['가을이 왔어요', '나무들이 하나둘 물들기 시작했어요. {dog이}의 발밑에서 바스락 소리가 났어요.'],
  winter: ['겨울이 왔어요', '아침마다 하얀 입김이 피어올라요. {dog이}는 따뜻한 자리에 동그랗게 몸을 말았어요.'],
};

/** 함께한 날의 작은 기념일 (레벨이 아니라, 그냥 기억해 두는 날) */
export const ANNIV = {
  7: ['함께한 일주일', '{dog이}와 함께한 지 일주일이 되었어요. 서로의 걸음 속도를 조금 알게 되었어요.'],
  30: ['함께한 한 달', '{dog이}와 함께한 지 한 달이 되었어요. 이제 {dog이}는 당신의 발소리를 알아요.'],
  100: ['함께한 백 일', '{dog이}와 함께한 지 백 일이 되었어요. 특별한 일은 없었지만, 그래서 좋았어요.'],
  365: ['함께한 일 년', '{dog이}와 사계절을 한 바퀴 돌았어요. 같은 계절이 다시 와도, 올해는 둘이에요.'],
};

export const ADOPT_ENTRY = ['처음 만난 날', '{dog이}가 우리 정원에 왔어요. 낯선 풀 냄새를 오래오래 맡았어요.'];
export const REHOMED_ENTRY = ['새 집에 온 날', '{dog이}가 {from}님의 편지를 품고 우리 정원에 왔어요. 조심조심 주위를 둘러보았어요.'];
export const REST_ENTRY = ['함께 쉬어 간 날', '{dog이}가 당신 곁에 기대어 함께 숨을 골랐어요. 아무것도 하지 않아도 괜찮은 시간이었어요.'];
export const PRESENT_ENTRY_TITLE = '{dog이}의 선물';
