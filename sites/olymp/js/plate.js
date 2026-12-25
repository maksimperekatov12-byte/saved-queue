// Тарелка Олимпа: настоящий объёмный предмет на WebGL2.
//
// createPlate(canvas, opts?) → null, если WebGL2 нет. opts: { adaptive: false } отключает снижение чёткости на медленных телефонах.
//   .size(w, h, dpr)   размер сцены в CSS px, можно звать сколько угодно
//   .draw(s)           каждый видимый кадр; s может перепрыгнуть куда угодно
//        t, dt, x, y, r, tilt: [ax, ay], spin, burst, fk, focus, fx, fy, fr, join, light: [lx, ly], dark
//        light: откуда свет, -1…1 как на экране (y < 0 сверху)
//        tilt как в CSS: ax > 0 верх уходит от зрителя, ay > 0 вправо и от зрителя; spin по часовой
//        необязательные: lift  0 лежит … 1 висит высоко над глиной (тень отстаёт)
//                        orb   0…1 осколки встают вокруг строки: центр ox, oy, полуширина oa, полоса строки ±oh остаётся пустой, места по высоте or2, осколки размером or
//                        rx, ry  овал, на котором ждут остальные осколки, когда впереди один
//                        rush  true: бросок или падение доигрывают быстро (человек уже листает)
//                        tease секунд с начала: по целой тарелке пробегает волосная трещина и гаснет
//                        seam  0…1 насколько видны швы у склеенной тарелки (join = 1), по умолчанию .6
//   .hit(px, py)       палец попал в целую тарелку
//   .smash(px, py)     разбить с этой точки; новая сама ложится через 1,97 с; пока идёт бросок, вернёт false
//   .drop(delay, breaks)  первое появление: влетает сверху и касается глины через 0,62 с; breaks: разбивается, следом ложится целая. Осколки готовятся до падения, в первом кадре
//   opts.knock(kind)   удар: 'break' тарелка треснула, 'land' новая легла
//   .down              true, если целая тарелка лежит на месте
//   .busy              true, пока идёт бросок или падение (кадры нужны даже при неподвижном состоянии)
//   .stop()            прервать бросок или падение, сразу целая тарелка
//   .crash()           звук бьющегося фарфора, только после касания
import { Surface, program, mesh, textureFrom, M4 } from './gl.js';
import { paintEmblem } from './emblems.js';

export const GODS = ['apollo', 'aphrodite', 'athena', 'hera', 'zeus', 'poseidon', 'ares'];

const { sin, cos, min, max, abs, sqrt, exp, hypot, floor, PI } = Math;
const TAU = PI * 2, STEP = TAU / 7, EC = .478, ES = .47;                // угол сектора, центр и размер знака
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a)), smooth = t => t * t * (3 - 2 * t);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ================= форма ================= */
const LIP = .017;                                                      // половина толщины края
const quint = t => t * t * t * (t * (t * 6 - 15) + 10);
const face = r => .034 * r * r + .112 * quint(seg(r, .60, .85)) + .10 * max(0, r - .83) ** 1.5;
const thick = r => lerp(.062, LIP * 2, quint(seg(r, .55, .98)));
const EDGE = face(1 - LIP) - LIP;                                      // высота середины края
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
const OFF = [-.02, .05, -.06, 0, .07, -.01, -.07], PH = [43, 37, 31, 14, 39, 18, 25];   // подобраны так, чтобы трещины обходили знаки
const theta = (j, r) => {
  const k = j % 7;
  const d = .046 * kink(k, r * 2.6 + 3 + PH[k]) + .021 * kink(k + 9, r * 8.5 + PH[k]) + .007 * kink(k + 20, r * 26) + .0028 * kink(k + 30, r * 74);
  return (j - .5) * STEP + OFF[k] + d / max(r, .3);
};
const polar = (a, r) => [sin(a) * r, cos(a) * r];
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
const CHIPS = 170;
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
const DUST = 260;
function buildDust() {
  const rnd = rng(3), a = [], b = [];
  for (let i = 0; i < DUST; i++) { const j = i % 7, r = .05 + .95 * sqrt(rnd()), p = polar(theta(j, max(R0, r)), r); a.push(p[0], p[1], rnd(), rnd()); b.push(rnd(), rnd(), rnd(), rnd()); }
  return { a: new Float32Array(a), b: new Float32Array(b) };
}
let GEO = null;
// Куски: 0…6 осколки богов, дальше куски броска (пять осколков лопнули ещё и поперёк).
// Считаются по одному в свободных кадрах или сразу, если понадобились раньше.
const SPLIT = [0, 1, 3, 4, 6], BIG = GODS.map((_, i) => i), KIND = [...BIG.map(i => [i, 0]), ...SPLIT.flatMap(i => [[i, 1], [i, 2]])], WILD = [2, 5, ...SPLIT.flatMap((_, k) => [7 + k * 2, 8 + k * 2])];
const pivot = ([i, part]) => { const r = part === 1 ? .87 : part === 2 ? .43 : EC, c = polar(i * STEP, r); return [c[0], c[1], face(r) - .03]; };
const PIECES = [], piece = i => PIECES[i] ||= buildPiece(...KIND[i]);
const geometry = () => GEO ||= { whole: buildWhole(), chips: buildChips(), dust: buildDust() };

/* ================= роспись ================= */
const SIZE = 2048;
function paintPlate() {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d'), R = SIZE / 2, F = '#f00', K = '#000';
  g.fillStyle = K; g.fillRect(0, 0, SIZE, SIZE); g.translate(R, R);
  const circle = (r, w) => { g.lineWidth = w * R; g.strokeStyle = F; g.beginPath(); g.arc(0, 0, r * R, 0, TAU); g.stroke(); };
  // край и меандр: по сектору три ключа, квадрат над знаком, три ключа зеркально
  const cell = .0146, mid = .906, N = 49, unitA = TAU / N, ca = unitA / 8, top = mid + cell * 3;
  const run = (pts, a0, dir) => {
    g.lineWidth = cell * R; g.strokeStyle = F; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath();
    pts.forEach(([u, v], i) => {
      const A = a0 + dir * u * ca - PI / 2, r = (top - v * cell) * R;
      if (!i) { g.moveTo(cos(A) * r, sin(A) * r); return; }
      const [pu, pv] = pts[i - 1];
      if (pv === v) { const n = Math.ceil(abs(u - pu) / 2); for (let s = 1; s <= n; s++) { const B = a0 + dir * lerp(pu, u, s / n) * ca - PI / 2; g.lineTo(cos(B) * r, sin(B) * r); } }
      else g.lineTo(cos(A) * r, sin(A) * r);
    });
    g.stroke();
  };
  const key = [[0, 6], [0, 0], [6, 0], [6, 4], [2, 4], [2, 2], [4.5, 2]];
  for (let s = 0; s < 7; s++) {
    const a = s * STEP;
    for (const d of [-1, 1]) for (let k = 0; k < 3; k++) run(key.map(([u, v]) => [u + 5 + k * 8, v]), a, d);
    run([[-3, 0], [3, 0], [3, 6], [-3, 6], [-3, -.5]], a, 1);
    g.save(); g.rotate(a); g.translate(0, -mid * R); g.fillStyle = F; const q = cell * R; g.rotate(PI / 4); g.fillRect(-1.35 * q, -1.35 * q, 2.7 * q, 2.7 * q); g.restore();
    run([[-28.2, 6], [28.2, 6]], a, 1);
  }
  circle(.9735, .0085); circle(.838, .0075);
  // язычки
  const T = 98;
  g.fillStyle = F;
  for (let i = 0; i < T; i++) {
    g.save(); g.rotate((i + .5) / T * TAU); const w = .0165 * R, a = .816 * R, b = .765 * R;
    g.beginPath(); g.moveTo(-w, -a); g.lineTo(w, -a); g.lineTo(w * .92, -b); g.arc(0, -b, w * .92, 0, PI); g.closePath(); g.fill(); g.restore();
  }
  circle(.7335, .006);
  // розетка
  circle(.205, .0065); circle(.046, .010);
  for (let i = 0; i < 14; i++) { g.save(); g.rotate(i / 14 * TAU); g.beginPath(); g.moveTo(0, -.066 * R); g.bezierCurveTo(.034 * R, -.10 * R, .034 * R, -.176 * R, 0, -.182 * R); g.bezierCurveTo(-.034 * R, -.176 * R, -.034 * R, -.10 * R, 0, -.066 * R); g.fill(); g.restore(); }
  g.beginPath(); g.arc(0, 0, .02 * R, 0, TAU); g.fill();
  GODS.forEach((id, i) => { const a = i * STEP; paintEmblem(g, id, sin(a) * EC * R, -cos(a) * EC * R, ES * R, a, F, K); });
  return c;
}
// Карта трещин: R волосная линия, G близость к излому (по ней отлетает лак)
function paintCracks() {
  const c = document.createElement('canvas'), S = 1024, R = S / 2; c.width = c.height = S;
  const g = c.getContext('2d'), rnd = rng(31); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.translate(R, R); g.lineJoin = g.lineCap = 'round';
  const lines = []; for (let j = 0; j < 7; j++) lines.push([...RADII.map(r => polar(theta(j, r), r)), ...crackInner(j, true)]);
  const draw = (pts, w, col) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * R, -p[1] * R)); g.stroke(); };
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
  return { S, out };
}

