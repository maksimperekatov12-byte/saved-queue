// Ответы, статьи и 404: солнце-часы, снимки, ветка, «кто открыт ночью».
import { onFrame, onResize, view, reduce, wake, clamp, smooth, tween } from './core.js';
import { createDial, minuteAt } from './dial.js';
import { minutes, openAt, hhmm, plural } from './hours.js';
import { tr } from './tr.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const away = (m, at) => Math.abs(((m - at) % 1440 + 2160) % 1440 - 720), near = (m, at) => Math.exp(-((away(m, at) / 46) ** 2));
const lit = at => ({ tall: m => .64 + .36 * near(m, at), glow: m => near(m, at) });

/* ---------- солнце у каждого часа: луч доезжает от прошлого часа до своего ---------- */
const now = $('.clock[data-now]'), small = $$('.clock:not(.big)'), lost = $('.lost .clock');
if (now) {
  const m = minutes(Date.now()), both = openAt({ open: 450, close: 120 }, m); now.dataset.m = m;
  $('b', now).textContent = hhmm(m); $('span', now).textContent = both ? tr('открыты обе кофейни') : tr('открыто на\u00a0Токомбаева');
}
if (lost) small.push(lost);
small.forEach((el, i) => {
  const dial = createDial($('canvas', el)), to = +el.dataset.m, from = i ? +small[i - 1].dataset.m : to - 150; let at = reduce ? to : from, went = reduce;
  const paint = () => dial.draw(lit(at)); dial.ready.then(paint); onResize(paint);
  if (!reduce) new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting) || went) return; went = true; o.disconnect(); tween(1300, k => { at = from + ((to - from + 1440) % 1440) * k; paint(); }, smooth); }, { threshold: .6 }).observe(el);
});

/* ---------- снимки и листья появляются, когда до них доходят ---------- */
const io = new IntersectionObserver(es => { let k = 0; for (const e of es) if (e.isIntersecting) { e.target.style.setProperty('--d', `${k++ * .12}s`); e.target.classList.add('seen'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -9% 0px', threshold: .06 });
$$('.shot, .twig').forEach(el => io.observe(el));

/* ---------- тарелка из конструктора поворачивается вместе с прокруткой ---------- */
const own = $('.own');
if (own && !reduce) { let top = 0, h = 1; onResize(() => { const r = own.getBoundingClientRect(); top = r.top + scrollY; h = r.height; }); onFrame(() => { const k = (view.y + view.h - top) / (view.h + h); if (k > -.1 && k < 1.1) own.style.setProperty('--turn', ((k - .5) * 74).toFixed(2)); }); }

/* ---------- ветка растёт вниз ---------- */
const branch = $('.branch');
if (branch && !reduce) { const stem = $('.stem', branch); let top = 0, h = 1, was = -1; onResize(() => { const r = branch.getBoundingClientRect(); top = r.top + scrollY; h = r.height; }); onFrame(() => { const k = clamp((view.y + view.h * .82 - top) / h); if (Math.abs(k - was) < .0005) return; was = k; stem.style.setProperty('--k', k.toFixed(4)); }); }

/* ---------- кто открыт в этот час ---------- */
const range = $('.slide input');
if (range) {
  const box = $('.open'), rows = $$('.open li'), clock = $('.clock.big'), dial = createDial($('canvas', clock)), label = $('#late-time'), count = $('#late-count'), A = +range.min, B = +range.max;
  const D = rows.map(li => { const n = k => +li.dataset[k] || null; return { li, from: n('from'), to: n('to'), again: n('again') }; }), works = (d, t) => t >= d.from && t < d.to || d.to === B || d.again !== null && t >= d.again;
  // сколько мест открыто в эту минуту суток: столько света у ветки. Днём горит только Michelle
  const light = m => { const t = m < A ? m + 1440 : m; return t < A || t > B ? .16 : D.filter(d => works(d, t)).length / D.length; };
  let at = +range.value, frame = 0;
  const paint = () => { frame = 0; dial.draw({ tall: m => .56 + .2 * light(m) + .3 * near(m, at % 1440), glow: m => clamp(light(m) * .62 + near(m, at % 1440)), rim: '#C9A878' }); };
  function set(t, hand) {
    at = clamp(t, A, B); if (!hand) range.value = at; const v = Math.round(at / 10) * 10, n = D.filter(d => works(d, v)).length;
    label.textContent = hhmm(v % 1440); range.setAttribute('aria-valuetext', hhmm(v % 1440)); count.textContent = `${tr('{n} из {all}', { n, all: D.length })} ${plural(n, tr('открыто'), tr('открыты'), tr('открыты'))}`;
    box.style.setProperty('--now', ((at - A) / (B - A) * 100).toFixed(2)); D.forEach(d => d.li.classList.toggle('on', works(d, v))); if (!frame) frame = requestAnimationFrame(paint); wake();
  }
  range.addEventListener('input', () => { free = false; set(+range.value, true); });
  let free = true; const turn = e => { const r = clock.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; let t = minuteAt(x, y); if (t < A) t += 1440; if (t > B) t = t > (B + A + 1440) / 2 ? A : B; free = false; set(t); };
  clock.addEventListener('click', turn); clock.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.buttons === 1) turn(e); });
  dial.ready.then(paint); onResize(paint);
  // ночью показываем настоящий час, днём полночь; сначала стрелка пробегает от шести вечера
  const m = minutes(Date.now()), t = m < A ? m + 1440 : m, to = t >= A && t < B ? t : 1440;
  if (reduce) set(to); else { set(A); setTimeout(() => tween(2400, k => { if (free) set(A + (to - A) * k); }, smooth), 700); }
}
