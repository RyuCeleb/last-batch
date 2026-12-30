import * as THREE from 'three';
import { createGame, B } from './scene.js';
import { makeStudy } from './study.js';
import { makeCellar } from './cellar.js';
import * as R from './rules.js';
import { draw, FONTS, gaugeAngle, knobAngle, setLevel } from './papers.js';
import * as snd from './sound.js';

const $ = id => document.getElementById(id), KEY = 'lastbatch.v1', OPT = 'lastbatch.opt';
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장 불가 환경에서는 이번 판만 진행 */ } }, del: k => { try { localStorage.removeItem(k); } catch { } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const opt = { vol: .8, exp: 1.45, sens: 1, q: null, bolt: !calm, dots: true, pad: true, blur: !calm && !matchMedia('(pointer: coarse)').matches };
try { Object.assign(opt, JSON.parse(store.get(OPT)) ?? {}); } catch { }
if (opt.v !== 2) { opt.v = 2; opt.sens = 1; }   // 둘러보는 빠르기의 기준이 바뀌어서, 예전에 맞춰 둔 감도는 한 번 처음 값으로 되돌린다

let VIEWS, H, WALLS, GAIN, BACK, half, start, dots = [];   // 지금 있는 방의 값
let s = R.newGame(), roast = null, view = null, playing = false, digits = [0, 0, 0, 0], opened = false, drawerOpen = false, G, parts;
const anim = [];   // 진행 중인 움직임
const tween = (dur, fn, done) => anim.push({ t: 0, dur: calm ? Math.min(dur, .15) : dur, fn, done });
const ease = t => t * t * (3 - 2 * t);
const save = () => store.set(KEY, JSON.stringify(s));

// ---------- 말과 표시 ----------
let sayT = 0;
function say(text, sec) { $('say').textContent = text; $('say').style.opacity = 1; sayT = sec ?? Math.max(3, text.length * .095 + 1.4); }
function hud() {
  const q = R.quest(s), n = R.questNo(s); $('quest').replaceChildren();
  const sm = document.createElement('small'); sm.textContent = q ? `퀘스트 ${n + 1} / ${R.questCount} · ${R.LEVELS[s.level].name} ` : '모두 해결';
  if (q) { const st = document.createElement('i'), k = R.starOf(s); st.textContent = '●'.repeat(k) + '○'.repeat(5 - k); st.setAttribute('role', 'img'); st.setAttribute('aria-label', `이 퀘스트의 난도 5단계 중 ${k}`); sm.append(st); } $('quest').append(sm, q ? q.title : s.ending ? '비가 그친다' : s.brewed ? '한 가지를 정한다' : '커피 세 잔을 내린다');
  $('bag').replaceChildren(...s.items.map(i => Object.assign(document.createElement('span'), { textContent: R.ITEMS[i] })));
  $('vb').hidden = !view; $('pad').hidden = !!view || !opt.pad; $('clockp').hidden = !(G?.room === 'b' && view === 'clock' && !s.clock); $('lampp').hidden = !(G?.room === 'c' && view === 'sea' && s.gold && !s.ship); $('roast').hidden = !(view === 'roaster' && s.lit && !s.roasted);
  $('gVal').textContent = `화력 ${roast && !roast.done ? roast.gas : gas}`; $('rGo').textContent = roast && !roast.done ? '배출' : '볶기 시작';
}
const openSheet = id => { $(id).hidden = false; $(id).querySelector('button.go, button')?.focus({ preventScroll: true }); };
const sheetOpen = () => [...document.querySelectorAll('.sheet')].some(e => !e.hidden);
function closeSheets() { document.querySelectorAll('.sheet').forEach(e => e.hidden = true); $('c').focus({ preventScroll: true }); }
function showDoc(name, clue) { const c = $('doc').querySelector('canvas'); draw(name, c); c.setAttribute('role', 'img'); c.setAttribute('aria-label', clue ? R.CLUES[clue].join('. ') : name); snd.play('paper'); openSheet('doc'); if (clue) found(clue); }
function found(id) { const r = R.act(s, { t: 'clue', id }); s = r.state; if (r.events.length) { save(); snd.play('clue', .25); return true; } return false; }

// ---------- 규칙과 연결 ----------
function act(a) {
  const r = R.act(s, a); s = r.state;
  for (const e of r.events) EV[e.k]?.(e); save(); hud(); return r;
}
const EV = {
  say: e => { say(e.text); snd.play('click'); }, clue: () => snd.play('clue'),
  took: e => { sync(); snd.play('metal'); say({ fuse: '유리 퓨즈를 챙겼다. 배전함 어딘가에 맞을 것이다.', starter: '로스터 시동 열쇠를 챙겼다.', study: '황동 열쇠. 배출구 안쪽에 숨겨 둔 것이 콩과 함께 떨어졌다.', ledger: '장부 원본이다. 책상에 펼쳐 둔 사본과 견주어 보자.' }[e.id]); },
  power: () => { parts.fuse_slot.visible = true; snd.play('power'); G.setPower(true); let n = 0; tween(1.5, t => { G.W.B = t < .12 ? .7 : t < .2 ? .05 : t < .34 ? .5 : t < .42 ? .12 : Math.min(1, .5 + t * .6); n++; }, () => { G.W.B = 1; }); say('퓨즈가 맞물리자 전등이 켜졌다. 저울과 로스터에도 전기가 들어온다.'); lcd(); },
  weigh: () => { moveJars(); snd.play('glass'); if (s.jar) { say(`${R.JARS[s.jar].name} 병, ${R.JARS[s.jar].gross}g.`); setTimeout(() => snd.play('tick'), 350); } },
  cabinet: () => { snd.play('lock'); say('딸깍. 네 자리가 맞물리며 철제함이 열렸다.'); tween(1.1, t => { parts.cab_door.rotation.y = ease(t) * 1.9; }); },
  wrong: () => { snd.play('wrong'); say('손잡이가 돌아가지 않는다. 숫자가 맞지 않는 모양이다.'); },
  lit: () => { parts.starter_in.visible = true; snd.play('ignite'); snd.roar(2); say('로스터에 불이 붙었다. 화력을 맞추고 볶기를 시작하자.'); },
  roasted: () => { spill(true); setTimeout(() => { if (view === 'roaster' && !sheetOpen()) goView('tray'); }, 900); say('221도. 콩이 쏟아지고, 배출구 안쪽에서 무언가 쨍그랑 떨어졌다.', 6); },
  deduce: () => { $('dmsg').textContent = '모은 증거 네 가지에 모두 들어맞는 설명을 고르세요.'; openSheet('deduce'); },
  miss: e => { snd.play('wrong'); $('dmsg').textContent = { accident: '사고라면 이상하다. 탁자에는 두 사람이 마주 앉은 흔적이 있고, 시동 열쇠는 철제함에 따로 잠겨 있었다.', taken: '끌려갔다면 이상하다. 싸운 흔적이 없고, 열쇠를 로스터 안쪽에 숨길 여유까지 있었다.' }[e.id]; },
  end: () => { closeSheets(); snd.play('metal'); snd.play('door', .5); if (view !== 'study') goView('study'); const d = parts.study_door, a = d.rotation.y; tween(2.2, t => { d.rotation.y = a + (-1.25 - a) * ease(t); }, () => travel('b')); },
  end2: () => { closeSheets(); snd.play('step', .2); snd.play('step', .8); snd.play('step', 1.4); travel('c'); },
};
// 끝: 열두 퀘스트의 기록
function record() {
  const m = Math.floor(s.secs / 60), h = Object.values(s.hints).reduce((a, b) => a + b, 0); $('stat').textContent = `난이도 ${R.LEVELS[s.level].name}, 걸린 시간 ${m}분 ${Math.floor(s.secs % 60)}초, 힌트 ${h}번, 빗나간 추리 ${s.misses + s.misses2 + s.misses3}번. 찾은 단서 ${s.clues.length} / ${Object.keys(R.CLUES).length}.`;
  $('rec').replaceChildren(...R.record(s).map(q => { const li = document.createElement('li'), b = document.createElement('span'); b.textContent = q.title; const i = document.createElement('span'); i.textContent = q.hints ? `힌트 ${q.hints}번` : '혼자 힘으로'; li.append(b, i); if (!q.hints) li.className = 'own'; return li; }));
}
// 방을 옮긴다. 다음 방은 문을 열 때 내려받는다.
let moving = false;
const NAMES = { a: '작업실로', b: '서재로', c: '지하 창고로' }, wait = ms => new Promise(f => setTimeout(f, calm ? ms * .15 : ms));
async function travel(to) {
  if (moving) return; const from = s.room, r = R.act(s, { t: to === 'a' ? 'leave' : to === 'c' ? 'down' : from === 'c' ? 'up' : 'enter' }); if (r.state.room !== to) return; moving = true; s = r.state; save(); closeSheets(); if (to !== 'c' && from !== 'c') snd.play('door'); else for (let i = 0; i < 5; i++) snd.play('step', i * .55); $('fade').classList.add('on'); $('tip').hidden = true; $('say').style.opacity = 0; sayT = 0; await wait(1000);
  const first = to === 'c' && !s.drain && !s.water, tale = first ? '손님은 스물세 해 전 함께 가게를 연 한기태였다. 서도현은 그가 건넨 거짓 장부를 그대로 옮겨 적었고, 사흘 전 밤에야 원본을 보았다. 오늘 밤 창으로 들어온 사람도 이 계단을 알고 있었다.' : ''; let hold = first ? new Promise(f => setTimeout(f, 8500)) : null;
  await load(p => { const n = document.createElement('p'), k = document.createElement('small'); n.textContent = tale; k.textContent = `${NAMES[to]} ${to === 'c' ? '내려가는' : from === 'c' ? '올라가는' : '들어가는'} 중 ${Math.round(p * 100)}%`; $('fmsg').replaceChildren(...(tale ? [n, k] : [k])); }, from);
  if (hold) { const b = Object.assign(document.createElement('button'), { textContent: '들어선다' }); $('fmsg').querySelector('small')?.replaceWith(b); await Promise.race([hold, new Promise(f => { b.onclick = f; })]); }
  $('fmsg').replaceChildren(); $('fade').classList.remove('on'); moving = false;
  if (to === 'b') say(s.clock ? '다시 서재다.' : '책상 위 등이 켜져 있고 창이 열려 있다. 서도현은 방금 전까지 여기 있었다. 괘종시계만 멈춰 있다.', 8); else if (to === 'c') say(first ? '발목까지 물이 찼다. 안쪽 방문 유리에 두 사람의 그림자가 비친다. 저울을 쓰려면 물부터 빼야 한다.' : '다시 지하 창고다.', first ? 9 : 4); else say('다시 작업실이다.');
}
async function load(prog, from) {
  for (;;) {
    try { anim.length = 0; spin = 0; view = null; still(); if (playing) $('hud').inert = true; await G.enter(s.room, prog); break; }
    catch (e) { console.error(e); $('fmsg').textContent = '방을 불러오지 못했습니다. '; const b = Object.assign(document.createElement('button'), { textContent: '다시 시도' }); $('fmsg').append(b); await new Promise(f => { b.onclick = f; }); }
  }
  $('hud').inert = false; setup(from);
}
function setup(from) {   // 지금 방의 물건과 살펴볼 곳을 잇는다
  if (parts !== G.parts) { parts = G.parts; for (const k in home) delete home[k]; for (const k in parts) home[k] = parts[k].position.clone(); }   // 제자리는 처음 불러왔을 때만 적는다
  view = null; still(); ({ VIEWS, H, WALLS, GAIN, BACK, half, start } = ROOM());
  $('dots').replaceChildren(); dots = H.map(() => { const d = document.createElement('div'); d.className = 'dot'; $('dots').append(d); return d; }); af.v = null;
  const S = G.room === 'a' && s.done ? { p: [2.35, -1.2, 1.6], yaw: 1.25, pitch: -.1 } : from === 'c' ? { p: [.08, 1.35, 1.6], yaw: 3.0, pitch: -.1 } : start; me.p.copy(B(...S.p)); me.yaw = S.yaw; me.pitch = S.pitch; cam.p.copy(me.p); cam.yaw = me.yaw; cam.pitch = me.pitch; restore();
}

// ---------- 물건의 상태 ----------
const home = {}, PAN = B(-2.79, .56, .9915);
function lcd() { G.repaint('scale_lcd', s.power ? (s.jar ? R.JARS[s.jar].gross : 0) : undefined); }
function moveJars(now) {
  lcd(); for (const k in R.JARS) { const o = parts['jar_' + k], l = parts['label_' + k], a = o.position.clone(), b = s.jar === k ? PAN : home['jar_' + k], d = home['label_' + k].clone().sub(home['jar_' + k]); if (a.distanceTo(b) < .001) continue;
    const set = p => { o.position.copy(p); l.position.copy(p).add(d); }; if (now) { set(b); continue; } const v = new THREE.Vector3(); tween(.55, t => { v.lerpVectors(a, b, ease(t)); v.y += Math.sin(t * Math.PI) * .22; v.x += Math.sin(t * Math.PI) * .1; set(v); }); }
}
let gas = 5;
function sync() {   // 저장된 상태를 화면에 반영
  if (G.room !== 'a') return ROOM().sync();
  parts.fuse_item.visible = !s.taken.includes('fuse'); parts.fuse_slot.visible = s.power; parts.starter_key.visible = !s.taken.includes('starter'); parts.starter_in.visible = s.lit; parts.study_key.visible = s.roasted && !s.taken.includes('study');
}
const DOCS = ['board', 'deskmemo', 'clocktag', 'bill3d', 'safe_tag', 'led_l', 'led_r', 'tag_1', 'tag_2', 'tag_3', 'tag_4', 'tag_5', 'valvecard', 'sigtable', 'arrow_0', 'arrow_1', 'arrow_2'];   // 난이도에 따라 내용이 달라지는 종이
function restore() {
  closeSheets(); anim.length = 0; puffing = null; roast = null; gas = 5; setLevel(s.level); for (const n of DOCS) G.repaint(n);
  if (G.room !== 'a') { G.smoke = 0; ROOM().restore(); hud(); snd.roar(0); return; }
  digits = s.cabinet ? [...R.codeOf(s)].map(Number) : [0, 0, 0, 0]; digits.forEach((d, i) => G.repaint('digit_' + i, d)); setDrawer(s.taken.includes('fuse'), true);
  G.W.B = s.power ? 1 : 0; G.setPower(s.power); parts.cab_door.rotation.y = s.cabinet ? 1.9 : 0; parts.study_door.rotation.y = s.done ? -1.25 : 0; G.pile.count = s.roasted ? G.NB : 0; G.bed.visible = s.roasted; G.smoke = s.roasted ? .12 : 0; moveJars(true); sync(); hud(); snd.roar(s.lit && !s.roasted ? 2 : 0);
}
function setDrawer(o, now) { if (drawerOpen === o && !now) return; drawerOpen = o; const p = parts.drawer.position, a = p.x, b = home.drawer.x + (o ? .36 : 0); if (now) { p.x = b; return; } snd.play('drawer'); tween(.55, t => { p.x = a + (b - a) * ease(t); }); }

// ---------- 로스팅 ----------
let popT = 0, spin = 0;
const FAIL = { early: '덜 익었다. 배출이 너무 일렀다. 배출구 안쪽도 열리지 않았다.', late: '너무 진하게 볶였다. 배출이 늦었다. 안쪽 칸은 닫힌 그대로다.', burnt: '연기가 솟는다. 콩이 다 타 버렸다. 배출 온도를 다시 확인하자.', gas0: '겉과 속이 따로 익었다. 노란빛이 돌기 전, 첫 구간의 화력이 일지와 달랐다.', gas1: '맛이 비었다. 150도에서 첫 팝핑까지, 가운데 구간의 화력이 일지와 달랐다.', gas2: '끝이 거칠다. 첫 팝핑 뒤 마지막 구간의 화력이 일지와 달랐다.' };
function setGas(g) { g = Math.max(0, Math.min(9, g)); if (g === gas) return; gas = g; if (roast && !roast.done) roast = R.setGas(roast, g); snd.play('tick'); if (s.lit && !s.roasted) snd.roar(gas); hud(); }
function roastBtn() {
  if (!s.lit || s.roasted) return;
  if (roast && !roast.done) { roast = R.dropRoast(roast, R.LEVELS[s.level]); lever(); finish(); } else { roast = R.newRoast(gas); G.pile.count = 0; G.bed.visible = false; snd.play('pour'); snd.roar(gas); say('콩을 넣었다. 바늘이 오르기 시작한다.'); }
  hud();
}
function lever() { snd.play('metal'); tween(1.5, t => { parts.lever.rotation.x = -Math.sin(t * Math.PI) * .75; }); tween(1.6, t => { parts.chute_door.rotation.x = -Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) * 1.0 * (t > .8 ? (1 - t) * 5 : 1); }); }
function finish() { const r = roast.result; if (r === 'ok') act({ t: 'roasted', result: 'ok' }); else { spill(false, r === 'burnt' ? 1.7 : .75); say(FAIL[r] + ' 다시 볶을 수 있다.', 7); } snd.roar(s.roasted ? 0 : 2); hud(); }
// 콩이 쏟아질 때 김과 연기가 확 피어올랐다가 가라앉는다 (puff: 탄 콩은 더 짙다)
let puffing = null;
function spill(ok, puff = 1) { snd.play('pour', .2); puffing = { t: 0, from: G.smoke, peak: puff, end: ok ? .12 : 0, dur: ok ? 16 : 9 }; tween(2, t => { G.pile.count = Math.floor(G.NB * t); G.bed.visible = t > .75; }, () => { G.pile.count = ok ? G.NB : 0; G.bed.visible = ok; }); spin = 7; if (ok) { snd.play('keyfall', 1.5); setTimeout(sync, 1500); } }
function tickRoast(dt) {
  if (!roast || roast.done || sheetOpen()) return; const a = roast.temp; roast = R.roastTick(roast, dt); const b = roast.temp;
  if (a < 150 && b >= 150) { snd.play('bell'); say('노란빛이 돈다. 150도.', 3); } if (a < 196 && b >= 196) { snd.play('bell'); say('타닥, 첫 팝핑이 터졌다. 196도.', 3); }
  if (b >= 196 && (popT -= dt) < 0) { snd.play('pop'); popT = Math.random() * (b < 212 ? .22 : .9) + .03; } if (roast.done) finish();
}

