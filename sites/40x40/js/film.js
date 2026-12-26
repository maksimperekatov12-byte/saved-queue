// Фильм за текстом: прокрутка ведёт камеру от заката к дому 40×40, а в конце страницы к рассвету. Всё обратимо.
import { onFrame, onResize, view, clamp, damp, seg, smooth, lerp, tween, inOutCubic, curve, finePointer, wake } from './core.js';
import { createCity } from './city.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, RAD = Math.PI / 180;

/* Камера: доля пути, x, высота, z, поворот, наклон (вверх плюс), угол обзора, время суток (0 закат, 1 вечер, 2 ночь, 3 рассвет). Первый кадр стоит там, откуда снята фотография */
const TALL = [
  [0, 0, 5.6, 4, 0, 2.2, 50, 0],
  [.07, 0, 5.7, 2, 0, .9, 50, .12],
  [.20, 0, 24, -2.5, 0, -21, 56, .85],
  [.50, 0, 23, -7.5, 0, -21.5, 56, 1.12],
  [.66, 0, 2.0, -34, 0, 1.5, 62, 1.5],
  [.76, 0, 1.4, -58, 0, 4, 58, 1.8],
  [.90, 0, 1.4, -74, 0, 8.6, 50, 2],
  [1, 0, 1.5, -74.9, 0, 8.6, 50, 2],
];
const WIDE = [
  [0, 0, 5.6, 4, 0, 4.4, 40, 0],
  [.07, 0, 6, 3, 0, 3.4, 40, .12],
  [.20, 0, 23, -.5, -7, -17, 44, .85],
  [.50, 0, 22, -5.5, -7, -17.5, 44, 1.12],
  [.66, 0, 2.0, -34, 0, 3, 52, 1.5],
  [.76, 0, 1.4, -56, -2, 4.5, 48, 1.8],
  [.90, 0, 1.5, -71, -10.5, 7, 42, 2],
  [1, 0, 1.7, -76, -11, 6.8, 42, 2],
];
const DAWN_TALL = [[0, 0, 1.6, -75, 0, 9, 50, 2.05], [.56, 0, 1.9, -73.6, 0, 8.4, 50, 2.2], [.84, -3, 8, -62, 3, -8.6, 58, 3], [1, -3, 8.6, -60.5, 3, -9, 58, 3]];
const DAWN_WIDE = [[0, 0, 1.7, -75, -11, 6.8, 42, 2.05], [.56, 0, 2, -73, -11, 6.6, 42, 2.2], [.84, -6, 7, -64, 5, 1, 40, 3], [1, -6, 7.4, -62.5, 5, .8, 40, 3]];
const path = keys => { const t = keys.map(k => k[0]), c = [1, 2, 3, 4, 5, 6, 7].map(i => curve(t, keys.map(k => k[i]))); return p => c.map(f => f(p)); };

/* Кто когда написал, погасил окно и доехал */
const WHO = [0, 3, 4, 1, 2, 5];                                        // чьё окно говорит: соседние сообщения далеко друг от друга
const SAY = i => .205 + i * .042, LEAVE = i => SAY(i) + .036, ARRIVE = i => .72 + i * .026;
const SHOTS = { hero: [-1, -1, .025, .075], chat: [.125, .165, .535, .565], road: [.585, .625, .715, .745], home: [.845, .885, 9, 9] }, DAWN = { more: [.36, .42, .54, .58], bye: [.78, .84, 9, 9] };

