// Слова, которые зажигает луч. Снизу лежит обычный читаемый текст, сверху его светлая копия
// в мягком круглом окне. Окно едет за лучом, копия внутри едет обратно: меняются только transform и opacity.

// Текст копии рисуют стили из data-c: иначе поисковики прочтут каждое слово дважды
export function ghost(el) {
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 1) ghost(n);
    else if (n.nodeType === 3) { const s = document.createElement('span'); s.dataset.c = n.data; n.replaceWith(s); }
  }
}

export class Lit {
  // r: радиус света в долях ширины слова; sy: если слово вытянуто по вертикали, круг остаётся кругом
  constructor(el, { r = .5, sy = 1, min = 0 } = {}) {
    Object.assign(this, { el, r, sy, min, on: false, k: -1 });
    const base = document.createElement('span');
    base.className = 'lit-base';
    base.append(...el.childNodes);
    this.base = base;
    this.win = document.createElement('span');
    this.win.className = 'lit-win';
    this.win.setAttribute('aria-hidden', 'true');
    this.inn = document.createElement('span');
    this.inn.className = 'lit-in';
    this.inn.append(...[...base.childNodes].map(n => n.cloneNode(true)));
    this.inn.querySelectorAll?.('.sr').forEach(n => n.remove());
    ghost(this.inn);
    this.win.append(this.inn);
    el.append(base, this.win);
    el.classList.add('lit');
    this.size();
  }
  // Сначала меряем все слова, потом пишем: иначе вёрстка пересчитывается заново на каждом
  static fit(all) { const m = all.map(l => l.measure()); all.forEach((l, i) => l.size(...m[i])); }
  measure() { return [parseFloat(getComputedStyle(this.el).width) || this.el.offsetWidth, this.el.offsetHeight]; }
  size(w = 0, h = 0) {
    if (!w) [w, h] = this.measure();
    this.w = w; this.h = h;
    // окно и копия внутри стоят ровно на точках экрана, иначе буквы двоятся
    this.q = Math.min(2, devicePixelRatio || 1);
    this.R = Math.round(Math.max(this.min, w * this.r)); this.Ry = Math.round(this.R / this.sy);
    const s = this.win.style, i = this.inn.style;
    s.width = 2 * this.R + 'px'; s.height = 2 * this.Ry + 'px';
    i.width = w + 'px'; i.height = h + 'px';
    this.k = -1; this.x = NaN;
  }
  // x, y: центр света в координатах самого слова, k: яркость 0…1
  light(x, y, k = 1) {
    if (k !== this.k) { this.win.style.opacity = k < .004 ? 0 : k.toFixed(3); this.k = k; }
    if (k < .004 || (x === this.x && y === this.y)) return;
    this.x = x; this.y = y;
    const X = Math.round((x - this.R) * this.q) / this.q, Y = Math.round((y - this.Ry) * this.q) / this.q;
    this.win.style.transform = `translate3d(${X.toFixed(2)}px,${Y.toFixed(2)}px,0)`;
    this.inn.style.transform = `translate3d(${(-X).toFixed(2)}px,${(-Y).toFixed(2)}px,0)`;
  }
  // Насколько слово остаётся тёплым после луча
  warm(v) { v = +v.toFixed(3); if (v !== this.v) { this.v = v; this.base.style.opacity = v; } }
}
