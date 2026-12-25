// Страница: какой плакат сейчас на трибуне, как меняются слова, имя именинника, даты, плитки.
import { onFrame, onResize, view, reduce, clamp, damp, tween, finePointer } from './core.js';
import { venue } from './venue.js';
import { status, nights, nightNow, phase, minutes, isOpen } from './night.js';
import { stack, width, forget } from './fit.js';
import { paint, texture, PLAIN as HEX } from './plain.js';
import { createBooking } from './booking.js';
import * as wall from './wall.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, g = window.grid, live = !reduce;
clearTimeout(g.guard); g.guard = 0;
root.classList.add('js', live ? 'live' : 'still');

const head = $('.head'), facts = $('#facts'), strip = $('.strip i'), theme = $('meta[name=theme-color]');

/* ---------- статус и даты ---------- */
const now = () => Date.now();
// Двенадцать часов вечера на плитке «18:00–06:00»
const hourRow = document.createElement('span');
hourRow.className = 'hours'; hourRow.setAttribute('aria-hidden', 'true'); hourRow.innerHTML = '<u></u>'.repeat(12);
$('.f-hours .face b').after(hourRow);
function clock() {
  $('[data-status]').textContent = status(now());
  const m = minutes(now()), hour = isOpen(now()) ? Math.floor(((m < 360 ? m + 1440 : m) - 1080) / 60) : 12;
  [...hourRow.children].forEach((u, i) => { u.className = i < hour ? '' : i === hour ? 'on' : 'next'; });
  const late = ['late', 'after', 'last'].includes(phase(now())), tonight = nightNow(now());
  const list = nights(now(), 21).filter(n => venue.showDates.includes(n.date) && !(late && n.date === tonight));
  const el = $('#december'), key = list.map(n => n.date + n.label).join();
  if (!el || el.dataset.key === key) return;
  el.dataset.key = key;
  if (!list.length) { el.remove(); steps = collect(); measure(); return; }
  $('[data-days]').replaceChildren(...list.slice(0, 7).map(n => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.book = ''; b.dataset.date = n.date; b.dataset.santa = '1';
    b.innerHTML = `${n.day}<small>${n.wd}</small>`;
    b.setAttribute('aria-label', `Забронировать: ${n.full}`);
    return b;
  }));
  letters(el);
}

/* ---------- буквы как карточки ---------- */
const texts = new WeakMap();
const textOf = e => { if (!texts.has(e)) texts.set(e, e.textContent.trim()); return texts.get(e); };
function letters(scope = document) {
  if (!live) return;
  $$('.loud .line', scope).forEach(line => line.classList.add('f'));
  $$('.big .line', scope).forEach(line => {
    if (line.firstElementChild) return;
    textOf(line);
    if (line.closest('.other')) { line.parentNode.classList.add('f'); return; }
    line.setAttribute('aria-hidden', 'true');
    line.innerHTML = [...line.textContent].map(c => /\s/.test(c) ? c : `<span class="l">${c}</span>`).join('');
  });
  $$('.under > *', scope).forEach(e => {
    if (e.matches('.price,.days,.doors')) [...e.children].forEach(k => k.classList.add('f'));
    else if (!e.matches('.name,.btn,.loud')) e.classList.add('f');
  });
  $$('.name-box', scope).forEach(e => e.classList.add('f'));
}