// ---------- 시점 ----------
const VIEWS_A = { bench: [[-1.50, .30, 1.66], [-2.92, .30, .97]], drawer: [[-1.95, .56, 1.42], [-2.52, .57, .74]], board: [[-1.35, 1.05, 1.68], [-1.35, 2.66, 1.70]], sacks: [[-1.7, .9, 1.3], [-1.75, 2.3, .45]], roaster: [[.93, -.30, 1.40], [.95, 1.0, 1.13]], tray: [[.75, -.24, 1.42], [.75, .47, .62]], locker: [[2.18, 1.55, 1.58], [3.2, 1.55, 1.50]], fuse: [[2.38, .44, 1.56], [3.2, .44, 1.49]], phone: [[1.0, -1.75, 1.52], [1.0, -2.7, 1.46]], table: [[-.93, -.18, 1.42], [-.95, -1.12, .72]], coat: [[-.42, -1.35, 1.5], [-.42, -2.7, 1.32]], study: [[1.75, -1.15, 1.5], [3.2, -1.17, 1.32]], entry: [[2.2, -1.2, 1.5], [2.29, -2.7, 1.3]], cab: [[-2.1, -1.0, 1.5], [-2.12, -2.4, 1.2]] };
const LX = () => innerWidth < innerHeight ? .75 : .38;
const pan = () => { const m = 1 + .7 * zoom.v; return [LX() * m, .28 * m]; };   // 가까이 다가갈수록 고개를 더 돌릴 수 있다
const GAIN_A = { cab: .55, bench: .34, roaster: .5, tray: .6, sacks: .75, table: 1.1, locker: 1.7, coat: 1.15 };   // 창빛이 이미 닿는 곳은 손전등을 약하게
const swiped = new Set();
const BACK_A = { bench: 2.15, roaster: 1.5 };   // 세로 화면에서는 더 물러선다
const me = { p: B(1.55, -1.75, 1.6), yaw: .72, pitch: -.10 }, cam = { p: me.p.clone(), yaw: me.yaw, pitch: me.pitch };
// walkTo: 걸어갈 길(점들), move: 다가가거나 물러나는 중, vp: 가까이 보는 자리와 보는 곳, zoom: 가까이 볼 때 더 다가간 정도(0~1)
let walkTo = null, move = null, vp = null, turnV = 0, turnGo = 0, wheelGo = 0, stride = 0, trod = 0, pace = 0, stuck = 0, tipT = 0, nearOff = false;
const vel = { x: 0, z: 0 }, pad = { f: 0, t: 0 }, look = { x: 0, y: 0 }, lk = { x: 0, y: 0 }, zoom = { to: 0, v: 0, f: 1 };
const still = () => { walkTo = move = vp = null; vel.x = vel.z = turnV = turnGo = wheelGo = stuck = pace = 0; zoom.to = zoom.v = 0; zoom.f = 1; look.x = look.y = lk.x = lk.y = 0; pad.f = pad.t = 0; };
const aim = (p, t) => { const d = t.clone().sub(p); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
const near = (a, b) => a + ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
// 끌어서 둘러보는 빠르기: 화면 크기와 상관없이, 끈 거리보다 조금 더 돈다 (감도 1일 때)
const lookK = touch => 2 * Math.tan(G.camera.fov * Math.PI / 360) / innerHeight * (touch ? innerWidth < innerHeight ? 2 : 1.15 : 1.3) * opt.sens;
const walked = d => { trod += d; stride += d; if (stride > .7) { stride -= .7; snd.play(foot()); } };
// 가구를 돌아가는 길: 가구 둘레를 조금 넓힌 네모의 모서리들을 이어 가장 짧은 길을 고른다 (three 좌표의 x, z)
function route(ax, az, bx, bz, M = .32) {   // M: 가구에서 띄우는 거리 (걸을 때는 몸 너비만큼, 눈만 옮길 때는 조금만)
  const hx = half[0] - .25, hz = half[1] - .25, box = WALLS.map(([a, b, c, d]) => [a - M, -d - M, c + M, -b + M]), inB = (x, z, q) => x > q[0] && x < q[2] && z > q[1] && z < q[3];
  const clear = (x, z) => Math.abs(x) <= hx && Math.abs(z) <= hz && !box.some(q => inB(x, z, q));
  const esc = (x, z) => {   // 가구 안이나 방 밖이면 가장 가까운 빈 곳으로 (가까운 둘레부터 훑는다)
    const cx = Math.max(-hx, Math.min(hx, x)), cz = Math.max(-hz, Math.min(hz, z)); if (clear(cx, cz)) return [cx, cz];
    for (let r = .06; r < 1.6; r += .06) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r; if (clear(px, pz)) return [px, pz]; }
    return [cx, cz];
  };
  const hit = (x0, z0, x1, z1) => box.some(q => { let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[x0, x1 - x0, q[0] + 1e-3, q[2] - 1e-3], [z0, z1 - z0, q[1] + 1e-3, q[3] - 1e-3]]) { if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; } else { const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) return false; } } return true; });
  const N = [esc(ax, az), esc(bx, bz)];
  for (const q of box) for (const [x, z] of [[q[0] - .02, q[1] - .02], [q[2] + .02, q[1] - .02], [q[0] - .02, q[3] + .02], [q[2] + .02, q[3] + .02]]) if (clear(x, z)) N.push([x, z]);
  const n = N.length, D = Array(n).fill(1e9), P = Array(n).fill(-1), done = Array(n).fill(false); D[0] = 0;
  for (;;) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || u === 1) break; done[u] = true; for (let v = 0; v < n; v++) { if (done[v]) continue; const d = D[u] + Math.hypot(N[v][0] - N[u][0], N[v][1] - N[u][1]); if (d < D[v] && !hit(N[u][0], N[u][1], N[v][0], N[v][1])) { D[v] = d; P[v] = u; } } }
  const path = []; if (D[1] < 1e9) for (let v = 1; v > 0; v = P[v]) path.unshift(N[v]); else path.push(N[1]);
  if (N[0][0] !== ax || N[0][1] !== az) path.unshift(N[0]);
  return path;
}
// 가까이 보던 자리에서 한 걸음 물러난, 서 있을 수 있는 곳을 찾아 선다
function standBack() {
  if (!vp) return; let dx = vp.p.x - vp.t.x, dz = vp.p.z - vp.t.z, n = Math.hypot(dx, dz); if (n < .05) { dx = Math.sin(cam.yaw); dz = Math.cos(cam.yaw); n = 1; } dx /= n; dz /= n;
  for (const k of [.8, .55, 1.05, .3, 1.3, .1]) { const x = vp.p.x + dx * k, z = vp.p.z + dz * k; if (free(x, z)) { me.p.set(x, me.p.y, z); return; } }
  const [x, z] = route(vp.p.x + dx * .5, vp.p.z + dz * .5, vp.p.x + dx * .5, vp.p.z + dz * .5).pop(); if (free(x, z)) me.p.set(x, me.p.y, z);
}
function goView(v) {
  if (v === view) return; const a = { p: cam.p.clone(), yaw: cam.yaw, pitch: cam.pitch }; let b;
  if ((v === 'pipes' || v === 'sea') && innerWidth < innerHeight && !swiped.has(v)) { swiped.add(v); setTimeout(() => { if (view === v) say('화면을 옆으로 밀면 더 넓게 볼 수 있다.', 4); }, 900); }
  if (v) { const [p, t] = VIEWS[v].map(q => B(...q)); const far = innerWidth < innerHeight ? BACK[v] ?? 1.22 : 1; if (far !== 1) p.sub(t).multiplyScalar(far).add(t); b = { p, ...aim(p, t) }; vp = { p: p.clone(), t, kmin: .55 / far }; }
  else { const q = move && move.t < .7 ? route(a.p.x, a.p.z, a.p.x, a.p.z).pop() : null; if (q && free(q[0], q[1])) me.p.set(q[0], me.p.y, q[1]); else standBack(); b = { p: me.p.clone(), yaw: a.yaw, pitch: Math.max(-.5, Math.min(.3, a.pitch * .4)) }; vp = null; }
  view = v; walkTo = null; wheelGo = 0; vel.x = vel.z = 0; b.yaw = near(a.yaw, b.yaw);
  // 가구를 피해 돌아가는 길을 부드러운 곡선으로 잇는다. 멀수록, 많이 돌아볼수록 천천히 간다
  const Q = [[a.p.x, a.p.z]]; if (!calm && v) Q.push(...route(a.p.x, a.p.z, b.p.x, b.p.z, .14)); Q.push([b.p.x, b.p.z]);   // 물러날 때는 곧장 뒤로
  for (let i = Q.length - 2; i > 0; i--) if (Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]) < .08 || Math.hypot(Q[i][0] - Q[i + 1][0], Q[i][1] - Q[i + 1][1]) < .08) Q.splice(i, 1);
  let curve = null, len = a.p.distanceTo(b.p);
  if (Q.length > 2) { const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); curve = new THREE.CatmullRomCurve3(Q.map(([x, z], i) => new THREE.Vector3(x, a.p.y + (b.p.y - a.p.y) * L[i] / L[L.length - 1], z)), false, 'centripetal'); len = curve.getLength(); }
  move = { a, b, curve, t: 0, s: 0, rush: 1, rushTo: 1, dur: calm ? .12 : Math.max(.85, Math.min(3, .45 + len / 2 + Math.abs(b.yaw - a.yaw) / 1.9)) };
  me.yaw = b.yaw; me.pitch = b.pitch; look.x = look.y = lk.x = lk.y = 0; zoom.to = zoom.v = 0; hov.dirty = true; hud(); snd.play(foot());
}
const WALLS_A = [[-3.2, -1.03, -2.3, 1.93], [.05, .03, 1.72, 2.7], [-2.75, 1.95, -.1, 2.7], [-3.1, -2.7, -1.1, -1.95], [-1.55, -1.5, -.35, -.75], [1.7, 2.1, 3.0, 2.7], [2.85, 1.2, 3.2, 1.9], [-2.1, -1.4, -1.68, -.95], [-.25, -1.25, .2, -.8]];
// 걸어 다닐 때 눈앞의 벽이나 물건까지의 거리: 초점과 손전등 밝기를 맞춘다
let ahead = 3.2;
function look3() {
  const p = G.camera.position, y = cam.yaw, c = Math.cos(cam.pitch), dx = -Math.sin(y) * c, dy = Math.sin(cam.pitch), dz = -Math.cos(y) * c; let d = 9;
  for (const [a, k, h] of [[p.x, dx, half[0]], [p.z, dz, half[1]]]) if (Math.abs(k) > 1e-3) d = Math.min(d, ((k > 0 ? h : -h) - a) / k); if (dy < -.02) d = Math.min(d, p.y / -dy);
  for (const [a, b, e, f] of WALLS) { let n = 0, m = 9; for (const [o, k, lo, hi] of [[p.x, dx, a, e], [p.z, dz, -f, -b]]) { if (Math.abs(k) < 1e-3) { if (o < lo || o > hi) m = -1; continue; } const u = (lo - o) / k, v = (hi - o) / k; n = Math.max(n, Math.min(u, v)); m = Math.min(m, Math.max(u, v)); } if (m > n && p.y + dy * n < 1.35) d = Math.min(d, n); }
  return Math.max(.5, d);
}
function free(x, z) { const r = .24; if (Math.abs(x) > half[0] - r || Math.abs(z) > half[1] - r) return false; return !WALLS.some(([a, b, c, d]) => x > a - r && x < c + r && -z > b - r && -z < d + r); }