/* ================= шейдеры ================= */
const VS = `
in vec3 aPos, aNor, aInf;
uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uC, uEye; uniform float uS;
centroid out vec3 vPos, vNor, vInf, vV;
void main() {
  vec3 q = uR * (aPos - uC) * uS, w = vec3(uT.x + q.x, uT.y - q.y, uT.z + q.z);
  gl_Position = uP * vec4(w, 1.0);
  vPos = aPos; vNor = aNor; vInf = aInf; vV = vec3(uEye.x - w.x, w.y - uEye.y, uEye.z - w.z);
}`;
// Студия вокруг тарелки: большое окно мягкого света, узкая полоса напротив, снизу отсвет глины
const ENV = `
uniform vec3 uLight, uBounce; uniform float uDark;
vec3 room(vec3 r, float e, float s) {                                   // s: 1 у осколков, от окон остаются только узкие блики
  vec2 q = r.xy / max(r.z + .35, .06) - uLight.xy * vec2(.35, .30) + vec2(-.15, .19);
  float side = 1.0 - r.z, u = dot(q, vec2(-.42, .907)), v = dot(q, vec2(.907, .42)), b = dot(q, vec2(.86, -.51));
  vec3 c = mix(vec3(.014, .010, .008), uBounce, smoothstep(.10, 1.0, side) * smoothstep(1.2, -.6, r.y + r.x * .25));
  // полосы окна: резкий край, быстрый спад, перед краем тонкая линия рамы
  float w = e + fwidth(u) * .7, f = fract((u - .10) * 2.5) * .4, far = u - .5;
  float a = smoothstep(0.0, 2.0 * w, f) * exp(-f * f * 1100.0) + smoothstep(.366 - w, .366 + w, f) * smoothstep(.380 + w, .380 - w, f) * .75;
  a = a * exp(-far * far * 1.7) * 4.9 + smoothstep(.95, 1.9, u) * exp(-max(u - 1.5, 0.0)) * .7 * (1.0 - s);
  float w2 = e + fwidth(b) * .7, d = b - .55;
  d = smoothstep(-w2, w2, d) * (exp(-d * d * 150.0) * 3.4 + exp(-max(d, 0.0) * 1.6) * .28 * (1.0 - s));
  a *= exp(-v * v * .55); a = a * a / (a + .9); d = d * d / (d + .9);    // между полосами лак остаётся чёрным
  c += vec3(1.0, .90, .78) * a * 1.12 + vec3(1.0, .78, .58) * d * 1.1;
  return c * smoothstep(-.12, .22, r.z);
}
vec3 grade(vec3 c) { c = max(c, 0.0); c = c * (1.0 + c * .12) / (1.0 + c * .30); return pow(min(c, 1.0), vec3(.4545)); }
`;
const FS = `
centroid in vec3 vPos, vNor, vInf, vV; out vec4 o;
uniform sampler2D uPaint, uCrack, uNoise;
uniform mat3 uR; uniform vec4 uFront, uGlint; uniform float uSoft, uChip, uFog, uCross, uGap, uFlash; uniform vec3 uGround, uC;
${ENV}
const vec3 CLAY = vec3(.80, .098, .021), PALE = vec3(.86, .29, .12), DEEP = vec3(.36, .040, .010), RAW = vec3(.90, .40, .20);
void main() {
  float r = length(vPos.xy); vec2 dir = vPos.xy / max(r, .001), uv = vPos.xy * .5 + .5;
  vec3 V = normalize(vV), n = normalize(vNor), L = normalize(uLight), H = normalize(L + V), w = uR * vPos;
  vec4 g1 = texture(uNoise, vPos.xy * .9), g2 = texture(uNoise, vPos.xy * 4.3 + .37);
  float key = 1.0 + mix(.30, .46, uDark) * dot(w.xy, uLight.xy);                         // свет ближе к одному краю
  vec3 col;
  if (vInf.x > .5 && vInf.x < 1.5) {                                    // излом: сырая глина, тёмная сердцевина
    vec4 a = texture(uNoise, vec2(vInf.z * 1.7, vInf.y * .16)), b = texture(uNoise, vec2(vInf.z * 5.3, vInf.y * .62 + .3)), c = texture(uNoise, vec2(vInf.z * 15.0, vInf.y * 1.7));
    n = normalize(uR * normalize(n + vec3(a.rb - .5, b.g - .5) * 1.0 + vec3(b.r - .5, b.b - .5, a.g - .5) * 1.0 + vec3(c.g - .5, c.r - .5, c.b - .5) * .8));
    float s = vInf.y + (a.g - .5) * .2 + (b.r - .5) * .1, core = smoothstep(.22, .40, s) * smoothstep(.82, .62, s), e = fwidth(vInf.y);
    vec3 alb = mix(PALE, RAW, b.g) * (.66 + .5 * a.r + .22 * (c.g - .5));
    alb = mix(alb, vec3(.17, .046, .022) * (.6 + .8 * b.r), core * .82);
    alb *= mix(.04, 1.0, smoothstep(0.0, max(.045, e), vInf.y) * smoothstep(0.0, max(.045, e), 1.0 - vInf.y));
    float d = max(0.0, dot(n, L) * .85 + .15), up = .5 + .5 * n.z;
    col = alb * (key * d * 1.6 + mix(vec3(.16, .09, .07), vec3(.32, .22, .17), up) * mix(1.0, .5, uDark) + uBounce * .35 * (1.0 - up));
  } else {
    float fig, bare = 0.0, line = 0.0, gap = 0.0, chip = 1.0;
    vec2 dn = (g1.rb - .5) * .0095 + (g2.rb - .5) * .0018 + dir * (sin(r * 118.0 + g1.g * 5.0) * .0022 + sin(r * 47.0 + g1.r * 4.0) * .0046);
    if (vInf.x < .5) { vec4 p = texture(uPaint, uv); fig = p.r; dn += (p.gb - .5) * .12; }
    else {                                                              // изнанка: лак, поясок сырой глины на ножке и круги мастера
      float w = fwidth(r) + .0015;
      #define BAND(a, b) (smoothstep(a - w, a + w, r) * (1.0 - smoothstep(b - w, b + w, r)))
      fig = max(BAND(.428, .476), max(BAND(.20, .212), max(BAND(.232, .262), max(BAND(.045, .075), max(BAND(.60, .612), BAND(.86, .885))))));
    }
    if (uFront.w > 0.0) {                                               // трещины и сколы лака вдоль них
      vec3 k = texture(uCrack, uv).rgb; k.r = max(k.r, k.b * uCross);
      float reach = smoothstep(uFront.z, uFront.z - .06, distance(vPos.xy, uFront.xy)), t = k.g + (g1.g - .5) * 1.25 + (g2.g - .5) * .36, at = mix(1.20, .84, uChip), e = fwidth(t) + .015;
      bare = smoothstep(at - e, at + e, t) * reach * step(.001, uChip); chip = mix(.50, 1.0, smoothstep(at, at + .15, t));
      line = smoothstep(.10, .38, k.r) * reach * uFront.w * (1.0 - bare); gap = smoothstep(.52, .90, k.r) * reach * uGap;
    }
    n.xy += dn; vec3 nb = n; nb.xy += (vPos.xy - uC.xy) * uSoft * .62; n = normalize(uR * n); nb = normalize(uR * nb);   // выпуклый лак: блик узкий и бежит по осколку
    float m = max(fig, bare), nv = max(dot(n, V), 0.0), F = .042 + .40 * pow(1.0 - nv, 5.0), dl = max(0.0, dot(n, L) * .74 + .26), nh = max(dot(n, H), 0.0), nl = max(dot(nb, H), 0.0), ao = 1.0 - .30 * smoothstep(.15, 0.0, abs(r - .67)) - .18 * smoothstep(.05, 0.0, abs(r - .842));
    float lit = dl * key * 1.30 + .12;
    vec3 clay = mix(DEEP, mix(CLAY, PALE, .16 * g2.g), .72 + .52 * (g1.g - .2)) * (lit * ao + uBounce * .10);
    vec3 raw = mix(PALE, RAW, g2.g) * (.62 + .55 * g1.r) * (lit * 1.05 + .05) * chip;
    vec3 glaze = vec3(.0050, .0027, .0018) * (.6 + dl) + uBounce * .004;
    vec3 sheen = room(reflect(-V, nb), mix(.007, .42, m), uSoft) * F * mix(1.0, .10, m) * ao;
    col = mix(mix(glaze, clay, fig), raw, bare) + sheen;
    col += vec3(1.0, .90, .78) * key * (pow(nl, 420.0) * mix(.16, 1.7, smoothstep(.57, .66, r)) * (1.0 - m) + pow(nh, 16.0) * .040 * m);
    col = mix(col, PALE * (.25 + lit * .8), line * mix(.92, .55, fig)); col = mix(col, vec3(.004, .002, .001), gap);
    float gx = (dot(vPos.xy, uGlint.xy) + dot(vPos.xy, vec2(-uGlint.y, uGlint.x)) * .22 - uGlint.z) / .020;
    col += vec3(1.0, .84, .60) * uGlint.w * (exp(-gx * gx) + .22 * exp(-gx * gx * .06)) * mix(.34, 1.0, fig) * (1.0 - bare);
    col += vec3(1.0, .97, .92) * uFlash * mix(1.0, .55, m) * (.35 + .65 * smoothstep(-.7, .8, dot(w.xy, uLight.xy)));
  }
  o = vec4(mix(grade(col), uGround, uFog), 1.0);
}`;
const CVS = `
in vec2 aV; in vec4 aO, aD;
uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uImp, uEye; uniform float uS; uniform vec4 uB;
out vec3 vW, vV; out vec2 vUv, vK, vF; uniform float uCap;
float h(float a) { return fract(sin(a * 91.17 + 3.1) * 4375.53); }
void main() {
  float sd = aO.w * 37.0, k = aV.x, big = aO.z;
  float a = k * .7854 + h(sd + k) * .55, m = k < 0.0 ? 0.0 : .50 + .62 * h(sd + k * 3.0 + 1.0);
  vF = vec2(cos(a), sin(a) * (.42 + .6 * aD.x)) * m; vec2 f = vF * big * 1.15;
  vec3 p = vec3(f * (1.0 - .22 * aV.y), -aV.y * min(.036, .006 + big * (.34 + .40 * aD.y)));
  float lat = uB.x / uS, on = smoothstep(.0, .05, lat);
  vec3 ax = normalize(aD.xyz - .5 + vec3(.01)); float an = uB.w * (2.0 + 7.0 * aD.w) * (aD.z > .5 ? 1.0 : -1.0), s = sin(an), c = cos(an);
  p = p * c + cross(ax, p) * s + ax * dot(ax, p) * (1.0 - c);
  float r = length(aO.xy); vec3 home = uR * vec3(aO.xy, .034 * r * r + .1 * smoothstep(.6, .85, r));
  vec2 out2 = home.xy - uImp.xy; float l = length(out2); out2 = out2 / max(l, .06) ;
  vec2 jit = (aD.zw - .5) * 1.5;
  vec3 p3 = uR * p, q = home + p3 * on;
  q.xy += (out2 * (.5 + 1.7 * aD.x) + jit) * lat * (.7 + .5 * exp(-l * 3.0));
  vec3 w = vec3(uT.x + q.x * uS, uT.y - q.y * uS + uB.z * (.75 + .6 * aD.y), uT.z + q.z * uS + uB.y * (.15 + 1.35 * aD.y * aD.x + .3 * exp(-l * 4.0)));
  float cap = min(1.0, uCap / (big * uS * uEye.z / max(uEye.z - w.z, uEye.z * .06)));       // у самой камеры крошка не вырастает в плиту
  w += vec3(p3.x, -p3.y, p3.z) * uS * (cap - 1.0) * on;
  gl_Position = uP * vec4(w, 1.0);
  vW = vec3(w.x, -w.y, w.z); vV = vec3(uEye.x - w.x, w.y - uEye.y, uEye.z - w.z); vUv = (aO.xy + f) * .5 + .5; vK = vec2(aV.y, aD.x);
}`;
const CFS = `
in vec3 vW, vV; in vec2 vUv, vK, vF; out vec4 o;
uniform sampler2D uPaint, uNoise; uniform vec3 uGround; uniform float uFog;
${ENV}
void main() {
  vec3 V = normalize(vV), n = normalize(cross(dFdx(vW), dFdy(vW))), L = normalize(uLight); if (dot(n, V) < 0.0) n = -n;
  float d = max(0.0, dot(n, L) * .75 + .25), fig = texture(uPaint, vUv).r; bool top = vK.x < .04 || vK.x > .96;
  vec4 g = texture(uNoise, vUv * 7.0 + vK.x * .6);
  float core = smoothstep(.2, .45, vK.x + (g.g - .5) * .3) * smoothstep(.85, .6, vK.x + (g.g - .5) * .3);
  vec3 raw = mix(vec3(.80, .27, .11), vec3(.90, .42, .22), vK.y) * (.55 + .8 * g.g) * mix(1.0, .42, core) * (d * 1.35 + .12);
  vec3 col = top ? mix(vec3(.012, .007, .005), vec3(.77, .14, .04) * (d * 1.2 + .16), fig) : raw;
  if (top) { vec3 nb = normalize(n + vec3(vF * .55 + (g.rb - .5) * .10, 0.0) + vec3(sin(length(vUv - .5) * 236.0) * .02)); col += room(reflect(-V, nb), .03, 1.0) * .07 * (1.0 - fig * .8); }
  o = vec4(mix(grade(col), uGround, uFog), 1.0);
}`;
const DVS = `
in vec4 aA, aB; uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uImp; uniform vec4 uB, uK; uniform float uS, uEyeZ;
out float vA;
void main() {                                                           // uK: время, прозрачность, пиксель, 1 = кольцо от удара о глину
  float r = length(aA.xy); vec2 o2; vec3 w;
  if (uK.w > .5) {
    float a = aA.z * 6.2832, l = uB.x * (.35 + 1.3 * aB.x); vec2 d = vec2(cos(a), sin(a));
    w = vec3(uT.xy + d * (uS * .97 + l), uT.z - .1 * uS + uB.y * aB.y);
  } else {
    vec3 home = uR * vec3(aA.xy, .1 * r * r); o2 = home.xy - uImp.xy; o2 /= max(length(o2), .12);
    vec2 v = o2 * (.25 + 2.1 * aB.x * aB.x) + (aA.zw - .5) * 1.7;
    w = vec3(uT.x + home.x * uS + v.x * uB.x, uT.y - home.y * uS - v.y * uB.x + uB.z * .35, uT.z + home.z * uS + uB.y * (1.5 * aB.y * aB.z));
  }
  w.xy += vec2(sin(uK.x * .31 + aB.w * 40.0), cos(uK.x * .27 + aB.z * 40.0)) * 9.0 * min(1.0, uB.x / uS);
  gl_Position = uP * vec4(w, 1.0);
  float puff = step(.90, aB.z), near = clamp(uEyeZ / max(gl_Position.w, 1.0), .2, 6.0);
  gl_PointSize = min(200.0, uK.z * near * (puff > .5 ? 46.0 + 60.0 * aB.w : 1.2 + 2.6 * aB.w * aB.w));
  vA = uK.y * (puff > .5 ? .075 * exp(-2.4 * uB.x / uS) * smoothstep(.5, .2, uB.x / uS) : .35 + .6 * aB.x) * smoothstep(6.0, 3.0, near);
}`;
const DFS = 'in float vA; out vec4 o; uniform vec3 uTone; void main() { float d = length(gl_PointCoord - .5) * 2.0, a = vA * smoothstep(1.0, .15, d); o = vec4(uTone * a, a); }';
const QUAD = 'in vec2 aPos; out vec2 vUv; void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0.0, 1.0); }';
const BAKE = `
in vec2 vUv; out vec4 o; uniform sampler2D uT;
void main() {                                                           // маска и рельеф: лак лежит чуть выше глины
  vec2 e = 1.6 / vec2(textureSize(uT, 0));
  float m = texture(uT, vUv).r, x = texture(uT, vUv - vec2(e.x, 0.0)).r - texture(uT, vUv + vec2(e.x, 0.0)).r, y = texture(uT, vUv - vec2(0.0, e.y)).r - texture(uT, vUv + vec2(0.0, e.y)).r;
  o = vec4(m, .5 + .5 * x, .5 + .5 * y, 1.0);
}`;
const SVS = `
in vec3 aPos; uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uC, uSun; uniform vec2 uZ; uniform float uS; out float vA;
void main() {                                                           // проекция на глину по лучу света
  vec3 q = uR * (aPos - uC) * uS; float h = max(0.0, uT.z + q.z - uZ.x);
  vec3 w = vec3(uT.x + q.x - uSun.x * h, uT.y - q.y + uSun.y * h, uZ.x); gl_Position = uP * vec4(w, 1.0); gl_Position.z = 0.0;
  vA = 1.0 / (1.0 + max(0.0, h * uZ.y - .35) * 1.1);
}`;
const SFS = 'in float vA; out vec4 o; void main() { o = vec4(vA); }';
const BLUR = `
in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main() { float s = texture(uT, vUv).r * .227; s += (texture(uT, vUv + uD * 1.385).r + texture(uT, vUv - uD * 1.385).r) * .3162 + (texture(uT, vUv + uD * 3.231).r + texture(uT, vUv - uD * 3.231).r) * .0703; o = vec4(s); }`;
const GFS = `
in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec4 uDisc; uniform vec2 uPx; uniform float uDark, uAo;
void main() {
  float s = texture(uT, vUv).r * .55;
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uPx - uDisc.xy; float d = length(p) - uDisc.z;
  s = max(s, 0.0) + uAo * .26 * exp(-max(d, 0.0) / uDisc.w);
  s = min(s, .86) * (1.0 - uDark);
  o = vec4(vec3(.135, .022, .006) * s, s);
}`;

