// 仮面の夜会 3D：画面・操作・対戦（ホストが logic.js で試合を進め、ほかの人は入力を送って映すだけ）
(() => {
'use strict';
const $ = id => document.getElementById(id);
const ROLE = {
  gourmand: { name: '食いしん坊', goal: '料理のテーブルの前でスペースを長押しして食べる。食べすぎると目立つ', verb: '食べる' },
  thief: { name: '怪盗', goal: '宝物室・音楽室・ガレージにあるお宝の前で、スペースを長押しして盗む', verb: '盗む' },
  vandal: { name: '落書き魔', goal: '肖像画の前でスペースを長押しして落書きする', verb: '落書きする' },
  paparazzi: { name: 'パパラッチ', goal: '悪さの現場にカメラを向けて、スペースで撮る', verb: '撮る' },
  butler: { name: '執事', goal: '悪さをする客を捕まえる。手を挙げた客には飲み物を配る', verb: '捕まえる' }
};
const CARD = {
  gourmand: '汚く食べまくる。食べるほど太って、げっぷが出る', thief: 'お宝をマントにしまう。大きい物ほど点が高い', vandal: '肖像画にヒゲを描き足す',
  paparazzi: '悪さをしている客を撮る', butler: '悪さをする客を捕まえる。人ちがいは減点'
};
function cardKeys(r) {
  const act = { gourmand: ['スペース長押し', '食べる'], thief: ['スペース長押し', '盗む'], vandal: ['スペース長押し', '落書き'], paparazzi: ['スペース', '撮る'], butler: ['スペース', '捕まえる'] }[r];
  const rows = [['WASD', '移動'], ['マウス', '見回す'], act, ['Shift', '走る（目立つ）']]; if (r !== 'butler') rows.push(['E', 'でかい声で人を呼ぶ']);
  return rows.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('');
}
const SLOT_ROLE = ['gourmand', 'thief', 'vandal', 'paparazzi', 'butler', 'butler'];
const ACT = { '': 0, nibble: 1, view: 2, chat: 3, gulp: 4, gulp2: 5, steal: 6, deface: 7, serve: 8, look: 9 };
const PX = 40; // 1 マス = 1 m
const mul32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const settings = { vol: 60, sens: 100, stream: false };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

// ---------- アイコン（手書きの SVG） ----------
const ICON = {
  mask: '<svg viewBox="0 0 64 40"><path d="M4 9 Q32 1 60 9 Q61 29 44 33 Q36 34 32 27 Q28 34 20 33 Q3 29 4 9Z" fill="#1a0d12" stroke="#ffc93a" stroke-width="3"/><path d="M12 17 Q19 11 26 17 Q19 21 12 17Z M38 17 Q45 11 52 17 Q45 21 38 17Z" fill="#fff8ec"/></svg>',
  masklogo: '<svg viewBox="0 0 130 74"><path d="M116 16 Q134 -6 126 32" fill="#e8433c" stroke="#1a0d12" stroke-width="5" stroke-linejoin="round"/><path d="M8 16 Q62 0 116 16 Q120 58 86 64 Q70 66 62 50 Q54 66 38 64 Q4 58 8 16Z" fill="#1a0d12" stroke="#ffc93a" stroke-width="5" stroke-linejoin="round"/><path d="M22 34 Q37 20 52 34 Q37 43 22 34Z M72 34 Q87 20 102 34 Q87 43 72 34Z" fill="#fff8ec"/><path d="M24 30 Q37 25 50 30 M74 30 Q87 25 100 30" fill="none" stroke="#1a0d12" stroke-width="3" stroke-linecap="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="#1a0d12" d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm9 4.6v-2.2l-2.3-.6a7 7 0 00-.7-1.6l1.2-2-1.6-1.6-2 1.2a7 7 0 00-1.6-.7L13.1 3h-2.2l-.6 2.3a7 7 0 00-1.6.7l-2-1.2-1.6 1.6 1.2 2a7 7 0 00-.7 1.6L3 10.9v2.2l2.3.6c.2.6.4 1.1.7 1.6l-1.2 2 1.6 1.6 2-1.2c.5.3 1 .5 1.6.7l.6 2.3h2.2l.6-2.3c.6-.2 1.1-.4 1.6-.7l2 1.2 1.6-1.6-1.2-2c.3-.5.5-1 .7-1.6z"/></svg>',
  gourmand: '<svg viewBox="0 0 64 64"><path d="M40 6c11 0 18 9 15 19-2 10-13 15-21 12L22 49a7 7 0 11-9-8l12-12C22 21 29 6 40 6z" fill="#d9813a" stroke="#1a0d12" stroke-width="4" stroke-linejoin="round"/><path d="M38 14c5 0 9 3 9 8" fill="none" stroke="#f3b36b" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="52" r="6" fill="#fff8ec" stroke="#1a0d12" stroke-width="4"/></svg>',
  thief: '<svg viewBox="0 0 64 64"><path d="M12 24 L23 10 H41 L52 24 L32 56Z" fill="#6fe0ff" stroke="#1a0d12" stroke-width="4" stroke-linejoin="round"/><path d="M12 24H52M23 10L32 24L41 10M22 24L32 56L42 24" fill="none" stroke="#1a0d12" stroke-width="3" stroke-linejoin="round"/><path d="M26 14l-3 6" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
  vandal: '<svg viewBox="0 0 64 64"><path d="M42 4l14 14-26 26H16V30z" fill="#ffc93a" stroke="#1a0d12" stroke-width="4" stroke-linejoin="round"/><path d="M16 30l14 14" stroke="#1a0d12" stroke-width="4"/><path d="M4 50c6 8 15 6 21 0 2-2 5-2 7 0 6 6 15 8 21 0-2 9-13 13-21 7-2-2-5-2-7 0-8 6-19 2-21-7z" fill="#1a0d12"/></svg>',
  paparazzi: '<svg viewBox="0 0 64 64"><path d="M22 18l4-8h12l4 8" fill="#4a4550" stroke="#1a0d12" stroke-width="4" stroke-linejoin="round"/><rect x="5" y="18" width="54" height="36" rx="7" fill="#4a4550" stroke="#1a0d12" stroke-width="4"/><circle cx="32" cy="36" r="12" fill="#9fd3ff" stroke="#1a0d12" stroke-width="4"/><circle cx="28" cy="32" r="3" fill="#fff"/><rect x="46" y="23" width="8" height="5" rx="1" fill="#ffc93a"/></svg>',
  butler: '<svg viewBox="0 0 64 64"><path d="M11 44a21 21 0 0142 0z" fill="#ffc93a" stroke="#1a0d12" stroke-width="4" stroke-linejoin="round"/><path d="M20 36a13 13 0 018-9" fill="none" stroke="#fff3c0" stroke-width="4" stroke-linecap="round"/><rect x="5" y="44" width="54" height="9" rx="3" fill="#c9a043" stroke="#1a0d12" stroke-width="4"/><circle cx="32" cy="19" r="5" fill="#1a0d12"/></svg>'
};
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICON[el.dataset.icon] || ''; });

// ---------- 音（試作用の合成音） ----------
let AC = null, master = null;
function initAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = settings.vol / 100 * 0.8; master.connect(AC.destination); } catch (e) { AC = null; } }
function noise(dur, f, q, vol, type) { if (!AC) return; const t = AC.currentTime; const b = AC.createBuffer(1, Math.ceil(AC.sampleRate * dur), AC.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = AC.createBufferSource(); s.buffer = b; const fl = AC.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f * (0.9 + Math.random() * 0.2); fl.Q.value = q; const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); }
function tone(f0, f1, dur, vol, type) { if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
const SFX = {
  bite: () => { noise(0.12, 380 + Math.random() * 200, 3, 0.55); noise(0.08, 1400, 4, 0.25); tone(140, 90, 0.1, 0.12, 'sawtooth'); if (Math.random() < .35) setTimeout(() => { noise(0.35, 2200, 6, 0.18, 'bandpass'); tone(900, 300, .3, .05, 'sine'); }, 90); },
  burp: v => { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(70, t + .9); lfo.frequency.value = 28; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency); const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.6 * v, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 1.0); o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 1.05); lfo.stop(t + 1.05); noise(.9, 300, 1, .25 * v); },
  scream: v => { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1150, t + .25); o.frequency.exponentialRampToValueAtTime(780, t + 1.1); lfo.frequency.value = 7; lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency); const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.2; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5 * v, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + 1.2); o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 1.25); lfo.stop(t + 1.25); noise(1.1, 2500, 1, .2 * v); },
  bonk: v => { tone(320, 90, .18, .3 * v, 'square'); noise(.12, 800, 2, .3 * v); },
  steal: () => { noise(0.35, 2500, 0.8, 0.25, 'highpass'); tone(500, 1400, 0.25, 0.12); },
  deface: () => noise(0.25, 3000, 3, 0.2),
  photo: v => { noise(0.06, 5000, 0.5, 0.5 * (v || 1), 'highpass'); tone(1800, 900, 0.12, 0.1 * (v || 1), 'square'); },
  caught: () => { tone(1300, 1250, 0.25, 0.18, 'square'); setTimeout(() => tone(1300, 1250, 0.35, 0.18, 'square'), 180); setTimeout(() => tone(400, 90, 0.6, 0.2, 'sawtooth'), 420); },
  boing: (sz, v) => { const k = 1 / Math.pow(sz || 1, .45); tone(150 * k, 420 * k, 0.28, 0.22 * (v || 1), 'sine'); tone(300 * k, 160 * k, 0.18, 0.08 * (v || 1), 'triangle'); },
  whoosh: () => { noise(0.5, 900, .6, .35); tone(600, 120, .5, .1, 'sine'); },
  good: () => tone(660, 990, 0.18, 0.12),
  bad: () => tone(300, 160, 0.3, 0.15, 'sawtooth'),
  tick: () => tone(1000, 1000, 0.05, 0.08, 'square'),
  crash: v => { noise(0.5, 3500, 0.7, 0.7 * v, 'highpass'); noise(0.25, 1200, 1.5, 0.5 * v); tone(2400, 1800, 0.2, 0.08 * v, 'sine'); }
};

