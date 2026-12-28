// План города: где стоят дома, деревья, фонари и откуда выезжают друзья. Одинаковый при каждом открытии.
// Первая линия домов, фонари и перекрёстки сняты с двух картинок города. x вправо, z от нас к горам (отрицательный), проспект идёт по x = 0 к дому 40×40.

const HOME = { z: -100, d: 5 };                                        // дом, куда все едут: середина и глубина, форма в house.js
export const FRONT = HOME.z + HOME.d / 2;                             // его фасад
export const END = -90.2;                                             // здесь проспект упирается в поперечную улицу
export const CROSS = [-29.5, -52.5, -72];                             // улицы поперёк проспекта
export const ALONG = [24, 50, 78];                                    // улицы вдоль проспекта, по обе стороны
const mid = (v, a, b) => Math.min(b, Math.max(a, v));
export const scale = z => 1 - .43 * mid((-z - 25) / 60, 0, 1);        // к площади всё становится мельче, как на картинках: перспектива с запасом
export const half = z => 2.9 * scale(z);                              // от середины проспекта до бордюра
const street = z => 1.55 * scale(z);

const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Стены: 0 и 1 девять этажей, 2 и 3 пять этажей; торцы: 0 гладкий, 1 с узором, 2 с узором пониже
// x, z: середина; w по x, d по z
const FIRST = [
  { x: -7.35, z: -10.6, w: 2.6, d: 34, h: 3.5, wall: 2, end: 0, u: .17 },            // слева вдоль проспекта, длинный пятиэтажный
  { x: 6.25, z: -2.12, w: 3, d: 17.04, h: 6.265, wall: 1, end: 0, u: 0, hat: [{ x: 5.93, z: -7.55, w: .86, d: .93, h: 6.62, y: 6.265, s: .4 }] },      // справа, девять этажей, на крыше будка со снимка
  { x: 6.0, z: -15.5, w: 2.7, d: 9.4, h: 3.5, wall: 3, end: 0, u: .3 },
  { x: -12.15, z: -37.2, w: 10.5, d: 2.4, h: 4.7, wall: 0, end: 0, u: .1 },          // девять этажей лицом к нам
  { x: -6.6, z: -46.6, w: 1.85, d: 5, h: 2.5, wall: 2, end: 2, u: .4 },
  { x: 7.8, z: -45.9, w: 2.45, d: 7.4, h: 4.7, wall: 1, end: 1, u: .5 },             // с узором на торце
  { x: -7.3, z: -61.6, w: 2.3, d: 11, h: 4.3, wall: 0, end: 1, u: .7 },
  { x: 6.4, z: -60.4, w: 2.1, d: 8.6, h: 2.35, wall: 2, end: 2, u: .2 },
  { x: -5.55, z: -78.6, w: 1.9, d: 7.6, h: 2.1, wall: 3, end: 2, u: .1 },
  { x: 5.6, z: -79.2, w: 1.95, d: 8.4, h: 3.7, wall: 1, end: 1, u: .35 },
  { x: -6.05, z: -89.1, w: 2.4, d: 5.6, h: 4.5, wall: 0, end: 1, u: 0 },             // высокий слева от площади
  { x: 7.4, z: -98.2, w: 2.6, d: 7, h: 1.35, wall: 3, end: 0, u: .6, low: 1 },
];
export const FRONTS = FIRST.slice(0, 6).map(h => [h.x - h.w / 2, h.z - h.d / 2, h.x + h.w / 2, h.z + h.d / 2, h.h]);      // эти дома на снимке закрывают собой то, что за ними
// Друзья: x, y, z окна; street: по какой улице выезжают; lane: своя полоса на проспекте; дом стоит за окном
export const friends = [
  { x: -8.4, y: 2.5, z: -36.0, street: -29.5, lane: -.24, from: -8.4 },
  { x: 9.2, y: 1.7, z: -36.9, street: -29.5, lane: .24, from: 9.2 },
  { x: -9.4, y: 2.9, z: -58.4, street: -52.5, lane: -.45, from: -9.4 },
  { x: 9.6, y: 1.5, z: -58.8, street: -52.5, lane: .45, from: 9.6 },
  { x: -8.2, y: 1.9, z: -76.4, street: -72, lane: -.66, from: -8.2 },
  { x: 8.6, y: 1.4, z: -76.8, street: -72, lane: .66, from: 8.6 },
].map(f => ({ ...f, path: [[f.from, f.z + .9], [f.from, f.street], [f.lane, f.street], [f.lane, END + .4], [f.lane * .55, FRONT + 1.3], [f.lane * .55, FRONT + .25]] }));
const THEIRS = [                                                       // дома друзей, кроме первого: тот уже стоит у проспекта
  { x: 12.6, z: -38.0, w: 8.4, d: 2.2, h: 2.9, wall: 3, end: 0, u: .25 },
  { x: -13.4, z: -59.5, w: 9.6, d: 2.2, h: 4.4, wall: 1, end: 0, u: .4 },
  { x: 12.8, z: -59.8, w: 9.2, d: 2, h: 2.4, wall: 2, end: 0, u: .55 },
  { x: -11.4, z: -77.4, w: 8, d: 1.9, h: 3.6, wall: 0, end: 0, u: .3 },
  { x: 11.8, z: -77.8, w: 7.6, d: 1.8, h: 2.05, wall: 3, end: 0, u: .8 },
];

