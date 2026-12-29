// Бронь: полноэкранный лист. Всё, что человек выбрал, сразу превращается в ответ и готовое сообщение.
import { venue } from './venue.js';
import { nights, nightNow, minutes, canComeNow, isOpen, plural, dayMonth } from './night.js';
import { tr, neat } from './tr.js';
import { OCCASIONS, initial, suggest, money, primary, message, invite, waLink, copy, placeById } from './request.js';
import { meanderPath, meanderFrame } from './friezes.js';
import { dish } from './dish.js';
import { reduce } from './core.js';

const box = document.getElementById('book'), $ = s => box.querySelector(s), $$ = s => [...box.querySelectorAll(s)];
const now = () => Date.now(), MIN = 2, MAX = 30, KEYS = 15;
const EVENING = ['18:00', '19:00', '20:00', '21:00', '22:00', '23:00'], LATE = ['00:00', '01:00', '02:00', '03:00'];
let S = null, built = false, back = null, pushed = false, emblem = null, late = false, touchedPeople = false, closing = false, open = false;
export const isBooking = () => open;
export function setEmblems(fn) { emblem = fn; if (built) paintEmblems(); }
const paintEmblems = () => $$('[data-em]').forEach(el => { el.innerHTML = emblem && el.dataset.em ? emblem(el.dataset.em) : ''; });

