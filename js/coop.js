// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: playing a level together, two players online (the plan and the next steps: docs/together.md).
//
// Each player steps only their own Timmy. What the level shares goes in three ways:
//  - Facts: things that only ever go one way (a gem taken, a key found, a lock opened, a creature beaten). Each is a
//    name with a number that only rises, so both sides just keep the highest: the order does not matter, sending one
//    twice does no harm, and after a lost connection both send everything they have and are equal again.
//  - The clock: rafts, lifts, geysers and lavafalls are worked out from the host's clock (moverAt()).
//  - Creatures: both players step them, after the nearest of the two; whoever has been in the room longest sends now
//    and then where they are, and the other eases towards that.
// Messages (names at most 12 bytes; g is the game's id, and one from another game is ignored):
//   hello {name, host, print, g, li, over}  who you are and which level you are playing; on meeting and on every change.
//         over [{g, f}, …]: levels you finished, with their facts, for someone who lost the line before the end
//   pos   {g, r, c, p, away, exit, since, pt, pe}  15 times a second: room, clock, pose
//   facts {g, f: [[name, number], …]}  new facts, or all of them
//   snap  {g, r, e}                    the creatures of a room
//   cloud {g, r, i}                    a sleepy cloud someone stands on
//   done  {g} the level is finished · stop {g} the host went back to the map · full: two are playing already

const COOP = {
  mate: null,       // the other player: { id, name, host, print, ok, g, li, F (how to draw them), room, since, away, exit, at }
  G: null,          // the level (G in game.js) being played together, or null
  g: "", li: -1,    // its id and level number
  left: "",         // a game you walked out of: its host's hello does not pull you back in
  finished: false, follow: false, atExit: false,
  shared: false,    // has the other been in the room during this game? (they may have been in the level)
  over: [],         // games you finished together, the last one at the end: { g, li, known, byName }, for what still comes in or was missed
  solo: null,       // a level a guest started alone, while the host was away
  next: null,       // the host under a new id (a reload), while the old one has not been seen to leave yet
  clock: 0, drift: 0, last: 0, room: "", since: 0, steps: 0,
  probes: [], byName: new Map(), known: new Map(), pt: 0, ptAt: 0, rtt: 100, note: ""
};
const COOP_QUIET = 5000;  // ms without a word: the other no longer counts (a hidden tab, a lost line)
const COOP_NAME = 14;     // letters in a name
// Where you can play together: the website and the Android app. Not in someone else's frame, the other apps or on a TV.
// (An older cached settings.js or game.js does not know all of these names: then not, until the next visit.)
const COOP_CAN = typeof RTCPeerConnection !== "undefined" && ![typeof TV, typeof EMBEDDED, typeof ANDROID_APP, typeof IN_APP, typeof coopHook].includes("undefined") && !EMBEDDED && !TV && /^https?:$/.test(location.protocol) && (!IN_APP || ANDROID_APP);
const SITE_URL = "https://w3nl.github.io/timmy/";

