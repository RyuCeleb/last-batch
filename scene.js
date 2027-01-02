// 방을 불러오고, 구운 빛(A 등유 램프+창 / B 전등 / C 번개)과 낡은 표면(W)을 재질에 입힌다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { draw } from './papers.js';
import { makeWater, shadowGlass, makeSteam, makeSmoke, mirrorCam } from './water.js';

export const B = (x, y, z) => new THREE.Vector3(x, z, -y);   // Blender 좌표 → three 좌표
const EDGE = { castp: [.105, .102, .096], rpaint: [.15, .15, .14], chrome: [.36, .34, .31], woodh: [.24, .11, .06], enamel: [.17, .16, .15], locker: [.2, .19, .18], iron: [.13, .125, .12], gunmetal: [.2, .19, .18], plate: [.24, .22, .2], coat: [.020, .024, .028], thread: [.05, .035, .025], horn: [.09, .055, .035], sack: [.26, .20, .125], twine: [.3, .25, .17], leather: [.09, .035, .02], black: [.05, .05, .05], liner: [.03, .02, .015], kraft: [.24, .15, .08], greenbean: [.2, .2, .12], rose: [.26, .12, .06], rosed: [.20, .09, .05], parquet: [.24, .17, .11], wallpaper: [.30, .28, .22], safem: [.2, .19, .17], velvet: [.06, .05, .04], hide: [.08, .06, .04], wheelm: [.13, .10, .085], felt: [.030, .026, .022], stone: [.20, .19, .175], mortar: [.09, .08, .07], beamr: [.11, .085, .07], boiler: [.15, .13, .11], hosec: [.28, .25, .19], rubber: [.04, .038, .036], redm: [.15, .12, .10], canm: [.2, .18, .16], shadein: [.30, .25, .19] };
const SCAN = /^(ArmChair|Armchair|GothicC|vintage_|dutch_ship|fancy_picture|book_enc|bookc_|cardboard|wicker|seadogs|tea_set|stationery|round_spec|magni|standing_|binder|wooden_table_02|korean_|WoodenChair)/;
const STREET = B(-6.7, -1.2, 3.05);   // 창밖 가로등: tools/lights.py 와 같은 자리

// 한 점이 창살 사이로 든 가로등 빛 안에 있는지. 가로등은 크기가 있고 유리는 젖어 흐리므로 창에서 멀수록 가장자리가 넓게 풀리고, 유리의 빗물 자국이 빛에 결을 만든다
const GRIME = globalThis.matchMedia?.('(pointer: coarse)').matches ? '' : '+(wN(vec2(y*31.+9.,z*4.))-.5)*.55*exp(-s*22.)';
const SHAFT = `const vec3 SRC=vec3(${STREET.x},${STREET.y},${STREET.z});
float wH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float wN(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(wH(i),wH(i+vec2(1.,0.)),q.x),mix(wH(i+vec2(0.,1.)),wH(i+vec2(1.,1.)),q.x),q.y);}
float bar(float a,float c,float w,float s){float x=a-c;return 1.-max(0.,min(x+s,w)-max(x-s,-w))/(2.*s);}
float shaft(vec3 p){float k=(-3.2-SRC.x)/(p.x-SRC.x);vec3 q=SRC+(p-SRC)*k;float y=-q.z,z=q.y,s=.022+.050*(p.x+3.2);
 float a=smoothstep(-.6-s,-.6+s,y)*smoothstep(1.6+s,1.6-s,y)*smoothstep(1.06-s,1.06+s,z)*smoothstep(2.49+s,2.49-s,z);if(a<.002)return 0.;
 a*=bar(y,-.05,.018,s)*bar(y,1.05,.018,s)*bar(y,.5,.032,s)*bar(z,2.05,.017,s);a*=1.+(wN(vec2(y*11.,z*1.7))-.5)*1.25*exp(-s*7.)${GRIME};vec3 e=p-SRC;return a*20./dot(e,e)*(.22+.78*smoothstep(-3.1,-1.3,p.x));}`;

// 지하 창고: 쇠창살 사이로 비껴 드는 부두 불빛
const DOCK = B(-7.4, -.9, 3.3), GRILLE = `const vec3 SRC=vec3(${DOCK.x},${DOCK.y},${DOCK.z});
float shaft(vec3 p){float k=(-3.97-SRC.x)/(p.x-SRC.x);vec3 q=SRC+(p-SRC)*k;float y=-q.z,z=q.y,s=.010+.012*(p.x+3.8);
 float a=smoothstep(-.8-s,-.8+s,y)*smoothstep(1.+s,1.-s,y)*smoothstep(.86-s,.86+s,z)*smoothstep(1.98+s,1.98-s,z);float b=abs(fract((y+.8)/.18)-.5)*.18;a*=smoothstep(.0125-s,.0125+s,b);a*=1.-smoothstep(.022+s,.022-s,abs(z-1.04))-smoothstep(.022+s,.022-s,abs(z-1.76));vec3 e=p-SRC;return max(a,0.)*26./dot(e,e)*(.3+.7*smoothstep(-3.7,-2.2,p.x));}`;

// 방마다 다른 값. lights: A 빛 둘, B 빛 둘. box: 반사를 맞출 벽 (min, max)
export const ROOMS = {
  a: { dir: 'a', total: 38.2e6, groups: ['shell', 'furn', 'roaster', 'props', 'dyn', 'open'], lights: [B(-2.94, 1.68, 1.32), STREET, B(.95, .35, 2.05), B(-1.75, .4, 2.05)], far: 70, shaft: SHAFT, sea: 1, flick: 1, haze: .036, mirror: 1, gloss: [.58, .13], beam: 1,
    half: [3.2, 1.5, 2.7], box: [[-3.2, -.05, -2.7], [3.2, 3.05, 2.7]], probe: B(-.3, 0, 1.5), lamp: null, wet: 'a', wx: -3.2 },
  b: { dir: 'b', total: 40e6, groups: ['shell', 'furn', 'books', 'mover', 'props', 'dyn', 'open'], lights: [B(1.645, .02, 1.07), B(-.28, -1.86, 2.35), B(.08, 3.75, 1.14), B(.08, 3.75, 1.14)], far: .35, shaft: `const vec3 SRC=vec3(0.);float shaft(vec3 p){return 0.;}`, sea: -1, flick: .10, haze: 0, mirror: 1, gloss: [1, .2], beam: 1.9,
    half: [2.2, 1.6, 2.1], box: [[-2.2, -.05, -2.1], [2.2, 3.25, 2.1]], probe: B(-.35, -.05, 1.45), lamp: [B(1.63, .02, 1.05), new THREE.Color(1, .66, .36).multiplyScalar(.0085)], wet: '', wx: -99 },
  c: { dir: 'c', total: 38e6, groups: ['shell', 'furn', 'pipes', 'sacks', 'props', 'dyn', 'open'], lights: [B(1.27, .55, 1.965), B(-1.27, .15, 1.965), B(4.72, .05, 1.79), B(4.72, .05, 1.79)], far: 1, shaft: GRILLE, sea: 1, flick: .10, haze: .030, beam: .85,
    half: [3.8, 1.2, 2.6], box: [[-3.8, -.05, -2.6], [3.8, 2.40, 2.6]], probe: B(.1, .35, 1.25), lamp: [B(1.27, .55, 1.96), new THREE.Color(1, .68, .38).multiplyScalar(.0055)], wet: 'c', wx: -3.8, open: 1, gain: 1.85 },
};

