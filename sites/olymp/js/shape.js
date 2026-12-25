// Форма тарелки: профиль, трещины, семь осколков, крошка, пыль, шум. Только математика, без видеокарты.
// Работает и как отдельный поток: тогда сразу считает всё и присылает готовое.
export const GODS = ['apollo', 'aphrodite', 'athena', 'hera', 'zeus', 'poseidon', 'ares'];

const { sin, cos, min, max, abs, sqrt, exp, hypot, floor, PI } = Math;
export const TAU = PI * 2, STEP = TAU / 7, EC = .478;                           // угол сектора и его середина
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const seg = (p, a, b) => clamp((p - a) / (b - a)), smooth = t => t * t * (3 - 2 * t);
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ================= форма ================= */
const LIP = .017;                                                      // половина толщины края
const quint = t => t * t * t * (t * (t * 6 - 15) + 10);
export const face = r => .034 * r * r + .112 * quint(seg(r, .60, .85)) + .10 * max(0, r - .83) ** 1.5;
const thick = r => lerp(.062, LIP * 2, quint(seg(r, .55, .98)));
export const EDGE = face(1 - LIP) - LIP;                                      // высота середины края
function zTop(r) { return r <= 1 - LIP ? face(r) : EDGE + LIP * sqrt(max(0, 1 - ((r - 1 + LIP) / LIP) ** 2)); }
function zBot(r) {
  if (r > 1 - LIP) return EDGE - LIP * sqrt(max(0, 1 - ((r - 1 + LIP) / LIP) ** 2));
  return face(r) - thick(r) - .05 * quint(seg(r, .40, .43)) * (1 - quint(seg(r, .475, .515)));
}
const slope = (f, r) => { const h = .0006, a = max(0, r - h), b = min(1, r + h); return clamp((f(b) - f(a)) / (b - a), -40, 40); };

