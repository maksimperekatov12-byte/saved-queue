// Маленькие тарелки (даты шоу и дни в брони) и то, как они бьются. Сама тарелка: готовый снимок большой, img/dish.webp.
import { reduce } from './core.js';

const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const DISH = new URL('../img/dish.webp', import.meta.url).href;
export const dish = () => `<img class="dish" src="${DISH}" width="480" height="480" alt="" decoding="async" draggable="false">`;

// Трещины от точки удара к краю, в процентах коробки. Часть клиньев лопается ещё и поперёк. Соседи делят одну и ту же линию
function cracks(cx, cy, n, r) {
  const rays = Array.from({ length: n }, (_, i) => {
    const a = (i + .14 + r() * .72) / n * Math.PI * 2, line = [[cx, cy]]; let slip = 0;
    for (let k = 1; k <= 9; k++) { slip = slip * .55 + (r() - .5) * 7.5; const d = k / 9 * 96, j = slip * Math.min(1, k / 2.5); line.push([cx + Math.cos(a) * d - Math.sin(a) * j, cy + Math.sin(a) * d + Math.cos(a) * j]); }
    return { a, line };
  });
  const out = [];
  rays.forEach((A, i) => {
    const B = rays[(i + 1) % n], end = B.a <= A.a ? B.a + Math.PI * 2 : B.a, m = (A.a + end) / 2, at = q => { const t = q / 9 * 96; return [cx + Math.cos(m) * t, cy + Math.sin(m) * t]; };
    const back = l => [...l].reverse(), far = [cx + Math.cos(m) * 130, cy + Math.sin(m) * 130];
    if (end - A.a > .72 || i % 3 === 0) {                                // поперечный излом: середина отдельно, край отдельно
      const k = 3 + (r() * 2 | 0), p = A.line[k], q = B.line[k], cut = [.25, .5, .75].map(t => { const w = (r() - .5) * 7 + 3 * Math.sin(t * Math.PI); return [p[0] + (q[0] - p[0]) * t + Math.cos(m) * w, p[1] + (q[1] - p[1]) * t + Math.sin(m) * w]; });
      out.push({ m, d: .6, c: at(k * .6), pts: [...A.line.slice(0, k + 1), ...cut, ...back(B.line.slice(1, k + 1))] });
      out.push({ m, d: 1.15, c: at(k + 1.4), pts: [...A.line.slice(k), far, ...back(B.line.slice(k)), ...back(cut)] });
    } else out.push({ m, d: 1, c: at(4), pts: [...A.line, far, ...back(B.line.slice(1))] });
  });
  return { out, rays };
}
const poly = pts => `polygon(${pts.map(p => p.map(v => v.toFixed(1) + '%').join(' ')).join(',')})`;
const clip = (el, v) => { el.style.webkitClipPath = el.style.clipPath = v; };
const make = (cls, up) => { const e = document.createElement('span'); e.className = cls; up.append(e); return e; };

// Разбить элемент с точки hit (доли 0…1): треснул, осколки повисли и упали. Обещание исполняется, когда можно открывать бронь
let count = 0;
export function shatter(el, hit = [.56, .42]) {
  if (reduce || !el.animate || el._broken) return Promise.resolve();
  el._broken = true; el.classList.add('breaks');
  const r = rnd(97 + ++count * 131), parts = [...el.children], size = el.offsetWidth, fall = innerHeight * .95, runs = [];
  const { out, rays } = cracks(24 + hit[0] * 52, 24 + hit[1] * 52, 7, r), box = make('bits', el); box.setAttribute('aria-hidden', 'true');
  const fly = (node, a, far, big, ms) => {
    const dx = Math.cos(a) * size * far, dy = Math.sin(a) * size * far * .8 - size * .10, turn = (r() - .5) * (big ? 150 : 900), ax = [(r() - .5).toFixed(2), (r() - .5).toFixed(2), (big ? .8 : .4) * (r() < .5 ? -1 : 1)].join(','), T = (x, y, q) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate3d(${ax},${(turn * q).toFixed(1)}deg)`;
    runs.push(node.animate([
      { transform: T(0, 0, 0), offset: 0, easing: 'cubic-bezier(0,.7,.3,1)' },
      { transform: T(dx * .13, dy * .06, .02), offset: .09, easing: 'cubic-bezier(.1,.6,.4,1)' },
      { transform: T(dx, dy, .30), offset: .44, easing: 'cubic-bezier(.5,0,1,.72)' },
      { transform: T(dx * 1.8, dy + fall * (.9 + r() * .3), 1), offset: 1 },
    ], { duration: ms, fill: 'forwards' }));
  };
  for (const { m, d, c, pts } of out) {
    const b = make('bit', box), shape = poly(pts); b.style.transformOrigin = c.map(v => v.toFixed(1) + '%').join(' ');
    for (const k of [2, 1]) { const e = make('bit__e', b); clip(e, shape); e.style.transform = `translate(${(k * size * .006).toFixed(1)}px,${(k * size * .019).toFixed(1)}px)`; }
    const f = make('bit__f', b); clip(f, shape); f.append(...parts.map(p => p.cloneNode(true)));
    fly(b, m, (.13 + r() * .15) * d, true, 1080 + r() * 260);
  }
  for (let i = 0; i < 18; i++) {                                         // крошка из самих трещин
    const ray = rays[i % rays.length], p = ray.line[1 + (r() * 5.5 | 0)], w = size * (.016 + .05 * r() ** 2.2), e = make('crumb', box), n = 5 + (r() * 3 | 0);
    e.style.cssText = `left:${p[0]}%;top:${p[1]}%;width:${w.toFixed(1)}px;height:${(w * (.6 + r() * .5)).toFixed(1)}px;background:${['#120A07', '#E2562B', '#F0A67F', '#C96A42'][i % 4]}`;
    clip(e, poly(Array.from({ length: n }, (_, k) => { const a = (k + r() * .6) / n * Math.PI * 2, q = 32 + r() * 18; return [50 + Math.cos(a) * q, 50 + Math.sin(a) * q]; })));
    fly(e, ray.a + (r() - .5) * 1.3, .25 + r() * .55, false, 820 + r() * 420);
  }
  parts.forEach(p => { p.style.visibility = 'hidden'; });
  Promise.all(runs.map(a => a.finished)).catch(() => {}).then(() => setTimeout(() => {
    box.remove(); el.classList.remove('breaks'); el._broken = false;
    parts.forEach(p => { p.style.visibility = ''; p.animate([{ transform: 'translateY(-46%) rotate(-7deg)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.6)' }); });
  }, 200));
  return new Promise(ok => setTimeout(ok, 700));
}