export function createGame(canvas, moving = () => true) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.AgXToneMapping;
  const camera = new THREE.PerspectiveCamera(60, 1, .03, 40);

  let cur = null;
  async function build(C, onProgress) {
  const GROUPS = C.groups, dir = C.dir, own = []; const keep = x => (own.push(x), x);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  // ---- 내려받기 ----
  const total = C.total; let got = 0;
  const grab = async u => {
    const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status);
    const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(.97, got / total)); }
    return new Blob(parts);
  };
  // 휴대폰은 메모리가 빠듯하다: 조명 그림을 절반 크기로 올리고(1024 아래로는 줄이지 않는다), 축소본을 만들지 않고, 올린 뒤에는 원본을 놓아 준다
  const tex = async (u, srgb, lm) => {
    const o = { imageOrientation: 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, b = await grab(u); let im = await createImageBitmap(b, o);
    const max = lm && touch ? Math.max(1024, im.width >> 1) : 0;
    if (max && im.width > max) { im.close(); im = await createImageBitmap(b, { ...o, resizeWidth: max, resizeHeight: max, resizeQuality: 'medium' }); }
    const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    if (lm && touch) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.onUpdate = () => { t.onUpdate = null; im.close(); }; }
    return keep(t);
  };
  // 휴대폰: 물건 그림도 절반 크기로 올린다 (512 아래로는 줄이지 않는다). 줄이지 못하면 원래 크기 그대로 쓴다
  const shrink = async root => {
    const seen = new Set(), todo = [];
    root.traverse(o => { for (const m of [].concat(o.material ?? [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
      const src = m[k]?.source, im = src?.data; if (!im || seen.has(src)) continue; seen.add(src);
      const big = Math.max(im.width, im.height), to = Math.max(512, big >> 1); if (!(to < big)) continue;
      todo.push(createImageBitmap(im, { resizeWidth: Math.round(im.width * to / big), resizeHeight: Math.round(im.height * to / big), resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(n => { src.data = n; src.needsUpdate = true; im.close?.(); }, () => {}));
    } });
    await Promise.all(todo);
  };
  const lms = {}, jobs = [];
  const meta = JSON.parse(await (await grab(`${dir}/lm.json`)).text());
  for (const g of GROUPS) { lms[g] = {}; for (const s of 'ABCW') jobs.push(tex(`${dir}/lm_${g}_${s}.webp`, false, true).then(t => { t.channel = 1; lms[g][s] = t; })); }
  let beans; jobs.push(tex('a/beans.jpg', true).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; beans = t; }));
  let harbor; jobs.push(tex(dir === 'c' ? 'c/harbor.jpg' : 'a/harbor.jpg', true).then(t => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; harbor = t; }));
  let ship = null; if (dir === 'c') jobs.push(tex('c/ship.webp', true).then(t => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ship = t; }));
  let gltf; jobs.push(Promise.all([0, 1, 2, 3].map(async i => { const s = atob(JSON.parse(await (await grab(`${dir}/room${i}.json`)).text()).d), a = new Uint8Array(s.length); for (let k = 0; k < a.length; k++) a[k] = s.charCodeAt(k); return a; })).then(a => new Blob(a)).then(b => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(b => new GLTFLoader().parseAsync(b, '')).then(async g => { if (touch) await shrink(g.scene); gltf = g; }));
  await Promise.all(jobs);

  // ---- 재질 ----
  const W = { A: 1, B: 0, C: 0, flick: 1 };
  const uni = {}; for (const g of GROUPS) uni[g] = { lmB: { value: lms[g].B }, lmC: { value: lms[g].C }, lmW: { value: lms[g].W }, lmK: { value: new THREE.Vector3() } };
  const shared = { gLights: { value: C.lights.map(v => v.clone()) }, specOn: { value: 1 }, gFar: { value: C.far }, bMin: { value: new THREE.Vector3(...C.box[0]) }, bMax: { value: new THREE.Vector3(...C.box[1]) }, bPos: { value: C.probe }, lcT: { value: new THREE.Vector3(1, 1, 1) }, cs: { value: new THREE.Vector2(0, 0) }, tPl: { value: null }, plTm: { value: new THREE.Matrix4() }, plOn: { value: 0 }, plS: { value: 300 }, plR: { value: new THREE.Vector2(...(C.gloss ?? [1, .3])) } };
  let plaster = null; gltf.scene.traverse(o => { if (o.isMesh && o.material.name === 'conc' && o.material.map) plaster = o.material.map; });   // 벽에 남은 석회칠의 결
  const canvases = {}, mats = new Map(), glow = [];
  function canvasTex(name) {
    if (canvases[name]) return canvases[name].tex;
    const c = document.createElement('canvas'); draw(name, c);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; keep(t); canvases[name] = { tex: t, c }; return t;
  }
  const repaint = (name, arg) => { const k = canvases[name]; if (k) { draw(name, k.c, arg); k.tex.needsUpdate = true; } };
  function material(src, g, pl) {
    const key = src.name + '|' + g + (pl ? '|pl' : ''); if (mats.has(key)) return mats.get(key);
    let m, base = src.name.replace(/\.\d+$/, '');
    if (/glass|lense/.test(base)) {
      m = new THREE.MeshStandardMaterial({ color: dir === 'c' ? 0x59605c : 0x070908, roughness: .09, metalness: 0, transparent: true, opacity: .13, depthWrite: false, side: THREE.FrontSide });
      m.userData.glass = 1; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.5);diffuseColor.a=clamp(' + (dir === 'c' ? '.06+.75*fr' : '.05+.35*fr') + '+dot(min(outgoingLight,vec3(1.)),vec3(.3)),0.,.8);outgoingLight=min(outgoingLight,vec3(.75));\n#include <opaque_fragment>'); }; m.envMapIntensity = 1.6;
    } else if (/flame/.test(base)) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.1, .5), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }); glow.push(['flame', m]); }
    else if (base === 'bulbm' || base === 'gshin') { m = new THREE.MeshBasicMaterial({ color: 0xffffff }); glow.push([base, m]); }
    else {
      m = new THREE.MeshStandardMaterial(); for (const k of ['color', 'map', 'normalMap', 'normalScale', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'emissive', 'emissiveMap', 'side']) if (src[k] !== undefined && src[k] !== null) m[k] = src[k]?.clone && k !== 'map' && !k.endsWith('Map') ? src[k].clone() : src[k];
      if (!m.roughnessMap && m.roughness === 1) m.roughness = .7; if (src.alphaTest > 0 || src.transparent) { m.alphaTest = .45; m.side = THREE.DoubleSide; }
      for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = 8;
      if (base.startsWith('C_')) { m.map = canvasTex(base.slice(2)); m.color.set(0xffffff); if (base === 'C_scale_lcd') { m.emissiveMap = m.map; glow.push(['lcd', m]); } }
      if (/^C_(print_a|sack_label|end_\w+|arrow_\d|sprint_\d|cobweb_\d)$/.test(base)) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.roughness = .95; }
      if (/^C_foot/.test(base)) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.roughness = .07; m.envMapIntensity = 2.2; }
      if (/^C_cobweb/.test(base)) { m.side = THREE.DoubleSide; m.polygonOffset = false; } if (base === 'shadein') { m.envMapIntensity = .4; m.color.multiplyScalar(.06); } if (base === 'C_rug') m.roughness = .97; if (base === 'C_spines') m.roughness = .56; if (base === 'C_seachart') { m.roughness = .42; m.envMapIntensity = .8; }
      if (base === 'coat') { m.roughness = 1; m.envMapIntensity = .25; m.color.multiplyScalar(.50); } if (base === 'thread') m.color.multiplyScalar(.55);
      if (base === 'velvet') { m.roughness = 1; m.roughnessMap = null; m.envMapIntensity = .2; m.color.multiplyScalar(.8); }
      if (base === 'gshade') { m.emissive.setRGB(1, 1, 1); m.roughness = .07; m.envMapIntensity = 1.6; glow.push(['shade', m]); }
      if (/^(rose|rosed|parquet|hide)$/.test(base)) { m.envMapIntensity = 1.35; if (base !== 'hide') m.color.multiply(new THREE.Color(1, 1.14, 1.2)); }
      if (base === 'C_gauge') m.roughness = .75;
      if (base === 'C_perf') { m.roughness = .48; m.metalness = .6; m.map.anisotropy = 16; }
      if (base === 'cbrick' || base === 'vbrick') m.envMapIntensity = .6; if (base === 'goldbar') { m.envMapIntensity = 2.3; m.color.setRGB(.92, .52, .13); m.roughness = .26; } if (base === 'siglens') glow.push(['lens', m]); if (/^C_(tag_|door_plate)/.test(base)) { m.roughness = .5; m.metalness = .35; }
      if (base === 'beans') { m.map = beans; m.color.setRGB(1.35, 1.2, 1.1); m.roughness = .5; }
      if (/industrial_lamp$/.test(base)) { glow.push(['bulb', m]); }
      m.emissiveIntensity = base === 'gshade' ? 1 : 0; if (base === 'siglens') m.emissive.setRGB(1, .86, .62);
      const canvasMat = base.startsWith('C_') || base === 'coffee';
      const paper = !m.transparent && PAPERY.test(base) ? 1 : 0;
      m.lightMap = lms[g]?.A ?? null;
      const tex = base === 'plaster' ? 't' : base === 'crate' ? 'k' : (base === 'rose' || base === 'rosed') ? (dir === 'b' && g === 'mover' ? 'n' : dir === 'b' && g === 'furn' ? 'i' : dir === 'b' && g === 'shell' ? 'bt' : 'v') : (base === 'stone' && dir === 'c') ? 's' : (base === 'oak' && dir === 'a') ? 'o' : base === 'cork' ? 'c' : (base === 'cbrick' && dir === 'c') ? 'r' : (base === 'vbrick' && dir === 'c') ? 'q' : (base === 'hide' && dir === 'b') ? 'e' : base === 'Armchair_01' ? 'f' : (/^(castp|sheet|chrome|steel|bsteel)$/.test(base) && dir === 'a') ? 'x' : ((base === 'sack' || base === 'twine') && dir === 'a') ? 'j' : (dir === 'c' && g === 'pipes' && (base === 'rust' || base === 'rustd')) ? 'u' : (dir === 'c' && g === 'pipes' && base === 'gpipe') ? 'y' : (base === 'C_rug' && dir === 'b') ? 'l' : (base === 'parquet' && dir === 'b') ? 'h' : (base === 'floor' && dir === 'a') ? 'd' : (dir === 'b' && /^(C_spines|book_encyclopedia_set_01_cover)$/.test(base)) ? 'zs' : (dir === 'b' && /^(book_encyclopedia_set_01_(cover|paper)|bookc_[a-z]+|pages|C_spines|C_spine_[a-z]+)$/.test(base)) ? 'z' : (base === 'brick' && dir === 'a') ? 'a' : (base === 'wallpaper' && dir === 'b') ? 'b' : ((base === 'doorw' || base === 'plate') && dir === 'a') ? 'dg' : (base === 'darkwood' && dir === 'a') ? 'dw' : (base === 'velvet' && dir === 'b') ? 'cv' : (base === 'wooden_barrels_01_barrel01' && dir === 'c') ? 'br' : ((base === 'sack' || base === 'twine') && dir === 'c') ? 'sw' : ((base === 'C_sprint_0' || base === 'C_sprint_1') && dir === 'c') ? 'sp' : '';
      if (tex === 'v' || tex === 'i' || tex === 'n' || tex === 'bt') { m.envMapIntensity = 1.1; if (m.normalScale) m.normalScale.multiplyScalar(.5); }   // 오래된 니스칠: 잔 울퉁불퉁함을 절반으로
      if (m.lightMap) m.onBeforeCompile = sh => { patch(sh, uni[g], shared, EDGE[base] ?? (SCAN.test(base) ? [.085, .055, .038] : [.24, .17, .11]), canvasMat ? 0 : 1, C.wet, base === 'cbrick' && g === 'shell' ? plaster : null, pl, paper, tex); if (base === 'gshade') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', GSHADE); if (base === 'velvet' || base === 'coat') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),1.6);diffuseColor.rgb*=mix(' + (base === 'coat' ? '.80,1.55' : '.50,1.75') + ',rim);}'); };
      const lime = base === 'cbrick' && g === 'shell' ? 'p' : base === 'gshade' ? 'g' : base === 'velvet' ? 'v' : base === 'coat' ? 'w' : ''; m.customProgramCacheKey = () => ['baked', dir, lime, pl ? 'm' : '', tex].join('|');   // 칸을 나눠 이어 붙인다: 붙여 쓰면 'v'(벨벳)와 'v'(무늬목)처럼 다른 손질이 같은 이름이 될 수 있다
    }
    m.name = src.name; mats.set(key, keep(m)); return m;
  }
  const parts = {};
  gltf.scene.traverse(o => { if (o.userData.g) parts[o.name] = o; });
  const floors = [], FLOOR = C.mirror && !touch ? /^(floor|parquet)$/ : null, fb = new THREE.Box3(); gltf.scene.updateMatrixWorld(true);   // 거울처럼 비칠 바닥
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    let p = o; while (p && !p.userData.g) p = p.parent; const g = p?.userData.g ?? 'dyn';
    const pl = !!FLOOR?.test(o.material.name.replace(/\.\d+$/, '')) && fb.setFromObject(o).max.y < .02; if (pl) floors.push(o);
    if (o.material.name.replace(/\.\d+$/, '') === 'crate') regrain(o.geometry, .9);
    o.material = material(o.material, g, pl); if (o.material.transparent) o.renderOrder = 2;
  });
  scene.add(gltf.scene); gltf.scene.updateMatrixWorld(true);
  if (dir === 'a') { for (const n of ['digit_0', 'digit_1', 'digit_2', 'digit_3', 'cab_tag']) parts.cab_door.attach(parts[n]); parts.study_door.attach(parts.door_sign); }
  else if (dir === 'c') { for (const n of ['door_glass', 'door_plate']) parts.cell_door.attach(parts[n]); }
  else { for (const n of ['dial_0', 'dial_1', 'dial_2', 'dial_3', 'safe_tag']) parts.safe_door.attach(parts[n]); for (const n of ['ledger', 'led_cover']) parts.clock_drawer.attach(parts[n]); parts.ledger.attach(parts.led_cover); for (const n in parts) if (n.startsWith('spine_')) parts['book_' + n.slice(6)].attach(parts[n]); for (const n in parts) if (n.startsWith('book_')) parts.mover.attach(parts[n]); }
  gltf.scene.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = o.name !== 'window_pane'; o.receiveShadow = true; } });

  // ---- 창밖: 비 내리는 항구 ----
  // 유리(wN): 빗방울의 어두운 테두리와 작은 빛점, 구불구불 흘러내리는 물줄기, 안쪽 아래와 모서리의 김서림, 손전등을 비추면 유리 먼지와 물방울이 반짝인다
  const pane = parts.window_pane, rain = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, bolt: { value: 0 }, sea: { value: harbor }, side: { value: C.sea }, open: { value: C.open ?? 0 }, sig: { value: 0 }, sail: { value: 0 }, dawn: { value: 0 }, pol: { value: new THREE.Vector3() }, lens: { value: 0 }, shp: { value: ship }, wN: TEXN, tk: { value: 0 }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: (dir === 'a' ? '#define GRIME\n' : '') + `varying vec2 u;varying vec3 w;uniform float t,bolt,side,open,sig,sail,dawn,lens,wN,tk;uniform vec3 pol,tp,td;uniform sampler2D sea,shp;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=u,off=vec2(0.);float wet=0.,trail=0.,rim=0.,spc=0.,rv=0.,rvE=0.;
 for(int s=0;s<3;s++){float sc=9.+8.*float(s);vec2 g=vec2(p.x*sc*1.5,p.y*sc*.55);float col=floor(g.x);float sp=.10+.35*h(vec2(col,s));g.y+=t*sp*(h(vec2(col,9.))>.45?1.:.06)+h(vec2(col,7.))*9.;vec2 id=floor(g),f=fract(g)-.5;
  float r=h(id+float(s)*17.);if(r>.62){f.x+=(h(id+3.)-.5)*.5+.05*sin(f.y*9.+r*20.);trail=max(trail,smoothstep(.10,.03,abs(f.x))*smoothstep(-.1,.45,f.y));f.y*=1.6;float R=.045+.085*h(id+5.);float d=length(f*vec2(1.,1.+.3*sin(r*9.)));float k=smoothstep(R,R*.35,d);off+=f*k*1.3;wet=max(wet,k);rim=max(rim,smoothstep(R*1.02,R*.84,d)*smoothstep(R*.45,R*.9,d)*(.3+.7*smoothstep(R*.3,-R*.6,f.y)));spc=max(spc,smoothstep(R*.30,R*.08,length(f-vec2(-.28,.34)*R)));}}
 vec2 q=p*vec2(74.,49.),qi=floor(q),qf=fract(q)-.5;float qr=h(qi);qf+=(vec2(h(qi+1.),h(qi+2.))-.5)*.5;float mk=qr>.45?smoothstep(.10+.16*h(qi+4.),.04,length(qf)):0.;off+=qf*mk*.5;wet=max(wet,mk*.8);rim=max(rim,mk*(1.-mk)*1.2);
 for(int i=0;i<8;i++){float fi=float(i),x0=.04+.92*h(vec2(fi,3.1)),top=.30+.65*h(vec2(fi,8.3)),on=step(h(vec2(fi,1.7)),.75)*wN;
  float wob=(n(vec2(p.y*3.5,fi*7.))-.5)*.035+(n(vec2(p.y*15.,fi*3.))-.5)*.004,wd=.0030+.0018*n(vec2(p.y*6.,fi*5.)),dx=p.x-x0-wob;
  float r=on*smoothstep(wd,wd*.25,abs(dx))*smoothstep(top,top-.05,p.y),bd=on*smoothstep(.0062,.0042,length(vec2(dx,(p.y-top+.004)*.66)));
  rv=max(rv,max(r,bd));rvE=max(rvE,r*smoothstep(.1,.9,-dx/wd));off.x+=clamp(dx/wd,-1.,1.)*r*.08;off+=vec2(dx,(p.y-top+.004)*.66)*bd*9.;}
 wet=max(wet,rv*.9);
 float gap=max(open,side<0.?step(w.y,1.163):0.);off*=1.-gap;wet*=1.-gap;trail*=1.-gap;
 vec3 d=normalize(w-cameraPosition),wp=w;d.x*=side;wp.x*=side;d.zy-=off*vec2(-1.,1.)*.55;float k=(-12.-wp.x)/min(d.x,-.05);vec3 Q=wp+d*k;Q.z=mix(-Q.z,Q.z,step(0.,side));vec2 s=vec2(.5+.5*(-Q.z-.5)/9.1/1.75,.5+.5*(Q.y-1.6)/9.1);s=clamp(s,.004,.996);s.y=1.-s.y;
 float clear=max(max(wet,trail*.85),.22+.34*n(p*vec2(4.,3.)));clear=max(clear,gap);float br=mix(.0095,.0006,clear);vec3 c=vec3(0.);float tw=0.;for(int i=0;i<14;i++){float fi=float(i),a=fi*2.39996;vec2 o=vec2(cos(a)*.571,sin(a))*sqrt((fi+.5)/14.)*br;vec3 e=textureLod(sea,clamp(s+o,.004,.996),mix(2.3,.0,clear)).rgb;c+=e;tw+=1.;}c=pow(c/tw,vec3(1.15));c*=1./(1.+.55*max(0.,dot(c,vec3(.33))-.10)*4.);c+=textureLod(sea,s,6.2).rgb*.10*(1.-clear);
 c*=3.0;if(side<0.)c=pow(c,vec3(1.7))*vec3(.40,.39,.41);else if(open<.5)c=pow(c,vec3(1.32))*vec3(.74,.78,.86);c+=wet*vec3(.010,.013,.018);float edge=smoothstep(.0,.05,p.y)*smoothstep(0.,.02,p.x)*smoothstep(1.,.98,p.x);c*=.55+.45*edge;
 if(open<.5&&wN>0.){   // glass: drop rims, running rivulets, inner condensation low and in the corners, and the torch caught in the glass and the drops
  float g1=wN*(1.-gap);c*=(1.-.34*rim*g1)*(1.-.12*rv*g1);c+=rvE*g1*vec3(.010,.009,.007);
  float cn=clamp(smoothstep(.34,.0,p.y)*.85+smoothstep(.09,.0,min(p.x,1.-p.x))*.45+smoothstep(.95,1.,p.y)*.18,0.,1.)*(.45+.55*n(p*vec2(16.,10.)))*(.85+.15*h(floor(p*vec2(700.,460.))));
  float ds=.35+.65*n(p*vec2(2.5,30.)+vec2(0.,p.x*4.));
  vec3 V=normalize(cameraPosition-w),dp1=dFdx(w),dp2=dFdy(w),N=normalize(cross(dp1,dp2));N*=sign(dot(N,V));
  vec2 du1=dFdx(p),du2=dFdy(p);vec3 a1=cross(dp2,N),a2=cross(N,dp1),Tu=a1*du1.x+a2*du2.x,Tv=a1*du1.y+a2*du2.y;float iv=inversesqrt(max(max(dot(Tu,Tu),dot(Tv,Tv)),1e-20));
  vec3 Nd=normalize(N-(Tu*off.x+Tv*off.y)*iv*2.2),L=tp-w;float dl=length(L);L/=dl;float sp=smoothstep(.78,.96,dot(-L,td))*tk/(1.+dl*dl);
  float dw=max(wet,rv),gl=pow(max(dot(Nd,normalize(L+V)),0.),mix(3000.,160.,dw))*(.35+.65*dw);
  c=mix(c,c*.64+vec3(.011,.009,.007),cn*g1*.7);
#ifdef GRIME
  {float zz=w.z,yy=w.y,dz=min(min(abs(zz+1.6),abs(zz+1.05)-.01),min(min(abs(zz+.5)-.03,abs(zz-.05)-.01),abs(zz-.6))),lo=step(yy,2.05),db=yy-mix(2.06,1.05,lo),dt=mix(2.5,2.04,lo)-yy,dE=max(min(dz,min(db,dt)),0.);
   float gr=clamp(smoothstep(.045,.0,dE)*.7+smoothstep(.1,.0,db)*.6*(.45+.55*smoothstep(.15,.0,dz))+smoothstep(.05,.0,dt)*.2,0.,1.)*(.55+.45*n(vec2(zz,yy)*38.))*(.8+.2*n(vec2(zz*300.,yy*60.)));
   c=mix(c,c*.38+vec3(.012,.010,.008),gr*g1*.9);c+=g1*sp*gr*vec3(1.,.9,.75)*.02;}
#endif
  c+=g1*(sp*(cn*vec3(1.,.93,.82)*.015+ds*.0012+gl*vec3(1.,.96,.9)*.6)+spc*vec3(.040,.034,.027)*(1.+sp*.6));}
 if(open>.5){   // 유리가 없는 쇠창살 너머: 배의 등불, 빗줄기, 새벽빛과 경광등
  vec2 A=vec2(1.75,1.),b=(s-vec2(.4835-sail*.13,.478))*A*2.;float d2=dot(b,b);vec3 S=vec3(1.,.80,.46);c=pow(c*.54,vec3(1.36));
  {vec2 k=vec2(.78,.40)+b/vec2(.42,.21)+vec2(0.,.004*sin(t*.7)*(b.x/.42+.3));vec4 q=k.x>0.&&k.x<1.&&k.y>0.&&k.y<.775?textureLod(shp,vec2(k.x,k.y),1.1):vec4(0.);q.a*=1.-smoothstep(.0052,.0040,abs(s.x-.3975))*step(.30,s.y);vec3 fog=textureLod(sea,vec2(s.x,.50),6.).rgb*.55;vec3 sc=(q.rgb/max(q.a,.01))*1.5;float ht=smoothstep(.62,.775,k.y);sc=mix(sc,fog*.8,.24+.30*sail+.34*ht);
   float bel=k.y-.775,band=smoothstep(0.,.01,bel)*smoothstep(.42,.05,bel)*smoothstep(-.05,.12,k.x)*smoothstep(1.06,.9,k.x);vec2 mr=vec2(k.x+(n(vec2(k.x*30.,k.y*90.-t*1.6))-.5)*.03*(1.+bel*8.),.775-bel*.9);vec4 rf=textureLod(shp,mr,2.6);c*=1.-.42*band*(1.-.6*sail);c+=rf.rgb*rf.a*band*.55*(1.-sail);
   c=mix(c,sc,q.a*(1.-.75*sail*sail));}
  c+=S*sig*(smoothstep(.0085,.0050,length(b))*9.+.0022/(d2+.0012)*.55+.05*exp(-d2*9.));c+=S*sig*.55*exp(-pow(b.x*30.,2.))*smoothstep(.075,.10,b.y)*exp(-(b.y-.09)*5.)*(.5+.5*n(vec2(b.x*90.,b.y*130.-t*2.)));
  float rn=0.;for(int i=0;i<4;i++){float fi=float(i),sc=26.+fi*22.;vec2 q=vec2(d.z/d.x*sc+fi*7.+w.y*.6,d.y/-d.x*(2.1+fi*.7)+t*(5.2-fi*.7)+0.);float id=floor(q.x);q.y+=h(vec2(id,fi))*17.;float k=h(vec2(id,floor(q.y)+fi*31.));rn+=step(.70,k)*smoothstep(.30,.04,abs(fract(q.x)-.5))*smoothstep(0.,.3,fract(q.y))*smoothstep(1.,.5,fract(q.y))*(.5-.09*fi);}
  float wn=1.-.75*dawn;c+=rn*wn*(vec3(.050,.062,.080)*(.35+2.4*dot(c,vec3(.33)))+vec3(1.,.8,.5)*lens*.16+S*sig*.05+pol*.10);
  float hz=smoothstep(.62,.18,s.y);vec3 sky=mix(vec3(.92,.56,.38),vec3(.30,.40,.58),smoothstep(.55,.12,s.y));c=mix(c,c*vec3(1.5,1.35,1.3)+sky*mix(.62+.38*hz,.24+.30*exp(-(s.y-.565)*14.),smoothstep(.550,.580,s.y))*(1.-.35*smoothstep(.40,.56,s.y)*n(s*vec2(90.,40.)))*step(s.x,2.),dawn*.72);
  {vec2 e=(s-vec2(.545,.595))*A;float r2=dot(e,e);c+=pol*(.0009/(r2+.00022)+.28*exp(-r2*52.)+.045*exp(-r2*7.)+.30*smoothstep(.60,.72,s.y)*exp(-pow(e.x*7.,2.))*(.4+.9*n(s*vec2(60.,190.))));}
 }
 c+=bolt*vec3(.75,.85,1.1)*(.25+.5*u.y)*(1.-.45*wet);gl_FragColor=vec4(c,clamp(w.y*.25,0.,1.));}` });
  pane.traverse?.(o => { if (o.isMesh) o.material = rain; });
  keep(rain); const setMat = (n, m) => parts[n].traverse(o => { if (o.isMesh) o.material = m; });
  let water = null, steam = null, sg = null; if (dir === 'c') { sg = keep(shadowGlass()); own.push(sg.uniforms.P.value); setMat('door_glass', sg); steam = makeSteam([B(4.40, .36, .90), B(4.44, -.22, .90), B(4.62, .07, .90)]); own.push(...steam.own); scene.add(steam.mesh); }
  const fire = new THREE.MeshBasicMaterial({ color: 0x050302 }), pilot = new THREE.MeshBasicMaterial({ color: 0x120606 });
  if (dir === 'a') { setMat('sight_glass', fire); setMat('pilot', pilot); }

  // 전등 빛줄기와 떠다니는 먼지
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec3 n,v;varying float y;void main(){y=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n,v;varying float y;uniform float k;void main(){float f=pow(clamp(abs(dot(normalize(n),normalize(v))),0.,1.),2.2);gl_FragColor=vec4(vec3(1.,.80,.57)*f*pow(max(y,0.),2.4)*k,1.);}' });
  for (const [x, y, s] of dir === 'a' ? [[.95, .35, 1], [-1.75, .4, .5]] : []) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.13, 1.25, 1.7, 48, 1, true), beamMat.clone()); m.material.userData.s = s; m.position.copy(B(x, y, 1.23)); m.renderOrder = 3; scene.add(m); glow.push(['beam', m.material]); }
  const N = dir === 'c' ? 140 : 220, dp = new Float32Array(N * 3), ds = new Float32Array(N); for (let i = 0; i < N; i++) { dp[i * 3] = (Math.random() * 2 - 1) * C.half[0] * .95; dp[i * 3 + 1] = .2 + Math.random() * (C.half[1] * 2 - .3); dp[i * 3 + 2] = (Math.random() * 2 - 1) * C.half[2] * .93; ds[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.BufferAttribute(ds, 1));
  const dust = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: .3 }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) }, tk: { value: 0 } },
    vertexShader: C.shaft + 'attribute float s;uniform float t,tk;uniform vec3 tp,td;varying float a;void main(){vec3 p=position;p.x+=sin(t*.11+s*40.)*.35;p.y+=sin(t*.07+s*90.)*.3;p.z+=cos(t*.09+s*60.)*.35;vec4 q=modelViewMatrix*vec4(p,1.);a=(.4+.6*sin(t*.8+s*99.))*smoothstep(.3,1.,-q.z);vec3 e=p-tp;float ed=length(e);a*=.35+3.2*shaft(p)' + (C.lamp ? `+.55/(.12+dot(p-vec3(${C.lamp[0].toArray()}),p-vec3(${C.lamp[0].toArray()})))` : '') + '+tk*9.*smoothstep(.90,.985,dot(e/ed,td))/(1.+ed*ed);gl_PointSize=min(3.5,3.6/-q.z);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying float a;uniform float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.8,.55)*smoothstep(.5,.0,d)*a*k,1.);}' });
  const dustPts = new THREE.Points(dg, dust); dustPts.frustumCulled = false; dustPts.renderOrder = 3; scene.add(dustPts);

  // 냉각판에 쏟아질 원두
  let pile = null, bed = null, NB = 0;
  if (dir === 'a') {
  const bg = new THREE.SphereGeometry(1, touch ? 8 : 10, 6); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * .0095, y * .0048 - (y > .5 && Math.abs(z) < .3 ? .0022 : 0), z * .0068); } bg.computeVertexNormals(); }
  const bm = new THREE.MeshStandardMaterial({ color: 0x2a130a, roughness: .42, envMapIntensity: 1.5 }); NB = touch ? 2600 : 5200; pile = new THREE.InstancedMesh(bg, bm, NB); pile.count = 0; pile.frustumCulled = false; scene.add(pile);
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < NB; i++) { const r = Math.sqrt(Math.random()) * .465, a = Math.random() * 6.283; const p = B(.75 + r * Math.cos(a), .557 + r * Math.sin(a), .645 + Math.random() * .012 + .030 * Math.random() * (1 - r / .5)); e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.setFromEuler(e); m.compose(p, q, one); pile.setMatrixAt(i, m); pile.setColorAt(i, new THREE.Color().setScalar(.7 + Math.random() * .6)); } }

  bed = new THREE.Mesh(new THREE.CircleGeometry(.49, 64), new THREE.MeshStandardMaterial({ map: beans.clone(), color: 0x4a3a32, roughness: .75 })); bed.material.map.repeat.set(5, 5); bed.rotation.x = -Math.PI / 2; bed.position.copy(B(.75, .557, .648)); bed.visible = false; scene.add(bed); }

  // 배출한 콩에서 피어오르는 김과 연기
  let smoke = null; if (dir === 'a') { smoke = makeSmoke([[0, 0], [.24, .08], [-.20, .14], [.06, -.24], [-.12, -.20], [.30, -.12], [-.30, -.04], [.12, .26], [-.05, .12], [.16, -.10], [-.24, -.14], [.02, -.08]].map(([x, y]) => B(.75 + x, .557 + y, .655)), .40, 1.2); own.push(...smoke.own); scene.add(smoke.mesh); }
  // 찬장 위와 안쪽 구석의 거미줄 (위쪽 두 장은 왕관 장식과 뒷벽 사이, 아래 두 장은 주전자 놓인 칸의 안쪽 윗모서리)
  let webs = null; if (dir === 'a') { webs = makeWebs([
    { a: [-2.86, 1.915, 2.54], b: [-3.07, 2.50, 2.62], c: [-2.45, 2.55, 2.70], att: [0, 0, 0], h: [.25, .4, .35], seed: 11, pl: .05, env: .9 },
    { a: [-2.22, 2.56, 2.695], b: [-2.85, 2.50, 2.695], c: [-2.55, 2.10, 2.55], att: [0, 0, 0], bow: .1, seed: 12, pl: .04, env: .9, dense: .85, h: [.36, .36, .28] },
    { a: [-1.35, 2.42, 2.695], b: [-1.85, 2.50, 2.695], c: [-1.60, 2.06, 2.55], att: [0, 0, 0], bow: .1, h: [.36, .36, .28], seed: 13, pl: .03, env: .9, dense: .9, hang: 3 },
    { a: [-2.82, 1.321, 2.549], b: [-3.045, 1.03, 2.549], c: [-3.045, 1.321, 2.28], to: [-3.046, 1.322, 2.55], att: [0, 0, 0], bow: .11, seed: 14, pl: .06, env: .5, s: 512, dust: .85, hang: 3 },
    { a: [-1.40, 1.321, 2.549], b: [-1.195, 1.12, 2.549], c: [-1.195, 1.321, 2.36], to: [-1.194, 1.322, 2.55], att: [0, 0, 0], bow: .11, seed: 15, pl: .045, env: .5, s: 512, dust: .75, dense: .7, hang: 2 }], touch); own.push(...webs.own); scene.add(webs.group); }

  // ---- 바닥 거울: 마루와 물웅덩이에 방이 그대로 비친다 (PC). 방을 바닥 아래에서 올려다본 모습으로 한 번 더 그려 둔다 ----
  let mirror = null;
  if (floors.length) { const mrt = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), mc = new THREE.PerspectiveCamera(); shared.tPl.value = mrt.texture;
    mirror = { size(w, h) { mrt.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
      render(c, on) { shared.plOn.value = on ? 1 : 0; if (!on) return; mirrorCam(c, 0, mc, shared.plTm.value, .012); shared.plS.value = mrt.height * .5 / Math.tan(c.fov * Math.PI / 360);
        const old = renderer.getRenderTarget(), au = renderer.shadowMap.needsUpdate; for (const o of floors) o.visible = false; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(mrt); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = au; for (const o of floors) o.visible = true; } }; }

  // ---- 반사 환경: 방 안을 직접 찍는다 ----
  const pm = new THREE.PMREMGenerator(renderer), cubeRT = new THREE.WebGLCubeRenderTarget(touch ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: dir === 'c', minFilter: dir === 'c' ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }), cube = new THREE.CubeCamera(.1, 30, cubeRT); cube.position.copy(C.probe); scene.add(cube);
  const envs = {}, lensK = { v: 0 };
  function capture(name) {
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; shared.specOn.value = 0; scene.environment = null; applyWeights(); cube.update(renderer, scene);
    envs[name] = keep(pm.fromCubemap(cubeRT.texture)).texture; renderer.toneMapping = tm; shared.specOn.value = C.sea < 0 ? .3 : 1;
  }
  function applyWeights() {
    for (const g of GROUPS) uni[g].lmK.value.set(meta[g + '_A'] * (C.gain ?? 1) * W.A * (1 + (W.flick - 1) * C.flick), meta[g + '_B'] * W.B, meta[g + '_C'] * (W.C + (W.D ?? 0)));
    for (const [k, m] of glow) {
      if (k === 'flame') m.color.setRGB(5 * W.flick, 2.1 * W.flick, .5 * W.flick);
      if (k === 'bulb') { m.emissive.setRGB(1, .80, .56); m.emissiveIntensity = 9 * W.B; }
      if (k === 'lcd') { m.emissive.setRGB(.6, 1, .8); m.emissiveIntensity = 1.1 * W.B; }
      if (k === 'bulbm') m.color.setRGB(5.5, 3.3, 1.5).multiplyScalar(1 + (W.flick - 1) * C.flick); if (k === 'gshin') m.color.setRGB(1.5, .98, .55); if (k === 'shade') m.emissiveIntensity = 1 + (W.flick - 1) * C.flick;
      if (k === 'lens') m.emissiveIntensity = .15 + 14 * lensK.v;
      if (k === 'beam') m.uniforms.k.value = .055 * W.B * m.userData.s;
    }
    pilot.color.setRGB(.05 + .1 * W.B, .04 + 1.6 * W.B, .04 + .3 * W.B); rain.uniforms.bolt.value = W.C; dust.uniforms.k.value = .12 + .3 * W.B;
  }
  W.B = 0; capture('off'); if (dir === 'a') { W.B = 1; capture('on'); W.B = 0; } else envs.on = envs.off; scene.environment = envs.off; pm.dispose(); if (dir === 'c') { keep(cubeRT); water = makeWater(C, cubeRT.texture, !touch, TEXN); own.push(...water.own); scene.add(water.mesh); water.set(.12); } else cubeRT.dispose();
  return { C, scene, parts, W, applyWeights, repaint, fire, pile, bed, NB, envs, rain, dust, water, steam, sg, lensK, mirror, smoke, webs, shared, lcT: shared.lcT.value, cs: shared.cs.value, dof: makeDof(C), dispose() { for (const m of [...own]) if (m.isMaterial) for (const v of Object.values(m)) if (v?.isTexture && !own.includes(v)) own.push(v); gltf.scene.traverse(o => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && !own.includes(v)) own.push(v); }); for (const x of own) { x.image?.close?.(); x.dispose?.(); } scene.traverse(o => { o.geometry?.dispose(); }); } };
  }

  // ---- 손전등: 그림자를 드리우는 실시간 빛 + 맞은 자리에서 번지는 반사광 ----
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const ck = document.createElement('canvas'); ck.width = ck.height = 256; { const x = ck.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 124); for (const [a, c] of [[0, '#fffdf6'], [.15, '#fff4dc'], [.28, '#b9a988'], [.42, '#75684f'], [.56, '#5a4f3c'], [.68, '#4c4334'], [.77, '#3b3428'], [.85, '#28231b'], [.92, '#15120e'], [.97, '#080705'], [1, '#000']]) g.addColorStop(a, c); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill();
    x.globalCompositeOperation = 'multiply'; x.globalAlpha = .16; for (const [r, w, c, ox, oy] of [[44, 5, '#bdb7aa', 126, 129], [67, 4, '#cdc8be', 129, 127], [94, 7, '#c2bcb0', 127, 130]]) for (let k = 0; k < 7; k++) { x.strokeStyle = c; x.lineWidth = w * (.5 + k * .75); x.beginPath(); x.ellipse(ox, oy, r, r * .965, .4, 0, 7); x.stroke(); }
    // 낡은 손전등 반사갓: 한가운데 필라멘트 그림자, 반사갓이 고르지 않아 생긴 얼룩과 동심원 긁힘, 렌즈에 앉은 흐릿한 먼지, 가장자리로 갈수록 누래지는 빛. 밝기의 큰 틀은 그대로 둔다
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, blob = (cx, cy, s, rot, sy, stops) => { const q = x.createRadialGradient(0, 0, 0, 0, 0, s); for (const [o, c] of stops) q.addColorStop(o, c); x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(1, sy); x.fillStyle = q; x.beginPath(); x.arc(0, 0, s, 0, 7); x.fill(); x.restore(); };
    x.globalAlpha = 1; blob(129, 127, 19, 0, 1, [[0, '#c9c2b5'], [.6, '#ebe6de'], [1, '#ffffff']]);
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 92, s = 6 + rnd() * 22; blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s, a, .45 + rnd() * .5, [[0, `rgba(200,189,170,${(.35 + rnd() * .4).toFixed(2)})`], [1, 'rgba(255,255,255,0)']]); }
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = 10 + rnd() * 62; blob(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + rnd() * 6, 0, 1, [[0, 'rgba(160,150,136,.85)'], [.7, 'rgba(200,192,178,.5)'], [1, 'rgba(255,255,255,0)']]); }
    x.globalAlpha = .3; x.strokeStyle = '#bdb4a4'; x.lineWidth = 1.4; for (let i = 0; i < 8; i++) { const r = 18 + rnd() * 84, a = rnd() * 6.283; x.beginPath(); x.arc(128, 128, r, a, a + .3 + rnd() * .9); x.stroke(); }
    x.globalAlpha = 1; const wm = x.createRadialGradient(128, 128, 28, 128, 128, 124); wm.addColorStop(0, '#ffffff'); wm.addColorStop(.5, '#fff4e4'); wm.addColorStop(1, '#ffe3c4'); x.fillStyle = wm; x.fillRect(0, 0, 256, 256);
    x.globalCompositeOperation = 'screen'; x.globalAlpha = .035; x.strokeStyle = '#fff0d6'; for (let k = 0; k < 6; k++) { x.lineWidth = 3 + k * 3; x.beginPath(); x.ellipse(128, 128, 33, 32, 0, 0, 7); x.stroke(); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
  const torch = new THREE.SpotLight(0xfff4e4, 0, 12, .56, .42, 2); torch.map = new THREE.CanvasTexture(ck); torch.castShadow = true; torch.shadow.mapSize.setScalar(touch ? 1024 : 2048); torch.shadow.camera.near = .12; torch.shadow.camera.far = 9; torch.shadow.bias = -.0006; torch.shadow.normalBias = .006; torch.shadow.radius = 2.5;
  const bounce = new THREE.PointLight(0xffdfb8, 0, 5, 2); 
  // 부드러운 그림자 계산이 이 기기에서 제대로 도는지 작은 장면으로 먼저 재 본다. 빛이 전부 그늘로 계산되는 브라우저에서는 손전등이 꺼진 듯 보이므로 다른 방식의 그림자로 바꾼다
  const shadowOK = (() => { try {
    const sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10), L = new THREE.SpotLight(0xffffff, 50, 0, .6, 0, 0), m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshLambertMaterial()), rt = new THREE.WebGLRenderTarget(4, 4), px = new Uint8Array(4);
    cm.position.z = 3; L.position.z = 3; L.castShadow = true; L.shadow.mapSize.setScalar(32); L.shadow.camera.near = .5; L.shadow.camera.far = 8; L.shadow.bias = -.002; m.castShadow = m.receiveShadow = true; sc.add(m, L, L.target);
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(sc, cm); renderer.readRenderTargetPixels(rt, 2, 2, 1, 1, px); renderer.setRenderTarget(null);
    L.shadow.map?.dispose(); L.dispose(); m.geometry.dispose(); m.material.dispose(); rt.dispose(); return px[0] > 60;
  } catch (e) { return true; } })();
  if (!shadowOK) renderer.shadowMap.type = THREE.VSMShadowMap;
  const T = { on: 1, gain: 1, haze: 1, k: 0, dist: 2.2, dir: new THREE.Vector3(0, 0, -1), want: new THREE.Vector3(), side: new THREE.Vector3(), old: new THREE.Vector3(9, 9, 9), oldP: new THREE.Vector3(9, 9, 9) };
  function torchTick(dt, t, focus) {
    T.k += (T.on - T.k) * Math.min(1, dt * 16); T.dist += (focus - T.dist) * Math.min(1, dt * 4);
    camera.getWorldDirection(T.want); T.dir.lerp(T.want, 1 - Math.exp(-dt * 9)).normalize(); T.side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    torch.position.copy(camera.position).addScaledVector(T.side, .17); torch.position.y -= .15 + Math.sin(t * 1.3) * .003;
    torch.target.position.copy(camera.position).addScaledVector(T.dir, Math.max(.6, T.dist)); torch.target.updateMatrixWorld();
    const near = Math.min(1, T.dist / 2.2), I = 84 * Math.pow(near, 3.3) * T.k * T.gain * (1 - .6 * cur.W.B * (cur.C.dir === 'a' ? 1 : .3)) * (cur.C.dir === 'c' ? .62 : 1); torch.intensity = I; torch.angle += ((T.dist < 1.9 ? .70 : .56) - torch.angle) * Math.min(1, dt * 4);
    let hit = 9; const p = camera.position, d = T.dir; [[p.x, d.x, cur.C.half[0], 0], [p.y, d.y, 1.5, 1.5], [p.z, d.z, cur.C.half[2], 0]].forEach(([a, b, h, c]) => { if (Math.abs(b) > 1e-4) hit = Math.min(hit, ((b > 0 ? c + h : c - h) - a) / b); });
    hit = Math.min(hit, T.dist < 1.9 ? T.dist : 9); bounce.position.copy(p).addScaledVector(d, Math.max(.2, hit - .45)); bounce.intensity = I * .012 * Math.min(1, hit / 2);
    const dust = cur.dust; dust.uniforms.tp.value.copy(torch.position); dust.uniforms.td.value.copy(d); dust.uniforms.tk.value = T.k;
    return T.k > .01;
  }

  // ---- 후처리 ----
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 });
  const comp = new EffectComposer(renderer, rt), rpass = new RenderPass(new THREE.Scene(), camera); comp.addPass(rpass);
  rt.depthTexture = new THREE.DepthTexture(4, 4); comp.renderTarget1.depthTexture ??= new THREE.DepthTexture(4, 4); comp.renderTarget2.depthTexture ??= new THREE.DepthTexture(4, 4);
  let AOU = null;
  // 초점 흐림과 함께 창문 빛줄기, 등불 번짐, 손전등 빛줄기(먼지 낀 공기가 빛을 받아 뿌옇게 보이는 것. 밝은 가운데 줄기만, 손 바로 앞은 빼고 그린다)를 그린다
  function makeDof(C) { const dof = new ShaderPass({ uniforms: { tAO: { value: null }, lp: { value: C.lamp?.[0] ?? new THREE.Vector3() }, lc: { value: C.lamp?.[1] ?? new THREE.Color(0) }, tDiffuse: { value: null }, tD: { value: null }, f: { value: 3 }, ap: { value: 0 }, px: { value: new THREE.Vector2() }, cp: { value: new THREE.Vector3() }, cm: { value: new THREE.Matrix3() }, tn: { value: new THREE.Vector2() }, sk: { value: 1 }, st: { value: 0 }, sc: { value: new THREE.Color(.76, .87, 1) }, tbp: { value: new THREE.Vector3() }, tbd: { value: new THREE.Vector3(0, 0, -1) }, tbc: { value: new THREE.Vector2(.8, .9) }, tbk: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,tD,tAO;uniform vec3 lp,lc;uniform float f,ap,sk,st,tbk;uniform vec2 px,tn,tbc;uniform vec3 cp,sc,tbp,tbd;uniform mat3 cm;
${C.shaft}
float hh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float nn(vec3 p){vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),q.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),q.x),q.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),q.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),q.x),q.y),q.z);}
float z(vec2 p){float d=texture2D(tD,p).r;return .03*40./(40.-d*39.97);}
float coc(float d){return clamp((d-f)/d*ap,-1.,1.);}
void main(){float c0=coc(z(u)),r0=abs(c0);vec4 a=texture2D(tDiffuse,u);float w=1.;a.rgb=min(a.rgb,vec3(12.));
 if(ap>.01)for(int i=0;i<${touch ? 14 : 30};i++){float k=float(i)+.5,q=sqrt(k/${touch ? 14 : 30}.),g=k*2.39996;vec2 o=vec2(cos(g),sin(g))*q;float R=max(r0,.35*step(.001,ap)*r0+.0);vec2 p=u+o*px*max(R,.0);float cs=coc(z(p));float m=cs>c0+.04?r0:abs(cs);float ww=smoothstep(q*R-.12,q*R+.02,m)+.02;a.rgb+=min(texture2D(tDiffuse,p).rgb,vec3(12.))*ww;w+=ww;}
 a.rgb/=w;
 {float o=texture2D(tAO,u).r;a.rgb*=mix(vec3(o),vec3(1.),min(vec3(.85),a.rgb*.55));}
 if(sk>.001){vec3 D=cm*vec3((u*2.-1.)*tn,-1.);float L=min(z(u),8.);const int N=${touch ? 16 : 44};float j=hh(vec3(gl_FragCoord.xy,st*7.)),s=0.;for(int i=0;i<N;i++){vec3 p=cp+D*L*(float(i)+j)/float(N);if(p.x>${(C.wx + .01).toFixed(2)}){float a=shaft(p);if(a>.0005)s+=a*(.55+.9*nn(p*1.6+vec3(st*.05,-st*.03,0.)));}}
  float mu=dot(normalize(D),normalize(SRC-cp));float ph=.55+1.9*pow(max(mu,0.),3.);a.rgb+=sc*s/float(N)*L*length(D)*ph*sk;}
 if(tbk>.00001){vec3 D=cm*vec3((u*2.-1.)*tn,-1.);float L=min(z(u),7.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+st*7.31),s=0.;const int M=${touch ? 8 : 20};
  for(int i=0;i<M;i++){float f=(float(i)+j)/float(M);vec3 p=cp+D*(L*f),e=p-tbp;float ax=dot(e,tbd),d2=dot(e,e),c=ax*inversesqrt(d2);s+=smoothstep(tbc.x,tbc.y,c)*smoothstep(.04,.45,ax)/(d2+.3)${touch ? '' : '*(.45+1.1*nn(p*1.7+vec3(st*.03,-st*.02,st*.025)))'};}
  a.rgb+=vec3(1.,.95,.86)*s*(L/float(M))*length(D)*tbk;}
 {vec3 D=cm*vec3((u*2.-1.)*tn,-1.);float L=min(z(u),9.)*length(D);D=normalize(D);vec3 q=lp-cp;float b=dot(q,D),h=sqrt(max(dot(q,q)-b*b,.0009));a.rgb+=lc*(atan((L-b)/h)-atan(-b/h))/h*.5;}
 gl_FragColor=vec4(a.rgb,1.);}` });
  dof.uniforms.tAO.value = AOU.tex;
  const dofRender = dof.render.bind(dof); dof.render = (r, wb, rb, ...x) => { dof.uniforms.tD.value = rb.depthTexture; AOU.run(rb.depthTexture, dof.uniforms.tn.value); dofRender(r, wb, MB.run(rb, dof.uniforms), ...x); }; return dof; }
  // ---- 접촉 그림자: 물건과 물건이 닿는 틈을 화면에서 찾아 어둡게 한다 ----
  {
    const o = { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, r1 = new THREE.WebGLRenderTarget(4, 4, o), r2 = new THREE.WebGLRenderTarget(4, 4, o), vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', Z = 'uniform sampler2D tD;float z(vec2 p){float d=texture2D(tD,p).r;return .03*40./(40.-d*39.97);}';
    const m1 = new THREE.ShaderMaterial({ uniforms: { tD: { value: null }, tn: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `varying vec2 u;uniform vec2 tn,px;${Z}