// ---------- 3D の準備 ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0812);
scene.fog = new THREE.Fog(0x0d0812, 11, 28);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
scene.add(new THREE.HemisphereLight(0x9a8cc8, 0x1a0c14, 0.5));
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function canvasTex(w, h, draw, rx, ry) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rx) t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const FLOOR_DRAW = {
  hall: (g, w, h) => { g.fillStyle = '#7a1f2a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a3313e'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#c99a3c'; for (const [x, y] of [[w / 2, h / 2]]) { g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 22, y); g.lineTo(x, y + 22); g.lineTo(x - 22, y); g.fill(); } },
  gallery: (g, w, h) => { g.fillStyle = '#1f4434'; g.fillRect(0, 0, w, h); g.fillStyle = '#285842'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); },
  vault: (g, w, h) => { g.fillStyle = '#d7d3cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9a39a'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(120,110,100,.25)'; g.beginPath(); g.moveTo(10, 30); g.bezierCurveTo(60, 10, 80, 90, 120, 70); g.stroke(); },
  music: (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8a5a32' : '#7a4c28'; g.fillRect(0, i * h / 8, w, h / 8); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect((i * 53) % w, i * h / 8, 3, h / 8); } },
  salon: (g, w, h) => { g.fillStyle = '#5a2a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#6d3459'; for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) g.fillRect(x, y, 10, 10); },
  garage: (g, w, h) => { g.fillStyle = '#5c5d61'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } },
  entrance: (g, w, h) => { g.fillStyle = '#efe8da'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2324'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); }
};
const FLOOR_REP = { hall: 2, gallery: 2, vault: 2, music: 1, salon: 1, garage: 4, entrance: 1 };
const wallTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#7d2f35'; g.fillRect(0, 0, w, h); g.fillStyle = '#8c3a40'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h * 0.62); g.fillStyle = '#4b2c1d'; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = '#5e3a26'; g.fillRect(8, h * 0.66, w / 2 - 14, h * 0.3); g.fillRect(w / 2 + 6, h * 0.66, w / 2 - 14, h * 0.3); g.fillStyle = '#c59a4a'; g.fillRect(0, h * 0.6, w, 6); });
const M = {
  wall: new THREE.MeshLambertMaterial({ map: wallTex }),
  wallTop: new THREE.MeshLambertMaterial({ color: 0x2a1a14 }),
  cloth: new THREE.MeshLambertMaterial({ color: 0xf6efe2 }), gold: new THREE.MeshLambertMaterial({ color: 0xc9a043 }),
  plate: new THREE.MeshLambertMaterial({ color: 0xd9dbe0 }), dark: new THREE.MeshLambertMaterial({ color: 0x15111a }),
  ped: new THREE.MeshLambertMaterial({ color: 0xbdb7ad }), glass: new THREE.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: .75 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false })
};
const FOODC = [0xd66a3a, 0xe3c15a, 0x8fbf5a, 0xc84a5a, 0xe89a6a];

