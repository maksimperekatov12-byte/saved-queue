// Проба сцены: ?burst=.4&tilt=.3,-.2&… одно состояние; window.show({...}) из снимков; без параметров играет сама
import { createPlate } from '../js/plate.js';
const q = new URLSearchParams(location.search), c = document.getElementById('c'), h = document.getElementById('h');
const plate = window.plate = createPlate(c, { adaptive: false });
const W = innerWidth, H = innerHeight, phone = W < 700;
plate.size(W, H, +(q.get('dpr') || devicePixelRatio));
const base = { t: 0, dt: .016, x: W / 2, y: phone ? H * .43 : H * .55, r: phone ? W * .44 : H * .4, tilt: [.34, -.16], spin: 0, burst: 0, fk: 0, focus: 0, fx: W / 2, fy: phone ? H * .3 : H * .36, fr: phone ? 128 : 210, join: 0, light: [0, 0], dark: 0 };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
window.base = base;
window.show = (s = {}, word = true) => { const st = { ...base, ...s }; document.body.style.background = `rgb(${mix([226, 86, 43], [18, 10, 7], st.dark)})`; h.style.opacity = word ? 1 : 0; plate.draw(st); return st; };
const st = {}; for (const [k, v] of q) if (k in base) st[k] = v.includes(',') ? v.split(',').map(Number) : +v;
if (q.has('still')) { window.show(st, st.dark ? false : true); }
else if (!q.has('wait')) {
  let last = 0, spin = 0; plate.drop(.3);
  const f = now => { now /= 1000; const dt = Math.min(.05, now - last); last = now; spin += dt * .12; window.show({ t: now, dt, spin, tilt: [.34 + Math.sin(now * .6) * .07, -.14 + Math.sin(now * .43) * .1], ...st }, !st.dark); requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
c.addEventListener('pointerdown', e => plate.smash(e.clientX, e.clientY) && q.has('snd') && plate.crash());
document.documentElement.dataset.ready = 1;
