// 칠판, 메모, 눈금판 등 글자가 있는 모든 면. 3D 표면과 확대 화면이 같은 그림을 쓴다.
import { JARS } from './rules.js';
import { studyPapers } from './papers2.js';
import { cellarPapers } from './papers3.js';
let LV = 'normal'; export const setLevel = l => { LV = l; };   // 난이도에 따라 문서 내용이 조금씩 다르다
const HAND = '"Nanum Pen Script","Apple SD Gothic Neo",cursive', SERIF = '"Gowun Batang","AppleMyungjo",serif', SANS = '"Noto Sans KR","Apple SD Gothic Neo",sans-serif';
export const FONTS = [`40px "Nanum Pen Script"`, `40px "Gowun Batang"`, `700 40px "Gowun Batang"`, `700 40px "Noto Sans KR"`];
let sd = 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
function paper(x, w, h, base = [214, 200, 168], stain = 1) {
  x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, w, h); sd = w * 7 + h;
  for (let i = 0; i < 26; i++) { const r = rnd() * w * .5, a = rnd() * w, b = rnd() * h, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(${rnd() > .5 ? '120,90,50' : '240,232,208'},${.09 * stain})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  for (let i = 0; i < w * h / 260; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '70,50,30' : '255,250,235'},${rnd() * .12})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(66,42,16,.38)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
}
function ring(x, a, b, r) { x.save(); x.strokeStyle = 'rgba(82,46,16,.30)'; x.lineWidth = r * .07; x.beginPath(); x.arc(a, b, r, .3, 6.0); x.stroke(); x.strokeStyle = 'rgba(82,46,16,.14)'; x.lineWidth = r * .16; x.beginPath(); x.arc(a, b, r * .95, 1, 5); x.stroke(); x.restore(); }
function T(x, s, a, b, font, col, al = 'left', rot = 0) { x.save(); x.translate(a, b); x.rotate(rot); x.font = font; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, 0, 0); x.restore(); }
const INK = 'rgba(28,26,44,.92)', PRN = 'rgba(38,28,20,.9)', RED = 'rgba(150,34,22,.9)';