export function plan() {
  const r = rnd(4040), R = (a, b) => a + (b - a) * r(), pick = a => a[Math.floor(r() * a.length)];
  const houses = [], tops = [], trees = [], avenue = [], lamps = [], cars = [], parked = [];
  // Где дому стоять нельзя: улицы, площадь, уже занятые места и дорожки друзей
  const taken = [];
  const free = (x, z, w, d, gap = .5) => {
    const x0 = x - w / 2 - gap, x1 = x + w / 2 + gap, z0 = z - d / 2 - gap, z1 = z + d / 2 + gap;
    if (z0 < -88 && z1 > FRONT - 22 && x0 < 17 && x1 > -17) return false;
    if (CROSS.some(c => z1 > c - street(c) - .9 && z0 < c + street(c) + .9)) return false;
    if (ALONG.some(a => [-a, a].some(v => x1 > v - 2 && x0 < v + 2))) return false;
    if (friends.some(f => x1 > f.from - .6 && x0 < f.from + .6 && z0 < f.street && z1 > f.z)) return false;
    return !taken.some(t => x1 > t[0] && x0 < t[2] && z1 > t[1] && z0 < t[3]);
  };
  const add = h => {
    const s = r(); houses.push({ s, y: 0, ...h }); taken.push([h.x - h.w / 2, h.z - h.d / 2, h.x + h.w / 2, h.z + h.d / 2]);
    const long = Math.max(h.w, h.d), k = h.h / (h.low ? 2.1 : h.wall < 2 ? 9.6 : 5.4), n = h.low ? 1 : Math.max(1, Math.round(long / (6.4 * k)));      // k: высота этажа
    const put = h.hat ? () => {} : v => tops.push(v); if (h.hat) tops.push(...h.hat);
    for (let i = 0; i < n; i++) {
      const q = (i + .5) / n - .5 + R(-.03, .03), side = R(-.16, .16), big = h.wall < 2 && !h.low; const a = (big ? 1.5 : 1.15) * k, b = (big ? 1.7 : 2.0) * k, along = h.d > h.w;
      put({ x: h.x + (along ? side * h.w : q * h.w), z: h.z + (along ? q * h.d : side * h.d), w: along ? a : b, d: along ? b : a, h: h.h + (big ? .95 : .5) * k, y: h.h, s: r() });
      if (r() < .8) { const q2 = q + .32 / n, v = (.42 + .3 * r()) * k; put({ x: h.x + (along ? -side * h.w : q2 * h.w), z: h.z + (along ? q2 * h.d : -side * h.d), w: v, d: v, h: h.h + .42 * k, y: h.h, s: r() }); }
    }
  };
  const tryAdd = h => free(h.x, h.z, h.w, h.d) && (add(h), true);
  FIRST.forEach(add); THEIRS.forEach(add);

  // Кварталы: ряды длинных домов, дома вокруг двора, башни, частные домики
  const rows = [10, ...CROSS, END, -110, -128, -146, -164, -182, -200, -218];
  for (let i = 0; i < rows.length - 1; i++) for (const side of [-1, 1]) for (let bx = 0; bx < 4; bx++) {
    const zc = (rows[i] + rows[i + 1]) / 2, S = scale(zc), fl = .62 * S, w0 = street(rows[i]) + .8, w1 = street(rows[i + 1]) + .8, z1 = rows[i] - w0, z0 = rows[i + 1] + w1;
    const x0 = bx ? ALONG[bx - 1] + 2 : (zc < -92 ? 1.6 : 5 * S), x1 = bx < 3 ? ALONG[bx] - 2 : 112, type = r(), X = k => side * (x0 + k), W = x1 - x0;
    const slab = (x, z, l, along, nine) => { const h = nine ? 9.6 * fl : 5.4 * fl, d = 2.6 * S; return tryAdd({ x, z, w: along ? d : l, d: along ? l : d, h, wall: nine ? pick([0, 0, 1]) : pick([2, 3]), end: r() < .35 ? (nine ? 1 : 2) : 0, u: r() }); };
    if (type < .46) {                                                  // ряды вдоль проспекта
      for (let k = 1.5 * S; k < W - 2; k += R(5.2, 6.6) * S) { let z = z0 + R(0, 1.5); const nine = r() < .42; while (z < z1 - 4 * S) { const l = Math.min(R(7, 14) * S, z1 - z); slab(X(k), z + l / 2, l - 1.1 * S, true, nine); z += l; } }
    } else if (type < .72) {                                           // двор: дома по краям, низкий посередине
      for (const z of [z0 + 1.4 * S, z1 - 1.4 * S]) { let k = 1 * S; while (k < W - 4 * S) { const l = Math.min(R(8, 14) * S, W - k); slab(X(k + l / 2), z, l - 1.2 * S, false, r() < .4); k += l; } }
      for (const k of [1.6 * S, W - 1.8 * S]) slab(X(k), zc, (z1 - z0) - 8.5 * S, true, r() < .4);
      tryAdd({ x: X(W * .5), z: zc, w: 7 * S, d: 3.2 * S, h: 2.1 * fl, wall: pick([2, 3]), end: 0, u: r(), low: 1 });
    } else if (type < .88 || zc > -90) {                               // башни
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) tryAdd({ x: X(3 * S + a * 6.2 * S + R(-.5, .5)), z: z0 + 2.4 * S + b * 6.6 * S + R(-.5, .5), w: 3.5 * S, d: 3.5 * S, h: 9.6 * fl * (r() < .3 ? 1.25 : 1), wall: pick([0, 1]), end: 9, u: r() });
    } else for (let a = 0; a < 7; a++) for (let b = 0; b < 6; b++) if (r() < .8) tryAdd({ x: X(1 + a * 2.7 * S + R(-.3, .3)), z: z0 + 1 + b * 2.6 * S + R(-.3, .3), w: R(1, 1.6) * S, d: R(1, 1.5) * S, h: R(.9, 1.4) * fl, wall: 3, end: 0, u: r(), low: 1 });
  }

  // Дальние кварталы: простые дома до самой дымки и огни между ними
  const sparks = [];
  for (let z = -232; z > -430; z -= 13) for (let x = -230 + R(0, 9); x < 230; x += R(5, 12)) { if (ALONG.some(a => Math.abs(Math.abs(x) - a) < 3) || r() < .16) continue; const nine = r() < .5, w = nine && r() < .4 ? 2.4 : R(4, 8); houses.push({ x, z: z + R(-3, 3), w, d: r() < .5 ? 1.7 : R(3, 7), h: (nine ? 9.6 : 5.4) * .36 * R(.95, 1.25), wall: nine ? pick([0, 1]) : pick([2, 3]), end: 9, u: r(), s: r(), y: 0, far: 1 }); }
  for (let i = 0; i < 1100; i++) { const k = r(), z = -70 - 370 * Math.sqrt(k), x = R(-1, 1) * (60 + 190 * k); if (Math.abs(x) < 7 && z > -110) continue; sparks.push([x, R(.25, 2.6), z, R(.5, 1), r()]); }

  // Деревья: вдоль проспекта в два ряда, во дворах, в парке за домом
  const dry = (x, z, m = .55) => !taken.some(t => x > t[0] - m && x < t[2] + m && z > t[1] - m && z < t[3] + m) && !CROSS.some(c => Math.abs(z - c) < street(c) + .5) && !ALONG.some(a => Math.abs(Math.abs(x) - a) < 1.9) && Math.abs(z - END) > 1.9 && !friends.some(f => Math.abs(x - f.from) < .8 && z > f.z && z < f.street);
  const SEEN = [[-4.1, -9.6, 2.9], [-3.97, -11.9, 2.3], [-5.2, -23.5, 1.8], [-4.4, -15.4, 2.2], [-4.3, -20.6, 2.0], [3.95, -15.3, 1.95], [4.0, -9.8, 2.1], [4.1, -18.8, 2.1], [4.0, -22.6, 2.0], [-2.52, -85.0, .95], [-2.41, -87.0, .95], [2.51, -86.9, 1.05], [2.45, -85.0, 1.15]];
  for (const t of SEEN) avenue.push([...t, r()]);
  for (let z = 14; z > -84; z -= 2.5 * scale(z)) for (const s of [-1, 1]) { const S = scale(z), x = s * (4.15 * S + R(-.12, .12)), tz = z + R(-.35, .35); if (tz < -8 && tz > -25) continue; if (dry(x, tz, .3)) avenue.push([x, tz, R(1.7, 2.35) * S, r()]); if (r() < .55 && dry(s * 4.95 * S, tz + 1.2, .3)) trees.push([s * (4.95 * S + R(-.15, .15)), tz + 1.2, R(1.5, 2.1) * S, r()]); }
  for (let i = 0; i < 2300; i++) { const z = R(-218, 6), k = r(), x = (r() < .5 ? -1 : 1) * (4.4 + (k * k * .55 + k * .45) * 104), S = scale(z); if (z < -88 && z > FRONT - 22 && Math.abs(x) < 9) continue; if (Math.abs(x) < 5.2 * S) continue; if (dry(x, z)) trees.push([x, z, R(1.25, 2.2) * S * (z < -120 ? 1.15 : 1), r()]); }
  for (let i = 0; i < 90; i++) trees.push([R(-15, 15), R(FRONT - 21, HOME.z - HOME.d / 2 - 1.2), R(1, 1.5), r()]);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) trees.push([s * R(6.4, 13), R(FRONT - 2, FRONT + 3.4), R(.9, 1.3), r()]);

  // Фонари вдоль проспекта: снимок задал первые и последние, между ними шаг ровный; во дворах редкие
  for (let z = 7.9; z > -85; z -= 6.55 * scale(z)) if (!CROSS.some(c => Math.abs(z - c) < street(c) + .2)) for (const s of [-1, 1]) lamps.push([s * 3.45 * scale(z), z, 1.95 * scale(z), 1, -s]);
  for (const s of [-1, 1]) lamps.push([s * 1.95, -86.35, 1.13, 1, -s]);
  const near = lamps.length;
  for (const c of CROSS) for (let x = 9; x < 100; x += 7.5) for (const s of [-1, 1]) lamps.push([s * x, c + 1.9 * scale(c) * (Math.round(x / 7.5) % 2 ? 1 : -1), 1.7 * scale(c), .8, 0]);
  for (const a of ALONG) for (let z = 8; z > -200; z -= 9) for (const s of [-1, 1]) lamps.push([s * (a - 1.9), z, 1.6 * scale(z), .7, 0]);
  for (let i = 0; i < 300; i++) { const x = R(-100, 100), z = R(-205, 4); if (Math.abs(x) > 6.5 && dry(x, z, .4) && !(z < -88 && z > FRONT - 20 && Math.abs(x) < 10)) lamps.push([x, z, 1.1 * scale(z), .5, 0]); }

  // Лампы у подъездов: со стороны двора, через равные промежутки
  const doors = [];
  for (const h of houses) { if (h.far || h.low || Math.abs(h.x) > 62 || h.z < -146) continue; const along = h.d > h.w, long = along ? h.d : h.w, S = scale(h.z), s = along ? (h.x < 0 ? -1 : 1) : (h.s < .5 ? 1 : -1), off = (along ? h.w : h.d) / 2 + .10 * S, n = Math.max(1, Math.round(long / (3.4 * S))); for (let i = 0; i < n; i++) { const k = ((i + .5) / n - .5) * long; doors.push([h.x + (along ? s * off : k), h.z + (along ? k : s * off), S, along ? s : 0, along ? 0 : s]); } }

  // Гирлянды: огоньки в кронах вдоль проспекта и нитки между столбами
  const bulbs = [];
  for (const [x, z, h] of avenue) for (let i = 0; i < 46; i++) { const y = Math.pow(r(), .8), a = r() * 6.283, q = Math.sqrt(r()) * (.10 + .24 * Math.sin(Math.min(1, y * 1.15) * 2.7)) * h; bulbs.push([x + Math.cos(a) * q, h * (.24 + .66 * y), z + Math.sin(a) * q, .85, r()]); }
  for (const s of [-1, 1]) { const row = lamps.slice(0, near).filter(l => Math.sign(l[0]) === s).sort((a, b) => b[1] - a[1]); for (let i = 1; i < row.length; i++) { const a = row[i - 1], b = row[i], l = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.round(l / .30); if (l > 9) continue; for (let k = 1; k < n; k++) { const t = k / n, y = (a[2] * (1 - t) + b[2] * t) * .93; bulbs.push([a[0] + (b[0] - a[0]) * t, y - .34 * a[2] * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t, 1, r()]); } } }

  // Машины. На проспекте x задан долей ширины; едут: начало, направление, длина пути, скорость, сдвиг
  const LANE = [.24, .52, .8];
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1; cars.push([s * pick(LANE), s > 0 ? 12 : END + 1, 0, -s, 12 - END - 1, R(2.2, 3.2), r()]); }
  for (const c of [...CROSS, END, -110, -128, -146]) for (let i = 0; i < 10; i++) { const s = r() < .5 ? 1 : -1; cars.push([-s * 74, c + s * .7 * scale(c), s, 0, 148, R(1.6, 2.6), r()]); }
  for (const a of [-50, -24, 24, 50]) for (let i = 0; i < 9; i++) { const s = r() < .5 ? 1 : -1; cars.push([a + s * .6, s > 0 ? 12 : -190, 0, -s, 202, R(1.6, 2.6), r()]); }
  for (const h of houses) {                                            // у домов стоят машины под снегом
    if (h.far || h.low || Math.abs(h.x) > 46 || h.z < -130) continue; const along = h.d > h.w, long = along ? h.d : h.w, S = scale(h.z);
    for (const s of [-1, 1]) { if (r() < .35) continue; const off = (along ? h.w : h.d) / 2 + 1.05 * S; for (let k = -long / 2 + 1; k < long / 2 - 1; k += .62 * S) { if (r() < .45) continue; const x = h.x + (along ? s * off : k), z = h.z + (along ? k : s * off); if (Math.abs(x) < half(z) + 2.2 * S || !dry(x, z, .25)) continue; parked.push([x, z, along ? 1 : 0, along ? 0 : 1, R(-.06, .06), S, r()]); } }
  }
  return { houses, tops, trees, avenue, lamps, near, doors, sparks, bulbs, cars, parked };
}