/* ---------- разметка ---------- */
const radio = (name, value, inner, cls = 'chip', label = '') => `<label class="${cls}"><input class="vh" type="radio" name="${name}" value="${value}"${label ? ` aria-label="${label}"` : ''}><span${label ? ' aria-hidden="true"' : ''}>${inner}</span></label>`;
function build() {
  built = true;
  const track = `<svg viewBox="0 0 ${KEYS * 8} 7" preserveAspectRatio="none" aria-hidden="true"><path d="${meanderPath(KEYS, 1, .5, .5)}" fill="none" stroke="currentColor" stroke-linecap="square"/></svg>`;
  box.innerHTML = `
  <div class="book__top" aria-hidden="true"></div>
  <div class="book__scroll">
    <div class="book__form">
      <h2 id="book-h" tabindex="-1">${tr('Кого ждать на\u00a0Олимпе?')}</h2>
      <fieldset class="f f--count"><legend class="vh">${tr('Сколько вас')}</legend>
        <div class="count"><button type="button" class="count__b" data-step="-1" aria-label="${tr('Меньше гостей')}"><i></i></button><output class="count__n" for="people"><b></b></output><button type="button" class="count__b count__b--plus" data-step="1" aria-label="${tr('Больше гостей')}"><i></i></button></div>
        <p class="count__w" aria-hidden="true"></p>
        <div class="track"><div class="track__bg">${track}</div><div class="track__on">${track}</div><input id="people" type="range" min="${MIN}" max="${MAX}" step="1" aria-label="${tr('Сколько вас')}"></div>
      </fieldset>
      <fieldset class="f"><legend>${tr('Когда')}</legend>
        <div class="days" tabindex="-1"></div>
        <p class="f__note" data-day></p>
        <div class="chips" data-times></div>
      </fieldset>
      <fieldset class="f"><legend>${tr('Повод')}</legend><div class="chips">${OCCASIONS.map(o => radio('occasion', o.id, tr(o.label))).join('')}</div></fieldset>
      <fieldset class="f"><legend>${tr('Кабинка')}</legend><div class="meds">
        ${radio('place', '', `<i class="med med--free"><b>?</b></i><em>${tr('Подберите сами')}</em>`, 'medal')}
        ${venue.places.map(p => radio('place', p.id, `<i class="med${p.kind === 'hall' ? ' med--hall' : ''}" data-em="${p.kind === 'hall' ? '' : p.id}">${p.kind === 'hall' ? '' : ''}</i><em>${tr(p.name)}</em>`, 'medal')).join('')}</div></fieldset>
      <fieldset class="f"><legend>${tr('Добавить к\u00a0сообщению')}</legend><div class="chips" data-wishes></div></fieldset>
    </div>
    <section class="ans clay" aria-label="${tr('Что получилось')}" tabindex="-1">
      <div class="ans__in">
        <div class="ans__em" aria-hidden="true"></div>
        <h3 class="ans__t"></h3>
        <p class="ans__why"></p>
        <button class="btn btn--line ans__better" type="button" hidden></button>
        <dl class="ans__money"></dl>
        <p class="ans__entry"></p>
        <div class="msg"><svg class="msg__f" aria-hidden="true"></svg><h4>${tr('Готовое сообщение')}</h4><p class="msg__t"></p></div>
        <div class="ans__do"></div>
        <p class="ans__note">${tr('Бронь действует, когда администратор её подтвердит.')}</p>
        <button class="ans__inv" type="button">${tr('Скопировать приглашение для\u00a0друзей')}</button>
      </div>
    </section>
  </div>
  <button class="book__x" type="button" aria-label="${tr('Закрыть')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4L20 20M20 4L4 20"/></svg></button>
  <div class="book__bar"><p></p><button class="btn" type="button">${tr('К сообщению')}</button><span class="book__go"></span></div>
  <p class="vh" role="status" aria-live="polite" data-live></p>`;
  if (emblem) paintEmblems();

  box.addEventListener('input', e => {
    const { name, value, id, checked } = e.target;
    if (id === 'people') count(+value);
    else if (name === 'date') { S.date = value; late = false; days(); }
    else if (name === 'time') { if (value === 'late') { late = true; S.time = lateSlots()[0]; } else S.time = value; }
    else if (name === 'occasion') { S.occasion = value; if (value === 'duo') { touchedPeople = true; S.people = 2; } }
    else if (name === 'place') S.place = value || null;
    else if (name === 'wish') { const w = venue.wishes.find(w => w.id === value).text; S.wishes = checked ? [...S.wishes, w] : S.wishes.filter(t => t !== w); }
    render();
  });
  box.addEventListener('click', e => {
    const st = e.target.closest('[data-step]');
    if (st) { count(S.people + +st.dataset.step); render(); }
    if (e.target.closest('.book__x')) close();
    if (e.target.closest('.ans__better')) { S.place = null; render(); $('.ans__t').scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
    if (e.target.closest('.book__bar .btn')) { $('.ans').scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); $('.ans').focus({ preventScroll: true }); }
    const c = e.target.closest('[data-copy]');
    if (c) said(c, copy(message(S, now())));
    const i = e.target.closest('.ans__inv');
    if (i) said(i, copy(invite(S, now())));
  });
  box.addEventListener('cancel', e => { e.preventDefault(); close(); });
  box.addEventListener('close', () => { if (open) finish(); });
  $('.days').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.shiftKey) $('.days').scrollLeft += e.deltaY; }, { passive: true });
  // Планка внизу: сначала ведёт к сообщению, у сообщения сама становится кнопкой отправки, пока на экран не выйдет большая
  const watch = (el, cls, rootMargin, threshold = 0) => new IntersectionObserver(([x]) => box.classList.toggle(cls, x.isIntersecting), { root: $('.book__scroll'), rootMargin, threshold }).observe(el);
  watch($('.ans'), 'seen', '0px 0px -35% 0px'); watch($('.ans__do'), 'done', '0px 0px -56px 0px'); watch($('.ans'), 'top', '0px 0px -99.5% 0px');
  new ResizeObserver(frame).observe($('.msg'));
}
function said(b, ok) {
  const was = b._was ||= b.innerHTML; b.textContent = ok ? tr('Скопировано') : tr('Выделите текст вручную');
  $('[data-live]').textContent = b.textContent; clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = was; }, 2200);
}
// Рамка из меандра подгоняется под целое число шагов
function frame() {
  const m = $('.msg'), w = m.clientWidth, h = m.clientHeight; if (!w) return;
  const c = w < 520 ? 2.4 : 3, nx = Math.max(2, Math.round((w / c - 7) / 8)), ny = Math.max(2, Math.round((h / c - 7) / 8)), f = meanderFrame(nx, ny);
  const s = $('.msg__f'); s.setAttribute('viewBox', `-.5 -.5 ${f.W + 1} ${f.H + 1}`); s.setAttribute('preserveAspectRatio', 'none'); s.innerHTML = `<path d="${f.d}"/>`;
}

// Гостей меняют руками: «вдвоём» остаётся, только пока вас двое
function count(n) { touchedPeople = true; S.people = Math.min(MAX, Math.max(MIN, n)); if (S.occasion === 'duo' && S.people !== 2) S.occasion = 'just'; }

