// Насколько фигуры не доходят до трещин; подбор трещин: node fit.mjs [find]
import { DRAW, FLIP } from './gods.mjs'; import { theta, OFF, PH, IDS, STEP } from './crack.mjs';
const K = .00265, C = .468, pts = {};
for (const id of IDS) { const P = pts[id] = []; for (const [t, l] of DRAW[id]()) if (t === 'f') for (const s of l) { let [x0, y0] = s[0]; for (const e of s.slice(1)) { for (let i = 1; i <= 6; i++) { const q = i / 6, m = 1 - q, x = m ** 3 * x0 + 3 * m * m * q * e[0] + 3 * m * q * q * e[2] + q ** 3 * e[4], y = m ** 3 * y0 + 3 * m * m * q * e[1] + 3 * m * q * q * e[3] + q ** 3 * e[5]; const X = (FLIP[id] ? 100 - x : x - 100) * K, Y = (100 - y) * K + C, r = Math.hypot(X, Y); if (r > .215) P.push([r, Math.atan2(X, Y), x, y]); } [x0, y0] = e.slice(-2); } } }
const wrap = a => a;
const gap = (j, off, ph) => { let m = 9, at = null; const L = IDS[(j + 6) % 7], R = IDS[j % 7];
  for (const [r, a, x, y] of pts[R]) { const d = (a - (theta(j, r, off, ph) - j * STEP)) * r; if (d < m) { m = d; at = [R, x.toFixed(0), y.toFixed(0), r.toFixed(3)]; } }
  for (const [r, a, x, y] of pts[L]) { const d = ((theta(j, r, off, ph) - (j - 1) * STEP) - a) * r; if (d < m) { m = d; at = [L, x.toFixed(0), y.toFixed(0), r.toFixed(3)]; } } return [m, at]; };
for (const id of IDS) { let m = 0; for (const p of pts[id]) m = Math.max(m, p[0]); console.log(id, 'точек', pts[id].length, 'до кольца', (.7305 - m).toFixed(4)); }
for (let j = 0; j < 7; j++) { const [m, at] = gap(j, OFF[j], PH[j]); console.log('трещина', j, IDS[(j + 6) % 7], '|', IDS[j], m.toFixed(4), at.join(' ')); }
if (process.argv[2] === 'find') for (let j = 0; j < 7; j++) { const best = []; for (let ph = 0; ph < 90; ph++) for (let o = -9; o <= 9; o++) { const [m, at] = gap(j, o / 100, ph); best.push([m, ph, o / 100, at]); } best.sort((a, b) => b[0] - a[0]); console.log('трещина', j, best.slice(0, 5).map(b => `${b[0].toFixed(4)} ph${b[1]} off${b[2]} ${b[3].join(',')}`).join(' | ')); }
