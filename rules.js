// 게임 규칙. 화면과 무관한 순수 함수만 둔다.
export const JARS = {
  eth: { name: '에티오피아', taste: '신맛', gross: 430 },
  col: { name: '콜롬비아', taste: '단맛', gross: 470 },
  bra: { name: '브라질', taste: '고소한 맛', gross: 420 },
  sum: { name: '수마트라', taste: '흙내', gross: 490 },
};
export const ORDER = ['eth', 'col', 'bra', 'sum'];
export const LEVELS = {
  easy: { name: '쉬움', text: '단서가 또렷하고 여유가 넉넉합니다. 힌트는 세 단계까지.', hints: 3, drop: 6, grace: 8, dots: true },
  normal: { name: '보통', text: '뒤로 갈수록 어려워집니다. 힌트는 세 단계까지.', hints: 3, drop: 3, grace: 4.5, dots: true },
  hard: { name: '어려움', text: '단서를 한 번 더 꼬았습니다. 힌트는 한 단계, 조사 지점 표시 없음.', hints: 1, drop: 1.5, grace: 2.5, dots: false },
};
const hard = s => s.level === 'hard', easy = s => s.level === 'easy';
export const codeOf = s => hard(s) ? '2618' : '3729';           // 어려움: 한 스푼씩 쓰고 남을 수
export const clockOf = s => hard(s) ? 642 : 635;                // 자정이 아니라 0시부터 센 분, 12시간제. 어려움: 7분 빠른 시계
export const LEDGER = { 8: [46, 40], 9: [52, 50], 10: [61, 53], 11: [47, 43] };   // 수마트라 자루 수 [원본, 사본]
export const safeOf = s => { const d = Object.values(LEDGER).map(([a, b]) => a - b); return (hard(s) ? d.reverse() : d).join(''); };
export const ROUTE = ['belawan', 'singapore', 'kaohsiung', 'incheon'];
export const PORTS = { belawan: ['벨라완', 3.8, 98.7], singapore: ['싱가포르', 1.3, 103.8], kaohsiung: ['가오슝', 22.6, 120.3], incheon: ['인천', 37.5, 126.6], busan: ['부산', 35.1, 129.0], hongkong: ['홍콩', 22.3, 114.2], manila: ['마닐라', 14.6, 121.0], nagasaki: ['나가사키', 32.7, 129.9] };
export const EVIDENCE = ['memo', 'cups', 'coat', 'key'], EVIDENCE2 = ['ledgers', 'bill', 'photo71', 'prints'];
export const ITEMS = { fuse: '유리 퓨즈', starter: '로스터 시동 열쇠', study: '서재 열쇠', ledger: '장부 원본', gold: '금괴 한 개' };
export const ASK = [
  { id: 'who', q: '사흘 전 밤에 온 손님은 누구였나?', right: 'partner', a: { customs: '밀수를 쫓던 세관 단속원', partner: '1971년에 가게를 함께 연 동업자', buyer: '장부를 사러 온 처음 보는 거래처' } },
  { id: 'what', q: '사라진 자루 스무 개에는 무엇이 있었나?', right: 'smuggled', a: { spoiled: '상해서 버린 생두', empty: '빈 자루. 숫자를 잘못 적은 것이다', smuggled: '생두 속에 숨긴, 콩보다 무거운 물건' } },
  { id: 'now', q: '오늘 밤, 이 방에는 누가 다녀갔나?', right: 'two', a: { alone: '서도현 혼자. 창을 열고 비를 맞았다', two: '의자에 있던 서도현, 그리고 창으로 들어온 또 한 사람', none: '아무도. 모두 사흘 전의 흔적이다' } },
];
// ---- 지하 창고 ----
export const VALVES = { 1: 'boiler', 2: 'tank', 3: 'sea', 4: 'drain', 5: 'hose' };            // 관을 눈으로 따라가면 닿는 곳
export const VALVE_NAMES = { boiler: '보일러', tank: '윗물', sea: '바닷물', drain: '배수', hose: '소화전' };
export const tagOf = (s, n) => hard(s) ? VALVE_NAMES[{ 3: 'drain', 4: 'sea' }[n] ?? VALVES[n]] : `${n}번`;   // 어려움: 배수와 바닷물 이름표가 바뀌어 있다
export const PILES = ['가', '나', '다', '라', '마', '바'];
export const goldOf = s => ({ easy: 2, normal: 4, hard: 1 })[s.level];
export const weighings = s => ({ easy: Infinity, normal: 2, hard: 1 })[s.level];
export const PICK = 6;                                                                        // 한 더미에서 올릴 수 있는 자루 수
export const loadOf = (s, pick) => pick.reduce((n, k, i) => n + k * (i === goldOf(s) ? 72 : 60), 0);
// 등불 신호: 1 짧게, 3 길게
export const CALL = [3, 1, 3, 3];
export const SIGNS = {
  come: ['들어와도 좋다', [[1, 1, 3, 1], [3, 1, 1, 3], [1, 3, 1, 1], [3, 3, 1, 1]]],
  wait: ['기다려라', [[3, 3, 1, 3], [1, 3, 3, 1], [3, 1, 1, 1], [1, 1, 3, 3]]],
  load: ['짐을 싣는다', [[1, 3, 1, 3], [3, 3, 3, 1], [1, 1, 1, 3], [3, 1, 3, 1]]],
  fast: ['서둘러라', [[3, 1, 1, 1], [1, 1, 3, 3], [3, 3, 1, 3], [1, 3, 3, 1]]],
  gone: ['오늘은 없다', [[1, 1, 1, 3], [1, 3, 1, 1], [3, 1, 3, 1], [1, 1, 3, 1]]],
};
export const nightOf = s => hard(s) ? 2 : 0;                                                  // 어려움: 9일 밤 다음부터 세어 셋째 밤
export const replyOf = s => [...CALL, ...SIGNS.wait[1][nightOf(s)]];
// 한기태의 말. right: 이 말을 뒤집는 단서. 빈 배열은 참말이라 그냥 듣는다.
const LIES = {
  came: { text: '사흘 전 밤이라고? 나는 그날 여기 오지 않았네.', right: ['memo', 'deskmemo', 'cups'], back: '한기태가 말을 멈춘다. “…그래, 왔었네. 장부를 들고. 커피도 마셨지.”' },
  open71: { text: '이 가게는 1971년에 도현이와 내가 함께 열었네. 그건 자네도 알지.', right: [], back: '그 말은 사실이다. 사진 속 두 사람은 나란히 웃고 있었다. 문 안쪽이 잠시 조용해진다.' },
  count: { text: '자루 수는 처음부터 그랬어. 없어진 자루 같은 건 없네.', right: ['ledgers', 'bill'], back: '“…스무 자루. 내가 뺀 장부를 도현이에게 건넸네. 받은 대로 옮겨 적으라고.”' },
  knew: { text: '도현이도 다 알고 있었네. 처음부터 한배를 탔단 말일세.', right: ['tasting', 'count'], back: '긴 침묵. “…아니야. 저 친구는 몰랐네. 끝까지 세고 또 셌지. 내가 속였어.”' },
};
export const liesOf = s => (hard(s) ? ['came', 'open71', 'count', 'knew'] : ['came', 'count', 'knew']).map(id => ({ id, ...LIES[id] }));
export const asked = s => easy(s) ? ASK.slice(0, 2) : ASK;

