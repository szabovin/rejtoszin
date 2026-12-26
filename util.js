export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const pick = a => a[Math.floor(Math.random() * a.length)];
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
  app.classList.toggle("enter", next !== scene);
  app.dataset.scene = scene = next;
  app.innerHTML = html;
}
