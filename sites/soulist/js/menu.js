// Soulist, меню: то, что добавляет скрипт. Без него страница остаётся целой: блюда и цены на месте, ссылки ведут к разделам, снимок открывается картинкой.
const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const html = document.documentElement, lang = html.lang, look = $('#look'), say = look.dataset;      // lang сразу: автоперевод браузера потом меняет его на свой
const calm = matchMedia('(prefers-reduced-motion: reduce)'), broad = matchMedia('(min-width: 1100px)');
const icon = (d, w = 24) => `<svg viewBox="0 0 ${w} 24" width="${w}" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`, CROSS = icon('M3 3l18 18M21 3L3 21');
const quote = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/* ---------- «Назад» закрывает то, что открыто, а не уводит со страницы ---------- */
let over = null;                                        // как закрыть открытое: список разделов или снимок
// Второе касание из быстрого двойного не должно попасть в то, что только что появилось под пальцем
let hush = 0; const still = () => { hush = performance.now() + 350; };
addEventListener('click', e => { if (e.detail && performance.now() < hush) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// Страницу перезагрузили с открытым снимком или вернулись на неё с брони: лишний шаг не нужен, а место прежнее
if (history.state?.over) { const { y } = history.state; history.replaceState(null, ''); history.scrollRestoration = 'auto'; scrollTo({ top: y, behavior: 'instant' }); }
function cover(close) {
  over = close; still(); history.scrollRestoration = 'manual';
  try { history.pushState({ over: 1, y: scrollY }, ''); } catch { /* останется без шага «назад» */ }
}
// Закрыли сами: лишний шаг истории убирается, и только потом страница едет, куда просили
function uncover(then = () => {}) {
  over = null; still(); if (!history.state?.over) return then();
  let done = false; const once = () => { if (!done) { done = true; then(); } };
  addEventListener('popstate', once, { once: true }); setTimeout(once, 400); history.back();
}
addEventListener('popstate', () => {
  if (over && !history.state?.over) { const close = over; over = null; close(); }
  else if (!over && history.state?.over) history.replaceState(null, '');               // «вперёд» к уже закрытому: открывать нечего
  setTimeout(() => { if (!over) history.scrollRestoration = 'auto'; }, 60);
});
addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });   // сменили язык из списка: «Назад» вернёт к тому же блюду

/* ---------- стойка: касание по части поднимает список её разделов ---------- */
const tabs = $$('.counter nav a'), sheets = () => tabs.map(t => document.getElementById(t.dataset.index)), shade = document.body.appendChild(document.createElement('div'));
shade.className = 'shade'; let up = -1, place = '';

