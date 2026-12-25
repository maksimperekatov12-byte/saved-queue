// Орнаменты вазы: меандр, язычки, бегущая волна, пальметты с лотосами, лавр. Рисуются одним контуром на всю ширину,
// поэтому без швов и чёткие на любом экране. Цвет берут из currentColor, фон у полосы свой.
import { onFrame, onResize, view, reduce } from './core.js';

const f = n => +n.toFixed(2);
const pts = a => a.map(([x, y]) => f(x) + ' ' + f(y)).join('L');

/* ---------- меандр: линия в одну клетку, просвет в одну клетку ---------- */
const KEY = [[0, 6], [0, 0], [6, 0], [6, 4], [2, 4], [2, 2], [4, 2]];      // крючок; шаг 8 клеток
export function meanderPath(n, c = 1, x0 = 0, y0 = 0) {
  let d = `M${f(x0)} ${f(y0 + 6 * c)}H${f(x0 + n * 8 * c)}`;
  for (let i = 0; i < n; i++) d += 'M' + pts(KEY.map(([x, y]) => [x0 + (i * 8 + x) * c, y0 + y * c]));
  return d;
}
// Меандр по кругу: клетки ложатся на дуги, на стыке рисунок сходится
export function meanderRing(n, r0, r1, cx = 0, cy = 0) {
  const at = (x, y) => { const a = x / (n * 8) * Math.PI * 2 - Math.PI / 2, r = r0 + (r1 - r0) * (1 - y / 6); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const walk = (a, b) => { const k = a[1] === b[1] ? Math.ceil(Math.abs(b[0] - a[0]) / 2) : 1; return Array.from({ length: k }, (_, i) => at(a[0] + (b[0] - a[0]) * (i + 1) / k, a[1] + (b[1] - a[1]) * (i + 1) / k)); };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = KEY.map(([x, y]) => [x + i * 8, y]);
    d += 'M' + pts([at(...p[0]), ...p.slice(1).flatMap((q, k) => walk(p[k], q))]);
    d += 'M' + pts([at(i * 8, 6), ...walk([i * 8, 6], [i * 8 + 8, 6])]);
  }
  return d;
}
// Рамка из меандра с настоящими углами: nx и ny: сколько шагов по сторонам. Внешний размер (nx*8+6)×(ny*8+6) клеток
export function meanderFrame(nx, ny) {
  const W = nx * 8 + 6, H = ny * 8 + 6, sides = [[nx, 0, 0, 0], [ny, 1, W, 0], [nx, 2, W, H], [ny, 3, 0, H]];
  let d = '';
  for (const [n, q, ox, oy] of sides) {
    const rot = (x, y) => [[ox + x, oy + y], [ox - y, oy + x], [ox - x, oy - y], [ox + y, oy - x]][q];
    for (let i = 0; i < n; i++) d += 'M' + pts(KEY.map(([x, y]) => rot(i * 8 + 8 + (x === 0 ? 0 : x), y)).slice(0));
    d += 'M' + pts([rot(6, 6), rot(n * 8, 6)]);
  }
  return { d, W, H };
}

