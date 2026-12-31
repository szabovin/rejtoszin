import { connect, DEMO } from "./db.js?v=15";
import { TOPICS, KIDS_TOPICS } from "./words.js?v=15";
import { $, esc, pick, render, confirmTap, showHelp, helpBtn } from "./util.js?v=15";
import { openEditor, usable } from "./topics.js?v=15";
import { initCloud, onTopics } from "./store.js?v=15";
import { play, soundButton } from "./sound.js?v=15";
import { addRound, awards } from "./awards.js?v=15";

let lastPhase = null, lastPlayers = null, lastVotes = 0;
const MIN = 3, SPEAKERS = 4, CHART_MS = 6000, VERDICT_MS = 8500;
let shown = "", db, code, base, pub = null, players = {}, votes = {}, secret = null, guess = null, timer;

export async function start() {
  document.body.className = "tv";
  db = await connect();
  code = localStorage.rszRoom;
  if (!code || await db.get(`rooms/${code}/host`) !== db.uid) await newRoom();
  base = `rooms/${code}`;
  secret = await db.get(`${base}/secret`);
  pub = await db.get(`${base}/public`) || { phase: "lobby", round: 0 };
  pub.custom = usable().map(t => t.name);
  await db.set(`${base}/public`, pub);
  soundButton();
  onTopics(syncCustom);
  initCloud(db);
  db.on(`${base}/players`, v => { players = v || {}; ensureVip(); prune(); draw(); });
  db.on(`${base}/votes`, v => { votes = v || {}; draw(); checkVotes(); });
  db.on(`${base}/guess`, v => { guess = v; if (v && pub.phase === "guess") finish(v); });
  db.on(`${base}/cmd`, c => { if (c && c.n === pub.n) c.do === "vip" ? passVip(c.to, c.ok) : c.do === "talk" ? setTalkers(c.d) : c.do === "pick" ? setPick(c.v) : command(c.do); });
  if (pub.phase === "chart") later(showVerdict, CHART_MS);
  if (pub.phase === "verdict") later(() => setPub({ phase: "guess" }), VERDICT_MS);
  draw();
}

async function newRoom() {
  const abc = "ABCDEFGHJKLMNPRSTUVZ";
  do code = Array.from({ length: 4 }, () => pick(abc)).join("");
  while (await db.get(`rooms/${code}/host`));
  await db.set(`rooms/${code}/host`, db.uid);
  localStorage.rszRoom = code;
}

const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
const ids = () => Object.keys(players).filter(id => (players[id].g || 0) === (pub?.game || 0) && pub?.kicked?.[id] !== players[id].t).sort((a, b) => players[a].t - players[b].t);
const speakers = () => pub.speakers || pub.order;
const name = id => esc(players[id]?.name ?? pub.names?.[id] ?? pub.allNames?.[id] ?? "?");

// n = lépésszámláló, hogy egy régi gombnyomás ne hasson az új fázisra
async function setPub(patch) {
  pub = { ...pub, ...patch, n: (pub.n || 0) + 1 };
  await db.set(`${base}/public`, pub);
  draw();
}
function ensureVip() {
  const first = ids()[0] || null;
  if (pub && first && !ids().includes(pub.vip)) setPub({ vip: first });
}
// Kivétel a TV-ről: csak ezt a csatlakozást érvényteleníti, újra be lehet szállni.
async function kick(id) {
  if (!players[id]) return;
  await setPub({ kicked: { ...pub.kicked, [id]: players[id].t } });
  ensureVip();
  prune();
}
// Kör közben kiszállt játékosok kezelése.
function prune() {
  if (!pub?.order || dealing) return;
  const here = ids(), gone = pub.order.filter(id => !here.includes(id));
  if (!gone.length) return;
  if (pub.phase === "guess" && gone.includes(secret.cham)) return finish("");
  if (pub.phase !== "clue" && pub.phase !== "vote") return;
  const order = pub.order.filter(id => here.includes(id));
  if (order.length < MIN) return setPub({ phase: "lobby" });
  if (gone.includes(secret.cham)) return newRound(false, true);
  for (const [from, to] of Object.entries(votes)) if (gone.includes(to)) db.set(`${base}/votes/${from}`, null);
  setPub({ order, speakers: speakers().filter(id => here.includes(id)) }).then(checkVotes);
}