export const CLUES = {
  memo: ['전화 메모', '사라진 날 밤 10시, 누군가 장부 원본을 들고 오기로 했다. 서도현은 손님을 기다리고 있었다.'],
  cups: ['커피 두 잔', '손님 자리의 잔은 비었고 서도현 자리의 잔은 그대로다. 싸운 흔적은 없다.'],
  coat: ['걸려 있는 외투', '사흘 내내 비가 왔는데 외투가 마른 채 걸려 있다. 주머니에는 집 열쇠와 지갑까지 있다.'],
  key: ['숨겨 둔 서재 열쇠', '열쇠는 로스터 배출구 안쪽, 뜨거워져야 열리는 자리에 있었다. 로스터를 아는 사람만 숨길 수 있다.'],
  board: ['칠판', '밤배 블렌드. 혀가 만나는 순서는 신맛, 단맛, 고소한 맛, 흙내. 남은 스푼 수가 철제함을 연다.'],
  tasting: ['커핑 기록', '에티오피아는 신맛, 콜롬비아는 단맛, 브라질은 고소한 맛, 수마트라는 흙내. 맨 아래에 “자루 수가 세 번 세어도 안 맞는다”고 적혀 있다.'],
  spoon: ['계량 스푼', '손잡이에 “한 스푼 10g”이라고 새겨져 있다.'],
  jars: ['원두 병', '병마다 “빈 병 400g”이라는 꼬리표가 달려 있다.'],
  deskmemo: ['책상 위 메모', '손님은 밤 10시에 왔다. 물 끓이는 데 6분, 커피 내리는 데 4분, 이야기 25분. 그가 일어선 시각에 시계가 장부를 내어 준다.'],
  clocktag: ['시계 꼬리표', '“이 시계는 늘 7분 빠르게 맞춰 둔다. 배는 기다려 주지 않으니까.”'],
  ledgers: ['두 권의 장부', '원본과 사본에서 수마트라 자루 수만 다르다. 넉 달 동안 모두 스무 자루가 사본에서 사라졌다.'],
  safetag: ['금고 명패', '달마다 모자란 자루 수가 번호가 된다. 읽는 순서는 명패에 새겨져 있다.'],
  bill: ['선하증권', '배가 들른 항구 네 곳이 적혀 있다. 생두는 자루당 60kg인데 스무 자루만 72kg이다. 화물 주인의 서명은 한기태.'],
  chart: ['해도', '남중국해에서 인천까지의 바다. 항구 이름과 위도, 경도가 적혀 있다.'],
  photo71: ['1971년 사진', '“가게 여는 날. 서도현, 한기태.” 함께 가게를 연 두 사람이 나란히 서 있다.'],
  prints: ['젖은 발자국', '창틀에서 시작해 책장 앞에서 끊긴다. 아직 마르지 않았으니 오늘 밤의 것이다.'],
  chair: ['따뜻한 의자', '의자에 온기가 남아 있고 물기는 없다. 앉아 있던 사람은 비를 맞지 않았다.'],
  pipes: ['배관 안내판', '배수구로 이어진 밸브만 열 것. 다른 밸브를 열면 물이 들어온다.'],
  count: ['서도현의 쪽지', '“자루 수가 또 안 맞는다. 세 번 세었다. 기태에게 물어봐야겠다.” 서도현은 금괴를 모르고 있었다.'],
  scale: ['저울 안내', '보통 자루는 60kg. 선하증권에 따로 적힌 자루는 72kg이다.'],
  gold: ['자루 속의 금괴', '수마트라 자루 속, 생두 사이에 금괴 12kg이 숨어 있었다.'],
  signs: ['등불 신호표', '배가 부르면 받은 신호를 그대로 되돌려 준 다음, 바로 이어서 답을 보낸다.'],
  log: ['로스팅 일지', '43번: 화력 8 → 6 → 3, 배출 214℃. 42번: 배출 228℃. 44번은 43번과 똑같이 볶되, 배출만 42번과 43번의 딱 가운데로.'],
};

