// Запасной занавес без WebGL: те же команды, что у stage.js, но складки, луч и микрофон собраны из CSS и SVG.
import { clamp, smooth } from './core.js';

const MIC = `<svg viewBox="0 0 100 400" preserveAspectRatio="xMidYMax meet"><defs>
<linearGradient id="fm" x1="0" x2="1"><stop offset="0" stop-color="#2A1016"/><stop offset=".32" stop-color="#FFE9D3"/><stop offset=".55" stop-color="#8C6A62"/><stop offset="1" stop-color="#1B080E"/></linearGradient>
<linearGradient id="fg" x1="0" x2="1"><stop offset="0" stop-color="#4A2A2C"/><stop offset=".4" stop-color="#FFF6E6"/><stop offset="1" stop-color="#3A1A20"/></linearGradient></defs>
<ellipse cx="50" cy="391" rx="34" ry="7" fill="#1B080E"/><ellipse cx="50" cy="388" rx="33" ry="6" fill="url(#fm)"/>
<path d="M48 96h4v292h-4z" fill="url(#fm)"/><path d="M46 210h8v26h-8z" fill="url(#fg)"/>
<path d="M43 78h14l-3 22h-8z" fill="url(#fm)"/><rect x="30" y="8" width="40" height="74" rx="20" fill="url(#fg)"/>
<path d="M30 40h40v6H30zM38 14v24M46 9v30M54 9v30M62 14v24M38 48v26M46 48v32M54 48v32M62 48v26" stroke="#2A1016" stroke-width="2.4" fill="#2A1016"/></svg>`;

const set = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style[k] = v; } };
const hex = c => `rgb(${c.map(v => Math.round(clamp(v) * 255)).join(',')})`;

export function createFallback(root) {
  const halves = '<i class="fb-half l"></i><i class="fb-half r"></i>';
  const el = document.createElement('div');
  el.className = 'fb';
  el.innerHTML = `<div class="fb-stage"><i class="fb-floor"></i><i class="fb-pool"></i><i class="fb-ray"></i><div class="fb-mic">${MIC}</div></div>
    <div class="fb-cloth dim">${halves}</div><div class="fb-win"><div class="fb-cloth bright">${halves}</div></div>`;
  root.append(el);
  const $ = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)];
  const left = all('.fb-half.l'), right = all('.fb-half.r'), win = $('.fb-win'), bright = $('.bright'), dim = $('.dim'), ray = $('.fb-ray'), pool = $('.fb-pool'), mic = $('.fb-mic');
  let w = 0, h = 0;
  const R = 400;
  return {
    fallback: true,
    size(a, b) { w = a; h = b; set(bright, 'width', w + 'px'); set(bright, 'height', h + 'px'); },
    draw(s) {
      const side = w > 900 ? .16 : .12, k = 1 - smooth(clamp(s.open)) * (1 - side * 2), sway = Math.sin(s.t * .5) * .004;
      for (const e of left) set(e, 'transform', `scaleX(${(k + sway).toFixed(4)})`);
      for (const e of right) set(e, 'transform', `scaleX(${(k - sway).toFixed(4)})`);
      const z = Math.max(.05, s.spot.r * 1.25 / R), x = s.spot.x - R * z, y = s.spot.y - R * z;
      set(win, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${z.toFixed(4)})`);
      set(bright, 'transform', `scale(${(1 / z).toFixed(4)}) translate3d(${(-x).toFixed(1)}px,${(-y).toFixed(1)}px,0)`);
      set(win, 'opacity', clamp(s.spot.k).toFixed(3));
      set(dim, 'opacity', 1);
      set(el, 'backgroundColor', '#0B0206');
      const c = hex(s.tint); for (const e of [...left, ...right]) set(e, 'backgroundColor', c);
      const g = hex(s.gel); set(ray, 'color', g); set(pool, 'color', g);
      const b = clamp(s.beam); set(ray, 'opacity', (b * .55).toFixed(3)); set(pool, 'opacity', (b * .8).toFixed(3));
      set(ray, 'transform', `translate3d(${s.mic.x.toFixed(1)}px,0,0)`); set(pool, 'transform', `translate3d(${s.mic.x.toFixed(1)}px,${s.mic.y.toFixed(1)}px,0)`);
      set(mic, 'opacity', (clamp(s.mic.k) * (s.mic.lit ?? 1)).toFixed(3));
      set(mic, 'transform', `translate3d(${(s.mic.x + (s.mic.dx || 0) - s.mic.h / 8).toFixed(1)}px,${(s.mic.y - s.mic.h).toFixed(1)}px,0) scale(${(s.mic.h / 400).toFixed(4)})`);
    },
    touch() {},
  };
}