// ---------- 屋敷を組み立てる ----------
let world = null;
function buildWorld(L) {
  if (world) scene.remove(world.root);
  const root = new THREE.Group(); scene.add(root);
  const W = { root, portraits: [], items: [], platters: [] };
  for (const r of L.ROOMS) {
    const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, rep = FLOOR_REP[r.id];
    const t = canvasTex(256, 256, FLOOR_DRAW[r.id], w / rep / 2, h / rep / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(r.x0 + w / 2, 0, r.y0 + h / 2); root.add(m);
    const light = new THREE.PointLight(r.id === 'garage' ? 0xbfd0ff : r.id === 'vault' ? 0xcfe0ff : r.id === 'gallery' ? 0xb8ffd8 : 0xffc27a, r.id === 'hall' ? 1.15 : .9, r.id === 'hall' ? 20 : 15, 1.8);
    light.position.set(r.x0 + w / 2, 2.8, r.y0 + h / 2); root.add(light);
    // 部屋のすみに怪しい色の明かり
    if (w > 8) for (const [cx, cz, col] of [[r.x0 + 1.5, r.y0 + 1.5, 0x8a3cff], [r.x1 - .5, r.y1 - .5, 0xff2d6a]]) { const a = new THREE.PointLight(col, .9, 9, 2); a.position.set(cx, 2.2, cz); root.add(a); }
    const chand = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe3a8 })); chand.position.copy(light.position).y = 3.0; root.add(chand);
  }
  // 扉のところの床
  for (const d of L.DOORS) { const w = d[2] - d[0] + 1, h = d[3] - d[1] + 1; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color: 0x3b2418 })); m.rotation.x = -Math.PI / 2; m.position.set(d[0] + w / 2, 0.002, d[1] + h / 2); root.add(m); }
  // 壁（床に面しているマスだけ）
  const wallCells = [];
  for (let y = 0; y < L.ROWS; y++) for (let x = 0; x < L.COLS; x++) { if (L.cell(x, y) !== 1) continue; let n = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (L.cell(x + dx, y + dy) !== 1 && x + dx >= 0 && y + dy >= 0 && x + dx < L.COLS && y + dy < L.ROWS) n = true; if (n) wallCells.push([x, y]); }
  const WH = 3.2;
  const wg = new THREE.BoxGeometry(1, WH, 1);
  const walls = new THREE.InstancedMesh(wg, [M.wall, M.wall, M.wallTop, M.wallTop, M.wall, M.wall], wallCells.length);
  const mtx = new THREE.Matrix4();
  wallCells.forEach(([x, y], i) => { mtx.makeTranslation(x + .5, WH / 2, y + .5); walls.setMatrixAt(i, mtx); });
  root.add(walls);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(L.COLS, L.ROWS), new THREE.MeshLambertMaterial({ color: 0x1b1013 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(L.COLS / 2, WH, L.ROWS / 2); root.add(ceil);
  // 立ち飲みテーブル
  for (const p of L.platters) {
    const g = new THREE.Group(); g.position.set(p.x / PX, 0, p.y / PX);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .2, 1.05, 10), M.gold); pole.position.y = .52; g.add(pole);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .06, 20), M.cloth); top.position.y = 1.07; g.add(top);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.56, .5, .3, 20, 1, true), M.cloth); skirt.position.y = .92; g.add(skirt);
    const fg = new THREE.Group(); g.add(fg);
    for (const [ox, oz, f] of [[-.2, -.1, p.food], [.2, .15, p.food2]]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.17, .14, .03, 14), M.plate); pl.position.set(ox, 1.115, oz); g.add(pl); for (let k = 0; k < 4; k++) { const fd = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshLambertMaterial({ color: FOODC[(f + k) % 5] })); fd.position.set(ox + (k - 1.5) * .06, 1.17 + (k % 2) * .04, oz + (k % 2) * .05); fg.add(fd); } }
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(.035, .025, .16, 8), M.glass); gl.position.set(0, 1.18, -.3); g.add(gl);
    fg.visible = p.left > 0; root.add(g); W.platters.push({ g, food: fg });
  }
  // 肖像画
  for (const p of L.portraits) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.12), new THREE.MeshLambertMaterial({ map: tex }));
    const z = p.wall < 0 ? Math.floor(p.y / PX) + 0.02 : Math.ceil(p.y / PX) - 0.02;
    m.position.set(p.x / PX, 1.85, z); if (p.wall > 0) m.rotation.y = Math.PI; root.add(m);
    const o = { p, cv, tex, mesh: m, shown: -1 }; drawPortrait(o, 0); W.portraits.push(o);
  }
  // お宝
  W.root = root; world = W;
  for (const it of L.items) makeItem(it);
  finishWorld();
}
function makeItem(it) {
  const root = world.root;
  {
    const g = new THREE.Group(); g.position.set(it.x / PX, 0, it.y / PX);
    if (it.kind === 'jewel' || it.kind === 'vase' || it.kind === 'statue') { const s = it.w / PX * .8; const ped = new THREE.Mesh(new THREE.BoxGeometry(s, 1, s), M.ped); ped.position.y = .5; g.add(ped); }
    const top = new THREE.Group(); g.add(top);
    if (it.kind === 'jewel') { const j = new THREE.Mesh(new THREE.OctahedronGeometry(.18), new THREE.MeshLambertMaterial({ color: 0x6fe0ff, emissive: 0x15566a })); j.position.y = 1.25; top.add(j); top.userData.spin = j; }
    if (it.kind === 'vase') { const pts = [[0, 0], [.14, 0], [.2, .12], [.17, .3], [.08, .42], [.1, .5]].map(a => new THREE.Vector2(a[0], a[1])); const v = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshLambertMaterial({ color: 0xeef2f8 })); v.position.y = 1; top.add(v); const b = new THREE.Mesh(new THREE.CylinderGeometry(.205, .2, .06, 18), new THREE.MeshLambertMaterial({ color: 0x2f5fa8 })); b.position.y = 1.18; top.add(b); }
    if (it.kind === 'statue') { const br = new THREE.MeshLambertMaterial({ color: 0xa5713a }); const b = new THREE.Mesh(new THREE.CylinderGeometry(.25, .32, .7, 12), br); b.position.y = 1.35; top.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(.22, 14, 10), br); h.position.y = 1.9; top.add(h); }
    if (it.kind === 'piano') { const p = new THREE.Mesh(new THREE.BoxGeometry(it.w / PX * .9, .9, it.h / PX * .85), M.dark); p.position.y = .45; top.add(p); const lid = new THREE.Mesh(new THREE.BoxGeometry(it.w / PX * .9, .04, it.h / PX * .85), M.dark); lid.position.set(0, 1.3, -.2); lid.rotation.x = -.5; top.add(lid); const k = new THREE.Mesh(new THREE.BoxGeometry(it.w / PX * .8, .05, .25), new THREE.MeshLambertMaterial({ color: 0xf4f1ea })); k.position.set(0, .92, it.h / PX * .42); top.add(k); }
    if (it.kind === 'car') { const red = new THREE.MeshLambertMaterial({ color: 0xc0222c }); const L2 = it.w / PX * .92, Wd = it.h / PX * .6; const body = new THREE.Mesh(new THREE.BoxGeometry(L2, .55, Wd), red); body.position.y = .5; top.add(body); const cab = new THREE.Mesh(new THREE.BoxGeometry(L2 * .5, .45, Wd * .9), new THREE.MeshLambertMaterial({ color: 0x1d2733 })); cab.position.set(-.1, 1.0, 0); top.add(cab); const wm = new THREE.MeshLambertMaterial({ color: 0x111111 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .22, 14), wm); wh.rotation.x = Math.PI / 2; wh.position.set(sx * L2 * .32, .3, sz * Wd * .5); top.add(wh); } }
    root.add(g); const o = { id: it.id, it, g, top }; world.items.push(o); return o;
  }
}
function finishWorld() {
  markMeshes.clear(); stains.length = 0; applyProps();
}
// 壁のスプレー落書き（4種類）
const SPRAY = ['#ff3da8', '#9dff3d', '#ffe23d', '#3de8ff'];
const sprayTex = [0, 1, 2, 3].map(k => canvasTex(128, 128, (g, w, h) => {
  g.strokeStyle = SPRAY[k]; g.fillStyle = SPRAY[k]; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = SPRAY[k]; g.shadowBlur = 6;
  if (k === 0) { g.beginPath(); g.moveTo(14, 70); g.quadraticCurveTo(40, 100, 62, 66); g.quadraticCurveTo(86, 100, 114, 70); g.stroke(); }
  else if (k === 1) { g.beginPath(); g.arc(64, 54, 32, 0, 7); g.stroke(); g.fillRect(48, 48, 10, 10); g.fillRect(70, 48, 10, 10); g.beginPath(); g.moveTo(44, 96); g.lineTo(84, 96); g.stroke(); g.beginPath(); g.moveTo(56, 88); g.lineTo(56, 104); g.moveTo(72, 88); g.lineTo(72, 104); g.stroke(); }
  else if (k === 2) { g.beginPath(); g.arc(64, 64, 36, 0, 7); g.stroke(); g.beginPath(); g.moveTo(44, 50); g.lineTo(56, 58); g.moveTo(84, 50); g.lineTo(72, 58); g.stroke(); g.beginPath(); g.arc(64, 72, 18, .2, Math.PI - .2); g.stroke(); g.beginPath(); g.moveTo(36, 34); g.lineTo(30, 14); g.lineTo(48, 30); g.moveTo(92, 34); g.lineTo(98, 14); g.lineTo(80, 30); g.stroke(); }
  else { g.beginPath(); g.moveTo(24, 24); g.lineTo(104, 104); g.moveTo(104, 24); g.lineTo(24, 104); g.stroke(); g.beginPath(); g.moveTo(10, 116); for (let x = 10; x < 120; x += 14) g.lineTo(x + 7, x % 28 ? 108 : 122); g.stroke(); }
}));
const markMeshes = new Map();
function syncMarks(list) {
  if (!world) return; const keep = new Set();
  for (const [id, x, y, nx, ny, k] of list) { keep.add(id); if (markMeshes.has(id)) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: sprayTex[k], transparent: true, depthWrite: false }));
    m.position.set(x / PX + nx * .03, 1.45, y / PX + ny * .03); m.rotation.y = Math.atan2(nx, ny); m.rotation.z = (Math.random() - .5) * .5; world.root.add(m); markMeshes.set(id, m); }
  for (const [id, m] of markMeshes) if (!keep.has(id)) { world.root.remove(m); markMeshes.delete(id); }
}
function syncItems(list) {
  if (!world || !L) return; const keep = new Set(list.map(a => a[0]));
  for (let i = world.items.length - 1; i >= 0; i--) { const o = world.items[i]; if (!keep.has(o.id)) { world.root.remove(o.g); world.items.splice(i, 1); } }
  const have = new Set(world.items.map(o => o.id)); L.items.length = 0;
  for (const [id, kind, tx, ty, tw, th] of list) {
    let o = world.items.find(q => q.id === id);
    if (!o) { const it = Object.assign({ id, kind, tx, ty, tw, th, x: (tx + tw / 2) * PX, y: (ty + th / 2) * PX, w: tw * PX, h: th * PX, taken: false }, L.ITEM[kind]); o = makeItem(it); if (have.size) burst(it.x / PX, 1.3, it.y / PX, 12, 0xffe08a, 2.5); }
    L.items.push(o.it);
  }
  applyProps();
}
function drawPortrait(o, prog) {
  const g = o.cv.getContext('2d'), w = 128, h = 160, p = o.p;
  g.fillStyle = '#b8913f'; g.fillRect(0, 0, w, h); g.fillStyle = ['#3c4f6b', '#5b3b4a', '#4a5a3a', '#5a4a32'][p.face]; g.fillRect(12, 12, w - 24, h - 24);
  g.fillStyle = '#2a2a33'; g.beginPath(); g.ellipse(64, 150, 44, 40, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#e6c6a2'; g.beginPath(); g.ellipse(64, 74, 26, 32, 0, 0, 7); g.fill();
  g.fillStyle = '#2a1d16'; g.beginPath(); g.ellipse(64, 50, 28, 14, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#1a1210'; g.fillRect(50, 70, 7, 4); g.fillRect(71, 70, 7, 4); g.fillRect(58, 92, 12, 2);
  if (prog > 0) { const k = Math.min(1, prog); g.strokeStyle = '#000'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(46, 86); g.quadraticCurveTo(55, 86 + 14 * k, 64, 86); if (k > .5) g.quadraticCurveTo(73, 86 + 14 * k, 82, 86); g.stroke(); if (k > .8) { g.beginPath(); g.moveTo(46, 60); g.lineTo(60, 64); g.moveTo(68, 64); g.lineTo(82, 60); g.stroke(); g.beginPath(); g.arc(64, 74, 30, .3, .9); g.stroke(); } }
  o.tex.needsUpdate = true;
}

// ---------- キャラ ----------
const CH = 2.1; // キャラの身長（m）
const MODELS = { guest: null, butler: null };
const PROPS = {};
// お宝のモデルを、置き場所の大きさに合わせて入れる
const PROP_FIT = { car: { foot: .95, base: 0 }, piano: { foot: .62, base: 0 }, vase: { h: .62, base: 1 }, statue: { h: .95, base: 1 } };
function applyProps() {
  if (!world) return;
  for (const o of world.items) { const P = PROPS[o.it.kind], F = PROP_FIT[o.it.kind]; if (!P || !F || o.propped) continue;
    const m = P.clone(true); const box = new THREE.Box3().setFromObject(m); const sz = box.getSize(new THREE.Vector3());
    let sc; if (F.h) sc = F.h / sz.y; else { const wantL = Math.max(o.it.w, o.it.h) / PX * F.foot; if ((o.it.w >= o.it.h) !== (sz.x >= sz.z)) m.rotation.y = Math.PI / 2; sc = wantL / Math.max(sz.x, sz.z); }
    m.scale.setScalar(sc); const c = box.getCenter(new THREE.Vector3()); m.position.set(0, F.base - box.min.y * sc, 0);
    const holder = new THREE.Group(); holder.add(m); m.position.x = -c.x * sc * (m.rotation.y ? 0 : 1); m.position.z = -c.z * sc * (m.rotation.y ? 0 : 1);
    if (m.rotation.y) { m.position.x = c.z * sc; m.position.z = -c.x * sc; }
    while (o.top.children.length) o.top.remove(o.top.children[0]); o.top.userData.spin = null; o.top.add(holder); o.propped = true; }
}
const loader = new THREE.GLTFLoader();
function loadGlb(url) { return new Promise(res => loader.load(url, g => res(g), undefined, () => res(null))); }
async function loadModels() {
  for (const k of ['car', 'piano', 'vase', 'statue']) { const g = await loadGlb(`models/prop-${k}.glb`); if (g) { g.scene.traverse(o => { if (o.isMesh && o.material && o.material.map) o.material.map.encoding = THREE.sRGBEncoding; }); PROPS[k] = g.scene; } }
  applyProps();
  for (const k of ['guest', 'butler']) {
    const id = k === 'guest' ? 'guest3' : 'butler2'; // 客は変なおじさん、執事はこわい顔
    const base = await loadGlb(`models/${id}.glb`); if (!base) continue;
    const walk = await loadGlb(`models/${id}-walking_armature.glb`), run = await loadGlb(`models/${id}-running_armature.glb`);
    // 骨入りのモデルは箱の大きさが当てにならない。Meshy に背の高さ 1.6 m で頼んであるのでそれを使う
    const box = new THREE.Box3().setFromObject(base.scene); let hgt = box.max.y - box.min.y || 1; let minY = box.min.y; if (hgt < 0.2 || hgt > 10) { hgt = 1.6; minY = 0; }
    base.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material && o.material.map) o.material.map.encoding = THREE.sRGBEncoding; } });
    MODELS[k] = { scene: base.scene, scale: CH / hgt, minY, idle: base.animations[0], walk: walk && walk.animations[0], run: run && run.animations[0] };
  }
  for (const v of vis.values()) rebuildFigure(v);
  buildHero(); if (mode === 'lobby') renderLobby(lobbyNow);
}
// 骨入りモデルがまだ無い時の、箱と球で作った人形
function primitiveFigure(kind) {
  const g = new THREE.Group(), but = kind === 'butler';
  const suit = new THREE.MeshLambertMaterial({ color: but ? 0x4a4d55 : 0x17141c }), skin = new THREE.MeshLambertMaterial({ color: 0xf0c9a2 }), white = new THREE.MeshLambertMaterial({ color: 0xfaf6ee });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 12), suit); body.scale.set(1, 1.15, .9); body.position.y = .62; g.add(body);
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), white); shirt.scale.set(.8, 1.2, .5); shirt.position.set(0, .7, .25); g.add(shirt);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(.16, .07, .05), new THREE.MeshLambertMaterial({ color: but ? 0x111111 : 0xb3202b })); tie.position.set(0, .95, .3); g.add(tie);
  const head = new THREE.Group(); head.position.y = 1.22; g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 14), skin));
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.31, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.1), new THREE.MeshLambertMaterial({ color: but ? 0xc8c8c8 : 0x1c140f })); hair.rotation.x = -.25; head.add(hair);
  if (!but) { const mask = new THREE.Mesh(new THREE.TorusGeometry(.22, .07, 8, 20, Math.PI), white); mask.rotation.set(0, 0, Math.PI); mask.scale.set(1.1, .55, 1); mask.position.set(0, .04, .22); head.add(mask); const band = new THREE.Mesh(new THREE.BoxGeometry(.46, .1, .05), white); band.position.set(0, .05, .27); head.add(band); for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), M.dark); eye.position.set(sx * .1, .05, .3); head.add(eye); } }
  else { const ms = new THREE.Mesh(new THREE.BoxGeometry(.3, .07, .06), new THREE.MeshLambertMaterial({ color: 0xbbbbbb })); ms.position.set(0, -.07, .28); head.add(ms); for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), M.dark); eye.position.set(sx * .1, .05, .27); head.add(eye); } }
  const legs = []; for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * .13, .36, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .07, .34, 8), suit); m.position.y = -.17; l.add(m); const shoe = new THREE.Mesh(new THREE.BoxGeometry(.14, .07, .22), M.dark); shoe.position.set(0, -.34, .04); l.add(shoe); g.add(l); legs.push(l); }
  const arms = []; for (const sx of [-1, 1]) { const a = new THREE.Group(); a.position.set(sx * .36, .85, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(.065, .06, .4, 8), suit); m.position.y = -.2; a.add(m); const hand = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), white); hand.position.y = -.42; a.add(hand); g.add(a); arms.push(a); }
  g.scale.setScalar(CH / 1.55);
  return { obj: g, head, legs, arms, prim: true };
}
function modelFigure(kind) {
  const md = MODELS[kind === 'butler' ? 'butler' : 'guest']; if (!md) return null;
  const sc = THREE.SkeletonUtils.clone(md.scene); const holder = new THREE.Group(); sc.scale.setScalar(md.scale); sc.position.y = -md.minY * md.scale; holder.add(sc);
  const mixer = new THREE.AnimationMixer(sc); const acts = {};
  if (md.walk) acts.walk = mixer.clipAction(md.walk); if (md.run) acts.run = mixer.clipAction(md.run); if (md.walk) { acts.idle = mixer.clipAction(md.walk.clone()); acts.idle.timeScale = 0; acts.idle.time = md.walk.duration * 0.25; }
  return { obj: holder, mixer, acts, cur: null, prim: false };
}
const vis = new Map(); // キャラid → 見た目
function makeVis(c) {
  const g = new THREE.Group(); scene.add(g);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), M.shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = .01; g.add(sh);
  const body = new THREE.Group(); g.add(body);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xfaf6ee })); hand.position.set(.42, 2.6, 0); hand.visible = false; g.add(hand);
  const v = { id: c.id, kind: c.kind, g, body, sh, hand, fig: null, x: c.x, y: c.y, face: c.face, tx: c.x, ty: c.y, tface: c.face, size: c.size, act: 0, prog: 0, handUp: 0, caught: 0, moving: 0, flash: 0, chase: 0, t: Math.random() * 10, caughtT: 0, mark: null };
  vis.set(c.id, v); rebuildFigure(v); return v;
}
function setOwnFade(v, a) {
  if (v.fade === a && v.fadeFig === v.fig) return;
  v.fade = a; v.fadeFig = v.fig;
  v.fig.obj.traverse(o => { if (!o.isMesh) return; if (!o.userData.ownMat) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.userData.ownMat = true; }
    for (const m of [].concat(o.material)) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; } });
}
function rebuildFigure(v) { if (v.fig) v.body.remove(v.fig.obj); v.fig = modelFigure(v.kind) || primitiveFigure(v.kind); v.body.add(v.fig.obj); }
function textSprite(text, color, size) { const ff = '800 64px ' + getComputedStyle(document.body).fontFamily; const m = document.createElement('canvas').getContext('2d'); m.font = ff; const w = Math.max(96, Math.ceil(m.measureText(text).width + 40)); const c = document.createElement('canvas'); c.width = w; c.height = 96; const g = c.getContext('2d'); g.font = ff; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#1a0d12'; g.strokeText(text, w / 2, 50); g.fillStyle = color; g.fillText(text, w / 2, 50); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(size * w / 96, size, 1); s.renderOrder = 10; return s; }
const bang = textSprite('！', '#ff5a4e', .7);

// ---------- 粒 ----------
const parts = [];
const partGeo = new THREE.BoxGeometry(.06, .06, .06);
// 床のシミ（見た目だけ）
const stains = []; const SAUCE = [0x7a2a12, 0x9b4a0f, 0x4a6b1a, 0x8a1a2a, 0xb5651d];
function stain(x, z) { if (!world) return; const m = new THREE.Mesh(new THREE.CircleGeometry(.12 + Math.random() * .22, 10), new THREE.MeshBasicMaterial({ color: SAUCE[Math.floor(Math.random() * 5)], transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012 + Math.random() * .004, z); m.scale.set(1, .6 + Math.random() * .8, 1); world.root.add(m); stains.push(m); if (stains.length > 120) world.root.remove(stains.shift()); }
function burst(x, y, z, n, color, spd) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); scene.add(m); parts.push({ m, vx: (Math.random() - .5) * spd, vy: Math.random() * spd, vz: (Math.random() - .5) * spd, t: .9 }); } }
const floaters = [];
function floatText(text, x, y, z, color) { const s = textSprite(text, color, .6); s.position.set(x, y, z); scene.add(s); floaters.push({ s, t: 1.4 }); }

