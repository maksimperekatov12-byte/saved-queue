// Страница Олимпа: одна тарелка на весь сайт, прокрутка её бьёт, показывает семь осколков и склеивает в конце.
import { Scene, onFrame, onResize, view, reduce, finePointer, clamp, lerp, seg, smooth, outCubic, damp } from './core.js';
import { venue } from './venue.js';
import { status, nights } from './night.js';
import { mountFriezes, meanderRing } from './friezes.js';
import { dish, shatter } from './dish.js';
import { openBooking, isBooking, setEmblems } from './booking.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, now = () => Date.now();
const px = n => n.toFixed(2) + 'px';

/* ---------- время: открыто ли, какие вечера шоу ещё впереди ---------- */
const ahead = () => { const first = nights(now(), 1)[0].date; return venue.showDates.filter(d => d >= first); };
let shown = '';
function clock() {
  $$('[data-status]').forEach(el => { const s = status(now()); if (el.textContent !== s) el.textContent = s; });
  const list = ahead(), key = list.join() + nights(now(), 1)[0].label;
  if (key === shown) return;
  shown = key;
  $('#december').hidden = !list.length;
  if (!list.length) return;
  $('[data-lastday]').textContent = +list.at(-1).slice(8);
  const near = nights(now(), 30);
  $('.dates').style.setProperty('--c', list.length <= 6 ? Math.max(4, list.length) : Math.ceil(list.length / 2));
  $('.dates').innerHTML = list.map(d => {
    const n = near.find(x => x.date === d);
    return `<li><button class="date" type="button" data-date="${d}" aria-label="${n.full}, выбрать этот вечер">${dish()}<span class="date__t"><b>${n.day}</b><span>${n.label}</span></span></button></li>`;
  }).join('');
}
clock(); setInterval(clock, 20000);

/* ---------- буквы падают на место вместе с прокруткой ---------- */
const drops = [];
function split(el, by) {
  const text = el.textContent, out = document.createDocumentFragment(), cells = [];
  const span = (cls, t) => { const s = document.createElement('span'); s.className = cls; if (t) s.textContent = t; return s; };
  if (by === 'char') for (const c of text) { const s = span('ch', c === ' ' ? '\u00a0' : c); out.append(s); cells.push(s); }
  else text.split(' ').forEach((w, i) => { const m = span('mask'), s = span('ch', w); m.append(s); if (i) out.append(' '); out.append(m); cells.push(s); });   // «в пятницу» с неразрывным пробелом падает целиком
  el.textContent = ''; el.append(out); return cells;
}
function addDrop(el, cells, { from = -112, len = .5 } = {}) { drops.push({ el, cells, from, len, q: -1, p: 0, top: 0, on: false }); }
if (!reduce) {
  for (const b of $$('[data-drop]')) {
    b.setAttribute('aria-label', b.textContent.replace(/\u00a0/g, ' ').trim());
    for (const line of $$(':scope > span', b)) { line.setAttribute('aria-hidden', 'true'); addDrop(line, split(line, 'char'), { from: -128 }); }
  }
  for (const h of $$('.why .title, .show .title, .deposit__big, .laws__list h3')) {
    const last = $('[data-lastday]', h); if (last) last.replaceWith(last.textContent);
    addDrop(h, split(h, 'word'), { from: -120, len: .45 });
  }
  const stoa = $$('.stoa i').map(i => { const s = document.createElement('span'); s.textContent = i.textContent; i.textContent = ''; i.append(s); return s; });
  addDrop($('.stoa'), stoa, { from: -130, len: .4 });
  onResize(() => { for (const d of drops) { const r = d.el.getBoundingClientRect(); d.top = r.top + scrollY; d.h = r.height; } });
  onFrame((t, dt) => {
    for (const d of drops) {
      const bottom = view.y + view.h - 64;
      if (d.top > bottom + 200) { if (d.p === 0 && d.q === 0) continue; d.p = 0; }
      else if (d.top + d.h < view.y - 200) { if (d.q === 1) continue; d.p = 1; }
      else d.p = damp(d.p, seg(bottom - d.top, d.h * .35, d.h * .6 + view.h * .24), 10, dt);
      if (d.p > .9995) d.p = 1; if (d.p < .0005) d.p = 0;
      if (Math.abs(d.p - d.q) < .0004 && d.q !== -1) continue;
      d.q = d.p;
      const mv = d.p > 0 && d.p < 1; if (mv !== d.mv) { d.mv = mv; d.el.classList.toggle('moving', mv); }
      const n = d.cells.length;
      d.cells.forEach((c, i) => { const a = seg(d.p, n > 1 ? i / (n - 1) * (1 - d.len) : 0, (n > 1 ? i / (n - 1) * (1 - d.len) : 0) + d.len); c.style.transform = a >= 1 ? 'none' : `translate3d(0,${(d.from * (1 - a * a)).toFixed(2)}%,0)`; });
    }
  });
}
mountFriezes();