// star: 뒤로 갈수록 어려워진다 (1~5)
const QUESTS = [
  { id: 'power', star: 1, title: '작업실에 불을 켠다', when: s => !s.power, hints: () => [
    '벽에 배전함이 있습니다. 무엇이 빠졌는지 들여다보세요.',
    '빈칸에 맞는 퓨즈가 필요합니다. 창가 작업대에 서랍이 있습니다.',
    '작업대 서랍을 열어 유리 퓨즈를 집고, 동쪽 벽 배전함의 빈칸을 누르세요.'] },
  { id: 'cabinet', star: 2, title: '네 자리 철제함을 연다', when: s => !s.cabinet, hints: s => [
    hard(s) ? '칠판이 말하는 “순서”와 “스푼 수”를 원두 병에서 찾아보세요. 칠판 맨 아랫줄의 조건도 놓치지 마세요.' : '칠판이 말하는 “순서”와 “남은 스푼 수”를 원두 병에서 찾아보세요.',
    '이제 저울이 켜집니다. 병을 올린 무게에서 빈 병 400g을 빼고, 한 스푼 10g으로 나누세요. 산지별 맛은 커핑 기록에 있습니다.',
    `에티오피아 3, 콜롬비아 7, 브라질 2, 수마트라 9스푼입니다. 암호는 ${codeOf(s)}입니다.`] },
  { id: 'roast', star: 2, title: '44번, 마지막 배치를 볶는다', when: s => !s.roasted, hints: () => [
    '철제함 안의 일지와 시동 열쇠를 챙기세요. 44번을 어떻게 볶을지는 일지 아래쪽에 있습니다.',
    '화력은 43번 그대로입니다. 150℃와 196℃를 지날 때 바꾸고, 배출은 228℃와 214℃의 가운데에서 합니다.',
    '화력 8로 시작해 150℃에서 6, 196℃에서 3으로 낮춘 뒤 221℃에서 배출 손잡이를 당기세요.'] },
  { id: 'exit', star: 3, title: '그날 밤을 추리하고 서재로 간다', when: s => !s.done, hints: () => [
    '냉각판에 떨어진 것을 챙기고, 그날 밤의 흔적을 모으세요. 사람이 머문 자리를 보세요.',
    '남쪽의 전화기 옆 메모, 탁자 위 커피 두 잔, 벽에 걸린 외투를 확인하세요.',
    '손님을 만났고, 밖으로 나가지 않았으며, 열쇠를 숨길 틈이 있었습니다. 스스로 서재 쪽에 몸을 숨긴 것입니다.'] },
  { id: 'clock', star: 3, title: '멈춘 괘종시계를 움직인다', when: s => !s.clock, hints: s => [
    hard(s) ? '책상 위 메모에 그날 밤의 시간이 적혀 있습니다. 시계에 달린 꼬리표도 읽어 보세요.' : '책상 위 메모에 그날 밤의 시간이 차례로 적혀 있습니다.',
    '손님이 온 밤 10시에 6분, 4분, 25분을 차례로 더하세요.',
    '바늘을 10시 35분에 맞추고 추를 흔드세요.'] },
  { id: 'safe', star: 4, title: '두 장부를 견주어 금고를 연다', when: s => !s.safe, hints: s => [
    hard(s) ? '장부를 겹쳐 보면 달라지는 숫자가 있습니다. 비고란에 까닭이 적힌 차이는 빼세요. 읽는 순서는 금고 명패에 있습니다.' : '시계 아래 칸의 원본을 챙겨 책상 위 사본과 겹쳐 보세요. 달라지는 숫자가 있습니다.',
    '다른 것은 수마트라 자루 수뿐입니다. 8월부터 11월까지 원본에서 사본을 빼세요.',
    `차이는 6, 2, 8, 4입니다. 금고 번호는 ${safeOf(s)}입니다.`] },
  { id: 'route', star: 4, title: '밤배의 뱃길을 책장에서 찾는다', when: s => !s.shelf, hints: s => [
    hard(s) ? '선하증권의 날짜로 순서를 먼저 바로잡고, 위도와 경도를 벽의 해도에서 찾으세요. 책장에 같은 이름의 책이 있습니다.' : '금고 안 선하증권에 배가 들른 곳이 적혀 있습니다. 벽의 해도와 책장을 견주어 보세요.',
    '첫 항구는 수마트라섬 북쪽, 마지막 항구는 이 창밖에 있습니다.',
    '벨라완, 싱가포르, 가오슝, 인천 순서로 책을 당기세요.'] },
  { id: 'truth', star: 5, title: '그날 밤과 오늘 밤을 밝힌다', when: s => !s.end, hints: () => [
    '두 장부, 선하증권의 서명, 책상 위 사진, 창틀의 발자국. 네 가지를 모두 살핀 뒤 계단으로 가세요.',
    '선하증권의 서명과 사진에 적힌 이름을 견주세요. 자루 무게도 이상합니다.',
    '손님은 동업자 한기태, 자루에는 콩보다 무거운 물건. 그리고 오늘 밤에는 창으로 한 사람이 더 들어왔습니다.'] },
  { id: 'drain', star: 4, title: '지하 창고의 물을 뺀다', when: s => !s.drain, hints: s => [
    hard(s) ? '북쪽 벽의 배관을 보세요. 이름표는 사람이 달지만 관은 거짓말을 하지 않습니다.' : '북쪽 벽의 배관을 보세요. 밸브마다 관이 하나씩 나와 서로 엇갈려 지나갑니다.',
    '바닥의 배수구에서 거꾸로 따라 올라가면 쉽습니다. 관이 겹치는 곳에서는 앞뒤를 구별하세요.',
    '왼쪽에서 네 번째 밸브가 배수구로 이어집니다.'] },
  { id: 'gold', star: 4, title: '금괴가 든 자루 더미를 찾는다', when: s => !s.gold, hints: s => [
    hard(s) ? '저울은 한 번뿐입니다. 더미마다 다른 수의 자루를 올리면, 넘치는 무게가 더미를 알려 줍니다.' : easy(s) ? '더미마다 한 자루씩 저울에 올려 보세요. 60kg보다 무거운 더미가 있습니다.' : '여러 더미의 자루를 한꺼번에 올릴 수 있습니다. 60kg으로 나누어떨어지지 않으면 그 안에 있습니다.',
    '금괴 자루는 한 자루마다 12kg이 더 나갑니다. 가에서 1자루, 나에서 2자루, 다에서 3자루처럼 올려 보세요.',
    `넘치는 무게를 12로 나눈 수가 답입니다. 금괴는 ‘${PILES[goldOf(s)]}’ 더미에 있습니다.`] },
  { id: 'ship', star: 5, title: '금괴를 실으러 온 배를 돌려보낸다', when: s => !s.ship, hints: s => [
    hard(s) ? '신호는 밤마다 바뀝니다. 신호표 아래 글에서 오늘이 몇째 밤인지 세어 보세요. 오늘은 11월 12일입니다.' : '쇠창살 너머 배의 등불이 길고 짧게 깜빡입니다. 옆에 걸린 신호표를 먼저 읽어 보세요.',
    '먼저 배가 보낸 신호 네 번을 그대로 되돌리고, 이어서 ‘기다려라’ 네 번을 보냅니다.',
    `${replyOf(s).map(x => x > 1 ? '길게' : '짧게').join(', ')} 순서로 보내세요.`] },
  { id: 'face', star: 5, title: '한기태의 거짓말을 뒤집는다', when: s => !s.face, hints: s => [
    hard(s) ? '안쪽 방문 앞에서 한기태의 말을 들으세요. 네 마디 가운데 하나는 참말입니다.' : '안쪽 방문 앞에서 한기태의 말을 듣고, 말마다 어긋나는 단서를 수첩에서 고르세요.',
    '그날 밤의 손님은 메모에, 사라진 자루는 두 장부에, 서도현이 몰랐다는 것은 자루를 세던 기록에 있습니다.',
    '“오지 않았다”에는 전화 메모, “자루 수는 그대로”에는 두 권의 장부, “다 알고 있었다”에는 커핑 기록이나 저울 옆 쪽지를 내미세요.'] },
];