/* ---------- даты и часы ---------- */
const list = () => nights(now(), 21);
function days() {
  const el = $('.days');
  if (el.dataset.from !== list()[0].date + list()[0].label) {
    el.dataset.from = list()[0].date + list()[0].label;
    el.innerHTML = list().map(n => radio('date', n.date, `${dish()}<b>${n.day}</b><em>${n.label}</em>`, 'day' + (n.weekend ? ' day--we' : '') + (venue.showDates.includes(n.date) ? ' day--show' : ''), n.full)).join('');
  }
  if (!list().some(n => n.date === S.date)) S.date = list()[0].date;
}
const tonight = () => S.date === nightNow(now()) && isOpen(now());
const mark = s => { const h = +s.slice(0, 2); return (h < 6 ? h + 24 : h) * 60; };
const ahead = slots => { if (!tonight()) return slots; let m = minutes(now()); if (m < 360) m += 1440; return slots.filter(s => mark(s) >= m + 30); };
const lateSlots = () => ahead(LATE);
function times() {
  const can = S.date === nightNow(now()) && canComeNow(now()), ev = ahead(EVENING), lt = lateSlots();
  if (S.time === 'now' && !can) S.time = '19:00';
  if (S.time !== 'now' && !ev.includes(S.time) && !lt.includes(S.time)) S.time = can ? (ev[0] || 'now') : ev[0] || lt[0];
  if (lt.includes(S.time) || !ev.length) late = true;
  const all = [...(can ? [['now', tr('Едем сейчас')]] : []), ...ev.map(t => [t, t]), ...(late ? lt.map(t => [t, t]) : lt.length ? [['late', tr('Позже')]] : [])];
  $('[data-times]').innerHTML = all.map(([v, l]) => radio('time', v, l)).join('');
}
function wishes() {
  const el = $('[data-wishes]'), fit = venue.wishes.filter(w => !w.only || w.only.includes(S.date));
  S.wishes = S.wishes.filter(t => fit.some(w => w.text === t));
  const key = fit.map(w => w.id).join();
  if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = fit.map(w => `<label class="chip"><input class="vh" type="checkbox" name="wish" value="${w.id}"><span>${tr(w.label)}</span></label>`).join(''); }
  $$('[name=wish]').forEach(i => { i.checked = S.wishes.includes(venue.wishes.find(w => w.id === i.value).text); });
}