/* ---------- тарелки с датами вкатываются с двух сторон ---------- */
let rolls = [];
if (!reduce) {
  onResize(() => {
    const was = rolls;
    rolls = $$('.dates .date').map((el, i) => {
      const li = el.parentNode, w = li.offsetWidth, x = li.offsetLeft + w / 2 - view.w / 2;
      return { li, dish: $('.dish', el), w, side: Math.abs(x) < 8 ? (i % 2 ? 1 : -1) : Math.sign(x), top: el.parentNode.parentNode.getBoundingClientRect().top + scrollY + li.offsetTop - el.parentNode.parentNode.offsetTop, p: was[i]?.p ?? 0, q: -1 };
    });
  });
  onFrame((t, dt) => {
    for (const r of rolls) {
      const go = seg(view.y + view.h - 64 - r.top, r.w * .1, r.w * .5 + view.h * .3);
      if (r.top > view.y + view.h + 200) r.p = 0; else if (r.top + r.w < view.y - 100) r.p = 1; else r.p = damp(r.p, go, 7, dt);
      if (r.p > .9995) r.p = 1;
      if (r.p === r.q) continue;
      r.q = r.p;
      const x = r.side * (1 - r.p) ** 2 * (view.w * .5 + r.w * .6);
      r.li.style.transform = r.p === 1 ? '' : `translate3d(${x.toFixed(1)}px,0,0)`; r.dish.style.transform = r.p === 1 ? '' : `rotate(${(x / r.w * 114.6).toFixed(1)}deg)`;
    }
  });
}

/* ---------- эмблемы ---------- */
const jump = $('.jump'), gods = $$('.god');
const names = gods.map(g => g.querySelector('h3').textContent);
jump.innerHTML = gods.map((g, i) => `<button type="button" aria-label="${names[i]}" data-i="${i}"><i data-emblem="${g.id}"></i></button>`).join('');
import('./emblems.js').then(({ emblem }) => {
  $$('[data-emblem]').forEach(el => { el.innerHTML = emblem(el.dataset.emblem); });
  setEmblems(emblem);
}).catch(() => {});

/* ---------- брони из любого места ---------- */
document.addEventListener('click', e => {
  const d = e.target.closest('[data-date]');
  if (d && d.closest('.dates')) { if (soundOn) plate?.crash?.(); shatter(d).then(() => openBooking({ date: d.dataset.date, wish: 'show' }, d)); return; }
  const b = e.target.closest('[data-book]');
  if (b) openBooking({ place: b.dataset.place, occasion: b.dataset.occasion, people: +b.dataset.people || undefined }, b);
});

/* ---------- тарелка ---------- */
const canvas = $('.scene'), actEl = $('.act'), finEl = $('.fin');
const tapHero = $('.tap--hero'), tapFin = $('.tap--fin'), arc = $('.arc'), arcText = $('.arc__t'), sound = $('.sound');
const word = $('.word__in'), letters = $$('.word i'), flood = $('.flood'), wheel = $('.wheel');
const hero = { cry: $('.hero__cry'), what: $('.hero__what') };
const past = $('.past'), cry = $('.cry'), seven = $('.seven'), godsBox = $('.gods');
const heads = gods.map(g => $('h3 span', g)), more = gods.map(g => $('.god__more', g)), dots = $$('button', jump);
const finA = $('.fin__a'), finB = $('.fin__b'), finGo = $('.fin__go');
const bar = $('.bar');
let plate = null, born = 0, landed = 0, knockT = -9, soundOn = false, smashes = 0;
let spin = .25, spinV = 0, lastY = view.y, lx = -.6, ly = -.7, aimX = -.6, aimY = -.7;
const A = {}, F = {};