function raise(k) {
  const was = up, all = sheets(), l = all[k]; up = k;
  all.forEach((s, i) => s.classList.toggle('open', i === k));
  tabs.forEach((t, i) => broad.matches ? t.removeAttribute('aria-expanded') : t.setAttribute('aria-expanded', i === k));
  shade.classList.toggle('open', k >= 0);
  if (!l) return;
  if (was < 0) cover(() => raise(-1));
  const here = $('li [aria-current]', l); l.scrollTop = here && here.offsetTop > l.clientHeight * .7 ? here.offsetTop - l.clientHeight / 2 : 0;
}
const lower = then => { if (up >= 0) { raise(-1); uncover(then); } };
const lowerTo = () => { const t = tabs[up]; lower(() => t.focus({ preventScroll: true })); };
function go(hash) {
  const to = document.getElementById(decodeURIComponent(hash.slice(1))), h = to && $('h2, h3', to); if (!to) return;
  try { history.replaceState(null, '', hash); } catch { /* адрес останется прежним */ }
  to.scrollIntoView({ behavior: 'instant', block: 'start' });
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
tabs.forEach((t, k) => {
  t.setAttribute('aria-controls', t.dataset.index);
  t.addEventListener('click', e => {
    if (broad.matches || e.ctrlKey || e.metaKey || e.shiftKey) return;             // на компьютере указатель и так на виду, в начале части
    e.preventDefault(); if (up === k) return lower();
    raise(k); const l = sheets()[k]; l.tabIndex = -1; (e.detail ? l : $('a', l)).focus({ preventScroll: true });     // чтение вслух и клавиатура попадают сразу в список
  });
});
// В поднятом списке есть крестик, языки и дорога на главную: сменить язык можно с любого места меню и остаться в том же разделе
function dress() {
  for (const l of sheets()) if (!$('.shut', l)) {
    const ways = l.appendChild(document.createElement('div')); ways.className = 'ways'; ways.append($('.tongues').cloneNode(true), $('.links .home').cloneNode(true)); l.insertAdjacentHTML('beforeend', `<button class="shut" type="button" aria-label="${say.close}">${CROSS}</button>`);
    l.addEventListener('click', e => {
      const a = e.target.closest('a'); if (e.target.closest('.shut')) return lowerTo();
      if (!a || up < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); lower(() => a.hash ? go(a.hash) : location.assign(a.href + (a.matches('.home') ? '' : place)));
    });
    l.addEventListener('focusout', e => { if (up >= 0 && e.relatedTarget && !l.contains(e.relatedTarget) && !e.relatedTarget.closest('.counter')) lower(); });
  }
}
shade.addEventListener('click', () => lower());
addEventListener('keydown', e => { if (e.key === 'Escape' && up >= 0) lowerTo(); });
broad.addEventListener('change', () => up >= 0 ? lower() : raise(-1)); dress(); raise(-1);

/* ---------- где вы сейчас: карточка на стойке и строка в указателе ---------- */
const now = (a, on) => on ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'), spot = () => document.getElementById(place.slice(1));
const eye = new IntersectionObserver(seen => { for (const { isIntersecting, target: el } of seen) if (isIntersecting) {
  if (el.matches('.group')) place = '#' + el.id;
  else {
    if (!el.matches('.part')) place = ''; else if (!spot() || !el.contains(spot())) place = '#' + el.id;   // начало части, раздел ещё не начался
    tabs.forEach(t => { const on = t.hash === '#' + el.id; t.classList.toggle('now', on); now(t, on); });
  }
  $$('.index li a').forEach(a => now(a, decodeURIComponent(a.hash) === place));
} }, { rootMargin: '-36% 0px -64% 0px' });
const watch = () => { eye.disconnect(); $$('.foyer, .part, .group, .bell').forEach(el => eye.observe(el)); }; watch();

/* ---------- полки за экраном не рисуются: прокрутка легче, а рост полок к этому времени уже запомнен ---------- */
let width = innerWidth, rest = 0;
const settled = () => { html.classList.remove('far'); clearTimeout(rest); rest = setTimeout(() => {
  // То, что рядом с экраном, не трогаем: иначе браузер считает это сдвигом страницы
  $$('.shelf, .bottles').forEach(s => { const r = s.getBoundingClientRect(); s.classList.toggle('near', r.bottom > -innerHeight && r.top < 2 * innerHeight); }); html.classList.add('far');
}, 500); };
document.readyState === 'complete' ? settled() : addEventListener('load', settled);
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; settled(); } });

