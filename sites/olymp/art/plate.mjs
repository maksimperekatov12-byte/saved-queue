// Роспись тарелки одной картинкой: node art/plate.mjs <папка> [трещины]
// Белое: глина, чёрное: лак. Нужен Playwright с Chromium. Дальше картинки сжимает art/pack.py
import { createRequire } from 'module'; import { writeFileSync, mkdirSync, readFileSync } from 'fs';
import { bake } from './kit.mjs'; import { DRAW, FLIP } from './gods.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out = '.', cracks] = process.argv, IDS = ['apollo', 'aphrodite', 'athena', 'hera', 'zeus', 'poseidon', 'ares'];
const art = IDS.map(id => ({ id, flip: !!FLIP[id], layers: bake(DRAW[id]()) }));
// Имена рядом с головой, как подписывали вазы: [ширина, линии] на высоту 10; куда становится имя: угол середины от оси бога, градусы
const O = (x, y, a, b) => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`, ABC = {
  А: [8, 'M0 10L4 0L8 10M1.5 6.6L6.7 5.4'], П: [6.8, 'M0 10V0H6.8V8'], О: [8, O(4, 5, 4, 4.4)], Л: [8, 'M0 10L4 0L8 10'], Ω: [9, 'M0 10H2.9C-1.2 6.4 .2 .2 4.5 .2C8.8 .2 10.2 6.4 6.1 10H9'], Н: [6.8, 'M0 10V0L6.8 10V0'],
  Ф: [8.8, O(4.4, 5, 4.4, 3.2) + 'M4.4 -1V11'], Р: [5.6, 'M0 10V.2C7.6 -.9 7.6 6.6 0 5.6'], Д: [8.4, 'M0 10L4.2 0L8.4 10Z'], И: [.6, 'M.3 0V10'], Т: [7.6, 'M0 0H7.6M3.8 0V10'], Η: [7, 'M0 0V10M7 0V10M0 5H7'], Θ: [8.4, O(4.2, 5, 4.2, 4.6) + 'M3.9 5H4.5'],
  З: [6.8, 'M0 0H6.6L0 10H6.8'], Е: [6, 'M6 0H0V10H6M0 5H4.8'], У: [7.6, 'M0 0L3.8 5.4L7.6 0M3.8 5.4V10'], С: [6.8, 'M6.6 0H0L4.2 5L0 10H6.8'] };
const NAMES = { apollo: ['АПОЛЛΩН', 12.6], aphrodite: ['АФРОДИТΗ', -13.6], athena: ['АΘΗНА', 14.4], hera: ['ΗРА', 15.2], zeus: ['ЗЕУС', -14.4], poseidon: ['ПОСЕИДΩН', 12.8], ares: ['АРΗС', -17] };
const HIGH = .0255, BASE = .686;                                        // высота букв и радиус строки
for (const a of art) {
  const [word, mid] = NAMES[a.id], k = HIGH / 10, gap = 3.1, all = [...word].map(c => ABC[c]), w = all.reduce((s, c) => s + c[0] + gap, -gap); let x = -w / 2;
  a.name = all.map(([cw, d]) => { const at = (x + cw / 2) * k / (BASE + HIGH / 2); x += cw + gap; return { a: mid * Math.PI / 180 + at, w: cw, d }; });
}

const paint = (art, size, HIGH, BASE, lines) => {
  const { sin, cos, abs, PI } = Math, TAU = PI * 2, STEP = TAU / 7, lerp = (a, b, t) => a + (b - a) * t;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), R = size / 2, F = '#fff', K = '#000';
  g.fillStyle = K; g.fillRect(0, 0, size, size); g.translate(R, R);
  const circle = (r, w) => { g.lineWidth = w * R; g.strokeStyle = F; g.beginPath(); g.arc(0, 0, r * R, 0, TAU); g.stroke(); };
  // боги: 200 единиц рисунка от кольца .733 до розетки .203
  art.forEach(({ flip, layers, name }, i) => {
    const a = i * STEP, k = .53 * R / 200;
    g.save(); g.translate(sin(a) * .468 * R, -cos(a) * .468 * R); g.rotate(a); g.scale(flip ? -k : k, k); g.translate(-100, -100); g.lineJoin = 'round';
    for (const [t, d, gap] of layers) { const p = new Path2D(d); g.fillStyle = t === 'f' ? F : K; g.fill(p); if (t === 'o') { g.strokeStyle = K; g.lineWidth = gap * 2; g.stroke(p); } }
    g.restore();
    for (const l of name) { g.save(); g.rotate(a + l.a); g.translate(0, -(BASE + HIGH) * R); g.scale(HIGH * R / 10, HIGH * R / 10); g.translate(-l.w / 2, 0); g.strokeStyle = F; g.lineWidth = 1.9; g.lineJoin = g.lineCap = 'round'; g.stroke(new Path2D(l.d)); g.restore(); }
  });
  g.fillStyle = K; g.beginPath(); g.arc(0, 0, .212 * R, 0, TAU); g.fill();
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
  if (lines) { g.strokeStyle = '#4bd2ff'; g.lineWidth = 3; for (const l of lines) { g.beginPath(); l.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * R, y * R)); g.stroke(); } }
  return c.toDataURL('image/png');
};
// Портрет отдельно, когда объёма нет: белое на прозрачном
const portrait = ({ flip, layers, name }, size, HIGH, BASE) => {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / 212; g.scale(k, k); g.translate(6, 6); g.save(); if (flip) { g.translate(200, 0); g.scale(-1, 1); } g.lineJoin = 'round';
  for (const [t, d, gap] of layers) { const p = new Path2D(d); g.globalCompositeOperation = t === 'f' ? 'source-over' : 'destination-out'; g.fillStyle = g.strokeStyle = '#fff'; g.fill(p); if (t === 'o') { g.lineWidth = gap * 2; g.stroke(p); } }
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(100, .733 / .00265, .212 / .00265, 0, 7); g.fill(); g.restore();
  for (const l of name) { const U = 1 / .00265, q = HIGH * U / 10; g.save(); g.translate(100, .733 * U); g.rotate(l.a); g.translate(0, -(BASE + HIGH) * U); g.scale(q, q); g.translate(-l.w / 2, 0); g.strokeStyle = '#fff'; g.lineWidth = 1.9; g.lineJoin = g.lineCap = 'round'; g.stroke(new Path2D(l.d)); g.restore(); }
  return c.toDataURL('image/png');
};
const br = await chromium.launch(), page = await br.newPage(), save = (n, u) => writeFileSync(`${out}/${n}`, Buffer.from(u.split(',')[1], 'base64'));
mkdirSync(out, { recursive: true });
if (cracks) { const { theta } = await import(cracks), L = []; for (let j = 0; j < 7; j++) { const l = []; for (let r = 1; r >= .25; r -= .006) { const a = theta(j, r); l.push([Math.sin(a) * r, -Math.cos(a) * r]); } L.push(l); } save('cracks.png', await page.evaluate(`(${paint})(${JSON.stringify(art)},1400,${HIGH},${BASE},${JSON.stringify(L)})`)); }
else { save('paint.png', await page.evaluate(`(${paint})(${JSON.stringify(art)},2048,${HIGH},${BASE})`)); for (const a of art) save(a.id + '.png', await page.evaluate(`(${portrait})(${JSON.stringify(a)},720,${HIGH},${BASE})`)); }
await br.close();
