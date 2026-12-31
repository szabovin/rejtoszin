// Saját témák tárolása: helyi gyorsítótár + felhő (libs/{témakód}), hogy több eszközről is szerkeszthető legyen.
const KEY = "rszTopics", LIB = "rszLib", SYNCED = "rszLibSynced";
const ABC = "ABCDEFGHJKLMNPRSTUVZ23456789";
const low = s => s.trim().toLocaleLowerCase("hu");
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let db = null, state = "connecting";
const subs = new Set();
export const onTopics = f => { subs.add(f); return () => subs.delete(f); };
const emit = () => subs.forEach(f => f());
export const status = () => state;

export function libCode() {
  if (!localStorage[LIB]) localStorage[LIB] = Array.from({ length: 8 }, () => ABC[Math.random() * ABC.length | 0]).join("");
  return localStorage[LIB];
}

export function loadTopics() {
  let list;
  try { list = JSON.parse(localStorage[KEY] || "[]"); } catch { return []; }
  if (!Array.isArray(list)) return [];
  if (list.some(t => !t.id)) { list.forEach(t => t.id ||= newId()); write(list); }
  return list;
}
function write(list) {
  try { localStorage[KEY] = JSON.stringify(list); } catch (e) { alert("Nem sikerült menteni: " + e.message); }
}

function push(id, value) {
  if (!db) return;
  db.set(`libs/${libCode()}/${id}`, value).catch(e => { console.warn(e); state = "error"; emit(); });
}
export function saveTopic(topic) {
  const list = loadTopics(), i = list.findIndex(t => t.id === topic.id);
  const copy = { id: topic.id, name: topic.name, words: [...topic.words] };
  if (i < 0) list.push(copy); else list[i] = copy;
  write(list);
  push(topic.id, { name: copy.name, words: copy.words });
}
export function dropTopic(topic) {
  write(loadTopics().filter(t => t.id !== topic.id));
  push(topic.id, null);
}

// A felhő az irányadó; az első csatlakozáskor a helyi témák is felkerülnek (azonos név: összeolvad).
function receive(remote) {
  const code = libCode();
  const list = Object.keys(remote || {}).sort().map(id => ({ id, name: remote[id].name || "", words: Object.values(remote[id].words || {}) }));
  const upload = [];
  if (localStorage[SYNCED] !== code) {
    for (const mine of loadTopics()) {
      const same = list.find(t => t.id === mine.id || (mine.name.trim() && low(t.name) === low(mine.name)));
      if (!same) { list.push(mine); upload.push(mine); continue; }
      const extra = mine.words.filter(w => !same.words.some(x => low(x) === low(w)));
      if (extra.length) { same.words.push(...extra); upload.push(same); }
    }
    localStorage[SYNCED] = code;
  }
  write(list);
  state = "ok";
  upload.forEach(t => push(t.id, { name: t.name, words: t.words }));
  emit();
}

function subscribe() {
  const code = libCode();
  state = "connecting";
  db.on(`libs/${code}`, v => { if (code === libCode()) receive(v); }, () => { if (code === libCode()) { state = "error"; emit(); } });
  emit();
}
export function initCloud(connection) { db = connection; subscribe(); }

// Másik eszköz témakódjának átvétele.
export function joinLib(raw) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 8 || code === libCode()) return false;
  localStorage[LIB] = code;
  if (db) subscribe();
  return true;
}
