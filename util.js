export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const pick = a => a[Math.floor(Math.random() * a.length)];
// Gyors játékszabály, felugró ablakban.
export function showHelp() {
  const o = document.createElement("div");
  o.id = "help";
  o.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:99;overflow:auto;background:#120a1f;color:#f6efff;display:flex;cursor:pointer";
  o.innerHTML = `<div class="rules"><h2>Játékszabály</h2>
    <ol>
      <li>Mindenki látja a titkos szót, egy valaki nem: ő a <b>kaméleon</b>.</li>
      <li>Sorban mindenki mond <b>egy szót</b>, ami a titkos szóhoz kapcsolódik. Alapból körönként legfeljebb 4-en beszélnek, ezt a játékmester állíthatja.</li>
      <li>Ne legyél túl egyértelmű, nehogy a kaméleon rájöjjön!</li>
      <li>Szavazzatok: ki a kaméleon?</li>
      <li>A kaméleon megtippeli a titkos szót.</li>
    </ol>
    <h3>Pontok</h3>
    <ul>
      <li>Lebukott és rosszul tippelt: a többiek +2</li>
      <li>Lebukott, de eltalálta a szót: kaméleon +1</li>
      <li>Megúszta (holtversenynél is): kaméleon +2, jó tippért még +1</li>
    </ul>
    <p>Koppints a bezáráshoz.</p></div>`;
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
