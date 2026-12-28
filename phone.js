import { connect } from "./db.js?v=9";
import { $, esc, pick, render, confirmTap, showHelp, helpBtn } from "./util.js?v=9";

let db, base, pub, players = {}, mine = null, myVote = null, spun = 0, spinning = false, hidden = false, shown = "";
let secretMode = localStorage.rszSecret === "1";

export async function start(code) {
  document.body.className = "phone";
  db = await connect();
  base = `rooms/${code}`;
  if (!await db.get(`${base}/host`)) return render(`<h2>Nincs ilyen szoba: ${esc(code)}</h2>`);
  db.on(`${base}/public`, v => { pub = v; draw(); });
  db.on(`${base}/players`, v => { players = v || {}; draw(); });
  db.on(`${base}/private/${db.uid}`, v => { mine = v; draw(); });
  db.on(`${base}/votes/${db.uid}`, v => { myVote = v; draw(); });
}

const send = (c, extra) => db.set(`${base}/cmd`, { do: c, n: pub.n, t: Date.now(), ...extra });
// Függő kérés: aktív játékos kérte, és a játékvezető még nem válaszolt rá.
const out = id => !players[id] || (players[id].g || 0) !== (pub.game || 0) || pub.kicked?.[id] === players[id].t;
const asking = id => !out(id) && !pub.locked && id !== pub.vip && players[id]?.ask && (players[id].g || 0) === (pub.game || 0) && pub.handled?.[id] !== players[id].ask;
const name = id => esc(pub.names?.[id] ?? players[id]?.name ?? "?");

// Egy koppintás = leadva; a többi gomb azonnal letiltódik.
function tapOnce(kind, save) {
  const all = document.querySelectorAll(`[data-${kind}]`);
  all.forEach(b => b.onclick = () => {
    all.forEach(x => x.disabled = true);
    b.classList.add("sel");
    save(b.dataset[kind]);
  });
}

function join() {
  if ($("#name")) return;
  render(`<h1>Rejtőszín</h1><input id="name" maxlength="14" placeholder="Neved" value="${esc(localStorage.rszName || "")}"><button id="go">Beszállok</button>${helpBtn}`);
  $("[data-help]").onclick = showHelp;
  $("#go").onclick = () => {
    const n = $("#name").value.trim();
    if (!n) return;
    localStorage.rszName = n;
    db.set(`${base}/players/${db.uid}`, { name: n, t: Date.now(), g: pub.game || 0 });
  };
}

