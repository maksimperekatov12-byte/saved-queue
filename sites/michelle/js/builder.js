// Конструктор завтрака: коснулись продукта, он опускается на тарелку. Кнопки лежат в самой странице, здесь только выбор и сумма.
import { venue } from './venue.js';
import { som } from './hours.js';
import { tr, lang } from './tr.js';
import { reduce, clamp, outCubic } from './core.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BY = Object.fromEntries(venue.builder.map(b => [b.id, b]));
// Места на тарелке в долях её радиуса: x, y, поворот
const PLACES = {
  egg: [[-.27, -.17, 0]],
  bread: [[.40, -.40, .2]],
  main: [[.36, .27, 0], [-.10, .56, .35]],
  side: [[-.55, .30, .15], [.06, -.62, 1.1], [.70, .02, -.2], [-.66, -.40, .3], [.10, .10, 0], [.24, .66, .5], [-.34, .64, -.4]],
};
const START = ['poached', 'black', 'salmon', 'avocado', 'cherry'];

export function createBuilder() {
  const box = $('#build'), buttons = $$('[data-bit]', box), total = $('[data-total]', box), said = $('[data-built]', box), list = $('[data-list]', box), still = $('.build-still', box);
  const on = new Map(), air = [];                                    // что лежит на тарелке и что ещё летит
  let touched = false, shown = false;

  const free = kind => PLACES[kind].findIndex((_, i) => ![...on.values()].some(v => v.kind === kind && v.slot === i));
  const order = () => venue.builder.map(b => b.id).filter(id => on.has(id));
  const names = () => order().map((id, i) => { const n = tr(BY[id].name); return i ? n[0].toLocaleLowerCase(lang) + n.slice(1) : n; });
  const sum = () => [...on.keys()].reduce((a, id) => a + BY[id].price, 0);

  function add(id, delay = 0) {
    const b = BY[id]; let slot = free(b.kind);
    if (slot < 0) { if (PLACES[b.kind].length > 1) return false; for (const [k, v] of on) if (v.kind === b.kind) drop(k); slot = 0; }
    const [x, y, rot] = PLACES[b.kind][slot];
    const piece = { id, kind: b.kind, slot, at: b.at, size: b.size, x, y, rot, lift: reduce ? 0 : 1, on: reduce ? 1 : 0, wait: delay, born: 0, gone: 0 };
    on.set(id, piece); air.push(piece); return true;
  }
  function drop(id) { const v = on.get(id); if (!v) return; on.delete(id); v.gone = .0001; if (reduce) air.splice(air.indexOf(v), 1); }

  function show(id) {
    for (const b of buttons) b.setAttribute('aria-pressed', on.has(b.dataset.bit));
    const full = free('side') < 0, all = names().join(tr(', ')); total.textContent = som(sum()); box.classList.toggle('full', full);
    list.textContent = full ? tr('Тарелка полная: {list}', { list: all[0].toLocaleLowerCase(lang) + all.slice(1) }) : all;
    for (const b of buttons) b.disabled = full && BY[b.dataset.bit].kind === 'side' && !on.has(b.dataset.bit);
    if (id) said.textContent = `${tr(BY[id].name)}: ${on.has(id) ? tr('на тарелке') : tr('убрали')}. ${tr('Сумма')} ${som(sum())}.`;
    if (still.offsetParent) paint();
  }
  // спокойная версия страницы: те же кусочки, но картинками поверх снимка пустой тарелки
  function paint() {
    still.querySelectorAll('i').forEach(i => i.remove());
    for (const v of on.values()) { const i = document.createElement('i'); i.style.cssText = `--x:${v.x};--y:${v.y};--z:${v.size};--t:${v.rot}rad;--c:${v.at[0]};--r:${v.at[1]}`; still.append(i); }
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-bit]'); if (!b) return; touched = true;
    const id = b.dataset.bit; on.has(id) ? drop(id) : add(id); show(id);
  });

  const demo = () => { if (shown || touched) return; shown = true; START.forEach((id, i) => add(id, i * .22)); show(); };

  return {
    // спокойная версия: тарелка сразу собрана, кусочки ложатся без полёта
    plain() { demo(); paint(); }, get sum() { return sum(); }, get list() { return order().map(id => BY[id].name); },
    // кадр сцены: где сейчас каждый кусочек
    frame(now, dt) {
      demo();
      for (let i = air.length - 1; i >= 0; i--) {
        const v = air[i];
        if (v.gone) { v.gone = Math.min(1, v.gone + dt / .28); v.lift = v.gone * .7; v.on = 1 - v.gone; if (v.gone >= 1) air.splice(i, 1); continue; }
        if (v.wait > 0) { v.wait -= dt; continue; }
        if (v.born < 1) { v.born = clamp(v.born + dt / .55); const k = outCubic(v.born); v.lift = 1 - k; v.on = clamp(v.born * 3.2); }
      }
      return air;
    },
  };
}