// ---------- 조사할 곳 ----------
// box: Blender 좌표 중심과 크기. in: 이 시점에서만 눌린다. go: 누르면 다가간다.
const jarY = { sum: .17, eth: -.10, bra: -.37, col: -.64 };
const H_A = [
  { l: '원두 병과 저울', c: [-2.85, 0, 1.03], z: [.6, 1.75, .3], go: 'bench' }, { l: '작업대 서랍', c: [-2.5, .56, .79], z: [.12, .7, .16], go: 'drawer', f: () => setDrawer(true) },
  { l: '칠판', c: [-1.35, 2.66, 1.72], z: [1.6, .1, 1.05], go: 'board' }, { l: '생두 자루', c: [-1.7, 2.3, .4], z: [1.9, .7, .8], go: 'sacks', f: () => say('수마트라 자루. 60kg이라고 찍혀 있지만 배가 유난히 불룩하다. 지금은 이걸 뜯을 때가 아니다.') },
  { l: '로스터', c: [.95, 1.2, 1.2], z: [1.4, 1.0, 1.2], go: 'roaster' }, { l: '냉각판', c: [.75, .557, .62], z: [.95, .92, .28], go: 'tray' },
  { l: '철제함', c: [3.0, 1.55, 1.5], z: [.4, .58, .64], go: 'locker' }, { l: '배전함', c: [3.05, .45, 1.5], z: [.4, .62, .56], go: 'fuse' },
  { l: '전화기와 메모', c: [1.02, -2.6, 1.45], z: [.72, .26, .85], go: 'phone' }, { l: '커피 두 잔', c: [-.95, -1.12, .78], z: [1.05, .68, .3], go: 'table' }, { l: '외투', c: [-.42, -2.58, 1.3], z: [.62, .28, 1.15], go: 'coat' },
  { l: '달력', c: [.36, -2.68, 1.72], z: [.36, .08, .48], f: () => showDoc('calendar') }, { l: '서재 문', c: [3.17, -1.19, 1.05], z: [.12, .95, 2.1], go: 'study' }, { l: '들어온 문', c: [2.29, -2.68, 1.05], z: [1, .12, 2.1], f: () => { snd.play('wrong'); say('바깥에서 잠겼다. 누군가 내가 들어오기를 기다린 것 같다.'); } },
  { l: '찬장', c: [-2.1, -2.4, 1.1], z: [1.95, .6, 2.2], f: () => say('잔과 접시가 가지런하다. 두 벌이 비어 있다.') }, { l: '선반', c: [2.36, 2.45, .95], z: [1.2, .5, 1.9], f: () => say('빈 원두 깡통들. 먼지가 고르게 쌓여 있다. 최근에 손댄 것은 없다.') },
  { l: '작업대 서랍', c: [-2.5, .56, .79], z: [.12, .7, .16], in: 'bench', go: 'drawer', f: () => setDrawer(true) },
  ...Object.keys(R.JARS).map(k => ({ l: () => `${R.JARS[k].name} 병`, o: 'jar_' + k, z: [.14, .14, .24], up: .11, in: 'bench', f: () => { found('jars'); act({ t: 'weigh', jar: k }); } })),
  { l: '저울', c: [-2.76, .56, .95], z: [.26, .24, .1], in: 'bench', f: () => say(s.power ? '병을 누르면 저울에 올라간다.' : '전자저울이다. 전기가 없어 꺼져 있다.') }, { l: '계량 스푼', c: [-2.74, .86, .93], z: [.22, .1, .08], in: 'bench', f: () => { found('spoon'); snd.play('metal'); say('황동 계량 스푼. 손잡이에 “한 스푼 10g”이라고 새겨져 있다.'); } }, { l: '커핑 기록', c: [-2.74, 1.24, .93], z: [.32, .25, .06], in: 'bench', f: () => showDoc('tasting', 'tasting') },
  { l: '유리 퓨즈', o: 'fuse_item', z: [.12, .14, .08], in: 'drawer', if: () => !s.taken.includes('fuse'), f: () => act({ t: 'take', id: 'fuse' }) }, { l: '서랍', c: [-2.35, .56, .77], z: [.55, .7, .06], in: 'drawer', f: () => say(s.taken.includes('fuse') ? '낡은 수첩과 종이뿐이다.' : '낡은 수첩 사이에 유리로 된 것이 반짝인다.') },
  { l: '칠판 읽기', c: [-1.35, 2.66, 1.72], z: [1.5, .06, .94], in: 'board', f: () => showDoc('board', 'board') },
  { l: '퓨즈 칸', c: [3.05, .415, 1.485], z: [.12, .24, .14], in: 'fuse', f: () => act({ t: 'fuse' }) }, { l: '차단기', c: [3.08, .45, 1.6], z: [.1, .4, .14], in: 'fuse', f: () => say('차단기는 모두 올라가 있다. 문제는 아래쪽 퓨즈다.') },
  ...[0, 1, 2, 3].map(i => ({ l: '숫자 돌리기', c: [2.9, 1.6385 - i * .059, 1.56], z: [.06, .056, .10], in: 'locker', if: () => !s.cabinet, f: () => { digits[i] = (digits[i] + 1) % 10; G.repaint('digit_' + i, digits[i]); snd.play('tick'); } })),
  { l: '손잡이 돌리기', c: [2.9, 1.55, 1.40], z: [.1, .12, .1], in: 'locker', if: () => !s.cabinet, f: () => act({ t: 'code', digits }) },
  { l: '로스팅 일지', o: 'logbook', z: [.22, .26, .09], in: 'locker', if: () => s.cabinet, f: () => showDoc('log', 'log') }, { l: '시동 열쇠', o: 'starter_key', z: [.14, .14, .09], in: 'locker', if: () => s.cabinet && !s.taken.includes('starter'), f: () => act({ t: 'take', id: 'starter' }) },
  { l: '시동 구멍', c: [1.525, .87, 1.06], z: [.08, .1, .08], in: 'roaster', f: () => s.lit ? say('불은 이미 붙어 있다.') : act({ t: 'ignite' }) }, { l: '화력 낮추기', c: [1.315, .87, 1.03], z: [.09, .12, .17], in: 'roaster', f: () => setGas(gas - 1) }, { l: '화력 높이기', c: [1.405, .87, 1.03], z: [.09, .12, .17], in: 'roaster', f: () => setGas(gas + 1) },
  { l: '온도계', c: [1.41, .88, 1.325], z: [.26, .06, .26], in: 'roaster', f: () => say(roast && !roast.done ? `지금 ${Math.round(roast.temp)}도.` : '온도계. 150도와 196도에 붉은 점이 찍혀 있다.') }, { l: () => roast && !roast.done ? '배출 손잡이 당기기' : '배출 손잡이', c: [.30, .945, 1.12], z: [.13, .16, .30], in: 'roaster', f: () => { if (roast && !roast.done) roastBtn(); else { lever(); say(s.roasted ? '안쪽 칸까지 비었다.' : '배출구는 비어 있다. 안쪽에 한 칸이 더 있는데, 차가울 때는 열리지 않는다.'); } } },
  { l: '샘플봉', c: [.75, .90, 1.20], z: [.13, .22, .13], in: 'roaster', f: () => { snd.play('metal'); say(roast && !roast.done ? (roast.temp < 150 ? '한 줌 떠 보았다. 아직 풀 냄새가 난다.' : roast.temp < 196 ? '한 줌 떠 보았다. 누런 콩에서 빵 굽는 냄새가 난다.' : '한 줌 떠 보았다. 갈색 콩에 윤기가 돌기 시작한다.') : '콩을 조금 떠서 색과 향을 살피는 샘플봉이다. 손잡이가 반질반질하게 닳았다.'); } }, { l: '투시창', c: [.932, .99, 1.092], z: [.15, .06, .15], in: 'roaster', f: () => say(s.lit ? '붉은 불빛 앞으로 콩이 구른다.' : '유리 너머가 캄캄하다.') }, { l: '냉각판', c: [.75, .55, .72], z: [.8, .5, .08], in: 'roaster', go: 'tray' },
  { l: '황동 열쇠', o: 'study_key', z: [.18, .18, .1], in: 'tray', if: () => s.roasted && !s.taken.includes('study'), f: () => act({ t: 'take', id: 'study' }) }, { l: '냉각판', c: [.75, .557, .62], z: [.9, .88, .1], in: 'tray', f: () => say(s.roasted ? '잘 볶인 콩에서 아직 김이 오른다.' : '볶은 콩을 식히는 판이다. 비어 있다.') },
  { l: '벽에 붙은 메모', c: [.80, -2.67, 1.5], z: [.17, .08, .2], in: 'phone', f: () => showDoc('memo', 'memo') }, { l: '전화기', c: [1.22, -2.55, 1.38], z: [.42, .3, .76], in: 'phone', f: () => { snd.play('click'); say('수화기에서 아무 소리도 나지 않는다. 선이 끊겼다.'); } },
  { l: '커피 두 잔', c: [-.95, -1.12, .79], z: [1.0, .6, .2], in: 'table', f: () => { snd.play('glass'); found('cups'); say('오른쪽 잔은 바닥까지 비었고, 왼쪽 잔은 입도 대지 않았다. 두 사람이 마주 앉았고, 다툰 흔적은 없다.', 7); } }, { l: '외투 주머니', c: [-.42, -2.55, 1.3], z: [.6, .3, 1.1], in: 'coat', f: () => { found('coat'); showDoc('coatnote'); say('사흘 내내 비가 왔는데 외투가 말라 있다. 밖으로 나간 게 아니다.', 7); } },
  { l: '서재 문', c: [3.17, -1.19, 1.05], z: [.14, .95, 2.1], in: 'study', f: () => act({ t: 'door' }) },
];
const workshop = { VIEWS: VIEWS_A, H: H_A, WALLS: WALLS_A, GAIN: GAIN_A, BACK: BACK_A, half: [3.2, 2.7], start: { p: [1.55, -1.75, 1.6], yaw: .72, pitch: -.10 } };
const KIT = { act: a => act(a), say, found, showDoc, snd, tween, ease, goView, openSheet, closeSheets, sheetOpen, travel, record, calm, $, home, get playing() { return playing; }, get s() { return s; }, get parts() { return parts; }, get G() { return G; }, get view() { return view; } };
const study = makeStudy(KIT), cellar = makeCellar(KIT); Object.assign(EV, study.EV, cellar.EV);
const ROOM = () => ({ a: workshop, b: study, c: cellar })[G.room], foot = () => G.room === 'c' && cellar.wet() ? 'splash' : 'step';
const ray = new THREE.Raycaster(), bx = new THREE.Box3(), hit = new THREE.Vector3(), nd = new THREE.Vector2();
function boxOf(h) { const c = h.o ? parts[h.o].getWorldPosition(new THREE.Vector3()) : B(...h.c); if (h.up) c.y += h.up; return bx.setFromCenterAndSize(c, hit.set(h.z[0], h.z[2], h.z[1])); }
const live = h => (h.in ?? null) === view && (!h.if || h.if());
// 걸어 다닐 때 여러 물건이 겹쳐 보이면, 눈에 보이는 곳이 들어 있는 물건을 고른다 (앞 물건의 빈 가장자리 너머로 보이는 뒤 물건이 눌리도록)
let occ = null, occRoom = '';
const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
function seenAt() {
  if (occRoom !== G.room) { occRoom = G.room; occ = []; G.scene.traverse(o => { if (o.isMesh && !o.material.transparent && o.material.visible !== false) occ.push(o); }); }
  const h = ray.intersectObjects(occ, false).find(o => o.distance > .1 && shown(o.object)); return h ? h.distance : 1e9;
}
function span(b, r) {   // 광선이 상자를 지나는 구간
  let t0 = 0, t1 = 1e9;
  for (const k of ['x', 'y', 'z']) { const o = r.origin[k], d = r.direction[k]; if (Math.abs(d) < 1e-9) { if (o < b.min[k] || o > b.max[k]) return null; continue; } const u = (b.min[k] - o) / d, w = (b.max[k] - o) / d; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); if (t0 > t1) return null; }
  return [t0, t1];
}
function pick(x, y) {
  ray.setFromCamera(nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), G.camera); let best = null, bd = 1e9; const v = new THREE.Vector3();
  if (view) { for (const h of H) { if (!live(h)) continue; const b = boxOf(h); if (!ray.ray.intersectBox(b, v)) continue; const vol = h.z[0] * h.z[1] * h.z[2]; const d = v.distanceTo(ray.ray.origin) + Math.cbrt(vol) * .6; if (d < bd) { bd = d; best = h; } } return best; }
  let c = []; for (const h of H) { if (!live(h)) continue; const sp = span(boxOf(h), ray.ray); if (sp) c.push({ h, a: sp[0], b: sp[1], d: sp[0] + Math.cbrt(h.z[0] * h.z[1] * h.z[2]) * .15 }); }
  if (c.length > 1) { const D = seenAt(), inside = c.filter(q => D > q.a - .1 && D < q.b + .1); if (inside.length) c = inside; }
  for (const q of c) if (q.d < bd) { bd = q.d; best = q.h; }
  return best;
}
const name = h => typeof h.l === 'function' ? h.l() : h.l;

