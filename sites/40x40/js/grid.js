// Сетка трибуны: одна клетка на всё. Считается до первой отрисовки, поэтому страница не прыгает.
(function () {
  var root = document.documentElement, g = window.grid = {}, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js', still ? 'still' : 'live');
  if (!still) root.classList.add('opening');

  function probe() {
    var d = document.createElement('div');
    d.style.cssText = 'position:absolute;visibility:hidden;top:0;left:0;width:0;height:100vh;height:100svh;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
    root.appendChild(d);
    var c = getComputedStyle(d), r = { svh: parseFloat(c.height), sat: parseFloat(c.paddingTop) || 0, sab: parseFloat(c.paddingBottom) || 0 };
    d.style.height = '100lvh';
    r.lvh = Math.max(r.svh, parseFloat(getComputedStyle(d).height) || 0);
    root.removeChild(d);
    return r;
  }

  g.update = function () {
    var a = document.activeElement, w = root.clientWidth, p = probe();
    if (g.w === w && a && a.tagName === 'INPUT' && a.type === 'text') return false;      // клавиатура не должна двигать сетку
    if (g.w === w && g.svh === p.svh && g.lvh === p.lvh && g.sab === p.sab) return false;
    var wide = w / p.svh > 1.15 && w >= 600, cols, cell, s, x, y, head, bar, strip;
    if (wide) {
      s = Math.min(p.svh, w * .625); cell = s / 40; cols = w / cell;
      x = w - s; y = (p.svh - s) / 2; head = p.sat + 3 * cell; bar = Math.ceil(60 / cell) * cell; strip = Math.min(cell, 12);
    } else {
      // картинка как можно крупнее, но словам под ней нужно не меньше 236 пикселей
      cols = 38;
      do {
        cols += 2; cell = w / cols; s = 40 * cell; head = p.sat + (w >= 600 ? 3 : 4) * cell;
        bar = Math.ceil(52 / cell) * cell; strip = cell;
      } while (s > .36 * p.svh && (s > .53 * p.svh || p.svh - head - s - bar - p.sab - 3 * cell < 236));
      x = w >= 600 ? w - s : (cols - 40) / 2 * cell; y = head;
    }
    g.w = w; g.svh = p.svh; g.lvh = p.lvh; g.sab = p.sab; g.wide = wide; g.cell = cell; g.cols = cols; g.head = head;
    g.box = { x: x, y: y, s: s };
    g.bar = bar + strip + p.sab;
    g.top = wide ? head + cell : y + s + cell;                                                   // откуда начинается текст
    g.zw = (wide ? x : w) - (wide ? 3 : 4) * cell;
    g.zh = p.svh - g.top - g.bar - (wide ? cell * 1.5 : cell);
    var v = { cell: cell, s: s, bx: x, by: y, top: g.top, zw: g.zw, zh: g.zh, svh: p.svh, lvh: p.lvh, head: head, bar: bar, strip: strip, sat: p.sat, sab: p.sab };
    for (var k in v) root.style.setProperty('--' + k, v[k].toFixed(3) + 'px');
    root.classList.toggle('wide', wide); root.classList.toggle('tall', !wide);
    root.classList.toggle('roomy', !wide && w < 600 && g.zh > 310);
    return true;
  };
  g.update();
  // Если основной скрипт так и не пришёл, остаётся обычная страница: сразу после ошибки или через шесть секунд
  function plain() { if (g.guard) root.classList.remove('live', 'still', 'js', 'opening'); }
  g.guard = setTimeout(plain, 6000);
  addEventListener('error', function (e) { if (e.target && e.target.type === 'module') plain(); }, true);
})();
