// 会食シミュレーター：ルールと CPU の動き（画面に依存しない。ホストの Worker とシミュレーションで共用）
// 長いテーブルに10席。上座に主人、まわりを執事が歩く。見られていない隙に悪ふざけをして点を稼ぐ。
function createDinner(opts) {
  opts = opts || {};
  const R = opts.rng || Math.random;
  const rr = (a, b) => a + R() * (b - a);
  const pick = a => a[Math.floor(R() * a.length)];
  const T = Object.assign({
    match: 300, courses: 3,
    ownEvery: 0.7, ownPts: 2,
    stealEvery: 1.0, stealPts: 7,
    pullDur: 2.4, pullPts: 15, dishEvery: 0.8, dishPts: 10, dishBites: 12,
    burpPts: 20, burpCool: 8, fartCool: 14, fartPts: 15, blamePts: 45, blameDelay: 1.6,
    drumPts: 2, drumMax: 30, drumLoud: 9,
    caughtCut: 0.25, plateFull: 8, refillAt: 2,
    growBite: 0.012, autoBurp: 0.025,
    hostDown: [4, 8], alertMin: 2.2, alertChance: .5, hostTurn: 0.7, hostLook: [2, 3.5], hostScanTime: 3.2,
    butlerSpeed: 1.1, butlerServe: 2.2, npcAnger: 2
  }, opts.tune || {});

  // 席：0〜4 が手前の列（向こうを向く）、5〜9 が奥の列。x は 0..4
  const seats = [];
  const playerSeats = opts.playerSeats || [0, 2, 4, 6, 8, 9]; // プレイヤー（人か CPU）の席
  for (let i = 0; i < 10; i++) {
    const side = i < 5 ? 0 : 1, col = i % 5;
    seats.push({ i, side, col, kind: playerSeats.includes(i) ? 'player' : 'npc', human: false, food: T.plateFull, score: 0, strikes: 0, size: 1,
      act: null, burpCool: rr(2, 5), fartCool: rr(4, 8), drumT: 0, drumCount: 0, angryT: 0, smellT: 0,
      stats: { own: 0, stole: 0, dish: 0, burps: 0, farts: 0, blames: 0, drums: 0, caught: 0, stolenFrom: 0 },
      bot: { nerve: rr(.4, .9), greed: rr(.5, 1), aware: rr(.7, .95), plan: null, t: rr(.5, 2) } });
  }
  for (const i of opts.humanSeats || []) seats[i].human = true;
  const at = (side, col) => (col < 0 || col > 4) ? null : seats[side * 5 + col];
  // ねらえる相手：自分・左右・向かい・向かいの左右・大皿
  function targetOf(s, key) {
    const o = s.side ? 0 : 1;
    switch (key) {
      case 'own': return s;
      case 'L': return at(s.side, s.col - 1); case 'R': return at(s.side, s.col + 1);
      case 'F': return at(o, s.col); case 'FL': return at(o, s.col - 1); case 'FR': return at(o, s.col + 1);
    }
    return null;
  }

  const S = { time: 0, over: false, course: 1, events: [], seats, dishes: [], host: null, butler: null, ranking: null, tune: T };
  const ev = (type, s, extra) => S.events.push(Object.assign({ type, seat: s ? s.i : -1, t: S.time }, extra || {}));

  // 大皿（テーブルの真ん中に2つ）
  const DISH_KIND = ['pig', 'pig', 'cake'];
  let dishId = 0;
  function serveDishes() { S.dishes = [{ id: ++dishId, kind: DISH_KIND[S.course - 1], col: 1, owner: -1, left: T.dishBites, pull: null }, { id: ++dishId, kind: DISH_KIND[S.course - 1], col: 3, owner: -1, left: T.dishBites, pull: null }]; }
  serveDishes();

  // 主人：手元を見る → 咳ばらい（向く前の合図）→ 客席の3席を見る／列を見回す
  const host = S.host = { state: 'down', t: rr(...T.hostDown), side: 0, col: 2, scan: 0, alertTo: null };
  // 執事：テーブルのまわりを回り、空いた皿に料理を足す。近くの席は見えている
  const LOOP = 14; // まわりを1周する長さ（区間）
  const butler = S.butler = { u: rr(0, LOOP), state: 'walk', t: 0, serving: -1, dir: 1 };
  function butlerSpot(u) { // 区間 u → いちばん近い席と、どちらの列の後ろか
    u = ((u % LOOP) + LOOP) % LOOP;
    if (u < 5) return { side: 0, col: u, x: u };
    if (u < 7) return { side: -1, col: u < 6 ? 4.6 : 4.6, x: 4.6 };
    if (u < 12) return { side: 1, col: 11 - u, x: 11 - u };
    return { side: -1, col: -.6, x: -.6 };
  }
  function seenBy(s) {
    // 主人：見ている列の3席
    if (host.state === 'look' && s.side === host.side && Math.abs(s.col - host.col) <= 1) return 'host';
    if (host.state === 'scan' && s.side === host.side && Math.abs(s.col - host.scan) <= .8) return 'host';
    // 執事：後ろに立っている列の近くの席
    const b = butlerSpot(butler.u);
    if (b.side === s.side && Math.abs(b.col - s.col) <= 1.2 && butler.state !== 'walkAway') return 'butler';
    return null;
  }
  S.seenBy = seenBy; S.butlerSpot = butlerSpot; S.targetOf = targetOf;

  function caught(s, who) {
    const cut = Math.floor(s.score * T.caughtCut); s.score -= cut; s.strikes++; s.stats.caught++; s.act = null;
    ev('caught', s, { by: who, cut });
    if (host.state !== 'look') { host.state = 'look'; host.side = s.side; host.col = s.col; host.t = 1.4; } // しばらくにらまれる
  }
  const isPrank = a => a && (a.type === 'steal' || a.type === 'pull');

  function hostStep(dt) {
    host.t -= dt; host.downFor = host.state === 'down' ? (host.downFor || 0) + dt : 0;
    if (host.alertTo && host.state === 'down' && host.downFor > T.alertMin) { host.state = 'turn'; host.t = T.hostTurn * .8; host.side = host.alertTo.side; host.col = host.alertTo.col; host.alertTo = null; ev('cough', null); return; }
    if (host.t > 0) { if (host.state === 'scan') host.scan += dt * 4.5 / T.hostScanTime * host.dir; return; }
    if (host.state === 'down') {
      host.state = 'turn'; host.t = T.hostTurn; host.side = R() < .5 ? 0 : 1; host.col = Math.floor(rr(0, 5));
      host.next = R() < .3 ? 'scan' : 'look'; ev('cough', null);
    } else if (host.state === 'turn') {
      if (host.next === 'scan') { host.state = 'scan'; host.t = T.hostScanTime; host.dir = R() < .5 ? 1 : -1; host.scan = host.dir > 0 ? -.3 : 4.3; }
      else { host.state = 'look'; host.t = rr(...T.hostLook); }
    } else { host.state = 'down'; host.t = rr(...T.hostDown); host.alertTo = null; }
  }
  function butlerStep(dt) {
    if (butler.state === 'serve') { butler.t -= dt; if (butler.t <= 0) { const s = seats[butler.serving]; s.food = T.plateFull; ev('refill', s); butler.state = 'walk'; butler.serving = -1; } return; }
    butler.u = (butler.u + dt * T.butlerSpeed * butler.dir + LOOP) % LOOP;
    const b = butlerSpot(butler.u);
    if (b.side >= 0) { const s = at(b.side, Math.round(b.col)); if (s && s.food <= T.refillAt && Math.abs(b.col - s.col) < .15) { butler.state = 'serve'; butler.t = T.butlerServe; butler.serving = s.i; } }
    if (R() < dt * .05) butler.dir *= -1;
  }

  // 悪ふざけ
  function burp(s, forced) {
    if (!forced) s.burpCool = T.burpCool;
    s.stats.burps++; ev('burp', s, { forced: !!forced });
    const w = seenBy(s); if (w) { caught(s, w); return; }
    s.score += forced ? Math.round(T.burpPts / 2) : T.burpPts;
    if (R() < T.alertChance) host.alertTo = { side: s.side, col: s.col };
  }
  function fart(s) {
    s.fartCool = T.fartCool; s.stats.farts++; ev('fart', s);
    const w = seenBy(s); if (w) { caught(s, w); return; }
    s.score += T.fartPts; s.smellT = T.blameDelay;
  }
  function blame(s) { // においが広がったあと、主人がだれかのせいにする
    const n = [targetOf(s, 'L'), targetOf(s, 'R'), targetOf(s, 'F')].filter(Boolean);
    const who = R() < .7 && n.length ? pick(n) : s;
    ev('blame', who, { farter: s.i });
    if (who !== s) { s.score += T.blamePts; s.stats.blames++; if (who.kind === 'player') { const cut = Math.floor(who.score * .1); who.score -= cut; } }
    else caught(s, 'host');
    if (host.state === 'down') { host.state = 'look'; host.side = who.side; host.col = who.col; host.t = 1.2; }
  }
  function drum(s, key) {
    const t = targetOf(s, key) || s; ev('drum', s, { target: t.i, k: (s.drumCount++) % 4 });
    s.drumT += 1; const w = seenBy(s); if (w && s.drumT > 2) { caught(s, w); s.drumT = 0; return; }
    if (s.stats.drums < T.drumMax) { s.score += T.drumPts; s.stats.drums++; }
    if (s.drumT > T.drumLoud && !host.alertTo && R() < T.alertChance) host.alertTo = { side: s.side, col: s.col };
  }
  function startAct(s, key) { if (s.act) return; startAct0(s, key); if (s.act) s.act.key = key; }
  function startAct0(s, key) {
    if (key === 'dish0' || key === 'dish1') {
      const d = S.dishes[key === 'dish0' ? 0 : 1]; if (!d || d.left <= 0) return;
      if (d.owner === s.i) { s.act = { type: 'dish', d, t: 0 }; return; }
      if (Math.abs(d.col - s.col) > 2) return; // 遠すぎる大皿には届かない
      s.act = { type: 'pull', d, t: 0, dur: T.pullDur }; d.pull = s.i; return;
    }
    const t = targetOf(s, key); if (!t) return;
    if (t === s) { if (s.food > 0) s.act = { type: 'own', t: 0 }; return; }
    if (t.food > 0) s.act = { type: 'steal', v: t, t: 0, bites: 0 };
  }
  function actStep(s, dt, held) {
    const a = s.act; if (!a) return;
    if (!held) { if (a.type === 'pull') a.d.pull = null; s.act = null; return; }
    a.t += dt;
    if (isPrank(a)) { const w = seenBy(s); if (w) { if (a.type === 'pull') a.d.pull = null; caught(s, w); return; } }
    if (a.type === 'own') { if (s.food <= 0) { s.act = null; return; } if (a.t >= T.ownEvery) { a.t = 0; s.food--; s.score += T.ownPts; s.stats.own++; grow(s); ev('bite', s, { from: s.i }); } }
    else if (a.type === 'steal') {
      const v = a.v; if (v.food <= 0) { s.act = null; return; }
      if (a.t >= T.stealEvery) { a.t = 0; v.food--; s.score += T.stealPts; s.stats.stole++; v.stats.stolenFrom++; a.bites++; grow(s); ev('bite', s, { from: v.i, steal: true });
        if (v.kind === 'npc' && a.bites >= T.npcAnger) { v.angryT = 2; ev('angry', v, { at: s.i }); host.alertTo = { side: v.side, col: v.col }; s.act = null; } }
    } else if (a.type === 'pull') {
      if (a.d.owner === s.i || a.d.left <= 0) { s.act = null; return; }
      if (a.t >= a.dur) { a.d.owner = s.i; a.d.col = s.col; a.d.side = s.side; a.d.pull = null; s.score += T.pullPts; ev('pulled', s, { dish: a.d.id }); s.act = { type: 'dish', d: a.d, t: 0 }; }
    } else if (a.type === 'dish') {
      const d = a.d; if (d.owner !== s.i || d.left <= 0) { s.act = null; return; }
      if (a.t >= T.dishEvery) { a.t = 0; d.left--; s.score += T.dishPts; s.stats.dish++; grow(s); ev('bite', s, { dish: d.id }); }
    }
  }
  function grow(s) { s.size = Math.min(3.2, s.size + T.growBite); if (s.size > 1.3 && R() < T.autoBurp * (s.size - 1.2)) burp(s, true); }

  // CPU：主人や執事の向きを見て、見られていない時だけ悪ふざけ
  function botStep(s, dt) {
    const B = s.bot; B.t -= dt;
    const watched = seenBy(s), warn = host.state === 'turn';
    // 見落としもある：気づける確率は aware
    const safe = !(watched && R() < B.aware) && !(warn && R() < B.aware);
    if (s.act) { const keep = !isPrank(s.act) || (safe || R() > B.aware); actStep(s, dt, keep && R() > dt * .3); return; }
    if (B.t > 0) return; B.t = rr(.3, .9);
    if (!safe) { if (s.food > 0 && R() < .7) startAct(s, 'own'); return; }
    const r = R();
    if (s.burpCool <= 0 && r < .12) { burp(s); return; }
    if (s.fartCool <= 0 && r < .16) { fart(s); return; }
    if (r < .24) { for (let k = 0; k < 2; k++) drum(s, pick(['own', 'L', 'R'])); return; }
    // 大皿：自分のがあれば食べる、近くにあれば引き寄せる
    const mine = S.dishes.findIndex(d => d.owner === s.i && d.left > 0);
    if (mine >= 0) { startAct(s, 'dish' + mine); return; }
    const near = S.dishes.findIndex(d => d.left > 0 && d.pull == null && Math.abs(d.col - s.col) <= 2);
    if (near >= 0 && R() < B.greed * .6) { startAct(s, 'dish' + near); return; }
    const keys = ['L', 'R', 'F', 'FL', 'FR'].filter(k => { const t = targetOf(s, k); return t && t.food > 0; });
    if (keys.length && R() < B.nerve) { startAct(s, pick(keys)); return; }
    if (s.food > 0) startAct(s, 'own');
  }
  function npcStep(s, dt) { // ふつうの客：自分の皿をゆっくり食べる
    s.bot.t -= dt; if (s.bot.t > 0) return; s.bot.t = rr(1.5, 4);
    if (s.food > 0 && R() < .5) { s.food--; ev('bite', s, { from: s.i, npc: true }); }
  }

  // 入力：{target:'own'|'L'|'R'|'F'|'FL'|'FR'|'dish0'|'dish1', held, burp, fart, drum}
  function step(dt, inputs) {
    if (S.over) return;
    S.time += dt;
    const cl = T.match / T.courses;
    if (S.time >= cl * S.course && S.course < T.courses) { S.course++; serveDishes(); for (const s of seats) { s.food = T.plateFull; if (s.act && (s.act.type === 'dish' || s.act.type === 'pull')) s.act = null; } ev('course', null, { course: S.course }); }
    if (S.time >= T.match) { S.over = true; S.ranking = seats.filter(s => s.kind === 'player').sort((a, b) => b.score - a.score); return; }
    hostStep(dt); butlerStep(dt);
    for (const s of seats) {
      s.burpCool -= dt; s.fartCool -= dt; s.drumT = Math.max(0, s.drumT - dt * 1.5); s.angryT = Math.max(0, s.angryT - dt);
      if (s.smellT > 0) { s.smellT -= dt; if (s.smellT <= 0) blame(s); }
      if (s.human) {
        const inp = inputs && inputs[s.i] || {};
        if (inp.burp && s.burpCool <= 0) burp(s);
        if (inp.fart && s.fartCool <= 0) fart(s);
        if (inp.drum) drum(s, inp.target || 'own');
        if (inp.held && !s.act && inp.target) startAct(s, inp.target);
        if (s.act && inp.target && s.act.key && s.act.key !== inp.target) s.act = null;
        actStep(s, dt, !!inp.held);
      } else if (s.kind === 'player') botStep(s, dt);
      else npcStep(s, dt);
    }
    for (const d of S.dishes) if (d.left <= 0 && d.owner >= 0 && !d.gone) { d.gone = true; ev('dishdone', seats[d.owner], { dish: d.id }); }
  }
  return { S, step, T, seats, targetOf, seenBy };
}
if (typeof module !== 'undefined') module.exports = { createDinner };