// A játékmester válasza egy átadási kérésre.
function passVip(to, ok) {
  const ask = players[to]?.ask;
  if (!ask || !ids().includes(to) || (ok && pub.locked)) return;
  setPub({ handled: { ...pub.handled, [to]: ask }, ...(ok ? { vip: to } : {}) });
}
// Beszélők száma körönként; a következő osztástól érvényes.
function setTalkers(d) {
  const max = Math.max(MIN, ids().length);
  setPub({ talkers: Math.min(max, Math.max(MIN, Math.min(pub.talkers || SPEAKERS, max) + d)) });
}
// Lezárt állapotban nem lehet átvételt kérni; a függő kérések elvesznek.
function toggleLock() {
  const handled = { ...pub.handled };
  for (const id of ids()) if (players[id].ask) handled[id] = players[id].ask;
  setPub({ locked: !pub.locked, handled });
}
// Témaválasztás: "" = véletlen, "*own" = saját témák, "c:név" / "b:név" = konkrét. A következő osztástól él.
function setPick(v) { setPub({ pick: v || null }); }
// A saját témák listája változott (itt vagy egy másik eszközön).
function syncCustom() {
  const custom = usable().map(t => t.name);
  if (JSON.stringify(custom) === JSON.stringify(pub.custom || [])) return;
  const gone = pub.pick && (pub.pick.startsWith("c:") ? !custom.includes(pub.pick.slice(2)) : pub.pick === "*own" && !custom.length);
  setPub({ custom, ...(gone ? { pick: null } : {}) });
}
const editTopics = () => openEditor(syncCustom);
// Játék lezárása díjakkal, illetve új játék ugyanazokkal a játékosokkal.
function endGame() {
  clearTimeout(timer);
  setPub({ phase: "final", awards: awards(pub.stats) });
}
function playAgain() {
  setPub({ phase: "lobby", round: 0, used: [], score: null, stats: null, played: 0, awards: null, spoke: null, order: null, voted: null });
}
function command(c) {
  if (c === "end" && pub.played && (pub.phase === "result" || pub.phase === "lobby")) endGame();
  if (c === "again" && pub.phase === "final") playAgain();
  if (c === "lock") toggleLock();
  if (c === "start" && (pub.phase === "lobby" || pub.phase === "result")) newRound();
  if (c === "vote" && pub.phase === "clue" && !dealing) setPub({ phase: "vote" });
  if (c === "mode" && (pub.phase === "lobby" || pub.phase === "result")) setPub({ kids: !pub.kids, used: [] });
  if (c === "reset" && !dealing) reset();
  if (c === "topic" && pub.phase === "clue") newRound(true);
  if (c === "redeal" && (pub.phase === "clue" || pub.phase === "vote") && !dealing) newRound(false, true);
  if (c === "close" && pub.phase === "vote" && Object.keys(votes).length) tally();
  if (c === "skip" && pub.phase === "guess") finish("");
}

// Vissza a lobbyba, nullázott pontokkal; mindenkinek újra be kell szállnia.
async function reset() {
  clearTimeout(timer);
  votes = {}; guess = null; secret = null;
  await db.set(`${base}/votes`, null);
  await db.set(`${base}/guess`, null);
  await db.set(`${base}/private`, null);
  await db.set(`${base}/secret`, null);
  await setPub({
    phase: "lobby", locked: false, game: (pub.game || 0) + 1, vip: null, round: 0, used: [], score: null, voted: null, speakers: null, spoke: null, order: null, names: null,
    tally: null, chameleon: null, caught: null, word: null, guess: null, gain: null, stats: null, played: 0, awards: null, allNames: null
  });
}