// ---------- 状態 ----------
let mode = 'title';
let L = null;              // 屋敷の配置（全員が同じ seed で作る）
let G = null;              // 試合（ホストだけ）
let me = { slot: -1, id: -1, role: null };
let names = {};            // slot → 名前
let viewTime = 0, slotScores = [];
let isHost = false, solo = false, peer = null, hostConn = null; const conns = new Map();
let sendT = 0, snapT = 0, pendingEv = []; let snapCount = 0;
let yaw = 0, pitch = 0.32, locked = false, curIn = null;
const keys = {}; let actCount = 0, throwCount = 0;
const remote = new Map(); // slot → {inp, ac, tc}

let playerName = store.get('ky-name') || ('ゲスト' + Math.floor(100 + Math.random() * 900));
const myName = () => playerName;
function setName(n) { playerName = (String(n).trim() || playerName).slice(0, 10); store.set('ky-name', playerName); $('badgeName').textContent = playerName; }
setName(playerName);
settings.stream = store.get('ky-stream') === '1'; settings.vol = +(store.get('ky-vol') || 60); settings.sens = +(store.get('ky-sens') || 100);
function openModal(id) { for (const m of ['mName', 'mJoin', 'mSet']) $(m).hidden = m !== id; }
function closeModal() { for (const m of ['mName', 'mJoin', 'mSet']) $(m).hidden = true; }
$('badge').onclick = () => { $('nameIn').value = playerName; openModal('mName'); $('nameIn').focus(); $('nameIn').select(); };
$('bNameOk').onclick = () => { setName($('nameIn').value); closeModal(); };
$('bNameCancel').onclick = closeModal;
$('nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('bNameOk').onclick(); if (e.key === 'Escape') closeModal(); });
$('bSettings').onclick = () => { $('sVol').value = settings.vol; $('sSens').value = settings.sens; $('sStream').checked = settings.stream; openModal('mSet'); };
$('sStream').onchange = () => { settings.stream = $('sStream').checked; store.set('ky-stream', settings.stream ? '1' : '0'); showCode(); };
let roomCode = '----';
function showCode(c) { if (c) roomCode = c; $('lCode').textContent = settings.stream && /^[A-Z]{4}$/.test(roomCode) ? '••••' : roomCode; }
$('sVol').oninput = () => { settings.vol = +$('sVol').value; store.set('ky-vol', settings.vol); if (master) master.gain.value = settings.vol / 100 * 0.8; };
$('sSens').oninput = () => { settings.sens = +$('sSens').value; store.set('ky-sens', settings.sens); };
$('bSetOk').onclick = closeModal;

function show(id) { closeModal(); for (const s of ['mTitle', 'mLobby', 'roulette', 'result']) $(s).hidden = s !== id; document.body.classList.toggle('playing', id === null); }

// ---------- 入力 ----------
addEventListener('keydown', e => {
  if (mode === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) { if (e.code === 'Space') actCount++; if (e.code === 'KeyE') throwCount++; }
  if (mode === 'play' && !locked && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) {} }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('click', () => { if (mode === 'play' && !locked && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } else if (mode === 'play' && locked) actCount += (me.role === 'paparazzi' || me.role === 'butler') ? 1 : 0; });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => { if (!locked) return; const k = settings.sens / 100; yaw -= e.movementX * 0.0026 * k; pitch = Math.max(-0.15, Math.min(1.0, pitch + e.movementY * 0.0022 * k)); });
function myInput() {
  let f = 0, s = 0; if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
  if (!locked) { if (keys.KeyQ) yaw += 0.04; }
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  const v = vis.get(me.id); const px = v ? v.tx : 0, py = v ? v.ty : 0;
  return { mx: fx * f + rx * s, my: fz * f + rz * s, run: !!(keys.ShiftLeft || keys.ShiftRight), actHeld: !!keys.Space, ac: actCount, tc: throwCount,
    aim: me.role === 'paparazzi' ? [px + fx * 300, py + fz * 300] : null, ta: [px + fx * 300, py + fz * 300] };
}

// ---------- 通信 ----------
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const pid = code => 'kamenyakai-' + code;
function lobbyList() { const list = [{ name: myName(), host: true }]; for (const c of conns.values()) if (c.name) list.push({ name: c.name }); return list; }
const lobbyGroup = new THREE.Group(); scene.add(lobbyGroup); let lobbyFigs = [], lobbyNow = [];
function renderLobby(list) {
  lobbyNow = list; $('lCount').textContent = list.length + ' / 6人';
  while (lobbyGroup.children.length) lobbyGroup.remove(lobbyGroup.children[0]); lobbyFigs = [];
  const n = list.length;
  list.forEach((p, i) => { const f = modelFigure('guest') || primitiveFigure('guest'); idlePose(f); const g = new THREE.Group(); g.add(f.obj); g.position.set(31.5 + (i - (n - 1) / 2) * 1.5, 0, 34.4);
    const tag = textSprite(p.name, p.host ? '#ffc93a' : '#fff8ec', .46); tag.position.y = 2.65; g.add(tag); lobbyGroup.add(g); lobbyFigs.push({ g, f, t: i * 1.3 }); });
}
function idlePose(f) { if (f.acts && f.acts.idle) { const a = f.acts.idle; a.reset(); a.time = a.getClip().duration * 0.25; a.timeScale = 0; a.play(); f.mixer.update(0); } }
$('bCopy').onclick = () => { const c = roomCode; const done = () => { $('bCopy').textContent = 'コピーした'; setTimeout(() => $('bCopy').textContent = '番号をコピー', 1500); };
  try { navigator.clipboard.writeText(c).then(done, () => {}); } catch (e) {} };
function broadcast(m) { for (const c of conns.values()) if (c.conn.open) { try { c.conn.send(m); } catch (e) {} } }
function lobbyMsg(t) { $('lWait').hidden = false; $('lWait').textContent = t; }
function hostRoom() {
  initAudio(); isHost = true; solo = false; mode = 'lobby'; show('mLobby'); $('bStart').hidden = false; $('lWait').hidden = true; showCode('----'); renderLobby(lobbyList());
  if (!window.Peer) { lobbyMsg('通信の部品が読み込めなかった。ひとりで練習なら遊べる'); return; }
  const code = Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
  peer = new Peer(pid(code));
  peer.on('open', () => { showCode(code); });
  peer.on('error', e => { if (e.type === 'unavailable-id') { peer.destroy(); hostRoom(); } else lobbyMsg('つながらなかった（' + e.type + '）'); });
  peer.on('connection', conn => {
    const rec = { conn, name: null, slot: -1 }; conns.set(conn.peer, rec);
    conn.on('data', m => onHostData(rec, m));
    conn.on('close', () => { conns.delete(conn.peer); if (mode !== 'play') { renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); } });
  });
}
function onHostData(rec, m) {
  if (m.t === 'hello') { if (mode === 'play' || conns.size > 5) { rec.conn.send({ t: 'full' }); return; } rec.name = String(m.name || 'ゲスト').slice(0, 10); renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); }
  else if (m.t === 'i' && rec.slot >= 0 && worker) worker.postMessage({ t: 'in', slot: rec.slot, raw: m });
}
function joinRoom() {
  initAudio(); const code = $('codeIn').value.trim().toUpperCase(); $('joinErr').textContent = '';
  if (code.length !== 4) { $('joinErr').textContent = '4文字の番号を入れてね'; return; }
  if (!window.Peer) { $('joinErr').textContent = '通信の部品が読み込めなかった'; return; }
  isHost = false; solo = false; $('joinErr').textContent = 'つないでいる…';
  peer = new Peer();
  peer.on('error', e => { $('joinErr').textContent = e.type === 'peer-unavailable' ? 'その番号の部屋が見つからない' : 'つながらなかった（' + e.type + '）'; });
  peer.on('open', () => {
    hostConn = peer.connect(pid(code), { reliable: true });
    hostConn.on('open', () => { hostConn.send({ t: 'hello', name: myName() }); mode = 'lobby'; show('mLobby'); showCode(code); $('bStart').hidden = true; lobbyMsg('ホストがはじめるのを待っている'); });
    hostConn.on('data', onClientData);
    hostConn.on('close', () => { if (mode !== 'title') { leave(); $('joinErr').textContent = ''; alertMsg('ホストとの接続が切れた'); } });
  });
}
function onClientData(m) {
  if (m.t === 'lobby') { if (mode === 'result') { startAttract(); mode = 'lobby'; show('mLobby'); $('bStart').hidden = true; lobbyMsg('ホストがはじめるのを待っている'); } renderLobby(m.list); }
  else if (m.t === 'full') { leave(); alertMsg('部屋がいっぱいか、もう試合中だった'); }
  else if (m.t === 'go') { names = m.names; beginMatch(m.seed, m.slot); }
  else if (m.t === 's') { snapCount++; applySnap(m); }
  else if (m.t === 'end') showResult(m.rows);
}
function alertMsg(t) { show('mTitle'); const n = document.createElement('div'); n.className = 'o'; n.style.cssText = 'position:absolute;left:50%;top:40%;transform:translateX(-50%);font-size:24px;color:var(--red)'; n.textContent = t; $('mTitle').appendChild(n); setTimeout(() => n.remove(), 5000); }
function leave() { if (worker) worker.postMessage({ t: 'stop' }); mode = 'title'; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} if (peer) { try { peer.destroy(); } catch (e) {} } peer = null; hostConn = null; conns.clear(); G = null; show('mTitle'); clearPodium(); clearChars(); startAttract(); }

