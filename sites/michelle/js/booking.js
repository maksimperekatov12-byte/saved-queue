// Окно заявки: солнце из веток выбирает время. Тексты заявки лежат в request.js, здесь только вид и касания.
import { venue } from './venue.js';
import { days, today, addDays, when, dayNumber, hhmm, plural } from './hours.js';
import { lang, tr, T, neat } from './tr.js';
import { MODES, PARTY, WISHES, branch, mins, initial, canCome, cakePrice, kilos, message, foods, waLink, copy } from './request.js';
import { createDial, minuteAt, angle } from './dial.js';
import { reduce, tween, inOutCubic, clamp } from './core.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const HEAD = { table: T('Стол в\u00a0Michelle'), cake: T('Торт на\u00a0заказ'), kids: T('Детский праздник') };
const partOfDay = m => m < 300 ? T('ночь') : m < 690 ? T('утро') : m < 1020 ? T('день') : m < 1380 ? T('вечер') : T('ночь');

export function createBooking({ now }) {
  const dlg = $('#booking'), sun = $('.bk-sun'), face = createDial($('canvas', sun), { count: 48 }), text = $('[data-text]'), go = $('[data-go]'), said = $('[data-saidok]'), note = $('#bk-note'), plates = $('.bk-plates');
  let s = null, opener = null, pushed = false, picked = new Set(), y0 = 0, tick = 0, lift = 0;

  function group(el, list, value, pick) {
    const key = list.map(o => o.v + (o.k || '')).join();
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(...list.map(o => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = o.v; b.innerHTML = o.html; b.setAttribute('role', 'radio'); if (o.name) b.setAttribute('aria-label', o.name); if (o.cls) b.className = o.cls; return b; }));
      el.onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.v); };
      el.onkeydown = e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const all = [...el.children], i = (all.indexOf(document.activeElement) + k + all.length) % all.length; pick(all[i].dataset.v); el.children[i]?.focus(); };
    }
    let any = false;
    for (const b of el.children) { const on = b.dataset.v === value; any ||= on; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
    if (!any && el.firstElementChild) el.firstElementChild.tabIndex = 0;
  }
  const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };

  /* ---------- солнце ---------- */
  function draw() {
    const t = now(), at = mins(s.time);
    face.draw({ tall: m => { const d = Math.abs(((m - at + 2160) % 1440) - 720), open = canCome(s, t, m); return (open ? .60 : .26) + .40 * Math.exp(-((d / 34) ** 2)) * (open ? 1 : 0) * lift; }, glow: m => { const d = Math.abs(((m - at + 2160) % 1440) - 720); return Math.exp(-((d / 30) ** 2)); }, dim: m => canCome(s, t, m) ? 0 : 1 });
  }
  const spring = () => { lift = .35; draw(); tween(reduce ? 1 : 420, k => { lift = .35 + .65 * k; draw(); }); };
  function setTime(m, soft) {
    const t = now(); m = ((Math.round(m / 30) * 30) % 1440 + 1440) % 1440;
    for (let k = 0; k <= 24; k++) for (const d of [m + k * 30, m - k * 30]) { const x = (d + 1440) % 1440; if (canCome(s, t, x)) { const v = hhmm(x); if (v !== s.time) { s.time = v; render(); soft ? (lift = 1, draw()) : spring(); } else draw(); return; } }
  }
  let drag = null;
  const read = e => { const r = sun.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return Math.hypot(x, y) > r.width * .16 ? minuteAt(x, y) : null; };
  sun.addEventListener('pointerdown', e => { if (e.button || e.pointerType !== 'mouse') return; drag = e.pointerId; sun.setPointerCapture(e.pointerId); const m = read(e); if (m !== null) setTime(m); });
  sun.addEventListener('pointermove', e => { if (drag === e.pointerId) { const m = read(e); if (m !== null) setTime(m, true); } });
  sun.addEventListener('click', e => { const m = read(e); if (m !== null) setTime(m); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; });
  const move = k => { let m = mins(s.time); for (let i = 0; i < 48; i++) { m = (m + k + 1440) % 1440; if (canCome(s, now(), m)) break; } setTime(m); };
  sun.addEventListener('keydown', e => { const k = { ArrowRight: 30, ArrowUp: 30, ArrowLeft: -30, ArrowDown: -30, PageUp: 120, PageDown: -120 }[e.key]; if (!k) return; e.preventDefault(); move(k); });
  for (const b of $$('[data-later]', dlg)) b.addEventListener('click', () => move(+b.dataset.later));

  /* ---------- состояние ---------- */
  let baked = false;
  function turn(mode) {
    s.mode = mode; const t = now(), early = addDays(today(t), 2);
    if (mode === 'kids') s.branch = 'san';
    if (mode === 'cake' && !baked) { baked = true; if (s.date < early) { s.date = early; s.time = '12:00'; } }
  }
  function fix() { const t = now(); if (!canCome(s, t, mins(s.time))) { const m = mins(s.time); for (let k = 0; k < 48; k++) { const x = (m + k * 30) % 1440; if (canCome(s, t, x)) { s.time = hhmm(x); break; } } } }
  function render() {
    const t = now(); if (s.date < today(t)) s.date = today(t); fix(); s.wishes = [...picked]; s.note = note.value.trim().slice(0, 160);
    dlg.dataset.mode = s.mode; put($('[data-title]'), tr(HEAD[s.mode]));
    group($('.modes', dlg), MODES.map(m => ({ v: m.id, html: `<b>${tr(m.label)}</b>` })), s.mode, v => { turn(v); render(); draw(); });
    group($('.branches-pick', dlg), venue.branches.map(b => ({ v: b.id, html: `<b>${tr(b.name)}</b><small>${b.open === null ? (lang === 'tr' ? '7/24' : '24/7') : `${hhmm(b.open)}–${hhmm(b.close)}`}</small>` })), s.branch, v => { s.branch = v; render(); draw(); });
    group($('.dates', dlg), days(t, 14).map(n => ({ v: n.date, k: n.label, cls: n.weekend ? 'we' : '', name: neat(`${n.label}, ${n.full}`), html: `<b>${n.day}</b><small>${n.wd}</small>` })), s.date, v => { s.date = v; render(); draw(); });
    const m = mins(s.time); put($('[data-time]'), s.time); put($('[data-part]'), tr(partOfDay(m))); sun.setAttribute('aria-valuenow', m); sun.setAttribute('aria-valuetext', s.time);
    const line = when(s.date, s.time); put($('[data-when]'), line[0].toUpperCase() + line.slice(1));
    const kids = s.mode === 'kids', n = kids ? s.kids : s.people; put($('[data-many]'), kids ? tr('Сколько детей?') : tr('Сколько вас?')); put($('.bk-count'), n >= 30 ? '30+' : String(n));
    if (plates.childElementCount !== Math.min(n, 14)) plates.replaceChildren(...Array.from({ length: Math.min(n, 14) }, () => document.createElement('i')));
    for (const b of $$('[data-step]', dlg)) b.disabled = b.dataset.step < 0 ? n <= 1 : n >= 30;
    group($('.party', dlg), PARTY.map(p => ({ v: p.id, html: `<b>${tr(p.label)}</b>` })), s.party, v => { s.party = v; render(); });
    group($('.flavours', dlg), [...venue.cakes.list.map(c => ({ v: c, html: `<b>${tr(c)}</b>` })), { v: '', html: `<b>${tr('Посоветуйте')}</b>` }], s.cake || '', v => { s.cake = v || null; render(); });
    note.placeholder = s.mode === 'cake' ? tr('Например, что написать на торте') : kids ? tr('Например, имениннику пять лет') : tr('Например, приедем с\u00a0коляской');
    put($('[data-kg]'), `${kilos(s.kg)}\u00a0${tr('кг')}`); put($('[data-cakesum]'), `${tr('примерно')} ${cakePrice(s)}`); for (const b of $$('[data-kgstep]', dlg)) b.disabled = b.dataset.kgstep < 0 ? s.kg <= 1 : s.kg >= 10;
    const w = $('.wishes', dlg); if (!w.childElementCount) w.innerHTML = WISHES.map(x => `<button type="button" data-v="${x.id}"><b>${tr(x.label)}</b></button>`).join(''); for (const b of w.children) b.setAttribute('aria-pressed', picked.has(b.dataset.v));
    const eat = $('[data-eat]'); eat.hidden = !(s.breakfast && s.mode === 'table'); if (!eat.hidden) put($('span', eat), foods(s.breakfast.list));
    const msg = message(s), call = kids ? venue.kidsPhone : venue.phone; put(text, msg);
    const html = `<a class="btn" target="_blank" rel="noopener" href="${waLink(msg)}">${tr('Отправить в\u00a0WhatsApp')}</a><a class="btn line" href="tel:${call.tel}">${call.label.replace(/ /g, '\u00a0')}</a><button type="button" class="bk-copy" data-copy>${tr('Скопировать текст')}</button>`;
    if (go.dataset.key !== html) { go.dataset.key = html; go.innerHTML = html; }
    $('[data-sum]').innerHTML = s.mode === 'cake' ? `${kilos(s.kg)}\u00a0${tr('кг')}<br>${neat(`${dayNumber(s.date)}, ${s.time}`)}` : `${tr(kids ? plural(n, '{n} ребёнок', '{n} ребёнка', '{n} детей') : plural(n, '{n} гость', '{n} гостя', '{n} гостей'), { n: n >= 30 ? '30+' : n })}<br>${neat(`${dayNumber(s.date)}, ${s.time}`)}`;
  }

  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const st = e.target.closest('[data-step]'), kg = e.target.closest('[data-kgstep]'), c = e.target.closest('[data-copy]'), w = e.target.closest('.wishes button'), off = e.target.closest('[data-noeat]');
    if (st) { const k = s.mode === 'kids' ? 'kids' : 'people'; s[k] = clamp(s[k] + +st.dataset.step, 1, 30); render(); }
    if (kg) { s.kg = clamp(s.kg + +kg.dataset.kgstep, 1, 10); render(); }
    if (w) { picked.has(w.dataset.v) ? picked.delete(w.dataset.v) : picked.add(w.dataset.v); render(); }
    if (off) { s.breakfast = null; render(); }
    if (c) { const ok = copy(text.textContent); c.textContent = ok ? tr('Скопировано') : tr('Не вышло, выделите текст'); said.textContent = c.textContent; setTimeout(() => { c.textContent = tr('Скопировать текст'); said.textContent = ''; }, 2400); }
  });
  note.addEventListener('input', render);

  /* ---------- «К сообщению»: видно, пока ответ ниже экрана ---------- */
  const next = $('[data-next]'), pane = $('.bk', dlg);
  new IntersectionObserver(es => next.classList.toggle('gone', es.at(-1).isIntersecting || es.at(-1).boundingClientRect.top < 0), { root: pane, rootMargin: '0px 0px -22% 0px' }).observe($('.bk-answer'));
  next.addEventListener('click', () => { const a = pane.scrollTop, b = Math.min(pane.scrollHeight - pane.clientHeight, a + $('.bk-answer').getBoundingClientRect().top - 40); tween(560, k => { pane.scrollTop = a + (b - a) * k; }, inOutCubic); text.focus({ preventScroll: true }); });

  /* ---------- открыть и закрыть ---------- */
  function open(p = {}, from = null) {
    if (dlg.open) return; opener = from; const t = now(); s ||= initial(t);
    if (p.mode) turn(p.mode === 'breakfast' ? 'table' : p.mode); if (p.branch) s.branch = p.branch;
    if (p.breakfast) { s.breakfast = p.breakfast; const m = mins(s.time); if (m < 360 || m > 690) { const d = initial(t); if (d.date === today(t) && mins(d.time) > 690) s.date = days(t, 2)[1].date; s.time = '10:00'; } }
    y0 = scrollY; document.documentElement.classList.add('booked'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    render(); pane.scrollTop = 0; dlg.scrollTop = 0; dlg.classList.remove('in'); void dlg.offsetWidth; dlg.classList.add('in'); face.ready.then(() => spring()); draw();
    $('[data-close]', dlg).focus({ preventScroll: true });
    try { history.pushState({ booking: 1 }, ''); pushed = true; } catch { pushed = false; }
    clearInterval(tick); tick = setInterval(() => { if (!document.hidden) { render(); draw(); } }, 30000);
  }
  function shut() {
    const page = document.documentElement.classList; if (!page.contains('booked')) return;
    clearInterval(tick); page.remove('booked'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
    if (Math.abs(scrollY - y0) > 2) scrollTo({ top: y0, behavior: 'instant' });
    (opener?.isConnected ? opener : $('[data-main]') || document.body).focus({ preventScroll: true });
  }
  // Любое закрытие идёт через историю, чтобы кнопка «Назад» и крестик вели себя одинаково
  function close() { if (pushed) { pushed = false; const y = y0; try { history.scrollRestoration = 'manual'; history.back(); } catch { shut(); } setTimeout(() => { shut(); if (Math.abs(scrollY - y) > 2) scrollTo({ top: y, behavior: 'instant' }); }, 60); } else shut(); }
  addEventListener('popstate', () => { pushed = false; shut(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => { if (document.documentElement.classList.contains('booked')) close(); });
  addEventListener('resize', () => { if (dlg.open) draw(); });

  return { open, close };
}
