// 두 번째 방, 서재: 살펴볼 곳과 물건의 움직임. 규칙은 rules.js 에 있다.
import * as R from './rules.js';
import { draw } from './papers.js';

export function makeStudy(X) {
  const { act, say, found, showDoc, snd, tween, ease, goView, openSheet, $ } = X, P = n => X.parts[n], S = () => X.s, H0 = n => X.home[n];
  let digits = [0, 0, 0, 0];
  const VIEWS = {
    desk: [[.76, .16, 1.50], [1.44, .16, .77]], clock: [[-1.02, -.30, 1.70], [-1.97, -.30, 1.60]], drawer: [[-1.22, -.31, 1.22], [-1.64, -.30, .20]], chart: [[-.28, -.72, 1.68], [-.28, -2.07, 1.76]],
    safe: [[.70, -1.34, 1.05], [1.46, -1.40, .72]], shelf: [[.09, .93, 1.48], [.09, 1.80, 1.36]], window: [[.98, .72, 1.52], [2.12, .56, 1.02]], stairs: [[.08, .95, 1.62], [.08, 2.75, .95]],
  };
  const GAIN = { desk: .05, chart: .35, clock: .7, drawer: .8, shelf: .75, safe: 1.5, window: .6, stairs: .5 }, BACK = { desk: 1.55, shelf: 1.5, chart: 1.55, safe: 1.3 };
  const WALLS = [[1.10, -.72, 1.95, 1.10], [.34, -.22, 1.0, .42], [-2.2, .38, -1.58, 1.34], [-2.2, 1.70, 2.2, 2.1], [-2.2, -.60, -1.72, 0], [-.78, -2.1, .24, -1.56], [.58, -2.1, 1.46, -1.60], [-1.62, -2.1, -1.02, -1.62], [1.40, -1.78, 2.2, -1.06]];
  const hands = at => { P('hour_hand').rotation.x = -at / 720 * 2 * Math.PI; P('minute_hand').rotation.x = -(at % 60) / 60 * 2 * Math.PI; };
  const label = () => { const a = S().clockAt; $('cAt').textContent = `${Math.floor(a / 60) || 12}시 ${String(a % 60).padStart(2, '0')}분`; };
  const bookZ = n => H0('book_' + n).z + (S().pulled.includes(n) ? .055 : 0);
  function books(now) { for (const n in R.PORTS) { const o = P('book_' + n), a = o.position.z, b = bookZ(n); if (now) o.position.z = b; else if (Math.abs(a - b) > .001) tween(.3, t => { o.position.z = a + (b - a) * ease(t); }); } }
  const slide = (n, d) => { P(n).position.x = H0(n).x + d; };
  const sync = () => { P('ledger').visible = !S().taken.includes('ledger'); };
  function shake(o, k = .012) { const x = o.position.x; tween(.35, t => { o.position.x = x + Math.sin(t * 25) * k * (1 - t); }); }

  // ---- 장부 견주기 ----
  let month = 8, seen = new Set();
  function compare() {
    seen = S().clues.includes('ledgers') ? new Set([8, 9, 10, 11]) : new Set(); $('lTabs').replaceChildren(...[8, 9, 10, 11].map(m => { const b = document.createElement('button'); b.textContent = `${m}월`; b.dataset.m = m; b.onclick = () => page(m); return b; }));
    $('lMix').value = 0; openSheet('ledgers'); page(8); snd.play('paper');
  }
  function page(m) { month = m; draw('led_o_' + m, $('lA')); draw('led_c_' + m, $('lB')); mix(); seen.add(m); [...$('lTabs').children].forEach(b => { b.setAttribute('aria-pressed', +b.dataset.m === m); }); snd.play('paper'); if (seen.size === 4) found('ledgers'); }
  const mix = () => { const v = +$('lMix').value; $('lB').style.opacity = v; $('lName').textContent = v < .05 ? '원본' : v > .95 ? '사본' : '겹쳐 보는 중'; };
  $('lMix').oninput = mix; $('lFlip').onclick = () => { $('lMix').value = +$('lMix').value > .5 ? 0 : 1; mix(); snd.play('tick'); };

  // ---- 마지막 추리 ----
  function ask() {
    $('qs').replaceChildren(...R.asked(S()).map(q => { const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = q.q; f.dataset.q = q.id; f.append(l, ...Object.entries(q.a).map(([k, t]) => { const a = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = q.id; i.value = k; a.append(i, t); return a; })); return f; }));
    $('d2msg').textContent = '이 방에서 찾은 증거에 모두 들어맞는 답을 고르세요.'; openSheet('deduce2');
  }
  $('d2go').onclick = () => {
    const pick = {}; document.querySelectorAll('#qs input:checked').forEach(i => { pick[i.name] = i.value; });
    if (Object.keys(pick).length < R.asked(S()).length) { $('d2msg').textContent = '모든 물음에 답을 골라 주세요.'; return; } act({ t: 'answer2', pick });
  };

  // ---- 시계 단추: 누르고 있으면 계속 돈다 ----
  let hold = 0; const turn = by => { act({ t: 'turn', by }); hands(S().clockAt); label(); snd.play('tick'); };
  for (const [id, by] of [['hM', -60], ['hP', 60], ['mM', -1], ['mP', 1]]) {
    const b = $(id), go = () => turn(Math.abs(by) === 60 ? by : by * (S().level === 'hard' ? 1 : 5)), stop = () => { clearInterval(hold); clearTimeout(hold); hold = 0; };
    b.addEventListener('pointerdown', () => { stop(); hold = setTimeout(() => { hold = setInterval(go, 110); }, 420); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(e, stop); b.addEventListener('click', go);
  }
  $('cGo').onclick = () => act({ t: 'swing' });

  const EV = {
    clock: () => { snd.play('chime'); snd.play('drawer', 1.1); say('추가 흔들리고 시계가 한 번 울린다. 아래 칸이 스르르 밀려 나왔다.', 6); tween(1.4, t => slide('clock_drawer', .25 * ease(t))); setTimeout(() => { if (X.view === 'clock') goView('drawer'); }, 1300); },
    clockno: () => { snd.play('wrong'); say('추가 두어 번 흔들리다 멎는다. 바늘이 가리키는 시각이 아닌 모양이다.'); },
    compare, safe: () => { snd.play('lock'); snd.play('door', .4); say('묵직한 빗장이 물러났다. 금고 안에 배에서 나온 서류가 있다.', 6); tween(1.8, t => { P('safe_door').rotation.y = ease(t) * 1.95; }); },
    safeno: () => { snd.play('wrong'); say('손잡이가 꿈쩍도 하지 않는다. 번호가 맞지 않는다.'); },
    pull: () => { snd.play('click'); books(); }, unpull: () => { snd.play('click'); books(); },
    pullno: e => { snd.play('wrong'); setTimeout(() => books(), 350); say(e.at < 4 ? '방금 당긴 책이 도로 밀려 들어간다. 순서가 어긋났다.' : '책 네 권이 한꺼번에 도로 밀려 들어갔다. 뱃길이 맞지 않는다.'); },
    shelf: () => { snd.play('lock', .3); snd.play('drawer', .8); snd.play('drawer', 1.6); setTimeout(() => { goView('stairs'); say('책장이 옆으로 미끄러진다. 그 뒤로 지하로 내려가는 계단이 있다. 아래에 불이 켜져 있다.', 8); }, 700); setTimeout(() => tween(3.4, t => { slide('mover', 1.2 * ease(t)); X.G.W.B = ease(Math.min(1, t * 1.4)); }), 600); },
    deduce2: ask,
    miss2: e => { snd.play('wrong'); document.querySelectorAll('#qs fieldset').forEach(f => f.classList.toggle('bad', e.bad.includes(f.dataset.q))); $('d2msg').textContent = e.bad.length ? `맞지 않는 답이 ${e.bad.length}개 있습니다. 표시한 물음을 수첩의 증거와 다시 견주어 보세요.` : '어딘가 맞지 않는다. 수첩의 증거를 처음부터 다시 견주어 보자.'; },
  };

  const book = n => ({ l: () => `“${R.PORTS[n][0]}” 책${S().pulled.includes(n) ? ' 밀어 넣기' : ''}`, o: 'spine_' + n, z: [.074, .10, .36], in: 'shelf', if: () => !S().shelf, f: () => act({ t: S().pulled.includes(n) ? 'unpull' : 'pull', id: n }) });
  const H = [
    { l: '책상', c: [1.45, .16, .82], z: [.75, 1.7, .22], go: 'desk' }, { l: '따뜻한 의자', c: [.60, .10, .44], z: [.56, .60, .72], f: () => { found('chair'); say('의자에 아직 온기가 남아 있다. 물기는 없다. 방금까지 앉아 있던 사람은 비를 맞지 않았다.', 6); } },
    { l: '괘종시계', c: [-1.98, -.30, 1.45], z: [.42, .56, 1.5], go: 'clock' }, { l: '시계 아래 칸', c: [-1.80, -.30, .26], z: [.5, .5, .4], go: 'drawer', f: () => { if (!S().clock) say('시계 아래 칸. 손잡이가 없고, 안쪽에서 무언가가 붙들고 있다.'); } },
    { l: '해도', c: [-.28, -2.06, 1.80], z: [1.4, .12, 1.05], go: 'chart' }, { l: '금고', c: [1.80, -1.42, .70], z: [.75, .56, .62], go: 'safe' },
    { l: '항구 이름이 적힌 책', c: [.09, 1.82, 1.40], z: [1.0, .3, .42], if: () => !S().shelf, go: 'shelf' }, { l: '책장', c: [-1.35, 1.88, 1.25], z: [1.6, .4, 2.3], f: () => say('항해술, 생두, 기계에 관한 책들. 손때가 고르게 앉았다. 옆 책장 바닥에는 놋쇠 레일이 깔려 있다.') },
    { l: '창문', c: [2.15, .20, 1.55], z: [.25, 1.4, 1.2], go: 'window' }, { l: '지하로 내려가는 계단', c: [.08, 2.2, 1.0], z: [.95, .7, 1.9], if: () => S().shelf, go: 'stairs' },
    { l: '작업실 문', c: [-2.17, -1.30, 1.05], z: [.16, .95, 2.1], f: () => X.travel('a') }, { l: '향 표본과 모형 배', c: [-1.90, .86, 1.45], z: [.6, .95, .5], f: () => say('향을 익히는 표본 병 열두 개와 모형 배 한 척. 뱃머리에 “밤배”라고 새겨져 있다.') },
    { l: '여행 가방', c: [-1.32, -1.82, .35], z: [.62, .35, .6], f: () => say('비어 있다. 짐을 싸려다 만 것 같다. 떠날 생각이 있었던 걸까.') }, { l: '서랍장 위의 물건', c: [-.28, -1.84, 1.10], z: [1.0, .45, .28], f: () => say('나침반과 쌍안경, 불 켜진 작은 등. 바다를 오래 보던 사람의 물건이다.') },
    { l: '책상 위 메모', c: [1.31, -.215, .775], z: [.16, .22, .04], in: 'desk', f: () => showDoc('deskmemo', 'deskmemo') }, { l: () => S().items.includes('ledger') ? '두 장부 견주기' : '장부 사본', c: [1.335, .20, .79], z: [.28, .37, .06], in: 'desk', f: () => act({ t: 'compare' }) },
    { l: '액자 속 사진', o: 'photo71', z: [.10, .20, .24], in: 'desk', f: () => showDoc('photo71', 'photo71') }, { l: '찻잔', c: [1.30, .60, .80], z: [.13, .14, .07], in: 'desk', f: () => say('반쯤 남은 커피. 김은 나지 않지만 아직 미지근하다.') },
    { l: '시계 판', c: [-1.85, -.30, 1.73], z: [.1, .36, .40], in: 'clock', f: () => say(S().clock ? '시계가 다시 간다.' : `시계가 멈춰 있다. ${$('cAt').textContent}을 가리킨다.`) }, { l: '꼬리표', o: 'clocktag', z: [.06, .08, .11], in: 'clock', f: () => showDoc('clocktag', 'clocktag') }, { l: '시계 아래 칸', c: [-1.80, -.30, 1.10], z: [.12, .4, .2], in: 'clock', if: () => S().clock, go: 'drawer' },
    { l: '장부 원본', o: 'ledger', z: [.2, .27, .07], in: 'drawer', if: () => S().clock && !S().taken.includes('ledger'), f: () => act({ t: 'take', id: 'ledger' }) }, { l: '빈 칸', c: [-1.62, -.30, .28], z: [.3, .3, .2], in: 'drawer', if: () => S().taken.includes('ledger'), f: () => say('장부가 들어 있던 자리다. 바닥에 먼지가 네모나게 비어 있다.') }, { l: '닫힌 칸', c: [-1.76, -.30, .26], z: [.1, .32, .24], in: 'drawer', if: () => !S().clock, f: () => say('당겨도 열리지 않는다. 시계 추와 이어져 있는 것 같다.') },
    { l: '해도 읽기', c: [-.28, -2.06, 1.80], z: [1.32, .08, .99], in: 'chart', f: () => showDoc('seachart', 'chart') },
    ...[0, 1, 2, 3].map(i => ({ l: '숫자 돌리기', o: 'dial_' + i, z: [.05, .056, .078], in: 'safe', if: () => !S().safe, f: () => { digits[i] = (digits[i] + 1) % 10; X.G.repaint('dial_' + i, digits[i]); snd.play('tick'); } })),
    { l: '금고 손잡이', c: [1.40, -1.42, .592], z: [.12, .18, .18], in: 'safe', if: () => !S().safe, f: () => act({ t: 'safe', digits }) }, { l: '금고 명패', o: 'safe_tag', z: [.05, .24, .066], in: 'safe', if: () => !S().safe, f: () => showDoc('safe_tag', 'safetag') },
    { l: '선하증권', o: 'bill3d', z: [.28, .24, .08], in: 'safe', if: () => S().safe, f: () => showDoc('bill3d', 'bill') },
    ...Object.keys(R.PORTS).map(book),
    { l: '젖은 발자국', c: [2.115, .62, 1.02], z: [.16, .24, .06], in: 'window', f: () => { found('prints'); say('창틀에서 시작한 발자국이 책상을 밟고 내려와 책장 앞에서 끊긴다. 아직 젖어 있다. 오늘 밤, 누군가 창으로 들어왔다.', 8); } }, { l: '열린 창', c: [2.18, .1, 1.7], z: [.1, 1.2, .9], in: 'window', f: () => say('아래쪽 창이 반쯤 열려 있다. 빗소리가 가깝다.') },
    { l: '계단을 내려간다', c: [.08, 2.5, .9], z: [.95, 1.2, 1.8], in: 'stairs', f: () => act({ t: 'stairs' }) },
  ];

  function restore() {
    digits = S().safe ? [...R.safeOf(S())].map(Number) : [0, 0, 0, 0]; digits.forEach((d, i) => X.G.repaint('dial_' + i, d));
    if (S().clock) hands(R.clockOf(S())); else hands(S().clockAt); label(); slide('clock_drawer', S().clock ? .25 : 0); P('safe_door').rotation.y = S().safe ? 1.95 : 0; slide('mover', S().shelf ? 1.2 : 0); X.G.W.B = S().shelf ? 1 : 0; books(true); sync();
  }
  return { VIEWS, GAIN, BACK, WALLS, H, EV, restore, sync, half: [2.2, 2.1], start: { p: [-1.72, -1.16, 1.6], yaw: -1.02, pitch: -.12 } };
}
