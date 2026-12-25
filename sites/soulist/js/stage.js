// Занавес, сцена, луч и микрофон: один холст WebGL2.
//
//   const stage = createStage(canvas);            // null, если WebGL2 нет
//   stage.size(w, h, dpr).draw({ t, dt, open, spot, tint, gel, beam, mic, house });
//   stage.touch(x, y, dx, dy);                    // палец провёл по ткани
//
// Необязательное, сверх основного:
//   draw({ hem })            где кончается занавес, px от верха холста (по умолчанию 0.945 высоты)
//   draw({ side })           откуда падает луч на сцене: 1 справа сверху (по умолчанию), -1 слева
//   draw({ mic: { dx, lit } })  сдвиг микрофона от светового круга, px; lit: сколько света на нём осталось, 0…1
//   draw({ ray })            видимый в дымке луч следящего прожектора, 0…0.06 (по умолчанию 0.024)
//   draw({ sway })           покачивание занавеса, 0…1 (по умолчанию 1)
//   stage.word(bitmap, box)  слово, вышитое на ткани: белые буквы на прозрачном и место на закрытом занавесе в px
//   draw({ word })           { k: видимость 0…1, hot: 8 чисел 0…1, насколько буквы слева направо ещё тёплые }
//   stage.cut(bitmap, box)   прорезь: занавес виден только внутри букв, вокруг темно
//   draw({ cut })            { k: видимость 0…1, y: сдвиг прорези по вертикали в px }
//   createStage(canvas, { auto: false })   не снижать чёткость, если кадры идут медленно
//   stage.calm()             сразу остановить ткань (после резкого перехода)
//   stage.scale              во сколько раз сейчас снижена чёткость (1 = полная)
import { Surface, program } from './gl.js';

const FOLDS = 21, PER = 24, ROWS = 40;            // складок в половине, столбцов на складку, рядов по высоте
const COLS = FOLDS * PER + 1;
const SC = 16, SR = 22;                           // сетка, которая считает движение ткани
const SQUEEZE = .48;                              // во сколько раз сжимается собранная ткань
const EYE = .5, CAM = 2.5, POOL = .37;            // сцена измеряется высотой микрофона: глаза зрителя, расстояние, световой круг

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);