// ---------- 試合のはじまり ----------
function hostStart(forceRole) {
  if (!isHost) return;
  const humans = [{ rec: null, name: myName() }]; for (const c of conns.values()) if (c.name && c.conn.open) humans.push({ rec: c, name: c.name });
  const slots = [0, 1, 2, 3, 4, 5]; for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  if (forceRole) { const s = forceRole === 'butler' ? 4 : SLOT_ROLE.indexOf(forceRole); slots.splice(slots.indexOf(s), 1); slots.unshift(s); }
  const seed = Math.floor(Math.random() * 1e9); names = {};
  humans.forEach((h, i) => { names[slots[i]] = h.name; if (h.rec) h.rec.slot = slots[i]; });
  const humanSlots = humans.map((h, i) => slots[i]);
  if (!worker) { worker = new Worker('sim-worker.js'); worker.onmessage = onWorker; }
  worker.postMessage({ t: 'start', seed, humanSlots, delay: forceRole ? 0 : 6400, dbg: dbgRole });
  for (const h of humans) if (h.rec) { try { h.rec.conn.send({ t: 'go', seed, slot: h.rec.slot, names }); } catch (e) {} }
  beginMatch(seed, humanSlots[0], !!forceRole);
}
let rouletteT = 0, playStartAt = 0, worker = null, dbgRole = null;
// ワーカーから届いた試合の様子を自分の画面に映し、ほかの人にも送る
function onWorker(e) {
  const m = e.data;
  if (m.t === 's') { if (mode === 'play' || mode === 'roulette') applySnap(m); if (!solo) broadcast(m); }
  else if (m.t === 'end') { const rows = m.rows.map(r => Object.assign(r, { name: names[r.slot] || 'CPU' })); if (!solo) broadcast({ t: 'end', rows }); showResult(rows); }
}
function beginMatch(seed, slot, skipRoulette) {
  L = createGame({ rng: mul32(seed), humanSlots: [slot] });
  me = { slot, id: L.S.slots[slot].id, role: SLOT_ROLE[slot] };
  buildWorld(L); clearChars(); for (const c of L.chars) makeVis(c);
  slotScores = L.S.slots.map(() => 0); viewTime = 0;
  const v = vis.get(me.id); yaw = 0; if (v) { camPos.set(v.x / PX, 2.4, v.y / PX + 4); }
  $('hRole').textContent = ROLE[me.role].name; $('hGoal').textContent = '';
  const k = ['<span><kbd>WASD</kbd> 移動</span>', '<span><kbd>マウス</kbd> 見回す</span>', `<span><kbd>スペース${me.role === 'paparazzi' || me.role === 'butler' ? '' : '長押し'}</kbd> ${ROLE[me.role].verb}</span>`, '<span><kbd>Shift</kbd> 走る（目立つ）</span>'];
  if (me.role !== 'butler') k.push('<span><kbd>E</kbd> グラスを投げて割る</span>');
  $('keys').innerHTML = '';
  $('pop').innerHTML = ''; pendingEv = [];
  if (skipRoulette) { show(null); mode = 'play'; playStartAt = performance.now(); return; }
  mode = 'roulette'; show('roulette'); rouletteT = 0;
  const names5 = ['gourmand', 'thief', 'vandal', 'paparazzi', 'butler']; let i = 0; const steps = 20 + names5.indexOf(me.role);
  const card = (r, fin) => { $('rIcon').innerHTML = ICON[r]; $('rName').textContent = ROLE[r].name; $('rGoal').textContent = fin ? CARD[r] : ''; $('rKeys').innerHTML = fin ? cardKeys(r) : ''; const c = $('rCard'); c.classList.remove('spin', 'land'); void c.offsetWidth; c.classList.add(fin ? 'land' : 'spin'); c.querySelector('.ttl').textContent = fin ? 'あなたの役' : '招待状'; };
  const tick = () => { const fin = i >= steps; card(names5[i % 5], fin); SFX.tick(); if (fin) { SFX.good(); const go = () => { if (mode === 'roulette') { show(null); mode = 'play'; playStartAt = performance.now(); } }; $('rCard').onclick = go; setTimeout(go, 3500); return; } i++; const left = steps - i; setTimeout(tick, 60 + (left < 7 ? (7 - left) * 60 : 0)); };
  tick();
}
function clearChars() { for (const v of vis.values()) scene.remove(v.g); vis.clear(); }

