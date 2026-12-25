// Кадр, размеры и сцены на прокрутке. Сцены закреплены через position: sticky, скрипт только считает прогресс.

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (p, a, b) => clamp((p - a) / (b - a));       // доля пути от a до b
export const smooth = t => t * t * (3 - 2 * t);
export const outCubic = t => 1 - (1 - t) ** 3;
export const damp = (from, to, k, dt) => from + (to - from) * (1 - Math.exp(-k * dt));   // плавно, одинаково при 30 и 120 кадрах

/* ---------- кадр ---------- */
const subs = new Set();
let last = 0;
export const view = { w: document.documentElement.clientWidth, h: innerHeight, y: scrollY, dpr: Math.min(2, devicePixelRatio || 1) };
function tick(now) {
  requestAnimationFrame(tick);                                     // сначала заказываем следующий кадр: ошибка в этом не остановит страницу
  const dt = clamp(last ? (now - last) / 1000 : .016, .001, .05);  // не ноль: телефон иногда выдаёт два кадра с одной меткой времени
  last = now;
  view.y = window.scrollY;
  for (const fn of subs) fn(now / 1000, dt);
}
export function onFrame(fn) { subs.add(fn); return () => subs.delete(fn); }
requestAnimationFrame(tick);

/* ---------- размеры ---------- */
const sizers = new Set();
let queued = 0;
export function onResize(fn) { sizers.add(fn); fn(); return () => sizers.delete(fn); }
function resized() {
  view.w = document.documentElement.clientWidth;
  view.h = innerHeight;
  view.dpr = Math.min(2, devicePixelRatio || 1);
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
document.fonts?.ready.then(later);

/* ---------- сцена на прокрутке ----------
   Разметка: <section class="scene" style="height:400lvh"><div class="stage">…</div></section>,
   .stage { position: sticky; top: 0; height: 100lvh; overflow: hidden }
   draw(p, t, dt, scene) вызывается каждый кадр, пока сцена на экране; p от 0 до 1 уже сглажен. */
export class Scene {
  constructor(el, draw, { ease = 9, stage = '.stage', margin = 40 } = {}) {
    Object.assign(this, { el, draw, ease, margin, p: 0, target: 0, first: true, visible: false });
    this.stage = el.querySelector(stage) || el;
    onResize(() => this.measure());
    onFrame((t, dt) => this.frame(t, dt));
  }
  measure() {
    const r = this.el.getBoundingClientRect();
    this.top = r.top + window.scrollY;
    this.size = r.height;
    this.w = this.stage.clientWidth;
    this.h = this.stage.clientHeight;
    this.run = Math.max(1, this.size - this.h);       // пиксели прокрутки внутри сцены
    this.onmeasure?.(this);
  }
  frame(t, dt) {
    const y = view.y, near = y + view.h > this.top - this.margin && y < this.top + this.size + this.margin;
    this.target = clamp((y - this.top) / this.run);
    if (!near) {
      if (this.visible) { this.visible = false; this.p = this.target; this.onleave?.(this); }
      this.first = true;
      return;
    }
    if (!this.visible) { this.visible = true; this.onenter?.(this); }
    if (this.first || reduce) { this.p = this.target; this.first = false; }
    else this.p = damp(this.p, this.target, this.ease, dt);
    if (Math.abs(this.target - this.p) < .00004) this.p = this.target;
    this.draw(this.p, t, dt, this);
  }
}