// Гладкий шум: линия и плоскость
const RND = (() => { const r = rng(77), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
const kink = (k, x) => { const i = floor(x), f = x - i; return lerp(RND[(i + k * 131) & 4095], RND[(i + 1 + k * 131) & 4095], f) * 2 - 1; };
function n2(k, x, y) {
  const i = floor(x), j = floor(y), u = smooth(x - i), v = smooth(y - j), h = (a, b) => RND[(a * 73 + b * 1031 + k * 397) & 4095];
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1;
}

// Трещины: 7 линий от края к середине, внутри сходятся в узлы. Соседи делят одну и ту же линию.
const R0 = .25, LAYERS = 4;
const RADII = [1, .9993, .997, .993, .988, .983, .976];
for (let r = .966; r > R0 + .004; r -= .0118) RADII.push(r);
RADII.push(R0);
const OFF = [.07, -.02, -.02, .05, .05, -.01, .01], PH = [29, 80, 33, 69, 76, 54, 17];   // подобраны так, чтобы трещины обходили богов: art/fit.mjs
export const theta = (j, r) => {
  const k = j % 7;
  const d = .046 * kink(k, r * 2.6 + 3 + PH[k]) + .021 * kink(k + 9, r * 8.5 + PH[k]) + .007 * kink(k + 20, r * 26) + .0028 * kink(k + 30, r * 74);
  return (j - .5) * STEP + OFF[k] + d / max(r, .3);
};
export const polar = (a, r) => [sin(a) * r, cos(a) * r];
const O = [.014, -.012], NODE = {};
{ const put = (js, a, r) => { const p = polar(a * STEP, r); js.forEach(j => { NODE[j] = p; }); }; put([5, 6], 5.1, .118); put([0, 1], -.06, .098); put([3, 4], 3.05, .135); }
const wander = (x, y, l) => { const k = l / LAYERS, a = k * .017, b = sin(k * PI) * .006 + k * .003; return [a * n2(1, x * 7, y * 7) + b * n2(2, x * 27, y * 27), a * n2(3, x * 7, y * 7) + b * n2(4, x * 27, y * 27)]; };
function crackInner(j, toCentre) {                                     // от R0 к узлу и, если надо, к середине
  const a = polar(theta(j, R0), R0), k = j % 7, node = NODE[k], out = [];
  const go = (p, q, n, id, blunt) => {                                 // blunt: ось узла, у самого узла линии расходятся под тупым углом
    const dx = q[0] - p[0], dy = q[1] - p[1], l = blunt ? hypot(q[0], q[1]) : 1, ux = blunt ? q[0] / l : 0, uy = blunt ? q[1] / l : 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, w = blunt ? min(1, 6 * t) * (1 - t) : min(1, 5 * t * (1 - t)), e = w * (.12 * kink(id, t * 3.2 + .5) + .05 * kink(id + 3, t * 9));
      let x = p[0] + dx * t - dy * e, y = p[1] + dy * t + dx * e;
      if (blunt) { const vx = x - q[0], vy = y - q[1], al = vx * ux + vy * uy, k = min(1, (1 - t) ** -.45) - 1, cx = vx - al * ux, cy = vy - al * uy, b = 1 + (min(3, (1 - t + .02) ** -.42) - 1); x += cx * (b - 1) + k; y += cy * (b - 1); }
      out.push([x, y]);
    }
  };
  if (!node) go(a, O, 20, 40 + k);
  else { go(a, node, 12, 40 + k, true); if (toCentre) go(node, O, 8, node === NODE[5] ? 55 : node === NODE[0] ? 57 : 59); }
  return out;
}
const COLS = [0, .012, .04, .09, .16, .24, .325, .41, .5, .59, .675, .76, .84, .91, .96, .988, 1];
const COLS2 = [0, .012, .035, ...Array.from({ length: 23 }, (_, i) => .07 + i / 22 * .86), .965, .988, 1];
// Поперечный излом под меандром: у броска край отлетает отдельно
const snap = (i, u) => .738 + .026 * kink(60 + i, u * 3.1 + 2) + .013 * kink(70 + i, u * 8) + .005 * kink(80 + i, u * 27);

// part: 0 весь осколок бога, 1 только край с меандром, 2 только середина со знаком
function buildPiece(i, part = 0) {
  const own = NODE[i] && NODE[i] === NODE[(i + 1) % 7], pos = [], nor = [], inf = [], idx = [], cols = part ? COLS2 : COLS;
  const bend = (side, r, l) => { const a = theta(i + side, r); if (!l) return a; const p = polar(a, r), w = wander(p[0], p[1], l); return a + (w[0] * cos(a) - w[1] * sin(a)) / r; };
  const at = (r, u, l) => { const a = bend(0, r, l), b = bend(1, r, l); return polar(lerp(a, b, u), r); };
  const rim = (u, l) => { const r = snap(i, u); if (!l) return r; const p = at(r, u, 0), w = wander(p[0], p[1], l); return r + (w[0] * p[0] + w[1] * p[1]) / r; };
  // ряды: число (весь ряд на одном радиусе) или функция от u
  const F = [0, .14, .3, .48, .66, .84, 1], rows = part === 1 ? [...RADII.filter(r => r > .81), ...F.map(f => (u, l) => lerp(.80, rim(u, l), f))]
    : part === 2 ? [...F.map(f => (u, l) => lerp(rim(u, l), .655, f)), ...RADII.filter(r => r < .645)] : RADII;
  const K0 = rows.length, inner = part === 1 ? [[], []] : [crackInner(i, !own), crackInner(i + 1, !own)], K = K0 + inner[0].length;
  const edgePt = (side, k, l) => {                                     // точка трещины на слое l
    if (k < K0) {
      const row = rows[k], r = typeof row === 'number' ? row : row(side, l), a = theta(i + side, r); if (!l) return polar(a, r);
      const p = polar(a, r), w = wander(p[0], p[1], l), q = polar(a + (w[0] * cos(a) - w[1] * sin(a)) / r, r), rad = (w[0] * sin(a) + w[1] * cos(a)) * (1 - seg(r, R0, .36));
      return [q[0] + sin(a) * rad, q[1] + cos(a) * rad];
    }
    const p = inner[side][k - K0]; if (!l) return p;
    const w = wander(p[0], p[1], l); return [p[0] + w[0], p[1] + w[1]];
  };
  const push = (x, y, z, nx, ny, nz, a, b, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); inf.push(a, b, c); };
  const grid = (n, m, base) => { for (let k = 0; k < n - 1; k++) for (let c = 0; c < m - 1; c++) { const a = base + k * m + c, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); } };

  for (const l of [0, LAYERS]) {                                        // лицо и изнанка
    const base = pos.length / 3, f = l ? zBot : zTop, sg = l ? -1 : 1;
    const A = edgePt(0, K0 - 1, l), E = edgePt(1, K0 - 1, l), tA = Math.atan2(A[0], A[1]), tB0 = Math.atan2(E[0], E[1]), tB = tB0 < tA ? tB0 + TAU : tB0;
    for (let k = 0; k < K; k++) {
      const outer = k < K0, free = outer && typeof rows[k] !== 'number', L = edgePt(0, k, l), R = edgePt(1, k, l), rl = hypot(L[0], L[1]), rr = hypot(R[0], R[1]);
      let a = 0, b = 0, g0 = 0;
      if (outer) { a = Math.atan2(L[0], L[1]); b = Math.atan2(R[0], R[1]); if (b < a) b += TAU; if (rl === rr) g0 = slope(f, min(1, rl)); }
      const fade = outer ? 0 : (1 - (k - K0 + 1) / (K - K0)) ** 2;
      for (const u of cols) {
        let x, y;
        if (free) [x, y] = at(rows[k](u, l), u, l);
        else if (outer) [x, y] = polar(lerp(a, b, u), lerp(rl, rr, u));
        else { const p = polar(lerp(tA, tB, u), R0); x = lerp(L[0], R[0], u) + (p[0] - lerp(A[0], E[0], u)) * fade; y = lerp(L[1], R[1], u) + (p[1] - lerp(A[1], E[1], u)) * fade; }
        const r = min(1, hypot(x, y)), g = r > .966 && g0 ? g0 : slope(f, r), m = 1 / hypot(1, g), e = r || 1;
        push(x, y, f(r), -sg * g * x / e * m, -sg * g * y / e * m, sg * m, l ? 2 : 0, 0, 0);
      }
    }
    grid(K, cols.length, base);
  }
  // излом: полоса точек P[k][l], away(k) смотрит наружу из осколка
  const strip = (P, away, seed) => {
    const base = pos.length / 3, n = P.length; let len = seed;
    for (let k = 0; k < n; k++) {
      if (k) len += hypot(P[k][0][0] - P[k - 1][0][0], P[k][0][1] - P[k - 1][0][1]);
      const o = away(min(k, n - 2));
      for (let l = 0; l <= LAYERS; l++) {
        const a = P[max(0, k - 1)][l], b = P[min(n - 1, k + 1)][l], c = P[k][max(0, l - 1)], d = P[k][min(LAYERS, l + 1)], p = P[k][l];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const m = (nx * o[0] + ny * o[1] < 0 ? -1 : 1) / (hypot(nx, ny, nz) || 1);
        push(p[0], p[1], p[2], nx * m, ny * m, nz * m, 1, l / LAYERS, len);
      }
    }
    grid(n, LAYERS + 1, base);
  };
  const wall = p => l => { const q = p(l), r = min(1, hypot(q[0], q[1])); return [q[0], q[1], lerp(zTop(r), zBot(r), l / LAYERS)]; }, all = f => Array.from({ length: LAYERS + 1 }, (_, l) => f(l));
  for (const side of [0, 1]) strip(Array.from({ length: K }, (_, k) => all(wall(l => edgePt(side, k, l)))), k => { const p = edgePt(side, k, 0), q = edgePt(1 - side, k, 0); return [p[0] - q[0], p[1] - q[1]]; }, side * 3);
  if (part) strip(cols.map(u => all(wall(l => at(rim(u, l), u, l)))), k => { const p = at(.8, cols[k], 0); return part === 1 ? [-p[0], -p[1]] : p; }, 7);
  // контур для тени
  const ol = [], top = part === 2 ? u => at(rim(u, 0), u, 0) : u => polar(lerp(theta(i, 1), theta(i + 1, 1), u), 1);
  for (let k = K - 1; k >= 0; k -= 3) ol.push(edgePt(0, k, 0));
  for (let u = 0; u <= 10; u++) ol.push(top(u / 10));
  for (let k = 0; k < K; k += 3) ol.push(edgePt(1, k, 0));
  if (part === 1) for (let u = 10; u >= 0; u--) ol.push(at(rim(u / 10, 0), u / 10, 0));
  const rc = part === 1 ? .87 : part === 2 ? .43 : EC, c = polar(i * STEP, rc), sh = [];
  for (let k = 0; k < ol.length; k++) { const p = ol[k], q = ol[(k + 1) % ol.length]; sh.push(c[0], c[1], face(rc), p[0], p[1], zTop(min(1, hypot(p[0], p[1]))), q[0], q[1], zTop(min(1, hypot(q[0], q[1])))); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), inf: new Float32Array(inf), idx: new Uint16Array(idx), shadow: new Float32Array(sh) };
}

