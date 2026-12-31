import { firebaseConfig } from "./config.js?v=15";
export const DEMO = !firebaseConfig.apiKey;

export async function connect() {
  return DEMO ? demo() : firebase();
}

async function firebase() {
  const v = "https://www.gstatic.com/firebasejs/10.12.2/";
  const [{ initializeApp }, A, D] = await Promise.all(
    ["firebase-app.js", "firebase-auth.js", "firebase-database.js"].map(f => import(v + f)));
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  const db = D.getDatabase(app), r = p => D.ref(db, p);
  return {
    uid: auth.currentUser.uid,
    get: async p => (await D.get(r(p))).val(),
    set: (p, val) => D.set(r(p), val),
    on: (p, cb, fail) => D.onValue(r(p), s => cb(s.val()), e => { console.error(p, e); fail?.(e); })
  };
}

// Demo háttér: localStorage, fülek között szinkronizálva.
function demo() {
  const KEY = "rsz-demo";
  const uid = sessionStorage.rszUid || (sessionStorage.rszUid = "u" + Math.random().toString(36).slice(2, 10));
  const load = () => JSON.parse(localStorage[KEY] || "{}");
  const read = p => p.split("/").reduce((o, k) => o?.[k], load()) ?? null;
  const subs = [];
  const fire = () => subs.forEach(s => {
    const val = read(s.p), j = JSON.stringify(val);
    if (j !== s.last) { s.last = j; s.cb(val); }
  });
  addEventListener("storage", fire);
  return {
    uid,
    get: async p => read(p),
    set: async (p, val) => {
      const root = load(), keys = p.split("/"), last = keys.pop();
      let o = root;
      for (const k of keys) o = o[k] || (o[k] = {});
      if (val === null) delete o[last]; else o[last] = val;
      localStorage[KEY] = JSON.stringify(root);
      queueMicrotask(fire);
    },
    on: (p, cb) => { subs.push({ p, cb, last: undefined }); queueMicrotask(fire); }
  };
}