/* ---------- кегль каждой строки: слова встают на всю ширину и заполняют лист ---------- */
function put(e, size, top) { e.style.fontSize = size.toFixed(2) + 'px'; e.style.marginTop = top.toFixed(2) + 'px'; }
function typeset() {
  for (const s of steps) {
    if (s.id === 'gap') continue;
    const p = s.poster, big = $('.big:not(.other)', p), lines = $$('.line', big), under = $('.under', p), loud = $$('.loud .line', p), pair = $('.pair', p);
    const rest = under ? [...under.children].filter(e => !e.matches('.loud') && e.offsetHeight) : [], gap = g.cell * (g.wide ? 1.1 : .95);
    let h = g.zh - rest.reduce((a, e) => a + e.offsetHeight + g.cell * 1.3, 0) - (loud.length || g.wide ? g.cell * 1.3 : 0);
    if (pair) {                                                  // «Зал» и «Кабинка»: столбиком на широком экране, в строку на телефоне и на низком экране
      const row = !g.wide || g.lvh < 520;
      pair.classList.toggle('row', row);
      if (row) {
        const f = Math.min(g.zw / (width('Зал') + width('Кабинка') + .42), g.wide ? Math.max(26, h / .86) : g.cell * 8);
        $$('.line', pair).forEach(e => put(e, f, 0)); continue;
      }
      $('.other .line', pair).removeAttribute('style'); h -= g.cell * 6;
    }
    const tail = loud.map((e, i) => ({ text: textOf(e), k: g.wide ? .5 : .8, gap: i ? .8 : 1.5 })), max = g.zh * (g.wide ? .62 : 1.2);
    let r = stack([...lines.map(e => ({ text: textOf(e) })), ...tail], g.zw, h, gap, max), one = false;
    if (big.matches('.flex') && !g.wide) {                       // в одну строку или в две: где буквы крупнее
      const q = stack([{ text: lines.map(textOf).join(' ') }, ...tail], g.zw, h, gap, max);
      one = Math.min(...r.size.slice(0, lines.length)) < q.size[0] * 1.12;
      if (one) r = { size: [...lines.map(() => q.size[0]), ...q.size.slice(1)], top: [...lines.map(() => q.top[0]), ...q.top.slice(1)] };
    }
    big.classList.toggle('one', one);
    [...lines, ...loud].forEach((e, i) => put(e, r.size[i], i === lines.length ? 0 : r.top[i]));
  }
  $$('.face').forEach(f => {
    const b = $('b', f), pad = parseFloat(getComputedStyle(f).paddingLeft), lines = $$('i', b);
    const rest = [...f.children].filter(e => e !== b).reduce((a, e) => a + e.offsetHeight + g.cell * 1.4, 0);
    const r = stack(lines.map(e => ({ text: textOf(e) })), f.clientWidth - pad * 2, f.clientHeight - pad * 2 - rest, g.cell * .95);
    lines.forEach((e, i) => put(e, r.size[i], r.top[i]));
  });
}

/* ---------- шаги ---------- */
let steps = [], cur = -1, origin = null, finger = { x: 0, y: 0, t: -9 };
function collect() {
  const list = $$('.step').map(el => ({
    el, id: el.id, poster: $('.poster', el), ground: el.dataset.ground, pic: el.dataset.pic, bits: [],
    preset: { place: el.dataset.place, occasion: el.dataset.occasion, santa: el.dataset.santa }, cta: el.dataset.cta,
  }));
  // пока стену целиком закрывают плитки, она пуста и уже перекрашена к финалу
  list.splice(-1, 0, { id: 'gap', el: facts, poster: document.createElement('i'), ground: 'paper', wall: 'ultra', pic: '', bits: [], preset: {} });
  return list;
}
function measure() {
  typeset();
  const H = g.lvh, y0 = scrollY;
  for (const s of steps) {
    if (s.id === 'gap') continue;
    s.top = s.el.getBoundingClientRect().top + y0;
    s.at = s.top - H * .5;
    // места букв запоминаем заранее, в кадре раскладку не читаем
    const base = s.poster, bx = 2 * g.cell, by = g.top;
    s.bits = $$('.l,.f', base).map(e => {
      let x = e.offsetWidth / 2, y = e.offsetHeight / 2, n = e;
      while (n && n !== base) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      return { e, x: x + bx, y: y + by, wait: +(e.closest('[data-wait]')?.dataset.wait || 0) };
    });
  }
  const f = facts.getBoundingClientRect();
  g.factsTop = f.top + y0; g.factsEnd = f.bottom + y0;
  steps.at(-1).at = g.factsEnd - H * (live ? .7 : .5); steps.at(-2).at = g.factsTop - 1;
  g.docH = document.documentElement.scrollHeight - g.svh;
  // часть экрана без слов: туда смотрит камера, когда мы в зале
  g.free = g.wide ? { x: g.box.x, y: 0, w: g.w - g.box.x, h: g.lvh } : { x: 0, y: 0, w: g.w, h: g.top - g.cell };
  wall.aim(g.free);
  paintBacks();
}
const which = y => { let i = 0; while (i + 1 < steps.length && y >= steps[i + 1].at) i++; return i; };

// Когда волна дойдёт до точки: те же 0,92 с на весь экран, что и у карточек
const beat = (x, y, [fx, fy]) => Math.hypot(x - fx, y - fy) / (Math.hypot(Math.max(fx, g.w - fx), Math.max(fy, g.lvh - fy)) || 1) * .92;