vec3 P(vec2 p){float d=z(p);return vec3((p*2.-1.)*tn*d,-d);}
void main(){vec3 c=P(u);if(-c.z>14.){gl_FragColor=vec4(1.);return;}vec3 a=P(u+vec2(px.x,0.))-c,b=c-P(u-vec2(px.x,0.)),e=P(u+vec2(0.,px.y))-c,f=c-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));
 ivec2 q=ivec2(gl_FragCoord.xy)&3;float r=fract((float(q.x)+float(q.y)*4.)*.61803),s=0.,k=0.;
 for(int j=0;j<2;j++){float R=j==0?.045:.26;for(int i=0;i<${touch ? 5 : 8};i++){float t=(float(i)+r+.2)/${touch ? 5 : 8}.2,g=(float(i)+r)*2.39996+float(j);vec2 o=vec2(cos(g),sin(g))*t*R/(-c.z)/(2.*tn);o=clamp(o,-.12,.12);vec3 v=P(u+o)-c;float d=dot(v,v),w=max(0.,1.-d/(R*R));s+=max(0.,dot(v,n)/sqrt(d+1e-5)-.10-.006*(-c.z))*w;k+=1.;}}
 gl_FragColor=vec4(vec3(clamp(1.-s/k*2.5,0.,1.)),1.);}` });
    const m2 = new THREE.ShaderMaterial({ uniforms: { tD: { value: null }, tA: { value: r1.texture }, px: { value: m1.uniforms.px.value } }, vertexShader: vs, fragmentShader: `varying vec2 u;uniform vec2 px;uniform sampler2D tA;${Z}void main(){float c=z(u),s=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 p=u+(vec2(i,j)-1.5)*px;float k=max(.001,1.-abs(z(p)-c)/(.02+c*.03));s+=texture2D(tA,p).r*k;w+=k;}s/=w;gl_FragColor=vec4(vec3(s*s*.35+s*.65),1.);}` });
    const q = new FullScreenQuad(m1);
    AOU = { tex: r2.texture, on: true, size(w, h) { r1.setSize(w, h); r2.setSize(w, h); m1.uniforms.px.value.set(1 / w, 1 / h); }, run(d, tn) { const old = renderer.getRenderTarget(); if (!AOU.on) { renderer.setRenderTarget(r2); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.setClearColor(0, 1); renderer.setRenderTarget(old); return; } m1.uniforms.tD.value = m2.uniforms.tD.value = d; m1.uniforms.tn.value = tn; q.material = m1; renderer.setRenderTarget(r1); q.render(renderer); q.material = m2; renderer.setRenderTarget(r2); q.render(renderer); renderer.setRenderTarget(old); } };
  }
  // ---- 움직임 잔상: 고개를 빨리 돌리거나 걸을 때, 한 장면 사이에 화면이 움직인 만큼만 번진다 ----
  const MB = { k: 0, s: .32, on: !touch, rt: null, pvp: new THREE.Matrix4(), f: new THREE.Vector3(), p: new THREE.Vector3(9, 9, 9), fresh: true,
    m: new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tD: { value: null }, pvp: { value: new THREE.Matrix4() }, cp: { value: null }, cm: { value: null }, tn: { value: null }, k: { value: 0 }, st: { value: 0 }, as: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D tC,tD;uniform mat4 pvp;uniform vec3 cp;uniform mat3 cm;uniform vec2 tn;uniform float k,st,as;
float z(vec2 p){float d=texture2D(tD,p).r;return .03*40./(40.-d*39.97);}
float hh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 c=texture2D(tC,u).rgb;vec4 q=pvp*vec4(cp+cm*vec3((u*2.-1.)*tn,-1.)*z(u),1.);vec2 v=q.w>.02?(u-(q.xy/q.w*.5+.5))*k:vec2(0.);float l=length(v*vec2(as,1.));
 if(l>.0011){v*=min(1.,.030/l);float j=hh(vec3(gl_FragCoord.xy,st));vec3 a=vec3(0.);for(int i=0;i<9;i++)a+=min(texture2D(tC,u+v*((float(i)+j)/9.-.5)).rgb,vec3(12.));c=a/9.;}
 gl_FragColor=vec4(c,1.);}` }) };
  MB.q = new FullScreenQuad(MB.m);
  MB.run = (rb, U) => { if (MB.k < .001) return rb; MB.rt ??= new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: false }); if (MB.rt.width !== rw || MB.rt.height !== rh) MB.rt.setSize(rw, rh);
    const u = MB.m.uniforms, old = renderer.getRenderTarget(); u.tC.value = rb.texture; u.tD.value = rb.depthTexture; u.cp.value = U.cp.value; u.cm.value = U.cm.value; u.tn.value = U.tn.value; u.k.value = MB.k; u.st.value = U.st.value; u.as.value = rw / rh;
    renderer.setRenderTarget(MB.rt); MB.q.render(renderer); renderer.setRenderTarget(old); return { texture: MB.rt.texture, depthTexture: rb.depthTexture }; };
  const blank = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}' }); comp.addPass(blank);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .7, 1.0); comp.addPass(bloom); comp.addPass(new OutputPass());
  const empty = new THREE.Scene();
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, dim: { value: 0 }, sh: { value: .24 }, px: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 px;uniform float t,dim,sh;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
void main(){vec2 c=u-.5;float r=dot(c,c);vec3 a=vec3(texture2D(tDiffuse,u-c*r*.006).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u+c*r*.006).b);
{vec3 b=(texture2D(tDiffuse,u+vec2(px.x,0.)).rgb+texture2D(tDiffuse,u-vec2(px.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,px.y)).rgb+texture2D(tDiffuse,u-vec2(0.,px.y)).rgb)*.25;a=clamp(a+clamp((a-b)*sh*2.2,-.09,.09),0.,1.);}
a=mix(a,a*a*(3.-2.*a),.55);float l=dot(a,vec3(.3,.6,.1));a=mix(vec3(l),a,1.10);a*=mix(vec3(.985,1.,1.0),vec3(1.035,1.,.945),smoothstep(.02,.5,l));a*=1.-r*.85;a+=(h(gl_FragCoord.xy)-.5)*.022*(1.-l*.6);gl_FragColor=vec4(a*(1.-dim),1.);}` }); comp.addPass(grade);

  let rw = 4, rh = 4, lite = false, scale = touch ? 1.25 : 1.6;
  function resize() { const w = innerWidth, h = innerHeight; const pr = Math.min(devicePixelRatio, scale); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); { rw = Math.round(w * pr); rh = Math.round(h * pr); cur?.water?.size(rw, rh); cur?.mirror?.size(rw, rh); } AOU.size(Math.max(2, Math.round(w * pr / 2)), Math.max(2, Math.round(h * pr / 2))); grade.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)); camera.aspect = w / h; camera.fov = w < h ? 74 : 60; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const v0 = new THREE.Vector3(), c0 = new THREE.Color();
  const G = { sea: { sig: 0, off: 0, dawn: 0, police: 0 }, lens: 0, steam: 0, smoke: 0, glassOff: 0, blur: v => { MB.on = !!v; }, MB, get cur() { return cur; }, fx: { mirror: 1, beam: 1 }, setWater(v) { cur?.water?.set(v); }, get lite_() { return lite; }, shadowOK, THREE, renderer, camera, grade, bloom, texK: TEXK, texN: TEXN, resize, exposure: v => { renderer.toneMappingExposure = v; }, quality: v => { scale = v; resize(); },
    // 방을 바꾼다: 새 방을 다 받은 뒤 옛 방의 그림을 메모리에서 비운다
    async enter(name, onProgress = () => { }) {
      if (cur?.C.dir === name) return; const old = cur; if (old) { comp.passes[1] = blank; rpass.scene = empty; old.scene.remove(torch, torch.target, bounce); old.dispose(); cur = null; }
      const n = await build(ROOMS[name], onProgress); n.scene.add(torch, torch.target, bounce); rpass.scene = n.scene; comp.passes[1] = n.dof; cur = n; n.dof.setSize?.(1, 1); n.water?.size(rw, rh); n.mirror?.size(rw, rh); MB.fresh = true;
      Object.assign(G, { room: name, scene: n.scene, parts: n.parts, W: n.W, repaint: n.repaint, fire: n.fire, pile: n.pile, bed: n.bed, NB: n.NB }); T.old.set(9, 9, 9); renderer.shadowMap.needsUpdate = true;
    },
    setPower: on => { cur.scene.environment = on ? cur.envs.on : cur.envs.off; },
    torch: T, torchTick, focus(d, ap) { if (!cur) return; cur.dof.uniforms.f.value = d; cur.dof.uniforms.ap.value = lite ? 0 : ap; }, lite(v) { lite = v; torch.castShadow = !v; AOU.on = !v; },
    render(t) { if (!cur) return; const { rain, dust, dof, C, W } = cur; if (T.k > .01 && (T.old.distanceToSquared(torch.target.position) + T.oldP.distanceToSquared(torch.position) > 1e-7 || moving())) { renderer.shadowMap.needsUpdate = true; T.old.copy(torch.target.position); T.oldP.copy(torch.position); } rain.uniforms.t.value = t; if (cur.webs) cur.webs.wt.value = t; rain.uniforms.tp.value.copy(torch.position); rain.uniforms.td.value.copy(T.dir); rain.uniforms.tk.value = torch.intensity; dust.uniforms.t.value = t; grade.uniforms.t.value = t % 10;
      if (C.dir === 'c') { const S = G.sea, U = rain.uniforms, a = Math.sin(t * 7.5) > 0 ? 1 : 0, k = S.police * (Math.sin(t * 15) > -.3 ? 1 : .25); U.sig.value = S.sig; U.sail.value = S.off; U.dawn.value += (S.dawn - U.dawn.value) * .02; U.lens.value = cur.lensK.v = cur.lensK.v + (G.lens - cur.lensK.v) * .4; U.pol.value.set(a * k * 1.0, .04 * k, .05 * k + (1 - a) * k * .95); cur.lcT.set(S.police ? .25 + a * 1.5 : 1 + .15 * S.dawn, S.police ? .28 : 1 - .10 * S.dawn, S.police ? .35 + (1 - a) * 2 : 1 - .28 * S.dawn); if (S.police) W.D = k * .20; cur.steam.u.t.value = t; cur.steam.u.k.value = G.steam; cur.steam.mesh.visible = G.steam > 0; cur.sg.uniforms.t.value = t; cur.sg.uniforms.off.value = G.glassOff; cur.sg.uniforms.fl.value = 1 + (W.flick - 1) * .4; cur.water.u.t.value = t; cur.cs.set(t % 1000, cur.water.u.lv.value); cur.water.u.bolt.value = W.C; }
      if (cur.smoke) { const u = cur.smoke.u, k = G.smoke; cur.smoke.mesh.visible = k > .004; u.t.value = t; u.k.value = k; u.amb.value.setRGB(1, .84, .62).multiplyScalar(.008 * W.A * W.flick + .085 * W.B).add(c0.setRGB(.6, .7, .9).multiplyScalar(.25 * W.C)); u.tp.value.copy(torch.position); u.td.value.copy(T.dir); u.tc.value.setRGB(1, .95, .86).multiplyScalar(torch.intensity * .0022); }
      cur.applyWeights(); cur.water?.render(renderer, cur.scene, camera, !lite); cur.mirror?.render(camera, !lite && G.fx.mirror > 0);
      { const U = dof.uniforms, h = Math.tan(camera.fov * Math.PI / 360); U.px.value.set(innerHeight / innerWidth, 1).multiplyScalar(.0125); U.cp.value.copy(camera.position); U.cm.value.setFromMatrix4(camera.matrixWorld); U.tn.value.set(h * camera.aspect, h); U.st.value = t % 97; U.sk.value = C.haze ? C.haze * T.haze * (1 - .45 * W.B) + .10 * W.C : 0;
        U.tbp.value.copy(torch.position); U.tbd.value.copy(T.dir); U.tbc.value.set(Math.cos(torch.angle * .62), Math.cos(torch.angle * .16)); U.tbk.value = lite ? 0 : torch.intensity * (C.beam ?? 1) * G.fx.beam * T.haze * 3e-4; }
      // 움직임 잔상: 장면이 통째로 바뀌는 순간(컷)에는 번지지 않는다
      camera.getWorldDirection(v0); { const da = v0.angleTo(MB.f), dp = camera.position.distanceToSquared(MB.p); MB.k = MB.on && !lite && !MB.fresh && (da > 4e-4 || dp > 6e-6) && da < .35 && dp < .25 ? MB.s : 0; } MB.m.uniforms.pvp.value.copy(MB.pvp);
      comp.render(); MB.pvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); MB.f.copy(v0); MB.p.copy(camera.position); MB.fresh = false; } };
  return G;
}

// 바닥 거울: 닿은 곳은 또렷하고 멀수록 번진다. 거친 면일수록 넓게, 보는 방향으로 길게 늘어진다
const PLANAR = `if(plOn>.5){vec3 Vw=normalize(cameraPosition-vWp),Nw=normalize(mix(vec3(0.,1.,0.),transformDirectionByInverseViewMatrix(geometryNormal,viewMatrix),.4));float al=material.roughness*material.roughness,cd=distance(cameraPosition,vWp);
 vec3 R0=reflect(-Vw,Nw);R0.y=max(R0.y,.03);vec4 q0=plTm*vec4(vWp+R0,1.);float dh=clamp(textureLod(tPl,clamp(q0.xy/q0.w,.003,.997),2.).a*4./max(R0.y,.10),.03,9.);
 float lod=log2(max(1.,al*1.7*dh/(cd+dh)*plS*clamp(Vw.y*1.6,.3,1.))),rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;vec3 acc=vec3(0.);
 for(int i=0;i<8;i++){float fi=float(i),r=sqrt((fi+.5)/8.),th=fi*2.39996+rot;vec3 Ri=reflect(-Vw,normalize(Nw+al*.8*r*vec3(cos(th),0.,sin(th))));Ri.y=max(Ri.y,.02);vec4 q=plTm*vec4(vWp+Ri*dh,1.);acc+=min(textureLod(tPl,clamp(q.xy/q.w,.003,.997),lod).rgb,vec3(6.));}
 er=acc*.125*envMapIntensity;}
