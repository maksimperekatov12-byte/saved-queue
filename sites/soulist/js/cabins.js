// Афиши кабинок: обычная горизонтальная прокрутка, а поворот, глубина и свет считаются от её положения.
// Рисованная афиша висит перед снимками кабинки. В луче она поднимается, как занавес, и видно саму комнату.
import { clamp, lerp, onFrame, onResize, reduce, smooth, view, wake } from './core.js';
import { Lit } from './lit.js';
import { POSTERS } from './posters.js';
import { tr } from './tr.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

const make = (tag, name) => { const e = document.createElement(tag); e.className = name; return e; };
const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>';

// see: показать снимки кабинки крупно
export function createCabins(root, see) {
  const track = root.querySelector('.track'), bills = [...root.querySelectorAll('.bill')], last = bills.length - 1;
  // Ткань берёт цвет афиши чуть глуше: это бархат в темноте, а не вывеска
  const cloth = c => { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return c.map(v => lerp(v, l, .16) * .8); };
  const colors = bills.map((b, i) => ({ tint: i ? cloth(rgb(POSTERS[i].tint)) : [.56, .06, .27], gel: rgb(POSTERS[i].gel) }));

  const items = bills.map((el, i) => {
    const sheet = el.querySelector('.sheet'), name = el.querySelector('.name'), cap = el.querySelector('.cap');
    const face = sheet.querySelector('.face') || sheet.appendChild(make('div', 'face')), art = make('div', 'art'), dark = make('i', 'dark'), look = make('button', 'look');
    const shots = [...face.querySelectorAll('picture:not([hidden]) img')];
    art.innerHTML = POSTERS[i].svg();
    face.append(art); sheet.append(dark);
    if (shots.length) {
      look.type = 'button'; look.innerHTML = EYE; look.setAttribute('aria-label', tr('{name}: фотографии крупно', { name: name.textContent }));
      look.addEventListener('click', () => { if (i === at()) see(el); else go(i); });
      sheet.append(look);
    }
    return { el, sheet, art, dark, cap, name, look, shots, btn: el.querySelector('.cta'), lit: new Lit(name, { r: .46 }), near: null, asked: false, here: false, tries: 0, got: 0, up: 0 };
  });

  const state = { index: 0, tint: colors[0].tint, gel: colors[0].gel, cx: 0 };
  let aside = 0, pitch = 1, x = 0, current = -1, top = 0, height = 0, dirty = true, hung = 0, tall = 1, rise = 0, wanted = -1;

  track.addEventListener('scroll', () => { x = track.scrollLeft; dirty = true; }, { passive: true });

  onResize(() => {
    // Имя кабинки ложится во всю доступную ширину, но не выше отведённого места
    const cs = getComputedStyle(root), room = parseFloat(cs.getPropertyValue('--name-room')) * view.w, max = parseFloat(cs.getPropertyValue('--name-max')) * Math.min(view.w, view.h * 1.7);
    // offsetWidth, а не scrollWidth: в тот попадает круг света прежнего размера, и при повторном замере имя сжималось
    for (const it of items) { it.name.style.fontSize = '100px'; it.nw = it.name.offsetWidth; }
    const sizes = items.map(it => Math.min(max, 100 * room / Math.max(1, it.nw))), top1 = Math.max(...sizes);
    // короткие имена крупнее, но строка и кнопка под ними у всех на одной высоте
    const tail = view.wide || view.w < 480 ? 0 : top1 * .14 - 8;      // на планшете имя крупное, и хвост «у» в «Тупак» доставал до строки под ним
    items.forEach((it, i) => { it.name.style.fontSize = sizes[i].toFixed(1) + 'px'; it.name.style.marginBottom = ((top1 - sizes[i]) * .48 + tail).toFixed(1) + 'px'; });
    for (const it of items) it.lit.size();
    pitch = Math.max(1, bills[1].offsetLeft - bills[0].offsetLeft);
    aside = view.wide ? view.w * .2 : 0;     // справа от афиши на широком экране стоит текст
    x = track.scrollLeft;
    const r = root.getBoundingClientRect(), p = items[0].sheet;
    top = r.top + scrollY; height = r.height;
    hung = bills[0].getBoundingClientRect().top + scrollY; tall = p.offsetHeight;
    state.cx = bills[0].offsetLeft + p.offsetWidth / 2;
    dirty = true;
  });

  const go = (i, focus) => {
    i = clamp(i, 0, last);
    track.scrollTo({ left: i * pitch, behavior: reduce ? 'instant' : 'smooth' });
    if (focus) items[i].btn.focus({ preventScroll: true });
  };
  const at = () => Math.round(x / pitch);
  track.addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); go(at() + k, e.target.matches('button')); }
    if (e.key === 'Home') { e.preventDefault(); go(0); }
    if (e.key === 'End') { e.preventDefault(); go(last); }
  });
  const prev = root.querySelector('.prev'), next = root.querySelector('.next');
  prev.addEventListener('click', () => go(at() - 1));
  next.addEventListener('click', () => go(at() + 1));
  bills.forEach((b, i) => b.addEventListener('click', e => { if (i !== at() && !e.target.closest('button')) go(i); }));
  items.forEach((it, i) => it.btn.addEventListener('focus', () => { if (i !== at()) go(i); }));

  /* ---------- снимки ---------- */
  const arrive = img => new Promise((ok, no) => {
    const shown = () => ok(img.decode?.().catch(() => {}));
    if (img.complete && img.naturalWidth) return shown();
    img.onload = shown; img.onerror = no;
    img.loading = 'eager';
    if (img.complete) img.src = img.src;      // этот снимок уже просили, но пропала связь
  });
  // Пока снимок в пути, на листе остаётся рисунок. Не пришёл: просим ещё, каждый раз с паузой подольше
  const ask = it => {
    if (it.asked || !it.shots.length) return;
    it.asked = true;
    Promise.all(it.shots.map(arrive)).then(() => { it.here = dirty = true; it.el.classList.add('here'); wake(1500); }, () => setTimeout(() => { it.asked = false; wanted = -1; }, 4000 * ++it.tries));
  };

  onFrame((now, dt) => {
    // Просим за полтора экрана до афиш: нынешнюю кабинку, одну назад и две вперёд
    const mid = clamp(at(), 0, last);
    if (mid !== wanted && view.y + view.h * 2.5 > top) { wanted = mid; items.slice(Math.max(0, mid - 1), mid + 3).forEach(ask); }
    if (view.y + view.h < top - 100 || view.y > top + height + 100) return;
    // Первая афиша поднимается, пока въезжает на экран: от середины листа до его нижнего края
    const up1 = reduce ? 1 : smooth(clamp((view.y + view.h - hung) / tall * 2 - 1));
    if (up1 !== rise) { rise = up1; dirty = true; }
    if (!dirty) return;
    dirty = false;
    const f = clamp(x / pitch, 0, last), a = Math.floor(f), b = Math.min(last, a + 1), t = f - a;
    state.index = f;
    state.tint = mix(colors[a].tint, colors[b].tint, t);
    state.gel = mix(colors[a].gel, colors[b].gel, t);
    items.forEach((it, i) => {
      const d = i - f, ad = Math.abs(d), near = ad < 2.6;
      if (near !== it.near) { it.near = near; it.el.classList.toggle('far', !near); it.sheet.style.visibility = near ? 'visible' : 'hidden'; }
      if (!near) { if (it.capOn !== false) { it.capOn = false; it.cap.style.opacity = 0; } return; }
      const c = clamp(d, -1, 1), s = Math.sign(d), e = ad < 1 ? ad * ad * (3 - 2 * ad) : 1;
      if (reduce) { it.dark.style.opacity = (e * .7).toFixed(3); }
      else {
        const px = -s * (Math.max(0, ad - 1) * pitch * .34 + e * pitch * .1) + (d > 0 ? e * aside : 0);
        it.sheet.style.transform = `perspective(1100px) translate3d(${px.toFixed(1)}px,${(e * 14).toFixed(1)}px,${(-e * 150).toFixed(1)}px) rotateY(${(-c * 42).toFixed(2)}deg) rotateZ(${(c * 1.6).toFixed(2)}deg)`;
        it.dark.style.opacity = clamp(e * .55 + Math.max(0, ad - 1) * .3).toFixed(3);
      }
      if (it.here) {
        if (it.got < 1) { it.got = reduce ? 1 : Math.min(1, it.got + dt / .9); dirty = true; }
        const up = smooth(clamp((.6 - ad) / .48)) * rise * smooth(it.got);
        if (up !== it.up) {
          it.up = up;
          if (reduce) it.art.style.opacity = (1 - up).toFixed(3); else it.art.style.transform = up ? `translate3d(0,${(-up * 102).toFixed(2)}%,0)` : '';
        }
      }
      const on = ad < .62;
      if (on !== it.capOn) { it.capOn = on; if (!on) it.cap.style.opacity = 0; }
      if (on) {
        const o = clamp(1 - ad * 1.75);
        it.cap.style.opacity = (o * o * (3 - 2 * o)).toFixed(3);
        if (!reduce) it.cap.style.transform = `translate3d(${(d * pitch * .35).toFixed(1)}px,0,0)`;
        it.lit.light(it.lit.w * (.5 - d * 1.5), it.lit.h * .5, 1);
      }
    });
    const i = at();
    if (i !== current) {
      current = i;
      items.forEach((it, j) => { it.btn.tabIndex = it.look.tabIndex = j === i ? 0 : -1; it.el.classList.toggle('now', j === i); });
      prev.disabled = i <= 0; next.disabled = i >= last;
    }
  });
  return state;
}