let dealing = false;
// sameRound: témakör-csere, új szó; a kaméleon, a sorrend és a kör száma marad
// redeal: kör kihagyása; minden újrasorsolódik, a kör száma marad, pont nincs
async function newRound(sameRound, redeal) {
  if (dealing) return;
  dealing = true;
  try { await deal(sameRound, redeal); } finally { dealing = false; }
  prune();
}
async function deal(sameRound, redeal) {
  const list = sameRound ? pub.order : ids();
  if (list.length < MIN) return;
  const own = usable().map(t => ({ key: "c:" + t.name, name: t.name, words: shuffle(t.words).slice(0, 16) }));
  const all = [...own, ...(pub.kids ? KIDS_TOPICS : TOPICS).map(t => ({ key: "b:" + t.name, ...t }))];
  // "Másik témakör" esetén a konkrét választás érvényét veszti
  const choice = sameRound && pub.pick !== "*own" ? null : pub.pick;
  const one = all.find(t => t.key === choice);
  const topics = one ? [one] : choice === "*own" && own.length ? own : all;
  const used = pub.used || [];
  let free = topics.filter(t => !used.includes(t.key));
  if (!free.length) free = topics.length > 1 ? topics.filter(t => t.key !== used[used.length - 1]) : topics;
  // ha a kiválasztott körből minden volt már, az a kör újraindul
  const keep = topics.some(t => !used.includes(t.key)) ? used : used.filter(k => !topics.some(t => t.key === k));
  const topic = pick(free), round = (pub.round || 0) + (sameRound || redeal ? 0 : 1);
  const n = (pub.deal || 0) + 1;
  // kihagyás után más kezd
  const s = sameRound ? 0 : pick([...list.keys()].filter(i => !redeal || list[i] !== pub.order?.[0]));
  const order = [...list.slice(s), ...list.slice(0, s)];
  const spoke = { ...pub.spoke };
  let talk = sameRound && speakers();
  if (!talk) {
    const turn = order.map(id => [id, (spoke[id] || 0) + Math.random()]).sort((a, b) => a[1] - b[1]).slice(0, pub.talkers || SPEAKERS).map(x => x[0]);
    talk = order.filter(id => turn.includes(id));
    talk.forEach(id => spoke[id] = (spoke[id] || 0) + 1);
  }
  secret = { cham: sameRound ? secret.cham : pick(talk), word: pick(topic.words) };
  guess = null; votes = {};
  await db.set(`${base}/votes`, null);
  await db.set(`${base}/guess`, null);
  await db.set(`${base}/secret`, secret);
  await db.set(`${base}/private`, Object.fromEntries(list.map(id =>
    [id, id === secret.cham ? { deal: n, cham: true } : { deal: n, word: secret.word }])));
  await setPub({
    phase: "clue", round, deal: n, topic: topic.name, words: topic.words,
    order, speakers: talk, spoke,
    names: Object.fromEntries(list.map(id => [id, players[id]?.name ?? pub.names[id]])),
    used: [...keep, topic.key], voted: null, ...(sameRound && pub.pick !== "*own" ? { pick: null } : {}),
    allNames: { ...pub.allNames, ...Object.fromEntries(list.map(id => [id, players[id]?.name ?? pub.names?.[id]])) },
    tally: null, chameleon: null, caught: null, word: null, guess: null, gain: null
  });
}