// Путь друга: точки по дуге на поворотах, с длиной от начала. На проспекте полоса сужается вместе с ним
export function route(path, round = 1.4, step = .5) {
  const pts = [path[0]], lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const way = path.flatMap((p, i) => { if (i !== 2) return i === 3 ? [[p[0] * half(p[1]), p[1]]] : [i > 3 ? [p[0] * half(END), p[1]] : p]; const o = []; for (let z = p[1]; z > END + 4; z -= 3) o.push([p[0] * half(z), z]); return o; });
  for (let i = 1; i < way.length - 1; i++) {
    const [a, b, c] = [way[i - 1], way[i], way[i + 1]], ra = Math.min(round, len(a, b) / 2), rc = Math.min(round, len(b, c) / 2), p = lerp(b, a, ra / len(a, b)), q = lerp(b, c, rc / len(b, c));
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(lerp(lerp(p, b, t), lerp(b, q, t), t)); }
  }
  pts.push(way.at(-1));
  const out = []; let s = 0;
  pts.forEach((p, i) => {
    if (i) { const a = pts[i - 1], l = len(a, p), n = Math.max(1, Math.ceil(l / step)); if (l < 1e-4) return; for (let k = 1; k <= n; k++) out.push([...lerp(a, p, k / n), s + l * k / n]); s += l; } else out.push([...p, 0]);
  });
  return { pts: out, length: s };
}