function buildWhole() {
  const rows = [], SEG = 168, pos = [], nor = [], inf = [], idx = [];
  for (let r = 0; r < .58; r += .058) rows.push([r, 0]);
  for (let r = .58; r < .88; r += .0125) rows.push([r, 0]);
  for (const r of [.89, .92, .95, .97, .983, .988, .993, .997, .9993]) rows.push([r, 0]);
  rows.push([1, 0]); for (const r of [.9993, .997, .993, .988, .983, .95, .9, .84, .75, .6]) rows.push([r, 1]);
  for (const [r, b] of rows) {
    const f = b ? zBot : zTop, s = b ? -1 : 1, g = slope(f, r), m = 1 / hypot(1, g), z = f(r);
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * TAU; pos.push(sin(a) * r, cos(a) * r, z); nor.push(-s * g * sin(a) * m, -s * g * cos(a) * m, s * m); inf.push(b ? 2 : 0, 0, 0); }
  }
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < SEG; i++) { const a = k * (SEG + 1) + i, b = a + SEG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const sh = []; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, b = (i + 1) / 64 * TAU; sh.push(0, 0, 0, sin(a), cos(a), EDGE, sin(b), cos(b), EDGE); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), inf: new Float32Array(inf), idx: new Uint16Array(idx), shadow: new Float32Array(sh) };
}

