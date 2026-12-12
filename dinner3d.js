// 会食シミュレーター 3D：画面・操作・対戦（ホストの Worker が dinner.js で試合を進め、ほかの人は入力を送って映すだけ）
(() => {
'use strict';
const $ = id => document.getElementById(id);
const mul32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const KEYS = ['own', 'L', 'R', 'F', 'FL', 'FR', 'dish0', 'dish1'];
const COURSE = ['前菜', 'メイン', 'デザート'];

// ---------- アイコン ----------
const ICON = {
  mask: '<svg viewBox="0 0 64 40"><path d="M4 9 Q32 1 60 9 Q61 29 44 33 Q36 34 32 27 Q28 34 20 33 Q3 29 4 9Z" fill="#1a0d12" stroke="#ffc93a" stroke-width="3"/><path d="M12 17 Q19 11 26 17 Q19 21 12 17Z M38 17 Q45 11 52 17 Q45 21 38 17Z" fill="#fff8ec"/></svg>',
  masklogo: '<svg viewBox="0 0 130 74"><path d="M116 16 Q134 -6 126 32" fill="#e8433c" stroke="#1a0d12" stroke-width="5" stroke-linejoin="round"/><path d="M8 16 Q62 0 116 16 Q120 58 86 64 Q70 66 62 50 Q54 66 38 64 Q4 58 8 16Z" fill="#1a0d12" stroke="#ffc93a" stroke-width="5" stroke-linejoin="round"/><path d="M22 34 Q37 20 52 34 Q37 43 22 34Z M72 34 Q87 20 102 34 Q87 43 72 34Z" fill="#fff8ec"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="#1a0d12" d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm9 4.6v-2.2l-2.3-.6a7 7 0 00-.7-1.6l1.2-2-1.6-1.6-2 1.2a7 7 0 00-1.6-.7L13.1 3h-2.2l-.6 2.3a7 7 0 00-1.6.7l-2-1.2-1.6 1.6 1.2 2a7 7 0 00-.7 1.6L3 10.9v2.2l2.3.6c.2.6.4 1.1.7 1.6l-1.2 2 1.6 1.6 2-1.2c.5.3 1 .5 1.6.7l.6 2.3h2.2l.6-2.3c.6-.2 1.1-.4 1.6-.7l2 1.2 1.6-1.6-1.2-2c.3-.5.5-1 .7-1.6z"/></svg>',
  fork: '<svg viewBox="0 0 64 64"><path d="M20 6v18a8 8 0 0016 0V6M28 6v16M28 32v26" fill="none" stroke="#1a0d12" stroke-width="5" stroke-linecap="round"/><path d="M46 6c-6 6-6 20 0 26v26" fill="none" stroke="#1a0d12" stroke-width="5" stroke-linecap="round"/></svg>'
};
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICON[el.dataset.icon] || ''; });

// ---------- 設定・名前 ----------
const settings = { vol: +(store.get('ky-vol') || 60), sens: +(store.get('ky-sens') || 100), stream: store.get('ky-stream') === '1' };
let playerName = store.get('ky-name') || ('ゲスト' + Math.floor(100 + Math.random() * 900));
function setName(n) { playerName = (String(n).trim() || playerName).slice(0, 10); store.set('ky-name', playerName); $('badgeName').textContent = playerName; }
setName(playerName);
function openModal(id) { for (const m of ['mName', 'mJoin', 'mSet']) $(m).hidden = m !== id; }
function closeModal() { for (const m of ['mName', 'mJoin', 'mSet']) $(m).hidden = true; }
$('badge').onclick = () => { $('nameIn').value = playerName; openModal('mName'); $('nameIn').focus(); $('nameIn').select(); };
$('bNameOk').onclick = () => { setName($('nameIn').value); closeModal(); };
$('bNameCancel').onclick = closeModal;
$('nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('bNameOk').onclick(); if (e.key === 'Escape') closeModal(); });
$('bSettings').onclick = () => { $('sVol').value = settings.vol; $('sSens').value = settings.sens; $('sStream').checked = settings.stream; openModal('mSet'); };
$('sVol').oninput = () => { settings.vol = +$('sVol').value; store.set('ky-vol', settings.vol); if (master) master.gain.value = settings.vol / 100 * .8; };
$('sSens').oninput = () => { settings.sens = +$('sSens').value; store.set('ky-sens', settings.sens); };
$('sStream').onchange = () => { settings.stream = $('sStream').checked; store.set('ky-stream', settings.stream ? '1' : '0'); showCode(); };
$('bSetOk').onclick = closeModal;
let roomCode = '----';
function showCode(c) { if (c) roomCode = c; $('lCode').textContent = settings.stream && /^[A-Z]{4}$/.test(roomCode) ? '••••' : roomCode; }

// ---------- 音（合成音） ----------
let AC = null, master = null;
function initAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = settings.vol / 100 * .8; master.connect(AC.destination); } catch (e) { AC = null; } }
function noise(dur, f, q, vol, type) { if (!AC) return; const t = AC.currentTime; const b = AC.createBuffer(1, Math.ceil(AC.sampleRate * dur), AC.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = AC.createBufferSource(); s.buffer = b; const fl = AC.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); }
function tone(f0, f1, dur, vol, type) { if (!AC) return; const t = AC.currentTime; const o = AC.createOscillator(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05); }
function wobble(f0, f1, dur, vol, lfoF, lfoA, filt, ftype) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(), f = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur); l.frequency.value = lfoF; lg.gain.value = lfoA; l.connect(lg); lg.connect(o.frequency); f.type = ftype || 'lowpass'; f.frequency.value = filt; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .04); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(f); f.connect(g); g.connect(master); o.start(t); l.start(t); o.stop(t + dur + .05); l.stop(t + dur + .05); }
const SFX = {
  chew: v => { noise(.12, 380 + Math.random() * 200, 3, .5 * v); noise(.08, 1400, 4, .22 * v); tone(140, 90, .1, .1 * v, 'sawtooth'); },
  slurp: v => { noise(.35, 2200, 6, .18 * v); tone(900, 300, .3, .05 * v, 'sine'); },
  burp: v => { wobble(95, 68, 1.0, .6 * v, 28, 18, 700); noise(.9, 300, 1, .22 * v); },
  fart: v => { wobble(70, 52, 1.3, .55 * v, 34 + Math.random() * 10, 26, 420); noise(1.2, 160, 1.5, .3 * v); },
  angry: v => wobble(260, 200, .7, .35 * v, 9, 40, 1400, 'bandpass'),
  scold: () => { wobble(180, 120, .9, .5, 6, 30, 1200, 'bandpass'); tone(1300, 1250, .2, .15, 'square'); },
  cough: v => { noise(.12, 900, 2, .5 * v); setTimeout(() => noise(.14, 800, 2, .45 * v), 160); },
  ting: (p, v) => tone(1800 * p, 1750 * p, .5, .18 * v, 'sine'),
  clank: (p, v) => { tone(620 * p, 560 * p, .18, .2 * v, 'square'); noise(.06, 3000, 2, .15 * v); },
  bell: () => { tone(880, 870, 1.2, .2, 'sine'); setTimeout(() => tone(1320, 1300, 1.2, .14, 'sine'), 120); },
  boing: () => tone(160, 420, .3, .2, 'sine'),
  good: () => tone(660, 990, .18, .12), tick: () => tone(1000, 1000, .05, .08, 'square')
};

