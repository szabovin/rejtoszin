// Saját ("speciális") témák: szerkesztő és CSV import. Ennek a TV-nek a böngészőjében tárolódnak.
import { esc, confirmTap } from "./util.js?v=14";

const KEY = "rszTopics", NEED = 16;
export function loadTopics() {
  try {
    const list = JSON.parse(localStorage[KEY] || "[]");
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
const save = list => { try { localStorage[KEY] = JSON.stringify(list); } catch (e) { alert("Nem sikerült menteni: " + e.message); } };
export const usable = () => loadTopics().filter(t => t.name.trim() && t.words.length >= NEED);

const low = s => s.trim().toLocaleLowerCase("hu");
function addWord(topic, raw) {
  const w = raw.trim().replace(/\s+/g, " ").slice(0, 30);
  if (!w || topic.words.some(x => low(x) === low(w))) return false;
  topic.words.push(w);
  return true;
}

// Idézőjeles mezőket is kezelő, egyszerű CSV olvasó.
function parseCsv(text) {
  const first = text.split(/\r?\n/)[0];
  const sep = [";", "\t", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !field) quoted = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  row.push(field); rows.push(row);
  return rows;
}

function importCsv(list, buffer) {
  let text;
  // a magyar Excel gyakran nem UTF-8-ban ment
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
  catch { text = new TextDecoder("windows-1250").decode(buffer); }
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (/^(téma|témakör|tema|temakor|topic)$/i.test(rows[0]?.[0]?.trim())) rows.shift();
  const touched = new Map();
  let skipped = 0;
  for (const [a = "", b = ""] of rows) {
    const name = a.trim().slice(0, 30), word = b.trim();
    if (!name && !word) continue;
    if (!name || !word) { skipped++; continue; }
    let topic = list.find(t => low(t.name) === low(name));
    if (!topic) list.push(topic = { name, words: [] });
    if (!touched.has(topic)) touched.set(topic, 0);
    if (addWord(topic, word)) touched.set(topic, touched.get(topic) + 1);
    else skipped++;
  }
  return { touched, skipped };
}

function report({ touched, skipped }) {
  if (!touched.size) return `<p class="bad">Nem találtam importálható sort. Két oszlop kell: téma és szó.</p>`;
  return `<p><b>${touched.size} téma importálva</b>${skipped ? ` (${skipped} sor kihagyva: üres vagy ismétlődő)` : ""}</p><ul>${[...touched].map(([t, added]) =>
    t.words.length < NEED
      ? `<li class="bad">${esc(t.name)}: ${added} új, összesen ${t.words.length}. Még ${NEED - t.words.length} szó kell!</li>`
      : `<li>${esc(t.name)}: ${added} új, összesen ${t.words.length}</li>`).join("")}</ul>`;
}

export function openEditor(onClose) {
  const list = loadTopics();
  const o = document.createElement("div");
  o.id = "editor";
  o.innerHTML = `<div class="bar-top"><h2>Speciális témák</h2>
    <button data-new>+ Új téma</button>
    <label class="file">CSV import<input type="file" accept=".csv,text/csv,text/plain"></label>
    <button class="ghost" data-close>Kész</button></div>
    <p class="hint">Írj be egy szót vagy kifejezést, majd Enter. Legalább ${NEED} szó kell; több esetén körönként véletlen ${NEED} kerül ki. CSV: két oszlop, téma és szó.</p>
    <div class="status"></div><div class="cards"></div>`;
  const cards = o.querySelector(".cards");

  function card(topic) {
    const c = document.createElement("section");
    c.className = "topic";
    c.innerHTML = `<input class="tname" maxlength="30" placeholder="Téma neve" value="${esc(topic.name)}">
      <ul class="tags"></ul><form><input class="tword" maxlength="30" placeholder="Új szó + Enter" autocomplete="off"></form>
      <div class="tfoot"><span class="count"></span><button class="ghost" data-del>Téma törlése</button></div>`;
    const tags = c.querySelector(".tags"), input = c.querySelector(".tword"), title = c.querySelector(".tname");
    const paint = () => {
      tags.innerHTML = topic.words.map((w, i) => `<li>${esc(w)} <button type="button" data-i="${i}" aria-label="törlés">×</button></li>`).join("");
      const short = topic.words.length < NEED;
      c.querySelector(".count").textContent = `${topic.words.length} / ${NEED}${short ? "" : " ✓"}`;
      if (!short) c.classList.remove("warn");
    };
    const commit = () => { if (addWord(topic, input.value)) { save(list); paint(); } input.value = ""; };
    const check = () => {
      const short = topic.words.length < NEED;
      c.classList.toggle("warn", short);
      if (short) c.querySelector(".count").textContent = `${topic.words.length} / ${NEED}: túl kevés szó, nem használható`;
    };
    c.querySelector("form").onsubmit = e => { e.preventDefault(); commit(); };
    tags.onclick = e => {
      const i = e.target.dataset.i;
      if (i === undefined) return;
      topic.words.splice(+i, 1); save(list); paint(); input.focus();
    };
    title.oninput = () => { topic.name = title.value; save(list); };
    title.onkeydown = e => { if (e.key === "Enter") input.focus(); };
    c.addEventListener("focusin", () => { c.classList.remove("warn"); paint(); });
    c.addEventListener("focusout", e => { if (!c.contains(e.relatedTarget)) { commit(); check(); } });
    confirmTap(c.querySelector("[data-del]"), () => { list.splice(list.indexOf(topic), 1); save(list); c.remove(); });
    paint();
    if (topic.words.length) check();
    return c;
  }

  const paintAll = () => { cards.innerHTML = ""; list.forEach(t => cards.append(card(t))); };
  o.querySelector("[data-new]").onclick = () => {
    const topic = { name: "", words: [] };
    list.push(topic); save(list);
    const c = card(topic);
    cards.prepend(c);
    c.querySelector(".tname").focus();
  };
  o.querySelector("input[type=file]").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    const result = importCsv(list, await file.arrayBuffer());
    save(list); paintAll();
    o.querySelector(".status").innerHTML = report(result);
    e.target.value = "";
  };
  o.querySelector("[data-close]").onclick = () => {
    save(list.filter(t => t.name.trim() || t.words.length));
    o.remove();
    onClose();
  };
  paintAll();
  document.body.append(o);
}