// Осколки: одна неровная призма, у каждого экземпляра свои углы
export const CHIPS = 170;
function buildChips() {
  const n = 8, v = [], put = (k, l) => v.push(k, l), rnd = rng(5);
  for (let k = 0; k < n; k++) { const q = (k + 1) % n; put(-1, 0); put(k, 0); put(q, 0); put(-1, 1); put(q, 1); put(k, 1); put(k, 0); put(k, 1); put(q, 0); put(q, 0); put(k, 1); put(q, 1); }
  const o = [], d = [];
  for (let i = 0; i < CHIPS; i++) {
    const j = i % 7, t = rnd(), r = i % 9 ? .1 + .88 * sqrt(rnd()) : .04 + rnd() * .12, a = theta(j, max(R0, r)) + (rnd() - .5) * .09 / max(.2, r), p = polar(a, r);
    o.push(p[0], p[1], i % 11 === 0 ? .05 + .035 * rnd() : .008 + .026 * t * t * t + .008 * rnd(), rnd());
    d.push(rnd(), rnd(), rnd(), rnd());
  }
  return { v: new Float32Array(v), o: new Float32Array(o), d: new Float32Array(d) };
}
// Пыль: x, y начала, случайные числа
export const DUST = 260;
function buildDust() {
  const rnd = rng(3), a = [], b = [];
  for (let i = 0; i < DUST; i++) { const j = i % 7, r = .05 + .95 * sqrt(rnd()), p = polar(theta(j, max(R0, r)), r); a.push(p[0], p[1], rnd(), rnd()); b.push(rnd(), rnd(), rnd(), rnd()); }
  return { a: new Float32Array(a), b: new Float32Array(b) };
}
// Куски: 0…6 осколки богов, дальше куски броска (пять осколков лопнули ещё и поперёк)
const SPLIT = [0, 1, 3, 4, 6];
export const BIG = GODS.map((_, i) => i), KIND = [...BIG.map(i => [i, 0]), ...SPLIT.flatMap(i => [[i, 1], [i, 2]])], WILD = [2, 5, ...SPLIT.flatMap((_, k) => [7 + k * 2, 8 + k * 2])];
export const pivot = ([i, part]) => { const r = part === 1 ? .87 : part === 2 ? .43 : EC, c = polar(i * STEP, r); return [c[0], c[1], face(r) - .03]; };