// ---------- 3D ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0812); scene.fog = new THREE.Fog(0x0d0812, 14, 30);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 80);
const hostCam = new THREE.PerspectiveCamera(32, 1.35, .1, 30); // 主人の顔を映す小窓
scene.add(new THREE.HemisphereLight(0x9a8cc8, 0x1a0c14, .55));
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function canvasTex(w, h, draw, rx, ry) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rx) t.repeat.set(rx, ry); return t; }
const lam = c => new THREE.MeshLambertMaterial({ color: c });
const FOOD = [0x7a3e1d, 0xd9a066, 0xa8321e, 0x6b8e23, 0xe8d3a8, 0x8b4513];

// 席の位置（テーブルの真ん中が原点、テーブルは x 方向に長い）
const TABLE_H = 1.0, SIT_Y = 0;
function seatPos(i) { const side = i < 5 ? 0 : 1, col = i % 5; return { x: (col - 2) * 1.6, z: side ? -1.55 : 1.55, rot: side ? 0 : Math.PI, side, col }; }
function platePos(i) { const p = seatPos(i); return new THREE.Vector3(p.x, TABLE_H + .04, p.side ? -.72 : .72); }
function dishPos(d) { if (d.owner >= 0) { const p = seatPos(d.owner); return new THREE.Vector3(p.x, TABLE_H + .02, p.side ? -.38 : .38); } return new THREE.Vector3((d.col - 2) * 1.6, TABLE_H + .02, 0); }

const world = new THREE.Group(); scene.add(world); const chairBacks = [];
function buildRoom() {
  const W = 20, D = 13, H = 3.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6e1b26'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a3313e'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#c99a3c'; g.beginPath(); g.moveTo(w / 2, h / 2 - 20); g.lineTo(w / 2 + 20, h / 2); g.lineTo(w / 2, h / 2 + 20); g.lineTo(w / 2 - 20, h / 2); g.fill(); }, 5, 3) }));
  floor.rotation.x = -Math.PI / 2; world.add(floor);
  const wallTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#5a1f2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a2738'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h * .62); g.fillStyle = '#3b2216'; g.fillRect(0, h * .62, w, h * .38); g.fillStyle = '#c59a4a'; g.fillRect(0, h * .6, w, 6); }, 8, 1);
  const wm = new THREE.MeshLambertMaterial({ map: wallTex, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wm, wm, lam(0x1b1013), lam(0x1b1013), wm, wm]); room.position.y = H / 2; room.material[2].side = THREE.BackSide; room.material[3].side = THREE.BackSide; world.add(room);
  // 長いテーブル
  const cloth = lam(0xf6efe2), wood = lam(0x3b2216), gold = lam(0xc9a043);
  const top = new THREE.Mesh(new THREE.BoxGeometry(8.8, .08, 2.3), cloth); top.position.y = TABLE_H; world.add(top);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(8.84, .45, 2.34), cloth); skirt.position.y = TABLE_H - .25; world.add(skirt);
  const runner = new THREE.Mesh(new THREE.BoxGeometry(8.6, .01, .55), lam(0x8a1f2b)); runner.position.y = TABLE_H + .045; world.add(runner);
  for (const [x, z] of [[-4.2, -1], [4.2, -1], [-4.2, 1], [4.2, 1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, TABLE_H, 8), wood); l.position.set(x, TABLE_H / 2, z); world.add(l); }
  // ろうそく
  for (const x of [-2.4, 0, 2.4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .3, 8), lam(0xfff3d8)); c.position.set(x, TABLE_H + .2, 0); world.add(c); const st = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .06, 10), gold); st.position.set(x, TABLE_H + .06, 0); world.add(st); const fl = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a })); fl.position.set(x, TABLE_H + .4, 0); world.add(fl); const pl = new THREE.PointLight(0xffb45a, .9, 6, 2); pl.position.set(x, TABLE_H + .6, 0); world.add(pl); }
  for (const x of [-4, 4]) { const ch = new THREE.PointLight(0xffd49a, 1.0, 16, 1.6); ch.position.set(x, 3.3, 0); world.add(ch); const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a8 })); b.position.set(x, 3.4, 0); world.add(b); }
  for (const [x, z, c] of [[-9, 5, 0x8a3cff], [9, -5, 0xff2d6a]]) { const a = new THREE.PointLight(c, .8, 10, 2); a.position.set(x, 2.2, z); world.add(a); }
  // いす
  chairBacks.length = 0;
  for (let i = 0; i < 10; i++) { const p = seatPos(i), back = p.side ? -1 : 1; const seat = new THREE.Mesh(new THREE.BoxGeometry(.7, .1, .7), lam(0x6b2a3a)); seat.position.set(p.x, .62, p.z + back * .1); world.add(seat); const bk = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .1), wood); bk.position.set(p.x, .98, p.z + back * .45); world.add(bk); chairBacks[i] = bk; }
  const hc = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.5, .12), lam(0x8a1f2b)); hc.position.set(-5.75, 1.2, 0); hc.rotation.y = Math.PI / 2; world.add(hc); const hs = new THREE.Mesh(new THREE.BoxGeometry(.8, .1, .8), lam(0x8a1f2b)); hs.position.set(-5.4, .62, 0); world.add(hs);
  // 壁の肖像画
  for (const [x, z, r] of [[-5, -6.45, 0], [0, -6.45, 0], [5, -6.45, 0], [-9.95, 0, Math.PI / 2]]) { const t = canvasTex(128, 160, (g, w, h) => { g.fillStyle = '#b8913f'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c4f6b'; g.fillRect(12, 12, w - 24, h - 24); g.fillStyle = '#e6c6a2'; g.beginPath(); g.ellipse(64, 76, 26, 32, 0, 0, 7); g.fill(); g.fillStyle = '#2a1d16'; g.fillRect(44, 92, 40, 6); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, 2.2, z); m.rotation.y = r; world.add(m); }
}
buildRoom();

// 皿（席ごと）と大皿
const plates = [];
for (let i = 0; i < 10; i++) { const g = new THREE.Group(); g.position.copy(platePos(i)); const pl = new THREE.Mesh(new THREE.CylinderGeometry(.26, .2, .035, 18), lam(0xe9ebef)); g.add(pl); const food = []; for (let k = 0; k < 8; k++) { const a = k * 2.4, r = .05 + (k % 3) * .05; const f = new THREE.Mesh(new THREE.SphereGeometry(.06 + (k % 2) * .02, 8, 6), lam(FOOD[k % FOOD.length])); f.position.set(Math.cos(a) * r, .05 + Math.floor(k / 4) * .04, Math.sin(a) * r); g.add(f); food.push(f); } const gl = new THREE.Mesh(new THREE.CylinderGeometry(.045, .035, .2, 10), new THREE.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: .7 })); gl.position.set(.32, .1, i < 5 ? -.12 : .12); g.add(gl); world.add(g); plates.push({ g, food }); }
const PROPS = {}; const dishVis = new Map();
function dishMesh(kind) { const g = new THREE.Group(); const tray = new THREE.Mesh(new THREE.CylinderGeometry(.5, .45, .04, 24), lam(0xd0d3d8)); g.add(tray); const p = PROPS[kind]; if (p) { const m = p.clone(true); const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3()); const sc = .8 / Math.max(sz.x, sz.z); m.scale.setScalar(sc); m.position.y = -box.min.y * sc + .02; g.add(m); g.userData.body = m; } else { const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), lam(kind === 'cake' ? 0xf2a6c2 : 0xa0522d)); b.scale.y = .7; b.position.y = .2; g.add(b); g.userData.body = b; } world.add(g); return g; }
const aimRing = new THREE.Mesh(new THREE.RingGeometry(.3, .37, 32), new THREE.MeshBasicMaterial({ color: 0xffc93a, transparent: true, opacity: .9, side: THREE.DoubleSide, depthTest: false })); aimRing.rotation.x = -Math.PI / 2; aimRing.renderOrder = 9; aimRing.visible = false; scene.add(aimRing);