function from(dir) {
  if (origin) { const o = origin; origin = null; return o; }
  if (performance.now() / 1000 - finger.t < 1.4) return [finger.x, finger.y];
  return dir > 0 ? [g.w / 2, g.svh] : [g.w / 2, 0];
}

function go(i, calm) {
  const prev = cur, s = steps[i], src = from(i - prev); cur = i;
  if (document.activeElement?.id === 'name' && s.id !== 'birthday') document.activeElement.blur();
  words(i, prev, src, calm);
  picture(s, src, calm);
  shield(s.id, s.wall || s.ground, calm);
  paintTheme(s, src, calm);
  extras(s, src, calm);
}
// Слова уходят и встают на той же волне, что и карточки
function words(i, prev, src, calm) {
  steps.forEach((o, k) => {
    const c = o.poster.classList, on = k === i, was = k === prev;
    c.toggle('move', !calm && (on || was));
    if ((on || was) && !calm) o.bits.forEach(b => b.e.style.setProperty('--w', (beat(b.x, b.y, src) * (on ? 1 : .75) + (on ? .16 + b.wait : 0)).toFixed(3) + 's'));
    c.toggle('on', on); c.toggle('up', k < i);
  });
}
function picture(s, src, calm) {
  const p = s.id === 'birthday' && nameText() ? wall.plate(nameText()) : wall.pic(s.pic);
  const o = { ground: s.wall || s.ground, from: src, area: g.free, snow: s.id === 'december' };
  if (s.id === 'hall') { if (calm) wall.set(null, o); wall.cheer(p, o); }
  else calm ? wall.set(p, o) : wall.show(p, o);
}

/* ---------- верхняя строка и нижняя полоса меняют цвет вместе с волной ---------- */
const timers = new Map();
function kick(el, delay, change) {
  clearTimeout(timers.get(el));
  timers.set(el, setTimeout(() => {
    if (reduce || el.closest('.off')) { change(); return; }
    el.animate([
      { transform: 'perspective(600px) rotateX(0deg)', easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: 'perspective(600px) rotateX(90deg)', offset: .36, easing: 'steps(1)' },
      { transform: 'perspective(600px) rotateX(-90deg)', offset: .37, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: 'perspective(600px) rotateX(16deg)', offset: .78, easing: 'ease-in-out' },
      { transform: 'perspective(600px) rotateX(0deg)' },
    ], { duration: 460 });
    timers.set(el, setTimeout(change, 170));
  }, delay * 1000));
}
const tiles = $$('.bar .tile'), label = $('[data-label]'), book = $('[data-main]');
// Над поющим залом буквы лежат на карточке, иначе их не прочесть
function dress(t, s) {
  t.style.color = `var(--${s.ground === 'ultra' || s.ground === 'ink' ? 'paper' : 'ink'})`;
  t.classList.toggle('plate', s.id === 'hall' && wall.people());
}
function paintTheme(s, src, calm) {
  const to = s.ground;
  const text = () => {
    label.innerHTML = s.cta ? `Забронировать<br>${s.cta}` : 'Забронировать'; book.classList.toggle('long', !!s.cta);
    book.setAttribute('aria-label', s.cta ? `Забронировать ${s.cta}` : 'Забронировать');
    for (const k of ['place', 'occasion', 'santa', 'date']) s.preset[k] ? book.dataset[k] = s.preset[k] : delete book.dataset[k];
  };
  const ground = () => { root.dataset.ground = to; theme.content = HEX[to]; strip.parentNode.dataset.ground = to; };
  if (calm) { ground(); tiles.forEach(t => { t.dataset.ground = to; }); if (live) [...head.children].forEach(t => dress(t, s)); text(); return; }
  tiles.forEach((t, i) => {
    const w = g.wide ? g.zw : g.w, x = w * [.12, .34, .72][i];
    kick(t, beat(x, g.svh - g.bar / 2, src), () => { t.dataset.ground = to; if (t === book) text(); });
  });
  [...head.children].forEach((t, i) => kick(t, beat(i ? g.w * .8 : 20, g.head / 2, src) * .85, () => dress(t, s)));
  setTimeout(() => { if (steps[cur] === s) ground(); }, 420);
}

