// Те же линии трещин, что в plate.js
const { sin, cos, min, max, abs, floor, PI } = Math; export const TAU = PI * 2, STEP = TAU / 7;
const lerp = (a, b, t) => a + (b - a) * t, rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RND = (() => { const r = rng(77), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
const kink = (k, x) => { const i = floor(x), f = x - i; return lerp(RND[(i + k * 131) & 4095], RND[(i + 1 + k * 131) & 4095], f) * 2 - 1; };
export const OFF = [.07, -.02, -.02, .05, .05, -.01, .01], PH = [29, 80, 33, 69, 76, 54, 17];
export const theta = (j, r, off = OFF[j % 7], ph = PH[j % 7]) => { const k = j % 7, d = .046 * kink(k, r * 2.6 + 3 + ph) + .021 * kink(k + 9, r * 8.5 + ph) + .007 * kink(k + 20, r * 26) + .0028 * kink(k + 30, r * 74); return (j - .5) * STEP + off + d / max(r, .3); };
export const IDS = ['apollo', 'aphrodite', 'athena', 'hera', 'zeus', 'poseidon', 'ares'];
