// Трибуна: стена из карточек, которые держит толпа.
//
//   const crowd = createCrowd(canvas)            null, если WebGL2 нет
//   crowd.size(w, h, dpr, { x, y, s })           пиксели CSS; квадрат рисунка 40×40, сетка всей стены выровнена по нему
//   crowd.open(pic, opts)                        открытие: лица крупно → камера отъезжает → волна → рисунок
//   crowd.show(pic, { ground, colours, from: [x, y], speed })   волна к новому рисунку; pic = null: ровный фон
//   crowd.set(pic, opts)                         то же сразу, без движения
//   crowd.cheer({ ground, from, area })          карточки вниз, камера к людям: поющий зал с волнами; area { x, y, w, h }: свободная часть экрана
//   crowd.aim(area)                              свободная часть экрана изменилась
//   crowd.touch(x, y)                            палец прошёл: карточки опускаются, из-за них выглядывают люди
//   crowd.tap(x, y)                              нажали: от точки разбегается цветное кольцо
//   crowd.draw({ t, dt, lean, rest })            lean до .12: лёгкий наклон на прокрутке; rest: кадры нарочно редкие. true, пока что-то движется
//   crowd.ready                                  обещание: true, когда сцена собрана, false, если не вышло
//   crowd.hurry                                  true, пока идёт волна: ей нужны все кадры
//   crowd.redraw(), crowd.time, crowd.life       нарисовать кадр; время сцены в секундах; false: без дыхания
//   crowd.alive                                  false, если у сцены отобрали WebGL
//   show(…, { crest: 'sun' | ['sun', 'paper'] }) по краю волны бежит цветной гребень
//   show(…, { snow: true })                      по стене падает снег из белых карточек
//   у рисунков могут быть кадры (pic.frames, pic.beat): после волны стена сама их листает; { loop: false } выключает
// draw можно звать каждый кадр: если ничего не движется, он ничего не рисует и возвращает false.
import { Surface, programs, idle, pacer, mesh, M4 } from './gl.js';
import { COLORS } from './pictures.js';

const NAMES = Object.keys(COLORS), PI = Math.PI, NONE = 255, FORCE = 64, LOW = 8;
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
// Каждый цвет в тени остаётся чистым цветом, а не сереет; lite: блик
const SHADE = { ultra: '#1420B4', paper: '#C9C8EA', sun: '#F0A300', pink: '#E2559F', ink: '#04051A', sky: '#4C9DEB' };
const LITE = { ultra: '#8D98FF', paper: '#FFFFFF', sun: '#FFF29A', pink: '#FFD3EA', ink: '#3A3F86', sky: '#E4F5FF' };
const flat = o => new Float32Array(NAMES.flatMap(n => rgb(o[n])));

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- шейдеры ---------- */
const COMMON = `
uniform highp sampler2D u_state;
uniform mat4 u_cam;
uniform vec4 u_grid;            // столбцы, строки, сдвиг сетки в пикселях
uniform vec4 u_tilt;            // cos и sin наклона рядов, клетка, вид с трибуны
uniform vec3 u_col[6], u_shade[6], u_lite[6];
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float bow(float w) { return floor(w / 64.) / 100. - .5; }       // 0 карточка поднята, 1 опущена
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
`;
const VS = COMMON + `
in vec4 a_pos;                  // x, y от -.5 до .5; торец; 0 лист, 1 торец, 2 подложка
in float a_id;                  // какая карточка
out vec3 v_q, v_n, v_col, v_shade, v_lite, v_up, v_left, v_diag, v_me;
out vec4 v_uv;                  // координаты на карточке, вид детали, случайное
flat out float v_calm;          // 1: и карточка, и соседи лежат ровно, теней на листе нет
vec3 near(ivec2 c) {
  vec4 s = texelFetch(u_state, clamp(c, ivec2(0), ivec2(u_grid.xy) - 1), 0);
  s.x += bow(s.w) * 1.38;
  return vec3(sin(s.x), cos(s.x), s.z + abs(sin(s.x)) * .42);
}
void main() {
  int cols = int(u_grid.x), at = int(a_id + .5);
  ivec2 id = ivec2(at % cols, at / cols);
  vec4 s = texelFetch(u_state, id, 0);
  vec2 cid = vec2(id);
  float r1 = hash(cid + 3.1), r2 = hash(cid + 17.7), r3 = hash(cid + 41.3), r4 = hash(cid + 71.9);
  float faces = mod(floor(s.w + .5), 64.), a = mod(faces, 8.), b = floor(faces / 8.), low = bow(s.w);
  s.x += low * 1.38;
  float st = sin(s.x), ct = cos(s.x), arc = abs(st);
  float drop = clamp(low * 1.08 - .08, 0., 1.);
  float size = .955, kind = a_pos.w;
  vec3 p = vec3(a_pos.xy * size, a_pos.z * .05), n = vec3(0., 0., 1.);
  vec3 q;
  if (kind > 1.5) {
    q = vec3(a_pos.xy * 1.02, -.34);
  } else {
    float bend = -st * .34;                                  // бумага гнётся на лету
    p.z += bend * (a_pos.y * a_pos.y - .25);
    n = normalize(vec3(0., -2. * bend * a_pos.y, 1.));
    p.xy = spin(p.xy, (r1 - .5) * .075);
    float tx = s.x + (r2 - .5) * .07, ty = s.y + (r3 - .5) * .07;
    p.y *= 1. - drop * .55;                                  // опущенную держат согнутой, чтобы не закрывать лица соседям
    p.yz = spin(p.yz, tx); n.yz = spin(n.yz, tx);
    p.xz = spin(p.xz, ty); n.xz = spin(n.xz, ty);
    p.xy *= 1. + p.z * .5;                                   // своя перспектива у каждой карточки
    q = p + vec3((r4 - .5) * .02, (r1 - .5) * .02, s.z + arc * (.36 + r3 * .12) + r2 * .05);
    q.y -= drop * .8; q.z += drop * .16;
  }
  // ряды трибуны: люди стоят прямо, а не лежат на склоне
  vec3 o = vec3(q.x, q.y * u_tilt.x - q.z * u_tilt.y, q.y * u_tilt.y + q.z * u_tilt.x);
  vec3 w = vec3((u_grid.z + cid.x + .5 + o.x) * u_tilt.z, -(u_grid.w + cid.y + .5 - o.y) * u_tilt.z, o.z * u_tilt.z);
  gl_Position = u_cam * vec4(w, 1.);
  float face = ct < 0. ? -1. : 1.;
  int f = int(ct < 0. ? b : a);
  v_col = u_col[f]; v_shade = u_shade[f]; v_lite = u_lite[f];
  v_n = n * face; v_q = q;
  v_uv = vec4(a_pos.xy, kind, r4);
  v_up = near(id + ivec2(0, -1)); v_left = near(id + ivec2(-1, 0)); v_diag = near(id + ivec2(-1, -1));
  v_me = vec3(st, ct, q.z);
  if (kind > 1.5) v_me.z = s.z + arc * .42;
  vec3 stir = max(max(abs(v_up), abs(v_left)), max(abs(v_diag), vec3(arc, 0., abs(s.z))));
  v_calm = kind < 1.5 && stir.x < .008 && stir.z < .008 ? 1. : 0.;
}`;
const FS = COMMON + `
uniform float u_px;             // зёрна бумаги на клетку
in vec3 v_q, v_n, v_col, v_shade, v_lite, v_up, v_left, v_diag, v_me;
in vec4 v_uv;
flat in float v_calm;
out vec4 outColor;
const vec3 L = vec3(-.38, .66, .648);
// Луч к свету сквозь соседнюю карточку: мягкая тень, чем дальше карточка, тем мягче
float shade(vec3 c, vec3 s) {
  vec3 n = vec3(0., -s.x, s.y);
  float d = dot(L, n);
  d = abs(d) < .1 ? (d < 0. ? -.1 : .1) : d;
  float k = dot(c - v_q, n) / d;
  vec3 h = v_q + L * k - c;
  float soft = .05 + max(k, 0.) * .42;
  vec2 e = clamp((.47 - vec2(abs(h.x), abs(h.y * s.y + h.z * s.x))) / soft + .5, 0., 1.);
  return e.x * e.y * clamp(k * 9. - .35, 0., 1.);
}
vec3 at(float x, float y, float z) { return vec3(x, y * u_tilt.x, z - y * u_tilt.y); }
void main() {
  float dark = 0.;
  if (v_calm < .5) dark = 1. - (1. - shade(at(0., 1., v_up.z), v_up)) * (1. - shade(at(-1., 0., v_left.z), v_left)) * (1. - shade(at(-1., 1., v_diag.z), v_diag));
  vec3 c;
  if (v_uv.z > 1.5) {
    dark = max(dark, shade(vec3(0., 0., v_me.z), v_me));
    vec3 seat = mix(v_shade, v_col, .62 * u_tilt.w);              // спинки кресел видны только снизу, с трибуны
    c = mix(seat, seat * (.66 + .24 * v_col.g), dark);            // щели между светлыми карточками светлее
  } else {
    vec3 n = normalize(v_n);
    float light = dot(n, L) / L.z;
    float spec = pow(max(dot(n, vec3(-.209, .364, .907)), 0.), 46.);
    float k = clamp((1. - light) * 1.05, 0., 1.);
    k = 1. - (1. - k) * (1. - dark * .82);
    c = mix(v_col, v_shade, k);
    c = mix(c, v_lite, clamp((light - 1.) * .55, 0., .3) + spec * .8 * (1. - dark));
    vec2 g = floor(v_uv.xy * u_px);
    float tooth = hash(g + v_uv.w * 91.) - .5;
    c *= 1.012 + tooth * .032 + (v_uv.w - .5) * .04;
    float e = max(fwidth(v_uv.y) * 1.3, .001);
    c = mix(c, v_lite, smoothstep(.5 - e, .5, v_uv.y) * .34);
    c = mix(c, v_shade, (1. - smoothstep(-.5, -.5 + e, v_uv.y)) * .3);
    if (v_uv.z > .5) c = mix(v_col, v_lite, .75);
  }
  outColor = vec4(c, 1.);
}`;