`;
// 책상 등 갓: 안쪽 전구에서 멀어질수록 어두워지는 두꺼운 초록 유리
const GSHADE = `{vec3 q=vWp-vec3(1.645,1.085,-.02);float hot=exp(-pow(q.z/.070,2.))*smoothstep(.085,.0,q.y),wide=exp(-pow(q.z/.125,2.)),nv=abs(dot(normal,normalize(vViewPosition)));vec3 e=vec3(.0006,.007,.0022)+wide*mix(.3,1.,nv)*vec3(.0008,.015,.0045)+hot*nv*nv*vec3(.011,.066,.012);e*=.93+.14*n3(vWp*vec3(60.,160.,60.));totalEmissiveRadiance*=e;}`;
// 바탕이 밝은 종이류(달력·쪽지·장부·해도·이름표·눈금판)와 칠판의 분필 글씨. 손전등을 받으면 하얗게 날아가거나 뿌옇게 번져 글씨가 사라지므로 닿는 빛을 눌러 준다. 명판·사진처럼 어두운 그림은 그대로 둔다
const PAPERY = /^C_(board$|calendar|memo|tasting|license|log|coatnote|label_|cab_tag|deskmemo|bill3d|led_|spine_|clocktag|seachart|scaledial|countnote|sigtable|boilgauge|tin44|valvecard)/;
// 종이에 닿는 손전등 빛을 누르기 시작하는 세기와, 그 위로 더 올라갈 수 있는 폭 (흰 종이였다면 냈을 밝기 기준). 등불에서 온 빛은 건드리지 않는다
const PAPER = ['1.3', '.4'];
// 손전등이 코앞의 물건을 비출 때: 흰 물체였다면 낼 밝기가 첫째 값을 넘으면 그 위는 둘째 값만큼만 더 올라가게 눌러 준다. 보통 거리에서 비추는 밝기(5~6)는 그대로 두고, 벽이나 로스터에 바짝 붙었을 때(20~90)만 하얗게 타지 않게 한다
const TKNEE = { value: new THREE.Vector2(6, 3) };
// 같은 그림이 되풀이되는 벽(t)과 낡은 판자(k)는 그림을 읽는 방식을 따로 바꾼다
const MAP_T = `float bw_=0.;
#ifdef USE_MAP
{vec4 sA=texture2D(map,vMapUv),sB=texture2D(map,BUV(vMapUv));float n=n3(vWp*vec3(.55,.45,.55)+4.1)*.68+n3(vWp*1.7+9.)*.32;
float d=(n-.5)*3.4+(dot(sB.rgb,vec3(.3,.59,.11))-dot(sA.rgb,vec3(.3,.59,.11)))*5.;bw_=smoothstep(-.35,.35,d)*texK;diffuseColor*=mix(sA,sB,bw_);}
#endif`;
const TEXK = { value: 1 };   // 아래 t·k 손질의 세기 (0이면 손질 전 그대로)
const TEXN = { value: 1 };   // 이번에 더한 손질(o·c, 지하 벽·천장)만의 세기: 앞의 손질은 그대로 두고 이것만 껐다 켜며 비교한다
function patch(sh, u, shared, edge, wear, wet, lime, pl, paper = 0, tex = '') {
  Object.assign(sh.uniforms, u, shared, { edgeCol: { value: new THREE.Vector3(...edge) }, wearK: { value: wear }, paperK: { value: paper }, tKnee: TKNEE, ...(tex ? { texK: TEXK, texN: TEXN } : {}), ...(wet === 'c' ? { wtN: TEXN } : {}), ...(lime ? { plM: { value: lime } } : {}) });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
float wetK=0.,plK=0.,plH=0.;${wet === 'c' ? 'uniform float wtN;' : ''}${lime ? 'uniform sampler2D plM;' : ''}${pl ? 'uniform sampler2D tPl;uniform mat4 plTm;uniform float plOn,plS;uniform vec2 plR;' : ''}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
varying vec3 vWp;uniform sampler2D lmB,lmC,lmW;uniform vec3 lmK,edgeCol,gLights[4];uniform float wearK,specOn,gFar,paperK;uniform vec2 tKnee;uniform vec3 bMin,bMax,bPos,lcT;uniform vec2 cs;`)
    .replace('#include <lights_physical_fragment>', `{float mk=smoothstep(1.5,.25,length(vViewPosition))*wearK*(1.-wetK);if(mk>.02){vec3 q=vWp*760.;float a=n3(q);vec3 g=vec3(n3(q+vec3(.6,0.,0.)),n3(q+vec3(0.,.6,0.)),n3(q+vec3(0.,0.,.6)))-a;q=vWp*210.;a=n3(q);g+=.8*(vec3(n3(q+vec3(.6,0.,0.)),n3(q+vec3(0.,.6,0.)),n3(q+vec3(0.,0.,.6)))-a);g=(viewMatrix*vec4(g,0.)).xyz;normal=normalize(normal-(g-normal*dot(g,normal))*.12*mk);}}
${lime ? `{vec3 N0=normalize(mix(normal,nonPerturbedNormal,plK*.90)),sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,N0),R2=cross(N0,sx);float dt=dot(sx,R1);vec3 gd=sign(dt)*(dFdx(plH)*R1+dFdy(plH)*R2);gd*=min(1.,1.1*abs(dt)/max(length(gd),1e-9));normal=normalize(abs(dt)*N0-gd*1.2*smoothstep(7.,1.5,length(vViewPosition)));}` : ''}
normal=normalize(mix(normal,nonPerturbedNormal,wetK*.96));
#include <lights_physical_fragment>`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
vec3 wr=texture2D(lmW,vLightMapUv).rgb*wearK;
float near_=smoothstep(2.2,.4,length(vViewPosition));float gr=(n3(vWp*420.)*.6+n3(vWp*1300.)*.4)-.5;float bl=n3(vWp*vec3(9.,23.,9.))-.5;
diffuseColor.rgb*=1.+gr*.22*near_*wearK;roughnessFactor+=(gr*.22*near_+bl*.18)*wearK;
${wet === 'a' ? `if(vWp.y<.012&&wearK>.5){float pd=n3(vec3(vWp.xz*1.7,3.))*.65+n3(vec3(vWp.xz*5.3,8.))*.35;float zone=max(smoothstep(1.5,.2,distance(vWp.xz,vec2(1.95,1.95))),smoothstep(1.35,.2,distance(vWp.xz,vec2(-2.0,-.9))));wetK=smoothstep(.50,.60,pd*(.55+.75*zone)+.06*zone)*zone;float damp=smoothstep(.34,.60,pd*(.55+.75*zone))*zone;diffuseColor.rgb*=1.-.55*damp;roughnessFactor=mix(roughnessFactor-.25*damp,.05,wetK);}` : wet === 'c' ? `{float pd=n3(vec3(vWp.xz*1.5,3.))*.65+n3(vec3(vWp.xz*4.7,8.))*.35;float hh_=vWp.y-.17-.05*n3(vec3(vWp.xz*3.,1.))-.03*n3(vec3(vWp.xz*17.,5.));
 if(vWp.x<3.8&&vWp.y<.017&&wearK>.5){float jn=smoothstep(-.001,-.008,vWp.y);float fd_=smoothstep(3.5,1.2,length(vViewPosition)),pe=pd+(n3(vec3(vWp.xz*24.,2.))-.5)*.05+(n3(vec3(vWp.xz*85.,4.))-.5)*.022*fd_,ou=.505-pe;float pud=mix(smoothstep(.45,.53,pd),smoothstep(.006,-.002,ou),wtN);wetK=max(pud*(1.-.8*wtN),jn*smoothstep(.30,.42,pd));float damp=.45+.55*smoothstep(.25,.5,pd);float halo=smoothstep(.09,.0,ou)*step(0.,ou)*wtN,silt=smoothstep(.011,.002,abs(ou-.007))*(.55+.45*n3(vec3(vWp.xz*40.,6.)))*wtN,tide=(smoothstep(.0045,.0,abs(ou-.032))*.8+smoothstep(.004,.0,abs(ou-.058))*.55)*smoothstep(.35,.62,n3(vec3(vWp.xz*11.,7.)))*wtN,bed=smoothstep(.0,.06,-ou)*wtN;diffuseColor.rgb*=1.-.55*damp;diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.78,.74),wtN)*(1.-.34*halo);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.092,.064),silt*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.31,.26),tide*.32);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.64,.50),pud*(.35+.35*bed)*wtN);roughnessFactor=mix(max(.22,roughnessFactor-.30*damp),.04,wetK);roughnessFactor=mix(roughnessFactor,.26,halo*(1.-pud)*.75);roughnessFactor=mix(roughnessFactor,.40,silt*(1.-pud));roughnessFactor=mix(roughnessFactor,.88,tide*.6*(1.-pud));}
 else if(vWp.x<3.8&&vWp.z<2.62){float k=smoothstep(.035,-.02,hh_),l=smoothstep(.03,.0,abs(hh_));diffuseColor.rgb*=1.-.48*k;diffuseColor.rgb+=vec3(.05,.05,.045)*l*.5;roughnessFactor-=.28*k;}
 float seep=smoothstep(.60,.78,n3(vec3(vWp.x*1.9+vWp.z*1.9,vWp.y*.35,2.))*.8+.2*n3(vWp*vec3(9.,2.,9.)))*wearK*step(.2,vWp.y);diffuseColor.rgb*=1.-.34*seep;roughnessFactor-=.22*seep;}` : ''}
${lime ? `{float al=abs(dFdx(vWp.x))+abs(dFdy(vWp.x))>abs(dFdx(vWp.z))+abs(dFdy(vWp.z))?vWp.x:vWp.z;vec3 pt=texture2D(plM,vec2(al,vWp.y)/1.55).rgb;float pl=dot(pt,vec3(.33));
 float pf=n3(vWp*vec3(.85,1.05,.85)+7.3)*.52+n3(vWp*2.4+3.)*.26+n3(vWp*6.3)*.13+n3(vWp*21.)*.09*smoothstep(5.,2.,length(vViewPosition))+.045*smoothstep(2.,5.,length(vViewPosition))+(pl-.35)*.10+.07*smoothstep(.35,1.5,vWp.y)-.045;
 plK=smoothstep(.548,.560,pf);float thin=smoothstep(.43,.548,pf)*(1.-plK),rim=smoothstep(.530,.548,pf)*(1.-plK);
 vec3 pc=pt*vec3(.86,.83,.74)*(.80+.4*n3(vWp*1.4+9.));pc*=1.-.42*smoothstep(.55,.75,n3(vec3(vWp.x*3.1+vWp.z*3.1,vWp.y*.5,4.)));
 diffuseColor.rgb=mix(diffuseColor.rgb,pc*.62,thin*(.18+.42*n3(vWp*31.)));diffuseColor.rgb*=1.-.45*rim;diffuseColor.rgb=mix(diffuseColor.rgb,pc,plK);roughnessFactor=mix(roughnessFactor,.86,plK);
 float salt=smoothstep(.56,.72,n3(vWp*3.7+11.)*.7+n3(vWp*17.)*.3)*smoothstep(.95,.35,vWp.y)*smoothstep(.17,.30,vWp.y);diffuseColor.rgb+=vec3(.10,.10,.092)*salt;
 float moss=smoothstep(.50,.70,n3(vWp*4.1+21.)*.65+n3(vWp*24.)*.35)*smoothstep(.62,.12,vWp.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.030,.012),moss*.62);
 plH=smoothstep(.535,.585,pf)*.0036*smoothstep(4.,1.2,length(vViewPosition))+pl*.0024*plK;}` : ''}
${wet === 'c' ? WICK : ''}diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.013,.009),wr.r*.80);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.135),wr.b*.30);
${pl ? 'roughnessFactor=clamp(mix(roughnessFactor,roughnessFactor*plR.x,plOn)+(wr.b*mix(.3,plR.y,plOn)+wr.r*.12)*(1.-wetK*plOn),.04,1.);' : 'roughnessFactor=clamp(roughnessFactor+wr.b*.3+wr.r*.12,.05,1.);'}metalnessFactor*=1.-clamp(wr.r*.50+wr.b*.28,0.,.7);`)
    .replace('#include <lights_fragment_maps>', `
vec3 la=texture2D(lightMap,vLightMapUv).rgb,lb=texture2D(lmB,vLightMapUv).rgb,lc=texture2D(lmC,vLightMapUv).rgb;
la*=la*lmK.x;lb*=lb*lmK.y;lc*=lc*lmK.z*lcT;
vec3 gN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(gN,geometryViewDir)<0.)gN=-gN;
vec3 dl[4];float dw[4];for(int i=0;i<4;i++){vec3 q=gLights[i]-vWp;float d2=dot(q,q);dl[i]=normalize((viewMatrix*vec4(q,0.)).xyz);dw[i]=1./max(d2,.05);}
dw[1]*=gFar;float wa=dw[0]/(dw[0]+dw[1]),wb=dw[2]/(dw[2]+dw[3]*.5);
vec3 LA=normalize(mix(dl[1],dl[0],wa)),LB=normalize(mix(dl[3],dl[2],wb));
float ga=max(dot(gN,LA),.25),gb=max(dot(gN,LB),.25);
float ma=clamp(mix(1.,(max(dot(geometryNormal,LA),0.)+.12)/(ga+.12),.65),.35,1.7),mb=clamp(mix(1.,(max(dot(geometryNormal,LB),0.)+.12)/(gb+.12),.65),.35,1.7);
irradiance+=(la*ma+lb*mb+lc*ma)*PI;
${wet === 'c' ? `if(cs.y>.02&&vWp.x<3.81&&vWp.y>cs.y){vec3 q=vWp*vec3(1.,.72,1.);float t=cs.x;vec2 p=vec2(q.x+q.z*.93,q.y*1.05+q.z*.37-q.x*.21)*3.1;float a=0.;
 for(int i=0;i<3;i++){float f=float(i);p+=vec2(sin(p.y*1.7+t*(.62+f*.13)+f*2.),cos(p.x*1.5-t*(.51+f*.17)+f))*.42;a+=1./(.10+abs(sin(p.x+f*1.3)*cos(p.y*.9-f)))*.10;}
 a=clamp(a*a*.42-.10,0.,1.6);float up=smoothstep(1.7,.0,vWp.y-cs.y)*.85+.30*smoothstep(2.05,2.3,vWp.y);irradiance+=(la+lb)*a*up*.62*PI;}` : ''}