/* ---------- снимок крупно: та же полка, только во весь экран. За дверью кабинки то же: оба её снимка и бронь ---------- */
let shots = [], track, at = 0, first = 0;
const picture = (src, set, w, h, alt) => `<picture>${set ? `<source type="image/avif" srcset="${set}" sizes="(min-width: 900px) 860px, 100vw">` : ''}<img src="${src}" width="${w}" height="${h}" alt="${quote(alt)}" decoding="async"></picture>`;
function slide(a) {
  const box = a.closest('li, .bill, .cans, .basket, .cake'), of = s => $(s, box)?.innerHTML || '';
  const make = (stand, tag, name, text) => `${stand}<p class="tag${tag ? '' : ' bare'}">${tag}</p><div class="told"><h2>${name}</h2>${text}</div>`;
  if (a.dataset.room) {
    const f = a.getAttribute('href').replace(/-1\.webp$/, ''), name = $('h4', box).firstChild.textContent.trim(), set = n => `${f}-${n}-s.avif 720w, ${f}-${n}.avif 1080w`;
    return make(`<div class="stand-by two">${picture(`${f}-1.webp`, set(1), 1080, 856, name)}${picture(`${f}-2.webp`, set(2), 1080, 572, name)}</div>`, of('.hang'), of('h4'), `<p>${of('.fits')}</p><a class="cta" href="${quote(a.dataset.book)}"${/^https/.test(a.dataset.book) ? ' target="_blank" rel="noopener"' : ''}>${quote(say.book.replace('*', name))}</a>`);
  }
  const img = $('img', a), set = $('source', a)?.srcset, bill = box.matches('.bill'), stand = `<div class="stand-by">${picture(a.href, set, img.getAttribute('width') || 960, img.getAttribute('height') || 720, img.alt)}</div>`;
  if (bill) return make(stand, '', of('.big'), `<div class="about">${$$('.bill-say p:not(.big)', box).map(p => p.outerHTML).join('')}</div>`);
  // На снимке целый раздел, например хлеб: под ним все его строки с ценами
  if (box.matches('.basket')) return make(stand, '', quote(img.alt), `<ul class="lines">${$('.lines', box.parentElement).innerHTML.replace(/ data-id="[^"]*"/g, '')}</ul>`);
  const line = box.matches('.cans') && $$('.line', box.parentElement).find(l => l.textContent.replace(/\s/g, ' ').includes(img.alt));
  return make(stand, line ? $('.cost', line).innerHTML : of('.tag'), box.matches('.dish, .bottle, .show') ? of('h4') : quote(img.alt), box.matches('.cake') ? '' : of('.about') && `<div class="about">${of('.about')}</div>`);
}
function build() {
  look.innerHTML = `<p class="sr" role="status"></p><div class="track">${'<div class="slide" inert></div>'.repeat(shots.length)}</div><div class="ledge">
    <button class="prev" type="button" aria-label="${say.prev}">${icon('M47 12H2M13 1C11 7 7 11 2 12c5 1 9 5 11 11', 48)}</button>
    <button class="shut" type="button" aria-label="${say.close}">${CROSS}</button>
    <button class="next" type="button" aria-label="${say.next}">${icon('M1 12h45M35 1c2 6 6 10 11 11-5 1-9 5-11 11', 48)}</button></div>`;
  track = $('.track', look);
  let tick = 0; track.addEventListener('scroll', () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => settle(Math.round(track.scrollLeft / track.clientWidth))); }, { passive: true });
  $('.prev', look).onclick = () => turn(at - 1); $('.next', look).onclick = () => turn(at + 1); $('.shut', look).onclick = () => look.close();
}
// Собираются только снимок на экране и его соседи: на кухне их сотня, и разом они задержали бы открытие. Для чтения вслух открыт только тот, что на экране
function settle(k) {
  const all = track.children; if (!all[k]) return; if (all[at]) all[at].inert = true; at = k; all[k].inert = false;
  for (const n of [k, k + 1, k - 1]) if (all[n] && !all[n].firstChild) all[n].innerHTML = slide(shots[n]);
  const held = document.activeElement; $('.prev', look).disabled = k === 0; $('.next', look).disabled = k === all.length - 1;
  if (held?.disabled) $('.shut', look).focus({ preventScroll: true });          // стрелка на краю погасла: клавиатура остаётся в окне
  $('[role=status]', look).textContent = [$('h2', all[k]), $('.tag', all[k])].map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(', ');
}
const turn = (k, still) => { k = Math.max(0, Math.min(shots.length - 1, k)); track.scrollTo({ left: k * track.clientWidth, behavior: still || calm.matches ? 'instant' : 'smooth' }); if (still) settle(k); };