// ---------- 입력 ----------
const cv = $('c'), keys = new Set(), hov = { x: 0, y: 0, t: 0, gap: 70, on: false, dirty: false }; let ptr = null;
function hover(ms) {   // 마우스 아래 물건의 이름표
  if (!hov.dirty || ms - hov.t < hov.gap) return; hov.t = ms; hov.dirty = false; const t0 = performance.now(), h = hov.on && playing && !move && !sheetOpen() && !(ptr?.far > 7) ? pick(hov.x, hov.y) : null; hov.gap = performance.now() - t0 > 4 ? 160 : 70;   // 겹쳐 보이는 곳은 재는 데 시간이 걸리므로 더 띄엄띄엄
  cv.classList.toggle('hot', !!h); $('tip').hidden = !h; if (h) { $('tip').textContent = name(h); $('tip').style.transform = `translate(${Math.min(hov.x + 16, innerWidth - 150)}px,${hov.y + 18}px)`; }
}
// 두 손가락(터치 화면): 벌리면 다가가고 오므리면 물러난다. 가까이 볼 때 끝까지 오므리면 한 걸음 물러선다
const fingers = new Map(); let pinch = null;
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
cv.addEventListener('pointerdown', e => {
  if (!playing) return;
  if (e.pointerType === 'touch') { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { pinch = { d: spread(), pull: view && zoom.to < .02 ? 0 : -1, done: false }; if (ptr) ptr.far = 99; } }
  if (ptr) return; cv.setPointerCapture(e.pointerId); ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, far: 0 }; snd.start();
});
cv.addEventListener('pointermove', e => {
  if (!playing) return;
  const f = fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; }
  if (pinch && f && fingers.size === 2) {
    const d = spread(), k = d - pinch.d, S = Math.min(innerWidth, innerHeight); pinch.d = d; if (ptr && e.pointerId === ptr.id) { ptr.x = e.clientX; ptr.y = e.clientY; }
    if (pinch.done || move || sheetOpen()) return;
    if (!view) { walkTo = null; wheelGo = Math.max(-1.6, Math.min(1.6, wheelGo + k * 4 / S)); return; }
    if (pinch.pull >= 0 && k < 0 && (pinch.pull -= k) > S * .16) { pinch.done = true; goView(null); return; }
    zoom.to = Math.max(0, Math.min(1, zoom.to + k * 2.4 / S)); return;
  }
  if (ptr && e.pointerId === ptr.id) { const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.far = Math.max(ptr.far, Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy)); if (ptr.far > 7) { const k = lookK(e.pointerType === 'touch'); if (view) { const [mx, my] = pan(); look.x = Math.max(-mx, Math.min(mx, look.x + dx * k * .7)); look.y = Math.max(-my, Math.min(my, look.y + dy * k * .7)); } else { me.yaw += dx * k; me.pitch = Math.max(-1.2, Math.min(1.1, me.pitch + dy * k)); } } }
  if (e.pointerType !== 'touch') { hov.x = e.clientX; hov.y = e.clientY; hov.on = true; hov.dirty = true; if (!$('tip').hidden) $('tip').style.transform = `translate(${Math.min(hov.x + 16, innerWidth - 150)}px,${hov.y + 18}px)`; }
});
const up = e => { if (fingers.delete(e.pointerId) && fingers.size < 2) pinch = null; if (!ptr || e.pointerId !== ptr.id) return; const tap = ptr.far <= 7 && e.type === 'pointerup'; ptr = null; if (tap) tapAt(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { hov.on = false; hov.dirty = false; $('tip').hidden = true; cv.classList.remove('hot'); });
function tapAt(x, y) {
  if (sheetOpen()) return; if (move) { if (move.s > .25) move.rushTo = 3; return; }   // 걸어가는 도중에 한 번 더 누르면 서두른다 (물건은 도착한 뒤에 눌린다)
  const h = pick(x, y);
  if (h) { h.f?.(); if (h.go) goView(typeof h.go === 'function' ? h.go() : h.go); return; }
  if (!view) { const r = ray.ray; if (r.direction.y < -.05) { const q = r.at(-r.origin.y / r.direction.y, new THREE.Vector3()); walkTo = route(me.p.x, me.p.z, q.x, q.z); wheelGo = 0; stuck = 0; } }
}
// 마우스 휠: 걸어 다닐 때는 앞뒤로, 가까이 볼 때는 더 다가가거나 물러난다
let wheelT = 0, pull = -1;
cv.addEventListener('wheel', e => {
  if (!playing || sheetOpen()) return; e.preventDefault(); const d = -e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1) * (e.ctrlKey ? 3 : 1);
  const now = performance.now(), fresh = now - wheelT > 250; wheelT = now; if (move) return;
  if (!view) { walkTo = null; wheelGo = Math.max(-1.6, Math.min(1.6, wheelGo + d * .004)); return; }
  if (fresh) pull = zoom.to < .02 && d < 0 ? 0 : -1;
  if (pull >= 0 && d < 0 && (pull -= d) >= 80) { pull = -1; goView(null); return; }
  zoom.to = Math.max(0, Math.min(1, zoom.to + d * .0022));
}, { passive: false });
// 화면의 이동 버튼: 누르고 있는 동안 걷거나 돈다
for (const [id, k, v] of [['pF', 'f', 1], ['pB', 'f', -1], ['pL', 't', 1], ['pR', 't', -1]]) {
  const b = $(id), nudge = () => { walkTo = null; if (k === 'f') wheelGo = Math.max(-1.6, Math.min(1.6, wheelGo + v * .45)); else turnGo = Math.max(-1.6, Math.min(1.6, turnGo + v * .35)); }; let t0 = 0;
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } pad[k] = v; t0 = performance.now(); walkTo = null; wheelGo = turnGo = 0; snd.start(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (pad[k] !== v) return; pad[k] = 0; if (e.type === 'pointerup' && performance.now() - t0 < 260) nudge(); });   // 짧게 누르면 한 걸음
  b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (!e.detail) nudge(); });   // 키보드로 누른 경우
}
$('near').onclick = () => { zoom.to = Math.min(1, zoom.to + .34); };
addEventListener('keydown', e => {
  if (!playing) return; if (e.key === 'Escape') { e.preventDefault(); if (sheetOpen()) closeSheets(); else if (view) goView(null); else if (!moving) openMenu(); return; }
  if (sheetOpen() || e.target.tagName === 'INPUT') return; if (e.code === 'KeyF' && !e.repeat) return toggleTorch(); if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { if (!/^Shift/.test(e.code)) { e.preventDefault(); walkTo = null; wheelGo = 0; } if (view && !e.repeat && /^(KeyS|ArrowDown)$/.test(e.code) && zoom.to < .03) goView(null); keys.add(e.code); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); fingers.clear(); pinch = null; });