const coopName = (s) => String(s ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").trim().slice(0, COOP_NAME);
let myName = "";
try { myName = coopName(localStorage.getItem("timmy-name")); } catch (e) {}
function setMyName(s) {
  myName = coopName(s);
  try { localStorage.setItem("timmy-name", myName); } catch (e) {}
}

// Do both games have the same levels? An app can be a version behind the website; only the levels have to be equal.
let printOnce = "";
function levelPrint() {
  if (printOnce) return printOnce;
  let h = 2166136261;
  const s = JSON.stringify(LEVELS.map((l) => [l.start, Object.entries(l.rooms).map(([id, r]) => [id, r.theme, r.map, r.hiddenDoors || 0, !!r.power])]));
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (printOnce = (h >>> 0).toString(36));
}

const coopOn = () => !!COOP.G && COOP.G === G;
const mateHere = () => coopOn() && COOP.mate && COOP.mate.ok && COOP.mate.g === COOP.g && COOP.mate.F && performance.now() - COOP.mate.at < COOP_QUIET ? COOP.mate : null;
const mateInRoom = () => { const m = mateHere(); return m && m.room === R.id ? m : null; };
function coopSend(name, d = {}) { const m = COOP.mate; if (m && NET.send[name]) NET.send[name](d, m.id); }
function coopSay(text, col = "#bfe8ff") { if (coopOn() && P) pops.push({ text, x: P.x + P.w / 2, y: P.y - 24, t: 130, col }); }

// ---------- meeting ----------
const overOf = (g) => COOP.over.find((o) => o.g === g);
const myHello = () => ({
  name: myName, host: NET.host, print: levelPrint(), g: coopOn() ? COOP.g : "", li: coopOn() ? COOP.li : -1,
  over: COOP.over.map((o) => ({ g: o.g, f: [...o.known] }))
});
onNetStatus = () => { if (!NET.code) { COOP.mate = COOP.solo = COOP.next = null; COOP.over = []; COOP.left = ""; coopUnbind(); } buildTogether(); };
// Once you have found each other nobody else hears your name: a third one hears "full" from the host on their own hello.
onNetJoin = (id) => { if (!COOP.mate || COOP.mate.id === id) NET.send.hello(myHello(), id); };
onNetLeave = (id) => {
  if (COOP.next && COOP.next.id === id) COOP.next = null;
  if (!COOP.mate || COOP.mate.id !== id) return;
  coopSay(T(`${COOP.mate.name} has gone. You carry on alone.`, `${COOP.mate.name} is weg. Jij speelt alleen verder.`));
  COOP.mate = null;
  const next = COOP.next;
  COOP.next = null;
  if (next) { NET.send.hello(myHello(), next.id); gotHello(next.d, next.id); }
  buildTogether();
};
const fin = (v, lim) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim;
onNetMessage = (name, d, id) => {
  if (!d || typeof d !== "object") return;
  if (name === "hello") return gotHello(d, id);
  if (name === "full" && !NET.host && (!COOP.mate || COOP.mate.id === id)) { netLeave(); netStatus("full"); return; }
  if (!COOP.mate || COOP.mate.id !== id || !COOP.mate.ok) return;
  if (name === "facts" && overOf(d.g)) return lateFacts(d);
  if (!coopOn() || d.g !== COOP.g) return;
  if (name === "pos") gotPos(d);
  else if (name === "facts") gotFacts(d);
  else if (name === "snap") gotSnap(d);
  else if (name === "cloud") gotCloud(d);
  else if (name === "done") coopFinish(false);
  else if (name === "stop" && !NET.host && !COOP.finished) { coopUnbind(); fade = death = null; openTogether(); }
};
function gotHello(d, id) {
  if (NET.host ? d.host === true : d.host !== true) return; // the room is the host and one guest; two guests ignore each other
  let m = COOP.mate;
  if (m && m.id !== id) {
    if (NET.host) { NET.send.full({}, id); return; }
    COOP.next = { id, d };
    return;
  }
  const fresh = !m;
  if (!m) m = COOP.mate = { id, F: null, room: "", since: 0, at: 0 };
  m.name = coopName(d.name) || T("Friend", "Vriend");
  m.ok = d.print === levelPrint();
  m.g = typeof d.g === "string" && /^[a-z0-9]{1,16}$/.test(d.g) ? d.g : "";
  m.li = Number.isInteger(d.li) && d.li >= 0 && d.li < LEVELS.length ? d.li : -1;
  if (fresh) { SFX.secret(); coopSay(T(`${m.name} is here!`, `${m.name} is er!`)); }
  const over = m.ok && Array.isArray(d.over) ? d.over.filter((o) => o && typeof o === "object") : [];
  for (const o of over) if (overOf(o.g)) lateFacts(o); // you both finished it: what the other had found counts too
  // the other finished this level while the line was gone: it is done for you too
  if (coopOn()) COOP.shared = true;
  const done = coopOn() && !COOP.finished && over.find((o) => o.g === COOP.g);
  if (done) { gotFacts(done); coopFinish(false); }
  if (m.ok) COOP.over = COOP.over.filter((o, i, all) => o.g === m.g || i === all.length - 1); // the others they no longer need
  if (fresh && NET.host && m.ok && coopOn() && m.g !== COOP.g) coopSend("hello", myHello()); // they may know an older one
  // a guest who started a level alone is not pulled out of it; their next level is together again
  if (m.ok && !NET.host && COOP.solo === G && !OUT_MODES.includes(mode)) {
    if (fresh) pops.push({ text: T(`${m.name} is back! Your next level is together.`, `${m.name} is terug! Je volgende level is weer samen.`), x: P.x + P.w / 2, y: P.y - 24, t: 200, col: "#bfe8ff" });
    buildTogether();
    return;
  }
  // the host is in a level: go there too (also halfway: the facts tell what has been done)
  if (m.ok && !NET.host && m.g && m.li >= 0 && m.g !== COOP.left && !(coopOn() && COOP.g === m.g)) return coopFollow();
  if (m.ok && m.g && coopOn() && m.g === COOP.g) sendAllFacts();
  buildTogether();
}
function coopFollow() { // the guest goes to the level the host is playing
  const m = COOP.mate;
  if (demo) endDemo();
  fade = null; COOP.left = "";
  COOP.follow = true;
  try { play(m.li); } finally { COOP.follow = false; }
}

// ---------- the level, shared ----------
function coopBind(li, g) {
  Object.assign(COOP, { G, g, li, shared: !!COOP.mate, finished: false, atExit: false, clock: 0, drift: 0, last: performance.now(), room: "", since: 0, steps: 0, pt: 0, ptAt: 0 });
  COOP.probes = []; COOP.byName = new Map(); COOP.known = new Map();
  G.coopDoors = new Set();
  const probe = (name, read, apply) => { const p = { name, read, apply }; COOP.probes.push(p); COOP.byName.set(name, p); };
  const here = (room) => room === R;
  const by = () => (COOP.mate ? COOP.mate.name : T("Friend", "Vriend"));
  for (const [id, room] of Object.entries(G.rooms)) {
    const each = (list, letter, read, apply) => list.forEach((x, i) => probe(`${letter}:${id}:${i}`, () => (read(x) ? 1 : 0), () => apply(x)));
    each(room.gems, "g", (x) => x.taken, (gm) => { if (!gm.taken) { gm.taken = true; G.gems++; if (here(room)) fxs.push({ k: "gem", gm, t: 8, len: 8 }); onHud(); } });
    each(room.gems.filter((x) => x.hidden), "n", (x) => x.seen, (x) => { x.seen = true; });
    each(room.items, "i", (x) => x.taken, (it) => {
      if (it.taken) return;
      it.taken = true; G.keys.add(it.k); (SFX.jingle || SFX.key)(); onHud();
      coopSay(`${by()}: ${KEY_NAME[it.k]}`, KEY_COLOUR[it.k]);
    });
    each(room.tools.filter((x) => !x.taken), "t", (x) => x.taken, (tl) => { // what one finds, both have
      if (tl.taken) return;
      tl.taken = true; owned.add(tl.t); SFX.key(); onToolFound(tl.t);
      coopSay(`${by()}: ${TOOLS[tl.t].name} ${TOOLS[tl.t].icon}`, "#ffe08a");
    });
    each(room.hearts, "h", (x) => x.taken, (x) => { x.taken = true; });
    each(room.secrets, "s", (x) => x.found, (sc) => { if (!sc.found) { sc.found = true; room.dirty = true; G.secrets++; coopSay(T(`${by()} found a secret place! ✨`, `${by()} vond een geheime plek! ✨`), "#ffe08a"); } });
    each(room.doors.filter((x) => x.hidden), "d", (x) => x.seen, (x) => { x.seen = true; });
    each(room.journal.filter((x) => !x.taken), "j", (x) => x.taken, (x) => { if (!x.taken) { x.taken = true; onJournalFound(x.id); } });
    each(room.switches.filter((x) => x.kind === "k"), "k", (x) => x.on, (x) => { x.on = true; });
    // a light switch goes both ways: count how often it was used, an odd number is on
    room.switches.filter((x) => x.kind === "s").forEach((sw, i) => {
      let was = sw.on, n = 0;
      probe(`l:${id}:${i}`, () => { if (sw.on !== was) { was = sw.on; n++; } return n; }, (v) => {
        n = v; was = sw.on = n % 2 === 1;
        for (const l of room.lamps) l.on = sw.on || l.always;
      });
    });
    each([...room.icicles], "c", (x) => x.state !== "hang", (ic) => { if (ic.state !== "hang") return; if (here(room)) { ic.state = "shake"; ic.t = ICICLE.warn; } else ic.state = "gone"; });
    room.enemies.forEach((e, i) => {
      e.cid = i;
      const boss = { m: TOAD, M: SEA_MONSTER, K: GIANT }[e.kind];
      if (boss) probe(`b:${id}:${i}`, () => boss.hp - e.hp, (v) => { // a boss: how many bops it has had
        const hp = Math.max(0, boss.hp - v);
        if (hp >= e.hp) return;
        e.hp = hp; e.flinch = boss.flinch; if (here(room)) SFX.stomp();
        if (e.kind === "m") { e.tongue = null; e.crouch = 0; e.plan = null; e.retreat = true; e.hopT = 0; }
        else if (e.kind === "K") { e.state = hp ? "walk" : "cool"; e.wait = 0; e.cool = GIANT.cool * 0.7; if (!hp) room.shots.length = 0; }
        else { e.state = "swim"; e.cool = SEA_MONSTER.cool + 40; }
      });
      probe(`e:${id}:${i}`, () => (e.dead ? 1 : 0), () => { if (!e.dead) { e.dead = 1; if (here(room)) { SFX.stomp(); burst(e.x + e.w / 2, e.y + e.h / 2, "#c79cff", 10); } } });
    });
    // each lock: the first cell of every connected block of one colour
    const seen = new Set();
    let locks = 0;
    room.grid.forEach((row, y) => row.forEach((c, x) => {
      if (!"RGBY".includes(c) || seen.has(`${x},${y}`)) return;
      const todo = [[x, y]];
      while (todo.length) {
        const [a, b] = todo.pop();
        if (seen.has(`${a},${b}`) || (room.grid[b] || [])[a] !== c) continue;
        seen.add(`${a},${b}`); todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
      }
      probe(`o:${id}:${locks++}`, () => (room.grid[y][x] === c ? 0 : 1), () => {
        if (room.grid[y][x] !== c) return;
        const keep = R, n = fxs.length, q = parts.length;
        R = room;
        try { openLock(x, y, c); } finally { R = keep; }
        if (!here(room)) { fxs.length = n; parts.length = q; } // its blocks fall in another room
      });
    }));
    // what goes by the clock
    for (const m of room.movers) m.from = { v: m.lift ? m.y : m.x, dir: m.dir };
    for (const x of [...room.geysers, ...room.lavafalls]) x.t0 = x.t;
  }
  const doors = new Set(Object.values(G.rooms).flatMap((r) => r.doors.map((d) => d.n)));
  for (const n of doors) probe(`u:${n}`, () => (G.coopDoors.has(n) ? 1 : 0), () => G.coopDoors.add(n)); // doors someone has gone through: the way to each other
  probe("gates", () => (G.gatesOpen ? 1 : 0), () => { if (!G.gatesOpen) { openGates(); coopSay(T("Clunk! Somewhere a gate opens.", "Klonk! Ergens gaat een hek open."), "#ffe08a"); } });
  probe("power", () => { if (G.powered && G.powerAt === undefined) G.powerAt = COOP.clock; return G.powered ? G.powerAt + 1 : 0; }, (v) => { G.powered = true; G.powerAt = v - 1; });
}
// new maps, not emptied ones: COOP.over still uses the old ones
function coopUnbind() { Object.assign(COOP, { G: null, g: "", li: -1, atExit: false, probes: [], byName: new Map(), known: new Map() }); }

function scanFacts() {
  const f = [];
  for (const p of COOP.probes) {
    const v = p.read();
    if (v > (COOP.known.get(p.name) || 0)) { COOP.known.set(p.name, v); f.push([p.name, v]); }
  }
  if (f.length && COOP.mate && COOP.mate.g === COOP.g) coopSend("facts", { g: COOP.g, f });
}
function sendAllFacts() { scanFacts(); if (COOP.known.size) coopSend("facts", { g: COOP.g, f: [...COOP.known] }); }
function gotFacts(d) {
  if (!Array.isArray(d.f) || d.f.length > 5000) return;
  scanFacts(); // what you did since the last look first, so nothing of it is lost
  for (const x of d.f) {
    if (!Array.isArray(x) || !Number.isInteger(x[1]) || x[1] < 1 || x[1] > 1e8) continue;
    const p = COOP.byName.get(x[0]);
    if (!p || x[1] <= (COOP.known.get(x[0]) || 0)) continue;
    COOP.known.set(x[0], x[1]);
    p.apply(x[1]);
  }
}

// Facts of a level you have already finished (picked up just before the end, or while the line was gone): the level itself
// is over, but the score, the tools and the journal still count.
function lateFacts(d) {
  if (!Array.isArray(d.f) || d.f.length > 5000) return;
  const o = overOf(d.g), best = save.best[o.li];
  for (const x of d.f) {
    if (!Array.isArray(x) || !Number.isInteger(x[1]) || x[1] < 1 || x[1] > 1e8) continue;
    const p = o.byName.get(x[0]);
    if (!p || x[1] <= (o.known.get(x[0]) || 0)) continue;
    o.known.set(x[0], x[1]);
    if (/^[tj]:/.test(x[0])) p.apply(x[1]);
  }
  if (!best) return;
  const count = (c) => [...o.known.keys()].filter((n) => n.startsWith(c)).length;
  best.gems = Math.max(best.gems || 0, count("g:")); best.secrets = Math.max(best.secrets || 0, count("s:"));
  persist();
}

// ---------- by the clock ----------
// Where a raft or a lift is after n steps, as stepMovers() would have moved it: wait, along its track, wait, back.
function moverAt(m, n) {
  const { v, dir } = m.from, S = MOVER.speed, len = m.max - m.min;
  const trip = (d) => Math.max(1, Math.ceil(d / S - 1e-6));
  let start = v, way = dir, left = dir > 0 ? m.max - v : v - m.min;
  const first = MOVER.wait + trip(left);
  if (n >= first) {
    const T0 = MOVER.wait + trip(len), k = Math.floor((n - first) / T0);
    n = (n - first) % T0;
    way = k % 2 ? dir : -dir; start = way > 0 ? m.min : m.max; left = len;
  }
  return { at: start + way * Math.min(left, Math.max(0, n - MOVER.wait) * S), dir: way, wait: Math.max(0, MOVER.wait - n) };
}
function coopMovers() {
  if (R.power && G.powered && G.powerAt === undefined) G.powerAt = COOP.clock;
  const n = R.power ? COOP.clock - G.powerAt : COOP.clock;
  for (const m of R.movers) {
    const to = moverAt(m, Math.max(0, n)), k = m.lift ? "y" : "x", d = to.at - m[k];
    if (Math.abs(d) > 2.5) { // the clock jumped (a pause, a new room): whoever stands on it goes along at once
      m[k] = to.at; m.px = m.x; m.py = m.y;
      if (P.ride === m) { P[k] += d; P["p" + k] += d; }
    } else m[k] = to.at;
    m.dir = to.dir; m.wait = to.wait; // kept, so the movers go on by themselves when you play on alone
  }
  for (const x of [...R.geysers, ...R.lavafalls]) x.t = x.t0 + COOP.clock - 1; // they count this step themselves
}

// ---------- the other player ----------
const POSE_KEYS = ["x", "y", "vx", "vy", "h", "look", "walk", "tilt", "inv", "idle", "hearts"];
function myPose() {
  const p = { t: tool, f: P.face };
  for (const k of POSE_KEYS) p[k] = Math.round((P[k] || 0) * 100) / 100;
  p.on = [P.onGround, P.climb, P.crawl, P.slide, P.glide].map((v) => (v ? 1 : 0));
  const h = P.hook, s = P.swim, r = Math.round;
  if (h) {
    const hx = P.x + P.w / 2 + P.face * 3, hy = P.y + 14;
    let to = h.ring ? [h.ring.cx, h.ring.cy] : h.e ? [h.e.x + h.e.w / 2, h.e.y + h.e.h / 2] : [hx + h.dx * h.len, hy + h.dy * h.len];
    if (h.phase === "fly" || h.phase === "catch") { const d = Math.hypot(to[0] - hx, to[1] - hy) || 1, l = Math.min(h.len, d) / d; to = [hx + (to[0] - hx) * l, hy + (to[1] - hy) * l]; }
    p.k = [h.phase === "hang" || h.phase === "pull" ? 1 : 0, r(to[0]), r(to[1])];
  }
  if (s) p.s = [r(s.surf), r(s.air), s.sink, s.dive ? 1 : 0, s.under ? 1 : 0, s.moving ? 1 : 0];
  return p;
}
function gotPos(d) {
  const m = COOP.mate, p = d.p;
  if (!p || typeof d.r !== "string" || !Object.hasOwn(G.rooms, d.r) || !fin(d.c, 1e8) || !fin(d.since, 1e8) || !POSE_KEYS.every((k) => fin(p[k], 1e6)) || !Array.isArray(p.on)) return;
  const now = performance.now(), room = d.r !== m.room, old = m.F;
  const F = { w: 22, ride: null, squash: null, ...Object.fromEntries(POSE_KEYS.map((k) => [k, p[k]])) };
  F.h = p.h < PLAYER_H ? CRAWL_H : PLAYER_H; F.face = p.f < 0 ? -1 : 1;
  F.tool = TOOL_ORDER.includes(p.t) ? p.t : "hands";
  [F.onGround, F.climb, F.crawl, , F.glide] = p.on.map(Boolean); F.slide = p.on[3] ? 1 : 0;
  F.hook = Array.isArray(p.k) && p.k.length === 3 && p.k.every((v) => fin(v, 1e6)) ? { phase: p.k[0] ? "hang" : "fly", ring: { cx: p.k[1], cy: p.k[2] }, len: 1e5 } : null;
  F.swim = Array.isArray(p.s) && p.s.length === 6 && p.s.every((v) => fin(v, 1e6)) ? { surf: p.s[0], air: p.s[1], sink: p.s[2], dive: !!p.s[3], under: !!p.s[4], moving: !!p.s[5] } : null;
  F.tx = p.x; F.ty = p.y;
  if (old && !room && Math.hypot(old.x - p.x, old.y - p.y) < 96) { F.x = old.x; F.y = old.y; } // eased towards it (stepMate())
  F.px = F.x; F.py = F.y;
  Object.assign(m, { F, room: d.r, since: d.since, away: !!d.away, exit: d.exit === true, at: now });
  if (fin(d.pt, 1e12)) { COOP.pt = d.pt; COOP.ptAt = now; }
  if (fin(d.pe, 1e12) && d.pe > 0) { const t = now - d.pe; if (t >= 0 && t < 3000) COOP.rtt += (t - COOP.rtt) * 0.2; } // there and back
  if (!NET.host) { // the host's clock counts
    const off = d.c + COOP.rtt * 0.03 - COOP.clock; // half of there and back, in steps of 1/60 s
    if (Math.abs(off) > 20) { COOP.clock = Math.max(0, COOP.clock + Math.round(off)); COOP.drift = 0; }
    else COOP.drift += (off - COOP.drift) * 0.15;
  }
  if (COOP.atExit && m.exit) coopFinish(true);
}
function stepMate() {
  const m = mateHere(), F = m && m.F;
  if (!F) return;
  F.px = F.x; F.py = F.y;
  F.x += (F.tx - F.x) * 0.35; F.y += (F.ty - F.y) * 0.35;
  if (F.onGround || F.climb) F.walk += Math.abs(F.climb ? F.vy : F.vx);
  if (F.inv > 0) F.inv--;
  if (F.idle) F.idle++;
}
// do something as if the other player were you (drawing them with the game's own drawing, or a creature's step)
function asMate(fn) {
  const m = mateInRoom();
  if (!m) return;
  const keep = P, inHand = tool, colours = OUTFIT;
  P = m.F; tool = m.F.tool; OUTFIT = mateOutfit();
  try { fn(m); } finally { P = keep; tool = inHand; OUTFIT = colours; }
}
// The host is Timmy as you know him; the guest wears a teal beanie and a purple jacket, on both screens.
const FRIEND_OUTFIT = { "#e8862e": "#2fb5b0", "#c4641e": "#1f8482", "#ffb05a": "#8ae8e0", "#e08a3a": "#2fa8a4", "#c46a22": "#1f8482", "#3fa05a": "#8a5ad8", "#7ad08a": "#bfa0f4", "#2f8048": "#6a3fb4" };
const mateOutfit = () => (NET.host ? FRIEND_OUTFIT : null);
const myOutfit = () => (coopOn() && !NET.host && NET.code ? FRIEND_OUTFIT : null);

// ---------- creatures ----------
// a creature goes for the nearest player: give it the other one when that is nearer (or you are not playing)
function coopAim(e) {
  const m = mateInRoom();
  if (!m || m.away || m.F.inv > 0) return null;
  const far = (p) => Math.hypot(p.x + p.w / 2 - e.x - e.w / 2, p.y + p.h / 2 - e.y - e.h / 2);
  if (P.inv <= 0 && far(P) <= far(m.F)) return null;
  const keep = P;
  P = { ...m.F };
  return keep;
}
// who has been in the room longest says where its creatures are
function leadRoom() {
  const m = mateInRoom();
  return !!m && (m.away || COOP.since < m.since || (COOP.since === m.since && NET.host));
}
const SNAP_KEYS = ["x", "y", "y0", "vx", "vy", "dir", "t", "wait", "cool", "run", "kneel", "scared"];
function sendSnap() {
  const e = R.enemies.filter((x) => !x.dead && x.cid !== undefined).map((x) => {
    const o = { i: x.cid };
    for (const k of SNAP_KEYS) if (typeof x[k] === "number") o[k] = Math.round(x[k] * 100) / 100;
    if (x.state) o.s = x.state;
    if (x.air) o.a = 1;
    return o;
  });
  if (e.length) coopSend("snap", { g: COOP.g, r: R.id, e });
}
const BOSS_STATES = { M: ["swim", "warn", "charge", "stun"], K: ["walk", "raise", "slam", "stuck", "throw"] };
function gotSnap(d) {
  if (d.r !== R.id || leadRoom() || !Array.isArray(d.e) || d.e.length > 200) return;
  for (const s of d.e) {
    const e = s && R.enemies.find((x) => x.cid === s.i);
    if (!e || e.dead || !SNAP_KEYS.every((k) => s[k] === undefined || fin(s[k], 1e6)) || s.x === undefined || s.y === undefined) continue;
    const take = (...keys) => { for (const k of keys) if (s[k] !== undefined && typeof e[k] === "number") e[k] = s[k]; };
    const gap = Math.hypot(s.x - e.x, s.y - e.y), ease = (...keys) => { for (const k of keys) if (s[k] !== undefined && typeof e[k] === "number") e[k] += (s[k] - e[k]) * 0.3; };
    if (e.kind === "M" || e.kind === "K") {
      // its state only when it has been another one for a while: a late message must not make it strike twice
      if (e.state === "cool" || !BOSS_STATES[e.kind].includes(s.s)) continue;
      e.apart = s.s === e.state ? 0 : (e.apart || 0) + 1;
      if (e.apart >= 3) { e.apart = 0; e.state = s.s; if (s.wait !== undefined) e.wait = s.wait; take("cool", "run", "kneel", "dir", "x", "y"); }
      else if (gap > 64) take("x", "y", "dir"); else ease("x", "y");
    } else if (e.kind === "m") { // the toad: only while it is not busy with a leap or its tongue
      if (e.tongue || e.crouch > 0 || e.air || s.a) continue;
      if (gap > 24) take("x", "y", "dir");
    } else if (e.kind === "J") take("t");
    else if (e.kind === "a") { if (gap > 12) take("y", "dir", "wait"); }
    else if (gap > 40) take("x", "y", "y0", "vx", "vy", "dir", "t", "wait");
    else { ease("x", "y0"); if (s.scared > 0 && !e.scared) e.scared = s.scared; }
  }
}
// a sleepy cloud: whoever stands on it wakes it for both
function tellClouds() {
  R.clouds.forEach((c, i) => {
    if (c.state === "on") c.told = false;
    else if (!c.told) { c.told = true; if (c.state === "shake" && mateInRoom()) coopSend("cloud", { g: COOP.g, r: R.id, i }); }
  });
}
function gotCloud(d) {
  const c = d.r === R.id && Number.isInteger(d.i) ? R.clouds[d.i] : null;
  if (c && c.state === "on") { c.state = "shake"; c.t = CLOUD.warn; c.told = true; SFX.puff(0); }
}

// ---------- every step ----------
const OUT_MODES = ["map", "title", "together", "intro", "card"]; // no longer in the level
function coopTick() {
  if (NET.code && mode === "title") titleQuiet = 0; // no demo while you wait for each other
  if (!COOP.G) return;
  if (G !== COOP.G || OUT_MODES.includes(mode)) { // out of the level
    const g = COOP.g, over = COOP.finished;
    COOP.left = g;
    if (!over && NET.host) coopSend("stop", { g });
    coopUnbind();
    coopSend("hello", myHello());
    return;
  }
  const now = performance.now(), gap = now - COOP.last;
  COOP.last = now;
  COOP.clock += gap > 1000 ? Math.round(gap * 0.06) : 1; // the page was hidden: the world went on
  if (++COOP.steps % 6 === 0 && Math.abs(COOP.drift) > 1.5) { const s = Math.sign(COOP.drift); COOP.clock += s; COOP.drift -= s; }
  if (COOP.room !== R.id) { COOP.room = R.id; COOP.since = COOP.clock; }
  if (COOP.atExit && (mode !== "play" || doorHere() !== "exit")) COOP.atExit = false;
  stepMate();
  if (COOP.steps % 3 === 0) scanFacts();
  tellClouds();
  const m = COOP.mate;
  if (!m || m.g !== COOP.g || !m.ok) return;
  if (COOP.atExit && COOP.steps % 4 === 0) scanFacts(); // before the word that you are at the exit: it can end the level at once
  if (COOP.steps % 4 === 0 && !netBusy(m.id)) coopSend("pos", {
    g: COOP.g, r: R.id, c: COOP.clock, p: myPose(), away: mode !== "play" && mode !== "fade", exit: COOP.atExit, since: COOP.since,
    pt: Math.round(now), pe: COOP.ptAt ? Math.round(COOP.pt + now - COOP.ptAt) : 0
  });
  if (COOP.steps % 10 === 0 && mode === "play" && leadRoom() && !netBusy(m.id)) sendSnap();
}

// ---------- the exit: both of you ----------
// Alone (the other left, or has been silent for a while) the level ends at once; someone silent still gets it when back.
function coopExit() {
  const m = mateHere();
  if (!m || m.exit) { coopFinish(true); return true; }
  if (!COOP.atExit) SFX.click();
  COOP.atExit = true;
  coopSay(T(`Waiting for ${m.name}…`, `Wachten op ${m.name}…`), "#ffe08a");
  return true;
}
function coopFinish(tell) {
  if (!coopOn() || COOP.finished) return;
  sendAllFacts(); // also back to who said it is done: they may miss your last gem
  if (tell) coopSend("done", { g: COOP.g });
  COOP.finished = true;
  if (COOP.shared) COOP.over.push({ g: COOP.g, li: COOP.li, known: COOP.known, byName: COOP.byName }); // nobody misses one you played alone
  fade = death = null;
  finishLevel(); // each saves the flag and the score, which are the same for both
}
function coopCard(li, first) { // the buttons under "Level complete!"
  if (!coopOn()) return null;
  const map = [T("🗺️ World map", "🗺️ Wereldkaart"), () => mapAfterLevel(li, first)];
  return NET.host ? [map, [T("Play again", "Nog een keer"), () => play(li)]] : [[T("👥 Your room", "👥 Jullie kamer"), openTogether], map];
}
function coopPause() { // the pause card's own buttons: the world goes on, and only the host leaves the level or starts it again
  if (!coopOn()) return null;
  const free = NET.host || !COOP.mate; // a guest whose host has gone chooses too
  return [
    ...(free ? [[T("Start again", "Opnieuw"), () => play(G.li)]] : []),
    [T("🎮 Controls", "🎮 Besturing"), () => openHelp("pause")],
    [T("⚙️ Settings", "⚙️ Instellingen"), () => openSettings("pause")],
    ...(free ? [[T("🗺️ World map", "🗺️ Wereldkaart"), () => openMap(mapNodeOf(G.li))]] : []),
    [T("👋 Leave the room", "👋 Kamer verlaten"), () => { netLeave(); resume(); }]
  ];
}

// ---------- drawing ----------
// the way to a room, through doors one of you has used: the door to take first
function doorTowards(id) {
  const seen = new Set([R.id]), todo = R.doors.map((d) => [d, d]);
  while (todo.length) {
    const [first, d] = todo.shift(), to = G.coopDoors.has(d.n) ? partner(d) : null;
    if (!to || seen.has(to.room)) continue;
    if (to.room === id) return first;
    seen.add(to.room);
    for (const n of G.rooms[to.room].doors) todo.push([first, n]);
  }
  return null;
}
function drawMate(ix, t, cx, cy, vw, vh) { // in the room's own pixels
  const m = mateHere();
  if (!m) return;
  const col = "#d8f2ff", tag = m.name + (m.away ? " 💤" : m.exit ? " 🚪" : "");
  let x, y;
  if (m.room === R.id) {
    asMate(() => {
      x = P.px + (P.x - P.px) * ix; y = P.py + (P.y - P.py) * ix;
      if (m.away) g.globalAlpha = 0.6;
      drawRope(); drawPlayer(x, y, t);
      g.globalAlpha = 1;
    });
    x += 11;
  } else {
    const d = doorTowards(m.room);
    if (!d) return;
    x = (d.x + 0.5) * TS; y = (d.y - 1) * TS - 14;
  }
  const inside = x > cx + 4 && x < cx + vw - 4 && y > cy + 24 && y < cy + vh - 4;
  if (inside && m.room === R.id) { OVERLAY.push({ kind: "pop", text: tag, x, y: y - 14, col, a: 0.9 }); return; }
  // out of the picture, or behind a door: an arrow that points there
  const ax = Math.max(cx + 16, Math.min(cx + vw - 16, x)), ay = Math.max(cy + 58, Math.min(cy + vh - 26, y));
  const turn = inside ? Math.PI / 2 : Math.atan2(y - ay, x - ax), bob = Math.sin(t / 10) * 2;
  g.save(); g.translate(Math.round(ax), Math.round(ay)); g.rotate(turn); g.translate(bob, 0);
  g.beginPath(); g.moveTo(12, 0); g.lineTo(-7, -7); g.lineTo(-3, 0); g.lineTo(-7, 7); g.closePath(); outlined(g, NET.host ? "#8a5ad8" : "#3fa05a");
  g.restore();
  OVERLAY.push({ kind: "pop", text: tag, x: ax, y: ay - 18, col, a: 0.9 });
}

// ---------- the screen ----------
function togetherDom() {
  if ($("together")) return;
  const d = document.createElement("div");
  d.id = "together"; d.className = "screen"; d.hidden = true;
  d.innerHTML = `<div class="panel settings"><h2 id="toTitle2"></h2><p class="note" id="toInfo"></p>
    <section id="toOut"><label class="note" for="toName" id="toNameLbl"></label><input type="text" id="toName" maxlength="${COOP_NAME}" autocomplete="off" spellcheck="false">
      <div class="row"><button type="button" id="toHost"></button></div>
      <label class="note" for="toCode" id="toCodeLbl"></label>
      <div class="row"><input type="text" id="toCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" id="toJoin"></button></div></section>
    <section id="toIn" hidden><p class="note" id="toRoomLbl"></p><p class="code" id="toRoom"></p>
      <div class="row"><button type="button" id="toShare"></button></div><p id="toWho"></p>
      <div class="row"><button type="button" id="toGo"></button><button type="button" id="toLeave"></button></div></section>
    <p class="note" id="toStatus" role="status" aria-live="polite"></p>
    <div class="row"><button type="button" id="toBack"></button></div></div>`;
  document.body.appendChild(d);
  $("toName").value = myName;
  $("toName").oninput = (e) => setMyName(e.target.value);
  $("toHost").onclick = () => { unlockAudio(); netJoin(newRoomCode(), true); };
  $("toJoin").onclick = () => { unlockAudio(); if (cleanCode($("toCode").value)) netJoin($("toCode").value); else $("toCode").focus(); };
  $("toCode").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); $("toJoin").click(); } };
  $("toLeave").onclick = () => { netLeave(); $("toHost").focus(); };
  $("toShare").onclick = shareRoom;
  $("toGo").onclick = () => { if (NET.host) openMap(); else if (COOP.mate && COOP.mate.g) coopFollow(); };
  $("toBack").onclick = closeTogether;
}
const roomLink = () => `${ANDROID_APP ? SITE_URL : location.origin + location.pathname}?room=${NET.code}`;
async function shareRoom() {
  const url = roomLink();
  COOP.note = "";
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Timmy", text: T("Play Timmy with me!", "Speel Timmy met mij!"), url }); return; }
    await navigator.clipboard.writeText(url);
    COOP.note = T("Link copied.", "Link gekopieerd.");
  } catch (e) { if (e && e.name === "AbortError") return; COOP.note = url; } // no clipboard: show the link itself
  buildTogether();
}
function openTogether() {
  togetherDom();
  COOP.note = "";
  setScreen("together");
  buildTogether();
  $("together").querySelector(".panel").scrollTop = 0;
  const f = NET.code ? ($("toGo").hidden || $("toGo").disabled ? $("toShare") : $("toGo")) : $("toCode").value ? $("toJoin") : $("toHost");
  f.focus({ preventScroll: true });
}
function closeTogether() { buildTitle(); setScreen("title"); ($("togetherBtn") || $("playBtn")).focus({ preventScroll: true }); }
function buildTogether() {
  if (!$("together")) return;
  const m = COOP.mate, open = !!NET.code, set = (id, s) => { $(id).textContent = s; };
  $("toOut").hidden = open; $("toIn").hidden = !open;
  set("toTitle2", T("👥 Play together", "👥 Samen spelen"));
  set("toInfo", T("Play a level with a friend, each on your own device. You share the keys, gems and tools, and finish together.", "Speel een level met een vriend, elk op je eigen apparaat. Jullie delen de sleutels, edelstenen en het gereedschap, en halen het level samen."));
  set("toNameLbl", T("Your name (your friend sees it)", "Je naam (je vriend ziet hem)"));
  $("toName").placeholder = T("Your name", "Je naam");
  set("toHost", T("🏠 Make a room", "🏠 Maak een kamer"));
  set("toCodeLbl", T("Or join your friend with a code", "Of ga met een code naar je vriend toe"));
  $("toCode").placeholder = T("Code", "Code");
  set("toJoin", T("Join", "Meedoen"));
  set("toRoomLbl", T("Your room's code", "De code van jullie kamer"));
  set("toRoom", NET.code);
  set("toShare", T("🔗 Share the link", "🔗 Deel de link"));
  set("toLeave", T("👋 Leave the room", "👋 Kamer verlaten"));
  set("toBack", T("Back", "Terug"));
  const you = myName || T("You", "Jij");
  set("toWho", `🧒 ${you}` + (m ? ` · 🧒 ${m.name}` : ""));
  const go = $("toGo"), ok = NET.status === "open" || NET.status === "blocked";
  go.hidden = NET.host ? false : !(m && m.ok && m.g);
  go.disabled = NET.host && (!ok || !m || !m.ok);
  go.textContent = NET.host ? T("▶ Choose a level", "▶ Kies een level") : T("▶ Join in", "▶ Meespelen");
  let s = { "": "", connecting: T("Connecting…", "Verbinden…"), nolib: T("Playing together needs an internet connection.", "Samen spelen kan alleen met internet."),
    failed: T("The room could not be opened. Try again.", "De kamer kon niet worden geopend. Probeer het nog eens."),
    full: T("Two players are already in that room.", "Er zijn al twee spelers in die kamer."),
    blocked: T("Your friend was found, but a network does not let you connect yet. Still trying…", "Je vriend is gevonden, maar een netwerk laat de verbinding nog niet toe. We blijven het proberen…"),
    open: "" }[NET.status];
  if (NET.status === "blocked" && m) s = "";
  if (ok && !m && NET.status === "open") s = NET.host ? T("Waiting for your friend… Share the link or read out the code.", "Wachten op je vriend… Deel de link of lees de code voor.") : T("Looking for your friend… This can take a moment.", "Je vriend zoeken… Dat kan even duren.");
  if (m && !m.ok) s = T("You and your friend have different versions of Timmy. Update both (reload the page, or update the app) and try again.", "Jij en je vriend hebben een andere versie van Timmy. Werk allebei bij (laad de pagina opnieuw of werk de app bij) en probeer het opnieuw.");
  else if (m && NET.host) s = T(`${m.name} is here. Choose a level!`, `${m.name} is er. Kies een level!`);
  else if (m) s = m.g ? T(`${m.name} is playing: ${LEVELS[m.li]?.name || ""}`, `${m.name} speelt: ${LEVELS[m.li]?.name || ""}`) : T(`${m.name} is choosing a level…`, `${m.name} kiest een level…`);
  set("toStatus", [COOP.note, s].filter(Boolean).join(" · "));
}
// opened from an invitation link: the code is filled in, only your name and one press are left
function roomFromLink() {
  let code = "";
  try { code = cleanCode(new URLSearchParams(location.search).get("room")); } catch (e) {}
  if (!code || !COOP_CAN) return;
  togetherDom();
  $("toCode").value = code;
  openTogether();
  if (!myName) $("toName").focus({ preventScroll: true });
}

// what game.js, draw.js and main.js ask of this file
if (COOP_CAN) coopHook = {
  on: coopOn, tick: coopTick, movers: coopMovers, aim: coopAim, exit: coopExit, card: coopCard, pause: coopPause,
  door: (d) => { if (coopOn()) G.coopDoors.add(d.n); },
  draw: drawMate, asMate, outfit: myOutfit,
  // may you start level li yourself? In a room the host chooses, while there is one
  mayPlay: () => {
    if (!NET.code || NET.host || COOP.follow || !COOP.mate) return true;
    openTogether();
    return false;
  },
  started: (li) => {
    COOP.solo = null;
    if (!NET.code) return;
    if (!NET.host && !COOP.mate) { coopUnbind(); COOP.solo = G; return; }
    if (NET.host) coopBind(li, Math.random().toString(36).slice(2, 12) || "g");
    else coopBind(li, COOP.mate.g);
    coopSend("hello", myHello());
  }
};
// @license-end
