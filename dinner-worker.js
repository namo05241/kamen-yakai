// 会食の試合を進める専用の処理（ホストのタブが裏でも止まらないように Worker で動かす）
importScripts('dinner.js');
const mul32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ACT = { own: 1, steal: 2, pull: 3, dish: 4 };
const KEYS = ['own', 'L', 'R', 'F', 'FL', 'FR', 'dish0', 'dish1'];
const HS = { down: 0, turn: 1, look: 2, scan: 3 };
let G = null, timer = null, last = 0, acc = 0, snapAcc = 0, ev = [];
const inputs = new Map();
function toIn(raw, st, first) {
  const o = { target: raw.target, held: !!raw.held, burp: first && raw.bc > st.bc, fart: first && raw.fc > st.fc, drum: first && raw.dc > st.dc };
  if (first) { st.bc = raw.bc; st.fc = raw.fc; st.dc = raw.dc; }
  return o;
}
function snapshot() {
  const S = G.S, h = S.host, b = S.butler;
  const m = { t: 's', tm: +S.time.toFixed(2), course: S.course,
    seats: S.seats.map(s => [s.food, s.score, s.strikes, +s.size.toFixed(2), s.act ? ACT[s.act.type] : 0, s.act ? KEYS.indexOf(s.act.key) : -1, s.angryT > 0 ? 1 : 0, s.smellT > 0 ? 1 : 0, Math.max(0, +s.burpCool.toFixed(1)), Math.max(0, +s.fartCool.toFixed(1))]),
    dishes: S.dishes.map(d => [d.id, d.kind, d.col, d.side == null ? -1 : d.side, d.owner, d.left, d.pull == null ? -1 : d.pull]),
    host: [HS[h.state], h.side, +(h.state === 'scan' ? h.scan : h.col).toFixed(2)],
    butler: [+b.u.toFixed(2), b.state === 'serve' ? 1 : 0, b.serving], ev };
  ev = []; return m;
}
function tick() {
  const now = performance.now(); const dt = Math.min(.25, (now - last) / 1000); last = now; acc += dt; snapAcc += dt;
  let first = true;
  while (acc >= 1 / 60) {
    const inp = {}; for (const [seat, st] of inputs) if (st.raw) inp[seat] = toIn(st.raw, st, first);
    G.step(1 / 60, inp); first = false; acc -= 1 / 60;
    for (const e of G.S.events) ev.push(e); G.S.events.length = 0;
    if (G.S.over) break;
  }
  if (snapAcc >= 1 / 30) { snapAcc = 0; postMessage(snapshot()); }
  if (G.S.over) { clearInterval(timer); timer = null; postMessage(snapshot()); postMessage({ t: 'end', rows: G.S.ranking.map(s => ({ seat: s.i, score: s.score, stats: s.stats })) }); }
}
onmessage = e => {
  const m = e.data;
  if (m.t === 'start') {
    if (timer) clearInterval(timer);
    G = createDinner({ rng: mul32(m.seed), humanSeats: m.humanSeats }); inputs.clear(); ev = [];
    for (const s of m.humanSeats) inputs.set(s, { raw: null, bc: 0, fc: 0, dc: 0 });
    setTimeout(() => { last = performance.now(); acc = 0; timer = setInterval(tick, 1000 / 60); }, m.delay || 0);
  } else if (m.t === 'in') { const st = inputs.get(m.seat); if (st) { if (!st.raw) { st.bc = m.raw.bc; st.fc = m.raw.fc; st.dc = m.raw.dc; } st.raw = m.raw; } }
  else if (m.t === 'stop') { if (timer) clearInterval(timer); timer = null; G = null; }
};
