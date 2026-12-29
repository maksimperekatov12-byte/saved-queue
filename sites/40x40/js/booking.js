// Бронь: дом, в котором каждый гость зажигает своё окно. Логика заявки лежит в request.js, здесь только вид и касания.
import { venue } from './venue.js';
import { nights, whenLine, minutes, nightNow, isOpen, canComeNow, plural, dayNumber } from './night.js';
import { tr, T, neat, lang } from './tr.js';
import { OCCASIONS, initial, suggest, money, lateBooking, primary, message, invite, waLink, shareLink, copy } from './request.js';
import { reduce, tween, inOutCubic } from './core.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PLACES = [{ id: 'hall', label: T('Зал') }, { id: 'cabin', label: T('Кабинка') }, { id: '', label: T('Подскажите') }];
const TIMES = ['18:00', '19:00', '20:00', '21:00', '22:00', '23:00', '00:00', '01:00'];
const order = t => { const h = +t.slice(0, 2); return (h < 6 ? h + 24 : h) * 60 + +t.slice(3); };
const nice = n => n.toLocaleLowerCase(lang).replace(/(^|[ -])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase(lang));

export function createBooking({ now }) {
  const dlg = $('#booking'), range = $('#people'), seats = $('.seats-grid'), count = $('.bk-count');
  const guest = $('[data-guest]'), guestInput = $('input', guest), text = $('[data-text]'), go = $('[data-go]'), said = $('[data-said]');
  let s = null, opener = null, pushed = false, guestName = '', picked = new Set(), lit = 0, y0 = 0, tick = 0;

  /* ---------- окна дома ---------- */
  seats.innerHTML = Array.from({ length: 30 }, (_, i) => `<i><svg><use href="#g${(i * 5 + (i >> 2)) % 3}"/></svg></i>`).join('');
  const cells = [...seats.children];

  function group(el, list, value, pick) {
    const old = new Map([...el.children].map(b => [b.dataset.v, b]));
    const same = old.size === list.length && list.every(o => old.has(o.v) && old.get(o.v).dataset.k === (o.k || ''));
    if (!same) {
      el.replaceChildren(...list.map(o => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.v = o.v; b.dataset.k = o.k || ''; b.innerHTML = o.html; b.setAttribute('role', 'radio');
        if (o.name) b.setAttribute('aria-label', o.name);
        if (o.cls) b.className = o.cls;
        return b;
      }));
      el.onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.v); };
      el.onkeydown = e => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
        e.preventDefault(); const all = [...el.children], i = (all.indexOf(document.activeElement) + k + all.length) % all.length;
        pick(all[i].dataset.v); el.children[i]?.focus();
      };
    }
    let any = false;
    for (const b of el.children) {
      const on = b.dataset.v === value; any ||= on;
      if (b.getAttribute('aria-checked') !== String(on)) { b.setAttribute('aria-checked', on); if (on && same) flip(b); }
      b.tabIndex = on ? 0 : -1;
    }
    if (!any && el.firstElementChild) el.firstElementChild.tabIndex = 0;
  }
  // свет включили: лампа моргнула и загорелась
  const flip = (el, delay = 0) => reduce || el.animate([{ filter: 'brightness(.35)' }, { filter: 'brightness(1.5)', offset: .3 }, { filter: 'brightness(.7)', offset: .48 }, { filter: 'brightness(1)' }], { duration: 420, delay, fill: 'backwards', easing: 'ease-out' });

  function people(n, silent) {
    n = Math.max(1, Math.min(30, n)); s.people = n; range.value = n;
    range.setAttribute('aria-valuetext', n === 30 ? tr('30 и больше') : String(n));
    const a = Math.min(lit, n), b = Math.max(lit, n);
    cells.forEach((c, i) => {
      c.classList.toggle('on', i < n);
      if (!silent && i >= a && i < b) flip(c, (n > lit ? i - a : b - 1 - i) * 22);
    });
    if (lit !== n) count.textContent = n === 30 ? '30+' : n;
    for (const b of $$('[data-step]', dlg)) b.disabled = b.dataset.step < 0 ? n === 1 : n === 30;
    lit = n;
  }

  /* ---------- состояние ---------- */
  function timesFor(date) {
    const t = now(), tonight = date === nightNow(t), m = minutes(t), cur = m < 360 ? m + 1440 : m;
    const list = TIMES.filter(x => !tonight || !isOpen(t) || order(x) >= cur + 15);
    return { list, canNow: tonight && canComeNow(t) };
  }
  function fix() {
    const { list, canNow } = timesFor(s.date);
    if (s.time === 'now' ? !canNow : !list.includes(s.time)) s.time = s.time !== 'now' && list.length && s.date === nightNow(now()) ? list[0] : list.includes('19:00') ? '19:00' : list[0] || 'now';
  }
  const names = () => {
    const w = venue.wishes.filter(x => picked.has(x.id) && (!x.only || x.only.includes(s.date))).map(x => x.text);
    if (s.occasion === 'birthday' && guestName) w.unshift({ text: T('Именинник: {name}.'), name: nice(guestName) });
    return w;
  };

  function render() {
    const t = now(); fix(); s.wishes = names();
    group($('.dates', dlg), nights(t, 14).map(n => ({ v: n.date, k: n.label, cls: n.weekend ? 'we' : '', name: neat(`${n.label}, ${n.full}`), html: `<b>${n.day}</b><small>${n.wd}</small>` })), s.date, v => { s.date = v; render(); });
    const { list, canNow } = timesFor(s.date);
    group($('.times', dlg), [...(canNow ? [{ v: 'now', html: `<b>${tr('Едем сейчас')}</b>`, cls: 'now' }] : []), ...list.map(x => ({ v: x, html: `<b>${x}</b>`, cls: 't' + x.slice(0, 2) }))], s.time, v => { s.time = v; render(); });
    group($('.places', dlg), PLACES.map(p => ({ v: p.id, html: `<b>${tr(p.label)}</b>` })), s.place || '', v => { s.place = v || null; render(); });
    group($('.occasions', dlg), OCCASIONS.map(o => ({ v: o.id, html: `<b>${tr(o.label)}</b>` })), s.occasion, v => { s.occasion = v; render(); });
    guest.hidden = s.occasion !== 'birthday';

    const line = s.time === 'now' ? tr('Сегодня, едем сейчас') : whenLine(s.date, s.time);
    put($('[data-when]'), line[0].toUpperCase() + line.slice(1));
    $('[data-sum]').innerHTML = `${tr(plural(s.people, '{n} гость', '{n} гостя', '{n} гостей'), { n: s.people === 30 ? '30+' : s.people })}<br>${s.time === 'now' ? tr('сейчас') : neat(`${dayNumber(s.date)}, ${s.time}`)}`;
    const late = lateBooking(s, t); $('[data-late]').hidden = !late;

    const fit = suggest(s);
    put($('[data-title]'), fit.title); put($('[data-why]'), fit.why);
    const m = money(s).map(x => `<div><dt>${x.label}</dt><dd>${x.value}</dd></div>`).join(''), box = $('[data-money]');
    if (box.innerHTML !== m) box.innerHTML = m;
    put($('[data-prices]'), tr(venue.prices)); put($('[data-rules]'), neat(`${tr(venue.entry)} ${tr(venue.late)}`));

    const wl = $('.wishes', dlg), show = venue.wishes.filter(w => (!w.only || w.only.includes(s.date)) && !(w.id === 'greet' && s.occasion === 'birthday'));
    if ([...wl.children].map(b => b.dataset.v).join() !== show.map(w => w.id).join()) wl.innerHTML = show.map(w => `<button type="button" data-v="${w.id}"><b>${tr(w.label)}</b></button>`).join('');
    for (const b of wl.children) b.setAttribute('aria-pressed', picked.has(b.dataset.v));

    const msg = message(s, t); put(text, msg);
    const first = primary(s, t), phone = venue.phones[0];
    const wa = `<a class="act a-wa" target="_blank" rel="noopener" href="${waLink(msg)}"><b>${tr('Написать в\u00a0WhatsApp')}</b></a>`;
    const call = `<a class="act a-call" href="tel:${phone.tel}"><b>${tr('Позвонить')}</b><span>${phone.label.replace(/ /g, '\u00a0')}</span></a>`;
    const html = (first === 'call' ? call + wa : wa + call)
      + `<button type="button" class="act small" data-copy="text"><b>${tr('Скопировать')}</b></button>`
      + `<a class="act small" target="_blank" rel="noopener" href="${shareLink(invite(s, t))}"><b>${tr('Позвать друзей')}</b></a>`;
    if (go.dataset.key !== html) { go.dataset.key = html; go.innerHTML = html; }
  }
  const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };

  $('.wishes', dlg).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    picked.has(b.dataset.v) ? picked.delete(b.dataset.v) : picked.add(b.dataset.v); flip(b); render();
  });
  guestInput.addEventListener('input', () => { guestName = guestInput.value.trim().slice(0, 14); render(); });
  guestInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); guestInput.blur(); } });
  range.addEventListener('input', () => { people(+range.value); render(); });
  $('.bk-many', dlg).addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) { people(s.people + +b.dataset.step); render(); } });

  /* ---------- места: коснуться или провести пальцем ---------- */
  let drag = null;
  const seatAt = e => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.seats-grid i'); return c ? cells.indexOf(c) + 1 : 0; };
  seats.addEventListener('pointerdown', e => { drag = e.pointerId; if (e.pointerType === 'mouse') { const n = seatAt(e); if (n) { people(n); render(); } } });
  seats.addEventListener('pointermove', e => { if (drag !== e.pointerId || (e.pointerType === 'mouse' && !e.buttons)) return; const n = seatAt(e); if (n && n !== s.people) { people(n); render(); } });
  seats.addEventListener('click', e => { const n = seatAt(e); if (n) { people(n); render(); } });
  addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });

  /* ---------- копирование ---------- */
  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const c = e.target.closest('[data-copy]'); if (!c) return;
    const ok = copy(text.textContent), b = $('b', c); b.textContent = ok ? tr('Скопировано') : tr('Не вышло, выделите текст'); flip(c); said.textContent = b.textContent;
    setTimeout(() => { b.textContent = tr('Скопировать'); said.textContent = ''; }, 2400);
  });

  /* ---------- «К сообщению»: видно, пока ответ ниже экрана ---------- */
  const next = $('[data-next]'), pane = $('.bk', dlg);
  new IntersectionObserver(es => next.classList.toggle('gone', es.at(-1).isIntersecting || es.at(-1).boundingClientRect.top < 0), { root: pane, rootMargin: '0px 0px -22% 0px' }).observe($('.bk-answer'));
  next.addEventListener('click', () => {
    const y0 = pane.scrollTop, y1 = Math.min(pane.scrollHeight - pane.clientHeight, y0 + $('.bk-answer').getBoundingClientRect().top - 56);
    tween(560, k => { pane.scrollTop = y0 + (y1 - y0) * k; }, inOutCubic); $('[data-text]').focus({ preventScroll: true });
  });

  /* ---------- открыть и закрыть ---------- */
  function open(p = {}, from = null) {
    if (dlg.open) return;
    opener = from; const t = now();
    if (!s) { s = initial(t); if (p.occasion === undefined) s.occasion = 'just'; }
    if (p.date) { s.date = p.date; if (s.time === 'now') s.time = '19:00'; }
    if (s.date < nightNow(t)) Object.assign(s, { date: initial(t).date, time: initial(t).time });
    if (p.occasion) s.occasion = p.occasion;
    if (p.place !== undefined) s.place = p.place || null;
    if (p.santa) picked.add('santa');
    if (p.name) { guestName = p.name; guestInput.value = nice(p.name); }
    lit = 0; people(s.people, true); render();
    y0 = scrollY;
    document.documentElement.classList.add('booked');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    dlg.scrollTop = 0; $('.bk', dlg).scrollTop = 0;
    dlg.classList.remove('in'); void dlg.offsetWidth; dlg.classList.add('in');
    if (!reduce) cells.slice(0, s.people).forEach((c, i) => flip(c, 260 + i * 70));
    $('[data-close]', dlg).focus({ preventScroll: true });
    try { history.pushState({ booking: 1 }, ''); pushed = true; } catch { pushed = false; }
    clearInterval(tick); tick = setInterval(() => { if (!document.hidden) render(); }, 30000);
  }
  function shut() {
    const page = document.documentElement.classList; if (!page.contains('booked')) return;
    clearInterval(tick); page.remove('booked');
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
    if (Math.abs(scrollY - y0) > 2) scrollTo({ top: y0, behavior: 'instant' });
    (opener?.isConnected ? opener : $('[data-main]')).focus({ preventScroll: true });
  }
  // Любое закрытие идёт через историю, чтобы кнопка «Назад» и крестик вели себя одинаково
  function close() { if (pushed) { pushed = false; const y = y0; try { history.scrollRestoration = 'manual'; history.back(); } catch { shut(); } setTimeout(() => { shut(); if (Math.abs(scrollY - y) > 2) scrollTo({ top: y, behavior: 'instant' }); }, 60); } else shut(); }
  addEventListener('popstate', () => { pushed = false; shut(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  // браузер иногда закрывает окно сам (второй Escape, жест «Назад»): страницу всё равно возвращаем
  dlg.addEventListener('close', () => { if (document.documentElement.classList.contains('booked')) close(); });

  return { open, close };
}