/* ---------- щит перед трибуной ---------- */
const board = $('.board'); let boardOff = 0;
function shield(id, ground, calm) {
  clearTimeout(boardOff);
  if (id === 'hall' && wall.people()) { board.classList.remove('turn'); board.classList.add('up'); return; }
  if (!board.classList.contains('up')) return;
  if (calm) { board.className = 'board'; return; }
  board.dataset.ground = ground; board.classList.add('turn');
  boardOff = setTimeout(() => { board.className = 'board'; }, 2100);
}

/* ---------- жизнь на шаге ---------- */
let extra = 0;
const every = (ms, fn) => { clearInterval(extra); extra = setInterval(() => { if (!document.hidden && !root.classList.contains('booked')) fn(); }, ms); };
const side = a => [g.box.x + g.box.s * (.5 + .7 * Math.cos(a)), g.box.y + g.box.s * (.5 + .7 * Math.sin(a))];
function extras(s, src, calm) {
  clearInterval(extra);
  if (reduce) return;
  if (s.id === 'reasons' && !calm) {                              // поводы мелькают и сходятся в одно место на карте
    const list = ['heart', 'gift', 'mic', 'pin']; let k = 0;
    const next = () => {
      const name = list[k];
      wall.show(wall.pic(name), { ground: s.ground, colours: { heart: ['pink', 'paper'], gift: ['ultra', 'pink', 'sky'], mic: ['sun', 'ink', 'pink'] }[name], from: k ? side(k * 2.4) : src, speed: k ? 1.6 : 1 });
      if (++k === list.length) clearInterval(extra);
    };
    next(); every(720, next);
  }
  if (s.id === 'birthday') {                                      // торт спрашивает имя
    let ask = false;
    every(3200, () => {
      if (nameText()) return;
      ask = !ask;
      wall.show(ask ? wall.plate('ИМЯ?') : wall.pic(s.pic), { ground: s.ground, from: [g.box.x, g.box.y + g.box.s / 2] });
    });
  }
  if (s.id === 'end') {                                           // в конце трибуна играет сама
    // цвета свои, чтобы рисунок не терялся на синем
    const list = [['heart', ['pink', 'paper']], ['mic', ['sun', 'ink', 'pink']], ['pin', ['pink', 'paper']], ['toi'], ['logo', ['paper', 'pink']], ['phone']]; let k = 0;
    every(3400, () => { const [name, colours] = list[k++ % list.length]; wall.show(wall.pic(name), { ground: s.ground, colours, from: side(Math.random() * 6.28) }); });
  }
}

/* ---------- имя ---------- */
const input = $('#name'), shown = $('.name-text'), clear = $('.name-clear'), box = $('.name-box');
const clean = v => v.toUpperCase().replace(/[^А-ЯЁӨҮҢA-Z0-9 \-.!?+]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, 14);
const nameText = () => clean(input.value).trim();
let typed = [];
function mirror() {
  const v = clean(input.value), list = [...v];
  shown.classList.toggle('empty', !v);
  if (!v) { shown.textContent = 'Имя'; typed = []; }
  else {
    if (!typed.length) shown.textContent = '';
    list.forEach((c, i) => {
      if (typed[i] === c) return;
      const b = document.createElement('b'); b.textContent = { 'Ө': 'О', 'Ң': 'Н', 'Ү': 'Y' }[c] || c;
      if (c === 'Ө') b.className = 'k-o'; if (c === 'Ң') b.className = 'k-n';
      shown.children[i] ? shown.children[i].replaceWith(b) : shown.append(b);
    });
    while (shown.children.length > list.length) shown.lastChild.remove();
    typed = list;
    const room = g.zw - g.cell * 3 - 56, w = shown.scrollWidth; shown.style.transform = w > room ? `scaleX(${(room / w).toFixed(3)})` : '';
  }
  clear.hidden = !v;
}
function spell() {
  mirror();
  const s = steps[cur], t = nameText();
  if (!live) { still($('#birthday'), t ? wall.plate(t) : wall.pic('cake')); return; }
  if (s?.id !== 'birthday') return;
  wall.show(t ? wall.plate(t) : wall.pic(s.pic), { ground: s.ground, from: [g.box.x + g.box.s * clamp(.1 + t.length * .1, 0, 1), g.box.y + g.box.s], speed: 1.5 });
}
// Поле уезжает под картинку, а стена поднимается ровно над клавиатурой
const vv = window.visualViewport;
let up = 0;
function lift() {
  if (!live) return;
  const on = document.activeElement === input && !finePointer;
  root.classList.toggle('typing', on);
  const poster = $('#birthday .poster'), canvas = $('.wall');
  if (!on) { poster.style.transform = canvas.style.transform = box.style.translate = ''; return; }
  const bottom = g.wide ? up + g.top + box.offsetHeight : g.top + g.cell + box.offsetHeight;
  if (!g.wide) box.style.translate = `0 ${-up}px`;
  const d = Math.max(0, bottom + g.cell - (vv ? vv.height + vv.offsetTop : innerHeight));
  poster.style.transform = canvas.style.transform = `translateY(${-d}px)`;
}
input.addEventListener('input', spell);
input.addEventListener('focus', () => {
  let y = 0, n = box; while (n && !n.classList.contains('poster')) { y += n.offsetTop; n = n.offsetParent; }
  up = Math.max(0, y - g.cell);
  const e = input.value.length; try { input.setSelectionRange(e, e); } catch { /* не страшно */ }
  lift();
});
input.addEventListener('blur', () => setTimeout(lift, 30));
vv?.addEventListener('resize', lift);
$('.name').addEventListener('submit', e => { e.preventDefault(); input.blur(); });
clear.addEventListener('click', () => { input.value = ''; spell(); input.focus({ preventScroll: true }); });