function applySnap(m) {
  viewTime = m.tm; slotScores = m.sc;
  for (const a of m.c) { const v = vis.get(a[0]); if (!v) continue; v.tx = a[1]; v.ty = a[2]; v.tface = a[3]; if (a[4] > v.size + .005 && !a[8]) grewUp(v, a[4]); v.size = a[4]; v.act = a[5]; v.prog = a[6]; v.handUp = a[7]; const wasCaught = v.caught; v.caught = a[8]; if (v.caught && !wasCaught) v.caughtT = 0; if (!v.caught && wasCaught) { v.x = v.tx; v.y = v.ty; } v.moving = a[9]; v.flash = a[10]; v.chase = a[11]; v.down = a[12] || 0; }
  if (world) { world.portraits.forEach((o, i) => { const d = m.pd[i] === '1'; o.p.defaced = d; }); }
  if (m.il) syncItems(m.il);
  if (m.pf && world) world.platters.forEach((o, i) => { const f = m.pf[i] === '1'; o.food.visible = f; if (L.platters[i]) L.platters[i].left = f ? 1 : 0; });
  if (m.mk) syncMarks(m.mk);
  if (m.ev) for (const e of m.ev) onEvent(e);
}
function onEvent(e) {
  const mine = e.who === me.id; const v = vis.get(e.who);
  const dist = v ? Math.hypot(v.x - (vis.get(me.id) || v).x, v.y - (vis.get(me.id) || v).y) : 0;
  switch (e.type) {
    case 'bite': if (mine) SFX.bite(); break;
    case 'steal': if (mine) { pop('+' + e.pts, 'good'); SFX.steal(); } if (v) burst(v.x / PX, 1.4, v.y / PX, 14, 0xffe08a, 3); break;
    case 'deface': if (mine) { pop(e.text.replace(/[^+0-9]/g, ''), 'good'); SFX.deface(); } break;
    case 'photo': case 'photo0': if (mine) { if (e.type === 'photo') pop(e.text.replace(/[^+0-9]/g, ''), 'good'); SFX.photo(1); flashScreen(.5); } else if (dist < 600) SFX.photo(Math.max(.2, 1 - dist / 600)); break;
    case 'catch': if (mine) { pop('点が半分', 'bad'); SFX.caught(); } else if (e.by === me.id) { pop('+100 ' + ROLE[SLOT_ROLE[slotOf(e.who)]].name + 'だった', 'good'); SFX.good(); } if (v) { const b = vis.get(e.by); v.flingA = b ? Math.atan2(v.y - b.y, v.x - b.x) : Math.random() * 6.28; v.caughtT = 0; } SFX.whoosh(); if (mine) shake = .6; break;
    case 'wrong': if (mine) { pop('人ちがい ' + e.text.replace(/[^-0-9]/g, ''), 'bad'); SFX.bad(); } break;
    case 'serve': if (mine) SFX.good(); break;
    case 'miss': if (mine) SFX.bad(); break;
    case 'notice': if (me.role === 'vandal') SFX.bad(); break;
    case 'drinkmiss': if (me.role === 'butler') pop('-3', 'bad'); break;
    case 'shout': { const md = vis.get(me.id); const d = md ? Math.hypot(e.x - md.x, e.y - md.y) : 0; const vol = Math.max(.12, 1 - d / 1500); (e.kind === 'burp' ? SFX.burp : SFX.scream)(vol); wave(e.x / PX, e.y / PX, e.kind === 'burp' ? 0x9dff3d : 0xff3da8); if (v) v.shoutT = 1; break; }
    case 'bump': { const md = vis.get(me.id); const d = md && v ? Math.hypot(v.x - md.x, v.y - md.y) : 0; if (d < 700) SFX.bonk(Math.max(.2, 1 - d / 700)); if (v) burst(v.x / PX, 2.2, v.y / PX, 10, 0xffe23d, 2); if (e.who === me.id) shake = .5; break; }
  }
}
function grewUp(v, ns) {
  v.squash = 1;
  const mv = vis.get(me.id); const d = mv ? Math.hypot(v.x - mv.x, v.y - mv.y) : 0;
  if (v.id === me.id) SFX.boing(ns, 1); else if (d < 420) SFX.boing(ns, .35 * (1 - d / 420));
}
function slotOf(id) { return L ? L.S.slots.findIndex(c => c.id === id) : -1; }
function pop(text, cls) { const d = document.createElement('div'); d.className = 'p o ' + (cls || ''); d.textContent = text; $('pop').prepend(d); while ($('pop').children.length > 3) $('pop').lastChild.remove(); setTimeout(() => { d.style.transition = 'opacity .3s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 300); }, 1800); }
function flashScreen(a) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; }); }
const throws = [], waves = [];
function wave(x, z, col) { const m = new THREE.Mesh(new THREE.RingGeometry(.3, .55, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .05, z); scene.add(m); waves.push({ m, t: 0 }); }
function throwFx(e) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .035, .18, 8), M.glass); scene.add(m); throws.push({ m, fx: e.fx / PX, fz: e.fy / PX, x: e.x / PX, z: e.y / PX, t: 0 }); }

// ---------- 結果 ----------
const podium = new THREE.Group(); scene.add(podium); let podiumFigs = [];
function clearPodium() { while (podium.children.length) podium.remove(podium.children[0]); podiumFigs = []; }
function buildPodium(rows) {
  clearPodium();
  const spots = [[30.4, .9, 0xffc93a], [28.9, .6, 0xd6d9e0], [31.9, .4, 0xd08a4a]];
  rows.slice(0, 3).forEach((r, i) => { const [x, h, col] = spots[i];
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.2), new THREE.MeshLambertMaterial({ color: col })); blk.position.set(x, h / 2, 34.4); podium.add(blk);
    const num = textSprite(String(i + 1), '#1a0d12', .5); num.position.set(x, h / 2, 35.05); podium.add(num);
    const f = modelFigure(r.role === 'butler' ? 'butler' : 'guest') || primitiveFigure(r.role === 'butler' ? 'butler' : 'guest'); idlePose(f);
    const g = new THREE.Group(); g.add(f.obj); g.position.set(x, h, 34.4); podium.add(g);
    const tag = textSprite(r.name, r.slot === me.slot ? '#ffc93a' : '#fff8ec', .42); tag.position.y = 2.65; g.add(tag);
    const rt = textSprite(ROLE[r.role].name, '#ff8f1f', .3); rt.position.y = 3.05; g.add(rt);
    podiumFigs.push({ g, f, t: i, base: h, win: i === 0 }); });
}
function showResult(rows) {
  mode = 'result'; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
  show('result'); const rank = rows.findIndex(r => r.slot === me.slot) + 1;
  $('resTitle').textContent = rank === 1 ? 'あなたの勝ち！' : rank + '位';
  const box = $('resRows'); box.innerHTML = '';
  rows.forEach((r, i) => { const d = document.createElement('div'); d.className = 'rrow' + (r.slot === me.slot ? ' me' : ''); d.style.animationDelay = (i * 0.09) + 's';
    const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = i + 1;
    const ri = document.createElement('span'); ri.className = 'ri'; ri.innerHTML = ICON[r.role];
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.slot === me.slot ? r.name + '（あなた）' : r.name; const sm = document.createElement('small'); sm.textContent = ROLE[r.role].name + '・' + r.did; nm.appendChild(sm);
    const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = r.score;
    d.append(rk, ri, nm, sc); box.appendChild(d); });
  $('bAgain').textContent = isHost ? (solo ? 'もう一度' : '待合室にもどる') : 'ホストを待つ';
  $('bAgain').disabled = !isHost;
  for (const v of vis.values()) v.g.visible = false;
  buildPodium(rows); rank === 1 ? SFX.good() : SFX.tick();
}

// ---------- メニュー ----------
$('bHost').onclick = () => hostRoom();
$('bJoin').onclick = () => { $('joinErr').textContent = ''; openModal('mJoin'); $('codeIn').focus(); };
$('bJoinGo').onclick = () => joinRoom();
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
$('bJoinBack').onclick = closeModal;
$('bSolo').onclick = () => { initAudio(); isHost = true; solo = true; conns.clear(); hostStart(); };
$('bStart').onclick = () => hostStart();
$('bLobbyBack').onclick = () => leave();
$('bAgain').onclick = () => { if (!isHost) return; if (solo) hostStart(); else { clearPodium(); startAttract(); mode = 'lobby'; show('mLobby'); $('bStart').hidden = false; $('lWait').hidden = true; renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); } };
$('bResBack').onclick = () => leave();