// ---------- キャラ ----------
const loader = new THREE.GLTFLoader();
const loadGlb = url => new Promise(res => loader.load(url, g => res(g), undefined, () => res(null)));
const MODELS = {}; const CH = 2.1;
async function loadModels() {
  for (const k of ['cake', 'pig']) { const g = await loadGlb(`models/prop-${k}.glb`); if (g) { g.scene.traverse(o => { if (o.isMesh && o.material && o.material.map) o.material.map.encoding = THREE.sRGBEncoding; }); PROPS[k] = g.scene; } }
  for (const [k, file, extra] of [['guest', 'guest3', ['guest3-sit', 'guest3-anims']], ['host', 'host', ['host-sit']], ['butler', 'butler3', ['butler3-walking_armature', 'butler3-anims']]]) {
    const base = await loadGlb(`models/${file}.glb`); if (!base) continue;
    const clips = {}; for (const e of extra) { const g = await loadGlb(`models/${e}.glb`); if (g) for (const c of g.animations) clips[c.name.replace(/^Armature\|/, '').replace(/\|baselayer$/, '')] = c; }
    base.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material && o.material.map) o.material.map.encoding = THREE.sRGBEncoding; } });
    MODELS[k] = { scene: base.scene, clips };
  }
  rebuildAll();
}
function clipNamed(clips, part) { const k = Object.keys(clips).find(n => n.toLowerCase().includes(part.toLowerCase())); return k ? clips[k] : null; }
function figure(kind) {
  const md = MODELS[kind]; const holder = new THREE.Group();
  if (!md) { const b = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(.35, .8, 4, 8) : new THREE.CylinderGeometry(.35, .35, 1.4, 10), lam(kind === 'butler' ? 0xa01c24 : 0x1a1418)); b.position.y = 1.0; holder.add(b); return { obj: holder, mixer: null, acts: {} }; }
  const sc = THREE.SkeletonUtils.clone(md.scene); sc.scale.setScalar(CH / 1.6); holder.add(sc);
  const mixer = new THREE.AnimationMixer(sc), acts = {};
  for (const [name, part] of [['sit', 'Sit_and_Drink'], ['shout', 'Sit_Shout'], ['idle', 'Idle'], ['walk', 'walking'], ['angry', 'Shouting_Angrily'], ['dance', 'FunnyDancing']]) { const c = clipNamed(md.clips, part); if (c) acts[name] = mixer.clipAction(c); }
  return { obj: holder, mixer, acts, cur: null };
}
function play(f, name, opt) { if (!f.mixer) return; const a = f.acts[name]; if (!a) return; if (f.cur === name && !(opt && opt.restart)) return; if (f.cur && f.acts[f.cur]) f.acts[f.cur].fadeOut(.2); a.reset(); a.setLoop(opt && opt.once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = opt && opt.speed || 1; if (opt && opt.frame != null) { a.time = a.getClip().duration * opt.frame; a.timeScale = 0; } a.fadeIn(.2).play(); f.cur = name; }
function setFade(v, a) { if (!v.fig || v.fadeA === a) return; v.fadeA = a; v.faded = a < 1; v.fig.obj.traverse(o => { if (!o.isMesh) return; if (!o.userData.own) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.userData.own = true; } for (const m of [].concat(o.material)) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; } }); }
const seatVis = [];
for (let i = 0; i < 10; i++) { const p = seatPos(i); const g = new THREE.Group(); g.position.set(p.x, SIT_Y, p.z); g.rotation.y = p.rot; scene.add(g); const body = new THREE.Group(); g.add(body); seatVis.push({ i, g, body, fig: null, size: 1, act: 0, key: -1, t: Math.random() * 5, shoutT: 0, lean: 0, turn: 0 }); }
const hostVis = { g: new THREE.Group(), fig: null, yaw: 0 }; hostVis.g.position.set(-5.3, SIT_Y, 0); scene.add(hostVis.g);
const butlerVis = { g: new THREE.Group(), fig: null, x: 0, z: 2.6 }; scene.add(butlerVis.g);
function rebuildAll() {
  for (const v of seatVis) { if (v.fig) v.body.remove(v.fig.obj); v.fig = figure('guest'); v.body.add(v.fig.obj); play(v.fig, 'sit', { frame: .3 }); }
  if (hostVis.fig) hostVis.g.remove(hostVis.fig.obj); hostVis.fig = figure('host'); hostVis.g.add(hostVis.fig.obj); play(hostVis.fig, 'sit', { frame: .3 });
  if (butlerVis.fig) butlerVis.g.remove(butlerVis.fig.obj); butlerVis.fig = figure('butler'); butlerVis.g.add(butlerVis.fig.obj); play(butlerVis.fig, 'walk');
  buildHero(); if (mode === 'lobby') renderLobby(lobbyNow);
}

