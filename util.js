export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const pick = a => a[Math.floor(Math.random() * a.length)];
// Gyors játékszabály, felugró ablakban.
export function showHelp() {
  const o = document.createElement("div");
  o.id = "help";
  o.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:99;overflow:auto;background:#120a1f;color:#f6efff;display:flex;cursor:pointer";
  o.innerHTML = `<div class="rules"><h2>Játékszabály</h2>
    <p class="intro">A dzsungel lakói egy titkos jelszóról suttognak. Csakhogy beosont közéjük egy <b>kaméleon</b>, aki a jelszót nem ismeri, de úgy tesz, mintha tudná. Leleplezitek, mielőtt kiszagolja?</p>
    <h3>Egy kör menete</h3>
    <ol>
      <li><b>Titok:</b> a TV-n megjelenik egy témakör 16 szóval. A telefonodon látod, melyik a titkos szó. A kaméleon csak annyit lát, hogy ő a kaméleon.</li>
      <li><b>Célzás:</b> a TV-n látható sorrendben mindenki, aki sorra kerül, mond <b>egyetlen szót</b> a titkos szóról. A kaméleon blöfföl. Alapból legfeljebb 4-en beszélnek, ezt a játékmester állíthatja.</li>
      <li><b>Szavazás:</b> beszéljétek meg, ki volt gyanús, majd szavazzatok a telefonon a beszélők közül.</li>
      <li><b>Leleplezés és tipp:</b> a TV mutatja, ki a kaméleon. Ezután ő megtippeli a titkos szót, akkor is, ha megúszta.</li>
    </ol>
    <p class="intro"><b>Tipp:</b> ha túl egyértelmű vagy, segítesz a kaméleonnak. Ha túl homályos, téged gyanúsítanak. Például a „Zsiráf” szóra a „nyak” túl sok, a „magas” már ravaszabb.</p>
    <h3>Pontok</h3>
    <ul>
      <li>Lebukott, és rosszul tippelt: mindenki más +2</li>
      <li>Lebukott, de eltalálta a szót: kaméleon +1</li>
      <li>Megúszta (holtversenynél is): kaméleon +2, jó tippért még +1</li>
    </ul>
    <p class="close">Koppints a bezáráshoz.</p></div>`;
  o.onclick = () => o.remove();
  document.body.append(o);
}
export const helpBtn = '<button class="ghost helpbtn" data-help>Játékszabály</button>';

// Két koppintásos megerősítés a véletlen törlés ellen.
export function confirmTap(b, action) {
  const label = b.textContent;
  b.onclick = () => {
    if (b.dataset.armed) return action();
    b.dataset.armed = 1; b.textContent = "Biztos? Koppints újra";
    setTimeout(() => { delete b.dataset.armed; b.textContent = label; }, 3000);
  };
}

// Belépő animáció csak akkor, ha a képernyő (scene) vált, frissítéskor nem.
let scene = null;
export function render(html, next = "") {
  const app = $("#app");
  if (next !== scene) document.getElementById("help")?.remove();
  app.classList.toggle("enter", next !== scene);
  app.dataset.scene = scene = next;
  app.innerHTML = html;
}