document.addEventListener('gesturestart', e => e.preventDefault());   // 아이폰: 두 손가락으로 페이지가 확대되지 않게
document.addEventListener('visibilitychange', () => { snd.mute(document.hidden || !playing); if (document.hidden && playing) save(); });
$('back').onclick = () => { if (zoom.to > .03) zoom.to = 0; else goView(null); }; $('gMinus').onclick = () => setGas(gas - 1); $('gPlus').onclick = () => setGas(gas + 1); $('rGo').onclick = roastBtn;
document.querySelectorAll('[data-x]').forEach(b => b.onclick = closeSheets); $('doc').onclick = closeSheets;
document.querySelectorAll('.sheet').forEach(d => d.addEventListener('pointerdown', e => { if (e.target === d && d.id !== 'end' && d.id !== 'choose') closeSheets(); }));
document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act({ t: 'answer', id: b.dataset.a }));
$('bHint').onclick = () => { const h = R.hint(s); s = h.state; save(); say(h.level ? `힌트 ${h.level}/${h.max}. ${h.text}` : h.text, 11); snd.play('click'); };
$('bNote').onclick = () => { $('clues').replaceChildren(...(s.clues.length ? s.clues : [null]).map(c => { const li = document.createElement('li'); if (!c) { li.textContent = '아직 적은 것이 없다.'; return li; } const b = document.createElement('b'), p = document.createElement('div'); b.textContent = R.CLUES[c][0]; p.textContent = R.CLUES[c][1]; if (R.EVIDENCE.includes(c) || R.EVIDENCE2.includes(c)) li.className = 'ev'; li.append(b, p); return li; })); snd.play('paper'); openSheet('note'); };
function openMenu() { openSheet('menu'); } $('bMenu').onclick = openMenu;
const reset = async () => { s = R.newGame(level); save(); closeSheets(); opt.dots = R.LEVELS[level].dots; $('oDots').checked = opt.dots; store.set(OPT, JSON.stringify(opt)); if (G.room === 'a') setup(); else { moving = true; $('fade').classList.add('on'); await new Promise(f => setTimeout(f, calm ? 120 : 1000)); await load(p => { $('fmsg').textContent = `작업실로 돌아가는 중 ${Math.round(p * 100)}%`; }); $('fmsg').textContent = ''; $('fade').classList.remove('on'); moving = false; } intro(); };
$('bReset').onclick = $('bAgain').onclick = reset; $('eOther').onclick = () => { s = { ...s, ending: null }; save(); closeSheets(); restore(); goView('table'); openSheet('choose'); };
// 난이도: 첫 화면에서 고르고, 메뉴에서 도중에 바꿀 수도 있다
let level = 'normal';
function levels() {
  for (const box of document.querySelectorAll('.lv')) box.replaceChildren(...Object.entries(R.LEVELS).map(([k, v]) => { const b = document.createElement('button'); b.textContent = v.name; b.setAttribute('aria-pressed', k === level); b.onclick = () => { level = k; snd.play('click'); if (box.dataset.live !== undefined && s.level !== k) { s = { ...s, level: k, pulled: [], weighed: [], lie: 0 }; opt.dots = v.dots; $('oDots').checked = v.dots; store.set(OPT, JSON.stringify(opt)); save(); setLevel(k); for (const n of DOCS) G.repaint(n); if (G.room !== 'a') ROOM().restore(); hud(); } levels(); }; return b; }));
  document.querySelectorAll('.lvt').forEach(e => { e.textContent = R.LEVELS[level].text; });
}
function bindOpt() {
  const put = () => store.set(OPT, JSON.stringify(opt)); opt.q ??= matchMedia('(pointer: coarse)').matches ? 1.25 : 1.6; $('oVol').value = opt.vol; $('oExp').value = opt.exp; $('oSens').value = opt.sens; $('oQ').value = opt.q; $('oBolt').checked = opt.bolt; $('oBlur').checked = opt.blur; $('oDots').checked = opt.dots; $('oPad').checked = opt.pad; G.exposure(opt.exp); G.quality(opt.q); G.blur(opt.blur); snd.volume(opt.vol);
  $('oVol').oninput = e => { opt.vol = +e.target.value; snd.volume(opt.vol); put(); }; $('oExp').oninput = e => { opt.exp = +e.target.value; G.exposure(opt.exp); put(); }; $('oSens').oninput = e => { opt.sens = +e.target.value; put(); }; $('oQ').onchange = e => { opt.q = +e.target.value; ad.up = -1; G.quality(opt.q); put(); }; $('oBolt').onchange = e => { opt.bolt = e.target.checked; put(); }; $('oBlur').onchange = e => { opt.blur = e.target.checked; G.blur(opt.blur); put(); }; $('oDots').onchange = e => { opt.dots = e.target.checked; put(); }; $('oPad').onchange = e => { opt.pad = e.target.checked; put(); hud(); };
}
function intro() { say('등 뒤에서 자물쇠가 잠겼다. 정전이다. 손전등이 있으니 우선 전기부터 살리자.', 8); trod = 0; tipT = 8.6; }
const TIP = matchMedia('(pointer: coarse)').matches ? '화면을 밀어 둘러보고, 바닥을 누르거나 아래쪽 ▲▼ 버튼으로 걷는다. 두 손가락을 벌리면 다가간다.' : '화면을 끌어 둘러보고, 바닥을 누르거나 ▲▼ 버튼(W·S 키, 마우스 휠)으로 걷는다.';