/* ---------- ответ ---------- */
let shownPeople = 0, liveT = 0, liveWas = '';
function render() {
  const t = now(), again = document.activeElement?.name === 'time' ? S.time : null;
  times(); wishes();
  if (again) $$('[name=time]').find(i => i.value === S.time)?.focus({ preventScroll: true });
  const pick = (n, v) => $$(`[name=${n}]`).forEach(i => { i.checked = i.value === (v ?? ''); });
  pick('date', S.date); pick('time', S.time); pick('occasion', S.occasion); pick('place', S.place);

  const n = S.people, num = $('.count__n b'), words = tr(plural(n, 'гость', 'гостя', 'гостей'));
  num.textContent = n >= MAX ? MAX + '+' : n; $('.count__w').textContent = n >= MAX ? tr('гостей и больше') : words;
  const range = $('#people'); range.value = n; range.setAttribute('aria-valuetext', `${n} ${words}`);
  $('.track').style.setProperty('--p', ((n - MIN) / (MAX - MIN)).toFixed(4));
  $('[data-step="-1"]').disabled = n <= MIN; $('[data-step="1"]').disabled = n >= MAX;
  if (shownPeople && shownPeople !== n && !reduce) num.animate([{ transform: `translateY(${n > shownPeople ? -34 : 24}%)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.4,0,.8,.5)' });
  shownPeople = n;

  const day = list().find(d => d.date === S.date) || list()[0], show = venue.showDates.includes(S.date);
  $('[data-day]').textContent = neat(day.full[0].toUpperCase() + day.full.slice(1) + (show ? `. ${tr('В этот вечер греческое шоу')}` : ''));

  const fit = suggest(S);
  $('.ans__t').textContent = fit.title;
  $('.ans__t').classList.toggle('long', fit.title.length > 11);
  $('.ans__why').textContent = fit.why.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');
  const bt = $('.ans__better'); bt.hidden = !fit.better; if (fit.better) bt.textContent = tr('Подобрать другую');
  const ids = fit.many ? (n <= 7 ? ['athena', 'aphrodite'] : ['hera', 'zeus', 'poseidon']) : fit.place.kind === 'hall' ? [] : [fit.place.id];
  const em = $('.ans__em'), ek = ids.join(); if (em.dataset.k !== ek + !!emblem) { em.dataset.k = ek + !!emblem; em.innerHTML = emblem ? ids.map(i => `<i class="med">${emblem(i)}</i>`).join('') : ''; em.hidden = !ids.length; }
  const m = money(S);
  $('.ans__money').innerHTML = m.map(x => `<div><dt>${x.label}</dt><dd><b>${x.value}</b>${x.note ? `<span>${x.note}</span>` : ''}</dd></div>`).join('') + `<div class="ans__pr">${m.length ? tr(venue.prices) : tr('Цену на\u00a0этот вечер назовёт администратор.')}</div>`;
  $('.ans__entry').textContent = tr(venue.entry);
  const text = message(S, t); $('.msg__t').textContent = text.replace(/(^|[\s«(])([а-яё]{1,2}) (?=\S)/gim, '$1$2\u00a0').replace(/(\d) (?=[а-яё])/gi, '$1\u00a0');     // только на экране: предлоги не висят на конце строки
  const ph = venue.phones[0];
  const wa = c => `<a class="btn ${c}" href="${waLink(text)}" target="_blank" rel="noopener">${tr('Написать в\u00a0WhatsApp')}</a>`;
  const call = c => `<a class="btn ${c}" href="tel:${ph.tel}">${tr('Позвонить')}<span>${ph.label.replace(/ /g, '\u00a0')}</span></a>`;
  $('.ans__do').innerHTML = (primary(S, t) === 'call' ? call('btn--big') + wa('btn--line') : wa('btn--big') + call('btn--line')) + `<button class="btn btn--line" type="button" data-copy>${tr('Скопировать')}</button>`;
  $('.book__go').innerHTML = primary(S, t) === 'call' ? `<a class="btn" href="tel:${ph.tel}">${tr('Позвонить')}</a>` : `<a class="btn" href="${waLink(text)}" target="_blank" rel="noopener">${tr('Написать в\u00a0WhatsApp')}</a>`;
  $('.book__bar p').innerHTML = `<b>${n >= MAX ? '30+' : n}\u00a0${words}</b> ${S.time === 'now' ? tr('едем сейчас') : neat(`${dayMonth(S.date)}, ${S.time}`)}`;

  const live = `${fit.title}. ${$('.ans__why').textContent}`;
  if (open) keep();
  if (live !== liveWas) { liveWas = live; clearTimeout(liveT); liveT = setTimeout(() => { $('[data-live]').textContent = live; }, 700); }
}

/* ---------- открыть и закрыть ---------- */
export function openBooking(preset = {}, from = document.activeElement) {
  if (open) return;
  if (!built) build();
  back = from; const t = now();
  if (!S) S = initial(t);
  if (preset.occasion) S.occasion = preset.occasion;
  if (preset.date) { S.date = preset.date; if (S.time === 'now') S.time = '19:00'; }
  if (preset.place !== undefined || preset.occasion || preset.date) S.place = placeById(preset.place) ? preset.place : null;
  // Число гостей подсказываем вместе с кабинкой или поводом и только пока его не трогали. Просто открыть бронь снова: всё как было
  if (!touchedPeople && (preset.place || preset.occasion || preset.date)) S.people = preset.people || { apollo: 4, ares: 15 }[preset.place] || 6;
  if (S.occasion === 'duo' && S.people !== 2) S.occasion = 'just';
  if (preset.wish) { const w = venue.wishes.find(w => w.id === preset.wish); if (w && !S.wishes.includes(w.text)) S.wishes = [...S.wishes, w.text]; }
  late = false; shownPeople = 0; closing = false;
  days(); render();
  box.classList.remove('bye'); box.showModal ? box.showModal() : box.setAttribute('open', '');
  open = true; document.documentElement.classList.add('locked');
  $('.book__scroll').scrollTop = 0; $('#book-h').focus({ preventScroll: true });
  const d = $('[name=date]:checked')?.closest('.day'); if (d) $('.days').scrollLeft = d.offsetLeft - ($('.days').clientWidth - d.offsetWidth) / 2;
  frame();
  try { if (history.state?.olymp !== 'book') history.pushState({ olymp: 'book' }, ''); pushed = true; } catch { pushed = false; }
  keep();
}
// Страницу обновили при открытой брони: открываем её снова с тем же выбором
const keep = () => { try { sessionStorage.setItem('olymp-book', JSON.stringify({ ...S, touchedPeople })); } catch { /* без памяти тоже работает */ } };
export function restoreBooking() {
  if (history.state?.olymp !== 'book') return;
  let old = null; try { old = JSON.parse(sessionStorage.getItem('olymp-book')); } catch { /* начнём заново */ }
  if (!old || !(old.people >= MIN && old.people <= MAX) || !OCCASIONS.some(o => o.id === old.occasion)) { history.replaceState(null, ''); return; }
  const base = initial(now()); touchedPeople = !!old.touchedPeople;
  S = { ...base, people: old.people, date: String(old.date), time: String(old.time), occasion: old.occasion, place: placeById(old.place) ? old.place : null, wishes: Array.isArray(old.wishes) ? old.wishes.filter(t => venue.wishes.some(w => w.text === t)) : [] };
  openBooking({}, null);
}
function finish() {
  open = false; closing = false; document.documentElement.classList.remove('locked');
  back?.isConnected && back.focus?.({ preventScroll: true });
}
function close(viaHistory = false) {
  if (!open || closing) return;
  closing = true;
  if (pushed && !viaHistory) { pushed = false; try { if (history.state?.olymp === 'book') history.back(); } catch { /* остаёмся на месте */ } }
  pushed = false;
  const end = () => { open = false; box.close ? box.close() : box.removeAttribute('open'); finish(); };
  if (reduce) return end();
  box.classList.add('bye'); setTimeout(end, 340);
}
addEventListener('popstate', () => { if (open) close(true); });
setInterval(() => { if (open && !document.hidden) { days(); render(); } }, 60000);