export function createFilm(giveUp) {
  const canvas = $('.city'), film = $('.film'), dawn = $('.dawn'), chat = $('.chat'), bubbles = $$('li', chat);
  const city = createCity(canvas, { winter: root.classList.contains('snowy') ? 1 : 0, fest: root.classList.contains('fest') ? 1 : 0 });
  if (!city) return null;
  const shots = $$('.shot', film).map(el => ({ el, on: SHOTS[el.dataset.shot], a: -1 })), last = $$('[data-dawn]', dawn).map(el => ({ el, on: DAWN[el.dataset.dawn], a: -1 }));
  let H = 0, W = 0, wide = false, way = path(TALL), end = path(DAWN_TALL), top1 = 0, len1 = 1, top2 = 0, len2 = 1, end1 = 0, off = 0, p = 0, q = 0, wave = 0, sign = 0, ready = false, mx = 0, my = 0, tx = 0, ty = 0, sizes = [];

  onResize(() => {
    W = view.w; H = canvas.parentNode.offsetHeight; const y = scrollY, a = film.getBoundingClientRect(), b = dawn.getBoundingClientRect(), s = $('.stage', film).offsetHeight;
    wide = W / H > .95; way = path(wide ? WIDE : TALL); end = path(wide ? DAWN_WIDE : DAWN_TALL);
    top1 = a.top + y; end1 = a.bottom + y; len1 = Math.max(1, a.height - s); top2 = b.top + y; len2 = Math.max(1, b.height - s); off = end1 - (W >= 900 ? s - 8 : 60);      // шапка висит только на широком экране: стена приходит под неё, как только кадр тронулся
    sizes = bubbles.map(e => [e.offsetWidth, e.offsetHeight]);
    city.size(W, H, view.dpr);
  });
  if (finePointer) addEventListener('pointermove', e => { tx = e.clientX / view.w - .5; ty = e.clientY / view.h - .5; }, { passive: true });

  const show = (s, a) => { if (Math.abs(a - s.a) < .004) return; s.a = a; s.el.style.opacity = a.toFixed(3); s.el.style.transform = a > .995 ? '' : `translate3d(0,${((1 - a) * (s.out ? -26 : 26)).toFixed(1)}px,0)`; };
  function words(k, list = shots) {
    for (const s of list) { const [a, b, c, d] = s.on, i = a < 0 ? 1 : smooth(seg(k, a, b)), o = smooth(seg(k, c, d)); s.out = o > 0; show(s, i * (1 - o)); if (list === last) s.el.classList.toggle('on', s.a > .02); }
  }
  // Сообщение висит над окном, из которого его написали: от окна к нему тянется тонкая нить
  const bub = bubbles.map(() => -1);
  function talk(k) {
    bubbles.forEach((e, i) => {
      const a = smooth(seg(k, SAY(i), SAY(i) + .016)) * (1 - smooth(seg(k, SAY(i) + .100, SAY(i) + .118))); if (a < .002 && bub[i] < .002) return; bub[i] = a;
      const f = city.friends[WHO[i]], s = city.spot(f.x, f.y, f.z), [w, h] = sizes[i], m = wide ? 24 : 14, left = f.x < 0, lift = wide ? 20 : 14;
      const x = clamp(left ? s.x - 16 : s.x - w + 16, m, view.w - m - w), y = s.y - h - lift;
      e.style.opacity = a.toFixed(3); e.style.transform = `translate3d(${x.toFixed(1)}px,${(y + (1 - a) * 14).toFixed(1)}px,0)`;
      e.style.setProperty('--lx', clamp(s.x - x, 1, w - 2.5).toFixed(1) + 'px'); e.style.setProperty('--l', (lift - (1 - a) * 14).toFixed(1) + 'px');
    });
  }

  // С клавиатуры дошли до адреса, а он появляется только в последнем кадре: прокручиваем туда
  $('.bye', dawn).addEventListener('focusin', () => { if (ready && last[1].a < .9) scrollTo({ top: 1e9, behavior: 'instant' }); });

  // Телефон забрал видеопамять: показываем небо, а если за три секунды не вернул, переходим на готовые кадры
  let gone = 0;
  const quit = () => { ready = false; for (const el of [...shots, ...last].map(s => s.el).concat(bubbles)) el.style.opacity = el.style.transform = ''; giveUp(); };
  const wait = () => { gone = setTimeout(() => document.hidden ? wait() : quit(), 3000); };
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('on'); clearTimeout(gone); wait(); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(gone); city.whole.then(ok => { if (ok && ready) { wave = 999; sign = 1; root.classList.add('on'); } }); });

  const go = Array(6).fill(0), lit = Array(6).fill(0);
  let before = 0, seen = 0, spent = 0, early = false;
  function frame(t, dt) {
    const y = view.y, inFilm = y < end1, inDawn = y + view.h > top2; if (!ready || !(inFilm || inDawn)) return;
    if (seen < 14 && y < 8) { if (before && ++seen) spent += Math.min(.35, t - before); before = t; if (seen === 14 && spent > 2) return quit(); }      // видеокарты нет, рисует процессор: лучше готовые кадры, чем рывки
    if (!view.capped) city.pace.frame(dt * 1000);
    mx = damp(mx, tx, 3, dt); my = damp(my, ty, 3, dt);
    const night = inDawn && !inFilm;
    if (night && !city.done) { early = true; root.classList.remove('on'); q = clamp((y - top2 + view.h) / (len2 + view.h)); return words(q, last); }      // город ещё загружается, а человек уже у адреса: адрес виден сразу, на рассветном небе
    if (early) { early = false; root.classList.add('on'); }
    let c, sg = sign, home, cars, fall = 1, photo = 0, grow = 1, flow = 0;
    if (night) {
      q = damp(q, clamp((y - top2 + view.h) / (len2 + view.h)), 7, dt); c = end(q); words(q, last);
      sg = 1 - smooth(seg(q, .60, .62)) * .6 + smooth(seg(q, .63, .64)) * .4 - smooth(seg(q, .655, .67)) * .8; home = lerp(1, .06, smooth(seg(q, .56, .74))); cars = .3 * seg(q, .66, .86); fall = 1 - seg(q, .56, .84); go.fill(0); lit.fill(0);
    } else {
      if (!city.done) p = Math.min(p, .074); p = damp(p, Math.min(clamp((y - top1) / len1), city.done ? 1 : .074), 8, dt); c = way(p); let come = 0;
      for (let i = 0; i < 6; i++) { const g = seg(p, LEAVE(i), ARRIVE(i)); go[WHO[i]] = lerp(g, smooth(g), .7); come += seg(p, ARRIVE(i) - .02, ARRIVE(i)); lit[WHO[i]] = seg(p, .10, .18) * (.4 + .9 * seg(p, SAY(i) - .012, SAY(i))) * (1 - seg(p, LEAVE(i), LEAVE(i) + .012)); }
      home = .35 + .65 * come / 6; cars = 1 - seg(p, .5, .72); photo = 1 - smooth(seg(p, .075, .135)); grow = lerp(1.16, 1, smooth(seg(p, .1, .4))); flow = lerp(1, .20, smooth(seg(p, .09, .22))); words(p);
    }
    const [x, h, z, yaw, tilt, fov, time] = c, a = (yaw + mx * 1.6 + Math.sin(t * .10) * .25) * RAD, b = (tilt - my * 1.0 + Math.sin(t * .13) * .12) * RAD, ex = x + mx * .5 + Math.sin(t * .11) * .16, ey = h + Math.sin(t * .17) * .05;
    city.draw({ eye: [ex, ey, z], at: [ex + Math.sin(a) * Math.cos(b), ey + Math.sin(b), z - Math.cos(a) * Math.cos(b)], fov, time, t: t % 4000, wave, sign: sg, home, cars, fall, go, friends: lit, photo, grow, flow });
    if (!night) talk(p);
  }

  return {
    async start() {
      const here = () => { p = clamp((scrollY - top1) / len1); q = clamp((scrollY - top2 + view.h) / (len2 + view.h)); return p > .04 && scrollY < end1; };      // открыли страницу посреди полёта: там без всего города не обойтись
      if (!(await city.ready) || here() && !(await city.whole)) return false;
      here(); ready = true; onFrame(frame); city.whole.then(ok => { if (!ok && ready && !city.lost) quit(); });      // первый кадр уже виден, а дальше него камера ждёт весь город
      if (city.done || scrollY < end1) root.classList.add('on'); else early = true;
      if (p > .04 || scrollY > end1) { wave = 999; sign = 1; return true; }
      wake(4200); tween(3000, k => { wave = k * 250; }, inOutCubic).then(() => { wave = 999; });                                // фонари и окна загораются от нас к горам
      const flick = [[0, 0], [.55, 0], [.57, .8], [.60, .15], [.66, .15], [.68, 1], [.74, .35], [.78, 1], [1, 1]], f = curve(flick.map(v => v[0]), flick.map(v => v[1])); tween(3300, (_, k) => { sign = f(k); });      // вывеска мигнула и зажглась
      return true;
    },
    get shot() { return view.y < end1 ? (p < .1 ? 0 : p < .57 ? 1 : p < .8 ? 2 : 3) : -1; },
    get ground() { return view.y < off ? 'night' : view.y + 60 < top2 ? 'wall' : q < .73 ? 'night' : 'dawn'; },
  };
}