// ---------- カメラ ----------
const camPos = new THREE.Vector3(32, 2.4, 34); let shake = 0, camDist = 5;
function cellAt(x, z) { return L ? L.cell(Math.floor(x), Math.floor(z)) : 0; }
function updateCamera(dt) {
  const v = vis.get(me.id); if (!v) return;
  if (v.caught && v.caughtT < 1.35) { const gp = v.g.position; camera.lookAt(gp.x, gp.y + 1, gp.z); return; }
  const sz = Math.pow(v.size, 0.75), tx = v.x / PX, tz = v.y / PX, ty = 1.75 + .3 * (sz - 1);
  const d = 5.2 + 1.2 * (sz - 1);
  const dx = Math.sin(yaw) * Math.cos(pitch), dz = Math.cos(yaw) * Math.cos(pitch), dy = Math.sin(pitch);
  const px = tx + Math.cos(yaw) * .6, pz = tz - Math.sin(yaw) * .6; // 右肩ごしの中心
  const wallNear = (x, z) => { for (const [ox, oz] of [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) if (cellAt(x + ox, z + oz) === 1) return true; return false; };
  let free = d; for (let k = 0.2; k <= d; k += 0.1) { if (wallNear(px + dx * k, pz + dz * k) || ty + dy * k > 3.0) { free = Math.max(0.4, k - 0.2); break; } }
  // 壁に近づく時はすぐ寄り、離れる時はゆっくり戻す
  camDist = free < camDist ? free : camDist + (free - camDist) * Math.min(1, dt * 3);
  camPos.set(px + dx * camDist, ty + dy * camDist + .3, pz + dz * camDist);
  const sx = px - tx, sz2 = pz - tz;
  camera.position.copy(camPos); if (shake > 0) { shake = Math.max(0, shake - dt); camera.position.x += (Math.random() - .5) * shake * .5; camera.position.y += (Math.random() - .5) * shake * .5; } camera.lookAt(tx + sx, ty + .3, tz + sz2);
  // カメラが自分に近い時は、自分のキャラを半透明にする
  const near = camPos.distanceTo(new THREE.Vector3(tx, ty, tz)) < 1.6 * sz;
  setOwnFade(v, near ? .3 : 1);
}

// ---------- 見た目の更新 ----------
function predictMe(v, dt) {
  const T = L.TUNE, i = curIn, busy = [ACT.steal, ACT.deface, ACT.gulp, ACT.gulp2, ACT.serve].includes(v.act);
  const l = Math.hypot(i.mx, i.my);
  if (l > 0 && !busy) {
    const but = me.role === 'butler', sp = (i.run ? (but ? T.butlerRun + 20 : T.run) : (but ? T.butlerWalk + 10 : T.walk)) / (1 + 0.1 * (v.size - 1));
    v.x += i.mx / l * sp * dt; v.y += i.my / l * sp * dt; v.moving = sp;
    if (me.role !== 'paparazzi') v.tface = Math.atan2(i.my, i.mx);
  }
  if (me.role === 'paparazzi') v.tface = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  // 壁にめりこまない
  const r = 15 * Math.pow(v.size, .75), T0 = 40;
  for (let ty = Math.floor((v.y - r) / T0); ty <= Math.floor((v.y + r) / T0); ty++) for (let tx = Math.floor((v.x - r) / T0); tx <= Math.floor((v.x + r) / T0); tx++) {
    if (L.cell(tx, ty) === 0) continue; const nx = Math.max(tx * T0, Math.min(v.x, tx * T0 + T0)), ny = Math.max(ty * T0, Math.min(v.y, ty * T0 + T0)); const dx = v.x - nx, dy = v.y - ny, d = Math.hypot(dx, dy);
    if (d < r && d > .01) { v.x += dx / d * (r - d); v.y += dy / d * (r - d); } }
  // ホストの位置とのずれをそっと直す。大きくずれたらすぐ合わせる
  const ex = v.tx - v.x, ey = v.ty - v.y, e = Math.hypot(ex, ey);
  if (e > 140) { v.x = v.tx; v.y = v.ty; } else { const k = Math.min(1, dt * (l > 0 ? 2.5 : 6)); v.x += ex * k; v.y += ey * k; }
}
function updateVis(dt) {
  const meV = vis.get(me.id);
  for (const v of vis.values()) {
    v.t += dt;
    if (v === meV && mode === 'play' && !v.caught && curIn && L) predictMe(v, dt);
    else { const k = Math.min(1, dt * 14); v.x += (v.tx - v.x) * k; v.y += (v.ty - v.y) * k; }
    let df = v.tface - v.face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; v.face += df * Math.min(1, dt * 12);
    const g = v.g; g.position.set(v.x / PX, 0, v.y / PX); g.rotation.y = Math.PI / 2 - v.face;
    // 遠いキャラは動きの計算を省く
    const far = meV ? Math.hypot(v.x - meV.x, v.y - meV.y) > 900 : false;
    g.visible = !far || v === meV;
    if (v.caught) {
      v.caughtT += dt; const u = Math.min(1.4, v.caughtT), a = v.flingA || 0, fly = 7 * u;
      g.position.set(v.x / PX + Math.cos(a) * fly, Math.max(0, 7 * u - 5.5 * u * u), v.y / PX + Math.sin(a) * fly);
      v.body.rotation.z = u * 13; v.body.rotation.x = u * 7; g.visible = u < 1.35;
      if (u >= 1.3 && !v.puffed) { v.puffed = true; burst(g.position.x, g.position.y + .5, g.position.z, 20, 0xfff8ec, 3); }
      continue; } else { v.body.rotation.z = 0; v.puffed = false; }
    if (!g.visible) continue;
    let sx = Math.pow(v.size, 0.75), sy = Math.pow(v.size, 0.22); v.sh.scale.setScalar(sx);
    if (v.squash > 0) { v.squash = Math.max(0, v.squash - dt * 2.2); const w = Math.sin((1 - v.squash) * 18) * v.squash * .22; sx *= 1 + w; sy *= 1 - w * 1.2; }
    v.body.scale.set(sx, sy, sx);
    v.hand.visible = !!v.handUp; v.hand.position.y = 2.6 * sy + Math.sin(v.t * 6) * .05;
    const fig = v.fig, mv = v.moving;
    // 食べる・盗むなどの動き
    let rockX = 0, bob = 0, shake = 0;
    if (v.act === ACT.gulp || v.act === ACT.gulp2) { rockX = .75 + Math.sin(v.t * (v.act === ACT.gulp2 ? 26 : 18)) * .22; shake = Math.sin(v.t * 31) * .06; bob = -Math.abs(Math.sin(v.t * 18)) * .08;
      if (Math.random() < dt * 22) { const c = FOODC[Math.floor(Math.random() * 5)]; for (let q = 0; q < 2; q++) { const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: c })); m.scale.setScalar(1.5 + Math.random() * 2); m.position.set(v.x / PX + Math.cos(v.face) * .5, 1.3, v.y / PX + Math.sin(v.face) * .5); scene.add(m); parts.push({ m, vx: (Math.random() - .5) * 5, vy: 1 + Math.random() * 3, vz: (Math.random() - .5) * 5, t: 1.1 }); } }
      if (Math.random() < dt * 2.5) stain(v.x / PX + Math.cos(v.face) * (.4 + Math.random()), v.y / PX + Math.sin(v.face) * (.4 + Math.random())); }
    else if (v.act === ACT.nibble) rockX = Math.sin(v.t * 5) * .06;
    else if (v.act === ACT.steal) shake = Math.sin(v.t * 40) * .05 * (1 + v.prog);
    else if (v.act === ACT.deface) { shake = Math.sin(v.t * 18) * .03; if (Math.random() < dt * 14) burst(v.x / PX + Math.cos(v.face) * .5, 1.5, v.y / PX + Math.sin(v.face) * .5, 1, 0xff3da8, .8); }
    if (v.down) { v.downK = Math.min(1, (v.downK || 0) + dt * 8); } else v.downK = Math.max(0, (v.downK || 0) - dt * 4);
    if (v.downK > 0) { rockX = -1.5 * v.downK; bob = .25 * v.downK; }
    if (v.shoutT > 0) { v.shoutT -= dt; const k = Math.sin(v.shoutT * 40) * .06 * v.shoutT; v.body.scale.x *= 1 + k; v.body.scale.z *= 1 + k; rockX -= .35 * v.shoutT; }
    v.body.rotation.x = rockX; v.body.position.set(shake, bob, 0);
    if (fig.prim) {
      const sw = mv > 5 ? Math.sin(v.t * (mv > 240 ? 18 : 12)) * (mv > 240 ? .9 : .55) : 0;
      fig.legs[0].rotation.x = sw; fig.legs[1].rotation.x = -sw; fig.arms[0].rotation.x = -sw * .8; fig.arms[1].rotation.x = sw * .8;
      if (v.act === ACT.deface || v.act === ACT.steal) { fig.arms[1].rotation.x = -1.4 + Math.sin(v.t * 20) * .3; }
      if (v.act === ACT.serve) fig.arms[0].rotation.x = -1.2;
      fig.head.position.y = 1.22 + (mv > 5 ? Math.abs(Math.sin(v.t * 10)) * .04 : Math.sin(v.t * 2) * .01);
    } else if (fig.mixer) {
      const want = mv > 240 && fig.acts.run ? 'run' : mv > 5 ? 'walk' : (fig.acts.idle ? 'idle' : null);
      if (want !== fig.cur) { if (fig.cur && fig.acts[fig.cur]) fig.acts[fig.cur].fadeOut(.2); if (want && fig.acts[want]) { const a = fig.acts[want]; if (want === 'idle') { a.reset(); a.time = a.getClip().duration * 0.25; a.timeScale = 0; a.fadeIn(.2).play(); } else a.reset().fadeIn(.2).play(); } fig.cur = want; }
      if (want && want !== 'idle' && fig.acts[want]) fig.acts[want].timeScale = Math.max(.6, mv / (want === 'run' ? 300 : 190)) / Math.pow(v.size, .3);
      fig.mixer.update(dt);
    }
    // 追いかけている執事の頭に「！」
    if (v.kind === 'butler') { if (v.chase && !v.mark) { v.mark = bang.clone(); v.mark.position.y = 2.95; g.add(v.mark); } else if (!v.chase && v.mark) { g.remove(v.mark); v.mark = null; } }
    if (v.flash && !v.flashed) { v.flashed = true; const fl = new THREE.PointLight(0xffffff, 3, 6); fl.position.set(v.x / PX, 1.6, v.y / PX); scene.add(fl); setTimeout(() => scene.remove(fl), 120); } else if (!v.flash) v.flashed = false;
    if ((v.act === ACT.gulp || v.act === ACT.gulp2) && Math.random() < dt * 8) burst(v.x / PX + Math.cos(v.face) * .3, 1.3 * sy, v.y / PX + Math.sin(v.face) * .3, 2, FOODC[Math.floor(Math.random() * 5)], 1.5);
  }
  if (world) {
    for (const o of world.portraits) { let prog = o.p.defaced ? 1 : 0; if (!prog) for (const v of vis.values()) if (v.act === ACT.deface && Math.hypot(v.x - o.p.x, v.y - o.p.y) < 80) prog = Math.max(prog, v.prog); const q = Math.round(prog * 10) / 10; if (q !== o.shown) { o.shown = q; drawPortrait(o, q); } }
    for (const o of world.items) { o.g.visible = !o.it.taken || o.it.kind === 'jewel' || o.it.kind === 'vase' || o.it.kind === 'statue'; o.top.visible = !o.it.taken; let prog = 0; for (const v of vis.values()) if (v.act === ACT.steal && Math.hypot(v.x - o.it.x, v.y - o.it.y) < Math.max(o.it.w, o.it.h) / 2 + 70) prog = Math.max(prog, v.prog); o.top.position.x = prog ? Math.sin(performance.now() / 30) * .04 * prog : 0; o.top.scale.setScalar(1 - prog * .3); if (o.top.userData.spin) o.top.userData.spin.rotation.y += dt * 1.5; }
  }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; } p.vy -= 9 * dt; p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.03, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt; }
  for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.t -= dt; f.s.position.y += dt * .6; f.s.material.opacity = Math.min(1, f.t); if (f.t <= 0) { scene.remove(f.s); floaters.splice(i, 1); } }
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; const k = w.t / .9; w.m.scale.setScalar(1 + k * 14); w.m.material.opacity = .8 * (1 - k); if (k >= 1) { scene.remove(w.m); waves.splice(i, 1); } }
  for (let i = throws.length - 1; i >= 0; i--) { const k = throws[i]; k.t += dt; const u = Math.min(1, k.t / .35); k.m.position.set(k.fx + (k.x - k.fx) * u, 1.3 + Math.sin(u * Math.PI) * 1.2 - u * 1.2, k.fz + (k.z - k.fz) * u); k.m.rotation.x += dt * 20; if (u >= 1) { scene.remove(k.m); burst(k.x, .2, k.z, 18, 0xcfe8ff, 4); throws.splice(i, 1); } }
}