/* ================= повороты ================= */
const Q = () => new Float32Array([0, 0, 0, 1]);
function qmul(o, a, b) { const [x, y, z, w] = a, X = b[0], Y = b[1], Z = b[2], W = b[3]; o[0] = w * X + x * W + y * Z - z * Y; o[1] = w * Y - x * Z + y * W + z * X; o[2] = w * Z + x * Y - y * X + z * W; o[3] = w * W - x * X - y * Y - z * Z; return o; }
function qaxis(o, x, y, z, a) { const l = hypot(x, y, z) || 1, s = sin(a / 2) / l; o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = cos(a / 2); return o; }
function qmat(m, q) { const [x, y, z, w] = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[3] = 2 * (x * y - z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + x * w); m[6] = 2 * (x * z + y * w); m[7] = 2 * (y * z - x * w); m[8] = 1 - 2 * (x * x + y * y); return m; }
const apply = (o, m, x, y, z) => { o[0] = m[0] * x + m[3] * y + m[6] * z; o[1] = m[1] * x + m[4] * y + m[7] * z; o[2] = m[2] * x + m[5] * y + m[8] * z; return o; };

/* ================= сцена ================= */
const SLOT = [[0, 0, .75, -1], [.80, .74, .12, -1], [2.30, .92, .70, 1], [2.88, .32, .10, 1], [3.40, -.32, .82, 1], [3.98, -.92, .22, 1], [-.80, -.74, .20, -1]];
const SOFT = .45, LAND = .62;                                                      // сколько секунд тарелка летит до глины
const SH = 190;                                                         // длинная сторона карты теней
const pose = () => ({ z: 0, q: Q(), m: new Float32Array(9), t: new Float32Array(3), c: new Float32Array(3), g: new Float32Array(4), s: 1, fog: 0, flash: 0, on: false });

