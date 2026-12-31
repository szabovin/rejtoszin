// Rövid, szintetizált hangeffektek a TV-n (hangfájl nélkül).
let ac = null, on = localStorage.rszSound !== "0";
const Ctx = window.AudioContext || window.webkitAudioContext;

function tone(freq, at, len, type = "sine", vol = .2, to) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g); g.connect(ac.destination);
  o.start(t); o.stop(t + len);
}
const notes = (list, step, len, type, vol) => list.forEach((f, i) => tone(f, i * step, len, type, vol));

const FX = {
  join: () => notes([520, 780], .09, .18, "triangle"),
  deal: () => tone(220, 0, .7, "sawtooth", .08, 880),
  vote: () => tone(660, 0, .12, "square", .08),
  voting: () => notes([440, 440, 660], .16, .14, "square", .09),
  drum: () => { for (let i = 0; i < 36; i++) tone(90 + (i % 2) * 20, i * .1, .09, "triangle", .08 + i * .005); },
  reveal: () => tone(110, 3.8, .9, "sawtooth", .2, 55),
  caught: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 5.6 + i * .12, .35, "triangle", .22)),
  escaped: () => [392, 370, 349, 262].forEach((f, i) => tone(f, 5.6 + i * .28, .4, "sawtooth", .1)),
  result: () => notes([659, 880, 1175], .12, .3, "sine"),
  fanfare: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * .17, i === 7 ? .9 : .2, "triangle", .22))
};

export function play(name) {
  if (on && ac?.state === "running") FX[name]?.();
}

// A böngésző csak felhasználói kattintás/gombnyomás után enged hangot.
export function soundButton() {
  if (!Ctx) return;
  const b = document.createElement("button");
  b.className = "ghost soundbtn";
  const label = () => b.textContent = !on ? "Hang: ki" : ac?.state === "running" ? "Hang: be" : "Hang bekapcsolása";
  const unlock = () => {
    ac ||= new Ctx();
    if (ac.state !== "running") ac.resume().then(label);
  };
  addEventListener("pointerdown", e => { if (e.target !== b) unlock(); });
  addEventListener("keydown", unlock);
  b.onclick = () => {
    const locked = ac?.state !== "running";
    on = locked ? true : !on;
    localStorage.rszSound = on ? "1" : "0";
    unlock(); label(); play("join");
  };
  label();
  document.body.append(b);
}
