// Плакатный набор: строки растягиваются на ширину колонки, пока все вместе помещаются по высоте.
// Ширина строк меряется настоящим шрифтом, поэтому тексты в index.html можно менять смело.
const pen = document.createElement('canvas').getContext('2d'), known = new Map();
export const width = text => {
  const t = text.toUpperCase().replace(/\u00a0/g, ' ');
  if (!known.has(t)) { pen.font = '900 200px "Sofia Plakat", Impact, sans-serif'; if ('fontKerning' in pen) pen.fontKerning = 'none'; known.set(t, Math.max(.1, pen.measureText(t).width / 200)); }
  return known.get(t);
};
export const forget = () => known.clear();

const CAP = .74, tail = t => (/[ДЦЩ,;]/.test(t) ? .12 : 0), hat = t => (/[ЁЙ]/.test(t) ? .2 : 0);

// rows: [{ text, k }], k доля от самого крупного кегля; w и h колонка, gap просвет между строками
// → { size: кегли, top: отступы сверху, tall: общая высота }
export function stack(rows, w, h, gap, max = 1e4) {
  const lay = c => {
    let tall = 0; const size = [], top = [];
    rows.forEach((r, i) => {
      const f = Math.min(w / width(r.text), c * (r.k || 1)), prev = rows[i - 1];
      const m = (i ? gap * (r.gap || 1) + tail(prev.text.toUpperCase()) * size[i - 1] : 0) + hat(r.text.toUpperCase()) * f * (i ? 1 : .6);
      size.push(f); top.push(m); tall += m + f * CAP;
    });
    return { size, top, tall };
  };
  let a = 8, b = max, r = lay(b);
  if (r.tall <= h) return r;
  for (let i = 0; i < 22; i++) { const c = (a + b) / 2; if (lay(c).tall <= h) a = c; else b = c; }
  return lay(a);
}