float lum=dot(la+lb+lc,vec3(.33));
{vec3 sp=((la+lc)*BRDF_GGX(LA,geometryViewDir,geometryNormal,material)*max(dot(geometryNormal,LA),0.)/ga+lb*BRDF_GGX(LB,geometryViewDir,geometryNormal,material)*max(dot(geometryNormal,LB),0.)/gb)*PI*.8;vec3 ds=reflectedLight.directSpecular;reflectedLight.directSpecular=ds/(1.+max(ds.r,max(ds.g,ds.b))*mix(9.,2.5,step(.9,specOn)));reflectedLight.directSpecular+=step(.01,specOn)*sp/(1.+max(sp.r,max(sp.g,sp.b))*1.6/max(specOn,.01));}
#if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
{vec3 rv=reflect(-geometryViewDir,geometryNormal);rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness*material.roughness));rv=transformDirectionByInverseViewMatrix(rv,viewMatrix);
vec3 iv=1./(rv+vec3(1e-5)),t1=(bMax-vWp)*iv,t2=(bMin-vWp)*iv,tm=max(t1,t2);float tt=max(.0,min(tm.x,min(tm.y,tm.z)));
vec3 pv=mix(vWp+rv*tt-bPos,rv,material.roughness*.5);
vec3 er=textureLod(envMap,envMapRotation*pv,roughnessToMip(material.roughness)).rgb*envMapIntensity*mix(clamp(lum*7.+.10,0.,1.25),1.,wetK)*step(bMin.z-.12,vWp.z);
${pl ? PLANAR : ''}radiance+=er;}
#endif`)
    .replace('#include <transmission_fragment>', `if(paperK>.5){vec3 dd=reflectedLight.directDiffuse;float al=max(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),.05),wd=max(dd.r,max(dd.g,dd.b))/al,wt=max(totalDiffuse.r,max(totalDiffuse.g,totalDiffuse.b))/al;if(wt>${PAPER[0]}&&wd>.0001){float k=${PAPER[0]}+${PAPER[1]}*(1.-exp(-(wt-${PAPER[0]})/${PAPER[1]}));totalDiffuse-=dd*(1.-clamp((k-(wt-wd))/wd,0.,1.));}}
else{vec3 dd=reflectedLight.directDiffuse,dc=material.diffuseContribution;float al=max(max(dc.r,max(dc.g,dc.b)),.03),wd=max(dd.r,max(dd.g,dd.b))/al;if(wd>tKnee.x){float f=(tKnee.x+tKnee.y*(1.-exp(-(wd-tKnee.x)/tKnee.y)))/wd;totalDiffuse-=dd*(1.-f);totalSpecular-=reflectedLight.directSpecular*(1.-f);}}
#include <transmission_fragment>`)
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=clamp(vWp.y*.25,0.,1.);\n#endif');   // 거울 그림이 번질 양을 정하도록 바닥에서의 높이를 남긴다
  // t: 벽 그림을 한 번 더, 좌우를 뒤집고 반 칸 비켜 읽어 두 그림을 자리마다 섞는다. 섞이는 언저리에서는 더 밝은(덜 벗겨진) 쪽을 골라 같은 얼룩이 3m마다 되풀이되지 않게 한다
  if (tex === 't') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texK;\n#define BUV(u) vec2(.89-(u).x,(u).y+.29)').replace('#include <map_fragment>', MAP_T)
    .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'mix(texture2D(roughnessMap,vRoughnessMapUv),texture2D(roughnessMap,BUV(vRoughnessMapUv)),bw_)'))
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz*2.-1.,(texture2D(normalMap,BUV(vNormalMapUv)).xyz*2.-1.)*vec3(-1.,1.,1.),bw_);'));
  // k: 니스 칠한 가구 같던 판자를 습기에 바랜 거친 나무로: 붉은 기를 빼고 잿빛을 섞어 윤기를 죽인다
  // 서재 자단 무늬목(v): 새 합판처럼 쨍하고 반들거리던 것을, 빛바랜 색과 군데군데 다른 광택의 오래된 니스칠로
  if (tex === 'v' || tex === 'i' || tex === 'n' || tex === 'bt') sh.fragmentShader = sh.fragmentShader.replace('*.12*mk);', '*.12*mk*(1.-.85*texK));').replace('#include <common>', '#include <common>\nuniform float texK;').replace('#include <map_fragment>', '#include <map_fragment>\n{float y_=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(y_),diffuseColor.rgb,.84)*vec3(.95,.9,.9)*(.8+.2*n3(vWp*1.4+2.)),texK);}')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(.38+.2*(n3(vWp*2.3)-.5)+.12*(n3(vWp*9.+3.)-.5),.28,.6),texK);');
  // 지하 계단(s): 새로 깎은 듯 깨끗하고 똑같던 돌계단에 칸마다 다른 색, 벽과 안쪽 구석의 때, 가운데 닳은 길, 앞 모서리 깨짐을
  if (tex === 's') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texK,texN;float stW_=0.,stG_=0.,stT_=1.,stM_=0.,stA_=0.;').replace('#include <map_fragment>', `#include <map_fragment>
{float sm_=step(2.45,vWp.x)*step(vWp.x,3.53)*step(2.5,vWp.z)*step(vWp.z,5.45)*step(.06,vWp.y)*texK;
if(sm_>0.){vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float tr=step(.7,abs(wn_.y));float sid=floor((vWp.z-2.59)/.25+.02);float hs=fract(sin(sid*12.9898+3.1)*43758.5453);
float fz=fract((vWp.z-2.59)/.25),fy=fract(vWp.y/.196),side=min(vWp.x-2.51,3.47-vWp.x),n1=n3(vWp*7.),n2=n3(vWp*23.+5.);
float gr=clamp((smoothstep(.22,0.,side)*.85+tr*smoothstep(.5,1.,fz)*.7+(1.-tr)*smoothstep(.36,0.,fy)*.6)*(.55+.9*n1),0.,1.);
float path=clamp(tr*smoothstep(.34,.06,abs(vWp.x-2.93+.06*sin(sid*2.1)))*smoothstep(1.,.35,fz)*(.55+.9*n2),0.,1.);
float nose=(tr*smoothstep(.05,0.,fz)+(1.-tr)*smoothstep(.92,1.,fy))*smoothstep(.56,.74,n3(vWp*vec3(70.,110.,70.)+sid)*.6+n3(vWp*190.)*.4);
vec3 c=diffuseColor.rgb*vec3(.94,.87,.76);c=mix(c,c*vec3(.45,.38,.3),gr*.9);c=mix(c,c*vec3(.75,.72,.7),path*.6);c=mix(c,c*1.35+.02,nose*.55);
${STMOSS}
diffuseColor.rgb=mix(diffuseColor.rgb,c,sm_);stW_=path*sm_;stM_=ms*sm_;stA_=af*sm_;stG_=gr*sm_;stT_=mix(1.,(.74+.38*hs)*(.8+.34*n3(vWp*2.6+sid))*(1.+.18*nose),sm_);}}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.2*stW_+.18*stG_,.2,1.);roughnessFactor=mix(roughnessFactor,.95,stM_*.85);roughnessFactor=mix(roughnessFactor,.18,stA_*.75);')
    .replace('#include <opaque_fragment>', 'outgoingLight*=stT_*(1.-.62*stG_*(1.-.55*stM_))*(1.-.2*stW_);\n#include <opaque_fragment>');
  if (tex === 'k') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texK;').replace('#include <map_fragment>', '#include <map_fragment>\n{float y_=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(y_),diffuseColor.rgb,.38)*vec3(1.07,1.,.86)*(.84+.26*n3(vec3(vMapUv.x*1.3,vMapUv.y*17.,3.))),texK);}')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(roughnessFactor,.82),texK);');
  // 작업대(o): 분홍빛 도는 매끈한 판을, 오래 쓴 작업대처럼: 나뭇결을 또렷이, 기름 얼룩과 컵 자국, 칼에 긁힌 자국, 자리마다 다른 윤기
  if (tex === 'o') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float obD_=1.,obS_=0.,obR_=0.,obP_=1.;').replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
{vec3 b_=texture2D(map,vMapUv,3.5).rgb;vec3 c=diffuse*b_*pow(max(sampledDiffuseColor.rgb/max(b_,vec3(.004)),vec3(.05)),vec3(1.9))*vec3(.80,.72,.60);
vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float tp=step(.7,abs(wn_.y)),fd=smoothstep(3.5,1.,length(vViewPosition));
float st=smoothstep(.52,.8,n3(vWp*2.7+1.)*.6+n3(vWp*9.+4.)*.4);
vec2 q=vWp.xz/.23,ci=floor(q),cf=fract(q)-.5;float rg=0.;if(h3(vec3(ci,7.))>.84){vec2 o=(vec2(h3(vec3(ci,3.)),h3(vec3(ci,5.)))-.5)*.4;float r=length(cf-o)*.23,R=.027+.014*h3(vec3(ci,9.));rg=(smoothstep(.003,.0,abs(r-R))*.65+.16*smoothstep(R,R*.5,r))*smoothstep(.3,.62,n3(vec3(vWp.xz*48.,2.)));}
float sc=0.;for(int i=0;i<2;i++){float a=float(i)*1.9+.4;vec2 d=vec2(cos(a),sin(a));float u=dot(vWp.xz,d),v=dot(vWp.xz,vec2(-d.y,d.x));sc=max(sc,smoothstep(.84,.96,n3(vec3(v*240.,u*3.,a*7.)))*smoothstep(.42,.68,n3(vec3(vWp.xz*9.,a+2.))));}
rg*=tp;sc*=tp*fd;
c*=1.-.38*st;c=mix(c,c*vec3(.55,.45,.36),rg*.7);c=mix(c,c*1.6+vec3(.03,.022,.014),sc*.55);
diffuseColor.rgb=mix(diffuseColor.rgb,c,texN);obD_=mix(1.,(1.-.3*st)*(1.-.35*rg)*(1.+.2*sc),texN);obS_=st*texN;obR_=sc*texN;obP_=mix(1.,(.30+.22*n3(vWp*3.1+8.))*(1.+.9*st)*(1.-.5*sc),texN);}
#endif`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(.62+.22*(n3(vWp*3.3+5.)-.5)-.22*obS_+.25*obR_,.3,.95),texN);')
    .replace('#include <opaque_fragment>', 'outgoingLight=totalDiffuse*obD_+totalSpecular*obD_*obP_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 코르크 상자·마개(c): 그림 없이 한 가지 색으로 칠한 덩어리 같던 것을, 알갱이가 보이는 코르크와 위에 앉은 먼지로
  if (tex === 'c') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <map_fragment>', `#include <map_fragment>
{float fd=smoothstep(4.,1.,length(vViewPosition)),g1=n3(vWp*420.),g2=n3(vWp*130.+3.),g3=n3(vWp*31.+7.),pore=smoothstep(.70,.86,n3(vWp*650.+11.))*fd;
vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float tp=smoothstep(.6,.9,abs(wn_.y));
vec3 c=diffuseColor.rgb*vec3(.96,1.04,.92)*mix(1.,(.80+.3*g1)*(.88+.24*g2),fd)*(.88+.24*g3)*(1.-.35*pore);
c=mix(c,vec3(.24,.22,.19),tp*(.25+.3*n3(vWp*23.)));
diffuseColor.rgb=mix(diffuseColor.rgb,c,texN);}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88+.1*n3(vWp*300.),texN);');
  // 서재 책상 가죽(e): 잿빛 판처럼 번들거리던 것을, 짙은 초록 가죽에 팔꿈치가 닿던 자리만 색이 빠지고 길든 모습으로. 잉크 얼룩 한 점과 잔금. 공책 표지 같은 다른 가죽은 그대로
  // 해짐: 손목이 닿는 앞 가장자리는 겉가죽이 닳아 없어져 밤색 속살이 드러나고, 앞 두 모서리는 가죽이 뜯겨 나가 아교 자국 남은 바탕 나무가 보인다. 가장자리는 줄어들어 틈이 벌어지고, 금박 두 줄 테두리는 거의 지워져 눌린 홈만 남았다. 물건을 끌던 잔 긁힘
  if (tex === 'e') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float ehP_=1.,ehW_=0.,ehS_=0.,ehG_=0.;').replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
{vec3 b_=texture2D(map,vMapUv,4.).rgb;float l0=dot(sampledDiffuseColor.rgb/max(b_,vec3(.004)),vec3(.333));float fd=smoothstep(2.5,.6,length(vViewPosition));
vec2 dp=vWp.xz-vec2(1.49,-.19);float desk=step(abs(dp.x),.31)*step(abs(dp.y),.77)*step(.7,vWp.y)*step(vWp.y,.85);
float arm=max(smoothstep(.2,.02,length((dp-vec2(-.21,-.2))*vec2(1.5,1.))),smoothstep(.2,.02,length((dp-vec2(-.21,.17))*vec2(1.5,1.))));
float frt=smoothstep(-.16,-.3,dp.x);float wear=clamp(arm*.9+frt*.3,0.,1.)*(.55+.45*n3(vWp*38.));
float blot=smoothstep(.6,.8,n3(vWp*6.+2.)*.7+n3(vWp*31.)*.3);
float ink=max(smoothstep(.03,.012,length((dp-vec2(-.04,.43))*vec2(1.,1.3))+.02*n3(vWp*90.)),smoothstep(.011,.0,length(dp-vec2(-.01,.48))));
float cr=smoothstep(.55,.75,n3(vec3(vWp.x*160.,vWp.z*20.,3.)))*smoothstep(.5,.75,n3(vWp*14.));
float ed=min(.31-abs(dp.x),.77-abs(dp.y));
vec3 c=vec3(.020,.034,.022)*pow(clamp(l0,.3,3.),.8)*(.8+.4*n3(vWp*5.))*(.72+.28*smoothstep(.0,.06,ed));
c=mix(c,vec3(.075,.062,.040)*(.8+.4*n3(vWp*60.)),wear*.75);c*=1.-.28*blot;c=mix(c,c*1.5+vec3(.02,.015,.01),cr*.3*fd);c=mix(c,vec3(.008,.01,.018),ink*.9);
float fe=.2975+dp.x,e2=min(.2975-abs(dp.x),.755-abs(dp.y)),zn=smoothstep(.62,.22,abs(dp.y))*(.6+.4*n3(vec3(dp.y*8.,1.,11.)));
float rg=.003+.024*zn*(.5+.5*n3(vec3(dp.y*40.,2.,12.)))+.005*(n3(vec3(dp.y*170.,fe*60.,13.))-.5),thr=smoothstep(rg+.0012,rg-.0012,fe);
float rb=smoothstep(.004+.005*n3(vWp*70.),.0,e2)*(.45+.55*n3(vWp*23.)),wt=max(thr,rb*.6);
vec3 sue=vec3(.17,.125,.085)*(.7+.6*n3(vec3(vWp.xz*260.,14.)))*(.85+.3*n3(vec3(vWp.xz*40.,15.)));
c=mix(c,sue,wt);c=mix(c,c*1.5+vec3(.018,.015,.01),smoothstep(.003,.0,abs(fe-rg))*zn*.55);
vec2 cq=vec2(fe,.755-abs(dp.y));float s1=mix(.075,.105,step(0.,dp.y)),tr_=cq.x+cq.y+.014*(n3(vec3(dp*70.,16.))-.5)+.006*(n3(vec3(dp*330.,17.))-.5);
float pe=smoothstep(s1+.0015,s1-.0015,tr_);vec3 sub=mix(vec3(.23,.16,.085)*(.8+.35*n3(vec3(vWp.x*9.,vWp.z*260.,18.))),vec3(.075,.045,.02),smoothstep(.42,.62,n3(vec3(vWp.xz*48.,19.))*.7+n3(vec3(vWp.xz*190.,23.))*.3));
c=mix(c,sub*(1.-.4*smoothstep(.012,.0,s1-tr_)),pe);c=mix(c,c*1.7+vec3(.03,.025,.016),smoothstep(.0045,.0,tr_-s1)*step(s1,tr_)*.65);
c*=1.-.75*smoothstep(.0024*(.4+.8*n3(vWp*55.)),.0,e2);
float pxe=max(fwidth(e2),1e-4),gl=max(smoothstep(.0012+pxe,.0012-pxe,abs(e2-.013)),.85*smoothstep(.0005+pxe,.0005-pxe,abs(e2-.0195)))*min(1.,.0016/pxe);
float kp=smoothstep(.45,.7,n3(vec3(vWp.xz*55.,20.))*.55+n3(vec3(vWp.xz*320.,21.))*.45+.3-wear*.7-thr-smoothstep(.12,.0,fe)*.3);
c=mix(c,c*.5,gl*(1.-kp)*.85);c=mix(c,vec3(.32,.22,.075)*(.75+.5*n3(vWp*420.)),gl*kp);
float sc=0.;for(int i=0;i<3;i++){float a=float(i)*2.1+.4,cs=cos(a),sn=sin(a);vec2 q=mat2(cs,-sn,sn,cs)*vWp.xz;float ln=n3(vec3(q.x*5.,q.y*700.,22.+float(i)));sc=max(sc,smoothstep(.9,.96,ln)*smoothstep(.55,.75,n3(vec3(q*vec2(9.,3.),25.+float(i)))));}
sc*=(.35+.65*smoothstep(.45,.0,abs(dp.y)))*(1.-pe)*fd;c=mix(c,c*1.7+vec3(.02,.018,.012),sc*.7);
float k=texN*desk;diffuseColor.rgb=mix(diffuseColor.rgb,c,k);ehW_=wear*k;ehP_=mix(1.,(.32+.5*wear)*(1.-.6*ink)*(1.-.85*max(wt,pe)),k);ehS_=max(wt,pe)*k;ehG_=gl*kp*k;ehP_=mix(ehP_,1.,ehG_);}
#endif`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.58-.2*ehW_,step(.001,ehW_+1.-ehP_));roughnessFactor=mix(roughnessFactor,.95,ehS_);roughnessFactor=mix(roughnessFactor,.34,ehG_);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.75,ehG_);')
    .replace('#include <opaque_fragment>', 'outgoingLight=totalDiffuse+totalSpecular*ehP_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 안락의자 천(f): 새것처럼 하얗던 천을, 누렇게 바래고 머리·손이 닿던 등받이 윗단과 팔걸이에 때가 앉은 모습으로. 어두운 나무 다리는 그대로
  if (tex === 'f') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float afK_=0.,afD_=1.;').replace('#include <map_fragment>', `#include <map_fragment>
{float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11));float fab=smoothstep(.06,.14,lu);
vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float up=smoothstep(.3,.9,wn_.y);
float grime=clamp(smoothstep(.78,1.0,vWp.y)*.9+up*smoothstep(.5,.72,vWp.y)*.6+smoothstep(.35,.0,vWp.y)*.5,0.,1.)*(.45+.55*n3(vWp*25.));
float stn=smoothstep(.6,.78,n3(vWp*7.+5.)*.7+n3(vWp*40.)*.3);
vec3 c=diffuseColor.rgb*vec3(.84,.74,.58)*(.88+.24*n3(vWp*3.));c=mix(c,c*vec3(.82,.74,.6),stn*.55);
afK_=texN*fab;diffuseColor.rgb=mix(diffuseColor.rgb,c,afK_);afD_=mix(1.,.56*(1.-.5*grime)*(1.-.15*stn),afK_);}`)
    .replace('#include <opaque_fragment>', 'outgoingLight=totalDiffuse*afD_+totalSpecular*mix(1.,afD_,.5)+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 작업실 자루(j): 갓 받은 듯 고르고 밝던 마대를, 바닥에 닿은 아래쪽은 습기와 흙으로 거뭇하게, 윗면에는 먼지, 군데군데 생두 기름이 밴 얼룩과 굵기가 다른 올. 찍힌 글씨는 살짝만 바래게 (지하의 표시 자루는 건드리지 않는다)
  if (tex === 'j') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float jkD_=1.;').replace('#include <map_fragment>', `#include <map_fragment>
{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float up=smoothstep(.35,.9,wn_.y),lu=dot(diffuseColor.rgb,vec3(.3,.59,.11));
float low=smoothstep(.42,.02,vWp.y)*(.55+.45*n3(vWp*9.)),stn=smoothstep(.52,.78,n3(vWp*6.+3.)*.65+n3(vWp*31.)*.35);
float dst=up*smoothstep(.15,.5,vWp.y)*(.45+.55*n3(vWp*23.)),fib=n3(vWp*vec3(150.,38.,150.)),ink=smoothstep(.13,.07,lu)*smoothstep(.55,.8,n3(vWp*45.));
vec3 c=diffuseColor.rgb*vec3(.94,.85,.68)*(.84+.32*fib)*(.9+.2*n3(vWp*2.5));c+=ink*vec3(.035,.028,.018);
c=mix(c,c*vec3(.66,.52,.37),stn*.75);c=mix(c,c*vec3(.50,.42,.33),low*.85);c=mix(c,vec3(.31,.29,.25)*lu*2.1,dst*.5);
diffuseColor.rgb=mix(diffuseColor.rgb,c,texN);jkD_=mix(1.,.76*(1.-.38*low)*(1.-.22*stn),texN);}`)
    .replace('#include <opaque_fragment>', 'outgoingLight=(totalDiffuse+totalSpecular)*jkD_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 지하 배관(u: 녹슨 관, y: 초록 칠 관): 고르게 주황빛이던 녹을 검붉게 삭은 자리와 들뜬 녹 비늘로, 초록 칠은 군데군데 벗겨져 녹이 드러나고, 이음매에서 흘러내린 녹물 줄, 윗면의 먼지, 아랫면에 맺힌 물방울(손전등에 반짝인다)
  // 관의 모양과 색(초록/녹)은 그대로라 관을 따라가기는 전과 같고, 밸브 손잡이와 이름표 둘레(밸브 벽)는 손대지 않는다
  if (tex === 'u' || tex === 'y') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float uD_=1.,uP_=1.,uB_=0.,uR_=0.,uW_=0.;vec3 uN_=vec3(0.);' + (tex === 'y' ? '\n#define PAINT' : '')).replace('#include <map_fragment>', '#include <map_fragment>\n' + PIPE)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+uR_,.05,1.);')
    .replace('#include <lights_physical_fragment>', 'roughnessFactor=mix(roughnessFactor,.08,uB_);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.3),uW_);\n#include <lights_physical_fragment>')
    .replace('#include <opaque_fragment>', '{float ir_=dot(totalDiffuse,vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.03);vec3 V_=normalize(vViewPosition);vec3 nb_=normalize(normal+(viewMatrix*vec4(uN_,0.)).xyz*1.1),nc_=normalize(normal-(viewMatrix*vec4(uN_,0.)).xyz*.8);float hl_=pow(max(dot(nb_,normalize(LA+V_)),0.),90.)+.6*pow(max(dot(nb_,normalize(LB+V_)),0.),90.)+.8*pow(max(dot(nb_,V_),0.),140.),ca_=pow(max(dot(nc_,LA),0.),24.)*.10;outgoingLight=totalDiffuse*uD_*(1.+ca_*uB_)+totalSpecular*uP_+totalEmissiveRadiance+vec3(.95,.97,1.)*hl_*uB_*min(ir_,3.)*.9;}\n#include <opaque_fragment>');
  // 서재 양탄자(l): 새로 찍은 깔개처럼 매끈하던 것을, 털실 결과 비스듬히 볼 때의 보풀 빛, 책상에서 문까지 걸어 다닌 길은 털이 눕고 닳아 바탕 씨실이 비치며, 가장자리와 구석엔 먼지, 묵은 얼룩 몇 점, 긴 가장자리는 올이 풀려 들쭉날쭉하게
  if (tex === 'l') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float rgD_=1.,rgW_=0.;').replace('#include <map_fragment>', '#include <map_fragment>\n' + RUG)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.74,rgW_);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),1.8);vec3 sh_=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.6);diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*.96,sh_*1.18,rim*.55),texN*(1.-rgW_*.5));}')
    .replace('#include <opaque_fragment>', 'outgoingLight=(totalDiffuse+totalSpecular)*rgD_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 서재 마루(h): 양탄자 둘레 바닥에 닿는 옅은 그늘을 둘러 양탄자가 떠 보이지 않게 한다 (양탄자 자리: x -1.37~0.73, z -0.66~0.90)
  if (tex === 'h') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <opaque_fragment>', '{vec2 q_=abs(vWp.xz-vec2(-.32,.12))-vec2(1.05,.78);float d_=length(max(q_,0.))+min(max(q_.x,q_.y),0.);float sh_=smoothstep(.035,.0,d_)*step(0.,d_)*(.75+.25*n3(vWp*40.))*texN;outgoingLight*=1.-.42*sh_;}\n#include <opaque_fragment>');
  // 작업실 바닥(d): 고르게 같은 빛이던 마룻바닥에, 문에서 로스터 앞·작업대·서재 문·찬장으로 오간 길은 닳아 희고 반들거리고, 로스터를 볶던 자리 앞은 가장 많이 닳았다. 벽 밑과 구석엔 먼지, 로스터 둘레엔 날린 은피(생두 껍질) 부스러기
  if (tex === 'd') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float fdR_=0.;float sgD_(vec2 p,vec2 a,vec2 b){vec2 ab=b-a;float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);return length(p-a-ab*t);}').replace('#include <map_fragment>', '#include <map_fragment>\n' + FLOOR_A)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+fdR_,.05,1.);');
  // 서재 책장 먼지(n: 밀리는 책장, i: 옆 책장, z: 책): 새것처럼 깨끗하던 선반 판과 책 윗면에 회색 먼지, 책등과 선반 앞 모서리에는 옅은 먼지 막
  if (tex === 'n' || tex === 'i' || tex === 'z' || tex === 'zs' || tex === 'bt') {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRl_;').replace('#include <project_vertex>', '#include <project_vertex>\nvRl_=mat3(modelMatrix)*transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRl_;uniform float texN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (tex === 'zs' ? SUNF : '') + (tex === 'z' || tex === 'zs' ? DUST('.8', '.15', 'step(vWp.z,-1.55)') : tex === 'bt' ? DUST('.6', '.04', '1.') : DUST('.75', '.15', tex === 'n' ? '1.' : 'step(vWp.x,-.5)*step(vWp.z,-1.6)*step(.05,vWp.y)')));
    // 책: 손전등을 코앞에 대면 흰 책등이 하얗게 타 버리던 것을, 밝은 곳만 부드럽게 눌러 결이 남게
    if (tex === 'z' || tex === 'zs') sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{float lu_=dot(outgoingLight,vec3(.2126,.7152,.0722));if(lu_>.8)outgoingLight*=mix(1.,(.8+1.*(1.-exp(-(lu_-.8))))/lu_,texN);}\n#include <opaque_fragment>');
  }
  // 서재 벽지(b): 고르게 칠한 듯하던 녹색 벽지에, 천장과 창 위에서 스며 내려온 물 얼룩(누런 속, 갈색 테두리, 안쪽의 옅은 테), 폭 53cm 벽지 이음매와 젖은 곳에서 들뜬 이음매, 작은 물집
  // 서재 커튼(cv): 해가 드는 창 쪽 가장자리와, 주름 가운데 창을 향한 면이 바래 먼지빛 분홍갈색이 되었다. 창을 등진 면은 짙은 빨강이 남는다
  // 지하 나무통(br): 나무색으로만 칠해져 있던 테를 녹슨 쇠테로 바꾸고, 테 아래 통널에 녹물이 흘러내린 자국을 남긴다
  if (tex === 'br') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + HOOP);
  // 지하 자루 밑동(sw)과 맨 아래 자루에 찍힌 글씨(sp): 고인 물을 빨아올려 젖은 자리. 글씨도 천과 같은 만큼 어두워져 읽히는 정도는 그대로다
  if (tex === 'sw' || tex === 'sp') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + wets(tex === 'sp'));
  if (tex === 'cv') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + CURT);
  if (tex === 'b') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + WALLP);
  // 작업실 창틀(dw, 창 둘레만): 반들반들 고르던 갈색 칠이, 잘게 금 가고 군데군데 벗겨져 잿빛 맨 나무가 드러난다(창턱과 아래 가로대일수록 심하게). 창살이 만나는 자리의 못머리에서 녹물이 아래로 흘렀다
  // 빗물 얼룩: 유리에 맺힌 물이 흘러내려 고이는 유리 밑 가로대 윗면과 그 아래 창턱에, 마른 물자국 테가 겹겹이 남고 젖었던 자리는 거뭇하게 바랬다. 벗겨진 맨 나무는 잿빛으로 삭았다. 유리 가장자리와 창살 밑 구석엔 검은 곰팡이 점, 가로대 앞면과 창턱 코끝엔 물이 타고 내린 줄, 창살 밑동엔 물을 빨아올린 거뭇한 띠
  if (tex === 'dg') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;').replace('diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);', 'diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);' + DOORL);
  if (tex === 'dw') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float dwR_=0.,dwMo_=0.,dwS_=0.,dwSt_=0.,dwRg_=0.,dwWb_=0.,dwSl_=0.,dwDr_=0.,dwWk_=0.,dwCh_=0.;vec3 dwG_=vec3(0.);').replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAME)
    .replace('diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);', 'diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);{vec3 c_=diffuseColor.rgb;c_=mix(c_,vec3(.15,.142,.128)*dwG_,dwWb_*.9);c_=mix(c_,c_*.55,dwCh_*max(dwSt_,dwWb_));c_=mix(c_,max(c_,vec3(.14,.13,.115)),dwSt_*(1.-dwCh_)*.5);c_=mix(c_,vec3(.27,.25,.21),dwRg_*.8);c_=mix(c_,vec3(.24,.225,.2),dwSl_*.6);c_=mix(c_,max(c_,vec3(.17,.16,.14)),dwDr_*.7);c_=mix(c_,max(c_,vec3(.13,.122,.108)),dwWk_*.6);c_=mix(c_,vec3(.028,.03,.024),dwMo_);diffuseColor.rgb=c_;}' + DOORG)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,dwR_);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=1.-.85*dwS_;material.specularF90*=1.-.85*dwS_;');
  // 작업실 벽돌(a): 새로 회칠한 듯 고르게 희던 북쪽 벽에, 수십 년 볶은 연기가 남긴 그을음. 천장 밑 띠, 로스터 뒤에서 위로 번진 연기 자국, 드럼과 버너 뒤의 짙은 얼룩
  if (tex === 'a') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float sbD_=1.,sbR_=0.;').replace('#include <map_fragment>', '#include <map_fragment>\n' + SOOT)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+sbR_,.05,1.);')
    .replace('#include <opaque_fragment>', 'outgoingLight=(totalDiffuse+totalSpecular)*sbD_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 로스터 쇠붙이(x): 새 물건처럼 하얗게 빛나던 반달 판·냉각판 테두리·젓는 팔을, 드럼 앞판 가운데는 열에 그을려 갈색으로, 콩 나오는 문 아래로는 기름이 흘러내린 줄, 냉각판 둘레는 은겨 먼지와 커피 기름때로. 로스터 둘레 1m 안에만
  if (tex === 'x') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float rxD_=1.,rxP_=1.;').replace('#include <map_fragment>', `#include <map_fragment>
{float rg=step(length(vWp.xz-vec2(.85,-.75)),1.05)*step(vWp.y,2.3)*texN;
vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float tp=smoothstep(.5,.9,wn_.y);
float g=smoothstep(.35,.78,n3(vWp*6.)*.6+n3(vWp*23.)*.4),low=smoothstep(1.02,.62,vWp.y);
float hc=smoothstep(.3,.04,length(vWp.xy-vec2(.92,1.09)))*step(-1.06,vWp.z)*step(vWp.z,-.9);
float an=atan(vWp.x-.775,1.3-vWp.y),ch_=smoothstep(.45,.7,wn_.y)*step(.76,vWp.y)*step(vWp.y,1.)*step(-1.02,vWp.z)*step(vWp.z,-.84)*smoothstep(.34,.06,abs(vWp.x-.775));
float st=ch_*(smoothstep(.55,.8,n3(vec3(an*90.,.5,2.))*.7+n3(vec3(an*260.,.5,5.))*.3)*smoothstep(-.86-.07*n3(vec3(an*30.,1.,4.)),-.99,vWp.z)*.85+.35*(.4+.6*n3(vWp*11.)));
float ch=tp*low*smoothstep(.45,.7,n3(vWp*31.+4.))*(.5+.5*n3(vWp*140.));
vec3 c=diffuseColor.rgb*mix(vec3(1.),vec3(.66,.54,.39),clamp(g*.55+low*.5,0.,1.));c=mix(c,c*vec3(.5,.38,.27),hc*.75);c=mix(c,c*vec3(.42,.32,.22),st*.7);c=mix(c,vec3(.30,.24,.17),ch*.55);
diffuseColor.rgb=mix(diffuseColor.rgb,c,rg);rxD_=mix(1.,(1.-.3*g)*(1.-.35*hc)*(1.-.3*st),rg);rxP_=mix(1.,.72*(1.-.38*g)*(1.-.45*hc)*(1.-.35*st)*(1.-.6*ch)*(1.-.42*low),rg);}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(roughnessFactor+.18*(1.-rxP_),.05,1.),step(rxP_,.999));')
    .replace('#include <opaque_fragment>', 'outgoingLight=totalDiffuse*rxD_+totalSpecular*rxP_+totalEmissiveRadiance;\n#include <opaque_fragment>');
  // 지하 벽(r)·궁륭 천장(q): 같은 벽돌 그림이 고르게 되풀이되던 것을, 자리마다 다른 색, 물 먹은 얼룩, 하얗게 핀 소금기, 등잔 위 그을음으로
  // 석회칠(벽에 남은 회반죽)까지 칠한 뒤에 얹어, 물기와 그을음이 회반죽에도 같이 앉게 한다
  if (tex === 'r' || tex === 'q') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float cwD_=1.,cqW_=0.;').replace('diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);', CELLAR[tex] + 'diffuseColor.rgb=mix(diffuseColor.rgb,edgeCol,wr.g*.8);')
    .replace('#include <opaque_fragment>', 'outgoingLight*=cwD_;\n#include <opaque_fragment>');
  // 궁륭 천장: 아치 꼭대기에서 보(벽돌 아치 사이 쇠 보) 쪽으로 흘러내린 젖은 줄과 그 둘레 소금기, 젖은 곳에 맺힌 물방울
  if (tex === 'q') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + CEIL);
}
// r: 바닥에서 60~90cm까지 물이 스며 어둡고 축축한 띠, 그 윗선에 하얀 소금 자국, 천장 가까이 그을음, 벽돌마다 다른 색
// q: 넓게 번진 물 얼룩(어둡고 살짝 젖은 윤기), 그 사이 하얀 소금꽃, 두 전등 바로 위의 그을음
// 지하 물가(WICK): 물에 잠긴 물건·벽은 탁한 물빛으로 어둡고, 수면 바로 위 몇 cm는 물을 빨아올려 짙고 젖은 띠가 남는다. 띠의 윗선은 자리마다 들쭉날쭉
const WICK = `{float lw=cs.y;if(lw>.02){float dh=vWp.y-lw,wk=.045+.06*n3(vec3((vWp.x+vWp.z)*6.,0.,6.))+.025*n3(vWp*37.);
 float band=smoothstep(wk,wk*.35,dh)*step(-.003,dh)*wtN,sub=smoothstep(.0,-.012,dh)*wtN,dep=clamp(-dh/.14,0.,1.);
 diffuseColor.rgb*=1.-.5*band;roughnessFactor=mix(roughnessFactor,max(.07,roughnessFactor-.45),band);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.64,.5)+vec3(.010,.011,.006),sub*(.3+.4*dep));roughnessFactor=mix(roughnessFactor,max(.2,roughnessFactor-.25),sub*.6);}}
`;
// 지하 벽 물때 줄(r): 예전에 물이 차올랐다 빠진 높이마다 수평으로 곧은 갈색 물때 줄이 남고, 그 바로 위엔 허연 소금기 테, 아래론 얼룩이 옅게 번진다. 물은 평평하니 세 줄 모두 방 어디서나 같은 높이, 군데군데 끊겨 있다.
const CELLAR = {
  r: `{float big=n3(vWp*.7+2.)*.6+n3(vWp*2.3+5.)*.4,dl=.52+.42*n3(vec3((vWp.x+vWp.z)*1.1,0.,4.))+.12*n3(vWp*4.7)+.04*n3(vWp*19.);
float dmp=smoothstep(dl+.05,dl-.1,vWp.y)*(.75+.25*n3(vWp*6.))*texN,tide=smoothstep(.028,.0,abs(vWp.y-dl-.02))*smoothstep(.42,.78,n3(vWp*13.))*(.4+.6*n3(vWp*85.))*texN,soot=smoothstep(1.75,2.3,vWp.y)*(.45+.55*n3(vWp*2.9+9.))*texN;
float ton=mix(1.,.8+.4*big,texN);diffuseColor.rgb*=ton*(1.-.42*dmp)*(1.-.38*soot);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.39,.36),tide*.28);
roughnessFactor=clamp(roughnessFactor-.22*dmp+.1*tide,.1,1.);cwD_=ton*(1.-.28*dmp)*(1.-.3*soot)*(1.+.08*tide);
{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float vf=smoothstep(.5,.25,abs(wn_.y)),sl=vWp.x+vWp.z,fw=fwidth(vWp.y)+.0006,sc=0.,mn=0.,bl=0.;
for(int i=0;i<3;i++){float fi=float(i),H=i==0?.37:i==1?.6:.845,S=i==0?.6:i==1?1.:.5;
 float br=smoothstep(.3,.52,n3(vec3(sl*2.4,fi*7.,2.))*.75+n3(vec3(sl*9.,fi*5.,6.))*.25),th=.013+.016*n3(vec3(sl*14.,fi,8.))+.006*n3(vec3(sl*60.,fi,1.));
 float y=vWp.y-H-.004*(n3(vec3(sl*23.,fi,4.))-.5);
 sc=max(sc,S*br*smoothstep(th+fw,th-fw,abs(y+th*.35))*(.6+.4*n3(vec3(sl*80.,vWp.y*160.,fi))));
 mn=max(mn,S*br*smoothstep(.009+.006*n3(vec3(sl*31.,fi,5.))+fw,.0,abs(y-th*.75-.006))*smoothstep(.4,.78,n3(vec3(sl*38.,vWp.y*70.,fi+3.))*.7+n3(vec3(sl*140.,vWp.y*200.,fi))*.3));
 bl=max(bl,S*(.55+.45*br)*smoothstep(0.,-.003,y)*smoothstep(-.16-.08*n3(vec3(sl*5.,fi,9.)),-.005,y)*(.75+.25*n3(vec3(sl*30.,vWp.y*40.,fi))));}
float fk=vf*texN;diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.46,.4),bl*fk);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.018,.012)*(.7+.6*n3(vWp*40.)),sc*.93*fk);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.385,.35),mn*.5*fk);
roughnessFactor=clamp(roughnessFactor+.12*mn*fk-.06*sc*fk,.1,1.);}}
`,
  q: `{float big=n3(vWp*.8+1.)*.6+n3(vWp*2.6+7.)*.4,ton=.76+.44*big,wf=n3(vWp*1.3+3.)*.7+n3(vWp*5.+1.)*.3,wet=smoothstep(.56,.78,wf),salt=smoothstep(.45,.53,wf)*smoothstep(.6,.53,wf)*smoothstep(.4,.72,n3(vWp*23.+13.))*(.5+.5*n3(vWp*90.)),so=0.;
for(int i=0;i<2;i++){vec2 d=vWp.xz-gLights[i].xz;so=max(so,smoothstep(1.25,.1,length(d*vec2(1.,1.3))));}so*=.6+.4*n3(vWp*4.+2.);
vec3 c=diffuseColor.rgb*ton*(1.-.42*wet)*(1.-.5*so);c=mix(c,vec3(.44,.43,.40),salt*.32);
diffuseColor.rgb=mix(diffuseColor.rgb,c,texN);roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor-.3*wet+.12*salt,.1,1.),texN);cwD_=mix(1.,ton*(1.-.3*wet)*(1.-.5*so),texN);cqW_=wet;}
`,
};