addEventListener('click', e => {
  // Пальцем можно попасть и по имени, и по ценнику: откроется тот же снимок. Мышью текст можно выделить, поэтому ей только по тарелке
  const a = e.target.closest?.('main a.plate, main a[data-room]') || (e.pointerType !== 'mouse' && !String(getSelection()) && e.target.closest?.('main :is(.dish, .bottle, .show)')?.querySelector('a.plate')); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !look.showModal) return;
  e.preventDefault(); shots = $$('a.plate, a[data-room]', a.closest('.part')); build();
  look.showModal(); first = at = shots.indexOf(a); turn(at, true); $('.shut', look).focus({ preventScroll: true }); cover(() => look.close());
});
look.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') turn(at - 1); if (e.key === 'ArrowRight') turn(at + 1); });
look.addEventListener('close', () => uncover(() => {
  // Долистали до другого блюда: страница встаёт к нему, а не туда, откуда открыли
  const a = shots[at], b = a.getBoundingClientRect(); if (at !== first && (b.top < 80 || b.bottom > innerHeight - 90)) a.scrollIntoView({ block: 'center', behavior: 'instant' });
  a.focus({ preventScroll: true }); look.innerHTML = ''; track = null;
}));
addEventListener('resize', () => look.open && track && turn(at, true));

/* ---------- цены могли смениться после сборки страницы ---------- */
const quiet = () => new Promise(r => { const wait = () => over ? setTimeout(wait, 500) : r(); wait(); });
async function fresh() {
  const r = await fetch(new URL('../menu/live?v=' + html.dataset.v, import.meta.url)), date = $('#date time'); if (!r.ok) throw new Error(r.status);
  const seenOn = new Date(+r.headers.get('x-at') || Date.now()).toLocaleDateString('sv', { timeZone: 'Asia/Bishkek' });     // день, когда меню на menu.soulist.kg сверяли в последний раз
  if (r.status === 204) { // всё как на странице: значит, эти цены верны и на этот день
    if (date.dateTime < seenOn) { const { day } = await import('./menu/ui.js'); date.dateTime = seenOn; date.textContent = day(seenOn, lang); }
  } else {
    if (!r.headers.get('content-type')?.startsWith('text/plain')) return;
    const live = await r.text(), [src, { page }, { PICS }] = await Promise.all([import('./menu/source.js'), import('./menu/page.js'), import('./menu/pics.js'), import(`./menu/words-${lang}.js`)]);
    const parts = src.build(Object.fromEntries(src.PARTS.map(id => [id, src.readSection(live, id)])), lang), v = r.headers.get('x-stamp') || '';
    const next = new DOMParser().parseFromString(page(parts, PICS, { lang, date: seenOn, v }), 'text/html'); await quiet();
    const old = $$('[data-k]'), then = $$('[data-k]', next), key = l => l.map(e => e.dataset.k).join();
    // То, на что гость смотрит, остаётся на месте, даже если выше прибавилось блюдо
    const seen = () => (spot() || html).getBoundingClientRect().top, top = seen(); html.style.overflowAnchor = 'none'; settled();
    if (key(old) === key(then)) old.forEach((e, k) => { if (e.dataset.h !== then[k].dataset.h) e.replaceWith(document.adoptNode(then[k])); });
    else $('main').replaceWith(document.adoptNode($('main', next)));
    if (spot()) scrollBy({ top: seen() - top, behavior: 'instant' });
    html.style.overflowAnchor = '';
    $('#date').replaceWith(document.adoptNode($('#date', next))); html.dataset.v = v; dress(); raise(-1); watch();
  }
  html.dataset.live = r.status;
}
// Нет связи: остаются цены последней сборки, их дата внизу страницы. Связь вернулась или к странице вернулись через полчаса: спросим ещё раз
let asked = 0; const ask = () => { if (document.visibilityState === 'visible' && Date.now() - asked > 18e5) { asked = Date.now(); fresh().catch(() => { asked = 0; }); } };
document.addEventListener('visibilitychange', ask); addEventListener('online', ask); ask();