// ---------- 粒・煙・波 ----------
const parts = [], clouds = [], waves = [];
const pGeo = new THREE.BoxGeometry(.05, .05, .05);
function burst(pos, n, colors, spd) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(pGeo, lam(colors[Math.floor(Math.random() * colors.length)])); m.position.copy(pos); m.scale.setScalar(1 + Math.random() * 1.5); scene.add(m); parts.push({ m, v: new THREE.Vector3((Math.random() - .5) * spd, Math.random() * spd, (Math.random() - .5) * spd), t: 1 }); } }
function fly(from, to, color) { const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), lam(color)); scene.add(m); parts.push({ m, from: from.clone(), to: to.clone(), t: .45, T: .45 }); }
function cloud(pos) { for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.18 + Math.random() * .2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9dbb3a, transparent: true, opacity: .45, depthWrite: false })); m.position.copy(pos).add(new THREE.Vector3((Math.random() - .5) * .4, Math.random() * .3, (Math.random() - .5) * .4)); scene.add(m); clouds.push({ m, v: new THREE.Vector3((Math.random() - .5) * .5, .25 + Math.random() * .2, (Math.random() - .5) * .5), t: 2.6 }); } }
function wave(pos, col) { const m = new THREE.Mesh(new THREE.TorusGeometry(.4, .04, 8, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false })); m.position.copy(pos); scene.add(m); waves.push({ m, t: 0 }); }
function headPos(i) { const p = seatPos(i), v = seatVis[i]; return new THREE.Vector3(p.x, 1.6 + .2 * (v.size - 1), p.z + (p.side ? .15 : -.15)); }

// ---------- 状態 ----------
let mode = 'title', isHost = false, solo = false, peer = null, hostConn = null; const conns = new Map();
let worker = null, mySeat = -1, names = {}, snapCount = 0, sendT = 0;
let view = { tm: 0, course: 1, seats: [], dishes: [], host: [0, 0, 2], butler: [0, 0, -1] };
let yaw = 0, pitch = .72, locked = false, aimKey = null, shake = 0;
const keys = {}; let bc = 0, fc = 0, dc = 0;
function show(id) { closeModal(); for (const s of ['mTitle', 'mLobby', 'roulette', 'result']) $(s).hidden = s !== id; document.body.classList.toggle('playing', id === null); }

addEventListener('keydown', e => {
  if (mode === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!keys[e.code] && mode === 'play') { if (e.code === 'KeyE') bc++; if (e.code === 'KeyF') fc++; if (e.code === 'KeyQ') dc++; }
  keys[e.code] = true;
  if (mode === 'play' && !locked && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) {} }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('mousedown', e => { if (mode !== 'play') return; if (!locked && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) {} } if (e.button === 0) keys.Mouse = true; });
addEventListener('mouseup', e => { if (e.button === 0) keys.Mouse = false; });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => { if (!locked) return; const k = settings.sens / 100; yaw = Math.max(-1.25, Math.min(1.25, yaw - e.movementX * .0024 * k)); pitch = Math.max(.15, Math.min(.95, pitch + e.movementY * .002 * k)); });
function myInput() { return { target: aimKey, held: !!(keys.Space || keys.Mouse), bc, fc, dc }; }

// ---------- ねらい ----------
function candidates() {
  const out = []; if (mySeat < 0) return out;
  const side = mySeat < 5 ? 0 : 1, col = mySeat % 5, o = side ? 0 : 1;
  const map = { own: [side, col], L: [side, col - 1], R: [side, col + 1], F: [o, col], FL: [o, col - 1], FR: [o, col + 1] };
  for (const [k, [sd, c]] of Object.entries(map)) if (c >= 0 && c <= 4) out.push({ key: k, pos: platePos(sd * 5 + c), seat: sd * 5 + c });
  view.dishes.forEach((d, i) => { if (d[5] > 0 && (d[4] === mySeat || Math.abs(d[2] - col) <= 2)) out.push({ key: 'dish' + i, pos: dishPos({ owner: d[4], col: d[2] }), dish: i }); });
  return out;
}
function updateAim() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); let best = null, bd = .32;
  for (const c of candidates()) { const v = c.pos.clone().sub(camera.position).normalize(); const a = Math.acos(Math.max(-1, Math.min(1, v.dot(dir)))); if (a < bd) { bd = a; best = c; } }
  aimKey = best ? best.key : null;
  aimRing.visible = !!best && mode === 'play'; if (best) { aimRing.position.copy(best.pos).y += .03; aimRing.material.color.set(best.key === 'own' ? 0x9dff3d : 0xffc93a); }
  return best;
}

