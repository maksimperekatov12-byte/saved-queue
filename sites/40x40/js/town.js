// План города: где стоят дома, деревья, фонари и откуда выезжают друзья. Одинаковый при каждом открытии.
// Единица длины: 10 метров. x вправо, z от нас к горам (отрицательный), проспект идёт по x = 0 прямо к дому 40×40.

export const HOME = { x: 0, z: -100, w: 10.4, d: 5, h: 3.3 };         // дом, куда все едут
export const FRONT = HOME.z + HOME.d / 2;                             // его фасад
export const END = -90;                                               // здесь проспект упирается в площадь
export const AVE = 3.1;                                               // от середины проспекта до линии домов
const STEP_X = 24, STEP_Z = 18, STREET = 2;

const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Друзья. x, z: середина дома; y: высота окна; street: улица, по которой они выезжают на проспект (она ближе к нам, чем дом)
export const friends = [
  { x: -7.6, z: -24.2, y: 1.65, h: 2.7, street: -18, lane: -.34 },
  { x: 8.0, z: -30.6, y: .75, h: 1.5, street: -18, lane: .34 },
  { x: -8.4, z: -42.4, y: 1.95, h: 2.7, street: -36, lane: -.66 },
  { x: 7.4, z: -47.0, y: 1.35, h: 2.7, street: -36, lane: .66 },
  { x: -7.8, z: -61.0, y: 2.55, h: 3.6, street: -54, lane: -.98 },
  { x: 8.6, z: -66.4, y: 1.05, h: 1.5, street: -54, lane: .98 },
].map(f => ({ ...f, w: 6.4, d: 1.3, face: f.z + .65, path: [[f.x, f.z + .9], [f.x, f.street], [f.lane, f.street], [f.lane, END + .5], [f.lane * .55, FRONT + 1.2], [f.lane * .55, FRONT + .2]] }));

// Где чужим домам стоять нельзя: площадь, дома друзей и дорожки от них к улице
const busy = [[-17, FRONT - 21, 17, END + 1.4], ...friends.flatMap(f => [[f.x - f.w / 2 - .5, f.z - 1.3, f.x + f.w / 2 + .5, f.face + .8], [f.x - 1.5, f.face, f.x + 1.5, f.street]])];