// ---------- HUD ----------
let lastTick = -1;
function hud() {
  const left = Math.max(0, 300 - viewTime), m = Math.floor(left / 60), s = Math.floor(left % 60);
  $('hTime').textContent = m + ':' + String(s).padStart(2, '0'); $('hTime').classList.toggle('low', left < 30);
  if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); SFX.tick(); }
  const mine = slotScores[me.slot] || 0; $('hScore').textContent = mine + ' 点';
  const rank = slotScores.filter(x => x > mine).length + 1; $('hRank').textContent = rank + '位 / ' + slotScores.length + '人';
  $('lockHint').hidden = true;
  const v = vis.get(me.id); let pr = '', ring = -1, warn = '';
  if (v && !v.caught && mode === 'play') {
    const r = 15 * Math.pow(v.size, .75), A = v.act;
    if (A === ACT.steal || A === ACT.deface || A === ACT.gulp || A === ACT.gulp2) ring = v.prog;
    if (me.role === 'gourmand' || me.role === 'thief' || me.role === 'vandal') {
      if (ring < 0) { const t = L.findTarget({ role: me.role, x: v.tx, y: v.ty, r }); if (t) pr = '<b>スペース</b> ' + (me.role === 'gourmand' ? '食べる' : me.role === 'thief' ? '盗む' : '落書き'); }
    } else if (me.role === 'butler') {
      for (const o of vis.values()) if (o !== v && o.kind !== 'butler' && !o.caught && Math.hypot(o.tx - v.tx, o.ty - v.ty) < r + 15 * Math.pow(o.size, .75) + 22) { pr = '<b>スペース</b> 捕まえる'; break; }
    } else if (me.role === 'paparazzi') {
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      for (const o of vis.values()) { if (o === v || ![ACT.steal, ACT.deface, ACT.gulp2].includes(o.act)) continue; const dx = o.tx - v.tx, dy = o.ty - v.ty, d = Math.hypot(dx, dy); if (d < L.TUNE.photoRange && (dx * fx + dy * fz) / (d || 1) > Math.cos(.9)) { pr = '<b>スペース</b> 撮る'; break; } }
    }
  }
  $('prompt').hidden = !pr; if (pr && $('prompt').innerHTML !== pr) $('prompt').innerHTML = pr;
  $('ring').toggleAttribute('hidden', ring < 0); if (ring >= 0) $('ringArc').setAttribute('stroke-dashoffset', String(151 * (1 - Math.min(1, ring))));
  $('warn').hidden = !warn; if (warn) $('warn').textContent = warn;
}

// ---------- タイトルの背景：客が歩き回る ----------
let attract = null;
function startAttract() {
  const seed = 12345; attract = createGame({ rng: mul32(seed), humanSlots: [] }); L = attract; buildWorld(L); clearChars(); for (const c of L.chars) makeVis(c); me = { slot: -1, id: -1, role: null };
}
const hero = { g: new THREE.Group(), f: null, t: 0, jump: 0 }; scene.add(hero.g); hero.g.position.set(32, 0, 27.6);
function buildHero() { if (hero.f) hero.g.remove(hero.f.obj); hero.f = modelFigure('guest') || primitiveFigure('guest'); idlePose(hero.f); hero.g.add(hero.f.obj); }
buildHero();
for (const b of document.querySelectorAll('#mTitle .btn')) b.addEventListener('mouseenter', () => { hero.jump = 1; });
function titleScene(dt, t) {
  hero.t += dt; hero.jump = Math.max(0, hero.jump - dt * 2.2);
  hero.g.rotation.y = Math.sin(hero.t * .7) * .35; hero.f.obj.position.y = Math.abs(Math.sin(hero.t * 2.4)) * .04 + Math.sin(hero.jump * Math.PI) * .45; hero.f.obj.rotation.z = Math.sin(hero.t * 1.2) * .05;
  camera.position.set(32 + Math.sin(t * .2) * .15, 1.75, 31.2); camera.lookAt(32, 1.35, 27.6);
  for (const v of vis.values()) if (v.y / PX > 26.4 && Math.abs(v.x / PX - 32) < 2.6) v.g.visible = false;
}
function lobbyScene(dt) {
  for (const o of lobbyFigs) { o.t += dt; o.g.rotation.y = Math.sin(o.t * .9) * .3; o.f.obj.position.y = Math.abs(Math.sin(o.t * 2.6)) * .05; }
  camera.position.set(31.5, 2.2, 38.8); camera.lookAt(31.5, 1.35, 34.2);
  for (const v of vis.values()) if (v.y / PX > 30.2) v.g.visible = false;
}
function podiumScene(dt) {
  for (const o of podiumFigs) { o.t += dt; o.f.obj.position.y = o.win ? Math.abs(Math.sin(o.t * 4)) * .35 : Math.abs(Math.sin(o.t * 2.4)) * .05; o.g.rotation.y = Math.sin(o.t * .8) * .25; }
  camera.position.set(31.9, 2.75, 39.8); camera.lookAt(31.2, 2.0, 34.4);
}

// ---------- ループ ----------
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'play' || mode === 'roulette') {
    curIn = mode === 'play' ? myInput() : null;
    if (isHost && worker && mode === 'play') { worker.postMessage({ t: 'in', slot: me.slot, raw: curIn }); }
    else if (!isHost && mode === 'play' && hostConn && hostConn.open) {
      sendT += dt; if (sendT >= 1 / 30) { sendT = 0; const mi = curIn; try { hostConn.send(Object.assign({ t: 'i' }, mi)); } catch (e) {} }
    }
    updateVis(dt); updateCamera(dt); hud();
  } else if (mode === 'title' || mode === 'lobby') {
    if (attract) { attract.step(dt, {}); attract.S.events.length = 0; for (const ch of attract.chars) { const v = vis.get(ch.id); if (v) { v.tx = ch.x; v.ty = ch.y; v.tface = ch.face; v.size = ch.size; v.moving = ch.moving; v.act = ACT[ch.act ? ch.act.type : ''] || 0; v.handUp = ch.hand; } } updateVis(dt); }
    if (mode === 'title') titleScene(dt, now / 1000); else lobbyScene(dt);
  } else if (mode === 'result') { podiumScene(dt); }
  else if (mode === 'props') { const v = location.hash.slice(-1); if (v === '2') { camera.position.set(54, 2.9, 28.5); camera.lookAt(54, .6, 19); } else if (v === '3') { camera.position.set(12, 2.6, 9.3); camera.lookAt(12, .6, 3.5); } else { camera.position.set(49, 2.8, 9.5); camera.lookAt(49, .5, 3); } }
  hero.g.visible = mode === 'title'; lobbyGroup.visible = mode === 'lobby'; podium.visible = mode === 'result';
  for (const f of [hero.f, ...lobbyFigs.map(o => o.f), ...podiumFigs.map(o => o.f)]) if (f && f.mixer) f.mixer.update(0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
startAttract(); show('mTitle');
requestAnimationFrame(frame);
loadModels();

// 開発用：#dbg-solo-<役> で、その役のひとり練習をすぐ始めて少し進める
const dm = location.hash.match(/^#dbg-solo-(\w+)$/);
if (dm && ROLE[dm[1]]) {
  isHost = true; solo = true; dbgRole = dm[1]; hostStart(dm[1]); yaw = 0.4;
  setTimeout(() => { document.title = 'done'; }, 3500);
}
if (location.hash.startsWith('#dbg-props')) { mode = 'props'; show(null); document.body.classList.remove('playing'); setTimeout(() => { document.title = 'done'; }, 6000); }
if (location.hash === '#dbg-home') setTimeout(() => { document.title = 'done'; }, 4000);
if (location.hash === '#dbg-lobby') { isHost = true; mode = 'lobby'; show('mLobby'); showCode('KXRT'); renderLobby([{ name: playerName, host: true }, { name: 'たかし' }, { name: 'みゆ' }, { name: 'ゲスト512' }]); setTimeout(() => { renderLobby(lobbyNow); document.title = 'done'; }, 4000); }
if (location.hash === '#dbg-result') { isHost = true; solo = true; hostStart('thief'); setTimeout(() => { show('result'); showResult([{ slot: 1, role: 'thief', name: playerName, score: 612, did: 'お宝9個・つまみ出され1回' }, { slot: 3, role: 'paparazzi', name: 'CPU', score: 540, did: '写真18枚' }, { slot: 4, role: 'butler', name: 'CPU', score: 433, did: '捕まえた4人・人ちがい0回' }, { slot: 0, role: 'gourmand', name: 'CPU', score: 401, did: '150口食べた・つまみ出され2回' }, { slot: 2, role: 'vandal', name: 'CPU', score: 377, did: '落書き20枚' }, { slot: 5, role: 'butler', name: 'CPU', score: 210, did: '捕まえた2人・人ちがい1回' }]); setTimeout(() => { buildPodium([{ slot: 1, role: 'thief', name: playerName }, { slot: 3, role: 'paparazzi', name: 'CPU' }, { slot: 4, role: 'butler', name: 'CPU' }]); document.title = 'done'; }, 3000); }, 1500); }
if (location.hash === '#dbg-roulette') { isHost = true; solo = true; hostStart(); setTimeout(() => { document.title = 'done'; }, 4200); }
const dh = location.hash.match(/^#dbg-host$/), dj = location.hash.match(/^#dbg-join-([A-Z]{4})$/);
if (dh) { hostRoom(); const w = setInterval(() => { if ([...conns.values()].some(c => c.name)) { clearInterval(w); setTimeout(() => hostStart(), 800); } }, 300); }
if (dj) { $('codeIn').value = dj[1]; joinRoom(); }
window.__ky = { get snaps() { return snapCount; }, get code() { return roomCode; }, pos(id) { const v = vis.get(id); return v ? Math.round(v.tx) + ',' + Math.round(v.ty) : ''; }, get G() { return G; }, get mode() { return mode; }, get me() { return me; } };
})();