// 지하 배관의 손질 본문(u·y). vb: 밸브 손잡이·이름표 둘레는 빼 둔다
const PIPE = `{float vb=smoothstep(-1.95,-1.70,vWp.x)*smoothstep(1.50,1.25,vWp.x)*smoothstep(.80,1.,vWp.y)*smoothstep(2.15,1.95,vWp.y),ok=texN*(1.-vb);
if(ok>0.){vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float up=smoothstep(.45,.9,wn_.y),dn=smoothstep(.1,-.8,wn_.y);
float big=n3(vWp*3.1+2.)*.6+n3(vWp*11.+7.)*.4,sk=n3(vec3(vWp.x*42.,vWp.y*1.3,vWp.z*42.)),sg=smoothstep(.45,.75,n3(vec3(vWp.x*2.6,vWp.y*.5,vWp.z*2.6)+5.));
float str=smoothstep(.60,.74,sk)*sg*(.55+.45*n3(vWp*vec3(60.,4.,60.))),dust=up*(.5+.5*n3(vWp*9.)),d=1.,sp=1.;
vec3 c=diffuseColor.rgb;
#ifdef PAINT
 float cf=n3(vWp*17.+3.)*.62+n3(vWp*61.)*.28+n3(vWp*190.)*.10,chip=smoothstep(.66,.70,cf+.05*dn),halo=smoothstep(.56,.66,cf)*(1.-chip);
 c*=.9+.2*big;c=mix(c,c*vec3(.80,.66,.50),halo*.75);c=mix(c,vec3(.085,.042,.022)*(.7+.6*n3(vWp*90.)),chip*.92);c=mix(c,c*vec3(.55,.40,.28),str*.65);
 c=mix(c,vec3(.27,.25,.21)*(.6+.4*n3(vWp*40.)),dust*.35);uR_=(.22*chip+.12*halo)*ok;d=(1.-.15*halo)*(1.-.25*str);sp=(1.-.5*chip)*(1.-.3*dust);
#else
 float fc=n3(vWp*46.+1.)*.7+n3(vWp*150.)*.3,ox=smoothstep(.30,.70,big),fl=smoothstep(.60,.66,fc),fr=smoothstep(.52,.60,fc)*(1.-fl);
 float mx_=max(c.r,max(c.g,c.b)),sat=(mx_-min(c.r,min(c.g,c.b)))/max(mx_,.001),pale=smoothstep(.62,.30,sat);
 c=mix(c,c*vec3(.50,.36,.27),pale*(.45+.4*ox));c=mix(c,c*vec3(.62,.46,.34),ox*.45);c=mix(c,c*vec3(1.12,.86,.6),fr*.5);c=mix(c,c*vec3(.42,.30,.21),fl*.75);c=mix(c,c*vec3(.40,.27,.18),str*.8);
 c=mix(c,vec3(.24,.21,.17)*(.6+.4*n3(vWp*40.)),dust*.3);uR_=.1*fl*ok;d=(1.-.35*pale*(.5+.5*ox))*(1.-.2*ox)*(1.-.3*fl)*(1.-.42*str);sp=(1.-.45*ox)*(1.-.3*dust);
#endif
 vec3 q=vWp*48.,qi=floor(q),f=fract(q)-.5;f-=(vec3(h3(qi+1.),h3(qi+2.),h3(qi+3.))-.5)*.5;float R=.18+.2*h3(qi+5.);
 float b=step(1.-(.10+.45*dn),h3(qi+11.))*(1.-up)*smoothstep(R,R*.55,length(f))*smoothstep(.45,.2,length(fwidth(q)));vec3 tg=(f-wn_*dot(f,wn_))/R;
 float fq2=length(fwidth(vWp*20.));if(wn_.y<-.7){vec3 q2=vWp*20.,qj=floor(q2),f2=fract(q2)-.5;f2-=(vec3(h3(qj+4.),h3(qj+6.),h3(qj+8.))-.5)*.4;float R2=.08+.07*h3(qj+9.);
  float hb=step(.45,h3(qj+12.))*smoothstep(R2,R2*.5,length(f2))*smoothstep(-.7,-.92,wn_.y)*smoothstep(.3,.12,fq2);if(hb>b){b=hb;tg=(f2-wn_*dot(f2,wn_))/R2;}}
 float rim=b*(1.-b)*4.;diffuseColor.rgb=mix(diffuseColor.rgb,c,ok);uB_=b*ok;uN_=tg*uB_;uW_=dn*.6*ok;uD_=mix(1.,d*(1.-.05*b)*(1.-.28*rim)*(1.-.12*dn),ok);uP_=mix(1.,mix(sp,1.,b),ok);}}
`;

// 양탄자 손질 본문(l). 그림(uv)에서 가로 2.1m·세로 1.56m. 걸어 다닌 길은 그림에 이미 바랜 자리와 같은 선(책상 앞에서 문 쪽으로)
// 서재 양탄자 닳은 길: 문에서 책상 의자까지, 그리고 책장 쪽으로 갈라지는 두 갈래 길. 발자국 모양으로 겹쳐 닳아 무늬가 뭉개지고 빛이 바래며, 가장 많이 밟힌 자리는 씨실 바탕이 드러난다.
// 문 쪽일수록 신발 먼지가 배어 있고, 의자를 끌어 온 자리엔 다리 자국과 눌린 줄이 남는다.
const RUG = `{vec2 M_=vec2(2.1,1.56),uv=vMapUv,e2=min(uv,1.-uv)*M_;float ed=min(e2.x,e2.y);
float fr=.003+.005*n3(vec3(uv.x*M_.x*90.,1.,2.))+.008*smoothstep(.6,.9,n3(vec3(uv.x*M_.x*7.,3.,1.)))+.018*smoothstep(.10,.0,e2.x)*(.4+.6*n3(vec3(uv*M_*30.,4.)));
if(texN>.5&&e2.y<fr)discard;
vec2 P_=uv*M_,A_=vec2(.117,.847)*M_,B_=vec2(.898,.212)*M_,ab=B_-A_;float tt=clamp(dot(P_-A_,ab)/dot(ab,ab),0.,1.),ds=length(P_-A_-ab*tt)+.09*(n3(vec3(P_*2.2,7.))-.5);
float walk=smoothstep(.34,.04,ds)*(.55+.45*n3(vec3(P_*4.,2.))),fib=n3(vec3(P_*430.,1.))*.6+n3(vec3(P_*1300.,5.))*.4;
float dust=(.45+.55*n3(vec3(P_*2.7,5.)))*(.5+.5*smoothstep(.30,.0,ed))*(1.-.75*walk);
float bare=walk*smoothstep(.64,.80,n3(vec3(P_*11.,3.))*.6+n3(vec3(P_*45.,9.))*.4),wv=.72+.28*step(.45,fract(P_.x*170.))*step(.45,fract(P_.y*170.));
float st=smoothstep(.70,.80,n3(vec3(P_*1.5,11.))*.75+n3(vec3(P_*7.,4.))*.25),bind=smoothstep(.012,.005,ed);
vec3 c=diffuseColor.rgb*(.86+.28*fib);float lu=dot(c,vec3(.3,.59,.11));
c=mix(c,mix(vec3(lu),c,.75)*1.06,walk*.45);c=mix(c,vec3(.15,.12,.085)*wv,bare*.55);c=mix(c,c*vec3(.60,.50,.40),st*.55);
c=mix(c,vec3(.26,.235,.20)*(.8+.4*fib),dust*.22);c*=1.-.32*bind;
vec2 q0=vec2(-.15,1.5),q1=vec2(.45,1.2),q2=vec2(1.05,.85),q3=vec2(1.6,.45),r1=vec2(.35,.78),r2=vec2(.62,-.05);
float bd=9.,ba=0.,bl=0.,cum=0.,bd2=9.,ba2=0.,bl2=0.,cum2=0.;
for(int i=0;i<3;i++){vec2 a=i==0?q0:i==1?q1:q2,b=i==0?q1:i==1?q2:q3,d=b-a;float L=length(d),t=clamp(dot(P_-a,d)/(L*L),0.,1.);vec2 w=P_-a-d*t;float dd=length(w);
 if(dd<bd){bd=dd;ba=cum+t*L;bl=sign(d.x*w.y-d.y*w.x)*dd;}cum+=L;}
for(int i=0;i<2;i++){vec2 a=i==0?q0:r1,b=i==0?r1:r2,d=b-a;float L=length(d),t=clamp(dot(P_-a,d)/(L*L),0.,1.);vec2 w=P_-a-d*t;float dd=length(w);
 if(dd<bd2){bd2=dd;ba2=cum2+t*L;bl2=sign(d.x*w.y-d.y*w.x)*dd;}cum2+=L;}
float fs=0.;
for(int p=0;p<2;p++){float A=p==0?ba:ba2,Lt=p==0?bl:bl2,W=p==0?1.:.6;
 for(int tr=0;tr<3;tr++){float ft=float(tr),ph=ft*.113+float(p)*.05,sp=.34+.02*ft,k0=floor((A-ph)/sp);
  for(int j=-1;j<2;j++){float k=k0+float(j),hk=h3(vec3(k,ft,float(p)+3.)),sd=mod(k,2.)<.5?1.:-1.;
   float fa=ph+(k+.5)*sp+.04*(hk-.5),fl=sd*(.08+.022*ft)+.03*(h3(vec3(k,ft,9.))-.5);
   vec2 e=vec2((A-fa)/.125,(Lt-fl)/.05);fs=max(fs,W*(.5+.5*hk)*exp(-dot(e,e)*1.3));}}}
float bn=smoothstep(.27,.03,bd)+.6*smoothstep(.22,.03,bd2),wr=clamp(max(fs,.42*bn)*(.75+.5*n3(vec3(P_*6.,8.))),0.,1.),de=smoothstep(1.4,0.,min(ba,ba2));
vec3 bz=texture2D(map,vMapUv,4.).rgb*diffuse;float lz=dot(bz,vec3(.3,.59,.11));
vec3 cw=mix(c,bz,.45);cw=mix(cw,vec3(dot(cw,vec3(.3,.59,.11))),.42)*vec3(.98,.95,.9)*(.9+.2*fib);
c=mix(c,cw,wr*.75);c=mix(c,vec3(.1,.085,.066)*(.8+.4*fib),wr*de*.3);float eb=max(smoothstep(.17,.27,bd)*smoothstep(.42,.29,bd),.6*smoothstep(.13,.21,bd2)*smoothstep(.34,.23,bd2))*(.5+.5*n3(vec3(P_*5.,14.)));c*=1.-.2*eb*(.5+.5*de);
float kn=smoothstep(.3,.5,fract(P_.x*95.))*smoothstep(.95,.75,fract(P_.x*95.))*(.55+.45*smoothstep(.2,.5,fract(P_.y*48.+.5*step(.5,fract(P_.x*47.5)))));
float thr=smoothstep(.55,.85,fs*(.7+.6*n3(vec3(P_*9.,12.))))*smoothstep(.42,.66,n3(vec3(P_*22.,6.))*.7+fib*.3);
c=mix(c,mix(vec3(.085,.07,.055),vec3(.3,.265,.21),kn)*(.85+.3*fib),thr*.7);
float dg=0.,dn=0.;for(int i=0;i<2;i++){float ro=i==0?.14:1.02;dg=max(dg,smoothstep(.018,.004,abs(P_.y-ro+.006*(n3(vec3(P_.x*9.,ro,2.))-.5)))*smoothstep(1.26,1.34,P_.x)*smoothstep(1.64,1.58,P_.x)*(.45+.55*n3(vec3(P_.x*38.,ro,3.))));
 vec2 o1=P_-vec2(1.55,ro),o2=P_-vec2(1.38,ro+.016);dn=max(dn,max(smoothstep(.028,.016,length(o1)),.7*smoothstep(.026,.014,length(o2))));}
c=mix(c,c*.58,dg*.55);c*=1.-.42*dn;
diffuseColor.rgb=mix(diffuseColor.rgb,c,texN);rgW_=max(walk,wr)*texN;rgD_=mix(1.,(1.-.25*st)*(1.-.28*bind)*(.94+.1*fib),texN);}
`;

// 작업실 바닥 손질 본문(d). 방은 x -3.2~3.2, z -2.7~2.7. 문(남쪽 x 2.3), 서재 문(동쪽 z 1.2), 로스터(북쪽 가운데, 앞이 z 0 언저리), 작업대(서쪽 벽), 찬장(북동)
const FLOOR_A = `{vec2 p_=vWp.xz;float on_=step(vWp.y,.02)*texN;
if(on_>0.){float wb=.2*(n3(vec3(p_*1.2,1.))-.5);
 float tr=smoothstep(.42,.06,sgD_(p_,vec2(2.3,2.6),vec2(1.0,.8))+wb);tr=max(tr,smoothstep(.45,.06,sgD_(p_,vec2(1.0,.8),vec2(.85,.25))+wb));
 tr=max(tr,smoothstep(.34,.05,sgD_(p_,vec2(1.0,.8),vec2(3.1,1.2))+wb)*.85);tr=max(tr,smoothstep(.36,.05,sgD_(p_,vec2(1.0,.8),vec2(-1.95,.35))+wb)*.8);
 tr=max(tr,smoothstep(.30,.05,sgD_(p_,vec2(.85,.25),vec2(2.6,-.8))+wb)*.7);tr=max(tr,smoothstep(.8,.15,length((p_-vec2(.85,.32))*vec2(1.,1.5))+wb));
 tr*=.68+.32*n3(vec3(p_*4.5,3.));
 float dw=min(3.2-abs(p_.x),2.7-abs(p_.y)),dc=max(3.2-abs(p_.x),2.7-abs(p_.y));float dust=clamp(smoothstep(.42,.0,dw)*.75+smoothstep(.9,.1,dc)*.6,0.,1.)*(.5+.5*n3(vec3(p_*5.,6.)))*(1.-.8*tr);
 float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)),gr=n3(vec3(p_*vec2(3.,60.),2.))*.5+n3(vec3(p_*vec2(60.,3.),4.))*.5;
 vec3 c=diffuseColor.rgb;c=mix(c,mix(vec3(lu),c,.55)*1.38+vec3(.008,.007,.005),tr*.72);
 float grime=tr*(1.-tr)*4.*smoothstep(.55,.75,n3(vec3(p_*22.,8.)));c*=1.-.25*grime;
 c=mix(c,vec3(.27,.25,.22)*(.75+.5*n3(vec3(p_*30.,9.))),dust*.42);
 float ch=smoothstep(1.7,.45,length((p_-vec2(.85,-.2))*vec2(1.,.8)))*.9+smoothstep(.7,.0,dw)*step(p_.y,-1.6)*step(-.6,p_.x)*step(p_.x,2.4)*.6;
 vec2 q=p_*38.,qi=floor(q),f=fract(q)-.5;float a=h3(vec3(qi,1.))*6.283,ra=.12+.16*h3(vec3(qi,2.));f-=(vec2(h3(vec3(qi,3.)),h3(vec3(qi,4.)))-.5)*.5;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;
 ch*=smoothstep(.30,.62,n3(vec3(p_*2.6,12.))*.7+n3(vec3(p_*9.,13.))*.3);ra*=1.+1.2*step(.85,h3(vec3(qi,7.)));
 float fk=step(1.-ch*.85*(1.-.6*tr),h3(vec3(qi,5.)))*smoothstep(1.,.6,length(f/vec2(ra,ra*.6))+.35*(n3(vec3(q*9.,qi.x))-.5));
 float fv=smoothstep(.42,.18,length(fwidth(q)));c=mix(c,vec3(.27,.185,.10)*(.75+.5*h3(vec3(qi,6.))),fk*.8*fv);c=mix(c,vec3(.27,.185,.10),ch*.10*(1.-fv));
 float V_[9];V_[0]=.0562;V_[1]=.1611;V_[2]=.269;V_[3]=.3799;V_[4]=.499;V_[5]=.6133;V_[6]=.7241;V_[7]=.8325;V_[8]=.9434;
 float vf=fract(vMapUv.y),uf=fract(vMapUv.x),sdv=1.,si=0.;
 for(int i=0;i<9;i++){float dv=abs(vf-V_[i]);dv=min(dv,1.-dv);if(dv<sdv){sdv=dv;si=float(i);}}
 float inb=step(.8325,vf)*step(vf,.9434),sdm=min(sdv,mix(1.,abs(uf-.698),inb))*2.,px=max(length(fwidth(p_)),1e-4);
 float gw=.0032*(.65+.7*n3(vec3(p_*3.,17.))),gm=smoothstep(gw+px,gw-px,sdm)*min(1.,2.*gw/px);
 float zn=clamp(smoothstep(.6,.0,dw)*.8+smoothstep(1.1,.2,dc)*.45+.22,0.,1.)*(1.-.75*tr);
 float brk=smoothstep(.3,.6,n3(vec3(p_*6.,21.))*.65+n3(vec3(p_*26.,22.))*.35),fil=gm*zn*brk;
 vec3 lint=vec3(.34,.315,.28)*(.8+.4*n3(vec3(p_*95.,23.)));
 c*=1.-.3*gm*tr;c=mix(c,lint,fil*.7);
 c=mix(c,lint,smoothstep(gw*6.,gw*1.2,sdm)*zn*brk*smoothstep(.35,.0,dw)*.22*min(1.,.004/px));
 float cx=p_.x*38.+si*.37,ce=floor(cx),hl=h3(vec3(ce,si,32.)),cf=abs(fract(cx)-.5-(h3(vec3(ce,si,34.))-.5)*.5)/(.06+.22*hl);
 float fk2=step(1.-ch*.38,h3(vec3(ce,si,31.)))*smoothstep(1.,.6,cf)*smoothstep(gw*(1.2+1.2*hl),gw*.7,sdm)*min(1.,.0025/px);
 c=mix(c,vec3(.44,.32,.19)*(.8+.4*h3(vec3(ce,si,33.))),fk2*.85);
 diffuseColor.rgb=mix(diffuseColor.rgb,c,on_);fdR_=(-.12*tr+.3*dust+.2*fk*fv+.3*fil+.2*fk2)*on_;}}
`;

// 책장 먼지: 위를 향한 면에는 먼지가 두껍게(두께가 고르지 않게, 가까이서는 잔 알갱이와 보풀), 세운 면에는 옅게, 비스듬히 보면 더 희뿌옇게.
// 무늬는 물건 기준 좌표(vRl_)로 그려서 책장이 밀리거나 책을 당겨도 먼지가 따라 움직인다.
// 수수께끼 책도 다른 책과 똑같이 앉힌다: '손때가 고르게 앉았다'는 글과 맞고, 먼지로 따로 눈에 띄는 책이 생기지 않는다
// 서재 책등 바램: 동쪽 창으로 들어온 햇빛에 오래 노출된 책등은 염료가 빠져 빨강은 분홍빛 도는 갈색, 파랑은 잿빛, 초록은 누런빛으로 옅어진다.
// 창에 가까운 쪽(+x)과 윗단일수록 더 바래고, 책마다(그림 칸) 바랜 정도가 다르며, 금박 글씨도 함께 흐려진다. 항구 책(bookc_, C_spine_)은 건드리지 않는다.
const SUNF = `{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float spF=smoothstep(.2,.5,abs(wn_.z))*step(vWp.z,-1.55);
 vec2 id=floor(vMapUv*vec2(16.,4.));float bk=h3(vec3(id*1.7+floor(vWp.x*3.),7.)),bk2=h3(vec3(id,floor(vWp.y*2.2)+3.));
 float ex=smoothstep(-2.6,.4,vWp.x+.45*(vWp.y-1.1))*(.55+.45*smoothstep(.35,1.6,vWp.y));
 float k=clamp(texN*spF*ex*(.1+1.1*smoothstep(.1,.8,bk))*(.8+.4*n3(vec3(vWp.x*9.,vWp.y*2.5,3.)))*(.85+.3*bk2)*(.8+.35*fract(vMapUv.y*4.)),0.,1.);
 vec3 c=diffuseColor.rgb;float lu=dot(c,vec3(.3,.59,.11));vec3 f=mix(c,vec3(lu),.62);
 f=f*vec3(1.14,1.,.72)+vec3(.1,.075,.04)+lu*vec3(.55,.42,.18);
 diffuseColor.rgb=mix(c,f,k);}`;
const DUST = (up, side, gate) => `{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float up_=smoothstep(.55,.92,wn_.y),gt_=${gate};
 vec3 q_=vRl_;float lay=.6+.4*(n3(q_*8.+3.)*.6+n3(q_*27.+1.)*.4);
 float fa_=smoothstep(.25,.8,length(fwidth(q_*260.)));float gr_=mix(n3(q_*260.)*.65+n3(q_*820.)*.35,.5,fa_);
 vec3 ci_=floor(q_*140.);float sp_=step(.965,h3(ci_+7.))*smoothstep(.5,.2,length(fract(q_*140.)-.5))*(1.-fa_)*up_;
 float dk=(up_*${up}+(1.-up_)*step(-.35,wn_.y)*${side})*lay*gt_*texN;
 vec3 V_=normalize(vViewPosition);float rim=pow(1.-clamp(abs(dot(normal,V_)),0.,1.),2.2);
 vec3 dc=vec3(.35,.33,.30)*(.8+.4*gr_);
 diffuseColor.rgb=mix(diffuseColor.rgb,dc,clamp(dk*(.75+.5*gr_)*(1.+rim),0.,.9));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.48,.44),sp_*dk*.8);
 roughnessFactor=mix(roughnessFactor,.96,clamp(dk*1.5,0.,1.));}`;