export function plan() {
  const r = rnd(40404), R = (a, b) => a + (b - a) * r(), pick = a => a[Math.floor(r() * a.length)];
  const houses = [], trees = [], lamps = [], cars = [];
  // дом: x, z середина; w по x, d по z; h высота; kind 0 панельный с балконами, 1 башня, 2 низкий, 3 частный, 4 надстройка на крыше, 5 столб
  const add = (x, z, w, d, h, kind) => {
    houses.push({ x, z, w, d, h, kind, s: r() });
    if (kind < 2) { const n = Math.max(1, Math.round(Math.max(w, d) / 3.4)); for (let i = 0; i < n; i++) { const k = (i + .5) / n - .5; houses.push({ x: x + (w > d ? k * w : 0), z: z + (w > d ? 0 : k * d), w: .55, d: .55, h: h + .22, y: h, kind: 4, s: r() }); } }
  };
  const house = (x, z, w, d, h, kind) => { if (!busy.some(b => x + w / 2 > b[0] && x - w / 2 < b[2] && z + d / 2 > b[1] && z - d / 2 < b[3])) add(x, z, w, d, h, kind); };
  const slabs = (x, z0, z1, d, along) => {                            // линия домов вдоль улицы
    let z = z0;
    while (z < z1 - 3) { const l = Math.min(R(4.6, 8.2), z1 - z), h = pick([1.5, 1.5, 1.5, 2.7, 2.7, 3.6]); along ? house(z + l / 2, x, l - .9, d, h, 0) : house(x, z + l / 2, d, l - .9, h, 0); z += l; }
  };
  for (const f of friends) add(f.x, f.z, f.w, f.d, f.h, 0);

  for (let bz = 1; bz > -12; bz--) for (let side = -1; side <= 1; side += 2) for (let bx = 0; bx < 4; bx++) {
    const near = bx === 0 ? AVE : STEP_X * bx + STREET / 2, x0 = near, x1 = STEP_X * (bx + 1) - STREET / 2, z0 = STEP_Z * bz + STREET / 2, z1 = STEP_Z * (bz + 1) - STREET / 2;
    const W = x1 - x0, D = z1 - z0, X = k => side * (x0 + k), type = r();
    slabs(X(.75), z0, z1, 1.35, false);                               // первая линия вдоль улицы
    if (type < .42) { slabs(X(5.4), z0 + R(0, 2), z1, 1.25, false); slabs(X(10.2), z0, z1 - R(0, 2), 1.25, false); if (W > 17) slabs(X(15), z0 + 1, z1, 1.25, false); }
    else if (type < .68) {
      for (const zz of [z0 + .8, z1 - .8]) { let k = 3.6; while (k < W - 3) { const l = Math.min(R(4.4, 7.4), W - k); house(X(k + l / 2), zz, l - .9, 1.3, pick([1.5, 1.5, 2.7]), 0); k += l; } }
      house(X(W * .52), (z0 + z1) / 2, R(4, 6), R(2, 3), .9, 2);
    } else if (type < .84) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (r() < .86) house(X(5.4 + i * 5.2 + R(-.4, .4)), z0 + 2.4 + j * 5.2 + R(-.5, .5), R(2, 2.5), R(2, 2.5), R(3.4, 5.4), 1); }
    else for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (r() < .8) house(X(3.8 + i * 2.5 + R(-.3, .3)), z0 + 1 + j * 2.2 + R(-.3, .3), R(.8, 1.3), R(.8, 1.2), R(.4, .62), 3);
    for (let i = 0, n = type >= .84 ? 20 : 30; i < n; i++) { const tx = side * (x0 + R(2.2, W - .4)), tz = R(z0, z1); if (friends.some(f => Math.abs(tx - f.x) < 1.2 && tz > f.z && tz < f.street + 1)) continue; if (tz < END + 1 && tz > FRONT - 1 && Math.abs(tx) < 9) continue; trees.push([tx, tz, R(1.0, 1.75), r()]); }
    for (let z = z0; z < z1; z += 3) lamps.push([side * (STEP_X * (bx + 1) - .8), z + 1.4, .62, .7]);
    for (let k = 0; k < W; k += 4) lamps.push([X(k + 2), z0 - .35, .6, .62]);
  }
  // парк за домом и деревья по сторонам площади
  for (let i = 0; i < 120; i++) trees.push([R(-16, 16), R(FRONT - 21, HOME.z - HOME.d / 2 - 1.4), R(1.2, 1.9), r()]);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) trees.push([s * (7.6 + (i % 3) * 2.6 + R(-.3, .3)), FRONT + 1 + Math.floor(i / 3) * 2.1 + R(-.2, .2), R(1.3, 1.7), r()]);
  // деревья и фонари вдоль проспекта
  const avenue = [];
  for (let z = 14; z > END + 1.5; z -= 1.9) for (const s of [-1, 1]) { const m = ((z % STEP_Z) + STEP_Z) % STEP_Z; if (m < 1.4 || m > STEP_Z - 1.4) continue; avenue.push([s * (2.35 + R(-.05, .05)), z + R(-.2, .2), R(1.25, 1.55), r()]); }
  for (let z = 14; z > END + 2; z -= 5) for (const s of [-1, 1]) { lamps.push([s * 1.72, z, 1.05, 1]); houses.push({ x: s * 1.84, z, w: .035, d: .035, h: 1.08, kind: 5, s: .5 }, { x: s * 1.78, z, w: .16, d: .03, h: 1.09, y: 1.065, kind: 5, s: .5 }); }

  // машины: x, z начала; dx, dz направление; длина пути, скорость, сдвиг
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1; cars.push([s * pick([.36, .92]), s > 0 ? 14 : END + 1, 0, -s, 14 - END - 1, R(1.5, 2.1), r()]); }
  for (let k = 0; k > -9; k--) for (let i = 0; i < 11; i++) { const s = r() < .5 ? 1 : -1; cars.push([-s * 74, STEP_Z * k + s * .34, s, 0, 148, R(1.2, 2), r()]); }
  for (const k of [-2, -1, 1, 2]) for (let i = 0; i < 9; i++) { const s = r() < .5 ? 1 : -1; cars.push([STEP_X * k + s * .34, s > 0 ? 14 : -170, 0, -s, 184, R(1.2, 1.9), r()]); }
  return { houses, trees, avenue, lamps, cars };
}

// Путь друга: точки по дуге на поворотах, с длиной от начала
export function route(path, round = .8, step = .5) {
  const pts = [path[0]], lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let i = 1; i < path.length - 1; i++) {
    const [a, b, c] = [path[i - 1], path[i], path[i + 1]], ra = Math.min(round, len(a, b) / 2), rc = Math.min(round, len(b, c) / 2), p = lerp(b, a, ra / len(a, b)), q = lerp(b, c, rc / len(b, c));
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(lerp(lerp(p, b, t), lerp(b, q, t), t)); }
  }
  pts.push(path.at(-1));
  const out = []; let s = 0;
  pts.forEach((p, i) => {
    if (i) { const a = pts[i - 1], l = len(a, p), n = Math.max(1, Math.ceil(l / step)); if (l < 1e-4) return; for (let k = 1; k <= n; k++) out.push([...lerp(a, p, k / n), s + l * k / n]); s += l; } else out.push([...p, 0]);
  });
  return { pts: out, length: s };
}
