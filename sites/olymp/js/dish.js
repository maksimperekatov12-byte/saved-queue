// Маленькие плоские тарелки (даты, запасной вид большой тарелки) и то, как они бьются.
import { meanderRing } from './friezes.js';
import { reduce } from './core.js';

const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
let sprite = false;

// Один рисунок на все маленькие тарелки: глиняная, с чёрным меандром по краю
export function dish() {
  if (!sprite) {
    sprite = true;
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="dish" viewBox="-100 -100 200 200">
      <circle r="99" fill="currentColor"/><path d="${meanderRing(24, 78.5, 92.5)}" fill="none" stroke="var(--glaze)" stroke-width="2.35"/>
      <circle r="71.5" fill="none" stroke="var(--glaze)" stroke-width="2"/><circle r="67" fill="none" stroke="var(--glaze)" stroke-width="1"/>
      <path d="M-86 -49A99 99 0 0 1 -30 -94.3 A170 170 0 0 0 -86 -49Z" fill="#fff" opacity=".22"/></symbol></svg>`);
  }
  return '<svg class="dish" aria-hidden="true" focusable="false"><use href="#dish"/></svg>';
}

// Неровные клинья от точки удара к краю, в процентах коробки
function wedges(n, r) {
  const cx = 50 + (r() - .5) * 16, cy = 50 + (r() - .5) * 16, rays = [];
  for (let i = 0; i < n; i++) {
    const a = (i + .25 + r() * .5) / n * Math.PI * 2, ray = [];
    for (let k = 1; k <= 5; k++) { const d = k / 5 * 78, j = k < 5 ? (r() - .5) * 9 : 0; ray.push([cx + Math.cos(a) * d - Math.sin(a) * j, cy + Math.sin(a) * d + Math.cos(a) * j]); }
    rays.push({ a, ray });
  }
  return rays.map((A, i) => {
    const B = rays[(i + 1) % n], a1 = B.a < A.a ? B.a + Math.PI * 2 : B.a, m = (A.a + a1) / 2;
    const p = [[cx, cy], ...A.ray, [cx + Math.cos(m) * 110, cy + Math.sin(m) * 110], ...[...B.ray].reverse()];
    return { m, clip: `polygon(${p.map(q => q.map(v => v.toFixed(1) + '%').join(' ')).join(',')})` };
  });
}

// Разбить элемент: треснул, осколки разошлись и упали. Обещание исполняется, когда можно открывать бронь
let count = 0;
export function shatter(el) {
  if (reduce || !el.animate) return Promise.resolve();
  const r = rnd(97 + ++count * 131), parts = [...el.children], size = el.offsetWidth;
  const bits = wedges(7, r).map(({ m, clip }) => {
    const b = document.createElement('span'); b.className = 'bit'; b.setAttribute('aria-hidden', 'true');
    b.style.clipPath = b.style.webkitClipPath = clip; b.append(...parts.map(p => p.cloneNode(true)));
    return { b, m };
  });
  parts.forEach(p => { p.style.visibility = 'hidden'; });
  el.append(...bits.map(x => x.b));
  let last;
  for (const { b, m } of bits) {
    const dx = Math.cos(m) * size * (.16 + r() * .14), dy = Math.sin(m) * size * .16, fall = innerHeight * (.75 + r() * .3), turn = (r() - .5) * 260;
    last = b.animate([
      { transform: 'none', offset: 0, easing: 'cubic-bezier(0,.7,.3,1)' },
      { transform: `translate(${dx * .16}px,${dy * .16}px) rotate(${turn * .02}deg)`, offset: .1, easing: 'cubic-bezier(.1,.5,.4,1)' },
      { transform: `translate(${dx}px,${dy - size * .08}px) rotate(${turn * .22}deg)`, offset: .42, easing: 'cubic-bezier(.55,0,1,.7)' },
      { transform: `translate(${dx * 2}px,${dy + fall}px) rotate(${turn}deg)`, offset: 1 },
    ], { duration: 1050, fill: 'forwards' });
  }
  last.finished.catch(() => {}).then(() => setTimeout(() => {
    bits.forEach(x => x.b.remove());
    parts.forEach(p => { p.style.visibility = ''; p.animate([{ transform: 'translateY(-46%) rotate(-7deg)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.6)' }); });
  }, 260));
  return new Promise(ok => setTimeout(ok, 620));
}
