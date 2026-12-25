// Тяжёлые расчёты для сцены: складки занавеса, микрофон, шум. Идут в отдельном потоке, чтобы страница не замирала.
// Тот же файл годится и без потока: stage.js тогда вызывает prepare() сам.
export const FOLDS = 21, PER = 24, ROWS = 40;     // складок в половине, столбцов на складку, рядов по высоте
export const COLS = FOLDS * PER + 1;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- шум ---------- */
export const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const q5 = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, s, px = 0, py = 0) {          // -1…1; px, py: период для бесшовной текстуры
  const xi = Math.floor(x), yi = Math.floor(y), u = q5(x - xi), v = q5(y - yi);
  const wx = n => (px ? ((n % px) + px) % px : n), wy = n => (py ? ((n % py) + py) % py : n);
  const a = hash(wx(xi), wy(yi), s), b = hash(wx(xi + 1), wy(yi), s), c = hash(wx(xi), wy(yi + 1), s), d = hash(wx(xi + 1), wy(yi + 1), s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

// r: ворс (мелкий), g: облака, b: вертикальные штрихи, a: крупная рябь для дымки
function noiseData() {
  const n = 256, data = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const k = 1 / n;
    let cl = 0, hz = 0;
    for (let o = 0, f = 4, a = .55; o < 4; o++, f *= 2, a *= .5) { cl += a * noise(x * k * f, y * k * f, 11 + o, f, f); }
    for (let o = 0, f = 2, a = .6; o < 3; o++, f *= 2, a *= .5) { hz += a * noise(x * k * f, y * k * f, 31 + o, f, f); }
    data[i] = 128 + 127 * clamp(.6 * noise(x * .5, y * .5, 3, 128, 128) + .5 * (hash(x, y, 5) * 2 - 1), -1, 1);
    data[i + 1] = 128 + 127 * clamp(cl * 1.25, -1, 1);
    data[i + 2] = 128 + 127 * clamp(.62 * noise(x * k * 64, y * k * 8, 7, 64, 8) + .5 * noise(x * k * 128, y * k * 4, 8, 128, 4), -1, 1);
    data[i + 3] = 128 + 127 * clamp(hz * 1.2, -1, 1);
  }
  return data;
}

/* ---------- складки ----------
   Половина занавеса считается один раз: форма складок, наклоны и то, насколько соседние складки
   закрывают точку слева и справа (из этого получаются честные тени в глубине).
   Единица по ширине: одна средняя складка. */
function bakeCloth(seed) {
  const N = COLS * (ROWS + 1), X = new Float32Array(N), Z = new Float32Array(N), out = new Float32Array(N * 10), P2 = Math.PI * 2;
  const n1 = (x, s) => noise(x, .5, seed + s), n2 = (x, y, s) => noise(x, y, seed + s);
  for (let i = 0; i < COLS; i++) {
    const s = i / PER;
    const warp = .62 * n1(s * .43, 1) + .2 * n1(s * 1.1, 2), skew = .15 * n1(s * .8 + 3, 3);
    for (let j = 0; j <= ROWS; j++) {
      const v = j / ROWS, k = i * (ROWS + 1) + j;
      const ph = s + warp + .5 * n2(s * .2, v * .8 + 5, 4) * (v - .1) + .17 * n2(s * .6, v * 1.9, 5);
      let A = .95 + .55 * n2(s * .55, v * .9, 6);
      A *= mix(.72, 1, step(0, .35, v)) * mix(1, 1.12, step(.8, 1, v));
      const merge = clamp(.15 + .9 * n2(s * .3, v * 1.1 + 9, 7)) * step(.05, .7, v);      // книзу складки сливаются по две
      const small = clamp(.2 + .9 * n2(s * .7, v * 1.3, 8)) * mix(1, .45, v);             // мелкие складки между крупными
      const c1 = Math.cos(P2 * ph), s2 = Math.sin(2 * P2 * ph);
      let z = A * (c1 * (1 - .3 * merge) + .62 * merge * Math.cos(Math.PI * ph + 1.1) + .26 * small * Math.cos(P2 * 2.35 * ph + 2 * n1(s * .5, 9)) + .1 * Math.cos(P2 * 4.7 * ph + 5 * n2(s * .4, v * 1.5, 12)) * (.5 + .5 * n2(s * 1.1, v * 2, 13)));
      z += .05 * n2(s * 2.6, v * 7, 10) * A;                                             // лёгкая неровность вдоль складки
      const edge = step(1.45, .75, s), pe = P2 * (s - .5 - .1 * n1(v * 2.2, 14)) / 1.12;     // передняя складка: круглый валик, край подвёрнут назад
      Z[k] = mix(z, 1.08 * Math.cos(pe) - .1 * (1 - v) + .13 * Math.cos(pe * 3.1 + 1.5 * n1(v * 1.6, 15)) * (1 - step(0, .16, .5 - s) * .5), edge);
      X[k] = mix(.058 * A * s2 + skew * A * c1, .075 * Math.sin(2 * pe), edge);
    }
  }
  for (let i = 0; i < COLS; i++) for (let j = 0; j <= ROWS; j++) {
    const k = i * (ROWS + 1) + j, R = ROWS + 1, o = k * 10;
    const l = i ? k - R : k, r = i < COLS - 1 ? k + R : k, u = j ? k - 1 : k, d = j < ROWS ? k + 1 : k;
    const ds = (r - l) / R / PER, dv = (d - u) / ROWS, x0 = i / PER + X[k], z0 = Z[k] * .3;
    let hl = 0, hr = 0;
    for (let q = 2; q <= 40; q += 2) {
      let m = i - q;
      if (m >= 0) { const e = m * R + j, dx = x0 - (m / PER + X[e]); if (dx > .02) hl = Math.max(hl, (Z[e] * .3 - z0) / dx); }
      m = i + q;
      if (m < COLS) { const e = m * R + j, dx = m / PER + X[e] - x0; if (dx > .02) hr = Math.max(hr, (Z[e] * .3 - z0) / dx); }
    }
    out[o] = i / PER; out[o + 1] = j / ROWS; out[o + 2] = X[k]; out[o + 3] = Z[k];
    out[o + 4] = (X[r] - X[l]) / ds; out[o + 5] = (Z[r] - Z[l]) / ds; out[o + 6] = (X[d] - X[u]) / dv; out[o + 7] = (Z[d] - Z[u]) / dv;
    out[o + 8] = Math.min(hl, 9); out[o + 9] = Math.min(hr, 9);
  }
  return out;
}
function clothIndex() {
  const idx = new Uint16Array((COLS - 1) * ROWS * 6), R = ROWS + 1;
  for (let i = 0, k = 0; i < COLS - 1; i++) for (let j = 0; j < ROWS; j++) {
    const a = i * R + j, b = a + R;
    idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1;
  }
  return idx;
}

/* ---------- микрофон ----------
   Высота всей фигуры 1, начало координат там, где стойка касается пола, y вверх, z к зрителю.
   Вершина: место, нормаль, материал (0 хром, 1 тёмный металл), затенение. */
function bakeMic() {
  const v = [], idx = [], far = [];                 // far: рядов вдвое меньше, для общих планов
  const grid = (nu, nv, pos, info, pole) => {
    const base = v.length / 8, e = 1e-3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, w = j / nv, p = pos(u, w);
      const first = u < .5, a = first ? pos(u + e, w) : p, b = first ? p : pos(u - e, w), c = pos(u, w + e), d = p;
      let nx = (a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]), ny = (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]), nz = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]);
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) { nx = Math.sign(u - .5); ny = 0; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      if (pole) {                                    // у полюса сетка вырождается: там поверхность считается плоской
        const flat = 1 - step(.012, .055, Math.min(u, 1 - u)), q = pole(first ? -1 : 1), e = nx * q[0] + ny * q[1] + nz * q[2] < 0 ? -1 : 1;
        if (flat > 0) { const x = mix(nx, q[0] * e, flat), y = mix(ny, q[1] * e, flat), z = mix(nz, q[2] * e, flat), m = Math.hypot(x, y, z) || 1; nx = x / m; ny = y / m; nz = z / m; }
      }
      const m = info(u, w);
      v.push(p[0], p[1], p[2], nx, ny, nz, m[0], m[1]);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j += 2) { const a = base + i * (nv + 1) + j, b = a + nv + 1; far.push(a, b, a + 2, a + 2, b, b + 2); }
  };
  // тело вращения: [радиус, высота]; острые углы остаются острыми
  const lathe = (pts, seg, mat, ao = () => 1, place = p => p) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [r0, y0] = pts[k], [r1, y1] = pts[k + 1];
      const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
      const me = dir(pts[k], pts[k + 1]), pr = k ? dir(pts[k - 1], pts[k]) : me, nx = k < pts.length - 2 ? dir(pts[k + 1], pts[k + 2]) : me;
      const soft = (a, b) => (a[0] * b[0] + a[1] * b[1] > .72 ? [a[0] + b[0], a[1] + b[1]] : a), n0 = soft(me, pr), n1 = soft(me, nx), base = v.length / 8;
      for (let i = 0; i <= seg; i++) for (const [r, y, n] of [[r0, y0, n0], [r1, y1, n1]]) {
        const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(n[0], n[1]) || 1;
        const p = place([r * s, y, r * c]), q = place([n[0] / l * s, n[1] / l, n[0] / l * c], true);
        v.push(p[0], p[1], p[2], q[0], q[1], q[2], mat, ao(y));
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; for (const l of [idx, far]) l.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  };
  // голова: выпуклый корпус с рёбрами, которые идут вперёд, через верх и назад
  const cy = .902, tilt = -.2, yaw = -.5, ct = Math.cos(tilt), st = Math.sin(tilt), cw = Math.cos(yaw), sw = Math.sin(yaw);
  const turn = (p, dir) => {
    let [x, y, z] = p; if (!dir) y -= .82;
    [y, z] = [y * ct - z * st, y * st + z * ct];
    [x, z] = [x * cw + z * sw, -x * sw + z * cw];
    return [x, dir ? y : y + .82, z];
  };
  const sp = (c, n) => Math.sign(c) * Math.abs(c) ** (2 / n);
  const A = .061, B = .092, D = .05, SLOTS = 7;
  const across = u => Math.sin((u - .5) * Math.PI), round = X => (1 - Math.abs(X) ** 3.1) ** (1 / 2.5);
  // ряды точек идут по кромкам пояса и прорезей, иначе на крупном плане кромки рвутся; [высота, сколько рядов до неё]
  const RINGS = [[-.065, 40], [-.105, 4], [-.14, 4], [-.3, 6], [-.335, 4], [-.375, 4], [-.62, 14], [-.88, 12], [-1, 6]], ROWS2 = RINGS.reduce((a, k) => a + k[1], 0);
  const angle = (y, r) => { const x = Math.min(40, Math.abs(y) / Math.max(r, 1e-3)), q = x < .8 ? x : .8 + .2 * (1 - Math.exp((.8 - x) / .2)); return Math.sign(y) * Math.asin(Math.min(1, q ** 1.175)); };
  const around = (u, w) => {                                                                  // угол по окружности: спереди вниз, сзади вверх
    const back = w > .5, n = (back ? 1 - w : w) * 2 * ROWS2, r = round(across(u));
    let a = Math.PI / 2, at = 0;
    for (const [y, k] of RINGS) { const b = y > -1 ? angle(y, r) : -Math.PI / 2; if (n <= at + k || y === -1) { a += (b - a) * (n - at) / k; break; } a = b; at += k; }
    return back ? Math.PI - a : a;
  };
  const level = (u, w) => round(across(u)) * sp(Math.sin(around(u, w)), 2.35);                // высота точки на корпусе, -1…1
  const slot = (u, w) => {
    const X = across(u), y = level(u, w), t = (X * .5 + .5) * SLOTS;
    const f = Math.abs(t - Math.floor(t) - .5), cut = step(.37, .2, f) * step(1, .86, Math.abs(X));
    return cut * step(.09, .15, Math.abs(y + .22)) * step(-.88, -.56, y);
  };
  const belt = (u, w) => { const y = level(u, w), r = round(across(u)); return (step(.12, .085, Math.abs(y + .22)) * .05 + step(-.74, -.82, y) * .03) * Math.min(1, 1 / Math.max(r, .4)) * step(.36, .62, r); };
  grid(SLOTS * 20, ROWS2 * 2, (u, w) => {
    const X = across(u), th = around(u, w), sy = Math.sin(th), cz = Math.cos(th), b = belt(u, w);
    const r = round(X), g = r * (1 - .13 * slot(u, w) + b), taper = 1 - .2 * step(.1, -1, r * sy);
    return turn([A * X * taper * (1 + b * .9), cy + B * g * sp(sy, 2.35), D * g * sp(cz, 2.5) * taper]);
  }, (u, w) => [0, 1 - .93 * slot(u, w)], side => turn([side, 0, 0], true));
  // под головой: воротник, наклонённый вместе с ней, под ним шар шарнира, ниже шея
  lathe([[.0345, .8225], [.0325, .8145], [.0285, .8105], [.0262, .8095], [.0262, .8045], [.0235, .802], [.014, .8015]].reverse(), 40, 0, () => 1, turn);
  lathe(Array.from({ length: 13 }, (_, i) => { const a = -1.15 + i / 12 * 2.3; return [.0182 * Math.cos(a), .797 + .0182 * Math.sin(a)]; }), 32, 0);
  lathe([[0, .7835], [.0125, .7835], [.0165, .781], [.019, .778], [.019, .768], [.0165, .766], [.0125, .762], [.0125, .742], [.0155, .74], [.0155, .722], [.0125, .719], [.0082, .716]].reverse(), 28, 0);
  // стойка: тонкая труба, зажим, толстая труба
  lathe([[.0105, .03], [.0105, .4], [.0165, .403], [.018, .407], [.018, .452], [.0165, .456], [.0135, .458], [.0135, .468], [.0118, .47], [.0072, .471], [.0072, .72]], 22, 0, y => (y < .06 ? mix(.45, 1, (y - .03) / .03) : 1));
  // винт зажима
  lathe([[0, .0335], [.0085, .0335], [.0095, .0325], [.0095, .0225], [.006, .0215], [.006, .012]].reverse(), 14, 0, () => 1, (p, d) => (d ? [p[1], p[2], p[0]] : [p[1], .43 + p[2], p[0]]));
  // основание: тяжёлый литой диск
  lathe([[.122, 0], [.1245, .002], [.1245, .0085], [.1225, .0108], [.108, .0135], [.07, .0175], [.034, .0215], [.021, .0245], [.0175, .028], [.0175, .034], [.0155, .036], [.0105, .0362]], 72, 1);
  return { v: new Float32Array(v), idx: new Uint16Array(idx), far: new Uint16Array(far) };   // вершин меньше 65 536
}

/* ---------- всё вместе ---------- */
export function prepare() {
  const mic = bakeMic();
  return { left: bakeCloth(101), right: bakeCloth(577), idx: clothIndex(), mic: mic.v, micIdx: mic.idx, micFar: mic.far, noise: noiseData() };
}
if (typeof document === 'undefined') { const r = prepare(); postMessage(r, Object.values(r).map(a => a.buffer)); }