export const newGame = (level = 'normal') => ({ v: 1, level, room: 'a', power: false, cabinet: false, lit: false, roasted: false, done: false, clock: false, clockAt: 260, safe: false, shelf: false, pulled: [], end: false, misses2: 0, drain: false, water: 0, weighed: [], gold: false, ship: false, lie: 0, face: false, brewed: false, ending: null, misses3: 0, jar: null, items: [], taken: [], clues: [], hints: {}, misses: 0, secs: 0 });
export const quest = s => QUESTS.find(q => q.when(s)) ?? null;
export const questNo = s => { const i = QUESTS.findIndex(q => q.when(s)); return i < 0 ? QUESTS.length : i; };
export const questCount = QUESTS.length;
export const record = s => QUESTS.map(q => ({ title: q.title, hints: s.hints[q.id] ?? 0, done: !q.when(s) }));
export const starOf = s => { const q = quest(s); return q ? Math.max(1, Math.min(5, q.star + (hard(s) ? 1 : easy(s) ? -1 : 0))) : 0; };

export function hint(s) {
  const q = quest(s); if (!q) return { state: s, text: s.ending ? '모든 퀘스트를 마쳤습니다.' : s.brewed ? '이제 한 가지를 정하면 됩니다.' : '안쪽 방 탁자에서 커피를 내리세요.', level: 0 };
  const max = LEVELS[s.level].hints, n = Math.min(max, (s.hints[q.id] ?? 0) + 1);
  return { state: { ...s, hints: { ...s.hints, [q.id]: n } }, text: q.hints(s)[n - 1], level: n, max };
}