// Зрители: вырезаны из бумаги, видны только с трибуны
const VS_FAN = COMMON + `
in vec3 a_pos;                  // x, y в клетках; 0 тело, 1 голова, 2 волосы, 3 глаза и рот, 4 длинные волосы, 5 поднятые руки
in float a_id;
uniform vec3 u_time;            // время, цвет фона, веселье зала
out vec4 v_c;
out vec2 v_p;
void main() {
  int cols = int(u_grid.x), at = int(a_id + .5);
  ivec2 id = ivec2(at % cols, at / cols);
  vec2 cid = vec2(id);
  float up = 1. - clamp(bow(texelFetch(u_state, id, 0).w) * 1.08 - .08, 0., 1.);     // карточка поднята: прячемся за неё
  if (up > .99 && u_tilt.w < .16) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float r1 = hash(cid + 5.3), r2 = hash(cid + 27.1), r3 = hash(cid + 63.7), part = floor(a_pos.z + .5);
  int g = int(u_time.y + .5);
  vec3 body = r1 < .34 ? mix(u_col[g], u_lite[g], r2 * .7) : r1 < .52 ? u_col[3] : r1 < .68 ? u_col[5] : r1 < .84 ? u_col[2] : u_col[1];
  vec3 skin = mix(vec3(1., .80, .66), vec3(.86, .58, .44), r3 * r3);
  vec3 hair = r2 < .82 ? mix(u_col[4], vec3(.24, .13, .20), r3) : r2 < .92 ? vec3(.55, .30, .18) : u_col[3];
  vec3 c = part < .5 ? body : part < 1.5 || part > 4.5 ? skin : part < 2.5 || part > 3.5 ? hair : u_col[4];
  float sway = sin(u_time.x * (2.4 + r2) + r1 * 6.3) * .06;
  vec2 p = a_pos.xy;
  if (part > 3.5 && part < 4.5 && fract(r3 * 7.1) < .5) p = vec2(0., .3);
  if (part > 4.5) {
    float on = u_time.z * step(.55, fract(r2 * 5.3)), side = sign(p.x);
    vec2 a = spin(p - vec2(side * .34, -.02), side * (-.1 - .22 * sin(u_time.x * 5.2 + r1 * 6.3)));
    p = mix(vec2(0., -.3), a + vec2(side * .34, -.02), on);
  }
  if (part > 2.5 && part < 3.5 && p.y < .3) {                   // рот: кто тянет «о», кто поёт с улыбкой
    if (fract(r2 * 9.1) < .56) p = vec2(p.x * 1.5, min(p.y, .215));
    p.y = .235 + (p.y - .235) * (.4 + 1.05 * abs(sin(u_time.x * (4. + r3 * 3.) + r1 * 9.)));
  }
  p *= vec2(1., .94 + r3 * .12);
  p.x += sway * (p.y + .6) + (r2 - .5) * .36;
  p.y += u_time.z * abs(sin(u_time.x * 2.6 + cid.x * .5 + cid.y * .35 + r1)) * .09;                    // зал качается в такт
  p.y -= up * mix(.8, .34, u_tilt.w);
  p.y -= .06 * (1. - u_tilt.w);
  vec3 q = vec3(p, (part > 3.5 ? part > 4.5 ? -.18 : -.215 : -.2 + part * .012) - .4 * (1. - smoothstep(.16, .34, u_tilt.w)) * smoothstep(.7, 1., up));     // за поднятой карточкой их не видно
  vec3 o = vec3(q.x, q.y * u_tilt.x - q.z * u_tilt.y, q.y * u_tilt.y + q.z * u_tilt.x);
  gl_Position = u_cam * vec4((u_grid.z + cid.x + .5 + o.x) * u_tilt.z, -(u_grid.w + cid.y + .5 - o.y) * u_tilt.z, o.z * u_tilt.z, 1.);
  v_c = vec4(c, part < .5 ? clamp((a_pos.y + 1.34) * .92, .62, 1.) : 1.);
  v_p = vec2(p.x - (r2 - .5) * .36, part);
}`;
const FS_FAN = COMMON + `
in vec4 v_c; in vec2 v_p;
out vec4 outColor;
void main() {
  float side = abs(v_p.y - 3.) > .5 ? smoothstep(.03, .05, v_p.x) * .16 : 0.;
  outColor = vec4(v_c.rgb * v_c.a * (1. - side), 1.);
}`;