// ---------- 매 순간 ----------
let torchOn = true, fdist = 2.6, fap = 0;
function toggleTorch() { torchOn = !torchOn; $('bTorch').setAttribute('aria-pressed', torchOn); snd.play('click'); } $('bTorch').onclick = toggleTorch;
let tock = 1, last = 0, bolt = 9, boltK = null, flick = 1; const v3 = new THREE.Vector3();
// 느린 기기: 화질을 한 단계씩 낮춰 보고, 빨라지지 않으면 되돌린다
const ad = { n: -90, t0: 0, lv: 0, base: 0, from: 0, stop: false, up: 0, fast: 0, prev: 0, sum: 0, k: 0 }, UP = 1.36, PHONE = matchMedia('(pointer: coarse)').matches;
function adapt(ms) {
  const d = ms - ad.prev; ad.prev = ms;
  if (ad.stop || !playing || document.hidden) { ad.n = -30; return; } if (++ad.n <= 0) { if (!ad.n) { ad.t0 = ms; ad.sum = ad.k = 0; } return; }
  if (d < 100) { ad.sum += d; ad.k++; } if (ad.n < 90) return;   // 방을 새로 받을 때처럼 한 번 크게 멈춘 장면은 빼고 잰다
  const avg = ad.k > 45 ? ad.sum / ad.k : (ms - ad.t0) / 90; ad.n = -20; if (avg > 200) return;   // 가려진 창은 브라우저가 일부러 늦춘다
  const set = l => { ad.lv = l; G.quality(opt.q * [1, .84, .7, .6][l] * (ad.up > 0 ? UP : 1)); G.lite(l > 2); };
  // 여유가 있는 휴대폰: 한 단계 더 선명하게 그려 보고, 조금이라도 느려지면 되돌린 뒤 다시 올리지 않는다
  if (ad.up > 0) { if (avg > 18.2) { ad.up = -1; ad.base = 0; set(0); } return; }
  if (!ad.up && PHONE && !ad.lv && !ad.base && opt.q < 1.5 && innerWidth * innerHeight * (opt.q * UP) ** 2 < 1.7e6) { if (avg < 17.4) { if (++ad.fast > 1) { ad.up = 1; set(0); return; } } else ad.fast = 0; }
  if (ad.base) {   // 낮춰 본 결과: 빨라졌으면 그대로, 아니면 한 단계만 더 해 보고, 그래도 아니면 되돌리고 그만둔다
    if (avg < ad.base * .9) ad.base = 0; else if (ad.lv - ad.from < 2 && ad.lv < 3) { set(ad.lv + 1); return; } else { set(ad.from); ad.stop = true; return; }
  }
  if (avg < (ad.lv >= 2 ? 25 : 19) || ad.lv === 3) return; ad.base = avg; ad.from = ad.lv; set(ad.lv + 1);   // 움직임이 끊기지 않도록 60장 근처를 지킨다
}
// 다가가면 화면 가운데 가까이 있는 물건에 초점을 맞춘다
const af = { v: null, d: 0 };
function autofocus(v, d) {
  if (af.v === v) return af.d; af.v = v; const ds = [];
  for (const [x, y] of [[0, 0], [-.22, -.12], [.22, -.12], [0, -.3], [0, .2]]) { ray.setFromCamera(nd.set(x, y), G.camera); const h = ray.intersectObject(G.scene, true).find(o => o.object.isMesh && !o.object.material.transparent && o.distance > .15); if (h) ds.push(h.distance); }
  ds.sort((a, b) => a - b); return af.d = ds.length ? Math.min(d * 1.05, Math.max(d * .55, ds[ds.length >> 1])) : d;
}
function frame(ms) {
  requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t; if (moving || !G.room) return; advance(dt, t); G.render(t); adapt(ms); hover(ms);
}
function advance(dt, t) {
  for (let i = anim.length - 1; i >= 0; i--) { const a = anim[i]; a.t = Math.min(1, a.t + dt / a.dur); a.fn(a.t); if (a.t >= 1) { anim.splice(i, 1); a.done?.(); } }
  if (puffing) { const e = puffing; e.t += dt; G.smoke = e.t < 1.1 ? e.from + (e.peak - e.from) * ease(e.t / 1.1) : e.peak + (e.end - e.peak) * ease(Math.min(1, (e.t - 1.1) / e.dur)); if (e.t > 1.1 + e.dur) puffing = null; }
  if (playing && !sheetOpen() && !s.ending) s.secs += dt;
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0;
  const has = (...c) => c.some(k => keys.has(k)) ? 1 : 0, on = playing && !sheetOpen();
  if (tipT > 0 && on && (tipT -= dt) <= 0) { if (view || trod > 1.5 || s.secs > 60) tipT = 0; else if (sayT > 0) tipT = 1.5; else say(TIP, 9); }
  if (on && !view && !move) {   // 걷기: 서서히 빨라지고 서서히 멈춘다
    const f = Math.max(-1, Math.min(1, has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') + pad.f)), r = has('KeyD') - has('KeyA'), V = 1.15 * (has('ShiftLeft', 'ShiftRight') ? 1.6 : 1), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw); let tx = 0, tz = 0;
    if (f || r) { walkTo = null; wheelGo = 0; const n = Math.hypot(f, r), v = V * (f < 0 ? .8 : 1); tx = (-sn * f + cs * r) / n * v; tz = (-cs * f - sn * r) / n * v; }
    else if (Math.abs(wheelGo) > .01) { const v = Math.sign(wheelGo) * Math.min(1.4, Math.abs(wheelGo) * 4 + .2), w = wheelGo - v * dt; tx = -sn * v; tz = -cs * v; wheelGo = w * wheelGo > 0 ? w : 0; }
    else if (walkTo) { let q = walkTo[0], dx = q[0] - me.p.x, dz = q[1] - me.p.z, n = Math.hypot(dx, dz); while (walkTo.length > 1 && n < .2) { walkTo.shift(); q = walkTo[0]; dx = q[0] - me.p.x; dz = q[1] - me.p.z; n = Math.hypot(dx, dz); } if (n < .05) walkTo = null; else { let rest = n; for (let i = 1; i < walkTo.length; i++) rest += Math.hypot(walkTo[i][0] - walkTo[i - 1][0], walkTo[i][1] - walkTo[i - 1][1]); const v = Math.min(1.15, rest * 2.4 + .12); tx = dx / n * v; tz = dz / n * v; } }
    const k = 1 - Math.exp(-dt * (tx || tz ? 6 : 8.5)); vel.x += (tx - vel.x) * k; vel.z += (tz - vel.z) * k; if (!tx && !tz && Math.hypot(vel.x, vel.z) < .01) vel.x = vel.z = 0;
    const px = me.p.x, pz = me.p.z, x = px + vel.x * dt, z = pz + vel.z * dt; if (free(x, pz)) me.p.x = x; else vel.x = 0; if (free(me.p.x, z)) me.p.z = z; else vel.z = 0;
    const go = Math.hypot(me.p.x - px, me.p.z - pz), want = Math.hypot(tx, tz) * dt; stuck = walkTo && want > 1e-5 && go < want * .2 ? stuck + dt : 0; if (stuck > .4) { walkTo = null; stuck = 0; }
    walked(go); pace = go / dt;
  } else { vel.x = vel.z = 0; if (!on) wheelGo = 0; if (!move) pace = 0; }
  { const can = on && !move; let t = can ? Math.max(-1, Math.min(1, has('ArrowLeft', 'KeyQ') - has('ArrowRight', 'KeyE') + pad.t)) * 1.4 : 0; if (t || !can) turnGo = 0; else if (Math.abs(turnGo) > .004) { t = Math.sign(turnGo) * Math.min(1.4, Math.abs(turnGo) * 5 + .2); const w = turnGo - t * dt; turnGo = w * turnGo > 0 ? w : 0; } turnV += (t - turnV) * (1 - Math.exp(-dt * (t ? 7 : 12))); if (!can || !t && Math.abs(turnV) < 1e-3) turnV = 0; if (turnV) { if (view) look.x += turnV * dt * .6; else me.yaw += turnV * dt; } }   // 돌기도 서서히
  if (on && view && !move) { const z = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'); if (z) zoom.to = Math.max(0, Math.min(1, zoom.to + z * dt * .9)); const off = zoom.to > .97; if (off !== nearOff) $('near').disabled = nearOff = off; }
  if (view) { const k = 1 - Math.exp(-dt * 11), [mx, my] = pan(); look.x = Math.max(-mx, Math.min(mx, look.x)); look.y = Math.max(-my, Math.min(my, look.y)); lk.x += (look.x - lk.x) * k; lk.y += (look.y - lk.y) * k; }
  if (move) {   // 다가가거나 물러나는 중: 먼저 고개를 돌리고, 길을 따라 걸어간다
    const m = move, px = cam.p.x, pz = cam.p.z; m.s += dt; m.rush += (m.rushTo - m.rush) * (1 - Math.exp(-dt * 6)); m.t = Math.min(1, m.t + dt * m.rush / m.dur); const k = ease(m.t), kr = ease(Math.min(1, m.t / .85)), by = view ? m.b.yaw : me.yaw, bp = view ? m.b.pitch : me.pitch;
    if (m.curve) m.curve.getPointAt(k, cam.p); else cam.p.lerpVectors(m.a.p, m.b.p, k); const go = Math.hypot(cam.p.x - px, cam.p.z - pz); walked(go); pace = go / dt;
    cam.yaw = m.a.yaw + (by - m.a.yaw) * kr + (view ? lk.x : 0); cam.pitch = m.a.pitch + (bp - m.a.pitch) * kr + (view ? lk.y : 0); if (m.t >= 1) { move = null; hov.dirty = true; }
  } else if (!view) { cam.p.copy(me.p); const k = 1 - Math.exp(-dt * 11); cam.yaw += (me.yaw - cam.yaw) * k; cam.pitch += (me.pitch - cam.pitch) * k; zoom.f = 1; }
  else { zoom.v += (zoom.to - zoom.v) * (1 - Math.exp(-dt * 6)); zoom.f = Math.max(1 - (1 - vp.kmin) * zoom.v, Math.min(1, .3 / vp.p.distanceTo(vp.t))); cam.p.lerpVectors(vp.t, vp.p, zoom.f); cam.yaw = me.yaw + lk.x; cam.pitch = me.pitch + lk.y; }
  const bob = calm ? 0 : Math.sin(stride / .7 * Math.PI) * .011 * Math.min(1, pace / .8);
  if (!playing) { cam.yaw = start.yaw + (calm ? 0 : Math.sin(t * .13) * .05); cam.pitch = -.08; }
  G.camera.position.copy(cam.p); G.camera.position.y += bob; const sw = calm ? 0 : view ? .35 : 1; G.camera.position.y += Math.sin(t * 1.25) * .0035 * sw; G.camera.rotation.set(cam.pitch + (Math.sin(t * .9) * .0022 + Math.sin(t * 2.3) * .0008) * sw, cam.yaw + (Math.sin(t * .63) * .0026 + Math.sin(t * 1.9) * .0007) * sw, (bob * .35 + Math.sin(t * .5) * .0016) * sw, 'YXZ'); G.camera.updateMatrixWorld();
  { const V = view && VIEWS[view], d = V ? Math.hypot(V[0][0] - V[1][0], V[0][1] - V[1][1], V[0][2] - V[1][2]) * (innerWidth < innerHeight ? BACK[view] ?? 1.22 : 1) : 2.6, near = V && !move ? autofocus(view, d) : d; fdist += ((V ? Math.max(.2, near - (1 - zoom.f) * d) : near) - fdist) * Math.min(1, dt * 5); fap += ((V ? .55 : playing ? .16 : .3) - fap) * Math.min(1, dt * 4); const C3 = !view; if (C3) { ahead += (Math.min(3.2, look3()) - ahead) * Math.min(1, dt * 6); } G.focus(view ? fdist : C3 ? ahead : 3.2, fap); G.torch.on = playing && torchOn ? 1 : 0; { const k = Math.min(1, dt * 4), T = G.torch; T.gain += ((GAIN[view] ?? (C3 ? Math.min(1, .16 + .84 * Math.pow(ahead / 2.6, 1.6)) * (G.room === 'b' ? .56 : 1) : 1)) - T.gain) * k; T.haze += ((view === 'bench' || view === 'drawer' ? .3 : view ? .7 : 1) - T.haze) * k; } G.torchTick(dt, t, V && zoom.f < 1 ? (fdist + (1 - zoom.f) * d) * Math.pow(zoom.f, .606) : fdist); }
  if (playing && G.room === 'b' && s.clock && (tock -= dt) < 0) { tock = 1; snd.play('tock'); }
  if (G.room === 'c') cellar.tick(dt, t);
  tickRoast(dt); const temp = roast && !roast.done ? roast.temp : s.lit ? 90 : 60; if (parts.needle) { parts.needle.rotation.z += (-gaugeAngle(temp) * Math.PI / 180 - parts.needle.rotation.z) * Math.min(1, dt * 5); parts.knob.rotation.z += (-knobAngle(gas) * Math.PI / 180 - parts.knob.rotation.z) * Math.min(1, dt * 14); }
  if (roast && !roast.done) $('temp').textContent = `${Math.round(roast.temp)}℃`; else $('temp').textContent = '대기';
  if (spin > 0) { spin -= dt; parts.stirrer.rotation.y -= dt * 1.6 * Math.min(1, spin); }
  const fl = s.lit && !s.roasted ? (.6 + (roast && !roast.done ? gas * .14 : .1)) * (.85 + .15 * Math.sin(t * 13) * Math.sin(t * 7.3)) : .01; G.fire.color.setRGB(2.0 * fl, .55 * fl, .1 * fl);
  flick += ((1 + (calm ? 0 : .11 * Math.sin(t * 9.1) * Math.sin(t * 5.7) + .05 * Math.sin(t * 23))) - flick) * Math.min(1, dt * 12); G.W.flick = flick;
  if (playing && (bolt -= dt) < 0) { bolt = 22 + Math.random() * 30; if (opt.bolt) { boltK = 0; snd.play('thunder', .7 + Math.random() * 1.6); } else snd.play('thunder'); }
  if (boltK !== null) { boltK += dt; G.W.C = Math.max(0, (boltK < .09 ? 1 : boltK < .16 ? .15 : boltK < .26 ? .75 : .75 * Math.exp(-(boltK - .26) * 6))) * .55; if (boltK > 1.2) { boltK = null; G.W.C = 0; } }
  H.forEach((h, i) => { const d = dots[i]; let on = 0; if (playing && opt.dots && live(h) && !sheetOpen() && !move) { boxOf(h).getCenter(v3); const D = v3.distanceTo(G.camera.position); v3.project(G.camera); if (v3.z < 1 && Math.abs(v3.x) < .95 && Math.abs(v3.y) < .9) { on = view ? .75 : D < 2.7 ? .8 : 0; d.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px)`; } } d.style.opacity = on; });
}

// ---------- 시작 ----------
async function boot() {
  let saved;
  try {
    await Promise.race([Promise.all(FONTS.map(f => document.fonts.load(f, '밤배 로스터리 신맛 단맛 흙내 0123456789'))), new Promise(r => setTimeout(r, 5000))]).catch(() => { });
    const hot = self.claude?.hot; saved = R.load(hot?.data?.save ?? store.get(KEY)); if (saved) s = saved; level = s.level; hot?.snapshot?.(() => ({ save: JSON.stringify(s) })); setLevel(level); levels();
    G = createGame($('c'), () => anim.length > 0 || spin > 0); await G.enter(s.room, p => { $('bGo').textContent = `불러오는 중 ${Math.round(p * 100)}%`; });
  } catch (e) { console.error(e); $('bGo').textContent = '불러오지 못했습니다. 새로고침해 주세요'; return; }
  setup(); bindOpt();
  $('bGo').disabled = false; $('bGo').textContent = saved && saved.secs > 5 ? '처음부터' : '손전등을 켠다'; if (saved && saved.secs > 5) { $('bCont').hidden = false; $('bCont').className = 'go'; $('bGo').className = ''; }
  let titleT = 0, away = false;
  const enter = fresh => { clearTimeout(titleT); snd.start(); snd.volume(opt.vol); if (away) setTimeout(() => snd.play('lock', .3), 200); else snd.play('lock', .5); away = false; playing = true; $('title').classList.add('off'); $('title').inert = true; titleT = setTimeout(() => $('title').style.display = 'none', 1300); $('hud').hidden = false; $('c').focus({ preventScroll: true }); if (fresh) reset(); else { restore(); say({ a: '다시 작업실이다.', b: '다시 서재다.', c: '다시 지하 창고다.' }[s.room]); } };
  $('bGo').onclick = () => enter(true); $('bCont').onclick = () => enter(false);
  // 그만하기: 지금까지의 진행을 저장하고 첫 화면으로 돌아간다. 소리는 잦아들고, 다음에 '이어서 하기'를 누르면 그 방에서 다시 잇는다
  const quit = () => {
    if (!playing || moving) return; clearTimeout(titleT); playing = false; away = true; save(); closeSheets(); anim.length = 0; spin = 0; setup();
    $('hud').hidden = true; $('tip').hidden = true; $('c').classList.remove('hot'); $('title').style.display = ''; $('title').inert = false; void $('title').offsetWidth; $('title').classList.remove('off');
    level = s.level; levels(); $('bGo').textContent = '처음부터'; $('bGo').className = ''; $('bCont').hidden = false; $('bCont').className = 'go'; $('bCont').focus({ preventScroll: true });
    snd.volume(0); titleT = setTimeout(() => { if (!playing) snd.mute(true); }, 600);
  };
  $('bQuit').onclick = quit;
  self.__game = { get s() { return s; }, get roast() { return roast; }, get view() { return view; }, get busy() { return moving; }, get gliding() { return !!move; }, get lookK() { return lookK(false); }, get walk() { return walkTo; }, zoom, vel, pad, route, get turnGo() { return turnGo; }, get walls() { return WALLS; }, get half() { return half; }, get start() { return start; }, pick, G, ad, adapt, get VIEWS() { return VIEWS; }, get H() { return H; }, set s(v) { s = v; }, setup, travel, act, advance, goView, me, cam, screen: l => { const h = H.find(h => live(h) && name(h) === l); if (!h) return null; boxOf(h).getCenter(v3).project(G.camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; } };
  requestAnimationFrame(frame);
}
boot();