const css = (el, k, v) => { const c = el._c ||= {}; if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
const move = (el, y, o, extra = '') => { css(el, 'transform', `translate3d(0,${y.toFixed(1)}px,0)${extra}`); css(el, 'opacity', o < .004 ? '0' : o > .996 ? '1' : o.toFixed(3)); };
const window4 = (u, a, b, c, d) => smooth(seg(u, a, b)) * (1 - smooth(seg(u, c, d)));     // появилось и ушло

// Плоская тарелка: без WebGL и без движения
const flat = () => $$('.hero__slot,.fin__slot').forEach(el => { el.innerHTML = '<img class="flat" src="img/plate.svg" width="600" height="600" alt="">'; });
function sizeCanvas(w, h) { plate?.size(w, h, view.dpr); }
function rel(el, stage) { const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, h: r.height, top: r.top - s.top }; }
function circle(btn, x, y, r) { btn.style.width = btn.style.height = px(r * 2); btn.style.left = px(x - r); btn.style.top = px(y - r); }

// Шаги сцены в экранах прокрутки. Высота .act в page.css равна RUN + 1
const CRACK = 1.02, BLAST = 1.16, GODS = 3.5, STEP = .75, RUN = 8.4;
const focusAt = u => { const v = clamp((u - GODS) / STEP, 0, 6), i = Math.min(5, Math.floor(v)); return i + smooth(seg(v - i, .2, .8)); };

// Удар о глину проходит волной сверху вниз: сначала буквы, потом строки под тарелкой
function knock(kind) { knockT = performance.now() / 1000; if (kind === 'land') { landed ||= knockT; dragV = 2.4; lx = -1.4; ly = -1.1; } }
const shock = (t, wait) => { const d = t - knockT - wait; return d > 0 && d < 1.1 ? Math.exp(-d * 8) * Math.sin(d * 34) : 0; };

function frameCommon(t, dt) {
  const vel = (view.y - lastY) / Math.max(dt, .008); lastY = view.y;
  spinV = damp(spinV, clamp(vel * .0006, -1.6, 1.6), 5, dt);
  if (!drag) dragV = damp(dragV, 0, 1.1, dt);
  spin += dt * (.16 + spinV + dragV);
  if (!finePointer) { aimX = -.75 + Math.sin(t * .37) * .35; aimY = -.72 + Math.cos(t * .29) * .24; }
  lx = damp(lx, aimX, 1.5, dt); ly = damp(ly, aimY, 1.5, dt);
}