// ---------- 通信 ----------
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ', pid = c => 'kaishoku-' + c;
function lobbyList() { const l = [{ name: playerName, host: true }]; for (const c of conns.values()) if (c.name) l.push({ name: c.name }); return l; }
function broadcast(m) { for (const c of conns.values()) if (c.conn.open) { try { c.conn.send(m); } catch (e) {} } }
function lobbyMsg(t) { $('lWait').hidden = false; $('lWait').textContent = t; }
function hostRoom() {
  initAudio(); isHost = true; solo = false; mode = 'lobby'; show('mLobby'); $('bStart').hidden = false; $('lWait').hidden = true; showCode('----'); renderLobby(lobbyList());
  if (!window.Peer) { lobbyMsg('通信の準備ができなかった'); return; }
  const code = Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
  peer = new Peer(pid(code));
  peer.on('open', () => showCode(code));
  peer.on('error', e => { if (e.type === 'unavailable-id') { peer.destroy(); hostRoom(); } else lobbyMsg('つながらなかった（' + e.type + '）'); });
  peer.on('connection', conn => { const rec = { conn, name: null, seat: -1 }; conns.set(conn.peer, rec);
    conn.on('data', m => { if (m.t === 'hello') { if (mode === 'play' || conns.size > 5) { conn.send({ t: 'full' }); return; } rec.name = String(m.name || 'ゲスト').slice(0, 10); renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); } else if (m.t === 'i' && rec.seat >= 0 && worker) worker.postMessage({ t: 'in', seat: rec.seat, raw: m }); });
    conn.on('close', () => { conns.delete(conn.peer); if (mode !== 'play') { renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); } }); });
}
function joinRoom() {
  initAudio(); const code = $('codeIn').value.trim().toUpperCase(); $('joinErr').textContent = '';
  if (code.length !== 4) { $('joinErr').textContent = '4文字の番号を入れてね'; return; }
  if (!window.Peer) { $('joinErr').textContent = '通信の準備ができなかった'; return; }
  isHost = false; solo = false; $('joinErr').textContent = 'つないでいる…'; peer = new Peer();
  peer.on('error', e => { $('joinErr').textContent = e.type === 'peer-unavailable' ? 'その番号の部屋が見つからない' : 'つながらなかった（' + e.type + '）'; });
  peer.on('open', () => { hostConn = peer.connect(pid(code), { reliable: true });
    hostConn.on('open', () => { hostConn.send({ t: 'hello', name: playerName }); mode = 'lobby'; show('mLobby'); showCode(code); $('bStart').hidden = true; lobbyMsg('ホストがはじめるのを待っている'); });
    hostConn.on('data', m => { if (m.t === 'lobby') { if (mode === 'result') { mode = 'lobby'; show('mLobby'); $('bStart').hidden = true; lobbyMsg('ホストがはじめるのを待っている'); clearPodium(); startAttract(); } renderLobby(m.list); } else if (m.t === 'full') { leave(); } else if (m.t === 'go') { names = m.names; begin(m.seat); } else if (m.t === 's') { snapCount++; applySnap(m); } else if (m.t === 'end') showResult(m.rows); });
    hostConn.on('close', () => { if (mode !== 'title') leave(); }); });
}
function leaveSeat() { chairBacks.forEach(b => { b.visible = true; }); }
function leave() { leaveSeat(); if (worker) worker.postMessage({ t: 'stop' }); mode = 'title'; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} if (peer) { try { peer.destroy(); } catch (e) {} } peer = null; hostConn = null; conns.clear(); show('mTitle'); clearPodium(); startAttract(); }
const PLAYER_SEATS = [0, 2, 4, 6, 8, 9];
function hostStart() {
  const humans = [{ rec: null, name: playerName }]; for (const c of conns.values()) if (c.name && c.conn.open) humans.push({ rec: c, name: c.name });
  const seats = PLAYER_SEATS.slice().sort(() => Math.random() - .5); names = {};
  humans.forEach((h, i) => { names[seats[i]] = h.name; if (h.rec) h.rec.seat = seats[i]; });
  const humanSeats = humans.map((h, i) => seats[i]), seed = Math.floor(Math.random() * 1e9);
  if (!worker) { worker = new Worker('dinner-worker.js'); worker.onmessage = e => { const m = e.data; if (m.t === 's') { if (mode === 'play' || mode === 'roulette') applySnap(m); if (!solo) broadcast(m); } else if (m.t === 'end') { const rows = m.rows.map(r => Object.assign(r, { name: names[r.seat] || 'CPU' })); if (!solo) broadcast({ t: 'end', rows }); showResult(rows); } }; }
  worker.postMessage({ t: 'start', seed, humanSeats, delay: 4200 });
  for (const h of humans) if (h.rec) { try { h.rec.conn.send({ t: 'go', seed, seat: h.rec.seat, names }); } catch (e) {} }
  begin(humanSeats[0]);
}

// ---------- 試合のはじまり：ルールのカード ----------
function begin(seat) {
  attract = null; mySeat = seat; mode = 'roulette'; show('roulette'); yaw = 0; pitch = .72; chairBacks.forEach((b, k) => { b.visible = k !== seat; }); view.tm = 0; view.course = 1;
  const c = $('rCard'); c.classList.remove('land'); void c.offsetWidth; c.classList.add('land'); c.querySelector('.ttl').textContent = '会食のルール';
  $('rIcon').innerHTML = ICON.fork; $('rName').textContent = '悪ふざけ会食'; $('rGoal').textContent = '主人と執事に見られていない隙に、悪ふざけで点を稼げ';
  $('rKeys').innerHTML = [['マウス', 'ねらう'], ['スペース長押し', '食べる・盗み食い・大皿を引き寄せる'], ['E', 'げっぷ'], ['F', 'おなら（隣のせいにできる）'], ['Q', '箸で食器をたたく']].map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('');
  const go = () => { if (mode === 'roulette') { mode = 'play'; show(null); } }; c.onclick = go; setTimeout(go, 4000);
  $('hRole').textContent = ''; $('hGoal').textContent = ''; $('keys').innerHTML = ''; $('pop').innerHTML = '';
  for (const v of seatVis) v.g.visible = true; hero.g.visible = false; lobbyGroup.visible = false;
}