// 작업실 북쪽 벽 그을음: 볶을 때 새어 나온 연기는 로스터 뒤로 올라가 천장 밑에 고인다.
// 갈색 도는 검댕(커피 연기의 기름 섞인 때)이 위로 갈수록 짙고, 가는 줄처럼 위로 번진다. 칠판 둘레는 천장 띠만 옅게 닿는다
const SOOT = `{vec2 w_=vWp.xy;float on_=texN*step(vWp.z,-2.6);
 float nA=n3(vec3(w_*vec2(1.2,2.4),1.))*.6+n3(vec3(w_*vec2(3.7,6.),3.))*.4;
 float wisp=n3(vec3(w_.x*14.,w_.y*1.6,5.))*.6+n3(vec3(w_.x*37.,w_.y*3.2,7.))*.4;
 float rk=exp(-pow((w_.x-1.)/1.5,2.));
 float cb=smoothstep(1.85+.45*nA,3.05,w_.y)*(.4+.6*rk);
 float x0=.95+.12*sin(w_.y*2.3),wd=.30+.32*max(w_.y-1.1,0.);
 float pl=smoothstep(wd,wd*.15,abs(w_.x-x0))*smoothstep(.85,1.7,w_.y)*(.15+1.15*smoothstep(.25,.75,wisp));
 float bh=exp(-pow((w_.x-.9)/.55,2.)-pow((w_.y-1.)/.42,2.))*.75;
 float so=clamp(max(cb,pl*.95)+bh*(.6+.6*wisp),0.,1.)*(.72+.28*nA)*on_;
 vec3 sc=mix(vec3(.050,.036,.022),vec3(.092,.064,.036),n3(vec3(w_*7.,9.)));
 diffuseColor.rgb=mix(diffuseColor.rgb,sc,so*.78);sbD_=1.-.45*so;sbR_=.08*so;}`;

// 서재 벽지: 물 얼룩은 북동 모서리 천장, 창 위, 문 옆 모서리에서 아래로 스며 내려온 자리. 해도가 걸린 남쪽 벽은 건드리지 않는다
// 이음매는 한쪽 가장자리만 들떠 말려 올라가고(손전등을 비스듬히 대면 그늘이 진다), 젖은 곳일수록 잘 들뜨고 물집이 잡힌다
const WALLP = `{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float ex_=step(abs(wn_.z),abs(wn_.x)),k_=texN;
 float u_=mix(vWp.x,vWp.z,ex_),y_=vWp.y,wid=ex_*2.+step(0.,mix(vWp.z,vWp.x,ex_));
 float st=0.,rim=0.,cen=0.;
 vec4 S[4];S[0]=vec4(0.,1.55,.34,1.9);S[1]=vec4(3.,-1.8,.24,2.2);S[2]=vec4(3.,-.2,.45,2.5);S[3]=vec4(2.,1.95,.2,1.75);
 for(int i=0;i<4;i++){if(abs(S[i].x-wid)>.5)continue;
  float t=max(3.3-y_,0.)/(3.3-S[i].w),wp=S[i].z*(1.-.4*min(t,1.))+.03,du=(u_-S[i].y)/wp,fi=float(i);
  float dn=n3(vec3(u_*4.,y_*4.,fi*7.))*.7+n3(vec3(u_*12.,y_*12.,fi*7.+3.))*.3+(n3(vec3(u_*34.,y_*34.,fi+5.))-.5)*.16;
  float d=sqrt(du*du+t*t*t)+(dn-.45)*.42,fd=max(fwidth(d),.002);
  st=max(st,smoothstep(1.+fd,1.-fd,d));cen=max(cen,smoothstep(.85,.2,d));
  float o1=smoothstep(1.+fd,1.-fd,d)*smoothstep(.8,1.,d),o2=smoothstep(.72+fd,.72-fd,d)*smoothstep(.58,.72,d)*smoothstep(.45,.6,n3(vec3(u_*6.,y_*6.,fi+9.)));
  rim=max(rim,max(o1*o1,.4*o2*o2));}
 float px=max(fwidth(u_),1e-4),sx=(u_+wid*.17+.11)/.53,sf=fract(sx),sd=min(sf,1.-sf)*.53,rs=step(sf,.5),si=floor(sx+.5);
 float ln=smoothstep(px+.0009,.0004,sd)*min(1.,.0025/px);
 float lh=clamp(smoothstep(.58,.8,n3(vec3(si*3.7,y_*1.6,wid*5.)))*(.35+.65*smoothstep(2.3,2.8,y_))+st*.9*smoothstep(.42,.66,n3(vec3(si*2.3,y_*3.,wid))),0.,1.)*step(.9,y_);
 float lw=.035*lh+1e-4,lk=rs*smoothstep(lw,0.,sd)*lh,lip=rs*smoothstep(.0025+px,0.,sd)*lh*min(1.,.0025/px),shd=(1.-rs)*smoothstep(.007*lh+px,0.,sd)*lh;
 vec3 tv=normalize((viewMatrix*vec4(ex_>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),0.)).xyz),tup=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 vec2 q_=vec2(u_,y_)/.07,ci=floor(q_);float r_=h3(vec3(ci,wid+11.));
 vec2 f_=fract(q_)-.5-(vec2(h3(vec3(ci,wid+3.)),h3(vec3(ci,wid+5.)))-.5)*.4;float rr=.16+.2*r_;
 float bu=step(.7,r_)*smoothstep(.15,.5,st)*smoothstep(rr,rr*.55,length(f_))*smoothstep(.04,.012,px*14.);
 normal=normalize(normal+(-tv*lk*.9+(tv*f_.x+tup*f_.y)/rr*bu*.9)*k_);
 vec3 b_=diffuseColor.rgb;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.88,.82,.68),st*.75*k_);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.1+vec3(.018,.016,.01),cen*st*(1.-rim)*.5*k_);
 diffuseColor.rgb=mix(diffuseColor.rgb,b_*vec3(.60,.48,.31),rim*.7*k_);
 diffuseColor.rgb*=1.-(.4*ln+.5*shd)*k_;diffuseColor.rgb=mix(diffuseColor.rgb,b_*vec3(1.3,1.25,1.1),lip*.5*k_);
 roughnessFactor=mix(roughnessFactor,min(1.,roughnessFactor+.1),st*k_);}`;

// 궁륭 천장 젖은 줄·물방울: 아치는 x 방향으로 1.267m마다 되풀이되고(꼭대기 y 2.44, 보 자리 y 2.24), 물은 꼭대기에서 양쪽 보로 흘러내린다
// 물방울은 지름 5~10mm, 멀리서는 점이 깨지지 않게 사라지고, 가까이 손전등을 비추면 하나하나 반짝인다
const CEIL = `{vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp)));float ax=fract((vWp.x+3.8)/1.2667),sp=min(ax,1.-ax),ai=floor((vWp.x+3.8)/1.2667);
 float zq=vWp.z/.23+.35*n3(vec3(vWp.x*3.,vWp.z*2.,4.)),ln=floor(zq),lf=abs(fract(zq)-.5),hh=step(.78,h3(vec3(ln,ai,3.)));
 float s0=.22+.26*h3(vec3(ln,ai,5.)),wd=(.05+.08*h3(vec3(ln,ai,7.)))*(1.+1.*smoothstep(s0,0.,sp))*(.75+.5*n3(vec3(vWp.x*9.,ln,2.)));
 float fz=max(fwidth(zq),.002),run=hh*smoothstep(s0,s0-.06,sp)*(.45+.55*smoothstep(s0,0.,sp))*smoothstep(.3,.55,n3(vec3(vWp.x*6.,ln,8.)))*texN,core=smoothstep(wd+fz,wd*.45,lf),str=run*core;
 float halo=run*smoothstep(wd*2.4+fz,wd*1.1,lf)*(1.-core)*smoothstep(.4,.7,n3(vWp*31.));
 diffuseColor.rgb*=1.-.32*str;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.45,.42),halo*.25);roughnessFactor=mix(roughnessFactor,.3,str*.8);cwD_*=1.-.15*str;
 float wm=clamp(max(cqW_,str)+.15*smoothstep(.12,.0,sp),0.,1.)*texN;
 vec2 q2=vWp.xz*32.,qj=floor(q2),f2=fract(q2)-.5;f2-=(vec2(h3(vec3(qj,4.)),h3(vec3(qj,6.)))-.5)*.4;float R2=.14+.16*h3(vec3(qj,9.));
 float hb=step(1.-.5*wm*smoothstep(.4,.62,n3(vWp*5.+6.)),h3(vec3(qj,12.)))*step(.1,wm)*smoothstep(R2,R2*.5,length(f2))*smoothstep(.45,.15,length(fwidth(q2)));
 vec3 f3=vec3(f2.x,0.,f2.y),tg=(f3-wn_*dot(f3,wn_))/R2;normal=normalize(normal+(viewMatrix*vec4(tg,0.)).xyz*hb*1.1);
 float spt=smoothstep(.4,.05,length(f2/R2-vec2(.28,.22)));diffuseColor.rgb*=1.-.2*hb;roughnessFactor=mix(roughnessFactor,.03,hb);cwD_*=1.-.22*hb+8.*spt*hb;
 vec2 pd=vec2((fract(zq)-.5)*.23,(sp-.035)*1.2667);float pr=.0055+.0025*h3(vec3(ln,ai,8.)),pn=hh*texN*smoothstep(pr,pr*.6,length(pd))*smoothstep(.02,.006,length(fwidth(vWp)));
 vec3 pt=vec3(0.,0.,pd.x/pr)+vec3(sign(ax-.5),0.,0.)*pd.y/pr;normal=normalize(normal+(viewMatrix*vec4(pt-wn_*dot(pt,wn_),0.)).xyz*pn*1.2);roughnessFactor=mix(roughnessFactor,.03,pn);
 cwD_*=1.-.3*pn+10.*pn*smoothstep(.45,.05,length(pd/pr-vec2(.25,.2)));}`;

// 작업실 창틀: 창은 서쪽 벽(x -3.3~-3.0), 유리 z -1.6~0.6 · y 1.05~2.5, 세로 창살 z -1.05 · -0.5 · 0.05, 가로 창살 y 2.05
// 못머리는 창살이 바깥 틀과 만나는 자리와 네 귀퉁이. 녹물은 못머리에서 3~9cm 흘러내리다 옅어진다
// 작업실 문틀 손때: 서재 문과 입구 문의 손잡이 쪽 문틀 안쪽 모서리를, 사람들이 드나들며 잡고 짚어 온 자리.
// 손이 닿는 높이(1.1 m 안팎, 1.45 m 짚는 자리)에 손가락 얼룩이 겹쳐 거무스름하고 기름기로 번들거리며, 모서리 칠은 닳아 속 나무가 비친다. 경첩 쪽은 옅게, 바닥 가까이엔 신발 자국.
const DOORG = `{vec3 P=vWp;float sA=step(3.05,P.x)*step(P.x,3.21)*step(.6,P.z)*step(P.z,.8),sB=step(2.55,P.z)*step(P.z,2.71)*step(1.66,P.x)*step(P.x,1.86),
 sC=step(3.05,P.x)*step(P.x,3.21)*step(1.6,P.z)*step(P.z,1.8),sD=step(2.55,P.z)*step(P.z,2.71)*step(2.74,P.x)*step(P.x,2.92),s=max(max(sA,sB),max(sC,sD))*step(P.y,2.25)*texN;
 if(s>0.){float d=sA*max(.74-P.z,0.)+sB*max(1.8-P.x,0.)+sC*max(P.z-1.66,0.)+sD*max(P.x-2.79,0.),hs=max(sA,sB)+.4*max(sC,sD),t=P.x+P.z;
  float h=exp(-((P.y-1.12)/.25)*((P.y-1.12)/.25))+.45*exp(-((P.y-1.46)/.17)*((P.y-1.46)/.17))+.15*exp(-((P.y-.8)/.2)*((P.y-.8)/.2));
  float dn=d+.018*(n3(vec3(P.y*14.,t*20.,3.))-.5)+.008*(n3(vec3(P.y*60.,t*80.,5.))-.5);
  float sm=smoothstep(.42,.64,n3(vec3(P.y*22.,t*50.,1.))*.6+n3(P*120.)*.4);
  float g=clamp(hs*h*smoothstep(.085,.0,dn)*(.25+.75*sm)*1.2,0.,1.),hz=hs*h*smoothstep(.12,.02,dn)*.5;
  float e=hs*h*smoothstep(.0045,.0,d)*smoothstep(.3,.6,n3(vec3(P.y*40.,t*10.,7.)));
  float k=max(sA,sB)*smoothstep(.22,.04,P.y)*smoothstep(.55,.78,n3(P*vec3(22.,48.,22.)))*smoothstep(.07,.0,d);
  vec3 c=diffuseColor.rgb;c*=1.-.35*hz*s;c=mix(c,c*vec3(.24,.2,.17)+vec3(.003,.0025,.002),g*.9*s);
  c=mix(c,c*1.9+vec3(.035,.024,.014),e*.45*s);c=mix(c,vec3(.02,.018,.016),k*.6*s);diffuseColor.rgb=c;
  roughnessFactor=mix(roughnessFactor,.3,clamp(g*.8+e*.3,0.,1.)*s);}}`;
// 문짝 손때(dg): 손잡이 둘레 손가락 얼룩, 손바닥으로 미는 자리, 문짝 모서리. 나무 문은 거무스름하게, 쇠 문은 기름때와 손에 닳아 반들거리는 자리.
const DOORL = `{vec3 P=vWp;float sW=step(3.15,P.x)*step(P.x,3.26)*step(.7,P.z)*step(P.z,1.7),sS=step(2.6,P.z)*step(P.z,2.76)*step(1.78,P.x)*step(P.x,2.82),s=max(sW,sS)*texN;
 if(s>0.){float u=sW>0.?P.z-.83:P.x-1.91,hy=sW>0.?.965:1.05,ed=sW>0.?P.z-.745:P.x-1.82,t=P.x+P.z;
  vec2 q=vec2(u/(u<0.?.085:.06),(P.y-hy)/.17);float hl=exp(-dot(q,q));
  float pu=exp(-((P.y-hy-.3)/.13)*((P.y-hy-.3)/.13))*smoothstep(.17,.02,ed)*step(0.,ed);
  float eg=smoothstep(.03,.0,ed)*step(-.01,ed)*(exp(-((P.y-1.1)/.35)*((P.y-1.1)/.35)));
  float sm=smoothstep(.42,.64,n3(vec3(P.y*24.,t*48.,2.))*.6+n3(P*130.)*.4);
  float g=clamp((hl*1.1+pu*.8+eg*.8)*(.25+.75*sm)+hl*.35,0.,1.);
  vec3 c=diffuseColor.rgb;c=mix(c,c*(sW>0.?vec3(.26,.21,.17):vec3(.3,.28,.26)),g*.9*s);
  float pol=sS*smoothstep(.55,.15,length(q))*(.5+.5*n3(P*60.));c=mix(c,c*1.6+.02,pol*.5*s);diffuseColor.rgb=c;
  roughnessFactor=mix(roughnessFactor,sW>0.?.32:.22,clamp(g*.7+pol*.5,0.,1.)*s);}}`;
// 지하 계단 이끼: 물가에 가까운 아래 칸일수록 짙다. 디딤판 뒤 구석과 챌판 밑, 양옆 벽 가에 초록빛 검은 이끼가 방석처럼 뭉쳐 자라고,
// 사람이 밟는 가운데 길은 비어 있다. 아래쪽 챌판엔 물이 스며 번들거리는 얇은 물이끼 막이 세로로 흘러내린다.
const STMOSS = `float lw=clamp(1.-sid/9.,0.,1.);lw=.15+.85*lw*lw;
float fzm=fract((vWp.z-2.586)/.25),fym=fract((vWp.y-.205)/.1947),r0=(1.-tr)*step(vWp.y,.2);
float dc=tr>.5?(1.-fzm)*.248:mix(fym*.1947,max(vWp.y-.135,0.),r0),cl=n3(vWp*17.+sid)*.55+n3(vWp.zxy*53.+3.)*.3+n3(vWp.yzx*150.)*.15,c2=n3(vWp*vec3(9.,30.,9.)+7.);
float w1=(.008+.13*smoothstep(.25,.75,cl))*lw*(1.-.85*path)*(1.+.5*r0),w2=(.015+.17*smoothstep(.28,.7,c2*.6+cl*.4))*lw;
float ms=max(smoothstep(w1+.006,w1-.006,dc),smoothstep(w2+.008,w2-.008,side)*(tr*.7+.3+.4*(1.-tr)*smoothstep(.5,0.,fym)));
ms=max(ms,tr*lw*(1.-path)*.8*smoothstep(.8,.86,n3(vWp*38.+sid*3.)))*(.8+.2*smoothstep(.2,.6,n3(vWp.yzx*190.+4.)));ms=clamp(ms*texN,0.,1.);
float mq=n3(vWp*vec3(41.,47.,43.)+3.)*.5+n3(vWp.zxy*113.+9.)*.3+n3(vWp.yzx*260.+1.)*.2;vec3 mc=mix(vec3(.035,.052,.018),vec3(.15,.19,.065),smoothstep(.3,.78,mq))*(.88+.24*n3(vWp.zyx*410.+5.));
c=mix(c,c*vec3(.55,.62,.46),smoothstep(.12,0.,min(dc,side))*lw*.6*texN);c=mix(c,mc,ms*.93);
float af=(1.-tr)*smoothstep(.6,.02,mix(fym,(vWp.y-.135)/.07,r0))*clamp(1.-sid/4.,0.,1.)*smoothstep(.45,.7,n3(vec3(vWp.x*30.,vWp.y*3.,vWp.z*30.))*.75+n3(vWp*80.)*.25)*(1.-ms)*texN;
c=mix(c,c*vec3(.4,.47,.34),af*.6);`;
const FRAME = `{float on_=texN*step(vWp.x,-2.98)*step(.9,vWp.y)*step(vWp.y,2.62)*step(-1.8,vWp.z)*step(vWp.z,.8);
 if(on_>0.){vec3 wn_=normalize(cross(dFdx(vWp),dFdy(vWp))),wN_=normalize((vec4(vNormal,0.)*viewMatrix).xyz);float low=smoothstep(1.3,1.0,vWp.y),top=smoothstep(.5,.9,wN_.y);
 float pn=n3(vWp*24.+3.)*.55+n3(vWp*80.+1.)*.3+n3(vWp*240.)*.15,th=.75-.13*low-.08*top,fp=max(fwidth(pn),.002);
 float chip=smoothstep(th-fp,th+fp,pn),edge=smoothstep(th-.035-fp,th-.008,pn)*(1.-chip);
 vec3 gv=abs(wn_.y)>.5?vec3(vWp.x*26.,vWp.y,vWp.z*3.):vec3(vWp.x*26.,vWp.y*3.,vWp.z*26.);
 vec3 bw=vec3(.125,.112,.096)*(.7+.45*n3(gv+5.)+.15*n3(gv*4.));
 float fw=max(fwidth(vWp.y),fwidth(vWp.z)),ck=smoothstep(.022+fw*8.,.0,abs(n3(vWp*75.+2.)-.5))*(1.-chip)*min(1.,.0015/fw);
 vec3 c=diffuseColor.rgb*(1.-.4*ck);c=mix(c,c*1.2+.01,edge*.4);c=mix(c,bw,chip);
 vec2 P=vWp.zy,N_[10];N_[0]=vec2(-1.05,2.535);N_[1]=vec2(-.5,2.535);N_[2]=vec2(.05,2.535);N_[3]=vec2(-1.64,2.05);N_[4]=vec2(.64,2.05);
 N_[5]=vec2(-1.64,2.535);N_[6]=vec2(.64,2.535);N_[7]=vec2(-1.05,1.025);N_[8]=vec2(-.5,1.025);N_[9]=vec2(.05,1.025);
 float rs=0.,nl=0.,hl=0.,vis=min(1.,.0025/fw)*smoothstep(.55,.35,abs(wN_.y));
 for(int i=0;i<10;i++){vec2 d=P-N_[i];float fi=float(i),ln_=.03+.06*h3(vec3(fi,2.,7.));
  nl=max(nl,smoothstep(.0045,.0028,length(d)));hl=max(hl,smoothstep(.013,.004,length(d)));
  rs=max(rs,smoothstep(.0045+.002*n3(vec3(d.y*60.,fi,1.)),.001,abs(d.x+.002*sin(d.y*70.+fi)))*step(d.y,-.002)*exp(d.y/ln_)*step(-.12,d.y));}
 vec3 rc=vec3(.30,.12,.045)*(.75+.5*n3(vWp*200.));c=mix(c,rc,(rs*.6+hl*(1.-nl)*.3)*vis);c=mix(c,vec3(.07,.045,.03),nl*vis);
 float X=vWp.x,Y=vWp.y,Z=vWp.z,upF=step(.7,wN_.y),frF=step(.7,wN_.x),vtF=step(abs(wN_.y),.3);
 float rT=upF*step(1.055,Y)*step(Y,1.08)*step(X,-3.135),sT=upF*step(1.005,Y)*step(Y,1.03)*step(-3.145,X),tT=upF*step(2.05,Y)*step(Y,2.08)*step(X,-3.2),hs=max(max(rT,sT),tT);
 float mz=min(min(abs(Z+1.64),abs(Z+1.05)),min(min(abs(Z+.5),abs(Z-.05)),abs(Z-.64))),wr=0.,dr=0.,mo=0.;
 if(hs>0.){vec2 P=vec2(Z,X);float fw2=max(fwidth(Z),fwidth(X))+.0005,st=0.,rg=0.;
  if(sT>0.){for(int k=-1;k<2;k++){float ci=floor(Z/.16)+float(k),h1=h3(vec3(ci,3.,1.)),h2=h3(vec3(ci,5.,2.)),h4=h3(vec3(ci,7.,3.));
    vec2 cc=vec2((ci+.2+.6*h1)*.16,-3.075+.05*(h2-.5));float r=.028+.05*h4,d=length((P-cc)*vec2(1.,1.25))+.024*(n3(vec3(P*16.,ci))-.5)+.011*(n3(vec3(P*52.,ci))-.5)+.004*(n3(vec3(P*170.,ci))-.5);
    float on=step(.25,h2);st=max(st,on*smoothstep(r+fw2,r-fw2,d)*(.55+.45*h1));
    rg=max(rg,on*max(smoothstep(.0035+fw2,.0,abs(d-r)),.55*smoothstep(.0025+fw2,.0,abs(d-r*.62-.004*h4))));}}
  float g=X+3.265,E=.03+.02*n3(vec3(Z*18.,1.,4.))+.012*n3(vec3(Z*66.,2.,5.)),tr=max(rT,tT);
  float wb=tr*smoothstep(E+fw2,E-fw2,g);st=max(st,wb);rg=max(rg,tr*smoothstep(.004+fw2,.0,abs(g-E)));
  float sal=tr*smoothstep(.007+fw2,.0,abs(g-E-.007))*(.5+.5*n3(vec3(Z*90.,3.,3.)));
  dwSt_=st*(.7+.3*n3(vec3(P*90.,4.)));dwRg_=rg;dwWb_=wb;dwSl_=sal;wr=max(st*.5,rg*.7);
  mo=tr*smoothstep(.03,.0,g)*smoothstep(.55,.72,n3(vWp*310.))*(.45+.55*n3(vWp*26.))*(.6+.6*smoothstep(.1,.0,mz));}
 float col=smoothstep(.5,.78,n3(vec3(Z*62.,1.,9.)))*(.5+.5*n3(vec3(Z*9.,2.,3.))),L=.012+.03*n3(vec3(Z*27.,4.,5.));
 dr=frF*step(X,-3.12)*step(-3.16,X)*step(1.012,Y)*step(Y,1.07)*col*exp(-max(1.066-Y,0.)/L);
 dr=max(dr,frF*step(-3.03,X)*step(Y,1.025)*smoothstep(.55,.8,n3(vec3(Z*48.,3.,8.)))*exp(-max(1.02-Y,0.)/(.008+.02*n3(vec3(Z*31.,6.,2.)))));
 float wk=vtF*step(X,-3.145)*(step(1.06,Y)*smoothstep(.045+.035*n3(vec3(Z*24.,X*24.,6.)),.0,Y-1.065)+step(2.06,Y)*smoothstep(.03+.02*n3(vec3(Z*24.,X*24.,7.)),.0,Y-2.064)*.7);
 dwDr_=dr;dwWk_=wk;dwCh_=chip;dwG_=vec3(.75+.5*n3(gv*2.+7.));
 mo=max(mo,wk*smoothstep(.025,.0,abs(X+3.258))*smoothstep(.5,.7,n3(vWp*280.+4.)));dwMo_=mo*.85;dwS_=clamp(max(max(wr*1.4,dr),max(wk,mo)),0.,1.);
 diffuseColor.rgb=c;dwR_=max(max(chip,max(rs,hl)*vis*.6),max(wr*1.6,max(dr,wk)*.8));}}`;