/* ---------- переходы внутри страницы ---------- */
function travel(id) {
  const s = steps.find(x => x.id === id); if (!s) return false;
  if (reduce) { s.el.scrollIntoView(); return true; }
  const y = id === 'top' ? 0 : id === 'end' ? g.docH : Math.min(g.docH, s.at + 24);
  if (Math.abs(y - scrollY) / g.svh > 1.6) scrollTo({ top: y, behavior: 'instant' });       // далеко: сразу, а волна всё равно соединит картинки
  else { const a = scrollY; tween(420, e => scrollTo({ top: a + (y - a) * e, behavior: 'instant' })); }
  return true;
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && !a.classList.contains('skip') && !e.metaKey && !e.ctrlKey) {
    if (e.clientX || e.clientY) origin = [e.clientX, e.clientY];
    if (travel(a.hash.slice(1))) { e.preventDefault(); return; }
  }
  const b = e.target.closest('[data-book]');
  if (b) {
    const r = b.getBoundingClientRect();
    booking.open({ ...b.dataset, name: (b.dataset.occasion === 'birthday' && nameText()) || '' }, b, e.clientX ? [e.clientX, e.clientY] : [r.left + r.width / 2, r.top + r.height / 2]);
    return;
  }
  const f = e.target.closest('.flip');
  if (f) f.classList.toggle('back');
  else if (e.clientX && !e.target.closest('a,button,label,dialog,input')) wall.tap(e.clientX, e.clientY);
});
// С клавиатуры можно дойти до любого плаката: он сам выйдет на трибуну
$('#page').addEventListener('focusin', e => {
  if (!live || facts.contains(e.target)) return;
  const s = steps.find(x => x.el.contains(e.target));
  if (s && steps[cur] !== s) scrollTo({ top: clamp(s.at + 24, 0, g.docH), behavior: 'instant' });
});

/* ---------- палец и курсор ---------- */
const touched = e => {
  const p = e.touches ? e.touches[0] : e; if (!p) return;
  finger = { x: p.clientX, y: p.clientY, t: performance.now() / 1000 };
  wall.touch(p.clientX, p.clientY);
};
addEventListener('touchstart', touched, { passive: true });
addEventListener('touchmove', touched, { passive: true });
if (finePointer) addEventListener('pointermove', e => e.pointerType === 'mouse' && touched(e), { passive: true });

/* ---------- плитки: встают волной, на обороте рисунок ---------- */
const BACK = { 'f-age': 'pink', 'f-dress': 'paper', 'f-until': 'ultra', 'f-hold': 'ultra', 'f-pay': 'sun', 'f-hours': 'ink' };
function paintBacks() {
  $$('.flip').forEach(b => {
    if ($('canvas', b)) return;
    const c = document.createElement('canvas'), draw = () => paint(c, wall.pic(b.dataset.back), BACK[b.parentNode.classList[1]] || 'ultra', 12);
    c.setAttribute('aria-hidden', 'true'); c.width = c.height = 1; b.append(c);
    b.addEventListener('pointerdown', draw, { once: true });
    b.addEventListener('focus', draw, { once: true });
  });
}
if (live) {
  const eye = new IntersectionObserver(list => list.forEach(e => {
    // плитка встаёт, когда показалась, и снова ложится, если ушла вниз за край
    if (e.isIntersecting) e.target.classList.add('in'); else if (e.boundingClientRect.top > g.svh) e.target.classList.remove('in');
  }), { rootMargin: '0px 0px -9% 0px' });
  $$('.fact').forEach(e => eye.observe(e));
}