// ---------- スナップショット ----------
function applySnap(m) {
  const prevCourse = view.course; view = m;
  if (m.course !== prevCourse && m.course > 1) { pop(COURSE[m.course - 1], 'good'); SFX.bell(); }
  for (const e of m.ev || []) onEvent(e);
}
function vol(i) { if (mySeat < 0) return .6; const a = seatPos(i), b = seatPos(mySeat); return Math.max(.2, 1 - Math.hypot(a.x - b.x, a.z - b.z) / 12); }
function onEvent(e) {
  const mine = e.seat === mySeat, i = e.seat;
  switch (e.type) {
    case 'bite': { const from = e.from != null ? e.from : -1; const to = headPos(i); if (e.dish != null) { const d = view.dishes.find(x => x[0] === e.dish); fly(dishPos({ owner: d ? d[4] : -1, col: d ? d[2] : 2 }), to, FOOD[Math.floor(Math.random() * 6)]); } else if (from >= 0) fly(platePos(from), to, FOOD[Math.floor(Math.random() * 6)]); if (!e.npc) { SFX.chew(mine ? 1 : vol(i) * .5); if (Math.random() < .3) SFX.slurp(mine ? 1 : vol(i) * .4); burst(to, 3, FOOD, 1.2); } if (mine && e.steal) shake = .08; break; }
    case 'burp': (mine ? SFX.burp(1) : SFX.burp(vol(i))); wave(headPos(i), 0x9dff3d); seatVis[i].shoutT = 1; break;
    case 'fart': SFX.fart(mine ? 1 : vol(i)); cloud(new THREE.Vector3(seatPos(i).x, .8, seatPos(i).z)); break;
    case 'blame': { seatVis[i].shoutT = 1.2; SFX.angry(vol(i)); if (e.farter === mySeat && i !== mySeat) pop('+45', 'good'); if (i === mySeat && e.farter !== mySeat) pop('人のせいにされた', 'bad'); break; }
    case 'caught': SFX.scold(); if (mine) { pop('-' + e.cut, 'bad'); shake = .6; } redFlash(i); break;
    case 'angry': SFX.angry(vol(i)); seatVis[i].shoutT = 1.4; break;
    case 'drum': { const p = .9 + (e.k % 4) * .12, t = e.target; (t % 2 ? SFX.ting : SFX.clank)(p, mine ? 1 : vol(i)); burst(platePos(t).add(new THREE.Vector3(0, .1, 0)), 1, [0xfff3c0], .8); break; }
    case 'cough': SFX.cough(.8); break;
    case 'pulled': if (mine) { pop('+15', 'good'); SFX.good(); } break;
    case 'refill': break;
  }
}
const flashes = [];
function redFlash(i) { const l = new THREE.PointLight(0xff2020, 3, 4); const p = seatPos(i); l.position.set(p.x, 2.6, p.z); scene.add(l); flashes.push({ l, t: .8 }); }
function pop(text, cls) { const d = document.createElement('div'); d.className = 'p o ' + (cls || ''); d.textContent = text; $('pop').prepend(d); while ($('pop').children.length > 3) $('pop').lastChild.remove(); setTimeout(() => { d.style.transition = 'opacity .3s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 300); }, 1600); }

// ---------- 見た目の更新 ----------
function updateScene(dt) {
  const S = view.seats;
  for (const v of seatVis) {
    const s = S[v.i]; v.t += dt; if (!s) continue;
    const [food, , , size, act, key, angry] = s; v.size += (size - v.size) * Math.min(1, dt * 4);
    plates[v.i].food.forEach((f, k) => { f.visible = k < food; });
    const sx = Math.pow(v.size, .75), sy = Math.pow(v.size, .2);
    // 盗み食い・大皿のときは、その方向へ体を向けて乗り出す
    let tTurn = 0, tLean = 0;
    if (act === 2 || act === 3 || act === 4) { const p = seatPos(v.i); let tp; const k = KEYS[key]; if (k && k.startsWith('dish')) { const d = view.dishes[+k.slice(4)]; tp = d ? dishPos({ owner: d[4], col: d[2] }) : platePos(v.i); } else { const t = window.__targetOf ? window.__targetOf(v.i, k) : v.i; tp = platePos(t); } const lx = tp.x - p.x, lz = tp.z - p.z; tTurn = Math.atan2(lx, lz) - p.rot; while (tTurn > Math.PI) tTurn -= Math.PI * 2; while (tTurn < -Math.PI) tTurn += Math.PI * 2; tLean = act === 3 ? .5 : .35; }
    else if (act === 1) tLean = .25;
    v.turn += (tTurn - v.turn) * Math.min(1, dt * 8); v.lean += (tLean - v.lean) * Math.min(1, dt * 8);
    v.body.rotation.set(v.lean + (act ? Math.sin(v.t * 18) * .05 : 0), v.turn, 0);
    let shoutK = 0; if (v.shoutT > 0) { v.shoutT -= dt; shoutK = v.shoutT; }
    v.body.scale.set(sx * (1 + Math.sin(v.t * 40) * .04 * shoutK), sy, sx);
    if (v.fig && v.fig.mixer) { if (shoutK > 0 || angry) play(v.fig, 'shout'); else if (act) play(v.fig, 'sit', { speed: 2.2 }); else play(v.fig, 'sit', { frame: .3 }); v.fig.mixer.update(dt); }
    if (v.i === mySeat && mode === 'play') setFade(v, .35); else if (v.faded) setFade(v, 1);
  }
  // 大皿
  const seen = new Set();
  view.dishes.forEach(d => { const [id, kind, col, , owner, left, pull] = d; seen.add(id); let g = dishVis.get(id); if (!g) { g = dishMesh(kind); g.position.copy(dishPos({ owner, col })); dishVis.set(id, g); }
    const want = dishPos({ owner, col }); if (pull >= 0) { const p = platePos(pull); want.lerp(p, .2 + Math.sin(performance.now() / 60) * .03); } g.position.lerp(want, Math.min(1, dt * 5)); const k = Math.max(.2, left / 12); if (g.userData.body) g.userData.body.scale.setScalar((g.userData.base || (g.userData.base = g.userData.body.scale.x)) * (.5 + .5 * k)); g.visible = left > 0; });
  for (const [id, g] of dishVis) if (!seen.has(id)) { world.remove(g); dishVis.delete(id); }
  // 主人：見ている所へ体ごと向く。手元を見ている時はうつむく
  const [hs, hside, hcol] = view.host; const tp = new THREE.Vector3((hcol - 2) * 1.6, 0, hside ? -1.55 : 1.55);
  let hy = hs === 0 ? Math.PI / 2 : Math.atan2(tp.x - hostVis.g.position.x, tp.z - hostVis.g.position.z);
  let d = hy - hostVis.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; hostVis.yaw += d * Math.min(1, dt * (hs === 1 ? 10 : 6));
  hostVis.g.rotation.set(hs === 0 ? .25 : -.05, hostVis.yaw, 0);
  if (hostVis.fig && hostVis.fig.mixer) { play(hostVis.fig, hs === 1 ? 'shout' : 'sit', hs === 1 ? { speed: 1.5 } : { frame: .3 }); hostVis.fig.mixer.update(dt); }
  // 執事：まわりを歩く
  const [bu, bserve] = view.butler; const bp = butlerXZ(bu); const prev = butlerVis.g.position.clone();
  butlerVis.g.position.x += (bp.x - butlerVis.g.position.x) * Math.min(1, dt * 6); butlerVis.g.position.z += (bp.z - butlerVis.g.position.z) * Math.min(1, dt * 6);
  const mv = butlerVis.g.position.clone().sub(prev); if (mv.lengthSq() > 1e-6 && !bserve) butlerVis.g.rotation.y = Math.atan2(mv.x, mv.z); else if (bserve) butlerVis.g.rotation.y = Math.atan2(-bp.x * 0, -bp.z);
  if (butlerVis.fig && butlerVis.fig.mixer) { play(butlerVis.fig, bserve ? 'idle' : 'walk'); butlerVis.fig.mixer.update(dt); }
  fxStep(dt);
}
function butlerXZ(u) { u = ((u % 14) + 14) % 14; if (u < 5) return { x: (u - 2) * 1.6, z: 2.7 }; if (u < 7) return { x: 4.9, z: 2.7 - (u - 5) * 2.7 }; if (u < 12) return { x: (11 - u - 2) * 1.6, z: -2.7 }; return { x: -4.9 + 0 * u, z: -2.7 + (u - 12) * 2.7 }; }
function fxStep(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; } if (p.to) { const u = 1 - p.t / p.T; p.m.position.lerpVectors(p.from, p.to, u); p.m.position.y += Math.sin(u * Math.PI) * .4; } else { p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < .03) { p.m.position.y = .03; p.v.set(0, 0, 0); } } }
  for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.t -= dt; c.m.position.addScaledVector(c.v, dt); c.m.scale.multiplyScalar(1 + dt * .35); c.m.material.opacity = .45 * Math.min(1, c.t / 1.5); if (c.t <= 0) { scene.remove(c.m); clouds.splice(i, 1); } }
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; const k = w.t / .8; w.m.scale.setScalar(1 + k * 5); w.m.material.opacity = .8 * (1 - k); w.m.lookAt(camera.position); if (k >= 1) { scene.remove(w.m); waves.splice(i, 1); } }
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t -= dt; f.l.intensity = 3 * Math.max(0, f.t / .8); if (f.t <= 0) { scene.remove(f.l); flashes.splice(i, 1); } }
}