function cardMesh() {
  const v = [], ix = [], N = 2;
  for (let i = 0; i <= N; i++) for (const x of [-.5, .5]) v.push(x, i / N - .5, 0, 0);
  for (let i = 0; i < N; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  for (const y of [-.5, .5]) { const k = v.length / 4; for (const x of [-.5, .5]) for (const z of [-.5, .5]) v.push(x, y, z, 1); ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const k = v.length / 4; v.push(-.5, -.5, 0, 2, .5, -.5, 0, 2, -.5, .5, 0, 2, .5, .5, 0, 2); ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}
function fanMesh() {
  const v = [], ix = [];
  const poly = (part, pts) => { const k = v.length / 3; for (const [x, y] of pts) v.push(x, y, part); for (let i = 1; i < pts.length - 1; i++) ix.push(k, k + i, k + i + 1); };
  const ring = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
  poly(1, ring(0, .3, .23, .275, .39, 2 * PI + .39, 8));
  poly(2, [...ring(0, .4, .245, .2, 0, PI, 5), [-.245, .4], [-.16, .47], [.12, .47]]);
  const far = ix.length;                                     // издалека видно только голову
  poly(0, [[-.4, -.9], [.4, -.9], [.43, -.12], [.32, .04], [-.32, .04], [-.43, -.12]]);
  poly(4, [[-.27, -.06], [.27, -.06], [.3, .08], [.25, .42], [-.25, .42], [-.3, .08]]);
  poly(3, ring(0, .2, .075, .07, 0, 2 * PI, 6));
  for (const x of [-.095, .095]) poly(3, [[x - .028, .33], [x + .028, .33], [x + .028, .4], [x - .028, .4]]);
  for (const x of [-1, 1]) poly(5, [[x * .25, -.1], [x * .43, -.1], [x * .5, .6], [x * .43, .74], [x * .34, .6]]);
  return { v: new Float32Array(v), ix: new Uint16Array(ix), far: new Uint16Array(ix.slice(0, far)) };
}

// Где стоит камера: s 0 прямо перед стеной, 1 внизу у первых рядов; c 1 вплотную к лицам
const FACES = [1, 1], HALL = [.9, .66], WALL = [0, 0];

/* ---------- сцена ---------- */
export function createCrowd(canvas) {
  let W = 0, H = 0, dpr = 1, hurry = 0, cell = 10, box = { x: 0, y: 0, s: 400 };
  let cols = 0, rows = 0, c0 = 0, r0 = 0, n = 0;
  // карточка: th угол, om скорость, hh и hv высота, turn полуобороты, ca и cb стороны, ly и lv поклон, low куда кланяться, pk до какого времени кланяется сама
  let th, om, hh, hv, turn, ca, cb, own, q0c, q0t, q1c, q1t, ov, ovT, rnd, st, ly, lv, low, pk;
  const rings = [], flakes = [];
  let landing = false, sigh = null, opening = null, wide = true, still = 0, now = 0, dirty = true, busy = true, lastRun = 0, rough = 0;
  let plan = { pic: null, tones: [0], spare: [1], ground: 0, frame: 0, next: Infinity, loop: true };
  let breathe = 1.5, fidget = 1.2, finger = null, stamp = 0, isDown = true, joy = 0, snowing = false;
  // номера того, что в кадре
  const MAX = 16384, idCard = new Float32Array(MAX), idNear = new Float32Array(MAX), idFar = new Float32Array(MAX);
  let nCard = 0, nNear = 0, nFar = 0, full = false;
  const pose = { s: FACES[0], c: FACES[1], vs: 0, vc: 0, to: FACES, wait: 0, area: null };
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Телефон не успевает: снижаем чёткость, а не плавность. Скромный телефон сразу начинает с чуть меньшей
  const pace = pacer(navigator.deviceMemory <= 4 ? [.8, .58] : [1, .78, .56], () => fit()), fit = () => surface.size(W, H, Math.max(Math.min(1, dpr), dpr * pace.k));
  const surface = new Surface(canvas, async gl => {
    const [card, fan] = await programs(gl, [[VS, FS], [VS_FAN, FS_FAN]]), cm = cardMesh(), fm = fanMesh();
    const make = (p, v, size, ix, id) => mesh(gl, p, { a_pos: { data: v, size }, a_id: { data: id, size: 1, divisor: 1, dynamic: true } }, ix), every = Float32Array.from({ length: MAX }, (_, i) => i);
    const cards = make(card, cm.v, 4, cm.ix, every), some = make(card, cm.v, 4, cm.ix, idCard), fans = make(fan, fm.v, 3, fm.ix, idNear), heads = make(fan, fm.v, 3, fm.far, idFar);
    const tones = [flat(COLORS), flat(SHADE), flat(LITE)], tex = gl.createTexture();
    let tw = 0, tr = 0;
    // Репетиция: каждый слой один раз рисуем в точку и ждём, пока видеокарта всё подготовит. Потом камера трогается без запинки
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1, 1, 0, gl.RGBA, gl.FLOAT, null);
    for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.NEAREST);
    gl.viewport(0, 0, 1, 1); gl.enable(gl.DEPTH_TEST);
    for (const [p, list] of [[card, [cards, some]], [fan, [fans, heads]]]) { gl.useProgram(p.p); list.forEach(m => m.draw(1)); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    await idle(gl);
    dirty = true;
    return ({ cam, s, t }) => {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (tw !== cols || tr !== rows) {
        tw = cols; tr = rows;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, rows, 0, gl.RGBA, gl.FLOAT, st);
        for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.FLOAT, st);
      const deep = tones[1], g = plan.ground * 3, lean = .92 * s;
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      const lit = (k) => deep[g + k] + (tones[0][g + k] - deep[g + k]) * .62 * s;
      gl.clearColor(lit(0), lit(1), lit(2), 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const common = p => {
        gl.useProgram(p.p);
        gl.uniform1i(p.u.u_state, 0);
        gl.uniformMatrix4fv(p.u.u_cam, false, cam);
        gl.uniform4f(p.u.u_grid, cols, rows, c0 + box.x / cell, r0 + box.y / cell);
        gl.uniform4f(p.u.u_tilt, Math.cos(lean), Math.sin(lean), cell, s);
        gl.uniform3fv(p.u.u_col, tones[0]); gl.uniform3fv(p.u.u_shade, tones[1]); gl.uniform3fv(p.u.u_lite, tones[2]);
      };
      common(card);
      gl.uniform1f(card.u.u_px, clamp(Math.round(cell * dpr * pace.k / 1.4), 8, 34));
      if (full) cards.draw(n); else { some.update('a_id', idCard.subarray(0, nCard)); some.draw(nCard); }
      if (nNear + nFar) {
        common(fan);
        gl.uniform3f(fan.u.u_time, t % 1000, plan.ground, joy);
        if (nFar) { heads.update('a_id', idFar.subarray(0, nFar)); heads.draw(nFar); }
        if (nNear) { fans.update('a_id', idNear.subarray(0, nNear)); fans.draw(nNear); }
      }
    };
  });
  if (!surface.ok) return null;

  /* ---------- камера: прямо стена совпадает с экраном точка в точку ---------- */
  function eye(s, c) {
    const d = Math.max(W, H) * 1.25, fi = s * (1.08 - c * .3), yaw = s * (-.3 + c * .06), D = d * Math.pow(.3, s) * (1 - c * .62), k = smooth(s);
    const tx = W * .5, ty = -(H * .5 + H * (.16 + c * .1) * k);
    return { e: [tx + D * Math.sin(yaw) * Math.cos(fi * .6), ty - D * Math.sin(fi), D * Math.cos(fi)], c: [tx, ty, 0], up: [Math.sin(s * .1 * (1 - c * .6)), Math.cos(s * .1), 0], d };
  }
  function camera(s, c) {
    const { e, c: aim, up, d } = eye(s, c), near = d * .02, far = d * 5;
    const P = new Float32Array([2 * d / W, 0, 0, 0, 0, 2 * d / H, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    if (pose.area) {                                         // середина кадра едет в свободную часть экрана
      const q = pose.area, k = smooth(s / HALL[0]);
      P[8] = -2 * (q.x + q.w / 2 - W / 2) / W * k; P[9] = 2 * (q.y + q.h / 2 - H / 2) / H * k;
    }
    return M4.mul(P, M4.lookAt(e, aim, up));
  }
  // Что попадает в кадр: карточки, люди вблизи, люди вдали (одни головы). Остальное не рисуем
  function choose(cam, s) {
    nCard = nNear = nFar = 0; full = s < .01;
    const lean = .92 * s, cy = Math.cos(lean) * cell, my = 2.4 * cell * cam[5], mx = 1.4 * cell * Math.abs(cam[0]), d = Math.max(W, H) * 1.25 * cell, far = s > .16;
    for (let r = 0, i = 0; r < rows; r++) {
      const y = -(r0 + r + .5) * cell - box.y;
      for (let c = 0; c < cols; c++, i++) {
        let w = d / cell;
        if (!full) {
          const x = box.x + (c0 + c + .5) * cell; w = cam[3] * x + cam[7] * y + cam[15];
          const X = cam[0] * x + cam[4] * y + cam[12], Y = cam[1] * x + cam[5] * y + cam[13];
          if (w < cell || Math.abs(X) > w + mx + cy || Math.abs(Y) > w + my) continue;
          idCard[nCard++] = i;
        }
        if (ly[i] < .04) continue;                             // за поднятой карточкой никого не видно
        if (!far || d / w > 27) idNear[nNear++] = i; else if (d / w > 9) idFar[nFar++] = i;
      }
    }
  }
  // Сколько стены видно на пути камеры: столько рядов и держим
  function reach() {
    let x0 = 0, x1 = W, y0 = 0, y1 = H;
    if (!wide) return [x0, x1, y0, y1];
    const [ts, tc] = isDown && plan.cheer ? HALL : FACES, lim = 14 * cell;
    for (let k = 0; k <= 1.001; k += .125) {
      const inv = M4.invert(camera(ts * k, plan.cheer ? tc * k : 0));
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const p = M4.apply(inv, a, b, -1), q = M4.apply(inv, a, b, 1), h = p[2] / (p[2] - q[2]);
        if (!(h > 0 && h <= 1)) { y0 = -1e5; continue; }
        const x = p[0] + (q[0] - p[0]) * h, y = -(p[1] + (q[1] - p[1]) * h);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    return [Math.max(x0, -lim), Math.min(x1, W + lim), Math.max(y0, -lim), Math.min(y1, H + 4 * cell)];
  }

  function size(w, h, ratio = 1, square = { x: 0, y: 0, s: Math.min(w, h) }) {
    if (!(w > 0 && h > 0 && square.s > 0)) return api;
    const same = w === W && h === H && square.x === box.x && square.y === box.y && square.s === box.s && n, fine = Math.min(2, ratio, Math.sqrt(4e6 / (w * h)));
    if (same && fine === dpr) return api;
    W = w; H = h; dpr = fine; dirty = true;
    fit();
    if (same) return api;
    box = { x: square.x, y: square.y, s: square.s }; cell = square.s / 40;
    return lay();
  }
  function lay() {
    const [x0, x1, y0, y1] = reach();
    const nc0 = Math.floor((x0 - box.x) / cell) - 1, nr0 = Math.floor((y0 - box.y) / cell) - 1;
    const nc = Math.ceil((x1 - box.x) / cell) + 1 - nc0, nr = Math.ceil((y1 - box.y) / cell) + 1 - nr0;
    if (nc !== cols || nr !== rows || nc0 !== c0 || nr0 !== r0) grid(nc0, nr0, nc, nr);
    return api;
  }
  // Новая сетка; карточки, которые уже были, продолжают с того же места
  function grid(nc0, nr0, nc, nr) {
    for (const q of rings) { q.x += c0 - nc0; q.y += r0 - nr0; }
    for (const q of flakes) { q.c += c0 - nc0; q.r += r0 - nr0; }
    if (finger) { finger[0] += c0 - nc0; finger[1] += r0 - nr0; }
    sigh = null;
    const old = n && { th, om, hh, hv, turn, ca, cb, own, q0c, q0t, q1c, q1t, ov, ovT, ly, lv, low, pk, cols, rows, c0, r0 }, m = nc * nr, F = Float32Array, U = Uint8Array;
    cols = nc; rows = nr; c0 = nc0; r0 = nr0; n = m;
    th = new F(m); om = new F(m); hh = new F(m); hv = new F(m); ly = new F(m); lv = new F(m); rnd = new F(m); st = new F(m * 4);
    turn = new Int16Array(m); ca = new U(m); cb = new U(m); own = new U(m); ov = new U(m); low = new U(m);
    q0c = new U(m).fill(NONE); q1c = new U(m).fill(NONE); q0t = new Float64Array(m); q1t = new Float64Array(m); ovT = new Float64Array(m); pk = new Float64Array(m);
    const now = { th, om, hh, hv, turn, ca, cb, own, q0c, q0t, q1c, q1t, ov, ovT, ly, lv, low, pk }, keys = Object.keys(now);
    for (let i = 0; i < m; i++) {
      const c = i % cols, r = (i / cols) | 0, gc = c + c0, gr = r + r0;
      const v = Math.sin(gc * 127.1 + gr * 311.7) * 43758.5453; rnd[i] = v - Math.floor(v);
      const oc = old ? gc - old.c0 : -1, or = old ? gr - old.r0 : -1;
      if (oc >= 0 && or >= 0 && oc < old.cols && or < old.rows) { const j = or * old.cols + oc; for (const k of keys) now[k][i] = old[k][j]; }
      else {
        own[i] = ca[i] = cb[i] = tone(i);
        if (isDown) ly[i] = low[i] = 1;
      }
    }
    busy = true;
  }

  /* ---------- рисунок → цвет карточки ---------- */
  const idx = name => Math.max(0, NAMES.indexOf(name));
  function tone(i, cells = plan.cells) {
    if (!cells) return plan.ground;
    const c = i % cols + c0, r = ((i / cols) | 0) + r0;
    if (c < 0 || r < 0 || c > 39 || r > 39) return plan.ground;
    return plan.tones[cells[r * 40 + c]] ?? plan.ground;
  }
  function makePlan(pic, { ground = NAMES[plan.ground], colours, loop = true, snow = false, cheer = false } = {}) {
    const own = pic?.colours || [], use = Array.from({ length: Math.max(own.length, colours?.length || 0) }, (_, i) => colours?.[i] || own[i]);
    const g = idx(ground), spare = use.map(idx).filter(c => c !== g);
    flakes.length = 0; snowing = false;
    plan = { pic, cells: pic?.cells || null, ground: g, tones: [g, ...use.map(idx)], spare: spare.length ? spare : [ground === 'paper' ? 0 : 1], frame: 0, next: Infinity, loop, snow, cheer };
  }
  // Время волны: от точки from по всей стене; f(i, когда) ставит карточке задание. Возвращает конец волны
  function sweep(from, speed, f) {
    const fx = from ? from[0] : W / 2, fy = from ? from[1] : H + cell * 2, T = .92 / Math.max(.05, speed);
    const far = Math.max(Math.hypot(fx, fy), Math.hypot(W - fx, fy), Math.hypot(fx, H - fy), Math.hypot(W - fx, H - fy), 1);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const x = box.x + (i % cols + c0 + .5) * cell - fx, y = box.y + (((i / cols) | 0) + r0 + .5) * cell - fy;
      const d = Math.hypot(x, y) / far, bend = Math.sin(Math.atan2(y, x) * 5 + fx) * .025 * Math.min(1, d * 3);
      const when = now + Math.max(0, d + bend) * T + rnd[i] * rnd[i] * .14;
      f(i, when);
      if (when > last) last = when;
    }
    return last;
  }

  function show(pic, opts = {}) {
    const crest = opts.crest ?? (isDown ? ['paper', 'sun', 'pink', 'paper'] : null), top = crest && [].concat(crest).map(idx);
    if (isDown && !opening) pose.wait = now + .3;               // сначала волна поднимает карточки, потом отходит камера
    opening = null; isDown = false; makePlan(pic, opts); pose.to = WALL;
    if (!n) return api;
    const last = sweep(opts.from, opts.speed || 1, (i, when) => {
      const c = tone(i);
      if (top) { q0c[i] = top[(rnd[i] * 977 | 0) % top.length]; q0t[i] = when; q1c[i] = c; q1t[i] = when + .3; }
      else if (q0c[i] !== NONE && q0t[i] < when - .12) { q1c[i] = c; q1t[i] = when; }
      else { q0c[i] = c; q0t[i] = when; q1c[i] = NONE; }
    });
    busy = true; hurry = last + 1;
    if (pic?.frames) plan.next = last + .7;
    breathe = Math.max(breathe, last - now + 2.5);
    return api;
  }
  // Зал: волна кладёт карточки, за ними поют люди, камера опускается к ним
  function cheer({ ground = 'sun', from, area, speed = 1 } = {}) {
    opening = null; isDown = true; makePlan(null, { ground, cheer: true }); pose.to = HALL; pose.area = area || null;
    if (!n) return api;
    if (!wide) { wide = true; lay(); }
    const last = sweep(from, speed, (i, when) => { q0c[i] = plan.ground | LOW; q0t[i] = when; q1c[i] = NONE; });
    plan.next = last - .1; busy = true; hurry = last + 1.2;
    return api;
  }
  function aim(area) { if (plan.cheer && area) { pose.area = area; dirty = true; } return api; }
  // Волна по залу: ряд за рядом поднимает цветные карточки и опускает
  function ola() {
    const right = Math.random() < .5, tones = ['paper', 'pink', 'ultra', 'sky'].map(idx).filter(c => c !== plan.ground);
    const slope = .3 + Math.random() * .4;
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = (i / cols) | 0, when = now + ((right ? cols - c : c) + (rows - r) * slope) / 40 - .3 + rnd[i] * .1;
      q0c[i] = tones[(rnd[i] * 977 | 0) % tones.length]; q0t[i] = when; q1c[i] = plan.ground | LOW; q1t[i] = when + .5;
    }
    busy = true; hurry = now + 1.6;
  }
  function reset(d) {
    for (let i = 0; i < n; i++) own[i] = ca[i] = cb[i] = tone(i);
    for (const a of [th, om, hh, hv, turn, ovT, pk, lv]) a.fill(0);
    ly.fill(d); low.fill(d); q0c.fill(NONE); q1c.fill(NONE); rings.length = 0; sigh = null;
    dirty = busy = true;
  }
  function set(pic, opts = {}) {
    opening = null; makePlan(pic, opts); isDown = false;
    Object.assign(pose, { s: 0, c: 0, vs: 0, vc: 0, to: WALL });
    if (n) reset(0);
    if (pic?.frames) plan.next = now + 1.2;
    return api;
  }

  // Открытие: смотрим в лица, отъезжаем, снизу идёт волна, стена встаёт прямо
  function open(pic, opts = {}) {
    makePlan(null, { ground: opts.ground || pic?.ground || 'ultra' }); isDown = true;
    pose.area = null; if (!wide) { wide = true; lay(); }
    if (n) reset(1);
    opening = { at: now, pic, opts, shown: false }; hurry = now + 4;
    return api;
  }
  const OPEN = { wave: .72, move: 2.5 };
  function openPose() {
    const t = now - opening.at;
    if (!opening.shown && t > OPEN.wave) { const o = opening; show(o.pic, o.opts); opening = o; o.shown = true; }
    const s = 1 - ease((t - .62) / (OPEN.move - .62)), c = 1 - ease(t / 1.5 * .5 + .02) * 1.0;
    return [s, clamp(c, 0, 1)];
  }
  function movePose(dt) {
    if (opening) {
      const [s, c] = openPose();
      if (dt > 0) { pose.vs = (s - pose.s) / dt; pose.vc = (c - pose.c) / dt; }
      pose.s = s; pose.c = c;
      if (now - opening.at > OPEN.move) { opening = null; pose.vs = pose.vc = 0; }
      return true;
    }
    if (now < pose.wait) return true;
    let moving = false;
    for (const [k, v, goal] of [['s', 'vs', pose.to[0]], ['c', 'vc', pose.to[1]]]) {
      const e = goal - pose[k];
      if (Math.abs(e) < 2e-4 && Math.abs(pose[v]) < 1e-3) { pose[k] = goal; pose[v] = 0; continue; }
      const w = pose.to === WALL ? 3.9 : 4.6, x = -e, b = pose[v] + w * x, q = Math.exp(-w * dt);     // точное решение пружины без перелёта
      pose[k] = goal + (x + b * dt) * q; pose[v] = (pose[v] - w * b * dt) * q;
      moving = true;
    }
    return moving;
  }

  /* ---------- палец ---------- */
  // Карточка на миг показывает другой цвет рисунка и возвращается
  function turnOver(i, time, c = own[i] === plan.ground ? plan.spare[(rnd[i] * 97 | 0) % plan.spare.length] : plan.ground) {
    if (ovT[i] <= now) ov[i] = c;
    ovT[i] = now + time;
  }
  const peek = (i, time) => { if (pk[i] < now + time) pk[i] = now + time; };
  // Круг от нажатия: цветное кольцо разбегается и тает
  function spread(dt) {
    for (let k = rings.length - 1; k >= 0; k--) {
      const q = rings[k], from = q.r; q.r += 38 * dt * (1 - q.r / q.max * .45);
      if (q.r > q.max) { rings.splice(k, 1); continue; }
      const c1 = Math.max(0, Math.floor(q.x - q.r - 1)), c2 = Math.min(cols - 1, Math.ceil(q.x + q.r + 1)), r1 = Math.max(0, Math.floor(q.y - q.r - 1)), r2 = Math.min(rows - 1, Math.ceil(q.y + q.r + 1)), part = 1 - (q.r / q.max) ** 2 * .9;
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
        const d = Math.hypot(c + .5 - q.x, r + .5 - q.y), i = r * cols + c;
        if (d < from || d >= q.r) continue;
        hv[i] += 2.2 * part;
        if ((rnd[i] * 13.7) % 1 < part) turnOver(i, .13 + rnd[i] * .07);
      }
      busy = true;
    }
  }
  function push(cx, cy, radius, power, open) {
    const c1 = Math.max(0, Math.floor(cx - radius)), c2 = Math.min(cols - 1, Math.ceil(cx + radius)), r1 = Math.max(0, Math.floor(cy - radius)), r2 = Math.min(rows - 1, Math.ceil(cy + radius));
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const i = r * cols + c, d = Math.hypot(c + .5 - cx, r + .5 - cy) / radius;
      if (d >= 1) continue;
      const k = (1 - d * d) ** 2;
      hv[i] += power * k;
      if (!open) continue;
      if (plan.cheer || d < open * (.7 + rnd[i] * .5)) peek(i, .55 + rnd[i] * .7);        // в зале карточки, наоборот, взлетают
      else if (d < open * (1.1 + rnd[i] * .7)) turnOver(i, .3 + rnd[i] * .3);
    }
    busy = true;
  }
  // Точка экрана → клетка стены, под любым углом камеры
  function hit(x, y) {
    if (pose.s > .01) {
      const inv = M4.invert(camera(pose.s, pose.c)), a = x / W * 2 - 1, b = 1 - y / H * 2, p = M4.apply(inv, a, b, -1), q = M4.apply(inv, a, b, 1), h = p[2] / (p[2] - q[2]);
      if (!(h > 0 && h <= 1)) return null;
      x = p[0] + (q[0] - p[0]) * h; y = -(p[1] + (q[1] - p[1]) * h);
    }
    return [(x - box.x) / cell - c0, (y - box.y) / cell - r0];
  }
  function touch(x, y) {
    const p = n && !opening && hit(x, y); if (!p) return api;
    const [cx, cy] = p, fresh = !finger || now - stamp > .25;
    const len = fresh ? 0 : Math.hypot(cx - finger[0], cy - finger[1]), steps = clamp(Math.ceil(len / 1.1), 1, 40);
    if (fresh) push(cx, cy, 5, 6, .42);
    else if (len > .15) for (let k = 1; k <= steps; k++) push(finger[0] + (cx - finger[0]) * k / steps, finger[1] + (cy - finger[1]) * k / steps, 4.2, 2.6 * Math.min(1, len / steps), .42);
    finger = [cx, cy]; stamp = now;
    return api;
  }
  function tap(x, y) {
    const p = n && !opening && hit(x, y); if (!p) return api;
    push(p[0], p[1], 5, 9, .3);
    if (rings.length < 6 && !plan.cheer) rings.push({ x: p[0], y: p[1], r: 1.5, max: 15 });
    return api;
  }

  /* ---------- движение ---------- */
  function step(dt) {
    now += dt;
    let live = 0;
    // волна по стене: соседи тянут соседей
    if (rough) {
      const c2 = 560, damp = Math.exp(-1.8 * dt), back = 13;
      for (let r = 0; r < rows; r++) {
        const u = r ? -cols : 0, d = r < rows - 1 ? cols : 0;
        for (let c = 0, i = r * cols; c < cols; c++, i++) {
          const l = c ? -1 : 0, q = c < cols - 1 ? 1 : 0, z = hh[i];
          const lap = (hh[i + u] + hh[i + d] + hh[i + l] + hh[i + q]) * .6667 + (hh[i + u + l] + hh[i + u + q] + hh[i + d + l] + hh[i + d + q]) * .16667 - z * 3.33348;
          hv[i] = (hv[i] + (lap * c2 - z * back) * dt) * damp;
        }
      }
      let top = 0;
      for (let i = 0; i < n; i++) { const v = hh[i] = clamp(hh[i] + hv[i] * dt, -1.2, 1.6), a = Math.abs(v) + Math.abs(hv[i]) * .05; if (a > top) top = a; }
      if (top < .009) { rough = 0; hh.fill(0); hv.fill(0); }
    }
    for (let i = 0; i < n; i++) {
      if (q0c[i] !== NONE) {
        live = 1;
        if (now >= q0t[i]) {
          const q = q0c[i], c = q & 7;
          low[i] = q & LOW ? 1 : 0;
          if (q & FORCE || (own[i] === c && ly[i] > .5 && !low[i])) { turn[i]++; if (turn[i] & 1) cb[i] = c; else ca[i] = c; }
          else if (own[i] === c && !low[i]) om[i] += 3.4;
          own[i] = c;
          q0c[i] = q1c[i]; q0t[i] = q1t[i]; q1c[i] = NONE;
        }
      }
      // поклон: 0 карточка перед лицом, 1 опущена на колени
      const bow = now < pk[i] ? 1 - low[i] : low[i], g = bow - ly[i];
      if (g !== 0 || lv[i] !== 0) {
        const w = (bow ? 11.5 : 13) + rnd[i] * 3.5;
        lv[i] += (g * w * w - lv[i] * 1.36 * w) * dt; ly[i] += lv[i] * dt; live = 1;
        if (Math.abs(bow - ly[i]) < .002 && Math.abs(lv[i]) < .02) { ly[i] = bow; lv[i] = 0; }
      }
      if (now < pk[i]) live = 1;
      let goal = turn[i] * PI;
      const want = now < ovT[i] ? ov[i] : own[i];
      if (want !== (turn[i] & 1 ? cb[i] : ca[i]) && th[i] > goal - 1.2) {
        turn[i]++; goal += PI;
        if (turn[i] & 1) cb[i] = want; else ca[i] = want;
      }
      const e = goal - th[i];
      if (now < ovT[i]) live = 1;
      if (om[i] === 0 && e < 1e-5 && e > -1e-5) continue;
      const w0 = 10.6 + rnd[i] * 2.6;
      om[i] += (e * w0 * w0 - om[i] * 1.12 * w0) * dt;
      th[i] += om[i] * dt;
      live = 1;
      if (Math.abs(goal - th[i]) < .004 && Math.abs(om[i]) < .06) { om[i] = 0; turn[i] &= 1; th[i] = turn[i] * PI; }
    }
    return live;
  }
  function life(dt) {
    if (!api.life || opening) { sigh = null; return; }
    if (plan.cheer) { if (now > plan.next) { ola(); plan.next = now + 2.7 + Math.random() * .6; } return; }
    if (pose.s > .3) return;
    breathe -= dt; fidget -= dt;
    if (breathe < 0) {                                       // дыхание: тихая ола от угла до угла, карточки по очереди ловят свет
      breathe = 6.5 + Math.random() * 2.5;
      const x = Math.random() < .5 ? -6 : cols + 6, y = rows * (Math.random() < .5 ? -.15 : 1.15);
      sigh = { x, y, r: Math.max(0, Math.min(Math.abs(x), Math.abs(x - cols))), end: Math.hypot(Math.max(Math.abs(x), Math.abs(x - cols)), Math.max(Math.abs(y), Math.abs(y - rows))) + 10 };
    }
    if (sigh) { sigh.r += dt * 30; if (sigh.r > sigh.end) sigh = null; else busy = true; }
    if (fidget < 0) {                                        // кто-то выглянул из-за своей карточки
      fidget = cell > 15 ? 1 + Math.random() : .35 + Math.random() * .7;
      const c = Math.random() * 40 - c0 | 0, r = Math.random() * 40 - r0 | 0;
      const i = r * cols + c;
      if (c >= 0 && r >= 0 && c < cols && r < rows) { if (cell > 15 && own[i] === plan.ground) peek(i, 1.2 + Math.random()); else om[i] += 5; busy = true; }      // на телефоне лицо в клетке не разглядеть
    }
    if (plan.snow) {                                         // снег: белая карточка уступает место следующей ниже
      while (flakes.length < 34) flakes.push({ c: Math.random() * 44 - 2 - c0 | 0, r: Math.max(-1, (snowing ? -4 : Math.random() * 36 | 0) - r0), v: .2 + Math.random() * .16, next: now + Math.random() });
      snowing = true;
      for (let k = flakes.length - 1; k >= 0; k--) {
        const f = flakes[k]; if (now < f.next) continue;
        f.next = now + f.v; f.r++; if (Math.random() < .3) f.c += Math.random() < .5 ? 1 : -1;
        if (f.r + r0 >= 39 || f.r >= rows) { flakes.splice(k, 1); continue; }
        if (f.r < 0 || f.c < 0 || f.c >= cols) continue;
        const i = f.r * cols + f.c; if (own[i] === plan.ground && q0c[i] === NONE) { turnOver(i, f.v * .7, 1); busy = true; }
      }
    }
    if (now > plan.next && plan.loop && plan.pic?.frames) {
      const f = plan.pic.frames; plan.frame = (plan.frame + 1) % (f.length + 1);
      plan.cells = plan.frame ? f[plan.frame - 1] : plan.pic.cells;
      plan.next = now + (plan.pic.beat || .9);
      for (let i = 0; i < n; i++) { const c = tone(i); if (c !== own[i] && q0c[i] === NONE) { q0c[i] = c; q0t[i] = now + rnd[i] * .09; } }
      busy = true;
    }
  }
  function pack() {
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      let gx = 0, gy = 0;
      if (rough) {
        const c = i % cols;
        gx = (c ? hh[i - 1] : hh[i]) - (c < cols - 1 ? hh[i + 1] : hh[i]);
        gy = (i >= cols ? hh[i - cols] : hh[i]) - (i < n - cols ? hh[i + cols] : hh[i]);
      }
      let lean = 0;
      if (sigh) { const x = i % cols - sigh.x, y = ((i / cols) | 0) - sigh.y, d = (Math.sqrt(x * x + y * y) - sigh.r) / 9; if (d < 1 && d > -1) lean = (1 - d * d) ** 2 * (.8 + rnd[i] * .4); }
      st[k] = -th[i] + clamp(gy * .75, -.9, .9) - lean * .17;
      st[k + 1] = clamp(gx * .75, -.9, .9);
      st[k + 2] = clamp(hh[i], -.2, 1.4) * .7 + lean * .16;
      st[k + 3] = ca[i] + cb[i] * 8 + 64 * Math.round((clamp(ly[i], -.4, 1.4) + .5) * 100);
    }
  }

  function draw({ t = 0, dt = 0, lean = 0, rest = false } = {}) {
    if (!n || !surface.scene) return false;
    dt = clamp(dt, 0, .05); lean = lean > 0 ? Math.min(lean, .15) : 0;
    let turned = movePose(dt);
    if (lean !== api.lean) { api.lean = lean; turned = true; }
    const s = pose.s + lean * (1 - pose.s);
    joy += ((plan.cheer ? 1 : 0) - joy) * (1 - Math.exp(-5 * dt));
    // запас рядов вокруг экрана нужен только виду с трибуны
    if (pose.s > .5) landing = true;
    if (landing && pose.s < .05) { landing = false; push(box.s / 2 / cell - c0, box.s / 2 / cell - r0, 6, 9, 0); }      // камера встала: круг по стене
    still = pose.s > .01 ? 0 : still + dt;
    if (wide && !isDown && still > .5 && (still > 2.5 || !busy)) { wide = false; lay(); }
    life(dt);
    if (rings.length) spread(dt);
    for (let i = 0; i < n && !rough && busy; i++) if (hv[i]) rough = 1;
    let live = 0;
    if ((busy || opening) && dt) { const k = Math.ceil(dt / .0112); for (let i = 0; i < k; i++) live = step(dt / k); busy = !!(live || rough || sigh); } else now += dt;
    const moving = busy || turned || pose.s > .16 || !!opening;
    if (!moving && !dirty && !lastRun) return false;
    // последний кадр после остановки рисуем всегда: карточки легли ровно
    lastRun = moving ? 1 : 0; dirty = false;
    if (moving && !rest) pace.frame(dt * 1000);
    pack();
    const cam = camera(s, pose.c); choose(cam, s);
    surface.draw({ cam, s, t });
    return moving;
  }
  const api = { size, open, show, set, cheer, aim, touch, tap, draw, redraw() { dirty = true; return api; }, life: !calm, lean: 0, get ready() { return surface.ready.then(() => surface.ok); }, get alive() { return surface.ok && !surface.gl.isContextLost(); }, get hurry() { return now < hurry; }, get time() { return now; }, get cell() { return cell; }, get pose() { return pose; } };
  return api;
}