/* ---------- без движения: на каждом листе своя готовая картинка ---------- */
function still(el, pic) {
  let c = $('.pic', el);
  if (!c) { c = document.createElement('canvas'); c.className = 'pic'; c.setAttribute('aria-hidden', 'true'); $('.poster', el).prepend(c); }
  paint(c, pic, el.dataset.ground, Math.min(24, Math.ceil(g.cell * view.dpr)));
}

/* ---------- запуск ---------- */
const booking = createBooking({
  now,
  wall(src) { clearInterval(extra); root.classList.add('booked'); root.dataset.ground = 'sun'; theme.content = HEX.sun; if (live) { wall.show(null, { ground: 'sun', from: src }); shield('', 'sun'); } },
  back(src) {
    root.classList.remove('booked');
    const s = steps[Math.max(0, cur)];
    root.dataset.ground = s.ground; theme.content = HEX[s.ground];
    if (live) { origin = src; const at = from(1); picture(s, at, false); shield(s.id, s.wall || s.ground); extras(s, at, true); }
  },
});

letters();
steps = collect();
clock();
setInterval(clock, 30000);
document.addEventListener('visibilitychange', () => document.hidden || clock());
mirror();
const relay = () => { g.update(); root.style.setProperty('--cards', `url(${texture(g.cell, view.dpr)})`); measure(); };
document.fonts?.load('900 40px "Sofia Plakat"', 'Ж0').then(() => { forget(); measure(); }, () => {});

if (reduce) {
  onResize(relay);
  wall.loadPictures().then(() => onResize(() => steps.forEach(s => s.id !== 'gap' && still(s.el, s.id === 'birthday' && nameText() ? wall.plate(nameText()) : wall.pic(s.pic)))));
  // Цвет нижней полосы и её главная кнопка следуют за листом, без перехода
  onFrame(() => {
    const i = which(view.y); if (i === cur) return;
    cur = i; paintTheme(steps[i], [0, 0], true);
  });
} else {
  paintTheme(steps[0], [0, 0], true); root.classList.add('ready');
  onResize(relay);
  // Открытие: поющая толпа, снизу волна, картинка, потом слова. Если трибуна задержалась, слова не ждут.
  let begun = false;
  const curtain = () => root.classList.remove('opening');
  const begin = () => {
    if (begun) return; begun = true;
    const i = which(scrollY);
    if (i) { curtain(); go(i, true); return; }
    cur = 0; const src = [g.w / 2, g.lvh * 1.05], slow = wall.people();
    wall.open(wall.pic(steps[0].pic), { ground: steps[0].ground, from: src });
    wall.after(slow ? 1.4 : .1, () => { if (cur === 0) words(0, -1, src); });
    wall.after(slow ? 2.1 : .1, curtain);
  };
  setTimeout(begin, 1800);
  wall.ready.then(() => { if (begun) picture(steps[cur], [g.w / 2, g.lvh], cur > 0); else begin(); });

  const gap = () => steps.length - 2;
  let away = false, n = -1, seen = scrollY, v = 0;
  onFrame((t, dt) => {
    const y = view.y, i = which(y);
    if (begun && i !== cur && !root.classList.contains('booked') && (Math.abs(i - cur) > 1 || Math.abs(y - steps[Math.max(i, cur)].at) > 8)) {
      curtain(); go(i, (i === gap() && cur < i) || (cur === gap() && i < cur));
    }
    const over = y > g.factsTop - g.head * .7 && y < g.factsEnd - g.head * .6;
    if (over !== away) { away = over; head.classList.toggle('off', over); }
    wall.cover(y > g.factsTop && y < g.factsEnd - g.lvh);
    const k = Math.round(clamp(y / g.docH) * g.cols); if (k !== n) { n = k; strip.style.setProperty('--n', k); }
    v = damp(v, clamp(Math.abs(y - seen) / dt / 9000, 0, .1), 6, dt); seen = y;
    wall.tilt(v < .002 ? 0 : v);
  });
}
