// 모든 소리는 그 자리에서 합성한다.
let ac, out, vol = .8, noiseBuf, rainG, roarG;
export function start() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = vol; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, q, g) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = ac.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(0, Math.random() * 3); return v; };
  rainG = [loop('lowpass', 620, .3, .16), loop('bandpass', 3400, .5, .028)]; loop('lowpass', 90, .4, .20); roarG = [loop('lowpass', 210, .8, 0), loop('bandpass', 720, 1.2, 0)];
}
export const volume = v => { vol = v; if (out) out.gain.setTargetAtTime(v, ac.currentTime, .05); };
export const mute = m => { if (ac) m ? ac.suspend() : ac.resume(); };
export const roar = g => { if (!ac) return; roarG[0].gain.setTargetAtTime(g ? .12 + g * .03 : 0, ac.currentTime, .4); roarG[1].gain.setTargetAtTime(g * .006, ac.currentTime, .4); };
function nz(t, dur, f, g, type = 'bandpass', q = 1, f2) { const s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; const v = ac.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(v).connect(out); s.start(t, Math.random() * 3); s.stop(t + dur); }
function tn(t, dur, f, g, type = 'sine', f2) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); const v = ac.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(v).connect(out); o.start(t); o.stop(t + dur); }
const F = {
  step: t => { nz(t, .11, 150 + Math.random() * 70, .34, 'lowpass', 1); nz(t + .03, .05, 1500, .02); if (Math.random() < .12) tn(t, .22, 260, .012, 'sawtooth', 190); },
  click: t => { nz(t, .025, 2600, .25); tn(t, .04, 420, .08, 'triangle', 180); }, tick: t => nz(t, .018, 4200, .22), tock: t => { nz(t, .02, 1900, .055, 'bandpass', 3); tn(t, .05, 240, .02, 'triangle', 170); }, paper: t => { nz(t, .16, 5200, .10, 'highpass'); nz(t + .09, .2, 3800, .08); },
  metal: t => { [820, 1370, 2210].forEach((f, i) => tn(t, .35 - i * .07, f, .035)); nz(t, .05, 3000, .16); }, glass: t => { [2100, 3350].forEach(f => tn(t, .22, f, .03)); nz(t, .03, 5000, .07); },
  drawer: t => { nz(t, .42, 480, .28, 'bandpass', .8, 900); nz(t + .4, .06, 200, .4, 'lowpass'); }, door: t => { tn(t, 1.4, 130, .05, 'sawtooth', 96); nz(t, 1.3, 420, .10, 'bandpass', 3, 700); nz(t + 1.3, .16, 140, .5, 'lowpass'); },
  power: t => { nz(t, .06, 1800, .5); tn(t, .5, 60, .3, 'square', 58); tn(t + .1, 1.4, 120, .06, 'sawtooth', 119); }, wrong: t => { nz(t, .05, 700, .3); nz(t + .1, .05, 500, .3); }, lock: t => { nz(t, .04, 1500, .4); tn(t + .08, .12, 220, .2, 'triangle', 90); nz(t + .1, .12, 300, .4, 'lowpass'); },
  bell: t => { [1244, 2490, 3730].forEach((f, i) => tn(t, 1.3 - i * .3, f, .09 / (i + 1))); }, pop: t => { nz(t, .022, 1700 + Math.random() * 1800, .30, 'bandpass', 2); tn(t, .02, 700, .08, 'triangle', 240); },
  splash: t => { nz(t, .16, 520 + Math.random() * 260, .26, 'bandpass', .8, 1500); nz(t + .05, .22, 2600, .045, 'bandpass', .7, 900); tn(t + .03, .09, 300 + Math.random() * 160, .03, 'sine', 720); },
  drip: t => { const f = 900 + Math.random() * 900; tn(t, .07, f, .035, 'sine', f * 1.9); tn(t + .045, .16, f * 1.5, .012, 'sine', f * 1.2); },
  squeak: t => { for (let i = 0; i < 4; i++) tn(t + i * .24, .2, 620 + i * 60, .022, 'sawtooth', 760 + i * 70); nz(t, 1, 900, .05, 'bandpass', 5, 1300); }, gush: t => { nz(t, 2.4, 500, .45, 'bandpass', .5, 1100); nz(t, 2.4, 160, .35, 'lowpass', .7); },
  drain: t => { nz(t, 3.2, 700, .16, 'bandpass', .7, 220); for (let i = 0; i < 26; i++) { const a = t + .2 + Math.random() * 2.9, f = 120 + Math.random() * 190; tn(a, .11, f, .10, 'sine', f * 1.9); } }, thud: t => { nz(t, .20, 130, .7, 'lowpass', .8, 60); nz(t, .14, 900, .10, 'bandpass', .6); tn(t, .14, 72, .3, 'sine', 45); },
  shutter: t => { nz(t, .03, 2400, .20, 'bandpass', 2); tn(t, .05, 900, .03, 'triangle', 500); }, horn: t => { [73, 110, 147].forEach((f, i) => { tn(t, 3.1, f, .10 / (i + 1), 'sawtooth', f * .985); }); nz(t, 2.6, 200, .10, 'lowpass', 1); },
  gull: t => { for (let i = 0; i < 5; i++) tn(t + i * .42 + Math.random() * .1, .3, 1500 - i * 40, .018, 'triangle', 980); [262, 330, 392].forEach((f, i) => tn(t + 1 + i * .3, 3, f, .03)); }, siren: t => { for (let i = 0; i < 8; i++) { tn(t + i * .62, .60, i % 2 ? 690 : 520, .028, 'triangle', i % 2 ? 680 : 530); } },
  ignite: t => { for (let i = 0; i < 4; i++) nz(t + i * .12, .02, 3800, .2); nz(t + .5, .7, 160, .6, 'lowpass', 1, 420); }, pour: t => { for (let i = 0; i < 90; i++) nz(t + Math.random() * 1.8, .03, 1500 + Math.random() * 2600, .07 + Math.random() * .06, 'bandpass', 2); }, keyfall: t => { [0, .16, .26].forEach((d, i) => [2600, 3900].forEach(f => tn(t + d, .3, f * (1 + i * .03), .06 / (i + 1)))); },
  thunder: t => { nz(t, 3.6, 130, .85, 'lowpass', .6, 45); nz(t + .25, 2.2, 260, .28, 'lowpass', .6, 60); }, clue: t => { tn(t, .5, 392, .045); tn(t + .1, .7, 587, .04); }, chime: t => { [392, 494, 587, 784].forEach((f, i) => tn(t + i * .12, 1.3, f, .05)); },
};
export const play = (n, delay = 0) => { if (ac && ac.state === 'running') F[n]?.(ac.currentTime + delay); };
