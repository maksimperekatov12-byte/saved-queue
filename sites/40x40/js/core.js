// Общий кадр, размеры окна и короткие анимации по времени.

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const outCubic = t => 1 - (1 - t) ** 3;
export const inOutCubic = t => (t < .5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);
export const damp = (from, to, k, dt) => from + (to - from) * (1 - Math.exp(-k * dt));   // плавно, одинаково при 30 и 120 кадрах

/* ---------- кадр ---------- */
const subs = new Set();
let last = 0, raw = 0, quick = 0;
export const view = { w: document.documentElement.clientWidth, h: innerHeight, y: scrollY, dpr: Math.min(2, devicePixelRatio || 1), rest: false, capped: true };
// Пока страницу не листают и не трогают, телефону хватает 30 кадров в секунду: глаз разницы не видит, а он не греется
const thrifty = matchMedia('(pointer: coarse)').matches;
let awake = 4000;                                                    // первые секунды идёт открытие
export const wake = (ms = 800) => { awake = Math.max(awake, performance.now() + ms); };
for (const n of ['scroll', 'wheel', 'touchstart', 'touchmove', 'pointerdown', 'pointermove', 'keydown', 'resize']) addEventListener(n, () => wake(), { passive: true, capture: true });
function tick(now) {
  requestAnimationFrame(tick);                                     // сначала заказываем следующий кадр: ошибка в этом не остановит страницу
  if (view.capped && now - raw > 4 && now - raw < 24 && ++quick > 4) view.capped = false;      // экран умеет больше 30 кадров. В режиме экономии таких нет, и скорость по нему не меряем
  raw = now;
  view.rest = performance.now() > awake && window.scrollY === view.y && (thrifty || !document.hasFocus());
  if (view.rest && now - last < 30) return;
  const dt = clamp(last ? (now - last) / 1000 : .016, .001, .05);  // не ноль: телефон иногда выдаёт два кадра с одной меткой времени
  last = now;
  view.y = window.scrollY;
  for (const fn of subs) fn(now / 1000, dt);
}
export function onFrame(fn) { subs.add(fn); return () => subs.delete(fn); }
requestAnimationFrame(tick);

/* ---------- размеры ---------- */
const sizers = new Set();
let queued = 0, tall = 0, forced = false;
export function onResize(fn) { sizers.add(fn); fn(); return () => sizers.delete(fn); }
function resized() {
  const root = document.documentElement, w = root.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), h = root.scrollHeight;
  view.h = innerHeight;
  // Панель браузера выехала или спряталась: вёрстка от этого не меняется, пересчитывать посреди прокрутки нечего
  if (!window.grid.update() && !forced && w === view.w && dpr === view.dpr && h === tall) { stay = null; return; }
  view.w = w; view.dpr = dpr; tall = h; forced = false;
  for (const fn of sizers) fn();
  settle();
}
/* ---------- телефон повернули: остаёмся на том же месте страницы ---------- */
let places = [], stay = null;
function mark() {
  const y = window.scrollY;
  places = [...document.querySelectorAll('main > *, main ~ *')].filter(el => el.offsetHeight && getComputedStyle(el).position !== 'fixed')
    .map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top + y, size: r.height }; });
}
addEventListener('resize', () => {
  if (stay || view.y < 8 || document.documentElement.clientWidth === view.w) return;   // сменилась только высота: это панель браузера
  const mid = view.y + view.h / 2, p = places.find(p => mid < p.top + p.size) || places.at(-1);
  if (p) stay = { el: p.el, part: (mid - p.top) / p.size };
});
function settle() {
  if (stay) { const r = stay.el.getBoundingClientRect(); window.scrollTo({ top: r.top + window.scrollY + r.height * stay.part - view.h / 2, behavior: 'instant' }); stay = null; }
  mark();
}
const later = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(resized); };
addEventListener('resize', later);
new ResizeObserver(later).observe(document.body);
document.fonts?.ready.then(() => { forced = true; later(); });

/* ---------- короткая анимация по времени ---------- */
export function tween(ms, fn, ease = outCubic) {
  if (reduce) { fn(1, 1); return Promise.resolve(); }
  return new Promise(done => {
    let start = 0;
    const stop = onFrame(now => {
      start ||= now;
      const t = clamp((now - start) * 1000 / ms);
      fn(ease(t), t);
      if (t >= 1) { stop(); done(); }
    });
  });
}