let tallying = false;
function checkVotes() {
  if (pub?.phase === "vote" && pub.order.every(id => votes[id])) tally();
}
async function tally() {
  if (tallying) return;
  tallying = true;
  const count = Object.fromEntries(speakers().map(id => [id, 0]));
  Object.entries(votes).forEach(([from, v]) => { if (pub.order.includes(from) && v in count) count[v]++; });
  await setPub({ phase: "chart", tally: count, voted: { ...votes } });
  tallying = false;
  later(showVerdict, CHART_MS);
}
async function showVerdict() {
  const max = Math.max(...Object.values(pub.tally));
  const top = speakers().filter(id => pub.tally[id] === max);
  // holtversenynél a kaméleon megússza
  await setPub({ phase: "verdict", chameleon: secret.cham, caught: top.length === 1 && top[0] === secret.cham });
  later(() => setPub({ phase: "guess" }), VERDICT_MS);
}
async function finish(g) {
  if (pub.phase !== "guess") return;
  const right = g === secret.word;
  const gain = Object.fromEntries(pub.order.map(id => {
    const cham = id === secret.cham;
    if (pub.caught) return [id, right ? (cham ? 1 : 0) : (cham ? 0 : 2)];
    return [id, cham ? 2 + (right ? 1 : 0) : 0];
  }));
  const score = { ...pub.score };
  for (const id in gain) score[id] = (score[id] || 0) + gain[id];
  const stats = addRound(pub.stats, pub.order, pub.voted, secret.cham, pub.caught, right);
  await setPub({ phase: "result", guess: g, word: secret.word, gain, score, stats, played: (pub.played || 0) + 1 });
}

const grid = () => `<div class="grid">${pub.words.map(w =>
  `<div class="cell ${w === pub.word ? "hit" : ""} ${w === pub.guess && w !== pub.word ? "miss" : ""}">${esc(w)}</div>`).join("")}</div>`;
const btn = (c, label, off) => `<button data-c="${c}" ${off ? "disabled" : ""}>${label}</button>`;
const joinUrl = () => `${location.origin}${location.pathname}?szoba=${code}`;

// QR a későn érkezőknek, bal oldali sávban, hogy a szavak látszódjanak.
// Rámutatásra ideiglenes, kattintásra rögzül. Az #app-on kívül van, így a frissítések nem zárják be.
function showQr(pin) {
  let o = $("#qrpop");
  if (!o) {
    o = document.createElement("div");
    o.id = "qrpop";
    o.innerHTML = `<div id="qrbig"></div><p class="code">${code}</p><p>Olvasd be, a következő körtől játszol.</p><ul class="chips">${kickChips()}</ul>`;
    o.onclick = closeQr;
    document.body.append(o);
    document.body.classList.add("qrside");
    bindKick(o, b => b.parentNode.remove());
    new QRCode(o.querySelector("#qrbig"), { text: joinUrl(), width: 320, height: 320 });
  }
  if (pin) o.classList.add("pinned");
}
function closeQr() {
  $("#qrpop")?.remove();
  document.body.classList.remove("qrside");
}
const unhover = () => { if (!$("#qrpop.pinned")) closeQr(); };
const kickChips = () => ids().map(id => `<li class="k"><button class="ghost kick" data-kick="${id}">${name(id)} ×</button></li>`).join("");
const bindKick = (root, after) => root.querySelectorAll("[data-kick]").forEach(b => {
  confirmTap(b, () => { kick(b.dataset.kick); after?.(b); });
  const tap = b.onclick;
  b.onclick = e => { e.stopPropagation(); tap(); };
});
const topicSelect = () => {
  const opt = (v, label) => `<option value="${esc(v)}" ${(pub.pick || "") === v ? "selected" : ""}>${esc(label)}</option>`;
  const own = pub.custom || [];
  return `<label class="pick">Témakör: <select data-pick>${opt("", "Véletlen")}${own.length ? opt("*own", "Csak saját témák") +
    `<optgroup label="Saját">${own.map(n => opt("c:" + n, n)).join("")}</optgroup>` : ""}<optgroup label="Beépített">${(pub.kids ? KIDS_TOPICS : TOPICS).map(t => opt("b:" + t.name, t.name)).join("")}</optgroup></select></label>`;
};
const endBtn = '<button class="ghost" data-end>Játék lezárása</button>';
const chart = (small) => {
  const max = Math.max(1, ...Object.values(pub.tally));
  return `<div class="verdict">${small ? verdictText() : ""}</div><div class="chart ${small ? "small" : ""}">${speakers().map(id => `<div class="col ${small && id === pub.chameleon ? "cham" : ""}"><b>${pub.tally[id]}</b>
    <div class="bar" style="--h:${pub.tally[id] / max}"></div><span>${name(id)}</span></div>`).join("")}</div>`;
};
const verdictText = () => `<p class="big">A kaméleon nem más, mint<span class="dots"><i>.</i><i>.</i><i>.</i></span></p><h2 class="pop">${name(pub.chameleon)}</h2>
  <p class="big late">${pub.caught ? "Lebukott!" : "Megúszta!"}</p>`;