function drawAct(p, t, dt, sc) {
  const u = p * RUN;
  frameCommon(t, dt);
  /* появление: первая тарелка падает и бьётся, следом тяжело ложится целая */
  if (plate && !born) { born = t; if (u < .02) plate.drop(.12, true); else landed = t; }
  /* первый экран уходит, чёрный лак разливается из-под тарелки */
  const leave = seg(u, .03, .5), near = smooth(seg(u, 0, 1)), spill = seg(u, .1, .86);
  const wy = -u * A.h * .16;
  css(word, 'transform', `translate3d(0,${wy.toFixed(1)}px,0)`);
  letters.forEach((l, i) => { const k = shock(t, Math.abs(i - 2) * .035); css(l, 'transform', k ? `translate3d(0,${(k * A.h * .014).toFixed(2)}px,0) rotate(${(k * (i - 2) * .55).toFixed(3)}deg)` : 'none'); });
  const up = -leave * A.h * .34, k1 = shock(t, .07) * 9, k2 = shock(t, .12) * 6;
  move(hero.cry, up + k1, 1 - seg(u, .12, .42)); move(hero.what, up * .9 + k2, 1 - seg(u, .06, .34));
  const small = 1 - seg(u, .0, .16);
  css(arc, 'opacity', (landed ? small * seg(t - landed, .3, .9) : 0).toFixed(3)); css(sound, 'opacity', small.toFixed(3));
  css(sound, 'visibility', small < .02 ? 'hidden' : 'visible'); css(tapHero, 'visibility', u > .3 ? 'hidden' : 'visible');

  const x = A.x, y = lerp(lerp(A.y, A.cy, near), A.mid, smooth(seg(u, BLAST, BLAST + .5))), r = lerp(A.r, A.cr, near) ;
  const R = Math.hypot(A.w, A.h) * .62;
  css(flood, 'clipPath', spill <= 0 ? 'circle(0px at 50% 50%)' : spill >= 1 ? 'none' : `circle(${(r * .9 + (R * 1.25 - r * .9) * spill * spill).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`);
  css(flood, 'visibility', spill <= 0 ? 'hidden' : 'visible');

  /* «Неделя позади.» и взрыв */
  const pastIn = smooth(seg(u, .5, .76)), pastOut = seg(u, BLAST, BLAST + .2), boom = seg(u, BLAST, BLAST + .5);
  const burst = u < CRACK ? 0 : u < BLAST ? .06 * outCubic(seg(u, CRACK, CRACK + .06)) : .06 + .26 * (1 - (1 - boom) ** 2.6) + .16 * seg(u, BLAST, 2.6);
  move(past, (1 - pastIn) * A.h * .07 - pastOut * A.h * .42, pastIn * (pastOut < 1 ? 1 : 0), ` rotate(${(pastOut * -9).toFixed(2)}deg) scale(${(1 + pastOut * .3).toFixed(3)})`);
  const cIn = seg(u, BLAST + .08, BLAST + .42), cOut = seg(u, 1.94, 2.12);
  css(cry, 'transform', `scale(${(lerp(.42, 1, outCubic(cIn)) + seg(u, 1.5, 2.12) * .05 + cOut * cOut * .3).toFixed(4)})`); css(cry, 'opacity', (smooth(seg(cIn, 0, .5)) * (1 - cOut)).toFixed(3));
  move(seven, (1 - smooth(seg(u, 2.1, 2.4))) * A.h * .06 - seg(u, 2.98, 3.24) * A.h * .12, window4(u, 2.1, 2.36, 2.98, 3.2));

  /* семь богов */
  const f = focusAt(u), show = seg(u, 3.2, 3.44);
  css(godsBox, 'visibility', show > 0 ? 'visible' : 'hidden');
  css(jump, 'opacity', show.toFixed(3));
  const act = Math.round(f);
  heads.forEach((h, i) => {
    const d = f - i, on = Math.abs(d) < .98;
    css(h, 'transform', `translate3d(0,${(clamp(-d, -1, 1) * A.slot * 1.35 + (i ? 0 : (1 - smooth(show)) * A.slot * 1.35)).toFixed(1)}px,0)`);
    const o = on ? 1 - seg(Math.abs(d), .12, .5) : 0;
    move(more[i], clamp(-d, -1, 1) * 46, o * (i ? 1 : show));
    css(h, 'visibility', on ? 'visible' : 'hidden');
  });
  if (act !== A.on) { A.on = act; gods.forEach((g, i) => g.classList.toggle('on', i === act)); dots.forEach((b, i) => { if (i === act) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  css(wheel, 'opacity', smooth(seg(u, 2.9, 3.5)).toFixed(3));
  if (u > 2.8) css(wheel, 'transform', `translate3d(${px(A.fx - A.ring / 2)},${px(A.fy - A.ring / 2)},0) rotate(${(-u * 26 + t * 1.2).toFixed(2)}deg)`);

  if (root.classList.contains('nogl')) {
    const im = $('.hero .flat'); css(im, 'transform', `translate3d(0,${(y - A.sy).toFixed(1)}px,0) scale(${(r / A.ir * (1 + burst * 1.4)).toFixed(3)}) rotate(${(spin * 20).toFixed(1)}deg)`); css(im, 'opacity', (1 - seg(burst, .08, .4)).toFixed(3));
    gods.forEach((g, i) => { const d = f - i, e = $('.god__fig', g); css(e, 'transform', `translate3d(-50%,${(clamp(-d, -1, 1) * 90).toFixed(1)}px,0) scale(${(1 - Math.min(1, Math.abs(d)) * .3).toFixed(3)})`); css(e, 'opacity', (show * (1 - seg(Math.abs(d), .1, .7))).toFixed(3)); });
  }
  if (!plate) return;
  const sway = 1 - near * .5;
  plate.draw({
    t, dt, x, y, r, spin,
    tilt: [(.32 + Math.sin(t * .6) * .07) * sway, (-.06 + Math.sin(t * .43 + 1) * .11) * sway + lx * .05],
    burst, orb: seg(u, 1.98, 2.66), ox: x, oy: A.mid, oa: A.oa, ob: A.ob, or: A.or,
    fk: seg(u, 2.96, 3.5), focus: f, fx: A.fx, fy: A.fy, fr: A.fr, join: 0,
    light: [lx, ly], dark: smooth(seg(u, .12, .8)),
  });
}

function drawFin(p, t, dt, sc) {
  const u = p * 1.6;
  frameCommon(t, dt);
  F.pre = damp(F.pre ?? 0, seg(view.y, sc.top - sc.h * .75, sc.top), 7, dt);               // осколки летят, уже пока сцена въезжает
  const a = smooth(seg(u, .42, .76)), j = seg(F.pre * .5 + u, .35, 1.5), b = smooth(seg(u, .92, 1.2)), g = smooth(seg(u, 1.12, 1.36));
  move(finA, (1 - a) * -F.h * .07, a); move(finB, (1 - b) * -F.h * .05, b); move(finGo, (1 - g) * F.h * .04, g);
  const own = g > .5 && view.y < sc.top + sc.size - sc.h * .45; if (own !== F.own) { F.own = own; bar.classList.toggle('off', own); }     // своя кнопка на экране, планка не нужна
  css(finGo, 'pointerEvents', g > .5 ? 'auto' : 'none'); css(tapFin, 'visibility', j >= 1 ? 'visible' : 'hidden');
  if (!plate) return;
  const whole = j >= 1;
  plate.draw({
    t, dt, x: F.x, y: F.y, r: F.r, spin, tilt: [.3 + Math.sin(t * .6) * .07, -.04 + Math.sin(t * .43 + 1) * .1 + lx * .05],
    burst: whole ? 0 : 1, join: whole ? 1 : Math.max(.0001, j), light: [lx, ly], dark: 1,
  });
}

/* ---------- удар пальцем, раскрутка пальцем ---------- */
let drag = null, dragV = 0;
const HINT = ['Тарелку можно разбить', 'Ещё одну?', 'Соседи не против.'];
function smashAt(stage, X, Y) {
  if (!plate || !plate.smash(X, Y)) return;
  smashes++;
  if (soundOn) plate.crash?.();
  arcText.style.opacity = 0;
  setTimeout(() => { arcText.textContent = HINT[Math.min(2, smashes)]; arcText.style.opacity = 1; }, 1950);
}
for (const [btn, G] of [[tapHero, A], [tapFin, F]]) {
  btn.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, far: false, y0: e.clientY }; });
  btn.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y0) > 10) drag.far = true;
    dragV = clamp((e.clientX - drag.last) * .22, -5, 5); drag.last = e.clientX;
  });
  btn.addEventListener('pointercancel', () => { drag = null; });
  btn.addEventListener('pointerleave', () => { if (drag) drag.gone = true; });
  btn.addEventListener('click', e => {
    const far = drag?.far; drag = null; if (far) return;
    const s = btn.closest('.stage').getBoundingClientRect();
    if (e.detail === 0) smashAt(0, G.x + G.r * .2, G.y - G.r * .1); else smashAt(0, e.clientX - s.left, e.clientY - s.top);
  });
}
addEventListener('pointerup', () => setTimeout(() => { drag = null; }, 0));
if (finePointer) addEventListener('pointermove', e => { aimX = -.45 + (e.clientX / view.w - .5) * 1.1; aimY = -.65 + (e.clientY / view.h - .5) * .8; }, { passive: true });
sound.addEventListener('click', () => { soundOn = !soundOn; sound.setAttribute('aria-pressed', soundOn); if (soundOn) plate?.crash?.(); });

