// Запасная стена на обычном canvas: те же карточки и та же волна, если WebGL недоступен.
// Методы такие же, как у createCrowd.
export const PLAIN = { ultra: '#2A3CFF', paper: '#FFFDF6', sun: '#FFD400', pink: '#FF8CC6', ink: '#0A0C2B', sky: '#8FD3FF' };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hash = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); };

// Крупное слово клетками, если готовых картинок нет
export function textPicture(text, colour = 'paper') {
  const c = document.createElement('canvas'), W = 40, x = c.getContext('2d', { willReadFrequently: true }), cells = new Uint8Array(1600);
  c.width = c.height = W;
  const t = (text || '40×40').toUpperCase(); let s = 44;
  do { s--; x.font = `900 ${s}px "Sofia Plakat", Impact, sans-serif`; } while (x.measureText(t).width > 38 && s > 6);
  x.fillText(t, (W - x.measureText(t).width) / 2, 20 + s * .33);
  const d = x.getImageData(0, 0, W, W).data;
  for (let i = 0; i < 1600; i++) cells[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  return { cells, colours: [colour] };
}

// Неподвижная картинка: обороты плиток и листы без движения
export function paint(canvas, pic, ground, px = 10, colours) {
  const W = 40, x = canvas.getContext('2d'); canvas.width = canvas.height = W * px;
  x.fillStyle = PLAIN[ground]; x.fillRect(0, 0, W * px, W * px);
  const g = Math.max(1, px * .08);
  for (let i = 0; i < 1600; i++) {
    const c = pic && pic.cells[i], base = c ? (colours || pic.colours)[c - 1] || 'paper' : ground, k = 1 + (hash(i) - .5) * .05;
    x.fillStyle = `rgb(${rgb(PLAIN[base] || base).map(v => Math.min(255, v * k) | 0)})`;
    x.fillRect((i % W) * px, (i / W | 0) * px, px - g, px - g);
  }
}

// Рисунок карточек для ровных плиток страницы: чуть разный тон, блик сверху, тень снизу и справа
export function texture(cell, dpr) {
  const N = 12, px = Math.max(6, Math.round(cell * dpr)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = N * px;
  for (let i = 0; i < N * N; i++) {
    const a = (i % N) * px, b = (i / N | 0) * px, v = hash(i + 7) - .5, l = Math.max(1, px * .055);
    x.fillStyle = v > 0 ? `rgba(255,255,255,${(v * .05).toFixed(3)})` : `rgba(10,12,43,${(-v * .04).toFixed(3)})`; x.fillRect(a, b, px, px);
    x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(a, b, px - l, l);
    x.fillStyle = 'rgba(10,12,43,.09)'; x.fillRect(a, b + px - l, px, l); x.fillRect(a + px - l, b, l, px - l);
  }
  return c.toDataURL();
}

export function createPlain(canvas) {
  const x = canvas.getContext('2d'); if (!x) return null;
  let W = 0, H = 0, D = 1, cell = 10, cols = 0, rows = 0, ox = 0, oy = 0, box, n = 0;
  let from = [], to = [], start = new Float32Array(0), cur = null, now = 0, busy = false;
  const colourOf = (i, pic, o) => {
    const c = i % cols - Math.round((box.x - ox) / cell), r = (i / cols | 0) - Math.round((box.y - oy) / cell);
    const v = pic && c >= 0 && c < 40 && r >= 0 && r < 40 ? pic.cells[r * 40 + c] : 0;
    return v ? (o.colours || pic.colours)[v - 1] : o.ground;
  };
  const api = {
    size(w, h, dpr, b) {
      const fresh = W !== w || H !== h || !box || box.x !== b.x || box.y !== b.y || box.s !== b.s;
      W = w; H = h; D = dpr; box = b; cell = b.s / 40; canvas.width = w * D; canvas.height = h * D;
      if (fresh) {
        ox = b.x - Math.ceil(b.x / cell) * cell; oy = b.y - Math.ceil(b.y / cell) * cell;
        cols = Math.ceil((w - ox) / cell); rows = Math.ceil((h - oy) / cell); n = cols * rows;
        from = Array(n).fill('ultra'); to = Array(n).fill('ultra'); start = new Float32Array(n).fill(-9);
      }
      if (cur) api.set(cur.pic, cur.o);
    },
    show(pic, o) {
      cur = { pic, o }; const [fx, fy] = o.from || [W / 2, H], far = Math.hypot(Math.max(fx, W - fx), Math.max(fy, H - fy)) || 1;
      for (let i = 0; i < n; i++) {
        const c = colourOf(i, pic, o); if (c === to[i]) continue;
        if (now - start[i] > .23) from[i] = to[i];
        to[i] = c;
        start[i] = now + (Math.hypot((i % cols) * cell + ox - fx, (i / cols | 0) * cell + oy - fy) / far * .75 + hash(i) * .12) / (o.speed || 1);
      }
      busy = true;
    },
    set(pic, o) { cur = { pic, o }; for (let i = 0; i < n; i++) { from[i] = to[i] = colourOf(i, pic, o); start[i] = -9; } busy = true; },
    touch() {},
    draw({ t }) {
      now = t; if (!busy) return false;
      x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = PLAIN[cur?.o.ground || 'ultra']; x.fillRect(0, 0, W, H);
      let moving = false;
      for (let i = 0; i < n; i++) {
        const p = (t - start[i]) / .46, c = i % cols, r = i / cols | 0; if (p < 1) moving = true;
        const sy = p <= 0 || p >= 1 ? 1 : Math.abs(Math.cos(p * Math.PI)), k = 1 + (hash(i) - .5) * .05;
        const [R, G, B] = rgb(PLAIN[p < .5 ? from[i] : to[i]] || '#fff');
        x.fillStyle = `rgb(${R * k | 0},${G * k | 0},${B * k | 0})`;
        x.fillRect(c * cell + ox, r * cell + oy + cell * (1 - sy) / 2, cell - .7, (cell - .7) * sy);
      }
      busy = moving; return moving;
    },
  };
  return api;
}