/* ================= карты ================= */
// Карта трещин: R волосная линия, G близость к излому (по ней отлетает лак), B поперечный излом. Верх тарелки внизу холста, как у видеокарты
function paintCracks(c) {
  const S = 1024, R = S / 2; c.width = c.height = S;
  const g = c.getContext('2d'), rnd = rng(31); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.translate(R, R); g.lineJoin = g.lineCap = 'round';
  const lines = []; for (let j = 0; j < 7; j++) lines.push([...RADII.map(r => polar(theta(j, r), r)), ...crackInner(j, true)]);
  const draw = (pts, w, col) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * R, p[1] * R)); g.stroke(); };
  g.globalCompositeOperation = 'lighten';
  for (let k = 1; k <= 12; k++) for (const l of lines) draw(l, 2 * (13 - k) * 1.7, `rgb(0,${Math.round(k / 12 * 255)},0)`);
  for (const l of lines) {
    draw(l, 4.4, '#600'); draw(l, 2, '#f00');
    for (let q = 0; q < 5; q++) {                                       // побочные трещинки
      const s = 8 + floor(rnd() * (l.length - 30)), p = l[s], o = l[s + 3]; let a = Math.atan2(o[1] - p[1], o[0] - p[0]) + (rnd() < .5 ? -1 : 1) * (.5 + rnd() * .5), x = p[0], y = p[1]; const b = [p], n = 4 + floor(rnd() * 9);
      for (let k = 0; k < n; k++) { a += (rnd() - .5) * .7; const d = .013 + rnd() * .012; x += cos(a) * d; y += sin(a) * d; b.push([x, y]); }
      draw(b, 1.25, '#c00');
    }
  }
  for (const i of SPLIT) draw(Array.from({ length: 60 }, (_, k) => { const u = k / 59, r = snap(i, u); return polar(lerp(theta(i, r), theta(i + 1, r), u), r); }), 2.6, '#00f');
  return c;
}
function noiseData() {                                                  // бесшовный шум 256×256: крупный, средний, мелкий, крап
  const S = 256, out = new Uint8Array(S * S * 4), rnd = rng(9), G = {};
  const lat = n => G[n] ||= Float32Array.from({ length: n * n }, rnd);
  const v = (n, x, y) => { const g = lat(n), a = x * n / S, b = y * n / S, i = floor(a), j = floor(b), u = smooth(a - i), w = smooth(b - j), h = (p, q) => g[(q % n) * n + p % n]; return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), w); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    out[i] = 255 * (.62 * v(8, x, y) + .26 * v(16, x + 3, y) + .12 * v(32, x, y + 5));
    out[i + 1] = 255 * (.55 * v(32, x, y) + .3 * v(64, x, y) + .15 * v(128, x, y));
    out[i + 2] = 255 * (.6 * v(8, x + 90, y + 40) + .28 * v(16, x + 40, y + 9) + .12 * v(32, x + 7, y + 77));
    out[i + 3] = 255 * rnd();
  }
  return out;
}

/* ================= всё вместе ================= */
// Форма, осколки, шум и трещины: считаются в отдельном потоке, страница в это время живёт
export function prepare() {
  const r = { whole: buildWhole(), chips: buildChips(), dust: buildDust(), pieces: KIND.map(k => buildPiece(...k)), noise: noiseData(), cracks: null };
  try { if (typeof OffscreenCanvas === 'function') { const c = new OffscreenCanvas(8, 8); paintCracks(c); r.cracks = c.transferToImageBitmap(); } } catch { r.cracks = null; }
  return r;
}
// Старые браузеры не рисуют в отдельном потоке: рисуем на странице
export const cracksHere = () => { const c = document.createElement('canvas'); paintCracks(c); return c; };
if (typeof document === 'undefined') {
  const r = prepare(), move = new Set(), walk = v => { if (v?.buffer) move.add(v.buffer); else if (Array.isArray(v) || v?.constructor === Object) Object.values(v).forEach(walk); };
  walk(r); if (r.cracks) move.add(r.cracks);
  postMessage(r, [...move]);
}

