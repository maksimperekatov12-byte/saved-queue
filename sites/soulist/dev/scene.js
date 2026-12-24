// Проверочная страница. Параметры: open, spot=x,y,r,k (доли ширины/высоты), tint=a3103f, gel=fff1d6, beam, mic=x,y,h,k, house, t, live=1, touch=x,y
import { createStage } from '../js/stage.js';
const hex = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export function state(q, w, h) {
  const p = new URLSearchParams(q), n = (k, d) => (p.has(k) ? +p.get(k) : d), l = (k, d) => (p.get(k) || d).split(',').map(Number);
  const s = l('spot', '.5,.4,.45,0'), m = l('mic', '.5,.8,.5,1');
  return { t: n('t', 3), dt: n('dt', 0), open: n('open', 0), spot: { x: s[0] * w, y: s[1] * h, r: s[2] * w, k: s[3] }, tint: hex(p.get('tint') || 'a3103f'), gel: hex(p.get('gel') || 'fff1d6'),
    beam: n('beam', 1), mic: { x: m[0] * w, y: m[1] * h, h: m[2] * h, k: m[3] }, house: n('house', .4), side: n('side', 1) };
}
const c = document.getElementById('c'), stage = createStage(c, { auto: false });
const fit = () => stage.size(innerWidth, innerHeight, devicePixelRatio);
fit(); addEventListener('resize', fit);
let q = location.search.slice(1);
window.stage = stage;
window.show = s => { q = s; stage.draw(state(q, innerWidth, innerHeight)); };
window.raw = st => stage.draw(st);
window.stateOf = s => state(s, innerWidth, innerHeight);
const live = new URLSearchParams(q).get('live');
if (live) { let last = 0; const f = now => { const st = state(q, innerWidth, innerHeight); st.t = now / 1000; st.dt = Math.min(.05, (now - last) / 1000); last = now; stage.draw(st); requestAnimationFrame(f); }; requestAnimationFrame(f);
  addEventListener('pointermove', e => stage.touch(e.clientX, e.clientY, e.movementX, e.movementY)); }
else show(q);
window.ready = true;