/* ---------- сборка ---------- */
// Холст лежит поверх текста первого экрана и финала: осколки пролетают перед буквами
function take(stage) { if (canvas.parentNode !== stage) stage.insertBefore(canvas, stage.querySelector('.hero + *')); }
function live() {
  const a = new Scene(actEl, (p, t, dt, s) => { if (!isBooking()) drawAct(p, t, dt, s); }, { ease: 8 });
  a.onmeasure = s => {
    const h = rel($('.hero__slot'), s.stage), g = rel($('.gods__slot'), s.stage), wide = s.w >= 900 && s.w > s.h;
    A.w = s.w; A.h = s.h; A.x = s.w / 2; A.y = h.y; A.r = Math.min(h.w, h.h, wide ? 1e4 : s.w * .92) / 2;
    A.sy = h.y; A.ir = Math.min(h.w, h.h) / 2;
    const wb = rel($('.word'), s.stage), lap = wb.top + wb.h * .8 + A.r;          // край тарелки ложится на низ букв
    if (!wide) A.y = lerp(lap, Math.max(lap, h.y), .5);
    const vis = $('.hero').clientHeight;
    A.cy = vis * (wide ? .6 : .595); A.cr = wide ? vis * .4 : Math.min(s.w * .6, vis * .4);
    A.mid = (vis - bar.clientHeight) / 2; A.oa = s.w * (wide ? .36 : .37); A.ob = A.mid * (wide ? .74 : .76); A.or = wide ? vis * .27 : Math.min(s.w * .37, vis * .21);
    A.fx = s.w / 2; A.fy = g.y + g.h * .035; A.fr = Math.min(g.h * .47, s.w * .45);
    A.slot = $('h3', gods[0]).clientHeight;
    A.ring = Math.max(A.fr * 3.1, s.w * (wide ? .62 : 1.3)); wheel.style.width = wheel.style.height = px(A.ring); wheel.style.top = '0'; wheel.style.left = '0';
    circle(tapHero, A.x, A.y, A.r);
    arc.style.width = arc.style.height = px(A.r * 2.4); arc.style.left = px(A.x - A.r * 1.2); arc.style.top = px(A.y - A.r * 1.2);
    const ar = (100 + (wide ? 27 : 25) / (A.r / 100)).toFixed(1); $('#arc').setAttribute('d', `M-${ar} 0A${ar} ${ar} 0 0 0 ${ar} 0`);
    const fs = (wide ? 19 : 17) / (A.r / 100); arcText.style.fontSize = fs.toFixed(2) + 'px';
    sound.style.top = px(A.y + A.r * (wide ? .8 : .77)); if (wide) sound.style.left = px(s.w / 2 - A.r * 1.12);
    if (canvas.parentNode === s.stage) sizeCanvas(s.w, s.h);
  };
  a.onenter = s => { take(s.stage); sizeCanvas(s.w, s.h); };
  a.measure();
  wheel.innerHTML = `<svg viewBox="-100 -100 200 200"><path d="${meanderRing(40, 84, 96)}" fill="none" stroke="currentColor" stroke-width="1.75"/></svg>`;

  const z = new Scene(finEl, (p, t, dt, s) => { if (!isBooking()) drawFin(p, t, dt, s); }, { ease: 7 });
  z.onmeasure = s => {
    const h = rel($('.fin__slot'), s.stage); F.h = s.h; F.x = h.x; F.y = h.y; F.r = Math.min(h.w, h.h) / 2 * .97;
    circle(tapFin, F.x, F.y, F.r); if (canvas.parentNode === s.stage) sizeCanvas(s.w, s.h);
  };
  z.onleave = () => { F.own = false; bar.classList.remove('off'); };
  z.onenter = s => { take(s.stage); sizeCanvas(s.w, s.h); };
  z.measure();

  const go = i => window.scrollTo({ top: a.top + (GODS + STEP * i) / RUN * a.run, behavior: 'smooth' });
  dots.forEach((b, i) => b.addEventListener('click', () => go(i)));
  gods.forEach((g, i) => $('.btn', g).addEventListener('focus', e => { if (Math.round(focusAt(a.target * RUN)) !== i || a.target * RUN < GODS - .1) go(i); }));
  $('.skip').addEventListener('click', e => { e.preventDefault(); go(0); $('.btn', gods[0]).focus({ preventScroll: true }); });
  if (location.hash === '#cabins') go(0);

  import('./plate.js').then(m => { plate = m.createPlate(canvas, { knock }); if (!plate) throw 0; const s = a.visible || !z.visible ? a : z; take(s.stage); sizeCanvas(s.w, s.h); })
    .catch(e => { if (e) console.info('Тарелка без объёма:', e.message || e); plate = null; flat(); root.classList.add('nogl'); born = performance.now() / 1000; });
}
if (!reduce) live();
else flat(), import('./plate.js').then(m => {
  // Без движения: один готовый кадр
  plate = m.createPlate(canvas); if (!plate) return;
  root.classList.add('one'); let left = 0;
  onResize(() => { left = 90; sizeCanvas(canvas.clientWidth, canvas.clientHeight); });
  onFrame((t, dt) => { if (left-- <= 0) return; const h = rel($('.hero__slot'), $('.act .stage')); plate.draw({ t: 1, dt: 0, x: h.x, y: h.y, r: Math.min(h.w, h.h) / 2 * .98, tilt: [.24, .08], spin: .25, burst: 0, fk: 0, focus: 0, fx: 0, fy: 0, fr: 100, join: 0, light: [-.35, -.4], dark: 0 }); });
}).catch(() => {});

/* ---------- цвет верхней панели браузера следует за разделом ---------- */
const theme = $('meta[name=theme-color]'), zones = $$('.why,.laws');
let clay = true;
onResize(() => { zones.forEach(z => { const r = z.getBoundingClientRect(); z._t = r.top + scrollY; z._b = z._t + r.height; }); });
onFrame(() => {
  const c = view.y < view.h * .5 || zones.some(z => view.y + 10 > z._t && view.y + 10 < z._b);
  if (c !== clay) { clay = c; theme.content = c ? '#E2562B' : '#120A07'; }
});
