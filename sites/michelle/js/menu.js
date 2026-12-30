// Меню: солнце с разделами, полоска наверху, карточки, блюдо крупно.
import { onFrame, onResize, view, reduce, wake, clamp } from './core.js';
import { createDial } from './dial.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- солнце: двенадцать разделов на местах часов ---------- */
const sun = $('.sun'), hours = $$('li', sun), plates = $$('.sun-plates picture'), dial = createDial($('canvas', sun)), N = hours.length;
let at = 0, spin = 0, shown = 0, wait = 0, busy = false, drawn = NaN;
const near = (m, k) => { const d = Math.abs((((m - 720) / 120 - k) % N + N * 1.5) % N - N / 2); return Math.exp(-((d / .52) ** 2)); };
const paint = () => { drawn = spin; dial.draw({ tall: m => .66 + .34 * near(m, spin), glow: m => near(m, spin) }); };
function turn(n) {
  if (n === at) return; at = n; hours.forEach((h, i) => h.classList.toggle('on', i === n));
  plates.forEach((p, i) => { p.classList.toggle('was', i === shown && i !== n); p.classList.toggle('on', i === n); const img = $('img', p); if (i === n || i === (n + 1) % N) img.loading = 'eager'; });
  shown = n; wake();
}
hours[0].classList.add('on'); dial.ready.then(paint); onResize(paint);
hours.forEach((h, i) => { h.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { busy = true; turn(i); } }); h.addEventListener('focusin', () => { busy = true; turn(i); }); });
sun.addEventListener('pointerleave', () => { busy = false; wait = 0; }); sun.addEventListener('focusout', () => { busy = false; wait = 0; });
let seen = true; new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) wake(); }).observe(sun);
if (reduce) paint(); else {
  // пока гость не выбрал сам, солнце само показывает разделы по очереди
  setInterval(() => { if (!seen || busy || document.hidden || look.open) return; wait += .5; if (wait >= 3) { wait = 0; turn((at + 1) % N); } }, 500);
  onFrame((t, dt) => { if (!seen) return; const d = ((at - spin) % N + N * 1.5) % N - N / 2; if (Math.abs(d) < .002) { if (drawn !== at) { spin = at; paint(); } return; } spin = (spin + d * (1 - Math.exp(-dt * 4.6)) + N) % N; paint(); return true; });
}

/* ---------- полоска разделов ---------- */
const rail = $('.rail-list'), tabs = $$('a', rail), rays = $$('.rail-sun path'), parts = $$('.part[id]'); let tops = [], now = -1;
onResize(() => { tops = parts.map(p => p.getBoundingClientRect().top + scrollY); });
new ResizeObserver(() => { tops = parts.map(p => p.getBoundingClientRect().top + scrollY); }).observe(document.body);
onFrame(() => {
  let n = -1; while (n + 1 < tops.length && tops[n + 1] <= view.y + view.h * .32) n++;
  if (n === now) return; now = n; tabs.forEach((t, i) => { t.classList.toggle('on', i === n); if (i === n) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); }); rays.forEach((r, i) => r.classList.toggle('on', i === n));
  const t = tabs[Math.max(0, n)]; rail.scrollTo({ left: t.offsetLeft - rail.offsetLeft - (rail.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'instant' : 'smooth' });
});

/* ---------- карточки поднимаются ---------- */
const dishes = $$('.dish'), io = new IntersectionObserver(es => { let k = 0; for (const e of es) if (e.isIntersecting) { e.target.style.setProperty('--d', `${Math.min(k++, 5) * .07}s`); e.target.classList.add('seen'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -6% 0px' });
dishes.forEach(d => io.observe(d));
const point = () => { const el = location.hash.startsWith('#d') && document.getElementById(location.hash.slice(1)); if (el) { el.classList.add('seen', 'here'); setTimeout(() => el.classList.remove('here'), 3400); } };
addEventListener('hashchange', point); point();

/* ---------- блюдо крупно ---------- */
const look = $('.look'), img = $('img', look), name = $('h2', look), what = $('p', look), cost = $('.cost', look); let open = -1, pushed = false;
const shots = dishes.filter(d => $('.pic', d));   // у некоторых блюд своего снимка нет
const small = d => $('.pic img', d);
function fill(n) {
  open = (n + shots.length) % shots.length; const d = shots[open], big = $('.pic', d).href, thumb = small(d);
  img.src = thumb.currentSrc || thumb.src; img.alt = thumb.alt; name.innerHTML = $('h4', d).innerHTML; what.textContent = $('p', d)?.textContent || ''; what.hidden = !what.textContent; cost.innerHTML = $('.cost', d).innerHTML; look.scrollTop = 0;
  const full = new Image(); full.onload = () => { if (shots[open] === d) img.src = big; }; full.src = big;
  new Image().src = $('.pic', shots[(open + 1) % shots.length]).href;
}
// снимок вырастает из карточки, где браузер это умеет
function morph(from, to, act) {
  if (!document.startViewTransition || reduce) return act();
  if (from) from.style.viewTransitionName = 'dish';
  const t = document.startViewTransition(() => { if (from) from.style.viewTransitionName = ''; act(); if (to) to.style.viewTransitionName = 'dish'; });
  for (const k of ['ready', 'updateCallbackDone', 'finished']) t[k].catch(() => {});   // нажали ещё раз до конца перехода: это не ошибка
  t.finished.finally(() => { if (to) to.style.viewTransitionName = ''; });
}
function show(n) { morph(small(shots[n]), img, () => { fill(n); look.showModal(); document.documentElement.style.overflow = 'hidden'; }); history.pushState({ look: 1 }, ''); pushed = true; }
function hide(back) { if (!look.open) return; const d = shots[open], r = d.getBoundingClientRect(), on = r.bottom > 0 && r.top < innerHeight; morph(img, on ? small(d) : null, () => { look.close(); document.documentElement.style.overflow = ''; if (!on) d.scrollIntoView({ block: 'center' }); d.classList.add('seen'); $('.pic', d).focus({ preventScroll: true }); }); if (pushed && !back) history.back(); pushed = false; }
document.addEventListener('click', e => { const a = e.target.closest('.pic'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !look.showModal) return; e.preventDefault(); show(shots.indexOf(a.parentElement)); });
look.addEventListener('click', e => { const go = e.target.closest('[data-go]'); if (go) return fill(open + +go.dataset.go); if (e.target === look || e.target.closest('.look-close')) hide(); });
look.addEventListener('cancel', e => { e.preventDefault(); hide(); });
look.addEventListener('keydown', e => { if (e.key === 'ArrowRight') fill(open + 1); if (e.key === 'ArrowLeft') fill(open - 1); });
addEventListener('popstate', () => { if (look.open) hide(true); });
let sx = null, sy = 0; look.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
look.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) fill(open + (dx < 0 ? 1 : -1)); sx = null; });
