// Сутки в Michelle: время идёт вместе с прокруткой, за ним меняются свет, тени листвы, длинная ветка солнца и тарелка.
import { onFrame, onResize, view, clamp, seg, smooth, lerp, damp, curve, tween, inOutCubic, outCubic, finePointer, wake } from './core.js';
import { createTable } from './table.js';
import { lightAt } from './light.js';
import { hhmm } from './hours.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const STEP = 1.08, HOLD = .4, LAST = 1.05;                            // в экранах: от сцены до сцены, сколько сцена стоит, сколько стоит конструктор
const SCENES = [[455, 'salmon'], [780, 'bowl'], [990, 'waffles'], [1242, 'steak'], [1560, 'ramen'], [1788, 'syrniki'], [1980, 'empty']];
const N = SCENES.length, from = i => i * STEP, to = i => from(i) + (i === N - 1 ? LAST : HOLD);
export const LENGTH = to(N - 1);

export function createDay({ bits }) {
  const film = $('#day'), stage = $('.stage'), canvas = $('.table'), scenes = $$('.scene'), spots = [$('.spot'), $('.spot-build')], digits = $$('.clock i'), marks = $('.marks');
  const table = createTable(canvas); if (!table.ok) return null;
  const clock = curve(SCENES.flatMap((_, i) => [from(i), to(i)]), SCENES.flatMap(([t], i) => i === N - 1 ? [t - 14, t + 30] : [t - 10, t + 24]));
  const calmSpots = $$('[data-calm]');

  /* ---------- размеры: меряем один раз, в кадре только считаем ---------- */
  let H = 1, top = 0, end = 0, pageEnd = 1, place = [], solids = [], small = '';
  // длинная строка на невысоком телефоне: солнце отступает от текста
  const low = el => el.offsetTop + el.offsetHeight, set = (k, v) => v > 0 ? stage.style.setProperty(k, `${v.toFixed(1)}px`) : stage.style.removeProperty(k);
  const give = () => {
    for (const k of ['--low', '--less', '--down']) set(k, 0); if (view.w > 899 || view.w > view.h) return;
    const [a, b] = spots, r = a.offsetWidth / 2, q = b.offsetWidth / 2, need = Math.max(...scenes.slice(0, -1).map(low)) + 6 - (a.offsetTop + r - r * 2.05);
    set('--low', Math.min(24, need)); set('--less', (need - 24) / 3.05); set('--down', low($('.build-text')) + 6 - (b.offsetTop + q - q * 1.66));
  };
  onResize(() => {
    give(); const y = scrollY, s = stage.getBoundingClientRect(), f = film.getBoundingClientRect(); H = stage.offsetHeight; top = f.top + y; end = f.bottom + y - H; pageEnd = root.scrollHeight - view.h;
    place = spots.map(el => { const r = el.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, r: r.width / 2 }; });
    solids = $$('[data-solid]').map(el => { const r = el.getBoundingClientRect(); return [r.top + y, r.bottom + y]; });
    small = place[0].r * view.dpr < 300 ? '-s' : '';
    const h = Math.max(view.h, canvas.offsetHeight); table.size(view.w, h, Math.min(view.dpr, Math.sqrt(3.4e6 / (view.w * h))));
  });

  /* ---------- указатель: ветки рядом с ним тянутся навстречу ---------- */
  let px = -1e4, py = -1e4, push = 0, touch = 0, wave = 0;
  if (finePointer) addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });
  stage.addEventListener('click', e => { if (e.target.closest('button, a')) return; const c = place[0], d = Math.hypot(e.clientX - c.x, e.clientY - c.y) / c.r; if (d < 2.3 && d > 1) tween(900, k => { wave = Math.sin(k * Math.PI) * .8; }).then(() => { wave = 0; }); });

  /* ---------- кадр ---------- */
  const s = { table: 0, time: 0, ring: { x: 0, y: 0, r: 1, in: 1, grow: 0, bump: 1, at: 0, push: 0, touch: 0, wave: 0 }, plates: [], bits: null, calm: [0, 0, 1, 1], hush: .55, paint: [.945, .945, .925] };
  let p = 0, seen = -1, open = 0, asked = '', started = false, shown = 0, last = [], darkWas = null;
  const names = SCENES.map(([, f]) => f);
  const food = i => names[i] + small;
  const ask = i => { for (const k of [i, i + 1, i - 1]) if (names[k] !== undefined && !asked.includes(food(k) + ' ')) { asked += food(k) + ' '; const n = food(k); table.serve(n).catch(() => { asked = asked.replace(n + ' ', ''); }); } if (i >= N - 3) table.serve('bits').catch(() => {}); };

  function plates(c) {
    const out = [], wide = view.w > view.h, far = wide ? Math.max(view.w - c.x, c.r) + c.r * 1.3 : view.w / 2 + c.r * 1.3;
    for (let i = 0; i < N; i++) {
      const a = i ? seg(p, to(i - 1), from(i)) : 1, b = i < N - 1 ? seg(p, to(i), from(i + 1)) : 0; if (a <= .3 || b >= .66) continue;
      const fly = 1 - smooth(seg(a, .32, .86)), down = smooth(seg(a, .66, 1)), up = smooth(seg(b, 0, .26)), go = seg(b, .1, .64) ** 1.7;
      const lift = Math.max(1 - down, up) * .55, side = i % 2 ? 1 : -1;
      const inX = wide ? 1 : side, inY = wide ? -.55 : -.18, outX = wide ? 1 : side, outY = wide ? .5 : .12;
      out.push({ name: food(i), x: c.x + far * (fly * inX + go * outX), y: c.y + far * (fly * inY + go * outY), r: c.r * (1 + lift * .26), on: 1, lift, turn: fly * -.9 + go * .8 + (p - from(i)) * .10, i });
    }
    return out;
  }
  // когда тарелка встаёт на стол, ветки вздрагивают
  const landing = () => { for (let i = 1; i < N; i++) { const a = seg(p, to(i - 1), from(i)); if (a > .9 && a < 1) return Math.sin((a - .9) / .1 * Math.PI) * .5; } return 0; };

  function write(t) {
    const text = hhmm(Math.floor(t) % 1440).replace(':', ''); for (let i = 0; i < 4; i++) if (last[i] !== text[i]) { last[i] = text[i]; digits[i].textContent = text[i]; }
    scenes.forEach((el, i) => {
      const a = i ? smooth(seg(p, from(i) - .3, from(i) - .04)) : 1, b = i < N - 1 ? smooth(seg(p, to(i) - .04, to(i) + .22)) : 0, v = a * (1 - b);
      if (el.v !== v) { el.v = v; el.style.opacity = v.toFixed(3); el.style.transform = v === 1 ? 'none' : `translate3d(0,${((1 - a) * 46 - b * 46).toFixed(1)}px,0)`; const off = v < .02; if (el.off !== off) { el.off = off; el.style.visibility = off ? 'hidden' : 'visible'; el.inert = off || (v < .5); } else if (!off) el.inert = v < .5; }
    });
    const m = smooth(seg(p, to(0) - .02, to(0) + .26)), c = m * (1 - smooth(seg(p, to(N - 2) - .02, to(N - 2) + .2))); if (seen !== m * 9 + c) { seen = m * 9 + c; stage.style.setProperty('--clock', c.toFixed(3)); stage.style.setProperty('--marks', Math.min(m, 1 - (m - c)).toFixed(3)); stage.style.setProperty('--first', (1 - m).toFixed(3)); }
  }

  onFrame((now, dt) => {
    if (!started || document.hidden || root.classList.contains('booked')) return;
    const y = view.y, goal = clamp((y - top) / H, 0, LENGTH), left = Math.max(0, y - end);
    p = Math.abs(goal - p) < .0004 ? goal : damp(p, goal, finePointer ? 9 : 16, dt);
    const inFilm = left < H * 1.1, later = seg(y, end + H * .5, pageEnd), t = lerp(352, clock(p) + smooth(later) * 470, open === 1 ? 1 : inOutCubic(open));
    if (inFilm) write(clock(p));
    const L = lightAt(t), lum = .3 * (L.amb[0] + .6 * L.sun[0]) + .59 * (L.amb[1] + .6 * L.sun[1]) + .11 * (L.amb[2] + .6 * L.sun[2]), dark = lum < .27 && inFilm;
    if (dark !== darkWas) { darkWas = dark; root.classList.toggle('dark', dark); }
    if (solids.some(([a, b]) => y >= a && y + view.h <= b)) return;    // стол целиком закрыт цветным разделом
    const k = smooth(seg(p, to(N - 2), from(N - 1))), A = place[0], B = place[1], R = s.ring;
    R.x = lerp(A.x, B.x, k); R.y = lerp(A.y, B.y, k) - left; R.r = lerp(A.r, B.r, k); R.in = R.r * 1.235;
    const dx = px - R.x, dy = py - R.y, d = Math.hypot(dx, dy) / R.r, near = d > 1.1 && d < 2.7 ? 1 : 0;
    if (near) { const a = Math.atan2(dy, dx); push = touch < .05 ? a : push + Math.atan2(Math.sin(a - push), Math.cos(a - push)) * (1 - Math.exp(-9 * dt)); }
    touch = damp(touch, near, 6, dt); if (touch > .01 && near) wake(200);
    R.push = push; R.touch = touch; R.wave = wave + landing(); R.at = L.at; R.grow = open; R.bump = clamp(open * 2 - 1); R.cut = view.w < 900 ? k * .5 : 0;
    Object.assign(s, L); s.table = left; s.time = now; s.plates = inFilm ? plates(R) : []; s.bits = inFilm && p > to(N - 2) ? bits(now, dt) : null;
    if (open < 1) for (const q of s.plates) { const z = 1 - outCubic(seg(open, 0, .62)); q.lift = Math.max(q.lift, z * .7); q.r = R.r * (1 + q.lift * .26); q.on = seg(open, 0, .16); }
    const wide = view.w > view.h; s.calm = wide ? [view.w * .2, view.h * .5 - left, view.w * .3, view.h * .62] : [view.w * .5, view.h * .17 - left, view.w * .8, view.h * .3]; s.hush = inFilm ? .6 : 0;
    ask(clamp(Math.round((p - HOLD / 2) / STEP), 0, N - 1));
    if (table.draw(s) && !shown) { shown = 1; root.classList.add('on'); }
  });

  return {
    get p() { return p; }, get ok() { return table.ok; }, step: i => top + (from(i) + .06) * H,
    scene: () => SCENES.findIndex((_, i) => p < to(i) + (STEP - HOLD) / 2),
    async start() {
      await Promise.all([table.ready, table.serve(food(0), true)]); if (!table.ok) return false;
      asked += food(0) + ' '; started = true; p = clamp((scrollY - top) / H, 0, LENGTH);
      const first = p < .5; tween(first ? 2600 : 500, (_, k) => { open = k; }).then(() => { open = 1; }); return true;
    },
  };
}