// ---------- カメラ：自分の席の後ろから ----------
let camNear = false;
function updateCamera(dt) {
  if (mySeat < 0) return; const p = seatPos(mySeat), back = p.side ? -1 : 1;
  const base = p.side ? 0 : Math.PI; // テーブルの方向
  const a = base + yaw, dirX = Math.sin(a), dirZ = Math.cos(a);
  const cam = new THREE.Vector3(p.x - dirX * .9 + Math.cos(a) * .35, 3.15 + .3 * (Math.pow(view.seats[mySeat] ? view.seats[mySeat][3] : 1, .5) - 1), p.z - dirZ * .9 - Math.sin(a) * .35);
  camera.position.lerp(cam, Math.min(1, dt * 10));
  const look = new THREE.Vector3(cam.x + dirX * 3, cam.y - Math.tan(pitch) * 3, cam.z + dirZ * 3);
  camera.lookAt(look);
  if (shake > 0) { shake = Math.max(0, shake - dt); camera.position.x += (Math.random() - .5) * shake * .4; camera.position.y += (Math.random() - .5) * shake * .4; }
  camNear = false;
}

// ---------- HUD ----------
let lastTick = -1;
function hud() {
  const left = Math.max(0, 300 - view.tm), m = Math.floor(left / 60), s = Math.floor(left % 60);
  $('hTime').textContent = m + ':' + String(s).padStart(2, '0'); $('hTime').classList.toggle('low', left < 30);
  if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); SFX.tick(); }
  const me = view.seats[mySeat]; if (!me) return;
  $('hScore').textContent = me[1] + ' 点';
  const players = PLAYER_SEATS.map(i => view.seats[i] ? view.seats[i][1] : 0); const rank = players.filter(x => x > me[1]).length + 1; $('hRank').textContent = rank + '位 / ' + players.length + '人';
  $('hRole').textContent = COURSE[view.course - 1] || '';
  $('hGoal').textContent = me[2] ? '✕'.repeat(Math.min(5, me[2])) : '';
  const best = updateAim(); let pr = '';
  if (best) { if (best.key === 'own') pr = '<b>スペース</b> 食べる'; else if (best.dish != null) pr = view.dishes[best.dish][4] === mySeat ? '<b>スペース</b> 大皿を食べる' : '<b>スペース長押し</b> 引き寄せる'; else pr = '<b>スペース</b> 盗み食い'; }
  $('prompt').hidden = !pr; if (pr && $('prompt').innerHTML !== pr) $('prompt').innerHTML = pr;
  $('cool').innerHTML = [['E', 'げっぷ', me[8]], ['F', 'おなら', me[9]], ['Q', 'ドラム', 0]].map(([k, n, c]) => `<span class="${c > 0 ? 'wait' : ''}"><kbd>${k}</kbd>${n}${c > 0 ? ' ' + Math.ceil(c) : ''}</span>`).join('');
}

// ---------- ホーム・待合室・結果 ----------
const hero = { g: new THREE.Group(), fig: null, t: 0, jump: 0 }; scene.add(hero.g); hero.g.position.set(0, 0, 4.6);
function buildHero() { if (hero.fig) hero.g.remove(hero.fig.obj); hero.fig = figure('guest'); hero.g.add(hero.fig.obj); play(hero.fig, 'idle'); }
for (const b of document.querySelectorAll('#mTitle .btn')) b.addEventListener('mouseenter', () => { hero.jump = 1; });
const lobbyGroup = new THREE.Group(); scene.add(lobbyGroup); let lobbyFigs = [], lobbyNow = [];
function textSprite(text, color, size) { const ff = '800 64px ' + getComputedStyle(document.body).fontFamily; const m = document.createElement('canvas').getContext('2d'); m.font = ff; const w = Math.max(96, Math.ceil(m.measureText(text).width + 40)); const c = document.createElement('canvas'); c.width = w; c.height = 96; const g = c.getContext('2d'); g.font = ff; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#1a0d12'; g.strokeText(text, w / 2, 50); g.fillStyle = color; g.fillText(text, w / 2, 50); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(size * w / 96, size, 1); s.renderOrder = 10; return s; }
function renderLobby(list) {
  lobbyNow = list; $('lCount').textContent = list.length + ' / 6人';
  while (lobbyGroup.children.length) lobbyGroup.remove(lobbyGroup.children[0]); lobbyFigs = [];
  list.forEach((p, i) => { const f = figure('guest'); play(f, 'idle'); const g = new THREE.Group(); g.add(f.obj); g.position.set((i - (list.length - 1) / 2) * 1.5, 0, 4.4); const tag = textSprite(p.name, p.host ? '#ffc93a' : '#fff8ec', .46); tag.position.y = 2.65; g.add(tag); lobbyGroup.add(g); lobbyFigs.push({ g, f, t: i * 1.3 }); });
}
$('bCopy').onclick = () => { try { navigator.clipboard.writeText(roomCode).then(() => { $('bCopy').textContent = 'コピーした'; setTimeout(() => $('bCopy').textContent = '番号をコピー', 1500); }, () => {}); } catch (e) {} };
const podium = new THREE.Group(); scene.add(podium); let podiumFigs = [];
function clearPodium() { while (podium.children.length) podium.remove(podium.children[0]); podiumFigs = []; }
function showResult(rows) {
  mode = 'result'; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
  show('result'); const rank = rows.findIndex(r => r.seat === mySeat) + 1;
  $('resTitle').textContent = rank === 1 ? 'あなたの勝ち！' : rank + '位';
  const box = $('resRows'); box.innerHTML = '';
  rows.forEach((r, i) => { const d = document.createElement('div'); d.className = 'rrow' + (r.seat === mySeat ? ' me' : ''); d.style.animationDelay = (i * .09) + 's';
    const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = i + 1; const ri = document.createElement('span'); ri.className = 'ri'; ri.innerHTML = ICON.mask;
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.seat === mySeat ? r.name + '（あなた）' : r.name; const sm = document.createElement('small'); const st = r.stats; sm.textContent = `盗み食い${st.stole}・げっぷ${st.burps}・おなら${st.farts}・バレた${st.caught}`; nm.appendChild(sm);
    const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = r.score; d.append(rk, ri, nm, sc); box.appendChild(d); });
  $('bAgain').textContent = isHost ? (solo ? 'もう一度' : '待合室にもどる') : 'ホストを待つ'; $('bAgain').disabled = !isHost;
  clearPodium(); const spots = [[-1.4, .9, 0xffc93a], [-2.9, .6, 0xd6d9e0], [.1, .4, 0xd08a4a]];
  rows.slice(0, 3).forEach((r, i) => { const [x, h, col] = spots[i]; const blk = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.2), lam(col)); blk.position.set(x, h / 2, 4.6); podium.add(blk); const f = figure('guest'); play(f, i === 0 ? 'dance' : 'idle'); const g = new THREE.Group(); g.add(f.obj); g.position.set(x, h, 4.6); const sz = Math.pow(view.seats[r.seat] ? view.seats[r.seat][3] : 1, .75); g.scale.set(sz, 1, sz); const tag = textSprite(r.name, r.seat === mySeat ? '#ffc93a' : '#fff8ec', .42); tag.position.y = 2.65; g.add(tag); podium.add(g); podiumFigs.push({ g, f, t: i }); });
  rank === 1 ? SFX.good() : SFX.tick();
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
$('bAgain').onclick = () => { if (!isHost) return; clearPodium(); if (solo) hostStart(); else { startAttract(); mode = 'lobby'; show('mLobby'); $('bStart').hidden = false; $('lWait').hidden = true; renderLobby(lobbyList()); broadcast({ t: 'lobby', list: lobbyList() }); } };
$('bResBack').onclick = () => leave();