function draw() {
  if (!pub || spinning) return;
  if (out(db.uid)) return join();
  const p = pub.phase, vip = pub.vip === db.uid, inRound = pub.order?.includes(db.uid);
  const vipBtn = (c, l) => vip ? `<button class="ghost" data-c="${c}">${l}</button>` : "";
  const modeBtn = vipBtn("mode", `Szavak: ${pub.kids ? "🧒 Gyerek" : "🧑 Felnőtt"} (váltás)`);
  const me = `<p class="me">${esc(players[db.uid].name)}</p>`;
  let h = me;

  if (p === "lobby") h += `<h2>Bent vagy! Nézd a TV-t.</h2>${vipBtn("start", "Indítás")}${modeBtn}${helpBtn}`;
  else if (!inRound) h += `<h2>Folyik a kör, a következőbe beszállsz.</h2>${vipBtn("start", "Következő kör")}`;
  else if (p === "clue") {
    if (mine?.deal !== pub.deal) return;
    if (spun !== pub.deal) return spin();
    const talk = pub.speakers || pub.order;
    if (talk.length < pub.order.length) h += `<h2>${talk.includes(db.uid) ? "🗣️ Te is mondasz egy szót" : "👀 Most csak figyelsz és szavazol"}</h2>`;
    h += card() + vipBtn("vote", "Szavazás indítása") + vipBtn("topic", "Másik témakör");
  } else if (p === "vote") {
    if (myVote) h += `<h2>Leadtad: ${name(myVote)}</h2><p>Várjuk a többieket…</p>`;
    else h += `<h2>Ki a kaméleon?</h2><div class="list">${(pub.speakers || pub.order).filter(id => id !== db.uid).map(id =>
      `<button class="opt" data-vote="${id}">${name(id)}</button>`).join("")}</div>`;
  } else if (p === "chart" || p === "verdict") h += `<h2>Nézd a TV-t! 👀</h2>`;
  else if (p === "guess") {
    if (mine?.cham) h += `<h2>Mi volt a szó?</h2><div class="words">${pub.words.map(w =>
      `<button class="opt" data-guess="${esc(w)}">${esc(w)}</button>`).join("")}</div>`;
    else h += `<h2>${name(pub.chameleon)} tippel…</h2>`;
  } else if (p === "result") h += `<h2>+${pub.gain[db.uid] || 0} pont</h2><p>Összesen: ${pub.score[db.uid] || 0}</p>${vipBtn("start", "Következő kör")}${modeBtn}`;

  // Ki szavazott rám? Csak a leleplezés után.
  if ((p === "guess" || p === "result") && inRound && (pub.speakers || pub.order).includes(db.uid)) {
    const who = Object.keys(pub.voted || {}).filter(id => pub.voted[id] === db.uid);
    h += who.length ? `<div class="accusers"><p>Rád szavazott:</p><h2>${who.map(name).join(", ")}</h2></div>`
      : `<div class="accusers"><p>Senki nem szavazott rád 😇</p></div>`;
  }

  if (vip && inRound && (p === "clue" || p === "vote")) h += `<button class="ghost" data-redeal>⟲ Kör kihagyása</button>`;

  if (vip && (p === "lobby" || p === "result")) {
    const max = Math.max(3, Object.keys(players).filter(id => !out(id)).length);
    const talk = Math.min(pub.talkers || 4, max);
    h += `<div class="stepper"><p>Beszélők körönként</p>
      <button class="ghost" data-talk="-1" ${talk <= 3 ? "disabled" : ""}>−</button><b>${talk}</b><button class="ghost" data-talk="1" ${talk >= max ? "disabled" : ""}>+</button></div>`;
  }
  if (vip) h += `<button class="ghost" data-c="lock">${pub.locked ? "🔒 Vezetőkérés letiltva" : "🔓 Vezetőkérés engedélyezve"}</button>`;

  if (vip) h += `<button class="ghost reset" data-reset>↺ Újrakezdés</button>`;

  h += `<button class="ghost small" data-leave>Kiszállok</button>`;

  if (vip) {
    const who = Object.keys(players).filter(asking).sort((a, b) => players[a].ask - players[b].ask)[0];
    if (who) h = h.replace(me, `${me}<div class="ask"><p><b>${name(who)}</b> átvenné a játékvezető szerepet. Átadod?</p>
      <div><button data-pass="${who}" data-ok="1">Átadom</button> <button class="ghost" data-pass="${who}">Nem</button></div></div>`);
  } else h += pub.locked ? `<p class="small">🔒 A játékvezetői szerep le van zárva</p>`
    : asking(db.uid) ? `<p class="small">Kérés elküldve, várjuk a játékvezetőt…</p>`
    : `<button class="ghost small" data-ask>🎩 Legyek én a játékvezető</button>`;
  if (vip && p !== "clue") h = h.replace(me, `${me}<p class="small">🎩 Te vagy a játékvezető</p>`);

  const key = pub.n + h;
  if (key === shown && $(".me")) return;
  shown = key;
  render(h, `${p}-${pub.round}-${pub.deal}`);
  document.querySelectorAll("[data-c]").forEach(b => b.onclick = () => send(b.dataset.c));
  document.querySelectorAll("[data-leave]").forEach(b => confirmTap(b, () => db.set(`${base}/players/${db.uid}`, null)));
  document.querySelectorAll("[data-talk]").forEach(b => b.onclick = () => send("talk", { d: +b.dataset.talk }));
  document.querySelectorAll("[data-redeal]").forEach(b => confirmTap(b, () => send("redeal")));
  if ($("#secret")) $("#secret").onchange = e => {
    secretMode = hidden = e.target.checked;
    localStorage.rszSecret = secretMode ? "1" : "0";
    draw();
  };
  document.querySelectorAll("[data-reset]").forEach(b => confirmTap(b, () => send("reset")));
  if ($("[data-help]")) $("[data-help]").onclick = showHelp;
  document.querySelectorAll("[data-pass]").forEach(b => b.onclick = () => send("vip", { to: b.dataset.pass, ok: !!b.dataset.ok }));
  if ($("[data-ask]")) $("[data-ask]").onclick = () => db.set(`${base}/players/${db.uid}`, { ...players[db.uid], ask: Date.now() });
  tapOnce("vote", v => db.set(`${base}/votes/${db.uid}`, v));
  tapOnce("guess", v => db.set(`${base}/guess`, v));
  if ($("#card")) $("#card").onclick = () => { hidden = !hidden; draw(); };
}

const card = () => `<button id="card" class="card">${hidden ? "🙈" : mine.cham ? "🦎<br>Te vagy a KAMÉLEON" : esc(mine.word)}</button>
  <p>${esc(pub.topic)} · koppints ${hidden ? "a felfedéshez" : "az elrejtéshez"}</p>
  <label class="secret"><input type="checkbox" id="secret" ${secretMode ? "checked" : ""}> Titkos mód</label>`;

// A kaméleonnál is ugyanúgy pörög, hogy a szomszéd ne vegye észre.
function spin() {
  spinning = true; hidden = secretMode; shown = "";
  const deal = pub.deal, words = pub.words;
  render(`<p class="me">${esc(players[db.uid].name)}</p><div class="card spin" id="s"></div><p>Pörög…</p>`);
  let i = 0;
  const step = () => {
    $("#s").textContent = pick(words);
    if (++i < 20) return setTimeout(step, 60 + i * 8);
    spinning = false; spun = deal; draw();
  };
  step();
}
