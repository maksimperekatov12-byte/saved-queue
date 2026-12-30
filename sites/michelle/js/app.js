// Главная: сутки, конструктор, лицо из листьев, часы работы, заявка.
import { onFrame, onResize, view, clamp, seg, smooth, reduce } from './core.js';
import { venue } from './venue.js';
import { minutes, hhmm, state } from './hours.js';
import { tr } from './tr.js';
import { createDay } from './day.js';
import { createBuilder } from './builder.js';
import { createDial } from './dial.js';
import { createBooking } from './booking.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, now = () => Date.now();
clearTimeout(window.guard); window.guard = 0;

const builder = createBuilder(), booking = createBooking({ now });

/* ---------- сутки ---------- */
let day = null;
if (root.classList.contains('live')) {
  const plain = () => { root.classList.remove('live', 'on', 'dark'); day = null; builder.plain(); };
  day = createDay({ bits: (t, dt) => builder.frame(t, dt) });
  if (!day) plain(); else day.start().then(ok => { if (!ok) plain(); }, plain);
} else builder.plain();

/* ---------- шапка и нижняя полоска ---------- */
const head = $('.head'), film = $('#day'), build = $('.build');
let edge = 0, leave = 0; onResize(() => { const b = film.getBoundingClientRect().bottom + scrollY; edge = b - 80; leave = b - $('.stage').offsetHeight + 6; });
onFrame(() => { const solid = view.y > (day ? leave : 60); if (head.solid !== solid) { head.solid = solid; head.classList.toggle('solid', solid); } const b = !!day && view.y < edge - view.h * .35 && day.scene() === 6; if (head.build !== b) { head.build = b; root.classList.toggle('building', b); } });

/* ---------- ссылки на сцены внутри суток ---------- */
const jump = id => { const i = ['top', 'obed', 'kofe-vafli', 'uzhin', 'noch', 'rassvet', 'konstruktor'].indexOf(id); if (i < 0 || !day) return false; scrollTo({ top: i ? day.step(i) : 0, behavior: reduce ? 'instant' : 'smooth' }); return true; };
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && jump(a.hash.slice(1))) { e.preventDefault(); history.replaceState(null, '', a.hash); } });
if (location.hash) requestAnimationFrame(() => jump(location.hash.slice(1)));

/* ---------- время в Бишкеке и часы двух адресов ---------- */
const dials = $$('.branch').map(el => ({ el, b: venue.branches.find(b => b.id === el.dataset.branch), dial: null, near: false }));
function clock() {
  const t = now(), m = minutes(t), tok = $('[data-now]'); tok.textContent = tr('В\u00a0Бишкеке {time}, на\u00a0Токомбаева открыто', { time: hhmm(m) });
  for (const d of dials) {
    const st = state(d.b, t), out = $('[data-state]', d.el); if (out.textContent !== st.line) out.textContent = st.line; d.el.classList.toggle('shut', !st.open);
    if (d.dial) { const open = x => d.b.open === null || (x >= d.b.open || x < d.b.close), near = x => { const k = Math.abs(((x - m + 2160) % 1440) - 720); return Math.exp(-((k / 32) ** 2)); }; d.dial.draw({ tall: x => (open(x) ? .72 : .24) + .28 * near(x) * (open(x) ? 1 : .4), glow: x => near(x), dim: x => open(x) ? 0 : 1 }); }
  }
}
clock(); setInterval(() => { if (!document.hidden) clock(); }, 20000);
new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect(); for (const d of dials) { d.dial = createDial($('canvas', d.el)); d.dial.ready.then(clock); } clock(); }, { rootMargin: '700px 0px' }).observe($('.branches'));
onResize(() => { if (dials[0].dial) clock(); });

/* ---------- лицо из листьев: растёт вместе с правилами ---------- */
const face = $('.face'), grow = $('.grow'), leaves = $$('.leaf', face), rules = $('.rules'); let g0 = 0, g1 = 1, grown = -1;
if (reduce) { leaves.forEach(l => l.style.setProperty('--k', 1)); for (const [k, v] of [['--stem', 1], ['--line-on', 1], ['--lips', 1]]) face.style.setProperty(k, v); }
else {
  onResize(() => { const r = grow.getBoundingClientRect(), q = rules.getBoundingClientRect(), y = scrollY, wide = view.w >= 900; g0 = r.top + y - view.h * .5; g1 = wide ? r.bottom + y - view.h * 1.16 : q.bottom + y - view.h * .92; });
  onFrame(() => {
    const k = seg(view.y, g0, g1); if (k === grown || (k === 0 && grown === 0)) return; grown = k;
    face.style.setProperty('--stem', smooth(seg(k, 0, .5)).toFixed(3)); face.style.setProperty('--line-on', smooth(seg(k, .55, .78)).toFixed(3)); face.style.setProperty('--lips', smooth(seg(k, .84, 1)).toFixed(3));
    leaves.forEach(l => { const n = +l.style.getPropertyValue('--n'), a = .06 + n / 12 * .64; l.style.setProperty('--k', smooth(seg(k, a, a + .16)).toFixed(3)); });
  });
}

/* ---------- заявка ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-book]'); if (!b) return; e.preventDefault();
  const mode = b.dataset.book || 'table'; booking.open({ mode, branch: b.dataset.branch, breakfast: mode === 'breakfast' && builder.sum ? { list: builder.list, sum: builder.sum } : null }, b);
});
const HASH = { '#stol': 'table', '#bron': 'table', '#tort': 'cake', '#prazdnik': 'kids' };
if (HASH[location.hash]) booking.open({ mode: HASH[location.hash] });