// 지하 나무통: 바닥에 선 통(가운데 x -3.353, z -2.122, 몸통 높이 0~0.73). 테는 두 가닥씩 짝을 지어 감겨 있고 그 높이를 직접 재어 적었다
const HOOP = `{vec2 d_=vWp.xz-vec2(-3.353,-2.122);float r_=length(d_),on_=texN*step(vWp.y,.745)*step(.2,r_);
 if(on_>0.){float s_=atan(d_.y,d_.x)*r_,y_=vWp.y,hm=0.,ab=1.;
 vec2 H[6];H[0]=vec2(.0345,.0245);H[1]=vec2(.1025,.0245);H[2]=vec2(.23,.025);H[3]=vec2(.511,.025);H[4]=vec2(.6455,.0245);H[5]=vec2(.7165,.0245);
 float fy=max(fwidth(y_),1e-4),gv=0.;
 for(int i=0;i<6;i++){float c=H[i].x,w=H[i].y,dy=abs(y_-c);hm=max(hm,smoothstep(w+fy,w-fy,dy));gv=max(gv,smoothstep(.0025+fy,.0,dy));float b=c-w-y_;if(b>-.0005)ab=min(ab,max(b,0.));}
 float fn=n3(vec3(s_*30.,y_*30.,3.))*.35+n3(vec3(s_*130.,y_*130.,5.))*.4+n3(vec3(s_*420.,y_*420.,4.))*.25,pt=n3(vec3(s_*520.,y_*520.,8.));
 vec3 ir=vec3(.07,.055,.045)*(.85+.3*pt),rs=vec3(.19,.09,.038)*(.8+.4*n3(vec3(s_*160.,y_*160.,6.)));
 vec3 hc=mix(ir,rs,.35+.65*smoothstep(.35,.68,fn));hc=mix(hc,vec3(.27,.13,.05),.6*smoothstep(.74,.86,fn));hc*=(1.-.35*smoothstep(.3,.12,pt))*(1.-.5*gv);
 float L=.025+.1*n3(vec3(s_*14.,1.,7.))*n3(vec3(s_*40.,2.,8.))*2.,sl=smoothstep(.5,.72,n3(vec3(s_*110.,y_*3.,9.))),st=exp(-ab/L)*(.3+.7*sl)*(1.-hm)*step(ab,.2);
 vec3 c=diffuseColor.rgb;c=mix(c,c*vec3(.5,.34,.22)+vec3(.035,.012,.003),st*.85);c*=1.-.35*smoothstep(.005,.0,ab)*(1.-hm);
 diffuseColor.rgb=mix(c,hc,hm);roughnessFactor=mix(roughnessFactor,mix(.75,.95,smoothstep(.42,.62,fn)),hm);}}`;

// 서재 커튼: 창(유리 z -0.95~0.55)을 사이에 두고 북쪽 폭(z -1.45~-0.95)과 남쪽 폭(z 0.55~1.04)이 걸려 있다. 가장자리 띠, 윗부분, 주름의 창 쪽 면이 바랜다
// 지하 자루의 젖은 밑동: 물(높이 .135)에 잠긴 받침에서 천이 물을 빨아올려 바닥에서 22~30cm 높이까지 짙고 누렇게 젖었다. 젖은 선은 자루 주름을 따라 들쭉날쭉하고,
// 그 끝에는 흙물이 말라붙은 갈색 띠와 허옇게 번진 얼룩이, 그 언저리에는 잿빛 곰팡이 점이 드문드문 핀다. 오래 잠겨 있던 맨 아래는 잿빛 앙금이 앉고, 젖은 곳은 조금 눅눅하게 번들거린다
const wets = decal => `{float on_=texN*step(vWp.y,.5);
 if(on_>0.){vec2 hz=vWp.xz;float y=vWp.y,fy=max(fwidth(y),1e-4);
 float T=.215+.04*n3(vec3(hz*3.,1.))+.02*n3(vec3(hz*9.,y*5.))+.022*pow(n3(vec3(hz*24.,y*3.+2.)),3.)+.006*n3(vec3(hz*70.,y*20.));
 float wet=smoothstep(T+.005+fy,T-.005-fy,y),sil=smoothstep(.19,.12,y)*(.6+.4*n3(vec3(hz*14.,y*30.)));
 float tide=smoothstep(.018+fy,.0,abs(y-T+.006))*(.55+.45*n3(vec3(hz*40.,5.))),salt=smoothstep(.02,.0,abs(y-T-.016))*(.4+.6*n3(vec3(hz*60.,8.)));
 vec3 c=diffuseColor.rgb;c=mix(c,c*vec3(.36,.29,.22)*(.8+.4*n3(vec3(hz*18.+6.,y*18.))),wet*(.84+.16*smoothstep(T-.01,T-.09,y)));
 c=mix(c,c*vec3(.42,.33,.24),tide);c=mix(c,c*1.12+vec3(.01,.01,.009),salt*.5*(1.-wet));c=mix(c,c*.7+vec3(.018,.017,.014),sil*.6);
` + (decal ? '' : ` float ab=y-T,md=step(-.01,ab)*smoothstep(.06,.0,ab)*smoothstep(.84,.93,n3(vWp*150.))*smoothstep(.45,.7,n3(vWp*11.));
 c=mix(c,vec3(.24,.25,.21),md*.45);roughnessFactor=mix(roughnessFactor,.6,wet*.5*on_);
`) + ` diffuseColor.rgb=mix(diffuseColor.rgb,c,on_);}}`;
const CURT = `{vec3 wN_=normalize((vec4(normal,0.)*viewMatrix).xyz);float nz=step(vWp.z,-.2),sg=mix(-1.,1.,nz);
 float dl=max(mix(vWp.z-.55,-.95-vWp.z,nz),0.),face=clamp(wN_.z*sg*1.4,0.,1.);
 float stk=.7+.3*n3(vec3(vWp.z*22.,vWp.y*1.3,3.))+.12*(n3(vec3(vWp.z*60.,vWp.y*6.,5.))-.5);
 float fa=clamp(face*face*(.55+.45*smoothstep(.6,.0,dl))+smoothstep(.32,.0,dl)*.4+smoothstep(1.7,2.75,vWp.y)*.22,0.,1.)*stk*texN;
 vec3 c=diffuseColor.rgb;float lu=dot(c,vec3(.3,.59,.11));
 diffuseColor.rgb=mix(c,lu*vec3(1.25,1.02,.84)*1.6,fa*.72);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.145,.125),smoothstep(1.0,.85,vWp.y)*(.35+.3*n3(vec3(vWp.z*30.,vWp.y*30.,7.)))*texN);}`;

// 판자에 쓰인 나무 그림을 판자 하나하나의 긴 쪽을 따라 다시 붙인다 (원래는 결이 판자를 가로질러 뭉개져 보였다)
// 이어 붙은 점끼리 묶어 판자 하나를 찾고, 그 판자가 가장 길게 뻗은 방향으로 그림의 가로(나뭇결)를 맞춘다. 판자마다 그림 자리를 조금씩 비켜 똑같아 보이지 않게 한다
function regrain(geo, S) {
  const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv; if (!UV || !N || geo.userData.regrain) return; geo.userData.regrain = 1;
  const n = P.count, par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, un = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
  const seen = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4), j = seen.get(k); if (j === undefined) seen.set(k, i); else un(i, j); }
  const idx = geo.index, tri = idx ? idx.count / 3 : n / 3, at = k => idx ? idx.getX(k) : k; for (let t = 0; t < tri; t++) { un(at(3 * t), at(3 * t + 1)); un(at(3 * t + 1), at(3 * t + 2)); }
  const groups = new Map(); for (let i = 0; i < n; i++) { const r = f(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const p = new THREE.Vector3(), nv = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), h = x => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
  let k = 0;
  for (const vs of groups.values()) {
    k++; const c = new THREE.Vector3(); for (const i of vs) c.add(p.fromBufferAttribute(P, i)); c.multiplyScalar(1 / vs.length);
    const M = new Float64Array(9); for (const i of vs) { p.fromBufferAttribute(P, i).sub(c); const a = [p.x, p.y, p.z]; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) M[r * 3 + q] += a[r] * a[q]; }
    const axis = skip => { let v = new THREE.Vector3(.577, .611, .541); for (let it = 0; it < 40; it++) { if (skip) v.addScaledVector(skip, -v.dot(skip)); v = new THREE.Vector3(M[0] * v.x + M[1] * v.y + M[2] * v.z, M[3] * v.x + M[4] * v.y + M[5] * v.z, M[6] * v.x + M[7] * v.y + M[8] * v.z).normalize(); } if (skip) v.addScaledVector(skip, -v.dot(skip)).normalize(); return v; };
    const L = axis(null), L2 = axis(L), ou = h(k * 12.9898), ov = h(k * 78.233);
    for (const i of vs) { p.fromBufferAttribute(P, i); nv.fromBufferAttribute(N, i).normalize(); U.copy(L).addScaledVector(nv, -L.dot(nv)); if (U.length() < .35) U.copy(L2).addScaledVector(nv, -L2.dot(nv)); U.normalize(); V.crossVectors(nv, U).normalize(); UV.setXY(i, p.dot(U) / S + ou, p.dot(V) / S + ov); }
  }
  UV.needsUpdate = true;
}

// 거미줄: 가구 위와 안쪽 모서리에 오래 걸려 있던 거미줄. 세 점에 매달린 얇은 막으로 만들고, 그 위에 실을 그린다
// 가운데로 갈수록 먼지가 앉은 잿빛 막이 두껍고, 바깥으로 뻗은 가는 실은 손전등 빛을 받으면 하얗게 빛난다. 군데군데 찢어져 끊긴 실이 늘어져 있고, 바람에 아주 조금 흔들린다
// 그림의 빨강은 실(1)과 먼지(0)를 가르고, 투명도는 그 자리를 덮은 정도다. 비스듬히 볼수록 실이 겹쳐 보여 더 뿌옇게 한다
function makeWebs(list, touch) {
  const own = [], group = new THREE.Group(), wt = { value: 0 }, UP = new THREE.Vector3(0, 1, 0);
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (const w of list) {
    const A = new THREE.Vector3(...w.a), Bv = new THREE.Vector3(...w.b), Cv = new THREE.Vector3(...w.c);
    const e1 = Bv.clone().sub(A), L1 = e1.length(); e1.normalize();
    const ac = Cv.clone().sub(A), e2 = ac.clone().addScaledVector(e1, -ac.dot(e1)).normalize();
    const p2 = [[0, 0], [L1, 0], [ac.dot(e1), ac.dot(e2)]], minx = Math.min(0, p2[2][0]), ext = Math.max(Math.max(L1, p2[2][0]) - minx, p2[2][1]);
    const S = (w.s || 1024) >> (touch ? 1 : 0), k = S / 1024, R = rng(w.seed);
    const px = ([x, y]) => [(x - minx) / ext * S, (1 - y / ext) * S];
    const V = p2.map(px); let dn = [-UP.dot(e1), UP.dot(e2)]; { const l = Math.hypot(...dn); dn = l > .2 ? [dn[0] / l, dn[1] / l] : [0, 0]; }
    const hb = w.h || [1 / 3, 1 / 3, 1 / 3], H = [V[0][0] * hb[0] + V[1][0] * hb[1] + V[2][0] * hb[2], V[0][1] * hb[0] + V[1][1] * hb[1] + V[2][1] * hb[2]];
    const Rmax = Math.max(...V.map(v => Math.hypot(v[0] - H[0], v[1] - H[1])));
    const per = [0, 1, 2].map(i => Math.hypot(V[(i + 1) % 3][0] - V[i][0], V[(i + 1) % 3][1] - V[i][1])), PT = per[0] + per[1] + per[2];
    const edge = t => { let d = (((t % 1) + 1) % 1) * PT, i = 0; while (i < 2 && d > per[i]) d -= per[i++]; const f = d / per[i], a = V[i], b = V[(i + 1) % 3]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    const holes = Array.from({ length: w.holes ?? 3 }, () => { const r = Math.sqrt(R()) * Rmax * .8, a = R() * 6.283; return [H[0] + Math.cos(a) * r, H[1] + Math.sin(a) * r, (20 + R() * 55) * k]; });
    const inHole = (x, y) => holes.some(([hx, hy, hr]) => (x - hx) ** 2 + (y - hy) ** 2 < hr * hr);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.lineCap = 'round';
    // 표면에 붙은 변(att)은 곧게, 허공에 걸린 변은 실이 처지듯 안쪽으로 휘어 들어간 곡선으로 막을 끝낸다
    const att = w.att || [1, 1, 1], E = [0, 1, 2].map(i => { const a = V[i], b = V[(i + 1) % 3], nx = a[1] - b[1], ny = b[0] - a[0], l = Math.hypot(nx, ny), o = V[(i + 2) % 3], sg = Math.sign((o[0] - a[0]) * nx + (o[1] - a[1]) * ny); return [nx / l * sg, ny / l * sg, a, b, l, att[i] ? 0 : (w.bow ?? .14) * l]; });
    const outline = f => { g.beginPath(); g.moveTo(...V[0]); for (const [nx, ny, a, b, l, bw] of E) { if (!bw) g.lineTo(...b); else g.quadraticCurveTo((a[0] + b[0]) / 2 + nx * 2 * bw * f, (a[1] + b[1]) / 2 + ny * 2 * bw * f, ...b); } g.closePath(); };
    g.save(); outline(1); g.clip();
    // 실 한 가닥: 느슨하게 처지고 조금 구불거린다
    const line = (p, q, sag, wd, al, silk) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / (L || 1), uy = (q[1] - p[1]) / (L || 1), w1 = (R() - .5) * .08 * L, w2 = (R() - .5) * .08 * L, sx = dn[0] * sag * L * 1.3, sy = dn[1] * sag * L * 1.3;
      g.strokeStyle = silk ? `rgba(255,255,255,${al})` : `rgba(0,0,0,${al})`; g.lineWidth = wd * k; g.beginPath(); g.moveTo(...p); g.bezierCurveTo(p[0] + ux * L * .33 - uy * w1 + sx, p[1] + uy * L * .33 + ux * w1 + sy, p[0] + ux * L * .67 - uy * w2 + sx, p[1] + uy * L * .67 + ux * w2 + sy, ...q); g.stroke(); return [(p[0] + q[0]) / 2 + sx * .75, (p[1] + q[1]) / 2 + sy * .75]; };
    const dust = w.dust ?? 1, dense = w.dense ?? 1, sd = w.seed * 17.3;
    // 먼지 앉은 막: 가운데가 두텁고, 구멍이 나 있으며, 실 가닥 결이 보이고, 아래로 처진 주름이 진다 (절반 크기로 만들어 늘려 붙인다)
    { const hv = (x, y) => { const t = Math.sin(x * 127.1 + y * 311.7 + sd) * 43758.5453; return t - Math.floor(t); };
      const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hv(ix, iy), b = hv(ix + 1, iy), c = hv(ix, iy + 1), d = hv(ix + 1, iy + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
      const fbm = (x, y) => .5 * vn(x, y) + .3 * vn(x * 2.1 + 5.2, y * 2.1 + 1.3) + .2 * vn(x * 4.3 + 9.1, y * 4.3 + 7.7);
      const SS = S >> 1, c2 = document.createElement('canvas'); c2.width = c2.height = SS; const g2 = c2.getContext('2d'), im = g2.createImageData(SS, SS), D = im.data;
      for (let py = 0; py < SS; py++) for (let qx = 0; qx < SS; qx++) {
        const x = (qx + .5) * S / SS, y = (py + .5) * S / SS; let e = 1e9, fr = 1;
        for (const [nx, ny, a, b, l, bw] of E) { const d = (x - a[0]) * nx + (y - a[1]) * ny; if (bw) { const t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l))), c = 4 * t * (1 - t) * bw; fr *= Math.min(1, Math.max(0, (d - c) / (.22 * l + 1))) ** .6; } else e = Math.min(e, d); }
        if (fr <= 0 || e < 0) continue;
        const dx = x - H[0], dy = y - H[1], r = Math.hypot(dx, dy) / Rmax, ph = Math.atan2(dy, dx), u = x / S, v = y / S;
        const base = (Math.pow(Math.max(0, 1 - r / .95), 1.3) + .35 * Math.max(0, 1 - e / (22 * k)) * (.4 + .6 * vn(u * 30, v * 30))) * fr;
        const bl = Math.min(1, Math.max(0, (fbm(u * 3.5 + 3, v * 3.5) - .3) / .28)) * (.6 + .6 * vn(u * 9 + 2, v * 9));
        const wr = r + .05 * fbm(u * 6, v * 6), fib = Math.max(Math.pow(vn(wr * 70, ph * 3 + 2), 3), .8 * Math.pow(vn(r * 6 + 4, ph * 45), 4), .6 * Math.pow(vn(u * 160 + 8 * fbm(u * 8, v * 8), v * 12), 3));
        const fo = .7 + .3 * Math.sin((dx * dn[0] + dy * dn[1]) / S * 55 + 7 * fbm(u * 4 + 1, v * 4));
        const al = Math.min(1, base * bl * (.35 + .9 * fib) * fo * 2.4) * .8 * dust * (inHole(x, y) ? .15 : 1);
        const o = (py * SS + qx) * 4; D[o] = 30; D[o + 1] = D[o + 2] = 0; D[o + 3] = al * 255;
      }
      g2.putImageData(im, 0, 0); g.drawImage(c2, 0, 0, S, S); }
    // 엉킨 실: 가운데에서 가장자리로 뻗은 버팀줄과 제멋대로 건너간 실
    const tri = () => { let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; } return [V[0][0] + (V[1][0] - V[0][0]) * a + (V[2][0] - V[0][0]) * b, V[0][1] + (V[1][1] - V[0][1]) * a + (V[2][1] - V[0][1]) * b]; };
    const near = f => { const p = tri(); return [H[0] + (p[0] - H[0]) * f, H[1] + (p[1] - H[1]) * f]; }, strands = [];
    for (let v = 0; v < 3; v++) for (let i = 0, n = 1 + Math.floor(R() * 2); i < n; i++) { const p = near(.4), q = [V[v][0] + (R() - .5) * 6 * k, V[v][1] + (R() - .5) * 6 * k]; line(p, q, .03 + R() * .08, 1 + R() * .5, .3 + R() * .25, true); strands.push([p, q]); }
    for (const [nx, ny, a, b, l, bw] of E) if (bw) for (let i = 0, n = 2 + Math.floor(R() * 3); i < n; i++) { const f = .75 + R() * .6, t0 = R() * .15, t1 = 1 - R() * .15, p = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], q = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]; g.strokeStyle = `rgba(255,255,255,${.35 + R() * .3})`; g.lineWidth = (.8 + R() * .5) * k; g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + q[0]) / 2 + nx * 2 * bw * f * (t1 - t0), (p[1] + q[1]) / 2 + ny * 2 * bw * f * (t1 - t0), ...q); g.stroke(); }
    for (let i = 0, n = 6 + Math.floor(R() * 4); i < n; i++) { const p = near(.35), q = edge(R()); line(p, q, .05 + R() * .12, .8 + R() * .4, .18 + R() * .2, true); strands.push([p, q]); }
    for (let i = 0, n = (18 + R() * 12) * dense; i < n; i++) { const p = near(R() < .6 ? .6 : 1), a = R() * 6.283, L = (.15 + R() * .5) * Rmax, q = [p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L]; if (inHole((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue; line(p, q, .04 + R() * .16, .6 + R() * .5, .14 + R() * .24, true); strands.push([p, q]); }
    for (let i = 0, n = 70 * dust; i < n; i++) { const [p, q] = strands[Math.floor(R() * strands.length)], t = R(); g.fillStyle = `rgba(0,0,0,${.2 + R() * .35})`; g.beginPath(); g.ellipse(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (1 + R() * 3) * k, (1 + R() * 1.5) * k, Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 6.283); g.fill(); }
    g.restore(); g.beginPath(); g.moveTo(...V[0]); g.lineTo(...V[1]); g.lineTo(...V[2]); g.closePath(); g.clip();
    // 먼지 덩이가 맺힌 채 늘어진 끊긴 실 (막 아래 빈 곳까지 늘어진다)
    for (let i = 0, n = w.hang ?? 4; i < n; i++) {
      const p = near(.6), L = (.15 + R() * .3) * Rmax, sx = (R() - .5) * .5, q = [p[0] + (dn[0] + dn[1] * sx) * L, p[1] + (dn[1] - dn[0] * sx) * L], o1 = (R() - .5) * .35 * L, o2 = (R() - .5) * .35 * L;
      const c = [(p[0] + q[0]) / 2 + dn[1] * o1, (p[1] + q[1]) / 2 - dn[0] * o1];
      g.strokeStyle = `rgba(255,255,255,${.3 + R() * .2})`; g.lineWidth = (.8 + R() * .4) * k; g.beginPath(); g.moveTo(...p); g.bezierCurveTo(p[0] * .67 + q[0] * .33 + dn[1] * o1, p[1] * .67 + q[1] * .33 - dn[0] * o1, p[0] * .33 + q[0] * .67 + dn[1] * o2, p[1] * .33 + q[1] * .67 - dn[0] * o2, ...q); g.stroke();
      for (let j = 0; j < 5; j++) { const t = R(), x = (1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * c[0] + t * t * q[0], y = (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * c[1] + t * t * q[1]; g.fillStyle = `rgba(0,0,0,${.35 + R() * .3})`; g.beginPath(); g.ellipse(x, y, (1 + R() * 2) * k, (1.5 + R() * 3) * k, Math.atan2(dn[1], dn[0]), 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.ellipse(q[0], q[1], (2 + R() * 3) * k, (3 + R() * 4) * k, Math.atan2(dn[1], dn[0]), 0, 6.283); g.fill();
    }
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; own.push(tex);
    // 막: 세 점 사이를 잘게 나누고, 가운데를 모서리 쪽이나 아래로 늘어뜨린다
    const N = 12, pos = [], uv = [], sw = [], idx = [], id = (i, j) => i * (N + 1) - (i * (i - 1)) / 2 + j, cen = A.clone().add(Bv).add(Cv).divideScalar(3);
    const pull = w.to ? new THREE.Vector3(...w.to).sub(cen).normalize() : UP.clone().negate();
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const l1 = i / N, l2 = j / N, l0 = 1 - l1 - l2, b = 27 * l0 * l1 * l2, P = A.clone().addScaledVector(Bv.clone().sub(A), l1).addScaledVector(Cv.clone().sub(A), l2);
      const lx = L1 * l1 + p2[2][0] * l2, ly = p2[2][1] * l2; P.addScaledVector(pull, (w.pl ?? .03) * b); pos.push(P.x, P.y, P.z); uv.push((lx - minx) / ext, ly / ext); sw.push(b);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { idx.push(id(i, j), id(i + 1, j), id(i, j + 1)); if (j < N - i - 1) idx.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('sw', new THREE.Float32BufferAttribute(sw, 1)); geo.setIndex(idx); geo.computeVertexNormals(); own.push(geo);
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .8, metalness: 0, envMapIntensity: w.env ?? .7 }); own.push(m);
    m.onBeforeCompile = sh => {
      sh.uniforms.texN = TEXN; sh.uniforms.wt = wt;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sw;uniform float wt;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=normal*sw*(.004*sin(wt*1.3+position.x*9.+position.z*7.)+.0025*sin(wt*2.9+position.y*13.));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float texN;float wS_=0.;').replace('#include <map_fragment>', `vec4 w_=texture2D(map,vMapUv);wS_=w_.r;diffuseColor.rgb=mix(vec3(.36,.34,.31),vec3(.8,.79,.76),wS_);
float nv_=abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.a=clamp(1.-pow(max(1.-w_.a,0.),1./max(nv_,.2)),0.,.95)*texN;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,.45,wS_);');
    };
    m.customProgramCacheKey = () => 'web';
    const o = new THREE.Mesh(geo, m); o.renderOrder = 2; o.receiveShadow = true; o.name = 'cobweb'; group.add(o);
  }
  return { group, wt, own };
}
