// Кисть вазописца: контуры из кубических кривых, мазки переменной толщины
export const { cos, sin, PI, hypot, min, max, abs, sqrt, atan2 } = Math;
export const D = PI / 180, lerp = (a, b, t) => a + (b - a) * t;
export const unit = (x, y) => { const l = hypot(x, y) || 1; return [x / l, y / l]; };
function through(p, out, t) { for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = hypot(b[0] - a[0], b[1] - a[1]) / 3, u = t[i - 1], v = t[i]; out.push([a[0] + u[0] * l, a[1] + u[1] * l, b[0] - v[0] * l, b[1] - v[1] * l, b[0], b[1]]); } }
const tangents = p => p.map((_, i) => { const a = p[max(0, i - 1)], b = p[i], c = p[min(p.length - 1, i + 1)], u = unit(b[0] - a[0], b[1] - a[1]), v = unit(c[0] - b[0], c[1] - b[1]); return i === 0 ? v : i === p.length - 1 ? u : unit(u[0] + v[0], u[1] + v[1]); });
// Мазок: узлы [x, y, ширина]; r0, r1: круглые концы
export function brush(n, r0 = 0, r1 = 0) {
  const t = tangents(n), L = [], R = []; n.forEach(([x, y, w = 0], i) => { const h = w / 2, [a, b] = t[i]; L.push([x + b * h, y - a * h]); R.push([x - b * h, y + a * h]); });
  const out = [L[0]], k = n.length - 1; through(L, out, tangents(L));
  const cap = (p, q, c, d, on) => { if (!on) { out.push([p[0], p[1], q[0], q[1], q[0], q[1]]); return; } const h = hypot(p[0] - q[0], p[1] - q[1]) / 2, e = .5523 * h, m = [c[0] + d[0] * h, c[1] + d[1] * h], s = unit(q[0] - p[0], q[1] - p[1]); out.push([p[0] + d[0] * e, p[1] + d[1] * e, m[0] - s[0] * e, m[1] - s[1] * e, m[0], m[1]], [m[0] + s[0] * e, m[1] + s[1] * e, q[0] + d[0] * e, q[1] + d[1] * e, q[0], q[1]]); };
  cap(L[k], R[k], n[k], t[k], r1); R.reverse(); through(R, out, tangents(R)); cap(R[k], L[0], n[0], [-t[0][0], -t[0][1]], r0); return out;
}
// Гладкий замкнутый контур; [x, y, 1] угол
export function shape(p) {
  const n = p.length, f = p.findIndex(q => q[2]), out = [];
  if (f < 0) { const t = p.map((b, i) => { const a = p[(i - 1 + n) % n], c = p[(i + 1) % n], u = unit(b[0] - a[0], b[1] - a[1]), v = unit(c[0] - b[0], c[1] - b[1]); return unit(u[0] + v[0], u[1] + v[1]); }); out.push([p[0][0], p[0][1]]); through([...p, p[0]], out, [...t, t[0]]); return out; }
  const r = [...p.slice(f), ...p.slice(0, f), p[f]]; out.push([r[0][0], r[0][1]]); let run = [r[0]];
  for (let i = 1; i < r.length; i++) { run.push(r[i]); if (r[i][2] || i === r.length - 1) { through(run, out, tangents(run)); run = [r[i]]; } }
  return out;
}
// Тонкая линия: к концам сходит на нет
export const ln = (p, w = 1.7, a = .22, b = .22) => brush(p.map(([x, y], i) => [x, y, w * (i === 0 ? a : i === p.length - 1 ? b : 1)]), 1, 1);
export const oval = (x, y, rx, ry = rx, a = 0) => { const k = .5523, c = cos(a * D), s = sin(a * D), P = (u, v) => [x + c * u * rx - s * v * ry, y + s * u * rx + c * v * ry]; return [[1, 0], [1, k, k, 1, 0, 1], [-k, 1, -1, k, -1, 0], [-1, -k, -k, -1, 0, -1], [k, -1, 1, -k, 1, 0]].map(e => { const o = []; for (let i = 0; i < e.length; i += 2) o.push(...P(e[i], e[i + 1])); return o; }); };
export const leaf = (x, y, a, len, wid, bend = 0) => { const c = cos(a * D), s = sin(a * D), P = (u, v) => [x + c * u - s * v, y + s * u + c * v], p = [P(0, 0), P(len * .3, wid * .62 + bend), P(len * .72, wid * .42 + bend), P(len, bend * .4), P(len * .3, -wid * .62 + bend), P(len * .72, -wid * .42 + bend)]; return [p[0], [...p[1], ...p[2], ...p[3]], [...p[5], ...p[4], ...p[0]]]; };
export const spiral = (cx, cy, r0, r1, a0, a1, w0, w1, r = 1, q0 = 0) => { const k = max(5, Math.round(abs(a1 - a0) / 36)), n = []; for (let i = 0; i <= k; i++) { const t = i / k, a = (a0 + (a1 - a0) * t) * D, q = r0 + (r1 - r0) * t; n.push([cx + cos(a) * q, cy + sin(a) * q, w0 + (w1 - w0) * t]); } return brush(n, q0, r); };
export const move = (s, f) => s.map(e => { const r = []; for (let i = 0; i < e.length; i += 2) r.push(...f(e[i], e[i + 1])); return r; });
// Семейство прядей между двумя линиями
export const comb = (A, B, n, w = 1.4, e = 1, a = .25, b = .25) => Array.from({ length: n }, (_, i) => { const t = (i + e) / (n - 1 + 2 * e); return ln(A.map((p, k) => [lerp(p[0], B[k][0], t), lerp(p[1], B[k][1], t)]), w, a, b); });
// Точка и направление на гладкой кривой
export const along = (p, t) => { const k = min(p.length - 1.001, max(0, t) * (p.length - 1)), i = k | 0, u = k - i, q = [-1, 0, 1, 2].map(d => p[max(0, min(p.length - 1, i + d))]), f = j => .5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * u + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * u * u + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * u ** 3), g = j => .5 * ((q[2][j] - q[0][j]) + 2 * (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * u + 3 * (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * u * u); return [f(0), f(1), atan2(g(1), g(0)) / D]; };
// Слои: ['f', контуры] глина, ['c', контуры] лак, ['o', контуры, зазор] лаковая кайма вокруг
export const put = (layers, { r = 0, k = 1, kx = 1, x = 0, y = 0, ox = 0, oy = 0 } = {}) => { const c = cos(r * D), s = sin(r * D), f = (u, v) => { u = (u - ox) * k * kx; v = (v - oy) * k; return [x + c * u - s * v, y + s * u + c * v]; }; return layers.map(([t, l, g]) => [t, l.map(q => move(q, f)), g && g * k]); };
export const solid = (list, gap = 3.4) => [['o', list, gap], ['f', list]];
const num = v => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, '$1.');
const text = s => 'M' + s[0].map(num).join(' ') + s.slice(1).map(e => 'C' + e.map(num).join(' ')).join('') + 'Z';
const area = s => { let a = 0, p = s[0]; for (let i = 1; i <= s.length; i++) { const q = i < s.length ? s[i].slice(-2) : s[0]; a += p[0] * q[1] - q[0] * p[1]; p = q; } return a; };
const rev = s => { const out = [s[s.length - 1].slice(-2)]; for (let i = s.length - 1; i > 0; i--) { const e = s[i]; out.push([e[2], e[3], e[0], e[1], ...s[i - 1].slice(-2)]); } return out; };
const same = s => area(s) < 0 ? rev(s) : s;
// Соседние одинаковые слои сливаются в один контур
export function bake(layers) { const out = []; for (const [t, l, g = 0] of layers) { const d = l.map(s => text(same(s))).join(''), z = out[out.length - 1]; if (z && z[0] === t && z[2] === g && t !== 'f') z[1] += d; else out.push([t, d, g]); } return out; }
export const svg = (baked, fig = '#E2562B', cut = '#120A07') => baked.map(([t, d, g]) => t === 'o' ? `<path d="${d}" fill="${cut}" stroke="${cut}" stroke-width="${num(g * 2)}" stroke-linejoin="round"/>` : `<path d="${d}" fill="${t === 'f' ? fig : cut}"/>`).join('');
