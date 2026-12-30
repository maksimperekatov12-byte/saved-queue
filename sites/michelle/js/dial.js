// Солнце из веток как циферблат: полдень вверху, полночь внизу. Нужен адресам (часы работы) и брони (выбор времени).
import { picture, view } from './core.js';
import { RECTS } from './wood.js';

const TAU = Math.PI * 2;
export const angle = m => Math.PI / 2 + (m / 1440) * TAU;               // полночь внизу, 06:00 слева, полдень вверху
export const minuteAt = (x, y) => ((Math.atan2(y, x) - Math.PI / 2) / TAU * 1440 + 2880) % 1440;

export function createDial(canvas, { count = 48, ink = '#17433A' } = {}) {
  const ctx = canvas.getContext('2d'); let wood = null, size = 0, dpr = 1, last = null;
  const seeds = Array.from({ length: count }, (_, i) => { const r = n => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; return { rect: RECTS[Math.floor(r(1) * RECTS.length)], w: .82 + r(2) * .4, l: .92 + r(3) * .16, tilt: (r(4) - .5) * .05, flip: r(5) < .5 }; });
  function fit() { const w = canvas.clientWidth; dpr = Math.min(2, view.dpr); if (!w || w === size && canvas.width === Math.round(w * dpr)) return; size = w; canvas.width = canvas.height = Math.round(w * dpr); }
  // tall(минута): длина ветки 0..1, glow(минута): светится 0..1, dim(минута): бледная 0..1
  function draw(how = last) {
    last = how; if (!wood || !how) return; fit(); if (!size) return;
    const R = size * dpr / 2, r0 = R * .54, L = R * .42; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.translate(R, R);
    for (let i = 0; i < count; i++) {
      const m = (i + .5) / count * 1440, s = seeds[i], [x, y, w, h] = s.rect, len = L * how.tall(m) * s.l, wide = TAU * r0 / count * 1.02 * s.w, glow = how.glow ? how.glow(m) : 0, dim = how.dim ? how.dim(m) : 0;
      const part = Math.min(1, len / (wide * h / w)), hh = h * part;
      ctx.save(); ctx.rotate(angle(m) + Math.PI / 2 + s.tilt); if (s.flip) ctx.scale(-1, 1);
      ctx.globalAlpha = 1 - dim * .62; ctx.shadowColor = glow > .05 ? `rgb(255 170 70 / ${glow * .9})` : 'rgb(23 50 44 / .34)'; ctx.shadowBlur = (glow > .05 ? 16 * glow : 5) * dpr * size / 300; ctx.shadowOffsetX = glow > .05 ? 0 : 3 * dpr * size / 300; ctx.shadowOffsetY = glow > .05 ? 0 : 4 * dpr * size / 300;
      ctx.drawImage(wood, x, y + h - hh, w, hh, -wide / 2, -r0 - len, wide, len);
      if (glow > .05) { ctx.shadowColor = 'transparent'; ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = glow; ctx.drawImage(wood, x, y + h - hh, w, hh, -wide / 2, -r0 - len, wide, len); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, r0 * .985, 0, TAU); ctx.lineWidth = Math.max(1.5, R * .012); ctx.strokeStyle = how.rim || '#C9AF8A'; ctx.stroke();
  }
  const ready = picture('wood').then(i => { wood = i; draw(); }).catch(() => {});
  return { draw, ready };
}
