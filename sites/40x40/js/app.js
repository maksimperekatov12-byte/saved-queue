// Страница: часы работы, даты, запотевшие окна, номерки, бронь.
import { onFrame, onResize, view, reduce, clamp, tween, finePointer, inOutCubic } from './core.js';
import { venue } from './venue.js';
import { status, nights, nightNow, phase } from './night.js';
import { copy } from './request.js';
import { tr, neat } from './tr.js';
import { createBooking } from './booking.js';
import { createFilm } from './film.js';
import { createGlass } from './glass.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, now = () => Date.now();
clearTimeout(window.guard); window.guard = 0;

/* ---------- город ---------- */
let film = null;
if (root.classList.contains('live')) {
  const plain = () => {                                              // без живого города: остаёмся там же, где читали
    if (!root.classList.contains('live')) return;
    let el = null, was = 0;
    if (film && scrollY > 8) {
      const shot = film.shot, dawn = $('#dawn');
      if (shot >= 0) el = $$('.shot')[shot];
      else if (dawn.getBoundingClientRect().top < innerHeight * .5) el = dawn;
      else { el = document.elementFromPoint(innerWidth / 2, innerHeight * .4)?.closest('.win, .sheet, .intro, .rating, section'); was = el ? el.getBoundingClientRect().top : 0; }
    }
    root.classList.remove('live', 'on'); film = null;
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - was, behavior: 'instant' });
  };
  film = createFilm(plain);
  if (!film) plain(); else film.start().then(ok => { if (!ok) plain(); });
}

/* ---------- открыто ли сейчас, даты Деда Мороза ---------- */
function clock() {
  const t = now(); $('[data-status]').textContent = status(t).replace(/–(?=\d)/g, '–\u2060');      // часы не рвутся на две строки
  const late = ['late', 'after', 'last'].includes(phase(t)), tonight = nightNow(t), el = $('#december'); if (!el) return;
  const list = nights(t, 21).filter(n => venue.showDates.includes(n.date) && !(late && n.date === tonight)), key = list.map(n => n.date + n.label).join();
  if (el.dataset.key === key) return; el.dataset.key = key;
  if (!list.length) { el.remove(); return; }
  $('[data-days]').replaceChildren(...list.slice(0, 7).map(n => { const b = document.createElement('button'); b.type = 'button'; b.dataset.book = ''; b.dataset.date = n.date; b.dataset.santa = '1'; b.innerHTML = `${n.day}<small>${n.wd}</small>`; b.setAttribute('aria-label', tr('Забронировать: {day}', { day: n.full })); return b; }));
}
clock(); setInterval(() => { if (!document.hidden) clock(); }, 30000);

/* ---------- запотевшие окна ---------- */
const panes = $$('[data-glass]').map(el => ({ el, glass: createGlass($('.folk', el), $('.mist', el), el.dataset.glass), near: false, seen: false, done: false, last: null }));
const fit = p => { const c = $('.mist', p.el); if (c.offsetWidth) p.glass.size(c.offsetWidth, c.offsetHeight, view.dpr); };
onResize(() => panes.forEach(p => { if (p.near) fit(p); }));
const soon = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 350 }) : f => setTimeout(f, 60);
new IntersectionObserver(es => es.forEach(e => { const p = panes.find(p => p.el === e.target); if (e.isIntersecting && !p.near) { p.near = true; soon(() => { fit(p); if (reduce) p.glass.draw(0, 0); }); } }), { rootMargin: '900px 0px' }).observe(panes[0].el);
const eye = new IntersectionObserver(es => es.forEach(e => {
  const p = panes.find(p => p.el === e.target); if (e.isIntersecting) { p.near = true; fit(p); } p.seen = e.isIntersecting;
  if (e.intersectionRatio > .6 && !p.done && !reduce) {              // показываем сами: стекло протирается
    p.done = true; const w = p.el.clientWidth, h = p.el.clientHeight, s = p.el.dataset.glass === 'hall' ? 1 : -1, at = k => [w * (.5 + s * (.03 - .31 * Math.cos(k * Math.PI * 3))), h * (.635 + k * .15 - .05 * Math.sin(k * Math.PI * 3) ** 2)]; let o = at(0);
    p.glass.ready.then(() => setTimeout(() => tween(1900, k => { const n = at(k); p.glass.wipe(...o, ...n, 1.5); o = n; }, inOutCubic), 350));      // ждём, пока загрузится снимок
  }
}), { threshold: [0, .3, .61] });
panes.forEach(p => {
  eye.observe(p.el); if (p !== panes[0]) new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !p.near) { p.near = true; o.disconnect(); soon(() => { fit(p); if (reduce) p.glass.draw(0, 0); }); } }, { rootMargin: '700px 0px' }).observe(p.el);
  const at = e => { const r = $('.mist', p.el).getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  p.el.addEventListener('pointerdown', e => { p.last = at(e); p.glass.wipe(...p.last, ...p.last); });
  p.el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && !p.last) return; const n = at(e); if (p.last) p.glass.wipe(...p.last, ...n); p.last = n; });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) p.el.addEventListener(n, e => { if (n !== 'pointerup' || e.pointerType !== 'mouse') p.last = null; });
});
if (!reduce) onFrame((t, dt) => { for (const p of panes) if (p.seen && p.near) p.glass.draw(t, dt); });

/* ---------- номерки внизу объявления: оторвать и позвонить ---------- */
const phone = venue.phones[0], strips = $('[data-strips]');
strips.innerHTML = Array.from({ length: view.w > 899 ? 11 : 7 }, (_, i) => `<a href="tel:${phone.tel}" ${i ? 'aria-hidden="true" tabindex="-1"' : `aria-label="${neat(`${tr('Позвонить')}: ${phone.label}`)}"`}><span>${phone.label.replace(/ /g, '\u00a0')}</span></a>`).join('');
[2, 8].forEach(i => strips.children[i]?.classList.add('gone'));      // пару уже оторвали до вас
strips.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (finePointer) { e.preventDefault(); const ok = copy(phone.label); $('span', a).textContent = ok ? tr('Скопировано') : phone.label; }
  if (reduce || $$('a:not(.gone)', strips).length < 3) return;
  const s = Math.random() < .5 ? -1 : 1; setTimeout(() => a.animate([{ transform: 'none' }, { transform: `translate(${4 * s}px,10px) rotate(${3 * s}deg)`, offset: .12 }, { transform: `translate(${60 * s}px,120vh) rotate(${70 * s}deg)` }], { duration: 1500, easing: 'cubic-bezier(.4,0,.8,.5)' }).finished.then(() => a.classList.add('gone')), finePointer ? 500 : 0);
});

/* ---------- цвет шапки ---------- */
const theme = $('meta[name=theme-color]'), COLOR = { night: '#1F5190', wall: '#1D3150', dawn: '#93BEDD' }; let ground = '';
onFrame(() => { const g = film ? film.ground : view.y < 40 ? 'night' : 'wall'; if (g !== ground) { ground = g; root.dataset.ground = g; theme.content = COLOR[g]; } });

/* ---------- бронь ---------- */
const booking = createBooking({ now });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-book]'); if (!b) return; e.preventDefault();
  booking.open({ place: b.dataset.place, date: b.dataset.date, santa: b.dataset.santa }, b);
});
// Прямая ссылка на бронь: адрес сайта и #bron на конце. Годится для Instagram и карточек на картах
const byLink = () => { if (location.hash === '#bron') { history.replaceState(history.state, '', location.pathname + location.search); booking.open({}, null); } };
byLink(); addEventListener('hashchange', byLink);