/* ---------- шум ---------- */
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const q5 = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, s, px = 0, py = 0) {          // -1…1; px, py: период для бесшовной текстуры
  const xi = Math.floor(x), yi = Math.floor(y), u = q5(x - xi), v = q5(y - yi);
  const wx = n => (px ? ((n % px) + px) % px : n), wy = n => (py ? ((n % py) + py) % py : n);
  const a = hash(wx(xi), wy(yi), s), b = hash(wx(xi + 1), wy(yi), s), c = hash(wx(xi), wy(yi + 1), s), d = hash(wx(xi + 1), wy(yi + 1), s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

// r: ворс (мелкий), g: облака, b: вертикальные штрихи, a: крупная рябь для дымки
function noiseTexture(gl) {
  const n = 256, data = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const k = 1 / n;
    let cl = 0, hz = 0;
    for (let o = 0, f = 4, a = .55; o < 4; o++, f *= 2, a *= .5) { cl += a * noise(x * k * f, y * k * f, 11 + o, f, f); }
    for (let o = 0, f = 2, a = .6; o < 3; o++, f *= 2, a *= .5) { hz += a * noise(x * k * f, y * k * f, 31 + o, f, f); }
    data[i] = 128 + 127 * clamp(.6 * noise(x * .5, y * .5, 3, 128, 128) + .5 * (hash(x, y, 5) * 2 - 1), -1, 1);
    data[i + 1] = 128 + 127 * clamp(cl * 1.25, -1, 1);
    data[i + 2] = 128 + 127 * clamp(.62 * noise(x * k * 64, y * k * 8, 7, 64, 8) + .5 * noise(x * k * 128, y * k * 4, 8, 128, 4), -1, 1);
    data[i + 3] = 128 + 127 * clamp(hz * 1.2, -1, 1);
  }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return t;
}

/* ---------- складки ----------
   Половина занавеса считается один раз: форма складок, наклоны и то, насколько соседние складки
   закрывают точку слева и справа (из этого получаются честные тени в глубине).
   Единица по ширине: одна средняя складка. */
function bakeCloth(seed) {
  const N = COLS * (ROWS + 1), X = new Float32Array(N), Z = new Float32Array(N), out = new Float32Array(N * 10), P2 = Math.PI * 2;
  const n1 = (x, s) => noise(x, .5, seed + s), n2 = (x, y, s) => noise(x, y, seed + s);
  for (let i = 0; i < COLS; i++) {
    const s = i / PER;
    const warp = .62 * n1(s * .43, 1) + .2 * n1(s * 1.1, 2), skew = .15 * n1(s * .8 + 3, 3);
    for (let j = 0; j <= ROWS; j++) {
      const v = j / ROWS, k = i * (ROWS + 1) + j;
      const ph = s + warp + .5 * n2(s * .2, v * .8 + 5, 4) * (v - .1) + .17 * n2(s * .6, v * 1.9, 5);
      let A = .95 + .55 * n2(s * .55, v * .9, 6);
      A *= mix(.72, 1, step(0, .35, v)) * mix(1, 1.12, step(.8, 1, v));
      const merge = clamp(.15 + .9 * n2(s * .3, v * 1.1 + 9, 7)) * step(.05, .7, v);      // книзу складки сливаются по две
      const small = clamp(.2 + .9 * n2(s * .7, v * 1.3, 8)) * mix(1, .45, v);             // мелкие складки между крупными
      const c1 = Math.cos(P2 * ph), s2 = Math.sin(2 * P2 * ph);
      let z = A * (c1 * (1 - .3 * merge) + .62 * merge * Math.cos(Math.PI * ph + 1.1) + .26 * small * Math.cos(P2 * 2.35 * ph + 2 * n1(s * .5, 9)) + .1 * Math.cos(P2 * 4.7 * ph + 5 * n2(s * .4, v * 1.5, 12)) * (.5 + .5 * n2(s * 1.1, v * 2, 13)));
      z += .05 * n2(s * 2.6, v * 7, 10) * A;                                             // лёгкая неровность вдоль складки
      const edge = step(1.45, .75, s), pe = P2 * (s - .5 - .1 * n1(v * 2.2, 14)) / 1.12;     // передняя складка: круглый валик, край подвёрнут назад
      Z[k] = mix(z, 1.08 * Math.cos(pe) - .1 * (1 - v) + .13 * Math.cos(pe * 3.1 + 1.5 * n1(v * 1.6, 15)) * (1 - step(0, .16, .5 - s) * .5), edge);
      X[k] = mix(.058 * A * s2 + skew * A * c1, .075 * Math.sin(2 * pe), edge);
    }
  }
  for (let i = 0; i < COLS; i++) for (let j = 0; j <= ROWS; j++) {
    const k = i * (ROWS + 1) + j, R = ROWS + 1, o = k * 10;
    const l = i ? k - R : k, r = i < COLS - 1 ? k + R : k, u = j ? k - 1 : k, d = j < ROWS ? k + 1 : k;
    const ds = (r - l) / R / PER, dv = (d - u) / ROWS, x0 = i / PER + X[k], z0 = Z[k] * .3;
    let hl = 0, hr = 0;
    for (let q = 2; q <= 40; q += 2) {
      let m = i - q;
      if (m >= 0) { const e = m * R + j, dx = x0 - (m / PER + X[e]); if (dx > .02) hl = Math.max(hl, (Z[e] * .3 - z0) / dx); }
      m = i + q;
      if (m < COLS) { const e = m * R + j, dx = m / PER + X[e] - x0; if (dx > .02) hr = Math.max(hr, (Z[e] * .3 - z0) / dx); }
    }
    out[o] = i / PER; out[o + 1] = j / ROWS; out[o + 2] = X[k]; out[o + 3] = Z[k];
    out[o + 4] = (X[r] - X[l]) / ds; out[o + 5] = (Z[r] - Z[l]) / ds; out[o + 6] = (X[d] - X[u]) / dv; out[o + 7] = (Z[d] - Z[u]) / dv;
    out[o + 8] = Math.min(hl, 9); out[o + 9] = Math.min(hr, 9);
  }
  return out;
}
function clothIndex() {
  const idx = new Uint16Array((COLS - 1) * ROWS * 6), R = ROWS + 1;
  for (let i = 0, k = 0; i < COLS - 1; i++) for (let j = 0; j < ROWS; j++) {
    const a = i * R + j, b = a + R;
    idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1;
  }
  return idx;
}

/* ---------- микрофон ----------
   Высота всей фигуры 1, начало координат там, где стойка касается пола, y вверх, z к зрителю.
   Вершина: место, нормаль, материал (0 хром, 1 тёмный металл), затенение. */
function bakeMic() {
  const v = [], idx = [];
  const grid = (nu, nv, pos, info, pole) => {
    const base = v.length / 8, e = 1e-3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, w = j / nv, p = pos(u, w);
      const first = u < .5, a = first ? pos(u + e, w) : p, b = first ? p : pos(u - e, w), c = pos(u, w + e), d = p;
      let nx = (a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]), ny = (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]), nz = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]);
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) { nx = Math.sign(u - .5); ny = 0; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      if (pole) {                                    // у полюса сетка вырождается: там поверхность считается плоской
        const flat = 1 - step(.012, .055, Math.min(u, 1 - u)), q = pole(first ? -1 : 1), e = nx * q[0] + ny * q[1] + nz * q[2] < 0 ? -1 : 1;
        if (flat > 0) { const x = mix(nx, q[0] * e, flat), y = mix(ny, q[1] * e, flat), z = mix(nz, q[2] * e, flat), m = Math.hypot(x, y, z) || 1; nx = x / m; ny = y / m; nz = z / m; }
      }
      const m = info(u, w);
      v.push(p[0], p[1], p[2], nx, ny, nz, m[0], m[1]);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  // тело вращения: [радиус, высота]; острые углы остаются острыми
  const lathe = (pts, seg, mat, ao = () => 1, place = p => p) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [r0, y0] = pts[k], [r1, y1] = pts[k + 1];
      const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
      const me = dir(pts[k], pts[k + 1]), pr = k ? dir(pts[k - 1], pts[k]) : me, nx = k < pts.length - 2 ? dir(pts[k + 1], pts[k + 2]) : me;
      const soft = (a, b) => (a[0] * b[0] + a[1] * b[1] > .72 ? [a[0] + b[0], a[1] + b[1]] : a), n0 = soft(me, pr), n1 = soft(me, nx), base = v.length / 8;
      for (let i = 0; i <= seg; i++) for (const [r, y, n] of [[r0, y0, n0], [r1, y1, n1]]) {
        const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(n[0], n[1]) || 1;
        const p = place([r * s, y, r * c]), q = place([n[0] / l * s, n[1] / l, n[0] / l * c], true);
        v.push(p[0], p[1], p[2], q[0], q[1], q[2], mat, ao(y));
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  };
  // голова: выпуклый корпус с рёбрами, которые идут вперёд, через верх и назад
  const cy = .902, tilt = -.2, yaw = -.5, ct = Math.cos(tilt), st = Math.sin(tilt), cw = Math.cos(yaw), sw = Math.sin(yaw);
  const turn = (p, dir) => {
    let [x, y, z] = p; if (!dir) y -= .82;
    [y, z] = [y * ct - z * st, y * st + z * ct];
    [x, z] = [x * cw + z * sw, -x * sw + z * cw];
    return [x, dir ? y : y + .82, z];
  };
  const sp = (c, n) => Math.sign(c) * Math.abs(c) ** (2 / n);
  const A = .061, B = .092, D = .05, SLOTS = 7;
  const across = u => Math.sin((u - .5) * Math.PI), round = X => (1 - Math.abs(X) ** 3.1) ** (1 / 2.5);
  // ряды точек идут по кромкам пояса и прорезей, иначе на крупном плане кромки рвутся; [высота, сколько рядов до неё]
  const RINGS = [[-.065, 40], [-.105, 4], [-.14, 4], [-.3, 6], [-.335, 4], [-.375, 4], [-.62, 14], [-.88, 12], [-1, 6]], ROWS2 = RINGS.reduce((a, k) => a + k[1], 0);
  const angle = (y, r) => { const x = Math.min(40, Math.abs(y) / Math.max(r, 1e-3)), q = x < .8 ? x : .8 + .2 * (1 - Math.exp((.8 - x) / .2)); return Math.sign(y) * Math.asin(Math.min(1, q ** 1.175)); };
  const around = (u, w) => {                                                                  // угол по окружности: спереди вниз, сзади вверх
    const back = w > .5, n = (back ? 1 - w : w) * 2 * ROWS2, r = round(across(u));
    let a = Math.PI / 2, at = 0;
    for (const [y, k] of RINGS) { const b = y > -1 ? angle(y, r) : -Math.PI / 2; if (n <= at + k || y === -1) { a += (b - a) * (n - at) / k; break; } a = b; at += k; }
    return back ? Math.PI - a : a;
  };
  const level = (u, w) => round(across(u)) * sp(Math.sin(around(u, w)), 2.35);                // высота точки на корпусе, -1…1
  const slot = (u, w) => {
    const X = across(u), y = level(u, w), t = (X * .5 + .5) * SLOTS;
    const f = Math.abs(t - Math.floor(t) - .5), cut = step(.37, .2, f) * step(1, .86, Math.abs(X));
    return cut * step(.09, .15, Math.abs(y + .22)) * step(-.88, -.56, y);
  };
  const belt = (u, w) => { const y = level(u, w), r = round(across(u)); return (step(.12, .085, Math.abs(y + .22)) * .05 + step(-.74, -.82, y) * .03) * Math.min(1, 1 / Math.max(r, .4)) * step(.36, .62, r); };
  grid(SLOTS * 20, ROWS2 * 2, (u, w) => {
    const X = across(u), th = around(u, w), sy = Math.sin(th), cz = Math.cos(th), b = belt(u, w);
    const r = round(X), g = r * (1 - .13 * slot(u, w) + b), taper = 1 - .2 * step(.1, -1, r * sy);
    return turn([A * X * taper * (1 + b * .9), cy + B * g * sp(sy, 2.35), D * g * sp(cz, 2.5) * taper]);
  }, (u, w) => [0, 1 - .93 * slot(u, w)], side => turn([side, 0, 0], true));
  // под головой: воротник, наклонённый вместе с ней, под ним шар шарнира, ниже шея
  lathe([[.0345, .8225], [.0325, .8145], [.0285, .8105], [.0262, .8095], [.0262, .8045], [.0235, .802], [.014, .8015]].reverse(), 40, 0, () => 1, turn);
  lathe(Array.from({ length: 13 }, (_, i) => { const a = -1.15 + i / 12 * 2.3; return [.0182 * Math.cos(a), .797 + .0182 * Math.sin(a)]; }), 32, 0);
  lathe([[0, .7835], [.0125, .7835], [.0165, .781], [.019, .778], [.019, .768], [.0165, .766], [.0125, .762], [.0125, .742], [.0155, .74], [.0155, .722], [.0125, .719], [.0082, .716]].reverse(), 28, 0);
  // стойка: тонкая труба, зажим, толстая труба
  lathe([[.0105, .03], [.0105, .4], [.0165, .403], [.018, .407], [.018, .452], [.0165, .456], [.0135, .458], [.0135, .468], [.0118, .47], [.0072, .471], [.0072, .72]], 22, 0, y => (y < .06 ? mix(.45, 1, (y - .03) / .03) : 1));
  // винт зажима
  lathe([[0, .0335], [.0085, .0335], [.0095, .0325], [.0095, .0225], [.006, .0215], [.006, .012]].reverse(), 14, 0, () => 1, (p, d) => (d ? [p[1], p[2], p[0]] : [p[1], .43 + p[2], p[0]]));
  // основание: тяжёлый литой диск
  lathe([[.122, 0], [.1245, .002], [.1245, .0085], [.1225, .0108], [.108, .0135], [.07, .0175], [.034, .0215], [.021, .0245], [.0175, .028], [.0175, .034], [.0155, .036], [.0105, .0362]], 72, 1);
  return { v: new Float32Array(v), idx: v.length / 8 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}

/* ---------- шейдеры ---------- */
// ss: своя плавная ступенька, потому что у встроенной smoothstep обратный порядок краёв не определён
const SS = 'float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }\n';
const FINISH = `
float rnd(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 finish(vec3 c){
  c=1.-exp(-max(c,0.));
  c=pow(c,vec3(.4545));
  return c+(rnd(gl_FragCoord.xy)+rnd(gl_FragCoord.yx+17.)-1.)/150.;
}`;

// Луч: горизонтальный срез в каждой точке высоты, у пола его ширина равна световому кругу
const BEAM = `
uniform vec3 uGel,uDusk,uWarm;
// слабый свет розоватый (отсвет бархата), средний тёплый, сильный почти белый
vec3 lit(float i){ return mix(uDusk,uWarm,ss(0.,.7,i))*i; }

uniform vec4 uMic;   // подножие x, y, высота, видимость
uniform vec4 uBm;    // источник x, y; радиус у пола; радиус у источника
float beamAt(vec2 p,out float q,out float k){
  k=(p.y-uBm.y)/(uMic.y-uBm.y);
  float hw=mix(uBm.w,uBm.z,k);
  q=(p.x-mix(uBm.x,uMic.x,k))/max(hw,1.);
  float a=clamp(1.-q*q,0.,1.);
  return a*a*sqrt(uBm.z/max(hw,1.))*ss(-.02,.05,k);
}`;

const CLOTH_VS = `
in vec4 a0; in vec4 a1; in vec2 a2;
uniform vec2 uView; uniform float uCam,uSide,uFold,uOpen,uOver,uTop,uHem,uLean,uT,uSpan,uFront,uSway;
uniform vec3 uLamp; uniform highp sampler2D uSim; uniform float uSeam;
out vec3 vP; out vec3 vN; out vec2 vM; out vec4 vSh; out float vV; out vec2 vW;
const float C=${SQUEEZE.toFixed(2)};
vec2 pick(vec4 c){ return uSide<0.?c.xy:c.zw; }
// гладкая выборка (кубический B-сплайн за четыре обращения)
vec2 sim(vec2 uv){
  vec2 g=vec2(${SC}.,${SR}.),p=uv*(g-1.)+.5,f=fract(p-.5),i=p-f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 s0=w0+w1,s1=w2+w3,o0=(i-1.+w1/s0)/g,o1=(i+1.+w3/s1)/g;
  return s0.y*(s0.x*pick(textureLod(uSim,vec2(o0.x,o0.y),0.))+s1.x*pick(textureLod(uSim,vec2(o1.x,o0.y),0.)))
        +s1.y*(s0.x*pick(textureLod(uSim,vec2(o0.x,o1.y),0.))+s1.x*pick(textureLod(uSim,vec2(o1.x,o1.y),0.)));
}
void main(){
  float s=a0.x*uFold,v=a0.y,H=uHem-uTop;
  // ход занавеса: ткань собирается от переднего края, дальние складки ждут своей очереди; низ отстаёт
  float lean=uLean*v*v,D=max(uOpen-lean,0.),kk=.55*D+.5;
  float b=D+C*s,h=clamp(.5+.5*(b-s)/kk,0.,1.);
  float xo=mix(s,b,h)+kk*h*(1.-h),comp=mix(1.,C,h),tight=(1.-comp)/(1.-C);
  float dDdv=uOpen-lean>0.?-2.*uLean*v*h:0.;
  // дыхание и покачивание
  float w1=uT*.52+s*.011+uSide,w2=uT*.31-s*.006+v*1.7;
  float br=1.+uSway*.07*sin(uT*.4+s*.017+v*2.);
  float za=uFold*mix(.36,.6,tight)*br;
  float sw=uSway*v*v*(2.6*sin(w1)+1.8*sin(w2)),dsw=uSway*(2.*v*(2.6*sin(w1)+1.8*sin(w2))+v*v*1.8*1.7*cos(w2));
  vec2 g=vec2(clamp(s/uSpan,0.,1.),v),q=sim(g),qs=(sim(g+vec2(.03,0.))-q)/(.03*uSpan),qv=(sim(g+vec2(0.,.025))-q)/.025;
  float k=uSide,dxk=mix(1.,.7,tight);
  vec3 P=vec3(uView.x*.5+k*(xo-uOver+uFold*a0.z*dxk)+q.x+sw,mix(uTop,uHem,v),za*a0.w+q.y+uFront);
  // низ чуть неровный, на полу складки стоят по-разному
  P.y+=v*v*v*(3.*sin(s*.045+1.)+2.*sin(s*.021));
  vec3 Ts=vec3(k*(comp+a1.x*dxk)+qs.x,0.,za/uFold*a1.y+qs.y);
  vec3 Tv=vec3(k*(dDdv+uFold*a1.z*dxk)+qv.x+dsw,H,za*a1.w+qv.y);
  vN=normalize(cross(Ts,Tv)*k);
  vP=P; vM=vec2(s+(uSide>0.?700.:0.),v*H); vV=v;
  // место на расправленной ткани: по нему ложится вышитое слово
  // глубина складки почти вычтена, чтобы контур букв не ломался на каждом сгибе
  vW=vec2(uView.x*.5+k*(s-uSeam+uFold*a0.z*.96),uTop+v*H);
  vW+=(vW-uView*.5)*(1./(1.-(uFold*.36*a0.w+uFront)/uCam)-1.)*.8;
  // тени: углы, под которыми соседние складки закрывают точку
  float amp=pow((za/uFold)/.3/max(comp,.05),.72);
  vec2 hz=(k>0.?a2.xy:a2.yx)*amp;                         // слева, справа
  vec2 an=atan(hz);
  float ao=1.-(an.x+an.y)/3.1416;
  vec3 L=normalize(uLamp-P);
  float la=atan(max(L.z,.0),abs(L.x)+1e-3),lh=L.x>0.?an.y:an.x;
  float shade=ss(-.2,.22,la-lh);
  float side=ss(-.15,.4,.62-an.x);                 // холодный свет сбоку, слева
  float back=ss(-.1,.5,.35-(k>0.?an.x:an.y));       // свет со сцены на край занавеса
  vSh=vec4(ao,shade,side,back);
  float W=1.-P.z/uCam;
  gl_Position=vec4(((P.x-uView.x*.5)/W/uView.x*2.)*W,(-(P.y-uView.y*.5)/W/uView.y*2.)*W,-P.z*.0008*W,W);
}`;

const CONE = `
uniform vec4 uRay;   // лампа x, y; радиус у лампы; яркость луча
float cone(vec2 p){
  vec2 a=uRay.xy,d=uSpot.xy-a; float L=max(length(d),1.); d/=L;
  float k=dot(p-a,d)/L,w=mix(uRay.z,uSpot.z*.98,clamp(k,0.,1.)),q=dot(p-a,vec2(-d.y,d.x))/w,a1=clamp(1.-q*q,0.,1.);
  return a1*a1*uRay.w*uSpot.w*sqrt(uSpot.z/w)*ss(1.05,.55,k)*ss(-.05,.1,k);
}
`;

const CLOTH_FS = `
uniform float uPx,uDpr; uniform vec4 uCut;   // прорезь: сдвиг, видимость, высота холста
in vec3 vP; in vec3 vN; in vec2 vM; in vec4 vSh; in float vV; in vec2 vW;
uniform vec2 uView; uniform float uCam,uSide,uHem,uHouse,uGlow,uGap,uT,uDepth,uInk,uHot[8]; uniform vec4 uBox; uniform sampler2D uWord;
uniform vec4 uSpot; uniform vec3 uLamp,uBody,uHi,uGel,uPale,uDusk; uniform sampler2D uNoise;
out vec4 o;
${FINISH}${CONE}
// ворс: в лоб почти чёрный, на скользящем свету загорается. x: тело ткани, y: блик кончиков ворса
vec2 pile(vec3 N,vec3 V,vec3 L,vec3 r){
  float w=clamp((dot(N,L)+.35)/1.35,0.,1.); w*=w*(1.6-.6*w);
  vec3 h=normalize(L+V); float nh=dot(N,h),s2=max(1.-nh*nh,0.);
  return vec2(w*(.085+.75*r.x+.34*s2),w*(r.y*(.45+s2)+r.z*1.5));
}
void main(){
  vec3 V=normalize(vec3(uView*.5,uCam)-vP);
  vec4 n1=texture(uNoise,vM*vec2(.0047,.0016)),n2=texture(uNoise,vM*vec2(.0171,.0051)+.37),n3=texture(uNoise,vM*vec2(.0092,.0061)),n4=texture(uNoise,vM*vec2(.0112,.0072)+vec2(.6,vM.x*.0012));
  float cloud=n1.g-.5,streak=n2.b-.5,grain=n3.r-.5,soft=n2.g-.5,crease=n4.g-.5;
  // причёсанный ворс: направление плывёт пятнами, штрихами и мягкими заломами
  vec3 N=normalize(normalize(vN)+vec3(streak*.10+cloud*.34+crease*.42,cloud*.25+crease*.5+soft*.12,0.));
  float nv=clamp(dot(N,V),0.,1.),g=1.-nv,g2=g*g;
  vec3 r=vec3(pow(g,1.35),g2*g,g2*g2*g2);
  float ao=vSh.x*vSh.x*(3.-2.*vSh.x);
  // общий свет зала
  vec2 a=pile(N,V,normalize(vec3(.42,-.72,.62)),r);
  float sx=vP.x/uView.x-.5,fall=mix(1.,.5,ss(.0,.85,vV))*(1.-1.3*sx*sx);
  vec2 acc=a*ao*uHouse*.5*fall;
  // боковой холодный контур
  a=pile(N,V,normalize(vec3(-.95,-.2,.3)),r);
  vec2 cool=a*vSh.z*uHouse*.55;
  // рампа снизу
  float fy=exp(-(uHem-vP.y)/(uView.y*.17));
  a=pile(N,V,normalize(vec3(.12,.9,.6)),r);
  vec2 foot=a*ao*uHouse*fy*1.9;
  // следящий прожектор
  vec3 L=normalize(uLamp-vP);
  vec2 c=vP.xy-uSpot.xy+L.xy/max(L.z,.2)*(-vP.z);
  float d=length(c)/max(uSpot.z,1.);
  float pool=ss(1.08,.84,d)*(1.35-.8*d*d)+.075*exp(-max(d-.9,0.)*2.6);
  a=pile(N,V,L,r);
  vec3 sp=vec3(a,g2*g2*g2*g2*clamp(dot(N,L)+.2,0.,1.))*vSh.y*mix(.12,1.,ao)*pool*vec3(uSpot.w*2.6,uSpot.w*6.6,3.6);
  // свет со сцены на подвёрнутом крае
  float off=max(abs(vP.x-uView.x*.5)-uGap,0.),deep=clamp(-vP.z*uDepth,0.,1.2);
  float turn=clamp(-N.x*uSide,0.,1.),flick=(1.+cloud*1.6+streak*.5)*(.35+.8*exp(-(vV-.28)*(vV-.28)*6.8)+.35*vV*vV);
  float t2=turn*turn;
  vec2 bk=vec2(.75*t2*t2,1.5*t2*t2*t2)*(.04+deep*deep*deep)*exp(-off/(uView.x*.02+8.))*flick*vSh.w*uGlow;
  // рассеянный свет сцены скользит по собранным складкам
  a=pile(N,V,normalize(vec3(-uSide,-.15,.22)),r);
  bk+=a*vSh.w*exp(-off/(uView.x*.07+34.))*uGlow*1.7*(1.1-.5*vV)*(.16+.84*ss(.2,.95,turn))*(1.+cloud*1.5+streak*.8);
  float body=1.+cloud*.7+streak*.22+grain*.35,hi=1.+grain*.6+streak*.4+cloud*.9;
  vec3 warm=vec3(1.,.8,.72),blue=vec3(.82,.76,1.);
  vec3 col=uBody*body*(acc.x+cool.x*blue+foot.x*warm+(sp.x+bk.x)*uGel)
     +uPale*hi*sp.z*uSpot.w
     +uHi*hi*(acc.y+cool.y*blue+foot.y*warm+(sp.y+bk.y)*uGel);
  col+=uHi*uGel*uGlow*.055*exp(-off/(uView.x*.012+9.))*(1.2-vV*.6);        // зарево у щели
  // вышитое слово: гладкая кремовая нить, лежит на складках и чуть приподнята над ворсом
  if(uInk>.002){
    vec2 wq=(vW-uBox.xy)/uBox.zw;
    float a=textureLod(uWord,wq,max(log2(length(fwidth(vW))*.7*uPx),0.)).a,under=textureLod(uWord,(vW-vec2(-.012,.022)*uBox.w-uBox.xy)/uBox.zw,2.).a;
    vec2 in2=step(vec2(0.),wq)*step(wq,vec2(1.)); float inn=in2.x*in2.y; a*=inn; under*=inn;
    float f=clamp(wq.x,0.,1.)*7.; int i=int(min(f,6.)); float hot=mix(uHot[i],uHot[i+1],f-float(i));
    float nl=clamp(dot(N,L)*.55+.45,0.,1.),thread=1.+.22*(texture(uNoise,vec2(vW.y*.022,vW.x*.0035)).b-.5);
    float fold=nl*nl*mix(.35,1.,vSh.y);
    float li=(.13+.52*hot)*(.5+.5*nl)+uSpot.w*min(pool,1.35)*(.12+.88*fold)*1.35;
    li*=mix(.45,1.,ao)*thread*(1.+.5*clamp(a-under,0.,1.));
    vec3 ink=vec3(1.,.77,.57)*mix(vec3(1.06,.79,.70),vec3(1.),clamp(li*1.1-.2,0.,1.))*(li+uGlow*.7*exp(-off/(uView.x*.05+20.))*uGel);
    col*=1.-.62*under*uInk;
    col=mix(col,ink,a*uInk);
  }
  // подгиб внизу
  float st=vP.y-(uHem-34.);
  col*=1.-.4*exp(-st*st*.35)*ss(.9,1.,vV);
  col*=mix(1.,.5,ss(uHem-12.,uHem+4.,vP.y));
  if(uCut.y>0.){
    vec2 at=vec2(gl_FragCoord.x/uDpr,uCut.z-gl_FragCoord.y/uDpr-uCut.x),cq=(at-uBox.xy)/uBox.zw;
    vec2 in3=step(vec2(0.),cq)*step(cq,vec2(1.));
    float ca=textureLod(uWord,cq,0.).a*in3.x*in3.y*uCut.y;
    float nl=clamp(dot(N,L)*.6+.4,0.,1.),lamp=ss(1.05,.55,d)*uSpot.w;
    vec3 velvet=col*3.2+uBody*(.07+.62*ao*ao*nl)+uHi*.02;
    velvet=mix(velvet,vec3(1.,.78,.58)*(.3+2.3*nl*nl*mix(.35,1.,ao)*mix(.4,1.,vSh.y)),clamp(lamp*.75,0.,.94));
    o=vec4(mix(vec3(.0706,.0118,.0392),finish(velvet*2.),ca),1.); return;
  }
  float ray=cone(vP.xy);
  if(ray>.0005) col+=(uHi*1.3+uDusk*uDusk*.25)*ray*(.35+1.3*ss(.3,.75,texture(uNoise,vP.xy/uView.y*vec2(1.1,.8)+vec2(uT*.007,-uT*.012)).a));
  o=vec4(finish(col*2.),1.);
}`;

const FULL_VS = `
out vec2 vUV;
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUV=p*vec2(.5,-.5)+.5; gl_Position=vec4(p,.99,1.); }`;

const STAGE_FS = `
in vec2 vUV; out vec4 o;
uniform vec2 uView; uniform float uT,uBeam,uGap,uHem,uHouse,uSide,uLeak,uNear; uniform vec3 uTint; uniform vec4 uSpot; uniform sampler2D uNoise;
${FINISH}${BEAM}${CONE}
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
void main(){
  vec2 p=vUV*uView; float H=uMic.z,hz=uMic.y-E*H;
  vec3 col=vec3(0.); float q,k,b=beamAt(p,q,k);
  vec2 hp=p/(H*1.9);
  float haze=texture(uNoise,hp*vec2(1.1,.7)+vec2(uT*.006,-uT*.009)).a*.6+texture(uNoise,hp*vec2(2.7,1.9)+vec2(-uT*.011,-uT*.014)).a*.4;
  haze=ss(.3,.72,haze);
  if(p.y<hz){
    // задник: тяжёлые тёмные складки, видны только возле луча
    float u=(p.x-uMic.x)/H,n=texture(uNoise,vec2(u*.23,.31)).g,f=.5+.5*sin(u*39.+n*15.);
    f=f*f*(.4+n);
    float near=exp(-abs(q)*.6)*ss(-.2,.9,k);
    col+=uTint*(f*.85+.1)*(near*uBeam*.07+uHouse*.018)
      +(uTint*(f*.85+.1)*uGel+uGel*uGel*.05)*uSpot.w*.16*ss(.35,.72,uGap/(uView.x*.5))*ss(1.15,.35,length(p-uSpot.xy)/max(uSpot.z,1.));
    col*=1.-.98*ss(hz-.22*H,hz-.01*H,p.y);
  } else {
    float s=max((p.y-hz)/(E*H),.02),Z=CAM-CAM/s,X=(p.x-uMic.x)/H/s;
    // доски
    float bw=.105,bx=X/bw+.37,id=floor(bx),fx=bx-id,aa=fwidth(bx);
    float rn=rnd(vec2(id,3.)),jz=Z*.75+rn*7.,jd=floor(jz),jf=jz-jd,rj=rnd(vec2(id,jd));
    float grain=texture(uNoise,vec2(X*3.1+rj*.7,Z*.16+rj)).b,cl=texture(uNoise,vec2(X*.5,Z*.35)).g;
    float seam=(1.-ss(0.,.035+aa,fx)*ss(0.,.035+aa,1.-fx))*clamp(1.4-aa*2.,0.,1.);
    float jaa=fwidth(jz); seam=max(seam,(1.-ss(0.,.006+jaa,jf))*.7);
    vec3 wood=vec3(.142,.06,.047)*(.5+.7*rj)*(.4+1.2*grain)*(.7+.6*cl)*(1.-.85*seam);
    // световой круг
    vec2 c=vec2(X,Z)/${POOL}; float r=length(c);
    float pool=ss(1.03,.84,r)*(1.25-.75*r*r)+.10*exp(-max(r-.85,0.)*2.2);
    // тень микрофона: чем дальше от стойки, тем мягче
    vec2 d=normalize(vec2(-uSide*.62,.78)),fp=vec2(X,Z); float al=dot(fp,d),ac=dot(fp,vec2(-d.y,d.x)),w=.006+max(al,0.)*.03;
    float sh=ss(w*2.2,0.,abs(ac)-.004)*ss(-.01,.05,al)*ss(.31,.24,al)*.85;
    float hd=length(vec2(ac/.05,(al-.3)/.075)); sh=max(sh,ss(1.35,.35,hd)*.72);
    float bs=length(vec2(X,Z)-d*.02)/.125; sh=max(sh,ss(1.3,.92,bs)*.9);
    sh*=uMic.w;
    float light=pool*uBeam*7.*(1.-sh);
    float sr=length((p-uSpot.xy)*vec2(1.,2.6))/max(uSpot.z,1.);           // прожектор на полу
    light+=uSpot.w*1.2*ss(1.1,.7,sr);
    col+=wood*(uGel*light+vec3(1.,.6,.6)*uHouse*.07);
    // лак: отражение луча, светлого круга и дымки
    float q2,k2,rb=beamAt(vec2(p.x,2.*uMic.y-p.y),q2,k2),near=clamp((s-.2)*.9,0.,1.),fr=.05+.35*(1.-near)*(1.-near);
    float gloss=(.35+1.1*grain)*(1.-.7*seam)*(.6+.8*cl);
    col+=lit(rb*uBeam*fr*gloss*pow(ss(.35,1.,k2),2.)*(1.-sh*.6)*step(uMic.y,p.y));
    col+=uDusk*uBeam*gloss*.05*ss(1.4,.2,r);
    // отсвет занавеса у рампы
    float ry=p.y-uHem,sx=(p.x-uSpot.x)/max(uSpot.z,1.);
    if(ry>-20.){ float rf=exp(-max(ry,0.)/22.); col+=uTint*rf*(uHouse*.10+uSpot.w*.35*exp(-sx*sx*1.4)*exp(-max(uHem-uSpot.y-uSpot.z,0.)/90.))*(.2+1.2*grain)*(1.-.6*seam)*ss(uGap*.9-6.,uGap*1.05+26.,abs(p.x-uView.x*.5)); }
    float front=ss(uHem-6.,uHem+8.,p.y);
    col*=mix(1.,ss(uGap*1.25+14.,uGap*.8,abs(p.x-uView.x*.5))*.8+.2,front);
    col*=ss(0.,.35,s-.72+.35);
  }
  // сам луч в дымке
  float end=ss(1.13,.93,k);
  float ray=texture(uNoise,vec2(q*.21+.13,k*.045-uT*.0035)).a*.65+texture(uNoise,vec2(q*.47+.4,k*.06+uT*.005)).a*.35;
  haze=haze*.75+.9*ss(.36,.66,ray)*ss(1.1,.5,k)+.12;
  float core=b*(.18+1.*haze),halo=exp(-q*q*.8)*.045*(.4+haze);
  float air=core*(.05+1.75*pow(clamp(1.-clamp(p.y/uMic.y,0.,1.)*.88,0.,1.),2.1))+halo; air*=air/(air+.17)*1.16*mix(1.,max(.16,1.1-1.05*vUV.y),uNear);
  col+=lit(uBeam*air*end);
  col+=uTint*uBeam*.016*(.3+haze);
  col+=lit(cone(p)*2.*(.35+1.1*haze));
  // первая щель: свет бьёт сквозь неё, пока занавес почти закрыт
  col+=lit(uBeam*uLeak*(.75+.5*haze)*exp(-abs(p.x-uView.x*.5)/(uView.x*.022+5.))*mix(1.,.35,ss(hz,uHem,p.y)));
  o=vec4(finish(col),1.);
}`;

const MIC_VS = `
in vec3 aP; in vec3 aN; in vec2 aM;
uniform vec2 uView,uMove; uniform float uFlip; uniform vec4 uMic;
out vec3 vN; out vec3 vP; out vec2 vM; out vec2 vS;
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
void main(){
  float s=CAM/(CAM-aP.z),y=uFlip>0.?-aP.y:aP.y;
  vec2 p=vec2(uMic.x+aP.x*uMic.z*s,uMic.y-E*uMic.z+(E-y)*uMic.z*s);
  p+=uFlip>0.?vec2(uMove.x,-uMove.y):uMove;
  vN=aN; vP=aP; vM=aM; vS=p;
  float w=1./s; vec2 c=vec2(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.);
  gl_Position=vec4(c*w,(.55-aP.z*.3)*w,w);
}`;
const MIC_FS = `
in vec3 vN; in vec3 vP; in vec2 vM; in vec2 vS; out vec4 o;
uniform vec2 uView; uniform float uT,uBeam,uFlip,uHouse,uSide,uLit; uniform vec3 uTint; uniform vec4 uSpot; uniform sampler2D uNoise;
${FINISH}${BEAM}
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
vec2 ss2(vec2 w,vec2 d){ return vec2(ss(.15+w.x,.15,d.x),ss(.15+w.y,.15,d.y)); }
// что отражается в хроме: лампа наверху, пол в свете, бархат по бокам
vec3 room(vec3 r,vec3 key,float rough){
  float d=max(dot(r,key),0.),az=r.x*uSide;
  vec3 c=uGel*uBeam*(pow(d,mix(60.,12.,rough))*mix(16.,2.,rough)+pow(d,7.)*.7);
  // узкие софиты по бокам дают длинные блики на трубе и рёбрах
  float st=mix(.05,.22,rough),up=ss(-.6,.25,r.y);
  c+=uGel*uBeam*(ss(st*3.,st,abs(az-.6))*6.*step(-.2,r.z)+ss(st*1.6,st*.4,abs(az+.86))*3.)*up*mix(1.,.28,rough);
  float fl=ss(-.12,-.9,r.y); c+=uDusk*uBeam*fl*.2;
  c+=(uGel*.3+uTint*1.2)*uBeam*pow(max(dot(r,normalize(vec3(-key.x,.35,-.6))),0.),10.)*2.6;
  c+=uTint*(uBeam*.45+uHouse*.3+uSpot.w*.25)*ss(.55,.98,abs(r.x))*(1.-abs(r.y))*(.6+.4*sin(r.x*23.));
  c+=(uDusk*.4+uTint)*uBeam*.012;
  return c;
}
void main(){
  vec3 N=normalize(vN),V=normalize(vec3(0.,E,CAM)-vP);
  if(dot(N,V)<0.) N=-N;
  vec3 key=normalize(vec3(uSide*.42,1.,.12)),R=reflect(-V,N);
  float dark=vM.x,ao=vM.y,fr=pow(1.-max(dot(N,V),0.),5.);
  vec3 spec=mix(vec3(.86,.83,.8),vec3(.045),dark); spec+=(1.-spec)*fr*.6;
  vec3 col=spec*room(R,key,mix(mix(.1,.62,dark),1.,clamp(dot(fwidth(N),vec3(1.1)),0.,1.)))*ao*ao;
  col+=mix(vec3(.03),vec3(.008),dark)*uGel*uBeam*max(dot(N,key),0.)*2.*ao;
  float sr=length(vS-uSpot.xy)/max(uSpot.z,1.);
  col+=spec*uGel*uSpot.w*ss(1.2,.5,sr)*(.05+pow(max(R.z,0.),9.)*1.1)*ao*ao;
  col*=mix(.75,1.,ss(0.,.2,vP.y));
  // за рёбрами видна тонкая сетка
  float deep=ss(.6,.12,ao)*ss(.8,.82,vP.y);
  if(deep>.01){
    vec2 g=vec2(vP.x*.88-vP.z*.48+vP.y,vP.x*.88-vP.z*.48-vP.y)*330.,w=fwidth(g);
    vec2 l=ss2(w,abs(fract(g)-.5)); float fine=clamp(1.3-max(w.x,w.y)*1.6,0.,1.);
    col+=(uGel*.10+uTint*.5)*uBeam*deep*mix(.3,max(l.x,l.y),fine)*(.25+.75*ss(.82,.96,vP.y));
  }
  col*=uLit;
  float q,k,b=beamAt(vS,q,k);
  if(uFlip>0.){ float a=.34*exp(-vP.y*3.4)*uMic.w*uLit; o=vec4(finish(col)*a,a); return; }
  col+=lit(uBeam*b*.03*uLit);
  o=vec4(finish(col),1.)*uMic.w;
}`;

const DUST_VS = `
in vec4 aD;
uniform vec2 uView; uniform float uT,uDpr,uBeam,uVis; uniform vec4 uSpot;
out float vA;
${BEAM}
void main(){
  bool front=aD.w>.72; float sz=fract(aD.w*37.7),T=uT*(.5+.6*sz);
  vec2 p;
  float q,k,a;
  if(front){
    p=vec2(aD.x+.03*sin(T*.21+aD.z*40.)+T*.004,aD.y+.02*cos(T*.17+aD.z*70.)-T*.005);
    p=fract(p)*uView; float r=length(p-uSpot.xy)/max(uSpot.z,1.); a=ss(1.,.45,r)*uSpot.w*.5;
  } else {
    k=fract(aD.y-T*.0045+.02*sin(T*.13+aD.z*30.)); q=(aD.x*2.-1.)*1.02+.10*sin(T*.19+aD.z*50.);
    float hw=mix(uBm.w,uBm.z,k); p=vec2(mix(uBm.x,uMic.x,k)+q*hw,mix(uBm.y,uMic.y,k));
    a=clamp(1.-q*q,0.,1.)*uBeam*uVis*ss(0.,.08,k)*ss(1.,.9,k);
  }
  float tw=.55+.45*sin(uT*(.5+aD.z)+aD.z*90.);
  float big=pow(sz,7.);
  vA=a*tw*mix(.8,.09,big);
  gl_PointSize=mix(1.6,2.8,sz)*uDpr+big*9.*uDpr;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,front?-.6:(aD.z>.5?.3:.8),1.);
}`;
const DUST_FS = `
in float vA; out vec4 o; uniform vec3 uGel;
void main(){ float r=length(gl_PointCoord-.5)*2.,a=ss(1.,.25,r)*vA; o=vec4(pow(uGel,vec3(.6))*a,0.); }`;

/* ---------- движение ткани ----------
   Сетка нитей, подвешенных сверху: внизу тяжёлый край, поэтому низ отстаёт и докачивается сам.
   q: сдвиг вбок, p: сдвиг в глубину; всё в CSS-пикселях. */
class Cloth {
  constructor() {
    const n = SC * SR;
    this.q = [new Float32Array(n), new Float32Array(n)]; this.p = [new Float32Array(n), new Float32Array(n)];
    this.vq = [new Float32Array(n), new Float32Array(n)]; this.vp = [new Float32Array(n), new Float32Array(n)];
    this.out = new Float32Array(n * 4); this.live = false; this.rest = 0; this.dirty = true;
  }
  calm() { for (const a of [this.q, this.p, this.vq, this.vp]) { a[0].fill(0); a[1].fill(0); } this.live = false; this.dirty = true; }
  step(dt, carry, limit) {
    const G = 5.2, W = .3, K = 26, dv = 1 / (SR - 1), n = Math.max(1, Math.ceil(dt * 125)), h = dt / n;
    let peak = 0;
    for (let sd = 0; sd < 2; sd++) {
      const q = this.q[sd], p = this.p[sd], vq = this.vq[sd], vp = this.vp[sd], c = carry[sd];
      for (let it = 0; it < n; it++) {
        for (let i = 0; i < SC; i++) for (let j = 1; j < SR; j++) {
          const k = i * SR + j, v = j * dv, T0 = G * (1 - v + dv * .5 + W), T1 = G * (1 - v - dv * .5 + W), L = i ? k - SR : k, R = i < SC - 1 ? k + SR : k, D = j < SR - 1;
          const m = D ? 1 : 2.2;                              // нижний ряд тяжелее
          let a = (T0 * (q[k - 1] - q[k]) + (D ? T1 * (q[k + 1] - q[k]) : 0)) / (dv * dv * m) + K * (q[L] + q[R] - 2 * q[k]);
          let b = (T0 * (p[k - 1] - p[k]) + (D ? T1 * (p[k + 1] - p[k]) : 0)) / (dv * dv * m) + K * .5 * (p[L] + p[R] - 2 * p[k]) - 5 * p[k];
          a -= 2.3 * (vq[k] + c[i]); b -= 2.9 * vp[k];
          // вязкость гасит мелкую дрожь
          a += 9 * (vq[L] + vq[R] + vq[k - 1] + (D ? vq[k + 1] : vq[k]) - 4 * vq[k]);
          b += 9 * (vp[L] + vp[R] + vp[k - 1] + (D ? vp[k + 1] : vp[k]) - 4 * vp[k]);
          vq[k] += a * h; vp[k] += b * h;
        }
        for (let k = 0; k < q.length; k++) { q[k] = clamp(q[k] + vq[k] * h, -limit, limit); p[k] = clamp(p[k] + vp[k] * h, -60, 60); }
      }
      for (let k = 0; k < q.length; k++) peak = Math.max(peak, Math.abs(q[k]) + Math.abs(p[k]) + .1 * (Math.abs(vq[k]) + Math.abs(vp[k])));
    }
    if (!(peak < 1e4)) this.calm();
    this.dirty = true; this.live = peak > .02;
    if (!this.live) this.calm();
  }
  pack() {
    const o = this.out;
    for (let i = 0; i < SC; i++) for (let j = 0; j < SR; j++) { const k = i * SR + j, e = (j * SC + i) * 4; o[e] = this.q[0][k]; o[e + 1] = this.p[0][k]; o[e + 2] = this.q[1][k]; o[e + 3] = this.p[1][k]; }
    this.dirty = false;
    return o;
  }
}

/* ---------- сборка ---------- */
let baked = null;
const bake = () => baked ||= { left: bakeCloth(101), right: bakeCloth(577), idx: clothIndex(), mic: bakeMic() };

function build(gl, cloth) {
  const B = bake();
  const make = (vs, fs) => program(gl, SS + vs, SS + fs), pc = make(CLOTH_VS, CLOTH_FS), ps = make(FULL_VS, STAGE_FS), pm = make(MIC_VS, MIC_FS), pd = make(DUST_VS, DUST_FS);
  const vaoOf = (prog, data, stride, list, idx) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let off = 0;
    for (const [name, size] of list) { const l = prog.loc(name); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, off * 4); } off += size; }
    if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx.buffer || idx); }
    gl.bindVertexArray(null);
    return vao;
  };
  const elements = data => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const list = [['a0', 4], ['a1', 4], ['a2', 2]], ci = elements(B.idx);
  const halves = [vaoOf(pc, B.left, 10, list, ci), vaoOf(pc, B.right, 10, list, ci)];
  const mic = vaoOf(pm, B.mic.v, 8, [['aP', 3], ['aN', 3], ['aM', 2]], elements(B.mic.idx)), micType = B.mic.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  const DUST = 260, dd = new Float32Array(DUST * 4); for (let i = 0; i < dd.length; i++) dd[i] = hash(i, 9, 77);
  const dust = vaoOf(pd, dd, 4, [['aD', 4]]), empty = gl.createVertexArray();
  const noiseT = noiseTexture(gl), simT = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, simT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SC, SR, 0, gl.RGBA, gl.FLOAT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  cloth.dirty = true;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  // слово: пока его нет, пустая точка
  const wordT = [gl.createTexture(), gl.createTexture()], stitched = [null, null];
  const stitch = (n, src) => {
    gl.bindTexture(gl.TEXTURE_2D, wordT[n]);
    if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, src ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    stitched[n] = src;
  };
  gl.activeTexture(gl.TEXTURE2); stitch(0, null); stitch(1, null); gl.activeTexture(gl.TEXTURE0);

  let f = null;
  const common = u => {
    gl.uniform2f(u.uView, f.w, f.h); gl.uniform1f(u.uT, f.t); gl.uniform1i(u.uNoise, 0);
    gl.uniform4f(u.uSpot, f.sx, f.sy, f.sr, f.sk); gl.uniform3fv(u.uGel, f.gel);
    gl.uniform1f(u.uHem, f.hem); gl.uniform1f(u.uGap, f.gap); gl.uniform1f(u.uHouse, f.house);
    gl.uniform4f(u.uMic, f.mx, f.my, f.mh, f.mk); gl.uniform4f(u.uBm, f.bx, f.by, f.br, f.b0); gl.uniform1f(u.uBeam, f.beam); gl.uniform4f(u.uRay, f.rx, f.ry, f.r0, f.rk);
    gl.uniform3fv(u.uTint, f.tint); gl.uniform3fv(u.uDusk, f.dusk); gl.uniform3fv(u.uWarm, f.warm);
  };
  return state => {
    f = state;
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    const cut = f.cutK > 0, sheet = cut ? f.cutout : f.word;
    gl.clearColor(cut ? .0706 : 0, cut ? .0118 : 0, cut ? .0392 : 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (cut) {                                       // считаем только прямоугольник с буквами
      const d = f.dpr, y0 = Math.max(0, f.h - f.cutY - sheet.y - sheet.h), y1 = Math.min(f.h, f.h - f.cutY - sheet.y);
      if (y1 <= y0) return true;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(Math.max(0, sheet.x) * d), Math.floor(y0 * d), Math.ceil(sheet.w * d), Math.ceil((y1 - y0) * d));
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, simT);
    if (cloth.dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SC, SR, gl.RGBA, gl.FLOAT, cloth.pack());
    gl.activeTexture(gl.TEXTURE2); [f.word, f.cutout].forEach((b, n) => { if (b && b.src !== stitched[n]) stitch(n, b.src); });
    gl.bindTexture(gl.TEXTURE_2D, wordT[cut ? 1 : 0]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noiseT);
    // занавес: ближе всех, поэтому первым; за ним ничего не рисуется
    gl.useProgram(pc.p); common(pc.u);
    const u = pc.u;
    gl.uniform1i(u.uSim, 1); gl.uniform1f(u.uCam, f.cam); gl.uniform1f(u.uFold, f.fold); gl.uniform1f(u.uOpen, f.run); gl.uniform1f(u.uOver, f.over);
    gl.uniform1f(u.uTop, f.top); gl.uniform1f(u.uLean, f.lean); gl.uniform1f(u.uSpan, f.span); gl.uniform1f(u.uSway, f.sway);
    gl.uniform3f(u.uLamp, f.lx, f.ly, f.lz); gl.uniform3fv(u.uBody, f.body); gl.uniform3fv(u.uGel, f.wash); gl.uniform3fv(u.uHi, f.hi); gl.uniform3fv(u.uPale, f.pale); gl.uniform1f(u.uGlow, f.glow); gl.uniform1f(u.uDepth, 1 / (f.fold * .62));
    gl.uniform1i(u.uWord, 2); gl.uniform1f(u.uInk, f.ink); gl.uniform1f(u.uSeam, f.seam); gl.uniform1fv(u.uHot, f.hot);
    gl.uniform4f(u.uCut, f.cutY, f.cutK, f.h, 0); gl.uniform1f(u.uDpr, f.dpr);
    if (sheet) { gl.uniform4f(u.uBox, sheet.x, sheet.y, sheet.w, sheet.h); gl.uniform1f(u.uPx, sheet.src.width / sheet.w); }
    for (let i = 0; i < 2; i++) {
      gl.uniform1f(u.uSide, i ? 1 : -1); gl.uniform1f(u.uFront, i ? 0 : 8);
      gl.bindVertexArray(halves[i]); gl.drawElements(gl.TRIANGLES, f.columns * ROWS * 6, gl.UNSIGNED_SHORT, 0);
    }
    if (cut) { gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); return true; }
    const seen = f.gap > -2;
    if (seen && f.mk > .002) {
      gl.useProgram(pm.p); common(pm.u); gl.uniform2f(pm.u.uMove, f.dx, 0); gl.uniform1f(pm.u.uLit, f.lit); gl.uniform1f(pm.u.uSide, f.side); gl.uniform1f(pm.u.uFlip, 0); gl.bindVertexArray(mic);
      if (f.mk > .999) gl.drawElements(gl.TRIANGLES, B.mic.idx.length, micType, 0);
    }
    gl.disable(gl.BLEND);
    gl.useProgram(ps.p); common(ps.u); gl.uniform4f(ps.u.uMic, f.mx, f.my, f.mh, f.shade); gl.uniform1f(ps.u.uSide, f.side); gl.uniform1f(ps.u.uLeak, f.leak); gl.uniform1f(ps.u.uNear, step(.7, 1.7, f.mh / f.h)); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    if (seen && f.mk > .002) {
      gl.useProgram(pm.p); gl.bindVertexArray(mic); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (f.mk <= .999) {                            // тающий микрофон: сперва глубина, иначе видно его изнанку
        gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, B.mic.idx.length, micType, 0);
        gl.colorMask(true, true, true, true); gl.drawElements(gl.TRIANGLES, B.mic.idx.length, micType, 0);
      }
      gl.uniform1f(pm.u.uFlip, 1); gl.drawElements(gl.TRIANGLES, B.mic.idx.length, micType, 0);
    }
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(pd.p); common(pd.u); gl.uniform1f(pd.u.uDpr, f.dpr); gl.uniform1f(pd.u.uVis, seen ? 1 : 0);
    gl.bindVertexArray(dust); gl.drawArrays(gl.POINTS, 0, DUST);
    gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
    return true;
  };
}

