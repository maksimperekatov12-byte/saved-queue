// Статьи 40×40: снег на подоконниках зимой и ночь, которая проходит от 22:00 до 06:00, пока листаешь
const root = document.documentElement, month = new Date(Date.now() + 6 * 36e5).getUTCMonth() + 1;      // Бишкек, UTC+6
if (month > 11 || month < 3) root.classList.add('snowy');

const night = document.querySelector('[data-night]');
if (night && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  root.classList.add('ticks');
  const dawn = night.querySelector('.night__dawn'), clock = night.querySelector('.night__clock');
  const hours = [...night.querySelectorAll('[data-at]')].map(li => { const [h, m] = li.dataset.at.split(':'); return { li, box: li.firstElementChild, at: (+h < 12 ? +h + 24 : +h) * 60 + +m }; });
  const clamp = v => Math.min(1, Math.max(0, v)), soft = v => v * v * (3 - 2 * v);
  let marks = [], span = 1, busy = false, was = '';
  const measure = () => {
    const top = night.getBoundingClientRect().top + scrollY, vh = innerHeight;
    span = vh;
    marks = hours.map((o, i) => { const r = o.li.getBoundingClientRect(), y = r.top + scrollY, pin = parseFloat(getComputedStyle(o.box).top) || vh * .46, first = i ? 0 : pin; return { from: y + first - pin, to: y + r.height - o.box.offsetHeight - pin }; });
    night.dataset.top = Math.round(top);
    draw();
  };
  const draw = () => {
    busy = false;
    const y = scrollY; let t = hours[0].at, i = 0;
    for (i = 0; i < marks.length; i++) {
      const a = marks[i], last = i === marks.length - 1;
      // Пока карточка стоит, часы стоят почти на месте, между карточками время летит
      if (y <= a.from) { const b = marks[i - 1]; if (b) t = hours[i - 1].at + (hours[i].at - hours[i - 1].at) * soft(clamp((y - b.to) / Math.max(1, a.from - b.to))); break; }
      t = hours[i].at; if (y <= a.to || last) break;
    }
    const m = Math.round(t) % 1440, s = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    if (s !== was) clock.textContent = was = s;
    const light = soft(clamp((t - 290 - 1440 + 0) / 70));
    dawn.style.opacity = light.toFixed(3);
    clock.style.color = light > .5 ? '#14223A' : '#FFF3E3';
    const end = marks[marks.length - 1];
    clock.style.opacity = (1 - clamp((y - end.to) / (span * .3))).toFixed(3);
    marks.forEach((a, k) => { hours[k].box.style.opacity = (1 - clamp((y - a.to) / (span * .16))).toFixed(3); });
  };
  addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure);
  measure();
}
