// Фильм за текстом: прокрутка ведёт камеру по фотографии города, от заката к дому 40×40, а в конце страницы обратно, к рассвету. Всё обратимо.
import { onFrame, onResize, view, clamp, damp, seg, smooth, lerp, tween, inOutCubic, curve, finePointer, wake } from './core.js';
import { createPhoto } from './photo.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;

/* Камера: доля пути, приближение (0 весь город, 1 дом во весь кадр), насколько спустились к дороге, время (0 закат, 1 вечер, 2 у дома, 2.2 ночь, 3 рассвет) */
const TALL = [[0, 0, 0, 0], [.07, .003, 0, .1], [.16, .012, 0, .8], [.50, .052, 4, 1], [.58, .11, 12, 1.3], [.68, .42, 30, 1.5], [.78, .78, 20, 1.6], [.87, .97, 0, 1.95], [.92, 1, 0, 2], [1, 1.03, 0, 2]];
const WIDE = [[0, 0, 0, 0], [.07, .002, 0, .1], [.16, .006, 0, .8], [.50, .018, 3, 1], [.58, .07, 12, 1.3], [.68, .38, 30, 1.5], [.78, .76, 20, 1.6], [.87, .97, 0, 1.95], [.92, 1, 0, 2], [1, 1.022, 0, 2]];
const HOME = [[0, 1.03, 0, 2.05], [.30, 1.002, 0, 2.2], [.54, .985, 0, 2.2], [.68, .50, 20, 2.6], [.84, .02, 0, 3], [1, 0, 0, 3]];
const path = keys => { const t = keys.map(k => k[0]), c = keys[0].slice(1).map((_, i) => curve(t, keys.map(k => k[i + 1]))); return p => c.map(f => f(p)); };
/* Свет по времени: общий тон (красный, зелёный, синий), сила огней, рассвет */
const mood = path([[0, 1, 1, 1, 1, 0], [1, .66, .70, .86, 1.06, 0], [1.5, .57, .61, .79, 1.12, 0], [2, .82, .81, .91, 1.03, 0], [2.2, .44, .47, .67, 1.08, 0], [2.6, .56, .57, .72, 1, .35], [3, .96, .96, .98, 1, 1]]);

/* Кто когда написал и погасил окно */
const SAY = i => .205 + i * .042, LEAVE = i => SAY(i) + .086, LIFT = { tall: [173, 124, 70, 14, 141, 55], wide: [14, 40, 20, 60, 40, 44], mid: [40, 40, 14, 60, 80, 44], low: [84, 40, 14, 95, 180, 44] };
const SHOTS = { hero: [-1, -1, .025, .075], chat: [.125, .165, .535, .565], road: [.585, .625, .715, .745], home: [.845, .885, 9, 9] }, DAWN = { more: [.36, .42, .54, .58], bye: [.78, .84, 9, 9] };