export function createStage(canvas, { auto = true } = {}) {
  const cloth = new Cloth();
  let scene;
  try { scene = new Surface(canvas, gl => build(gl, cloth), { alpha: false, antialias: true }); } catch { return null; }
  if (!scene.gl || !scene.ok) return null;

  const f = { w: 1, h: 1, dpr: 1, gel: new Float32Array(3), tint: new Float32Array(3), body: new Float32Array(3), hi: new Float32Array(3), wash: new Float32Array(3), pale: new Float32Array(3), dusk: new Float32Array(3), warm: new Float32Array(3), hot: new Float32Array(8), word: null, cutout: null, ink: 0, cutK: 0, cutY: 0 };
  const carry = [new Float32Array(SC), new Float32Array(SC)], where = new Float32Array(SC);
  let W = 0, H = 0, DPR = 1, scale = 1, last = 1, lastOpen = -1, lastW = 0, prev = 0, sum = 0, count = 0, cooling = 0, before = 0, settled = false;

  // не больше 5 млн точек: на больших экранах плотность 2 не видна, а стоит дорого
  const apply = () => { const top = Math.min(DPR, Math.sqrt(5.2e6 / (W * H))); scene.size(W, H, Math.max(Math.min(top, 1), top * scale)); };
  // место вдоль ткани → экран (как в шейдере, для середины высоты)
  const place = (s, run) => { const b = run + SQUEEZE * s, k = .55 * run + .5, t = clamp(.5 + .5 * (b - s) / k); return mix(s, b, t) + k * t * (1 - t); };

  function layout(st) {
    const w = W, h = H, open = clamp(st.open || 0), phone = step(900, 500, w);
    f.w = w; f.h = h; f.dpr = scene.dpr; f.t = st.t || 0;
    f.cam = 1.7 * Math.max(w * .8, h);
    f.fold = clamp(27 + w * .0175, 32, 64);
    f.hem = st.hem || h * .945; f.top = -.05 * h;
    const frame = mix(.16, .12, phone) * w;
    f.seam = 6 + f.fold * .12; f.over = f.seam * (1 - step(0, .05, open));
    f.run = open * (w / 2 - frame);
    f.lean = 4 * open * (1 - open) * Math.min(w * .06, 60) + 3 * step(0, .1, open);
    f.span = w * .5 * 1.25;
    f.gap = f.run - f.over;
    f.columns = Math.min(COLS - 1, Math.ceil((w * .5 / f.fold / mix(1, SQUEEZE, step(.0, 1, open)) + 1.5) * PER));
    f.house = st.house ?? .4;
    const sp = st.spot || {}; f.sx = sp.x ?? w / 2; f.sy = sp.y ?? h / 2; f.sr = Math.max(1, sp.r ?? w * .4); f.sk = Math.max(0, sp.k ?? 0);
    // лампа прожектора: сверху, сбоку от пятна, поэтому складки всегда освещены чуть наискось
    f.lx = w * .5 + w * .55 + (f.sx - w / 2) * .1; f.ly = -h * .25; f.lz = f.cam * .62;
    f.rx = w * 1.04; f.ry = -.3 * h; f.r0 = f.sr * .12; f.rk = st.ray ?? .024;
    const m = st.mic || {}; f.mx = m.x ?? w / 2; f.my = m.y ?? h * .8; f.mh = Math.max(8, m.h ?? h * .5); f.mk = clamp(m.k ?? 0);
    f.dx = m.dx || 0; f.lit = clamp(m.lit ?? 1); f.shade = f.mk * f.lit * (1 - step(0, .25 * f.mh, Math.abs(f.dx)));
    f.beam = clamp(st.beam ?? 0, 0, 1.5); f.side = (st.side ?? 1) < 0 ? -1 : 1;
    const room = f.side > 0 ? w - frame - f.mx : f.mx - frame;                 // лампа не прячется за собранной тканью
    // лампа всегда выше кадра: если фигура мелкая, луч продолжается вверх под тем же углом
    const fall = 2.15 * f.mh; f.by = Math.min(f.my - fall, -.12 * h);
    f.bx = f.mx + f.side * Math.min(.52 * f.mh, Math.max(room, .12 * w) * .88 * Math.min(1, fall / f.my)) * (f.my - f.by) / fall; f.br = Math.min(POOL * f.mh, w * .44, h * .42); f.b0 = .055 * f.mh;
    f.glow = f.beam * step(0, .05, open) * mix(1.5, .5, step(.06, .7, open));
    f.leak = 3.4 * step(0, .03, open) * (1 - step(.03, .34, open));
    f.sway = st.sway ?? 1;
    f.ink = f.word ? clamp(st.word?.k ?? 0) : 0; if (st.word?.hot) f.hot.set(st.word.hot);
    f.cutK = f.cutout && !open ? clamp(st.cut?.k ?? 0) : 0; f.cutY = st.cut?.y || 0; if (f.cutK) f.ink = 0;
    const T = st.tint || [.64, .063, .247], G = st.gel || [1, .945, .84];
    let max = 0;
    for (let i = 0; i < 3; i++) { f.tint[i] = lin(clamp(T[i])); f.gel[i] = lin(clamp(G[i])); max = Math.max(max, f.tint[i]); }
    // цвет ткани и цвет блика выводятся из одного цвета: блик светлее, а тёмный бархат остаётся тёмным
    max = Math.max(max, .004);
    const gain = max ** -.5, lift = .028;
    for (let i = 0; i < 3; i++) { f.body[i] = f.tint[i] * .62; f.hi[i] = (f.tint[i] * .92 + max * lift) * gain; f.wash[i] = Math.pow(f.gel[i], .7); const near = mix(f.tint[i] / max, 1, .25); f.dusk[i] = mix(f.gel[i], 1, .6) * mix(1, near, .92); f.warm[i] = f.gel[i] * mix(1, near, .16); f.pale[i] = (f.tint[i] * .6 + max * (i === 2 ? .42 : .3)) * gain * f.wash[i]; }
  }

  function motion(st) {
    const dt = clamp(st.dt || 0, 0, .05), open = clamp(st.open || 0);
    const jump = lastOpen < 0 || Math.abs(open - lastOpen) > .18 || W !== lastW;
    const move = jump || !dt ? 0 : (open - lastOpen) / dt;
    if (jump && lastOpen >= 0 && W !== lastW) cloth.calm();
    lastOpen = open; lastW = W;
    if (!dt) return;
    if (!move && !cloth.live) return;
    const speed = clamp(move * (W / 2) * .75, -W * 1.1, W * 1.1);
    for (let i = 0; i < SC; i++) { const s = i / (SC - 1) * f.span, moved = f.run > 1 ? clamp((place(s, f.run) - s) / f.run) : (i ? 0 : 1); carry[0][i] = -speed * moved; carry[1][i] = speed * moved; }
    cloth.step(dt, carry, W * .12 + 20);
  }

  // Если телефон не успевает, чёткость снижается в два шага. Если от этого не стало быстрее
  // (например, система сама держит 30 кадров), возвращаем как было и больше не трогаем.
  function pace() {
    const now = performance.now(), d = now - prev; prev = now;
    if (!auto || settled || d > 120 || d < 1) return;
    if (cooling > 0) { cooling--; return; }
    count++; sum += d;
    if (count < 60) return;
    const mean = sum / count; count = sum = 0;
    if (before && mean > before * .88) { scale = last; settled = true; apply(); return; }
    if (mean < 21 || scene.dpr <= 1.01 || scale < .65) { before = 0; return; }
    before = mean; last = scale; scale = scale > .9 ? .78 : .6; cooling = 20; apply();
  }

  const api = {
    get scale() { return scale; },
    size(w, h, dpr = 1) {
      const d = Math.min(2, dpr || 1);
      if (w === W && h === H && d < DPR) { settled = true; scale = 1; }        // чёткостью управляет страница
      W = Math.max(1, w); H = Math.max(1, h); DPR = d; apply(); return api;
    },
    draw(st) { if (!W) return api; layout(st); motion(st); pace(); scene.draw(f); return api; },
    calm() { cloth.calm(); return api; },
    word(src, box) { f.word = { src, ...box }; return api; },
    cut(src, box) { f.cutout = { src, ...box }; return api; },
    touch(x, y, dx = 0, dy = 0) {
      if (!W) return api;
      const sd = x < W / 2 ? 0 : 1, pull = clamp(dx, -40, 40), push = Math.min(36, Math.hypot(dx, dy)), rx = Math.max(34, W * .06), ry = H * .085;
      for (let i = 0; i < SC; i++) where[i] = W / 2 + (sd ? 1 : -1) * place(i / (SC - 1) * f.span, f.run || 0);
      for (let i = 0; i < SC; i++) for (let j = 1; j < SR; j++) {
        const u = (where[i] - x) / rx, v = (mix(f.top, f.hem, j / (SR - 1)) - y) / ry, g = Math.exp(-(u * u + v * v) * .9), k = i * SR + j;
        if (g < .01) continue;
        cloth.vq[sd][k] = clamp(cloth.vq[sd][k] + pull * 9 * g, -420, 420);
        cloth.vp[sd][k] = clamp(cloth.vp[sd][k] - push * 8 * g, -380, 380);
      }
      cloth.live = true;
      return api;
    },
  };
  return api;
}