const LATER = ['level', 'room', 'clock', 'clockAt', 'safe', 'shelf', 'pulled', 'end', 'misses2', 'drain', 'water', 'weighed', 'gold', 'ship', 'lie', 'face', 'brewed', 'ending', 'misses3'];
export function load(json) {
  try {
    const o = JSON.parse(json), n = newGame();
    if (!o || o.v !== 1) return null;
    for (const k in n) {
      if (LATER.includes(k) && o[k] === undefined) { o[k] = n[k]; continue; }   // 서재가 생기기 전의 저장
      if (k === 'jar') { if (o.jar !== null && !JARS[o.jar]) return null; continue; }
      if (k === 'ending') { if (![null, 'wait', 'call'].includes(o.ending)) return null; continue; }
      if (typeof o[k] !== typeof n[k] || Array.isArray(o[k]) !== Array.isArray(n[k]) || o[k] === null) return null;
    }
    if (!LEVELS[o.level] || !['a', 'b', 'c'].includes(o.room) || !o.pulled.every(p => PORTS[p]) || !Number.isFinite(o.clockAt) || !Number.isFinite(o.secs)) return null;
    if (!o.weighed.every(w => Array.isArray(w) && w.length === 6 && w.every(n => Number.isInteger(n) && n >= 0 && n <= PICK)) || !Number.isInteger(o.water) || !Number.isInteger(o.lie) || o.lie < 0 || o.lie > 4) return null;
    if (o.room === 'c' && !o.end) o.room = 'b';
    if (o.room === 'b' && !o.done) o.room = 'a';
    return Object.fromEntries(Object.keys(n).map(k => [k, o[k]]));
  } catch { return null; }
}