export function createPlate(canvas, { adaptive = true, knock = () => {} } = {}) {
  const geo = geometry();
  let proj = null, eye = new Float32Array([0, 0, 1]), W = 1, H = 1, D = 1;
  const surface = new Surface(canvas, build);
  if (!surface.ok) return null;

  const plate = pose(), pieces = KIND.map(k => { const p = pose(); p.c.set(pivot(k)); return p; });
  const spare = pose(), lean = Q(), wind = new Array(7).fill(0), windO = new Array(7).fill(0), came = new Array(7).fill(0), rnd = rng(12), kick = pieces.map((_, i) => ({ lat: .75 + .55 * rnd(), z: .72 + .5 * rnd(), far: .25 + 1.7 * rnd() ** 1.4, g: .85 + .3 * rnd(), w: (.6 + 1.1 * rnd() ** 1.5) * (i % 2 ? 1 : -1), ax: rnd() - .5, ay: rnd() - .5, az: (rnd() - .5) * 1.6, order: rnd() }));
  const order = BIG.slice().sort((a, b) => kick[a].order - kick[b].order), rank = order.reduce((o, v, i) => (o[v] = i, o), []);
  const qa = Q(), qb = Q(), qc = Q(), v = new Float32Array(3), imp = new Float32Array(3), B = new Float32Array(4), front = new Float32Array(4), light = new Float32Array(3), bounce = new Float32Array(3), ground = new Float32Array(3), sun = new Float32Array(3), blastB = new Float32Array(4), ringB = new Float32Array(4);
  const view = { wholeOn: true, list: null, chips: false, chip: 0, dust: 0, apart: 0, fade: 0 };
  let last = null, ev = null, fresh = false, warm = false, quality = 1, want = [1, 1, 1], turn = null, spun = 0, shift = 0, placed = false;

  function build(gl) {
    const P = { main: program(gl, VS, FS), chip: program(gl, CVS, CFS), bake: program(gl, QUAD, BAKE), shadow: program(gl, SVS, SFS), dust: program(gl, DVS, DFS), blur: program(gl, QUAD, BLUR), ground: program(gl, QUAD, GFS) };
    const M = (g, p = P.main) => mesh(gl, p, { aPos: { data: g.pos, size: 3 }, aNor: { data: g.nor, size: 3 }, aInf: { data: g.inf, size: 3 } }, g.idx);
    const whole = M(geo.whole), parts = [], shp = [];
    const ready = i => { if (!parts[i]) { const g = piece(i); parts[i] = M(g); shp[i] = mesh(gl, P.shadow, { aPos: { data: g.shadow, size: 3 } }); } return parts[i]; };
    const shw = mesh(gl, P.shadow, { aPos: { data: geo.whole.shadow, size: 3 } });
    const chips = mesh(gl, P.chip, { aV: { data: geo.chips.v, size: 2 }, aO: { data: geo.chips.o, size: 4, divisor: 1 }, aD: { data: geo.chips.d, size: 4, divisor: 1 } });
    const motes = gl.createVertexArray(); gl.bindVertexArray(motes);
    for (const [name, data] of [['aA', geo.dust.a], ['aB', geo.dust.b]]) { const l = P.dust.loc(name); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); }
    gl.bindVertexArray(null);
    const quad = {}; for (const k of ['bake', 'blur', 'ground']) quad[k] = mesh(gl, P[k], { aPos: { data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 } });

    const mipped = t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
    const blank = (w, h, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    const target = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const raw = textureFrom(gl, paintPlate(), { mip: false }), paint = blank(SIZE, SIZE), fb = target(paint);
    gl.viewport(0, 0, SIZE, SIZE); gl.useProgram(P.bake.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.uniform1i(P.bake.u.uT, 0); quad.bake.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(raw); mipped(paint);
    let crack = null, idle = 0; const nd = noiseData(), noise = blank(1, 1, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nd.S, nd.S, 0, gl.RGBA, gl.UNSIGNED_BYTE, nd.out); mipped(noise);
    let sh = null;
    const shadowSize = (w, h) => {
      const k = SH / max(w, h), a = max(8, Math.round(w * k)), b = max(8, Math.round(h * k));
      if (sh && sh.w === a && sh.h === b) return sh;
      if (sh) { gl.deleteFramebuffer(sh.fa); gl.deleteFramebuffer(sh.fb); gl.deleteTexture(sh.a); gl.deleteTexture(sh.b); }
      const ta = blank(a, b), tb = blank(a, b); sh = { w: a, h: b, k, a: ta, b: tb, fa: target(ta), fb: target(tb) }; return sh;
    };
    const body = (p, u) => { gl.uniformMatrix3fv(u.uR, false, p.m); gl.uniform3fv(u.uT, p.t); gl.uniform3fv(u.uC, p.c); gl.uniform1f(u.uS, p.s); };

    return st => {
      const cw = canvas.width, ch = canvas.height, dark = st.dark;
      // тень
      if (dark < .995) {
        const S = shadowSize(W, H), u = P.shadow.u, held = st.fk >= 1, size = held ? st.fr * 2 : plate.s, floorZ = (held ? -.30 : -.13) * size;
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fa); gl.viewport(0, 0, S.w, S.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(P.shadow.p); gl.uniformMatrix4fv(u.uP, false, proj); gl.uniform3fv(u.uSun, sun); gl.uniform2f(u.uZ, floorZ, 1 / size);
        if (view.wholeOn) { body(plate, u); shw.draw(); }
        if (view.list) for (const i of view.list) if (pieces[i].on && !(held && pieces[i].t[2] < -size * .5)) { ready(i); body(pieces[i], u); shp[i].draw(); }
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        gl.useProgram(P.blur.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.blur.u.uT, 0); for (let n = 0; n < 2; n++) {
          const k = view.soft * (n ? .55 : 1);
          gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.bindTexture(gl.TEXTURE_2D, S.a); gl.uniform2f(P.blur.u.uD, k / S.w, 0); quad.blur.draw();
          gl.bindFramebuffer(gl.FRAMEBUFFER, S.fa); gl.bindTexture(gl.TEXTURE_2D, S.b); gl.uniform2f(P.blur.u.uD, 0, k / S.h); quad.blur.draw();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (dark < .995) {
        const u = P.ground.u; gl.useProgram(P.ground.p); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sh.a); gl.uniform1i(u.uT, 0); gl.uniform1f(u.uDark, dark);
        const lift = max(0, plate.t[2]) / plate.s; gl.uniform4f(u.uDisc, plate.t[0], plate.t[1], plate.s * .9, plate.s * (.09 + lift * .3)); gl.uniform1f(u.uAo, view.wholeOn ? 1 / (1 + lift * 5) : view.near); gl.uniform2f(u.uPx, W, H); quad.ground.draw();
      }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const common = p => {
        const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uP, false, proj); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLight, light); gl.uniform3fv(u.uBounce, bounce); gl.uniform1f(u.uDark, dark); gl.uniform3fv(u.uGround, ground);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, paint); gl.uniform1i(u.uPaint, 0); return u;
      };
      const u = common(P.main);
      gl.activeTexture(gl.TEXTURE1); if (!crack && (front[3] > 0 || view.list || warm || idle > 75)) crack = textureFrom(gl, paintCracks());
      if (warm) { gl.bindVertexArray(null); WILD.forEach(ready); warm = false; gl.activeTexture(gl.TEXTURE1); } gl.bindTexture(gl.TEXTURE_2D, crack); gl.uniform1i(u.uCrack, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, noise); gl.uniform1i(u.uNoise, 2);
      if (view.wholeOn) { body(plate, u); gl.uniform4fv(u.uFront, front); gl.uniform1f(u.uChip, view.wholeChip); gl.uniform1f(u.uFog, 0); gl.uniform1f(u.uSoft, SOFT); gl.uniform1f(u.uFlash, 0); gl.uniform4f(u.uGlint, 0, 0, 0, 0); gl.uniform1f(u.uCross, view.cross); gl.uniform1f(u.uGap, view.gap); whole.draw(); }
      if (view.list) { gl.uniform4f(u.uFront, 0, 0, 9, view.hair); gl.uniform1f(u.uChip, view.chip); gl.uniform1f(u.uSoft, lerp(SOFT, 1, view.apart)); gl.uniform1f(u.uCross, 0); gl.uniform1f(u.uGap, 0); for (const i of view.list) if (pieces[i].on) { const p = pieces[i]; body(p, u); gl.uniform1f(u.uFog, p.fog); gl.uniform1f(u.uFlash, p.flash); gl.uniform4fv(u.uGlint, p.g); ready(i).draw(); } }
      if (!view.list && ++idle > 80) for (let i = 0; i < KIND.length; i++) if (!parts[i]) { gl.bindVertexArray(null); ready(i); break; }   // заготовка впрок
      if (view.chips) { const c = common(P.chip); gl.uniform1i(c.uNoise, 2); gl.uniformMatrix3fv(c.uR, false, view.from.m); gl.uniform3fv(c.uT, view.from.t); gl.uniform1f(c.uS, view.from.s); gl.uniform3fv(c.uImp, imp); gl.uniform4fv(c.uB, blastB); gl.uniform1f(c.uFog, view.fade); gl.uniform1f(c.uCap, W > 700 ? 15 : 11); chips.draw(CHIPS); }
      if (view.dust > .004) {
        const d = P.dust.u, f = view.from; gl.useProgram(P.dust.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.uniformMatrix4fv(d.uP, false, proj); gl.uniformMatrix3fv(d.uR, false, f.m); gl.uniform3fv(d.uT, f.t); gl.uniform3fv(d.uImp, imp); gl.uniform4fv(d.uB, view.ring ? ringB : blastB); gl.uniform1f(d.uS, f.s); gl.uniform1f(d.uEyeZ, D);
        gl.uniform4f(d.uK, st.t, view.dust, surface.dpr, view.ring ? 1 : 0); gl.uniform3f(d.uTone, .97, lerp(.70, .62, dark), lerp(.52, .42, dark)); gl.bindVertexArray(motes); gl.drawArrays(gl.POINTS, 0, DUST); gl.bindVertexArray(null); gl.depthMask(true);
      }
      return true;
    };
  }

  // Полёт осколка: B = [в стороны, к зрителю, вниз, поворот] в пикселях и радианах
  // aim: 0…1 насколько осколок уже тянется к своему месту над строкой или под ней
  function fly(p, i, base, b, wild = false, aim = 0) {
    const k = kick[i], wide = W > H ? min(wild ? 1.2 : 2.1, W / H * 1.25) : 1;                 // на широком экране разлёт шире, середина свободна для слов
    apply(v, base.m, p.c[0], p.c[1], p.c[2]);
    let veer = 0;
    if (aim > 0) {
      const l = hypot(v[0], v[1]), a = Math.atan2(v[0], v[1]), to = SLOT[slotOf(i)][0]; veer = to - a; veer -= Math.round(veer / TAU) * TAU; veer *= aim;
      v[0] = sin(a + veer) * l; v[1] = cos(a + veer) * l;
    }
    let dx = v[0] - imp[0], dy = v[1] - imp[1]; const l = hypot(dx, dy) || 1, f = 1 / max(l, .25); dx *= f; dy *= f;
    p.t[0] = base.t[0] + v[0] * base.s + dx * b[0] * k.lat * wide; p.t[1] = base.t[1] - v[1] * base.s - dy * b[0] * k.lat + b[2] * k.g; p.t[2] = base.t[2] + v[2] * base.s + b[1] * (wild ? k.far + .5 * exp(-l * 3) : k.z);
    qaxis(qa, -dy + k.ax, dx + k.ay, k.az, b[3] * k.w); qmul(p.q, qa, wild ? base.q : lean); p.z = wild ? 0 : plate.z - veer; p.s = base.s; p.fog = p.flash = p.g[3] = 0; p.on = p.t[2] < D * .94;
  }
  const place = (p, sx, sy, z) => { const k = (D - z) / D; p.t[0] = W / 2 + (sx - W / 2) * k; p.t[1] = H / 2 + (sy - H / 2) * k; p.t[2] = z; };
  // Осколок в руке: k = 0 впереди, следующие ждут справа на овале меандра, прошедшие уходят налево
  function stand(p, i, st) {
    const k = i - st.focus, a = abs(k), e = smooth(min(1, a)) ** 1.35, w = 1 - e, side = k < 0 ? -1 : 1, t = st.t, al = side * (.80 + .42 * (max(1, a) - 1));
    const R = st.fr * (i === 6 ? 1 + .17 * w : 1), small = min(st.rx, st.ry) * .40;
    let x = st.fx + sin(al) * st.rx * e, y = st.fy - cos(al) * st.ry * e, yaw = sin(t * .52 + i * 1.7) * .40 * e + side * e * .55, pitch = -.08 + sin(t * .38 + i * 2.3) * .16 * e, roll = side * e * .22;
    p.flash = p.g[3] = 0;
    if (w > 0) {                                                        // у каждого бога своё движение
      const since = came[i] ? t - came[i] : 0;
      if (i === 0) { yaw += w * sin(t * .5) * .26; pitch += w * sin(t * .41) * .10; const g = since % 3.6; p.g[0] = 1; p.g[1] = 0; p.g[2] = lerp(-.40, .46, g / 1.05); p.g[3] = came[i] && g < 1.05 ? .85 * w * sin(g / 1.05 * PI) ** .7 : 0; }          // блик по струнам
      else if (i === 1) { const s = sin(t * .92); roll -= w * s * .13; x += w * s * R * .11; y += w * (1 - s * s) * R * .05; yaw += w * sin(t * .46) * .22; }                    // качается, как на ветке
      else if (i === 2) { yaw += k * 1.5 * w; const g = since % 5.4, n = floor(since / 5.4) % 2 ? -1 : 1; roll += w * n * .27 * (smooth(seg(g, 1.3, 1.62)) - smooth(seg(g, 3, 3.4))); }       // сова смотрит прямо и наклоняет голову
      else if (i === 3) { yaw += w * sin(t * .44) * .78; pitch += w * .05 * sin(t * .3); }                                                                                       // медленный царский поворот
      else if (i === 4) {                                               // молния: белая вспышка по лаку и толчок
        const g = came[i] ? since % 4.6 : 9, j = exp(-g * 7) * w; p.flash = w * (exp(-g * 15) + .75 * exp(-max(0, g - .13) * 11) * (g > .13 ? 1 : 0)) * .95;
        x += j * sin(g * 71) * R * .05; y += j * cos(g * 57) * R * .055; roll += j * sin(g * 49) * .07; yaw += w * sin(t * .4) * .14;
      } else if (i === 5) { const s = t * 1.05; pitch += w * sin(s) * .36; roll += w * sin(s + 1.1) * .13; y += w * sin(s - .6) * R * .075; x += w * cos(s) * R * .05; yaw += w * sin(s * .5) * .2; }   // катит волной
      else { yaw += w * sin(t * .33) * .18; pitch += w * sin(t * .27) * .06; }                                                                                                     // Арес стоит ближе всех
    }
    const z = -D * 1.3 * e; place(p, x, y, z);
    qaxis(qa, 0, 1, 0, yaw); qaxis(qb, 1, 0, 0, pitch); qmul(p.q, qb, qa); p.z = i * STEP - roll;
    p.s = lerp(R * 2, small, e) * (D - z) / D; p.fog = smooth(e) * min(.90, .66 + .07 * (max(1, a) - 1)); p.on = true;
  }
  // Места вокруг строки: угол от верха по часовой, доля полуширины, доля высоты от строки к краю. Три сверху, четыре снизу
  const slotOf = i => ((i + shift) % 7 + 7) % 7;
  function orbit(p, i, st) {
    const n = slotOf(i), [, sx, q, up] = SLOT[n], z = -D * (.16 + .08 * sin(st.t * .3 + i * 2.4)), d = st.oh + 10 + st.or * .54, e = max(d, st.oh + st.or2 - st.or * .36);
    place(p, st.ox + sx * st.oa + sin(st.t * .4 + i * 2) * 4, st.oy + up * lerp(d, e, q) + up * (.5 + .5 * sin(st.t * .47 + i * 1.3)) * 8, z);
    qaxis(qa, 0, 1, 0, sin(st.t * .5 + i * 1.7) * .42); qaxis(qb, 1, 0, 0, sin(st.t * .41 + i * 2.3) * .30); qmul(p.q, qb, qa); p.z = i * STEP - sx * .30 + sin(st.t * .36 + i) * .05;
    p.s = st.or * (D - z) / D; p.fog = .06; p.flash = p.g[3] = 0; p.on = true;
  }
  // p идёт к позе q на долю k
  function toward(p, q, k, turns = 0) {
    if (k <= 0) return;
    p.z = lerp(p.z, q.z - turns * TAU, k);
    const f = p.q[0] * q.q[0] + p.q[1] * q.q[1] + p.q[2] * q.q[2] + p.q[3] * q.q[3] < 0 ? -1 : 1; let l = 0;
    for (let n = 0; n < 4; n++) { p.q[n] = lerp(p.q[n], q.q[n] * f, k); l += p.q[n] ** 2; } l = 1 / sqrt(l || 1); for (let n = 0; n < 4; n++) p.q[n] *= l;
    for (let n = 0; n < 3; n++) p.t[n] = lerp(p.t[n], q.t[n], k);
    p.s = lerp(p.s, q.s, k); p.fog = lerp(p.fog, q.fog, k); p.flash = q.flash * k; p.g.set(q.g); p.g[3] *= k; p.on = p.t[2] < D * .94 && p.fog < .985;
  }

  const pop = u => 1 - exp(-9 * u);
  function blast(b, u, r) { b[0] = r * (.30 * pop(u) + .62 * u); b[1] = D * (.20 * pop(u) + 1.0 * u ** 2.3); b[2] = r * .10 * u; b[3] = .34 * pop(u) + 1.25 * u; return b; }

  function draw(st) {
    const t = st.t || 0, dt = min(.05, st.dt || .016), dark = st.dark || 0, tilt = st.tilt || [0, 0], L = st.light || [0, 0];
    const s = last = { ...st, t, dark, burst: clamp(st.burst || 0), fk: clamp(st.fk || 0), join: clamp(st.join || 0), focus: st.focus || 0, orb: clamp(st.orb || 0), ox: st.ox ?? W / 2, oy: st.oy ?? H / 2, oa: st.oa || W * .4, oh: st.oh || H * .1, or2: st.or2 || H * .3, or: st.or || st.r * .7, rx: st.rx || W * .4, ry: st.ry || H * .3, fx: st.fx ?? W / 2, fy: st.fy ?? H * .4, fr: st.fr || st.r };
    tune(dt);
    // свет и земля
    light[0] = -.42 + L[0] * .5; light[1] = .62 - L[1] * .4; light[2] = .80;
    sun[0] = light[0] / light[2] * .6; sun[1] = light[1] / light[2] * .6;
    const day = 1 - dark; bounce[0] = lerp(.045, .62, day); bounce[1] = lerp(.016, .115, day); bounce[2] = lerp(.008, .032, day);
    ground[0] = lerp(226, 18, dark) / 255; ground[1] = lerp(86, 10, dark) / 255; ground[2] = lerp(43, 7, dark) / 255;
    // тарелка
    const ax = tilt[0], ay = tilt[1], lift = st.lift || 0;
    plate.s = st.r; plate.t[0] = st.x; plate.t[1] = st.y; plate.t[2] = lift * st.r;
    qaxis(qa, 1, 0, 0, -ax); qaxis(qb, 0, 1, 0, ay); qmul(lean, qa, qb); turn = plateTurn(s); plate.z = -turn; qaxis(qa, 0, 0, 1, plate.z); qmul(plate.q, lean, qa); qmat(plate.m, plate.q);
    imp.fill(0); front.fill(0); view.wholeOn = true; view.list = null; view.chips = false; view.dust = 0; view.ring = false; view.cross = 0; view.gap = 0; view.wholeChip = 0; view.chip = 1; view.hair = 1; view.from = plate; view.near = 0; view.apart = 0; view.fade = 0;
    view.soft = (.10 + max(0, plate.t[2]) / st.r * .10) * st.r * SH / max(W, H) / 2.4;

    if (s.join < 1) fresh = false;
    const joined = s.join > 0, seam = st.seam ?? .6;
    if (ev && ev.on) event(s, dt);
    else if (joined ? s.join < 1 : s.burst > .06 || s.fk > 0) {
      view.wholeOn = false; view.list = BIG;
      const u0 = seg(s.burst, .06, 1), uj = .5 * (1 - seg(s.join, 0, .94)), ud = joined ? uj : u0;
      for (let i = 0; i < 7; i++) {
        const p = pieces[i], q = rank[i]; came[i] = s.fk >= 1 && abs(i - s.focus) < .16 ? came[i] || t : 0;
        if (s.fk >= 1) { stand(p, i, s); wind[i] = Math.round((p.z - plate.z) / TAU); }
        else {
          fly(p, i, plate, blast(B, joined ? .5 * (1 - smooth(seg(s.join, q * .03, .74 + q * .04))) : u0, st.r), false, joined ? 0 : smooth(seg(u0, 0, .2)));
          if (!joined) { orbit(spare, i, s); if (s.orb <= 0) windO[i] = Math.round((spare.z - p.z) / TAU); else toward(p, spare, smooth(seg(s.orb, q * .05, .7 + q * .05)), windO[i]); }
          stand(spare, i, s); if (s.fk <= 0) wind[i] = Math.round((spare.z - p.z) / TAU);
          else if (abs(i - s.focus) < .5) { const k = seg(s.fk, .22, 1); toward(p, spare, smooth(k), wind[i]); p.s *= 1 - .30 * sin(k * PI); }     // первый бог выходит вперёд по оси
          else toward(p, spare, smooth(seg(s.fk, q * .04, .52 + q * .05)), wind[i]);                                                      // остальные раньше уходят на овал
        }
        qaxis(qa, 0, 0, 1, p.z); qmul(p.q, p.q, qa); qmat(p.m, p.q);
      }
      const calm = max(s.fk, .75 * s.orb);                               // после взрыва мелочь редеет
      blast(blastB, ud, st.r); view.chips = s.fk < .62; view.fade = smooth(seg(s.fk, 0, .6)); view.apart = smooth(seg(ud, 0, .16));
      view.dust = smooth(seg(ud, 0, .05)) * lerp(1, .45, seg(ud, .3, 1)) * (1 - .3 * calm);
      view.near = joined ? smooth(seg(s.join, .7, 1)) : 1 - seg(u0, 0, .1);
      if (joined) view.hair = lerp(1, seam, seg(s.join, .9, 1)); view.chip = joined ? 1 - seg(s.join, .90, .995) : lerp(.45, 1, seg(u0, 0, .06));
    } else if (joined) { front[2] = 9; front[3] = fresh ? 0 : seam; }
    else if (s.burst > 0) { front[2] = seg(s.burst, 0, .05) * 1.25; front[3] = view.gap = 1; view.wholeChip = seg(s.burst, .04, .06) * .45; }
    else if (s.tease > 0 && s.tease < 1.1) {                              // приглашение: одна трещинка от края вспыхнула и погасла
      const j = Math.floor(s.nth || 0) % 7, p = polar(theta(j, .97), .97); front[0] = p[0]; front[1] = p[1]; front[2] = .05 + .62 * (1 - exp(-s.tease * 13)); front[3] = 1.6 * (1 - smooth(seg(s.tease, .30, 1.1)));
    }
    surface.draw(s);
  }
  // Пока тарелка цела, она крутится; разбитая не крутится, иначе осколки поплывут через строку
  function plateTurn(s) {
    const spin = s.spin || 0; if (turn === null) spun = turn = spin;
    const hold = s.join > 0 ? 0 : s.fk > 0 ? 1 : smooth(seg(s.burst, .05, .18)), to = turn + (spin - spun) * (1 - hold); spun = spin;
    if (hold < .01 || !placed) { shift = Math.round(to / STEP); placed = true; }
    return to;
  }

  // Бросок по касанию и падение новой тарелки
  function event(s, dt) {
    if (s.rush) dt *= 4.6;                                                                     // человек уже листает: тарелка ложится сразу
    ev.t += dt; const r = s.r;
    if ((s.burst > .004 || s.fk > 0 || (s.join > 0 && s.join < 1)) ) { ev = null; draw({ ...s, dt: 0 }); return; }
    if (ev.kind === 'drop' && ev.breaks && ev.t >= LAND) { ev = { kind: 'smash', on: true, t: ev.t - LAND, s: 0, x: .22, y: -.30, base: pose() }; knock('break'); }
    const T = ev.t, once = (n, kind) => { if (!(ev.done >= n)) { ev.done = n; knock(kind); } };
    if (ev.kind === 'smash') {
      const crack = seg(T, 0, .11);
      apply(imp, plate.m, ev.x, ev.y, 0);
      if (T < .12) { front[0] = ev.x; front[1] = ev.y; front[2] = crack * 2.3; front[3] = 1; view.cross = view.gap = 1; view.wholeChip = .3 * crack; plate.t[2] -= sin(crack * PI) * r * .03; return; }
      const speed = lerp(1, .13, smooth(seg(T, .20, .36))) + 1.35 * smooth(seg(T, .92, 1.35)); ev.s += dt * speed;
      const q = ev.s, e = (1 - exp(-1.3 * q)) / 1.3;
      B[0] = r * 1.45 * e; B[1] = r * 1.9 * e; B[2] = r * 5.2 * q * q; B[3] = 2.9 * q;
      view.wholeOn = false;
      if (T < 2.3) { view.list = WILD; view.chips = true; view.apart = smooth(seg(q, 0, .16)); view.dust = seg(q, 0, .03) * (1 - seg(T, .5, 1.7)); for (const i of WILD) { const p = pieces[i]; fly(p, i, plate, B, true); p.on &&= p.t[1] < H + r * 1.2; qmat(p.m, p.q); } blastB.set(B); view.from = ev.base; ev.base.m.set(plate.m); ev.base.t.set(plate.t); ev.base.s = plate.s; }
      view.near = 1 - seg(q, 0, .1);
      if (T > 1.35) { view.wholeOn = true; fresh = true; fall(T - 1.35, r, s); if (T > 1.35 + LAND) once(1, 'land'); if (T > 3.2) ev = null; }
    } else { if (T < 0) { view.wholeOn = false; return; } fall(T, r, s); if (T > LAND) once(1, 'land'); if (T > 1.8) ev = null; }
  }
  // Тарелка падает сверху кадра на глину и ложится: сначала вес, потом короткое качание
  function fall(T, r, s) {
    const k = min(1, T / LAND), h = 1 - k * k, after = max(0, T - LAND), high = r * 1.5, y0 = H / 2 - H / 2 * (D - high) / D - r * 1.06;   // y0: ровно за верхним краем кадра
    plate.t[1] = s.y - h * max(r * .8, s.y - y0); plate.t[2] = h * high + (s.lift || 0) * r;
    const a = h * .85 + .085 * exp(-6.5 * after) * sin(after * 23), b = h * .25 - .06 * exp(-6 * after) * sin(after * 27);
    qaxis(qa, 1, 0, 0, a); qaxis(qb, 0, 1, 0, b); qmul(qc, qa, qb); qmul(qa, qc, plate.q); qaxis(qb, 0, 0, 1, h * 1.5); qmul(plate.q, qa, qb); qmat(plate.m, plate.q);
    view.soft = (.10 + max(0, plate.t[2]) / r * .12) * r * SH / max(W, H) / 2.4;
    if (after > 0 && after < .8) { view.ring = true; view.dust = (1 - after / .8) * .8; view.from = plate; const e = 1 - exp(-after * 5); ringB[0] = r * .42 * e; ringB[1] = r * .25 * e; }
  }

  // Луч из глаза через палец до плоскости тарелки
  function local(px, py) {
    if (!last) return null;
    const m = plate.m, zc = EDGE * .8, nx = m[6], ny = m[7], nz = m[8], ex = W / 2 - plate.t[0], ey = plate.t[1] - H / 2, ez = D - plate.t[2], dx = px - W / 2, dy = H / 2 - py, dz = -D;
    const dn = dx * nx + dy * ny + dz * nz; if (abs(dn) < 1e-4) return null;
    const k = (zc * plate.s - (ex * nx + ey * ny + ez * nz)) / dn, x = (ex + dx * k) / plate.s, y = (ey + dy * k) / plate.s, z = (ez + dz * k) / plate.s;
    return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z];
  }
  const free = () => last && last.burst < .02 && last.fk === 0 && (last.join === 0 || last.join > .97) && (!ev || ev.on && (ev.kind === 'smash' ? ev.t > 2.05 : ev.t > .7));
  function hit(px, py) { const p = free() && local(px, py); return !!p && hypot(p[0], p[1]) < 1.03; }

  // Медленные кадры: рисуем чуть мельче. Если не помогло (экран сам держит 30 кадров), возвращаем чёткость и больше не трогаем
  let pace = .0167, frames = 0, before = 0, settled = !adaptive;
  function tune(dt) {
    if (settled || dt <= 0) return;
    pace = lerp(pace, dt, .05); frames++;
    if (before && frames > 50) { if (pace > before * .87) { quality = min(1, quality / .82); apply2(); settled = true; } before = 0; frames = 0; }
    else if (!before && frames > 50 && pace > .0225 && quality > .6) { before = pace; quality *= .82; frames = 0; apply2(); }
  }
  function apply2() { surface.size(want[0], want[1], want[2] * quality); }

  let audio = null;
  return {
    size(w, h, dpr) { want = [w, h, dpr]; W = w; H = h; D = hypot(w, h); proj = M4.screen(w, h, D); eye = new Float32Array([w / 2, h / 2, D]); apply2(); },
    draw, hit,
    smash(px, py) { if (!hit(px, py)) return false; const p = local(px, py); ev = { kind: 'smash', on: true, t: 0, s: 0, x: p[0], y: p[1], base: pose() }; knock('break'); return true; },
    drop(delay = 0, breaks = false) { warm = breaks; ev = { kind: 'drop', on: true, t: -delay, breaks }; },
    get busy() { return !!ev; },
    get down() { return !ev || (ev.kind === 'drop' ? !ev.breaks && ev.t >= LAND : ev.t >= 1.35 + LAND); },
    stop() { ev = null; },                                              // прервать бросок
    crash() {
      try {
        audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
        const A = audio;
        const t0 = A.currentTime + .01, R = Math.random, out = A.createGain();
        out.gain.value = .58; out.connect(A.destination);
        const noise = A.createBuffer(1, A.sampleRate, A.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
        const hiss = (t, dur, gain, f, q = .8, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(out); s.start(t, R() * .4, dur + .02); };
        const ring = (t, f, dur, gain) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .0012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); };
        hiss(t0, .05, 1.5, 2600, .4); hiss(t0, .14, 1.5, 620, .6); hiss(t0 + .003, .34, .8, 5200, .5);           // удар
        [310, 545, 910, 1480, 2130, 2890, 3760, 4980, 6350].forEach((f, i) => ring(t0, f * (.97 + R() * .06), .05 + .09 * R() + (i < 2 ? .03 : 0), .17 / (1 + i * .3)));   // звон
        for (let i = 0; i < 13; i++) {                                                                              // осколки: каждый подпрыгивает всё чаще и тише
          let t = t0 + .07 + R() ** 1.3 * .42, step = .09 + R() * .13, v = .085 + R() * .075; const f = 2300 + R() ** 1.4 * 5200, k = 1.42 + R() * .3;
          for (let n = 0; n < 5 && v > .008; n++) { ring(t, f, .03 + R() * .05, v); ring(t, f * k, .02 + R() * .03, v * .6); hiss(t, .012, v * 1.5, f * 1.2, 1.2); t += step; step *= .6; v *= .52; }
        }
        for (let i = 0; i < 26; i++) hiss(t0 + .05 + R() ** 1.8 * 1.05, .008 + R() * .014, .05 * R(), 6500 + R() * 4500, 3);   // крошка
      } catch { /* звука может не быть */ }
    },
  };
}
