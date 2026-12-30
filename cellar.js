// 세 번째 방, 지하 창고: 물, 저울, 등불, 마지막 대질과 두 갈래 결말. 규칙은 rules.js 에 있다.
import * as R from './rules.js';
import { DIAL } from './papers3.js';

export function makeCellar(X) {
  const { act, say, found, showDoc, snd, tween, ease, goView, openSheet, closeSheets, travel, record, $ } = X, P = n => X.parts[n], S = () => X.s, H0 = n => X.home[n];
  const VIEWS = {
    pipes: [[.28, .12, 1.45], [.28, 2.6, 1.04]], scale: [[.30, 1.10, 1.56], [.30, -.9, .96]], sea: [[-1.9, .1, 1.5], [-3.8, .1, 1.42]], cell: [[2.62, .06, 1.56], [3.8, .06, 1.42]],
    gold: [[-1.15, .16, 1.34], [-1.15, -.60, .22]], table: [[3.93, .02, 1.50], [4.72, .06, .96]],
  };
  const GAIN = { pipes: .5, scale: .45, sea: .35, cell: .5, gold: .55, table: .12 }, BACK = { pipes: 1.2, scale: 1.2, sea: 1.25, cell: 1.15, gold: 1.3, table: 1.12 };
  const WALLS = [[-3.8, -2.6, 2.5, -1.42], [-.22, -1.0, .82, -.04], [2.68, 1.86, 3.36, 2.6], [3.0, .9, 3.6, 1.8], [-3.8, -.65, -3.1, .2], [-3.62, .88, -3.03, 1.44], [-3.8, 1.74, -2.95, 2.6], [-2.5, 2.26, 2.6, 2.6], [3.42, -1.66, 3.8, -.80]], BAG = [-1.62, -1.0, -.68, -.24];
  const level = () => S().drain ? -.03 : .135 + S().water * .03;
  let lv = .12, seq = [], blink = 0, lens = 0, pick = [0, 0, 0, 0, 0, 0], bye = 0, drip = 2, kg = 0;

  // ---- 저울 ----
  const CUP = () => ['srvc', 'cof_0', 'cof_1', 'cof_2'].filter(n => P(n));
  const cnt = a => a.map((n, i) => n ? `${R.PILES[i]} ${n}` : '').filter(Boolean).join(' · ');
  function weighSheet() {
    const s = S(), left = R.weighings(s) - s.weighed.length;
    $('wRows').replaceChildren(...R.PILES.map((p, i) => { const d = document.createElement('div'), b = document.createElement('b'), o = document.createElement('output'), mk = (t, f, l) => { const x = document.createElement('button'); x.textContent = t; x.onclick = f; if (l) x.setAttribute('aria-label', l); return x; }; b.textContent = `‘${p}’ 더미`; o.textContent = `${pick[i]}자루`; const step = k => () => { pick[i] = Math.max(0, Math.min(R.PICK, pick[i] + k)); snd.play('tick'); o.textContent = `${pick[i]}자루`; foot(); }; d.append(b, mk('−', step(-1), `${p} 더미에서 한 자루 빼기`), o, mk('＋', step(1), `${p} 더미에서 한 자루 더 올리기`), mk('풀어 본다', () => act({ t: 'open', i }))); return d; }));
    $('wLog').replaceChildren(...s.weighed.map(w => { const li = document.createElement('li'); li.textContent = `${cnt(w)}  →  ${R.loadOf(s, w).toLocaleString('ko')}kg`; return li; })); $('wLog').hidden = !s.weighed.length;
    const foot = () => { const n = pick.reduce((a, b) => a + b, 0); $('wGo').textContent = left <= 0 ? '저울을 다 썼다' : `${n}자루 달기`; $('wGo').disabled = !n || left <= 0; }; foot();
    $('wMsg').textContent = `보통 자루는 60kg, 찾는 자루는 72kg입니다. ${left === Infinity ? '몇 번이든 달 수 있습니다.' : left > 0 ? `저울은 앞으로 ${left}번 쓸 수 있습니다.` : '이제 한 더미를 골라 풀어 보세요.'}`;
    openSheet('weigh');
  }
  $('wGo').onclick = () => act({ t: 'load', pick: [...pick] });
  const loads = n => { for (let i = 0; i < 3; i++) P('load_' + i).visible = n > i; };
  const needle = v => { P('scale_needle').rotation.z = v / DIAL * Math.PI * 2; kg = v; };

  // ---- 신호등 ----
  const showSeq = () => { $('lSeq').textContent = seq.map(x => x > 1 ? '━' : '•').join(' ') || '비어 있음'; };
  const flash = d => { lens = Math.max(lens, d); snd.play('shutter'); const o = P('shutter'), l = P('sig_lever'); tween(.14, t => { o.scale.y = 1 - .85 * t; l.rotation.z = .35 * t; }, () => setTimeout(() => tween(.14, t => { o.scale.y = .15 + .85 * t; l.rotation.z = .35 * (1 - t); }), d * 1000)); };
  for (const [id, v] of [['lS', 1], ['lL', 3]]) $(id).onclick = () => { if (seq.length < 12) seq.push(v); flash(v * .16); showSeq(); };
  $('lDel').onclick = () => { seq.pop(); snd.play('tick'); showSeq(); }; $('lGo').onclick = () => { if (!seq.length) return say('짧게나 길게를 눌러 보낼 신호를 만들자.'); act({ t: 'signal', seq: [...seq] }); seq = []; showSeq(); };

  // ---- 대질 ----
  function talk(msg = '') {
    const s = S(), L = R.liesOf(s), q = L[Math.min(s.lie, L.length - 1)]; $('tNo').textContent = `${s.lie + 1} / ${L.length}`; $('tMsg').textContent = msg; $('tSay').textContent = `“${q.text}”`;
    const mk = (id, a, b) => { const x = document.createElement('button'), h = document.createElement('b'), p = document.createElement('span'); h.textContent = a; p.textContent = b; x.append(h, p); x.dataset.c = id ?? 'pass'; x.onclick = () => act({ t: 'refute', id }); return x; };
    $('tList').replaceChildren(...[...s.clues].reverse().map(c => mk(c, ...R.CLUES[c])), mk(null, '그냥 듣는다', '이 말에는 어긋나는 것이 없다.')); openSheet('talk'); $('talk').querySelector('.box').scrollTop = 0;
  }

  // ---- 결말 ----
  const END = {
    wait: ['날이 밝는다', ['“해 뜰 때까지일세.” 서도현이 말했다. 한기태는 오래도록 잔을 들여다보다가 처음으로 그 커피를 끝까지 마셨다.', '빗줄기가 가늘어질 무렵, 그는 젖은 모자를 두고 계단을 올라갔다. 아침 여덟 시, 세관 앞 공중전화에서 전화가 왔다. “장부 원본을 가지고 가겠네. 스무 자루 모두.”', '밤배 로스터리는 그해 겨울 문을 닫지 않았다. 44번은 블렌드의 새 이름이 되었다.']],
    call: ['빗속의 불빛', ['위층 전화는 끊겨 있었지만 부두에는 공중전화가 있었다. 십 분 뒤, 빨갛고 파란 불빛이 젖은 창살을 훑고 지나갔다.', '한기태는 달아나지 않았다. 식은 커피를 내려놓고 말했다. “도현이는 아무것도 몰랐소. 그건 적어 주시오.” 먼바다에서는 돌아가던 배도 붙잡혔다.', '서도현은 그날 새벽, 장부의 마지막 줄을 제 손으로 고쳐 적었다. 밤배 로스터리는 이듬해 봄, 44번을 첫 배치로 다시 불을 붙였다.']],
  };
  function light(now) { const e = S().ending, a = X.G.W, k = e ? 1 : 0; X.G.sea.dawn = e === 'wait' ? 1 : 0; X.G.sea.police = e === 'call' ? 1 : 0; if (now) a.D = e === 'wait' ? .22 : 0; else tween(5, t => { a.D = e === 'wait' ? .22 * ease(t) * k : 0; }); }
  function finale() {
    closeSheets(); $('fade').classList.add('on'); snd.play('step', .4); const e = S().ending;
    setTimeout(() => { goView('sea'); light(); $('fade').classList.remove('on'); snd.play(e === 'call' ? 'siren' : 'gull', 1); setTimeout(ended, X.calm ? 1200 : 5600); }, X.calm ? 200 : 1900);
  }
  function ended() { const [t, L] = END[S().ending]; $('eTitle').textContent = t; $('eText').replaceChildren(...L.map(x => { const p = document.createElement('p'); p.textContent = x; return p; })); record(); openSheet('end'); snd.play('chime'); }

  const EV = {
    drain: e => { turn(e.n); snd.play('squeak'); snd.play('drain', .5); say('배수구가 꾸르륵거리며 물을 삼킨다. 바닥이 드러난다. 저울을 쓸 수 있겠다.', 7); },
    flood: e => { turn(e.n); snd.play('squeak'); snd.play('gush', .4); say({ sea: '바닷물이 벽 구멍에서 쏟아진다. 얼른 도로 잠갔지만 물이 더 찼다.', tank: '윗집 물이 거꾸로 내려온다. 도로 잠갔지만 물이 더 찼다.', boiler: '보일러 물이 넘쳐 나온다. 도로 잠갔지만 물이 더 찼다.', hose: '소화전 호스에서 물이 뿜어 나온다. 도로 잠갔지만 물이 더 찼다.' }[e.to], 6); },
    load: e => { closeSheets(); const n = e.pick.reduce((a, b) => a + b, 0), a = kg; snd.play('thud'); snd.play('thud', .35); loads(n); setTimeout(() => { tween(1.5, t => needle(a + (e.kg - a) * (1 - Math.exp(-5 * t) * Math.cos(t * 14)))); snd.play('metal', .2); }, 500); setTimeout(() => { needle(e.kg); say(`${n}자루를 올렸다. 바늘이 ${e.kg.toLocaleString('ko')}kg을 가리킨다.`, 6); }, 2100); setTimeout(() => { if (X.view === 'scale' && X.G.room === 'c' && !S().gold && !X.sheetOpen()) weighSheet(); }, 3900); },
    plain: e => { closeSheets(); loads(0); needle(0); snd.play('pour'); say(`‘${R.PILES[e.i]}’ 더미를 풀어 보았다. 생두뿐이다. 저울을 비우고 처음부터 다시 달아 보자.`, 6); },
    gold: e => { closeSheets(); loads(0); needle(0); snd.play('pour'); snd.play('keyfall', .8); P('goldbag').visible = true; if (!WALLS.includes(BAG)) WALLS.push(BAG); setTimeout(() => goView('gold'), 400); say(`‘${R.PILES[e.i]}’ 더미다. 생두 사이로 금빛이 번쩍인다. 자루마다 금괴가 12kg씩 들어 있었다.`, 8); setTimeout(() => { snd.play('horn'); say('바다 쪽에서 낮은 뱃고동이 울린다. 쇠창살 너머에서 등불이 깜빡인다.', 7); }, 8600); },
    ship: () => { snd.play('horn', 1.2); say('등불이 한 번 길게 답하고 꺼진다. 배가 천천히 뱃머리를 돌린다.', 8); bye = .001; },
    shipno: e => { snd.play('wrong'); say({ call: '배가 같은 신호를 되풀이한다. 먼저 받은 신호를 그대로 되돌려 줘야 한다.', len: '배가 다음을 기다리는 듯 같은 신호를 되풀이한다. 되돌린 신호 뒤에 답을 이어 보내야 한다.', other: '배가 잠시 멈칫하더니 같은 신호를 되풀이한다. 뜻이 다른 답을 보낸 것 같다.', code: '배가 알아듣지 못했다. 신호표를 다시 보자.' }[e.why], 7); },
    talk: () => talk(S().lie ? '' : '문 너머에서 낯선 목소리가 들린다. 한기태다. 말마다 어긋나는 단서를 수첩에서 골라 내밀자.'),
    lieno: e => { snd.play('wrong'); talk((e.passed ? '그냥 넘길 말이 아니다. ' : e.truth ? '이 말은 사실이다. 반박할 수 없다. ' : '“그게 무슨 상관인가?” 이 단서로는 이 말을 뒤집지 못한다. ') + (e.again ? '한기태가 처음부터 다시 말을 늘어놓는다.' : '')); },
    lie: e => { snd.play('clue'); if (S().face) say(e.back, 7); else talk(e.back); },
    face: () => { closeSheets(); setTimeout(() => { snd.play('lock'); snd.play('door', .4); say('빗장이 풀린다. 문 안쪽에 서도현이 앉아 있다. “왔구나. 44번, 네가 볶았지? 냄새로 알았다.”', 10); open(); setTimeout(() => goView('table'), 2300); }, 5200); },
    brew: () => { goView('table'); snd.play('pour'); snd.play('drain', 1); say('직접 볶은 44번을 갈아 천천히 물을 붓는다. 커피 세 잔이 놓인다.', 7); for (const n of CUP()) { const o = P(n); tween(n === 'srvc' ? 1.5 : 2.2 + +n[4] * .5, t => { o.visible = t > .3; o.scale.setScalar(.72 + .28 * Math.min(1, t)); }); } tween(4, t => { X.G.steam = t; }); setTimeout(() => act({ t: 'brew' }), 6400); },
    choose: () => { if (S().ending) ended(); else openSheet('choose'); }, finale,
  };
  document.querySelectorAll('[data-e]').forEach(b => { b.onclick = () => act({ t: 'choose', id: b.dataset.e }); });
  function turn(n) { const o = P('valve_' + n), a = 0, good = R.VALVES[n] === 'drain'; tween(1.1, t => { o.rotation.z = a - 4 * ease(t); }, good ? undefined : () => tween(1, t => { o.rotation.z = a - 4 + 4 * ease(t); })); }
  function open() { X.G.glassOff = 1; tween(2.4, t => { P('cell_door').rotation.y = -1.75 * ease(t); X.G.W.B = ease(Math.min(1, t * 1.5)); }); }

  const H = [
    { l: '배관', c: [.35, 2.45, 1.1], z: [3.4, .3, 1.4], go: 'pipes' }, { l: '큰 저울', c: [.30, -.72, .75], z: [.9, .7, 1.4], go: 'scale', f: () => { if (!S().drain) say('발판이 물에 잠겨 있다. 물부터 빼야 저울을 쓸 수 있다.'); } },
    { l: '자루 더미', c: [-1.6, -1.95, .7], z: [4, .9, 1.1], go: 'scale' }, { l: '자루 더미', c: [1.9, -1.95, .7], z: [1.2, .9, 1.1], go: 'scale' },
    { l: '쇠창살 너머 바다', c: [-3.8, .1, 1.40], z: [.3, 1.8, 1.2], go: 'sea' }, { l: '신호등', c: [-3.32, 1.16, 1.30], z: [.4, .4, .5], go: 'sea' }, { l: '신호표', c: [-3.78, -1.17, 1.42], z: [.1, .54, .68], go: 'sea' },
    { l: () => S().face ? '계량실' : '안쪽 방문', c: [3.80, .06, 1.1], z: [.25, .95, 2], go: () => S().face ? 'table' : 'cell' }, { l: '풀어 놓은 자루', c: [-1.15, -.62, .2], z: [.95, .75, .4], if: () => S().gold, go: 'gold' },
    { l: '올라가는 계단', c: [2.99, -2.8, 1.0], z: [.94, .6, 1.9], f: () => travel('b') }, { l: '보일러', c: [3.02, 2.18, .9], z: [.65, .65, 1.6], f: () => say('불이 꺼진 지 오래된 보일러. 배관 하나가 여기로 들어온다.') }, { l: '나무통', c: [-3.36, 2.12, .5], z: [.66, .66, .9], f: () => say('비어 있다. 바닥에 소금기가 하얗게 말라붙었다.') }, { l: '공구 상자', c: [3.28, 1.33, .45], z: [.5, .8, .7], f: () => say('녹슨 공구들. 파이프 렌치의 손잡이만 반질반질하다.') },
    ...[1, 2, 3, 4, 5].map(n => ({ l: `왼쪽에서 ${['첫', '두', '세', '네', '다섯'][n - 1]} 번째 밸브`, o: 'valve_' + n, z: [.17, .16, .17], in: 'pipes', f: () => act({ t: 'valve', n }) })), { l: '배관 안내', o: 'valvecard', z: [.30, .08, .40], in: 'pipes', f: () => showDoc('valvecard', 'pipes') },
    { l: '배수구', c: [-.62, 2.35, .06], z: [.55, .42, .16], in: 'pipes', f: () => say(S().drain ? '물이 다 빠졌다. 바닥 깊은 곳에서 물소리가 난다.' : '바닥의 쇠 격자. 관 하나가 이리로 내려온다. 막히지는 않았다.') }, ...[['보일러', 2.75, .42, .4, .3], ['소화전', 2.31, 1.46, .5, .6], ['윗집으로 가는 관', -1.72, 1.95, .2, .6], ['벽 속으로 들어가는 관', -2.45, .66, .3, .22]].map(([l, x, z, w, h]) => ({ l, c: [x, 2.42, z], z: [w, .3, h], in: 'pipes', f: () => say({ 보일러: '불 꺼진 보일러로 들어가는 관이다.', 소화전: '소화전 호스로 이어진 관이다.', '윗집으로 가는 관': '천장을 뚫고 윗집 물탱크로 올라간다.', '벽 속으로 들어가는 관': '벽 너머에서 파도 소리가 난다. 바닷물을 끌어오던 관이다.' }[l]) })),
    { l: '저울에 올리기', c: [.30, -.42, .22], z: [1.0, .8, .4], in: 'scale', if: () => !S().gold, f: () => { if (!S().drain) return act({ t: 'load' }); found('scale'); weighSheet(); } }, { l: '저울 눈금', c: [.30, -.86, 1.18], z: [.5, .14, .5], in: 'scale', f: () => say(S().gold ? '바늘이 0에 멈춰 있다.' : `바늘이 ${kg.toLocaleString('ko')}kg을 가리킨다. 여러 자루를 한꺼번에 올릴 수 있는 큰 저울이다.`) }, { l: '저울에 매달린 쪽지', o: 'countnote', z: [.17, .1, .21], in: 'scale', f: () => showDoc('countnote', 'count') },
    ...R.PILES.map((p, i) => ({ l: `‘${p}’ 더미`, c: [-3.17 + i * 1.06, -1.40, .60], z: [.98, .40, 1.0], in: 'scale', f: () => { if (S().gold) return say(i === R.goldOf(S()) ? '금괴가 든 더미다.' : '생두 자루다.'); if (!S().drain) return act({ t: 'load' }); say('겉으로는 다른 더미와 똑같다. 저울로 가려내야 한다.'); } })),
    { l: '바다', c: [-3.97, .62, 1.22], z: [.1, .74, .72], in: 'sea', f: () => say(S().ship ? '캄캄한 바다. 배는 돌아갔다.' : '비 내리는 부두 너머에서 등불이 길고 짧게 깜빡인다. 네 번 깜빡이고 한참 쉰다.', 6) }, { l: '등불 신호표', o: 'sigtable', z: [.1, .46, .60], in: 'sea', f: () => showDoc('sigtable', 'signs') }, { l: '신호등', c: [-3.34, 1.15, 1.32], z: [.34, .40, .44], in: 'sea', f: () => say(S().ship ? '등을 껐다. 아직 뜨겁다.' : S().gold ? '아래 단추로 신호를 만들어 보낸다.' : '셔터가 달린 신호등이다. 손잡이를 젖히면 불빛이 바다로 나간다.') },
    { l: () => S().face ? '열린 문' : '문 두드리기', c: [3.80, .06, 1.42], z: [.2, .85, .8], in: 'cell', f: () => S().face ? goView('table') : act({ t: 'talk' }) }, { l: '손잡이', c: [3.76, -.27, .95], z: [.2, .25, .3], in: 'cell', if: () => !S().face, f: () => { snd.play('wrong'); say('안에서 잠겼다. 한기태가 걸어 잠근 모양이다.'); } },
    { l: '금괴', c: [-1.15, -.62, .3], z: [.7, .5, .2], in: 'gold', f: () => { snd.play('metal'); say('생두에 파묻힌 금괴. 자루가 유난히 불룩했던 까닭이다. 이것을 실으러 오늘 밤 배가 온다.', 6); } },
    { l: () => S().brewed ? '커피 세 잔' : '커피를 내린다', c: [4.62, .10, .93], z: [.6, .9, .22], in: 'table', if: () => S().face, f: () => act({ t: 'brew' }) }, { l: '젖은 중절모', c: [4.83, -.29, .93], z: [.34, .30, .16], in: 'table', f: () => say('빗물이 떨어지는 중절모. 한기태의 것이다. 그는 벽에 기대어 고개를 떨구고 있다.') }, { l: '44번 원두', c: [4.95, .27, .93], z: [.1, .1, .16], in: 'table', f: () => say('내가 볶은 마지막 배치. 221도에서 꺼낸 콩이다.') },
  ];

  function sync() { P('goldbag').visible = S().gold; }
  function restore() {
    const s = S(); lv = level(); seq = []; pick = [0, 0, 0, 0, 0, 0]; showSeq(); bye = s.ship ? 99 : 0; lens = 0; const last = !s.gold && s.weighed.at(-1); loads(last ? last.reduce((a, b) => a + b, 0) : 0); needle(last ? R.loadOf(s, last) : 0); X.G.steam = s.brewed ? 1 : 0;
    const i = WALLS.indexOf(BAG); if (s.gold && i < 0) WALLS.push(BAG); if (!s.gold && i >= 0) WALLS.splice(i, 1);
    P('cell_door').rotation.y = s.face ? -1.75 : 0; X.G.W.B = s.face ? 1 : 0; X.G.glassOff = s.face ? 1 : 0; for (const n of CUP()) { P(n).visible = s.brewed; P(n).scale.setScalar(1); } P('shutter').scale.y = 1; P('sig_lever').rotation.z = 0; P('valve_4').rotation.z = s.drain ? -4 : 0; light(true); sync(); tick(0, 0);
  }
  // 매 순간: 물 높이, 떠다니는 것, 배의 등불
  function tick(dt, t) {
    const s = S(), a = level(); lv += Math.max(-dt * .034, Math.min(dt * .02, a - lv)); X.G.setWater(lv);
    for (let i = 0; i < 3; i++) { const o = P('float_' + i), h = H0('float_' + i), y = [.055, .03, .03][i]; o.position.set(h.x + Math.sin(t * .11 + i * 2) * .10 * (lv > .02), Math.max([.115, .05, .05][i], lv + y - .02 + Math.sin(t * 1.1 + i * 2) * .004), h.z + Math.cos(t * .09 + i) * .10 * (lv > .02)); if (lv > .04) { o.rotation.y = Math.sin(t * .07 + i * 3) * .3; o.rotation.x = Math.sin(t * .9 + i) * .02; } }
    let k = 0; if (!s.ship && !s.ending) { const u = { easy: .5, normal: .30, hard: .20 }[s.level]; let q = blink += dt; const tot = R.CALL.reduce((n, x) => n + (x + 1) * u, 0) + 3.2; if (q > tot) blink = q = 0; q -= .4; for (const x of R.CALL) { if (q >= 0 && q < x * u) k = 1; q -= (x + 1) * u; } }
    if (bye > 0 && bye < 20) { bye += dt; if (bye > 1.4 && bye < 3.2) k = 1; else if (bye > 5) k = .16 * Math.max(0, 1 - (bye - 5) / 14); }
    const L = X.G.sea; L.sig += (k - L.sig) * Math.min(1, dt * 26); L.off = bye > 5 ? (Math.min(bye, 20) - 5) * .06 : 0; lens = Math.max(0, lens - dt); X.G.lens = lens > 0 ? 1 : 0;
    if (dt && X.playing && (drip -= dt) < 0) { drip = 1.2 + Math.random() * 4; snd.play('drip'); }
  }
  return { VIEWS, GAIN, BACK, WALLS, H, EV, restore, sync, tick, wet: () => lv > .02, half: [3.8, 2.6], start: { p: [2.98, -1.62, 1.6], yaw: .98, pitch: -.13 } };
}