const say = text => ({ k: 'say', text });
const withClue = (s, id) => s.clues.includes(id) ? s : { ...s, clues: [...s.clues, id] };

export function act(s, a) {
  const no = text => ({ state: s, events: [say(text)] });
  const ok = (p, ...events) => ({ state: { ...s, ...p }, events });
  switch (a.t) {
    case 'clue': return s.clues.includes(a.id) || !CLUES[a.id] ? { state: s, events: [] } : { state: withClue(s, a.id), events: [{ k: 'clue', id: a.id }] };
    case 'take': {
      if (!ITEMS[a.id] || s.taken.includes(a.id)) return { state: s, events: [] };
      if (a.id === 'starter' && !s.cabinet || a.id === 'study' && !s.roasted || a.id === 'ledger' && !s.clock) return { state: s, events: [] };
      const p = { items: [...s.items, a.id], taken: [...s.taken, a.id] };
      const n = { ...s, ...p };
      return { state: a.id === 'study' ? withClue(n, 'key') : n, events: [{ k: 'took', id: a.id }] };
    }
    case 'fuse':
      if (s.power) return no('퓨즈가 제자리에 있다. 전기가 흐른다.');
      if (!s.items.includes('fuse')) return no('세 칸 중 한 칸이 비었다. 맞는 퓨즈가 있어야 한다.');
      return ok({ power: true, items: s.items.filter(x => x !== 'fuse') }, { k: 'power' });
    case 'weigh':
      if (!s.power) return no('저울이 꺼져 있다. 전기부터 살려야 한다.');
      return ok({ jar: s.jar === a.jar ? null : a.jar }, { k: 'weigh' });
    case 'code':
      if (s.cabinet) return { state: s, events: [] };
      return a.digits.join('') === codeOf(s) ? ok({ cabinet: true }, { k: 'cabinet' }) : ok({}, { k: 'wrong' });
    case 'ignite':
      if (s.lit) return { state: s, events: [] };
      if (!s.power) return no('로스터에 전기가 들어오지 않는다.');
      if (!s.items.includes('starter')) return no('시동 열쇠가 꽂혀 있지 않다.');
      return ok({ lit: true, items: s.items.filter(x => x !== 'starter') }, { k: 'lit' });
    case 'roasted':
      return s.lit && !s.roasted && a.result === 'ok' ? ok({ roasted: true }, { k: 'roasted' }) : { state: s, events: [] };
    case 'door': {
      if (s.done) return { state: s, events: [{ k: 'end' }] };
      if (!s.items.includes('study')) return no('잠겨 있다. 명패에 “서재”라고 적혀 있다.');
      const left = EVIDENCE.filter(x => !s.clues.includes(x)).length;
      return left ? no(`열기 전에, 그날 밤의 흔적을 더 살펴보자. 아직 ${left}가지를 놓쳤다.`) : { state: s, events: [{ k: 'deduce' }] };
    }
    case 'answer':
      if (s.done || !s.items.includes('study') || EVIDENCE.some(x => !s.clues.includes(x))) return { state: s, events: [] };
      return a.id === 'hid' ? ok({ done: true }, { k: 'end' }) : ok({ misses: s.misses + 1 }, { k: 'miss', id: a.id });
    // ---- 서재 ----
    case 'enter': return s.done ? ok({ room: 'b', items: s.items.filter(x => x !== 'study') }) : { state: s, events: [] };
    case 'leave': return ok({ room: 'a' });
    case 'turn': return s.clock ? { state: s, events: [] } : ok({ clockAt: ((s.clockAt + a.by) % 720 + 720) % 720 });
    case 'swing':
      if (s.clock) return no('추가 고르게 흔들린다. 시계가 다시 간다.');
      return s.clockAt === clockOf(s) ? ok({ clock: true }, { k: 'clock' }) : ok({}, { k: 'clockno' });
    case 'compare': return s.items.includes('ledger') ? { state: s, events: [{ k: 'compare' }] } : no('사본이다. 견주어 볼 원본이 있어야 한다.');
    case 'safe':
      if (s.safe) return { state: s, events: [] };
      return a.digits.join('') === safeOf(s) ? ok({ safe: true }, { k: 'safe' }) : ok({}, { k: 'safeno' });
    case 'pull': {
      if (s.shelf || !PORTS[a.id] || s.pulled.includes(a.id)) return { state: s, events: [] };
      const p = [...s.pulled, a.id], good = p.every((x, i) => x === ROUTE[i]);
      if (good && p.length === 4) return ok({ pulled: p, shelf: true }, { k: 'pull', id: a.id }, { k: 'shelf' });
      if (!good && (easy(s) || p.length === 4)) return ok({ pulled: [] }, { k: 'pull', id: a.id }, { k: 'pullno', at: p.length });
      return ok({ pulled: p }, { k: 'pull', id: a.id });
    }
    case 'unpull': return ok({ pulled: s.pulled.filter(x => x !== a.id) }, { k: 'unpull', id: a.id });
    case 'stairs': {
      if (!s.shelf) return { state: s, events: [] }; if (s.end) return { state: s, events: [{ k: 'end2' }] };
      const left = EVIDENCE2.filter(x => !s.clues.includes(x)).length;
      return left ? no(`내려가기 전에 이 방의 흔적을 마저 살펴보자. 아직 ${left}가지를 놓쳤다.`) : { state: s, events: [{ k: 'deduce2' }] };
    }
    case 'answer2': {
      if (s.end || !s.shelf || EVIDENCE2.some(x => !s.clues.includes(x))) return { state: s, events: [] };
      const bad = asked(s).filter(q => a.pick[q.id] !== q.right).map(q => q.id);
      return bad.length ? ok({ misses2: s.misses2 + 1 }, { k: 'miss2', bad: hard(s) ? [] : bad }) : ok({ end: true }, { k: 'end2' });
    }
    // ---- 지하 창고 ----
    case 'down': return s.end ? ok({ room: 'c' }) : { state: s, events: [] };
    case 'up': return s.done ? ok({ room: 'b' }) : { state: s, events: [] };
    case 'valve': {
      if (s.drain) return no('배수관이 열려 있다. 물은 다 빠졌다.');
      if (!VALVES[a.n]) return { state: s, events: [] };
      return VALVES[a.n] === 'drain' ? ok({ drain: true, water: 0 }, { k: 'drain', n: a.n }) : ok({ water: Math.min(4, s.water + 1), misses3: s.misses3 + 1 }, { k: 'flood', n: a.n, to: VALVES[a.n] });
    }
    case 'load': {
      if (!s.drain) return no('저울 발판이 물에 잠겨 있다. 물부터 빼야 한다.');
      if (s.gold || !a.pick?.some(n => n > 0) || a.pick.length !== 6 || a.pick.some(n => !Number.isInteger(n) || n < 0 || n > PICK)) return { state: s, events: [] };
      if (s.weighed.length >= weighings(s)) return no('저울을 쓸 기회를 다 썼다. 이제 한 더미를 골라야 한다.');
      return ok({ weighed: [...s.weighed, a.pick] }, { k: 'load', kg: loadOf(s, a.pick), pick: a.pick });
    }
    case 'open': {
      if (!s.drain || s.gold || !PILES[a.i]) return { state: s, events: [] };
      if (a.i !== goldOf(s)) return ok({ weighed: [], misses3: s.misses3 + 1 }, { k: 'plain', i: a.i });
      return { state: withClue({ ...s, gold: true, items: [...s.items, 'gold'] }, 'gold'), events: [{ k: 'gold', i: a.i }] };
    }
    case 'signal': {
      if (s.ship) return no('바다는 캄캄하다. 배는 돌아갔다.');
      if (!s.gold) return no('무엇을 실으러 온 배인지 아직 모른다. 자루부터 확인하자.');
      const want = replyOf(s), good = a.seq.length === want.length && a.seq.every((x, i) => x === want[i]);
      if (good) return ok({ ship: true }, { k: 'ship' });
      const w = n => SIGNS[n][1][nightOf(s)], tail = a.seq.slice(4).join('');
      return ok({ misses3: s.misses3 + 1 }, { k: 'shipno', why: CALL.some((x, i) => x !== a.seq[i]) ? 'call' : a.seq.length !== 8 ? 'len' : !hard(s) && Object.keys(SIGNS).some(n => w(n).join('') === tail) ? 'other' : 'code' });
    }
    case 'talk': return s.face ? { state: s, events: [] } : !s.ship ? no('안에서 두 사람의 말소리가 들린다. 바깥에 배가 와 있는 한 한기태는 물러서지 않을 것이다.') : { state: s, events: [{ k: 'talk' }] };
    case 'refute': {                       // id: 내민 단서, null 이면 그냥 듣는다
      if (s.face || !s.ship || a.id && !s.clues.includes(a.id)) return { state: s, events: [] };
      const L = liesOf(s), q = L[s.lie], good = q.right.length ? q.right.includes(a.id) : a.id === null;
      if (!good) return ok({ misses3: s.misses3 + 1, lie: hard(s) ? 0 : s.lie }, { k: 'lieno', truth: !q.right.length, passed: a.id === null, again: hard(s) && s.lie > 0 });
      return s.lie + 1 >= L.length ? ok({ lie: L.length, face: true }, { k: 'lie', back: q.back }, { k: 'face' }) : ok({ lie: s.lie + 1 }, { k: 'lie', back: q.back });
    }
    case 'brew': return s.face && !s.brewed ? ok({ brewed: true }, { k: 'brew' }) : s.brewed ? { state: s, events: [{ k: 'choose' }] } : { state: s, events: [] };
    case 'choose': return s.brewed && !s.ending && ['wait', 'call'].includes(a.id) ? ok({ ending: a.id }, { k: 'finale' }) : { state: s, events: [] };
  }
  return { state: s, events: [] };
}

