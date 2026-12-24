// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the room two players meet in, peer to peer over WebRTC (what they do there is in coop.js).
// Trystero (MIT, vendor/trystero.min.js, loaded only when you make or join a room) finds the other player through
// public Nostr relays; after that everything goes straight from browser to browser, or, where a network does not allow
// that, through a TURN server that passes on the encrypted messages. Taken over from Svenska Rallyt's js/net.js.

const TRYSTERO_URL = new URL("vendor/trystero.min.js", document.baseURI).href;
// Our own key service (w3nl/svenska-rallyt, cloudflare/turn/) hands out short-lived keys for Cloudflare's TURN servers.
// It answers this game's website and Android app too. Without an answer the game goes on without TURN.
const TURN_URL = "https://svenska-rallyt-turn.hckrnews.workers.dev/";
// Tells your own address from outside, which a direct connection needs. Given to Trystero, or it asks Google's servers too:
// who sees a player's IP address must be what privacy.html says.
const STUN = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };
const TURN_WAIT = 4000; // ms the room waits for the keys at most
const APP_ID = "nl.w3nl.timmy";
// The relays through which players find each other. Everyone uses all of them, so one living relay in common is enough.
const RELAYS = [
  "relay.primal.net", "relay.nostr.net", "relay.snort.social", "relay.ditto.pub", "nostr-pub.wellorder.net",
  "nostr.azzamo.net", "relay.nostr.com", "bucket.coracle.social", "nostr.data.haus", "nostr.sathoarder.com",
  "relay.mostro.network", "yabu.me"
].map((h) => "wss://" + h);
// Part of the room's name: raise it when a message, or a rule both players must share (such as the physics of what
// moves), changes in a way an older game would get wrong. The levels are compared apart from it (levelPrint(), coop.js).
const NET_PROTO = 1;
const NET_ACTIONS = ["hello", "pos", "facts", "snap", "cloud", "done", "stop", "full"]; // names of at most 12 bytes
const NET_BACKLOG = 3000; // bytes still waiting on a slow line: then a position or snapshot is skipped, old ones are worthless

const NET = { room: null, code: "", host: false, send: {}, tries: 0, leaving: null, joining: null, status: "" };
// filled in by coop.js
let onNetStatus = () => {}, onNetJoin = () => {}, onNetLeave = () => {}, onNetMessage = () => {};
function netStatus(s) { NET.status = s; onNetStatus(); }

const cleanCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
function newRoomCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", n = crypto.getRandomValues(new Uint8Array(5)); // no I, O, 0 or 1: easy to read out
  return [...n].map((v) => A[v % A.length]).join("");
}

// only real TURN entries: a wrong one makes RTCPeerConnection throw, and then nobody could join
function turnList(d) {
  const text = (s) => typeof s === "string" && s.length > 0 && s.length < 2000;
  return (d && Array.isArray(d.iceServers) ? d.iceServers : []).map((s) => {
    const urls = (s && Array.isArray(s.urls) ? s.urls : [s && s.urls]).filter((u) => text(u) && /^turns?:[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/.test(u));
    return urls.length && text(s.username) && text(s.credential) ? { urls, username: s.username, credential: s.credential } : null;
  }).filter(Boolean);
}
async function turnServers() {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), TURN_WAIT);
  try {
    const res = await fetch(TURN_URL, { signal: stop.signal, credentials: "omit", cache: "no-store" });
    return turnList(res.ok ? await res.json() : null);
  } catch (_) { return []; }
  finally { clearTimeout(timer); }
}

// Trystero makes its connections with this, so we know each one's data channel and see how much still waits in it
const CHANNEL = new WeakMap();
function PeerConnection(config) {
  const pc = new RTCPeerConnection(config), make = pc.createDataChannel.bind(pc);
  pc.createDataChannel = (...a) => { const c = make(...a); CHANNEL.set(pc, c); return c; };
  pc.addEventListener("datachannel", (e) => CHANNEL.set(pc, e.channel));
  return pc;
}
function netBusy(id) {
  try { const c = CHANNEL.get(NET.room.getPeers()[id].connection); return !!c && c.bufferedAmount > NET_BACKLOG; }
  catch (_) { return false; }
}

// Did you make room `code`? Remembered for this tab, so whoever made it is still the host after a reload.
function madeRoom(code, made) {
  try {
    if (made) sessionStorage.setItem("timmy-hosted", code);
    return made || sessionStorage.getItem("timmy-hosted") === code;
  } catch (_) { return made; }
}

async function netJoin(code, made = false) {
  code = cleanCode(code);
  if (!code) return;
  netLeave();
  const no = NET.tries; // netLeave() counts on, so an answer that comes after you left is ignored
  NET.code = code; NET.host = madeRoom(code, made);
  netStatus("connecting");
  const keys = turnServers(); // asked for while the library loads
  const fail = (why) => { if (NET.tries === no) { netLeave(); netStatus(why); } };
  let lib;
  try { lib = await import(TRYSTERO_URL); } catch (_) { return fail("nolib"); }
  await NET.leaving; // Trystero refuses to join while it is still leaving
  const turn = await keys;
  if (NET.tries !== no) return;
  let room;
  try {
    room = lib.joinRoom({ appId: APP_ID, relayConfig: { urls: RELAYS }, identity: "none", rtcConfig: STUN, turnConfig: turn, rtcPolyfill: PeerConnection }, `timmy-v${NET_PROTO}-${code}`);
  } catch (_) { return fail("failed"); }
  NET.joining = room;
  const send = {};
  for (const name of NET_ACTIONS) {
    const a = room.makeAction(name);
    send[name] = (data, to) => Promise.resolve(a.send(data, { target: to })).catch(() => {}); // someone who just left: nothing to do
    a.onMessage((d, from) => { if (NET.tries === no && from && from.peerId) onNetMessage(name, d, from.peerId); });
  }
  room.onPeerJoin(({ peerId }) => { if (NET.tries === no) onNetJoin(peerId); });
  room.onPeerLeave(({ peerId }) => { if (NET.tries === no) onNetLeave(peerId); });
  // found through a relay, but no direct connection could be made: Trystero tries again, so only say so
  if (typeof room.onError === "function") room.onError((err) => { if (NET.tries === no && err && err.code === "peer-connect-failed") netStatus("blocked"); });
  NET.send = send;
  let self = null;
  try { self = await room.getSelf(); } catch (_) {}
  if (NET.tries !== no) return;
  if (!self || !self.peerId) return fail("failed");
  NET.joining = null; NET.room = room;
  netStatus("open");
  try { history.replaceState(null, "", "?room=" + code); } catch (_) {}
}

function netLeave() {
  const was = NET.room || NET.joining;
  NET.tries++;
  if (was) { try { NET.leaving = Promise.resolve(was.leave()).catch(() => {}); } catch (_) {} }
  if (NET.code) { try { history.replaceState(null, "", location.pathname); } catch (_) {} }
  NET.room = NET.joining = null; NET.code = ""; NET.host = false; NET.send = {};
  netStatus("");
}
// @license-end