function sounds(p) {
  const n = ids().length, v = Object.keys(votes).length;
  if (lastPlayers !== null && n > lastPlayers) play("join");
  if (p === "vote" && v > lastVotes) play("vote");
  lastPlayers = n; lastVotes = v;
  if (p === lastPhase) return;
  if (lastPhase !== null) {
    ({ clue: ["deal"], vote: ["voting"], chart: ["drum"], verdict: ["reveal", pub.caught ? "caught" : "escaped"], result: ["result"], final: ["fanfare"] }[p] || []).forEach(play);
  }
  lastPhase = p;
}
const redealBtn = '<button class="ghost" data-redeal>Kör kihagyása</button>';
const gmLabel = () => players[pub.vip] || pub.names?.[pub.vip] ? `<p class="gm">Játékmester: <b>${name(pub.vip)}</b></p>` : "";
const resetBtn = () => `<button class="ghost reset" data-reset>Újrakezdés</button>`;
const modeBtn = () => btn("mode", `Szavak: ${pub.kids ? "Gyerek" : "Felnőtt"} (váltás)`);

function draw() {
  if (!pub) return;
  const p = pub.phase, list = ids(), scene = `${p}-${pub.round}-${pub.deal}`;
  if (scene !== $("#app").dataset.scene) closeQr();
  sounds(p);
  let h = "";
  if (p === "lobby") {
    const url = joinUrl();
    h = `<h1>Rejtőszín</h1><div class="lobby"><div><div id="qr"></div><p class="code">${code}</p>
      ${DEMO ? `<p>DEMO mód: <a href="${url}" target="_blank" rel="noopener">nyiss játékost új fülön</a></p>` : "<p>Olvasd be a telefonoddal</p>"}</div>
      <div><h2>Játékosok (${list.length})</h2><ul class="chips">${kickChips()}</ul>
      ${btn("start", list.length < MIN ? `Még ${MIN - list.length} játékos kell` : "Indulhat!", list.length < MIN)} ${modeBtn()} ${helpBtn}<div>${topicSelect()} <button class="ghost" data-edit>Speciális témák</button>${pub.played ? " " + endBtn : ""}</div></div></div>${gmLabel()}${resetBtn()}`;
    if (h === shown) return;
    render(shown = h, scene);
    new QRCode($("#qr"), { text: url, width: 320, height: 320 });
  } else {
    h = `<header><h1>${esc(pub.topic)}</h1><span>${pub.round}. kör · szoba: ${code}</span></header>`;
    if (p === "clue") h += grid() + `<p class="big">${speakers().length < pub.order.length ? "Most ők mondanak egy-egy szót, a többiek figyelnek és szavaznak:" : "Mindenki mond egy szót, ebben a sorrendben:"}</p>
      <ul class="chips">${speakers().map((id, i) => `<li>${i + 1}. ${name(id)}</li>`).join("")}</ul><div>${btn("vote", "Szavazás indítása")} ${btn("topic", "Másik témakör")} ${redealBtn}</div>`;
    if (p === "vote") h += grid() + `<p class="big">Ki a kaméleon${speakers().length < pub.order.length ? " a beszélők közül" : ""}? Szavazzatok a telefonon!</p>
      <ul class="chips">${pub.order.map(id => `<li class="${votes[id] ? "done" : ""}">${votes[id] ? "" : "… "}${name(id)}</li>`).join("")}</ul><div>${btn("close", "Lezárás a beérkezett szavazatokkal")} ${redealBtn}</div>`;
    if (p === "chart" || p === "verdict") h += chart(p === "verdict");
    if (p === "guess") h += `<div class="split"><section class="wait"><div class="lizard"></div>
      <h2>${name(pub.chameleon)}</h2><p class="big">A kaméleon tippjét várjuk<span class="dots"><i>.</i><i>.</i><i>.</i></span></p>
      <p>${pub.caught ? "Ha eltalálja a szót, menti a bőrét." : "Bónuszpont jár érte."}</p>${btn("skip", "Tipp kihagyása")}</section>
      <section>${grid()}</section></div>`;
    if (p === "result") h += grid() + `<p class="big">A szó: <b>${esc(pub.word)}</b>. ${name(pub.chameleon)} tippje: <b>${esc(pub.guess || "nincs")}</b></p>
      <ol class="score">${Object.keys(pub.score).sort((a, b) => pub.score[b] - pub.score[a]).map(id =>
        `<li><span>${name(id)}</span><b>${pub.score[id]}${pub.gain[id] ? ` <i>+${pub.gain[id]}</i>` : ""}</b></li>`).join("")}</ol><div>${btn("start", "Következő kör", list.length < MIN)} ${modeBtn()} ${endBtn}</div>${topicSelect()}`;
    if (p === "final") h = `<header><h1>Vége a játéknak!</h1><span>${pub.played} kör</span></header>
      <ol class="score">${Object.keys(pub.score || {}).sort((a, b) => pub.score[b] - pub.score[a]).map((id, i) =>
        `<li class="${pub.score[id] === Math.max(...Object.values(pub.score)) ? "win" : ""}"><span>${i + 1}. ${name(id)}</span><b>${pub.score[id]}</b></li>`).join("")}</ol>
      <div class="awards">${(pub.awards || []).map((a, i) => `<article style="animation-delay:${1 + i * .6}s"><h3>${esc(a.title)}</h3><h2>${a.ids.map(name).join(", ")}</h2><p>${esc(a.text)}</p></article>`).join("")}</div>
      <div>${btn("again", "Új játék")}</div>`;
    h += `<button class="ghost qrbtn" data-qr>QR-kód</button>` + gmLabel() + resetBtn();
    if (h === shown) return;
    const bars = $("#app .chart:not(.small)");
    if (p === "verdict" && bars) {
      // nem rajzoljuk újra: az oszlopok simán összemennek, és fölöttük jön a bejelentés
      shown = h;
      $("#app").dataset.scene = scene;
      $("#app .verdict").innerHTML = verdictText();
      bars.classList.add("small");
      bars.children[speakers().indexOf(pub.chameleon)]?.classList.add("cham");
    } else render(shown = h, scene);
  }
  bindKick($("#app"));
  const qr = $("[data-qr]");
  if (qr) {
    qr.onmouseenter = () => showQr();
    qr.onmouseleave = unhover;
    qr.onclick = () => $("#qrpop.pinned") ? closeQr() : showQr(true);
    if (!qr.matches(":hover")) unhover();
  }
  if ($("[data-help]")) $("[data-help]").onclick = showHelp;
  if ($("[data-edit]")) $("[data-edit]").onclick = editTopics;
  if ($("[data-pick]")) $("[data-pick]").onchange = e => setPick(e.target.value);
  document.querySelectorAll("[data-end]").forEach(b => confirmTap(b, () => command("end")));
  document.querySelectorAll("[data-reset]").forEach(b => confirmTap(b, () => command("reset")));
  document.querySelectorAll("[data-redeal]").forEach(b => confirmTap(b, () => command("redeal")));
  document.querySelectorAll("[data-c]").forEach(b => b.onclick = () => command(b.dataset.c));
}