// 자루에 찍은 등사 글자: 올 사이로 잉크가 빠져 있다
function stencil(x, w, h, L) {
  x.clearRect(0, 0, w, h); L.forEach(([s, y, z, c]) => { T(x, s, w / 2, h * y, `700 ${z}px ${SANS}`, c, 'center', .012); x.globalAlpha = .22; T(x, s, w / 2 + 3, h * y + 2, `700 ${z}px ${SANS}`, c, 'center', .012); x.globalAlpha = 1; });
  x.globalCompositeOperation = 'destination-out'; sd = 9; for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * .75})`; x.fillRect(Math.floor(rnd() * w / 5) * 5, Math.floor(rnd() * h / 5) * 5, 3, 3); }
  for (let i = 0; i < 46; i++) { const a = rnd() * w, b = rnd() * h, r = 14 + rnd() * 46, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(0,0,0,${.25 + rnd() * .4})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, 2 * r, 2 * r); } x.globalCompositeOperation = 'source-over';
}

const D = {
  board(x, w, h) {
    x.fillStyle = '#1d2a24'; x.fillRect(0, 0, w, h); sd = 5;
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(200,210,200,${rnd() * .045})`; x.lineWidth = 20 + rnd() * 70; x.beginPath(); const a = rnd() * w, b = rnd() * h; x.moveTo(a, b); x.quadraticCurveTo(a + 150, b + (rnd() - .5) * 90, a + 330, b + (rnd() - .5) * 60); x.stroke(); }
    const c = 'rgba(232,230,216,.88)';
    T(x, '밤배 블렌드', w * .07, h * .14, `118px ${HAND}`, c); x.strokeStyle = c; x.lineWidth = 4; x.beginPath(); x.moveTo(w * .07, h * .225); x.quadraticCurveTo(w * .22, h * .245, w * .37, h * .22); x.stroke();
    T(x, '혀가 만나는 순서', w * .07, h * .345, `66px ${HAND}`, 'rgba(226,205,140,.86)');
    ['신맛', '단맛', '고소한 맛', '흙내'].forEach((s, i) => { const X = w * [.13, .345, .585, .84][i]; T(x, s, X, h * .51, `102px ${HAND}`, c, 'center', (i % 2 ? 1 : -1) * .02); if (i < 3) T(x, '→', w * [.24, .46, .73][i], h * .51, `72px ${HAND}`, 'rgba(232,230,216,.6)', 'center'); x.strokeStyle = 'rgba(232,230,216,.5)'; x.lineWidth = 4; x.strokeRect(X - 40, h * .595, 80, 92); });
    T(x, '병에 남은 스푼 수 = 철제함', w * .07, h * (LV === 'hard' ? .835 : .86), `76px ${HAND}`, c); T(x, '※ 정전 때는 저울부터 확인', w * .95, h * .13, `46px ${HAND}`, 'rgba(230,170,150,.75)', 'right');
    if (LV === 'hard') T(x, '단, 내일 아침 한 스푼씩 쓰고 남을 수로', w * .07, h * .945, `60px ${HAND}`, 'rgba(230,170,150,.88)');
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(29,42,36,${rnd() * .7})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
  },
  tasting(x, w, h) {
    paper(x, w, h); T(x, '커핑 기록', w / 2, h * .085, `700 58px ${SERIF}`, PRN, 'center'); T(x, '1994. 11. 8.  서도현', w / 2, h * .14, `28px ${SERIF}`, PRN, 'center');
    x.strokeStyle = 'rgba(38,28,20,.55)'; x.lineWidth = 2; const y0 = h * .19, rh = h * .135; for (let i = 0; i <= 5; i++) { const y = i ? y0 + h * .06 + (i - 1) * rh : y0; x.beginPath(); x.moveTo(w * .08, y); x.lineTo(w * .92, y); x.stroke(); } for (const a of [.08, .42, .92]) { x.beginPath(); x.moveTo(w * a, y0); x.lineTo(w * a, y0 + h * .06 + 4 * rh); x.stroke(); }
    T(x, '산지', w * .25, y0 + h * .03, `700 28px ${SERIF}`, PRN, 'center'); T(x, '한마디', w * .67, y0 + h * .03, `700 28px ${SERIF}`, PRN, 'center');
    [['수마트라', '비 온 뒤의 흙내'], ['에티오피아', '레몬 같은 신맛'], ['브라질', '볶은 땅콩, 고소한 맛'], ['콜롬비아', '캐러멜 단맛']].forEach(([a, b], i) => { const y = y0 + h * .06 + (i + .5) * rh; T(x, a, w * .25, y, `700 36px ${SERIF}`, PRN, 'center'); T(x, b, w * .67, y, `52px ${HAND}`, INK, 'center', -.015 + .01 * i); });
    ring(x, w * .78, h * .87, w * .14); T(x, '장부와 자루 수가 안 맞는다.', w * .1, h * .86, `44px ${HAND}`, RED, 'left', -.03); T(x, '세 번 세어도 그렇다.', w * .1, h * .91, `44px ${HAND}`, RED, 'left', -.03);
  },
  memo(x, w, h) {
    paper(x, w, h, [218, 205, 158]); x.strokeStyle = 'rgba(70,90,120,.22)'; for (let i = 3; i < 13; i++) { x.beginPath(); x.moveTo(0, i * h / 13); x.lineTo(w, i * h / 13); x.stroke(); }
    T(x, '통화 메모', w * .09, h * .13, `700 40px ${SERIF}`, PRN); ['11월 9일 저녁 전화', '오늘 밤 10시에 온다고 함', '장부 원본을 들고 온다', '커피는 두 잔 준비', '문은 열어 둘 것'].forEach((s, i) => T(x, s, w * .09, h * (.27 + i * .125), `58px ${HAND}`, INK, 'left', -.02)); T(x, '믿어도 될까?', w * .88, h * .91, `62px ${HAND}`, RED, 'right', -.05);
  },
  log(x, w, h) {
    paper(x, w, h); T(x, '로스팅 일지', w * .08, h * .075, `700 56px ${SERIF}`, PRN); T(x, '밤배 로스터리', w * .92, h * .078, `28px ${SERIF}`, PRN, 'right');
    const X = [.08, .20, .42, .72, .92], y0 = h * .125, r = h * .075; x.strokeStyle = 'rgba(38,28,20,.5)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(w * .08, y0 + i * r); x.lineTo(w * .92, y0 + i * r); x.stroke(); } X.forEach(a => { x.beginPath(); x.moveTo(w * a, y0); x.lineTo(w * a, y0 + 4 * r); x.stroke(); });
    [['번호', '원두', '화력', '배출'], ['41', '에티오피아', '8 → 5 → 2', '205℃'], ['42', '수마트라', '9 → 6 → 4', '228℃'], ['43', '콜롬비아', '8 → 6 → 3', '214℃']].forEach((R, i) => R.forEach((s, j) => T(x, s, w * (X[j] + X[j + 1]) / 2, y0 + (i + .5) * r, i ? `50px ${HAND}` : `700 28px ${SERIF}`, i ? INK : PRN, 'center')));
    T(x, '화력을 바꾸는 때', w * .08, h * .48, `700 32px ${SERIF}`, PRN); ['처음      노란빛이 돌 때까지, 150℃', '가운데  첫 팝핑이 터질 때까지, 196℃', '끝         콩을 쏟을 때까지'].forEach((s, i) => T(x, s, w * .10, h * (.535 + i * .048), `48px ${HAND}`, INK));
    T(x, '44번, 마지막 배치', w * .08, h * .725, `700 38px ${SERIF}`, RED); ['43번과 똑같이 볶는다.', '다만 배출은 42번과 43번의 딱 가운데.', '그 온도에서만 배출구 안쪽이 열린다.'].forEach((s, i) => T(x, s, w * .10, h * (.785 + i * .052), `54px ${HAND}`, INK, 'left', -.008)); ring(x, w * .85, h * .69, w * .10);
  },
  calendar(x, w, h) {
    paper(x, w, h, [206, 198, 180], .7); x.fillStyle = '#5d2a20'; x.fillRect(0, 0, w, h * .2); T(x, '1994년 11월', w / 2, h * .105, `700 62px ${SERIF}`, '#e4d8bd', 'center');
    '일월화수목금토'.split('').forEach((d, i) => T(x, d, w * (.1 + i * .133), h * .28, `700 28px ${SERIF}`, i ? PRN : RED, 'center')); for (let d = 1; d <= 30; d++) { const c = (d + 1) % 7, r = Math.floor((d + 1) / 7); T(x, String(d), w * (.1 + c * .133), h * (.38 + r * .115), `34px ${SERIF}`, c ? PRN : RED, 'center'); if (d === 9) { x.strokeStyle = RED; x.lineWidth = 5; x.beginPath(); x.ellipse(w * (.1 + c * .133), h * (.38 + r * .115), 30, 27, .3, 0, 6.6); x.stroke(); T(x, '밤 10시', w * (.1 + c * .133) + 6, h * (.38 + r * .115) + 42, `30px ${HAND}`, RED, 'center', -.06); } }
  },
  coatnote(x, w, h) { paper(x, w, h, [205, 188, 150]); T(x, '외투 주머니', w / 2, h * .16, `700 42px ${SERIF}`, PRN, 'center'); ['집 열쇠 한 벌', '지갑, 현금 그대로', '버스 회수권 두 장'].forEach((s, i) => T(x, s, w / 2, h * (.38 + i * .16), `60px ${HAND}`, INK, 'center')); },
  door_sign(x, w, h) { x.fillStyle = '#6c5426'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2c200c'; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24); T(x, '서  재', w / 2, h * .53, `700 ${h * .5}px ${SERIF}`, '#1c1408', 'center'); },
  sack_label(x, w, h) { stencil(x, w, h, [['수마트라', .26, 104, 'rgba(26,24,34,.9)'], ['60KG', .54, 128, 'rgba(26,24,34,.9)'], ['인천항', .79, 70, 'rgba(120,26,18,.88)']]); },
  print_a(x, w, h) { stencil(x, w, h, [['에티오피아', .24, 96, 'rgba(26,24,34,.9)'], ['ETHIOPIA', .42, 64, 'rgba(26,24,34,.9)'], ['60KG', .61, 112, 'rgba(26,24,34,.9)'], ['1994 · 인천항', .81, 52, 'rgba(120,26,18,.88)']]); },
  license(x, w, h) { paper(x, w, h, [204, 196, 172], .8); x.strokeStyle = 'rgba(90,60,24,.75)'; x.lineWidth = 7; x.strokeRect(26, 26, w - 52, h - 52); x.lineWidth = 2; x.strokeRect(40, 40, w - 80, h - 80); T(x, '영업신고증', w / 2, h * .25, `700 58px ${SERIF}`, PRN, 'center'); ['상호  밤배 로스터리', '업종  커피 볶음', '1971년 4월 2일'].forEach((s, i) => T(x, s, w / 2, h * (.45 + i * .125), `32px ${SERIF}`, PRN, 'center')); x.strokeStyle = 'rgba(160,30,20,.75)'; x.lineWidth = 5; x.strokeRect(w * .74, h * .66, 74, 74); T(x, '印', w * .74 + 37, h * .66 + 39, `700 46px ${SERIF}`, 'rgba(160,30,20,.75)', 'center'); },
  photo(x, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b7a582'); g.addColorStop(.62, '#8f7c5c'); g.addColorStop(.64, '#6a593f'); g.addColorStop(1, '#4a3d2a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.filter = 'blur(2.2px)';
    x.fillStyle = '#5a4c37'; x.fillRect(w * .08, h * .20, w * .84, h * .47); x.fillStyle = '#7d6c50'; for (const a of [.13, .70]) x.fillRect(w * a, h * .30, w * .17, h * .26); x.fillStyle = '#2f2619'; x.fillRect(w * .42, h * .30, w * .17, h * .38); x.fillStyle = '#3a2f20'; x.fillRect(w * .08, h * .17, w * .84, h * .07);
    const man = (a, k, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, h * .42, w * .026 * k, h * .052 * k, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(a - w * .055 * k, h * .52); x.quadraticCurveTo(a, h * .455, a + w * .055 * k, h * .52); x.lineTo(a + w * .046 * k, h * .72); x.lineTo(a + w * .034 * k, h * .92); x.lineTo(a - w * .034 * k, h * .92); x.lineTo(a - w * .046 * k, h * .72); x.fill(); x.fillStyle = 'rgba(205,184,145,.8)'; x.beginPath(); x.ellipse(a, h * .428, w * .018 * k, h * .036 * k, 0, 0, 7); x.fill(); };
    man(w * .40, 1.05, '#241c12'); man(w * .60, 1, '#33291b'); x.fillStyle = 'rgba(200,180,140,.55)'; x.fillRect(w * .575, h * .55, w * .05, h * .22); x.filter = 'none'; sd = 77; for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '240,220,180' : '30,20,8'},${rnd() * .16})`; x.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    const v = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,18,6,.62)'); x.fillStyle = v; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9ba98'; x.lineWidth = 22; x.strokeRect(0, 0, w, h);
  },
  scale_lcd(x, w, h, v) { x.fillStyle = v === undefined ? '#1a211c' : '#7fae94'; x.fillRect(0, 0, w, h); if (v !== undefined) T(x, `${v} g`, w * .92, h * .54, `700 ${h * .74}px ui-monospace,Menlo,monospace`, '#0b1611', 'right'); },
  badge_txt(x, w, h) { x.fillStyle = '#5b431d'; x.fillRect(0, 0, w, h); T(x, '밤배 로스터리  1971', w / 2, h * .54, `700 ${h * .5}px ${SERIF}`, '#1d1306', 'center'); },
  perf(x, w, h) { x.fillStyle = '#77736a'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h / 2, w * .1, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(210,205,190,.28)'); g.addColorStop(.6, 'rgba(120,95,65,.12)'); g.addColorStop(1, 'rgba(25,15,8,.55)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#050403'; const s = w / 116, r = s * .27; for (let j = 0, y = 0; y < h; j++, y += s * .866) for (let X = j % 2 ? s / 2 : 0; X < w; X += s) { x.beginPath(); x.arc(X, y, r, 0, 7); x.fill(); }
    x.lineWidth = w * .002; for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(225,220,205,${.03 + .05 * ((i * 37) % 10) / 10})`; x.beginPath(); x.arc(w / 2, h / 2, w * (.1 + .37 * ((i * 61) % 97) / 97), i, i + 1.2 + (i % 4)); x.stroke(); } },
  gauge(x, w, h) {
    x.fillStyle = '#a89b7a'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,45,15,.5)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const A = t => (gaugeAngle(t) - 90) * Math.PI / 180, R = w * .5; for (let t = 60; t <= 260; t += 2) { const a = A(t), big = t % 20 === 0, mid = t % 10 === 0; x.strokeStyle = '#1c150c'; x.lineWidth = big ? 6 : 2; x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * R * .86, h / 2 + Math.sin(a) * R * .86); x.lineTo(w / 2 + Math.cos(a) * R * (big ? .72 : mid ? .77 : .81), h / 2 + Math.sin(a) * R * (big ? .72 : mid ? .77 : .81)); x.stroke(); if (big) T(x, String(t), w / 2 + Math.cos(a) * R * .57, h / 2 + Math.sin(a) * R * .57, `700 40px ${SANS}`, '#1c150c', 'center'); }
    for (const t of [150, 196]) { const a = A(t); x.fillStyle = '#9b2a1a'; x.beginPath(); x.arc(w / 2 + Math.cos(a) * R * .9, h / 2 + Math.sin(a) * R * .9, 9, 0, 7); x.fill(); } T(x, '℃', w / 2, h * .70, `700 44px ${SERIF}`, '#1c150c', 'center');
  },
  gasplate(x, w, h) { x.fillStyle = '#16150f'; x.fillRect(0, 0, w, h); for (let i = 0; i <= 9; i++) { const a = (knobAngle(i) - 90) * Math.PI / 180; T(x, String(i), w / 2 + Math.cos(a) * w * .37, h / 2 + Math.sin(a) * w * .37, `700 ${w * .115}px ${SANS}`, '#d8c89c', 'center'); } T(x, '화력', w / 2, h * .89, `700 ${w * .095}px ${SANS}`, '#c0623a', 'center'); },
  ign_txt(x, w, h) { x.fillStyle = '#16150f'; x.fillRect(0, 0, w, h); T(x, '시동', w / 2, h * .54, `700 ${h * .66}px ${SANS}`, '#d8c89c', 'center'); },
  cab_tag(x, w, h) { x.fillStyle = '#a89f84'; x.fillRect(0, 0, w, h); T(x, '남은 스푼만큼', w / 2, h * .54, `${h * .84}px ${HAND}`, '#1a1626', 'center'); },
  log_cover(x, w, h) { x.fillStyle = '#b8a67e'; x.fillRect(0, 0, w, h); T(x, '로스팅 일지', w / 2, h * .42, `700 70px ${SERIF}`, PRN, 'center'); T(x, '1994', w / 2, h * .72, `48px ${SERIF}`, PRN, 'center'); },
};
for (const k in JARS) D['label_' + k] = (x, w, h) => { paper(x, w, h, [196, 180, 142]); T(x, JARS[k].name, w / 2, h * .40, `700 76px ${SERIF}`, PRN, 'center'); T(x, '빈 병 400g', w / 2, h * .72, `56px ${HAND}`, INK, 'center'); };
for (let i = 0; i < 4; i++) D['digit_' + i] = (x, w, h, v = 0) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5f5a4c'); g.addColorStop(.5, '#cfc6ac'); g.addColorStop(1, '#4e493d'); x.fillStyle = g; x.fillRect(0, 0, w, h); T(x, String(v), w / 2, h * .54, `700 ${h * .74}px ${SANS}`, '#17130d', 'center'); };
export const gaugeAngle = t => -135 + (Math.max(60, Math.min(260, t)) - 60) / 200 * 270;
export const knobAngle = g => -126 + g * 28;
const SIZE = { board: [1600, 1003], tasting: [724, 1000], memo: [560, 700], log: [800, 1140], calendar: [600, 812], coatnote: [620, 620], door_sign: [512, 181], sack_label: [640, 672], print_a: [640, 672], license: [620, 460], photo: [640, 480], scale_lcd: [330, 102], perf: [2048, 2048], badge_txt: [784, 144], gauge: [768, 768], gasplate: [384, 384], ign_txt: [210, 66], cab_tag: [512, 128], log_cover: [480, 288] };
const KIT = { T, paper, ring, rnd, seed: v => { sd = v; }, HAND, SERIF, SANS, INK, PRN, RED, level: () => LV, draw: (n, c) => draw(n, c) };
for (const P of [studyPapers(KIT), cellarPapers(KIT)]) { Object.assign(D, P.D); Object.assign(SIZE, P.SIZE); }
export function draw(name, c, arg) { const [w, h] = SIZE[name] ?? (name.startsWith('label') ? [512, 400] : name.startsWith('digit') ? [160, 250] : [64, 64]); if (c.width !== w) { c.width = w; c.height = h; } (D[name] ?? ((x) => { x.fillStyle = '#998'; x.fillRect(0, 0, w, h); }))(c.getContext('2d'), w, h, arg); return c; }
