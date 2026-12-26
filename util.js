export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function render(html) { $("#app").innerHTML = html; }