/* ---------- лепестки и завитки ---------- */
const petal = (cx, cy, a, L, w) => {
  const s = Math.sin(a), c = -Math.cos(a), P = (u, v) => `${f(cx + s * v - c * u)} ${f(cy + c * v + s * u)}`;
  return `M${P(0, 0)}C${P(-w * .35, L * .3)} ${P(-w, L * .62)} ${P(-w * .72, L * .84)}C${P(-w * .5, L * 1.02)} ${P(w * .5, L * 1.02)} ${P(w * .72, L * .84)}C${P(w, L * .62)} ${P(w * .35, L * .3)} ${P(0, 0)}Z`;
};
const leaf = (cx, cy, a, L, w) => {
  const s = Math.sin(a), c = -Math.cos(a), P = (u, v) => `${f(cx + s * v - c * u)} ${f(cy + c * v + s * u)}`;
  return `M${P(0, 0)}C${P(-w, L * .25)} ${P(-w * .9, L * .7)} ${P(0, L)}C${P(w * .9, L * .7)} ${P(w, L * .25)} ${P(0, 0)}Z`;
};
const dot = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// Лента переменной толщины вдоль кривой
function ribbon(curve, thick) {
  const L = [], R = [];
  curve.forEach((p, i) => {
    const a = curve[Math.max(0, i - 1)], b = curve[Math.min(curve.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = thick(i / (curve.length - 1)) / 2;
    L.push([p[0] - dy / l * t, p[1] + dx / l * t]); R.push([p[0] + dy / l * t, p[1] - dx / l * t]);
  });
  return 'M' + pts([...L, ...R.reverse()]) + 'Z';
}
const bez = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = i / n, m = 1 - t; return [0, 1].map(k => m ** 3 * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t ** 3 * d[k]); });
const spiral = (cx, cy, r0, r1, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = r0 + (r1 - r0) * t, a = a0 + (a1 - a0) * t; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

/* ---------- один шаг каждого узора: ширина w, высота h, заливка или линия ---------- */
const TYPES = {
  meander: { h: 11, w: 8, make(n) { return `<path fill="none" stroke="currentColor" stroke-linecap="square" d="${meanderPath(n, 1, .5, 2.5)}M0 .5H${n * 8}M0 10.5H${n * 8}"/>`; } },
  tongues: {
    h: 30, w: 20,
    make(n) { let a = '', b = ''; for (let i = 0; i < n; i++) { const x = i * 20; a += `M${x + 1.2} 0V18.5A8.8 8.8 0 0 0 ${x + 18.8} 18.5V0`; b += `M${x + 4.6} 0H${x + 15.4}V18.3A5.4 5.4 0 0 1 ${x + 4.6} 18.3Z` + dot(x, 27.2, 1.9); } return `<path fill="none" stroke="currentColor" stroke-width="1.7" d="${a}"/><path fill="currentColor" d="${b}"/>`; },
  },
  wave: {
    h: 34, w: 46,
    make(n) {
      const curve = [...bez([-20, 31], [0, 31], [13.5, 28], [13.5, 15.5], 22), ...spiral(26, 15.5, 12.5, 1.6, Math.PI, Math.PI * 4.15, 60)];
      const one = ribbon(curve, t => t < .28 ? 9 - t * 8 : 6.8 - (t - .28) * 5.4) + dot(26.6, 15.2, 2.5);
      return unitRepeat(one, n, 46) + `<path fill="currentColor" d="M0 29H${n * 46}V34H0Z"/>`;
    },
  },
  palmette: {
    h: 60, w: 84,
    make(n) {
      let d = '';
      const cx = 21, by = 43;
      [-1.42, -.98, -.5, 0, .5, .98, 1.42].forEach(a => { d += petal(cx, by - 3, a, 38 - Math.abs(a) * 10.5, 4.2 - Math.abs(a) * .5); });
      d += dot(cx, by - 1, 4.4);
      const lx = 63;                                                     // лотос: бутон и четыре отогнутых лепестка
      d += leaf(lx, by, 0, 40, 4.6) + leaf(lx, by, -.33, 34, 2.6) + leaf(lx, by, .33, 34, 2.6);
      for (const s of [-1, 1]) d += `M${lx} ${by + 3}C${lx + s * 11} ${by} ${lx + s * 9} ${by - 22} ${lx + s * 19} ${by - 35}C${lx + s * 19.5} ${by - 20} ${lx + s * 16} ${by + 1} ${lx} ${by + 3}Z`;
      d += `M${lx - 7} ${by + 1}H${lx + 7}L${lx + 4} ${by + 7}H${lx - 4}Z`;
      const arcs = (a, b) => `M${a} ${by + 2}C${a + 3} ${by + 17} ${b - 3} ${by + 17} ${b} ${by + 4}`;
      let line = arcs(cx, lx) + `M${lx} ${by + 4}C${lx + 3} ${by + 17} ${cx + 81} ${by + 17} ${cx + 84} ${by + 2}`;
      return unitRepeat(d, n, 84) + unitRepeat(line, n + 1, 84, 'fill="none" stroke="currentColor" stroke-width="2.4"', -84);
    },
  },
  laurel: {
    h: 40, w: 44,
    make(n) {
      // листья сидят на стебле через один, внахлёст, у каждого своя жилка; ягоды на черешках
      const L = [[0, -1, .50, 25, 5], [11, 1, .56, 23.5, 4.8], [22, -1, .60, 22, 4.9], [33, 1, .47, 25.5, 5]], y = x => 20 + 1.3 * Math.sin(x / 44 * Math.PI * 2);
      let one = '';
      for (const [x, s, a, l, w] of L) {
        const A = Math.PI / 2 + s * a, tip = q => `${f(x + Math.sin(A) * l * q)} ${f(y(x) - Math.cos(A) * l * q)}`;
        one += `<path d="${leaf(x, y(x), A, l, w)}" fill="currentColor" stroke="var(--cut)" stroke-width="1.5" paint-order="stroke"/><path d="M${tip(.16)}L${tip(.84)}" stroke="var(--cut)" stroke-width="1.1" stroke-linecap="round"/>`;
      }
      for (const [x, s] of [[19, 1], [41, -1]]) one += `<path d="M${x} ${f(y(x))}q1 ${s * 5} 4.6 ${s * 8.2}" fill="none" stroke="currentColor" stroke-width="1.3"/><path fill="currentColor" d="${dot(x + 5.4, y(x) + s * 10, 2.5)}"/>`;
      let out = '', stem = `M0 ${f(y(0))}`;
      for (let i = -1; i < n; i++) out += `<g transform="translate(${i * 44})">${one}</g>`;
      for (let x = 4; x <= n * 44; x += 4) stem += `L${x} ${f(y(x))}`;
      return out + `<path fill="none" stroke="currentColor" stroke-width="2.3" d="${stem}"/>`;
    },
  },
};
function unitRepeat(d, n, w, attr = 'fill="currentColor"', from = 0) {
  let out = '';
  for (let i = 0; i < n; i++) out += `<path ${attr} transform="translate(${from + i * w})" d="${d}"/>`;
  return out;
}

export function friezeSVG(type, px, width) {
  const t = TYPES[type], k = px / t.h, n = Math.ceil(width / (t.w * k)) + 2, W = n * t.w;
  return { step: t.w * k, svg: `<svg width="${f(W * k)}" height="${px}" viewBox="0 0 ${W} ${t.h}" aria-hidden="true" focusable="false">${t.make(n)}</svg>` };
}

/* ---------- полосы на странице ----------
   <div class="frieze" data-frieze="meander" data-dir="-1" data-speed=".2"></div>, высота из CSS */
export function mountFriezes(root = document) {
  const bands = [...root.querySelectorAll('[data-frieze]')].map(el => {
    const roll = document.createElement('div'); roll.className = 'frieze__roll'; el.append(roll);
    return { el, roll, type: el.dataset.frieze, dir: +(el.dataset.dir || 1), speed: +(el.dataset.speed || .22), built: 0, step: 40, off: NaN };
  });
  onResize(() => {
    for (const b of bands) {
      const r = b.el.getBoundingClientRect(), px = Math.round(b.roll.clientHeight), key = px * 1e5 + Math.ceil(view.w / 200);
      b.top = r.top + scrollY; b.h = r.height; b.pin = !!b.el.closest('.stage,.bar');
      if (!px || key === b.built) continue;
      const s = friezeSVG(b.type, px, Math.ceil(view.w / 200) * 200); b.built = key; b.step = s.step; b.roll.innerHTML = s.svg;
    }
  });
  if (!reduce) {
    let y = view.y;
    onFrame((t, dt) => {
      y += (view.y - y) * (1 - Math.exp(-12 * dt));
      if (Math.abs(y - view.y) < .05) y = view.y;
      for (const b of bands) {
        if (!b.pin && (b.top > view.y + view.h + 80 || b.top + b.h < view.y - 80)) continue;
        const o = ((y * b.speed * b.dir) % b.step + b.step) % b.step;
        if (Math.abs(o - b.off) > .02 || b.off !== b.off) { b.off = o; b.roll.style.transform = `translate3d(${(o - b.step).toFixed(2)}px,0,0)`; }
      }
    });
  }
  return bands;
}
