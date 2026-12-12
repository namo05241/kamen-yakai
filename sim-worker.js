// 試合を進める専用の処理。ホストのタブが裏に回っても止まらないように Worker で動かす
importScripts('logic.js');
const ACT = { '': 0, nibble: 1, view: 2, chat: 3, gulp: 4, gulp2: 5, steal: 6, deface: 7, serve: 8, look: 9 };
const SEND_EV = { shout: 1, bump: 1, empty: 1, catch: 1, wrong: 1, steal: 1, deface: 1, photo: 1, photo0: 1, notice: 1, drinkmiss: 1, serve: 1, bite: 1, miss: 1 };
const mul32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let lastIv = -1, lastMv = -1, G = null, timer = null, last = 0, acc = 0, snapAcc = 0, ev = [];
const inputs = new Map(); // slot → {raw, ac, tc}

function toLogic(raw, st, first) {
  const o = { mx: raw.mx, my: raw.my, run: raw.run, actHeld: raw.actHeld, actPressed: first && raw.ac > st.ac, throwPressed: first && raw.tc > st.tc };
  if (first) { st.ac = raw.ac; st.tc = raw.tc; }
  if (raw.aim) o.aim = { x: raw.aim[0], y: raw.aim[1] };
  if (raw.ta) o.throwAt = { x: raw.ta[0], y: raw.ta[1] };
  return o;
}
function snapshot() {
  const c = G.chars.map(ch => { const a = ch.act; let t = a ? a.type : ''; if (t === 'gulp' && a.t > G.TUNE.normalEat) t = 'gulp2'; let prog = 0; if (a) prog = a.type === 'gulp' ? a.bite / G.TUNE.biteEvery : Math.min(1, a.t / (a.dur || 1));
    return [ch.id, Math.round(ch.x), Math.round(ch.y), +ch.face.toFixed(2), +ch.size.toFixed(2), ACT[t] || 0, +prog.toFixed(2), ch.hand ? 1 : 0, ch.caught > 0 ? 1 : 0, Math.round(ch.moving), ch.flash > 0.2 ? 1 : 0, (ch.kind === 'butler' && ch.brain && ch.brain.state === 'chase' && ch.brain.chase != null) ? 1 : 0, ch.down > 0 ? 1 : 0]; });
  const m = { t: 's', tm: +G.S.time.toFixed(2), c, pd: G.portraits.map(p => p.defaced ? 1 : 0).join(''), pf: G.platters.map(p => p.left > 0 ? 1 : 0).join(''), sc: G.S.slots.map(s => s.score), ev };
  if (G.S.itemsVer !== lastIv) { lastIv = G.S.itemsVer; m.il = G.items.map(i => [i.id, i.kind, i.tx, i.ty, i.tw, i.th]); }
  if (G.S.marksVer !== lastMv) { lastMv = G.S.marksVer; m.mk = G.S.marks.map(k => [k.id, Math.round(k.x), Math.round(k.y), k.nx, k.ny, k.k]); }
  ev = []; return m;
}
function endRows() {
  return G.S.ranking.map(c => { const slot = G.S.slots.indexOf(c); let did = ''; if (c.role === 'gourmand') did = c.bites + '口食べた'; else if (c.role === 'thief') did = 'お宝' + c.steals + '個'; else if (c.role === 'vandal') did = '落書き' + c.defaces + '枚'; else if (c.role === 'paparazzi') did = '写真' + c.photos + '枚'; else did = '捕まえた' + c.catches + '人・人ちがい' + c.wrong + '回'; if (c.role !== 'butler' && c.timesCaught) did += '・つまみ出され' + c.timesCaught + '回';
    return { slot, role: c.role, score: c.score, did }; });
}
function tick() {
  const now = performance.now(); const dt = Math.min(0.25, (now - last) / 1000); last = now; acc += dt; snapAcc += dt;
  let first = true;
  while (acc >= 1 / 60) {
    const inp = {};
    for (const [slot, st] of inputs) if (st.raw) inp[G.S.slots[slot].id] = toLogic(st.raw, st, first);
    G.step(1 / 60, inp); first = false; acc -= 1 / 60;
    for (const e of G.S.events) if (SEND_EV[e.type]) ev.push(e);
    G.S.events.length = 0;
    if (G.S.over) break;
  }
  if (snapAcc >= 1 / 30) { snapAcc = 0; postMessage(snapshot()); }
  if (G.S.over) { clearInterval(timer); timer = null; postMessage(snapshot()); postMessage({ t: 'end', rows: endRows() }); }
}
onmessage = e => {
  const m = e.data;
  if (m.t === 'start') {
    if (timer) clearInterval(timer);
    G = createGame({ rng: mul32(m.seed), humanSlots: m.humanSlots }); inputs.clear(); ev = []; lastMv = -1; lastIv = -1;
    for (const s of m.humanSlots) inputs.set(s, { raw: null, ac: 0, tc: 0 });
    if (m.dbg) dbg(m.dbg);
    last = performance.now() + (m.delay || 0); acc = 0; snapAcc = 0;
    setTimeout(() => { last = performance.now(); timer = setInterval(tick, 1000 / 60); }, m.delay || 0);
  } else if (m.t === 'in') { const st = inputs.get(m.slot); if (st) { if (!st.raw) { st.ac = m.raw.ac; st.tc = m.raw.tc; } st.raw = m.raw; } }
  else if (m.t === 'stop') { if (timer) clearInterval(timer); timer = null; G = null; }
};
// 開発用：少し進めて、役ごとに見せたい場面を作る
function dbg(role) {
  const mc = G.S.human; for (let i = 0; i < 60 * 12; i++) G.step(1 / 60, {}); G.S.events.length = 0;
  if (role === 'gourmand') { const p = G.platters[3]; p.left = 30; mc.x = p.x; mc.y = p.y + 34; for (let i = 0; i < 60 * 4; i++) G.step(1 / 60, { [mc.id]: { actHeld: true } }); }
  if (role === 'thief') { const it = G.items.find(x => x.kind === 'car'); mc.x = it.x; mc.y = it.y + it.h / 2 + 22; for (let i = 0; i < 60 * 2; i++) G.step(1 / 60, { [mc.id]: { actHeld: true } }); mc.size = 4; }
  G.S.events.length = 0;
}