// ---- 로스팅 ----
export const TARGET = [8, 6, 3];
const EDGE = [150, 196], BASE = { drop: 3, grace: 4.5 };
export const phaseOf = t => t < EDGE[0] ? 0 : t < EDGE[1] ? 1 : 2;
export const newRoast = gas => ({ temp: 90, gas, time: 0, bad: [0, 0, 0], done: false, result: null });
export const setGas = (r, gas) => r.done ? r : { ...r, gas: Math.max(0, Math.min(9, Math.round(gas))) };
export function roastTick(r, dt) {
  if (r.done) return r;
  dt = Math.min(dt, 0.1);
  const p = phaseOf(r.temp), bad = r.bad.slice();
  if (r.gas !== TARGET[p]) bad[p] += dt;
  const n = { ...r, bad, time: r.time + dt, temp: r.temp + r.gas * 0.45 * dt };
  return n.temp >= 240 ? { ...n, done: true, result: 'burnt' } : n;
}
export function dropRoast(r, L = BASE) {
  if (r.done) return r;
  const g = r.bad.findIndex(b => b > L.grace);
  const result = r.temp < 221 - L.drop ? 'early' : r.temp > 221 + L.drop ? 'late' : g >= 0 ? 'gas' + g : 'ok';
  return { ...r, done: true, result };
}