export function createFilm(giveUp) {
  const canvas = $('.city'), film = $('.film'), dawn = $('.dawn'), chat = $('.chat'), bubbles = $$('li', chat);
  const city = createPhoto(canvas, { winter: root.classList.contains('snowy') ? 1 : 0 });
  if (!city) return null;
  const shots = $$('.shot', film).map(el => ({ el, on: SHOTS[el.dataset.shot], a: -1 })), last = $$('[data-dawn]', dawn).map(el => ({ el, on: DAWN[el.dataset.dawn], a: -1 }));
  let H = 0, W = 0, wide = false, way = path(TALL), end = path(HOME), top1 = 0, len1 = 1, top2 = 0, len2 = 1, end1 = 0, off = 0, p = 0, q = 0, wave = 11, sign = 0, ready = false, mx = 0, my = 0, tx = 0, ty = 0, sizes = [], deep = -1, blur = 0, asked = false;

  onResize(() => {
    W = view.w; H = canvas.parentNode.offsetHeight; const y = scrollY, a = film.getBoundingClientRect(), b = dawn.getBoundingClientRect(), s = $('.stage', film).offsetHeight;
    wide = W / H > .95; way = path(wide ? WIDE : TALL);
    top1 = a.top + y; end1 = a.bottom + y; len1 = Math.max(1, a.height - s); top2 = b.top + y; len2 = Math.max(1, b.height - s); off = end1 - (W >= 900 ? s - 8 : 60);      // шапка висит только на широком экране: стена приходит под неё, как только кадр тронулся
    sizes = bubbles.map(e => [e.offsetWidth, e.offsetHeight]);
    city.size(W, H, view.dpr); if (asked) city.more();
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
      const s = city.spot(i), [w, h] = sizes[i], m = wide ? 24 : 14, lift = LIFT[wide ? (H < 560 ? 'low' : H < 700 ? 'mid' : 'wide') : 'tall'][i] * H / (wide ? 900 : 844), x = clamp(i % 2 ? s.x - w : s.x, m, view.w - m - w), y = s.y - h - lift;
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
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(gone); city.ready.then(ok => { if (ok && ready) { wave = -1; sign = 1; root.classList.add('on'); } }); });

  const say = Array(6).fill(0);
  let before = 0, seen = 0, spent = 0;
  function frame(t, dt) {
    const y = view.y, inFilm = y < end1, inDawn = y + view.h > top2; if (!ready || !(inFilm || inDawn)) { deep = -1; return; }
    if (seen < 14 && y < 8) { if (before && ++seen) spent += Math.min(.35, t - before); before = t; if (seen === 14 && spent > 2) return quit(); }      // видеокарты нет, рисует процессор: лучше готовые кадры, чем рывки
    if (!view.capped) city.pace.frame(dt * 1000);
    if (!asked && y > 8) { asked = true; city.more(); }
    mx = damp(mx, tx, 3, dt); my = damp(my, ty, 3, dt);
    const night = inDawn && !inFilm; let c, sg = sign, lights = 1, fall = 1;
    if (night) {
      q = damp(q, clamp((y - top2 + view.h) / (len2 + view.h)), 7, dt); c = end(q); words(q, last); say.fill(0);
      sg = 1 - smooth(seg(q, .60, .62)) * .6 + smooth(seg(q, .63, .64)) * .4 - smooth(seg(q, .655, .67)) * .8; lights = 1 - smooth(seg(q, .57, .76)); fall = 1 - seg(q, .58, .84);
    } else {
      p = damp(p, clamp((y - top1) / len1), 8, dt); c = way(p); words(p);
      for (let i = 0; i < 6; i++) say[i] = seg(p, SAY(i) - .012, SAY(i) + .004) * (1 - seg(p, LEAVE(i), LEAVE(i) + .010));
    }
    const [z, down, time] = c, [r, g, b, gain, morning] = mood(time), calm = 1 - Math.min(1, z), d = city.depth(z), v = deep < 0 ? 0 : (d - deep) / dt * .030; deep = d; blur = damp(blur, clamp(v, -.12, .12), 16, dt);
    city.draw({ z, x: (mx * 5 + Math.sin(t * .21) * .7) * calm, y: down + (my * 2.4 + Math.sin(t * .17) * .4) * calm, blur: Math.abs(blur) < .0006 ? 0 : blur, amb: [r, g, b], lights, sign: sg, gain, dawn: morning, t: t % 4000, wave, flow: lights, say, fall, mx });
    if (!night) talk(p);
  }

  return {
    async start() {
      if (!(await city.ready)) return false;
      p = clamp((scrollY - top1) / len1); q = clamp((scrollY - top2 + view.h) / (len2 + view.h)); ready = true; onFrame(frame);
      root.classList.add('on');
      if (p > .04 || scrollY > end1) { wave = -1; sign = 1; return true; }
      wake(4200); tween(3000, k => { wave = 11 * (1 - k) ** 1.7 - k; }, inOutCubic).then(() => { wave = -1; asked = true; city.more(); });                                // фонари и окна загораются от нас к горам
      const flick = [[0, 0], [.55, 0], [.57, .8], [.60, .15], [.66, .15], [.68, 1], [.74, .35], [.78, 1], [1, 1]], f = curve(flick.map(v => v[0]), flick.map(v => v[1])); tween(3300, (_, k) => { sign = f(k); });      // вывеска мигнула и зажглась
      return true;
    },
    get shot() { return view.y < end1 ? (p < .1 ? 0 : p < .57 ? 1 : p < .8 ? 2 : 3) : -1; },
    get ground() { return view.y < off ? 'night' : view.y + 60 < top2 ? 'wall' : q < .73 ? 'night' : 'dawn'; },
  };
}
