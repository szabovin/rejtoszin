// Körönkénti statisztika és a játék végi díjak.
const zero = { votes: 0, innocent: 0, right: 0, wrong: 0, escaped: 0, caught: 0, guessed: 0 };

export function addRound(stats, order, voted, cham, caught, guessedRight) {
  const out = { ...stats };
  for (const id of order) {
    const s = { ...zero, ...out[id] };
    const got = Object.values(voted || {}).filter(v => v === id).length;
    s.votes += got;
    if (id === cham) {
      s[caught ? "caught" : "escaped"]++;
      if (guessedRight) s.guessed++;
    } else {
      s.innocent += got;
      if (voted?.[id]) s[voted[id] === cham ? "right" : "wrong"]++;
    }
    out[id] = s;
  }
  return out;
}

const AWARDS = [
  ["right", "Mesterdetektív", n => `${n}× szúrta ki a kaméleont`],
  ["escaped", "Mesterblöffölő", n => `${n}× úszta meg kaméleonként`],
  ["innocent", "Örök gyanúsított", n => `${n} szavazatot kapott teljesen ártatlanul`],
  ["guessed", "Gondolatolvasó", n => `${n}× találta el a titkos szót`],
  ["caught", "Nyitott könyv", n => `${n}× azonnal lebukott`],
  ["wrong", "Vaklárma-bajnok", n => `${n}× vádolt ártatlant`]
];

export function awards(stats) {
  const ids = Object.keys(stats || {});
  const list = AWARDS.map(([key, title, text]) => {
    const max = Math.max(0, ...ids.map(id => stats[id][key]));
    return max ? { title, text: text(max), ids: ids.filter(id => stats[id][key] === max) } : null;
  }).filter(Boolean);
  const unseen = ids.filter(id => !stats[id].votes);
  if (unseen.length) list.push({ title: "Láthatatlan ember", text: "senki nem gyanúsította egész este", ids: unseen });
  return list;
}