// ---------- タイトルの背景：CPU だけの会食 ----------
let attract = null;
function startAttract() { attract = createDinner({ rng: mul32(777) }); mySeat = -1; for (const v of seatVis) v.g.visible = true; }
window.__targetOf = (i, k) => { const s = { side: i < 5 ? 0 : 1, col: i % 5 }; const o = s.side ? 0 : 1; const m = { own: [s.side, s.col], L: [s.side, s.col - 1], R: [s.side, s.col + 1], F: [o, s.col], FL: [o, s.col - 1], FR: [o, s.col + 1] }[k]; return m && m[1] >= 0 && m[1] <= 4 ? m[0] * 5 + m[1] : i; };
function attractSnap() { const S = attract.S; const ACT = { own: 1, steal: 2, pull: 3, dish: 4 }, KI = k => KEYS.indexOf(k), HS = { down: 0, turn: 1, look: 2, scan: 3 };
  const m = { tm: S.time, course: S.course, seats: S.seats.map(s => [s.food, s.score, s.strikes, s.size, s.act ? ACT[s.act.type] : 0, s.act ? KI(s.act.key) : -1, s.angryT > 0 ? 1 : 0, 0, 0, 0]), dishes: S.dishes.map(d => [d.id, d.kind, d.col, d.side == null ? -1 : d.side, d.owner, d.left, d.pull == null ? -1 : d.pull]), host: [HS[S.host.state], S.host.side, S.host.state === 'scan' ? S.host.scan : S.host.col], butler: [S.butler.u, S.butler.state === 'serve' ? 1 : 0, S.butler.serving], ev: [] };
  for (const e of S.events) if (['burp', 'fart', 'angry', 'caught'].includes(e.type)) m.ev.push(e); S.events.length = 0; return m; }

// ---------- ループ ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (mode === 'play' || mode === 'roulette') {
    if (mode === 'play') { const mi = myInput(); if (isHost && worker) worker.postMessage({ t: 'in', seat: mySeat, raw: mi }); else if (hostConn && hostConn.open) { sendT += dt; if (sendT >= 1 / 30) { sendT = 0; try { hostConn.send(Object.assign({ t: 'i' }, mi)); } catch (e) {} } } }
    updateScene(dt); updateCamera(dt); hud();
  } else if (mode === 'title' || mode === 'lobby') {
    if (attract) { attract.step(dt, {}); if (attract.S.over) startAttract(); const m = attractSnap(); view = m; for (const e of m.ev) { if (e.type === 'burp') wave(headPos(e.seat), 0x9dff3d); if (e.type === 'fart') cloud(new THREE.Vector3(seatPos(e.seat).x, .8, seatPos(e.seat).z)); } updateScene(dt); }
    if (mode === 'title') { hero.g.visible = true; hero.t += dt; hero.jump = Math.max(0, hero.jump - dt * 2.2); hero.g.rotation.y = Math.sin(hero.t * .7) * .3; if (hero.fig) { hero.fig.obj.position.y = Math.sin(hero.jump * Math.PI) * .45; if (hero.fig.mixer) hero.fig.mixer.update(dt); } camera.position.set(.3 + Math.sin(now / 5000) * .2, 1.8, 7.9); camera.lookAt(.3, 1.45, 3.5); }
    else { hero.g.visible = false; for (const o of lobbyFigs) { o.t += dt; o.g.rotation.y = Math.sin(o.t * .9) * .3; if (o.f.mixer) o.f.mixer.update(dt); } camera.position.set(0, 2.2, 9.2); camera.lookAt(0, 1.4, 4.4); }
  } else if (mode === 'result') { for (const o of podiumFigs) { o.t += dt; if (o.f.mixer) o.f.mixer.update(dt); } camera.position.set(-1.2, 2.6, 9.6); camera.lookAt(-1.4, 1.8, 4.6); fxStep(dt); }
  lobbyGroup.visible = mode === 'lobby'; podium.visible = mode === 'result'; if (mode !== 'title') hero.g.visible = false;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.render(scene, camera);
  if (mode === 'play') { // 画面の上に主人の顔のワイプ
    const w = Math.round(Math.min(260, innerWidth * .2)), h = Math.round(w / 1.35), x = Math.round(innerWidth / 2 - w / 2), y = innerHeight - h - 74;
    const hp = hostVis.g.position, f = hostVis.yaw; hostCam.position.set(hp.x + Math.sin(f) * 2.2, 1.75, hp.z + Math.cos(f) * 2.2); hostCam.lookAt(hp.x, 1.6, hp.z);
    renderer.setScissorTest(true); renderer.setScissor(x - 4, y - 4, w + 8, h + 8); renderer.setClearColor(0x1a0d12); renderer.clear(); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h); renderer.render(scene, hostCam); renderer.setScissorTest(false); }
  requestAnimationFrame(frame);
}
rebuildAll(); startAttract(); show('mTitle'); requestAnimationFrame(frame); loadModels();

// 開発用
if (location.hash === '#dbg-home') setTimeout(() => { document.title = 'done'; }, 5000);
if (location.hash === '#dbg-solo') { isHost = true; solo = true; hostStart(); setTimeout(() => { mode = 'play'; show(null); }, 300); setTimeout(() => { document.title = 'done'; }, 9000); }
const dh = location.hash.match(/^#dbg-host$/), dj = location.hash.match(/^#dbg-join-([A-Z]{4})$/);
if (dh) { hostRoom(); const w = setInterval(() => { if ([...conns.values()].some(c => c.name)) { clearInterval(w); setTimeout(() => hostStart(), 800); } }, 300); }
if (dj) { $('codeIn').value = dj[1]; joinRoom(); }
window.__ky = { get snaps() { return snapCount; }, get code() { return roomCode; }, get mode() { return mode; }, get me() { return { seat: mySeat, id: mySeat }; }, pos(i) { const s = view.seats[i]; return s ? s.join(',') : ''; } };
})();
