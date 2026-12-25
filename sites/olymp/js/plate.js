// Тарелка Олимпа: настоящий объёмный предмет на WebGL2.
//
// createPlate(canvas, opts) → null, если WebGL2 нет.
//   opts.paint()       обещание росписи img/paint.webp, уже раскрытой браузером (ImageBitmap или Image); рисует её art/plate.mjs.
//                      Спросим ещё раз, если видеокарта потеряет текстуры
//   opts.adaptive      false отключает снижение чёткости на медленных телефонах
//   .ready             обещание: true, когда всё собрано и отрепетировано, false, если не вышло
//   .size(w, h, dpr)   размер сцены в CSS px, можно звать сколько угодно
//   .draw(s)           каждый видимый кадр; s может перепрыгнуть куда угодно
//        t, dt, x, y, r, tilt: [ax, ay], spin, burst, fk, focus, fx, fy, fr, join, light: [lx, ly], dark
//        light: откуда свет, -1…1 как на экране (y < 0 сверху)
//        tilt как в CSS: ax > 0 верх уходит от зрителя, ay > 0 вправо и от зрителя; spin по часовой
//        необязательные: lift  0 лежит … 1 висит высоко над глиной (тень отстаёт)
//                        orb   0…1 осколки встают вокруг строки: центр ox, oy, полуширина oa, полоса строки ±oh остаётся пустой, места по высоте or2, осколки размером or
//                        rx, ry  овал, на котором ждут остальные осколки, когда впереди один
//                        rush  true: бросок или падение доигрывают быстро (человек уже листает)
//                        tease секунд с начала: по целой тарелке пробегает волосная трещина и гаснет
//                        seam  0…1 насколько видны швы у склеенной тарелки (join = 1), по умолчанию .6
//                        rest  true: кадры нарочно редкие, скорость телефона по ним не меряем
//   .hit(px, py)       палец попал в целую тарелку
//   .smash(px, py)     разбить с этой точки; новая сама ложится через 1,97 с; пока идёт бросок, вернёт false
//   .drop(delay, breaks)  первое появление: влетает сверху и касается глины через 0,62 с; breaks: разбивается, следом ложится целая
//   opts.knock(kind)   удар: 'break' тарелка треснула, 'land' новая легла
//   .down              true, если целая тарелка лежит на месте
//   .busy              true, пока идёт бросок или падение (кадры нужны даже при неподвижном состоянии)
//   .stop()            прервать бросок или падение, сразу целая тарелка
//   .crash()           звук бьющегося фарфора, только после касания
import { Surface, programs, soon, idle, pacer, mesh, textureFrom, M4 } from './gl.js';
import { GODS, TAU, STEP, EC, EDGE, BIG, KIND, WILD, CHIPS, DUST, clamp, lerp, seg, smooth, rng, face, theta, polar, pivot, prepare, cracksHere } from './shape.js';

export { GODS };
const { sin, cos, min, max, abs, sqrt, exp, hypot, floor, PI } = Math;

/* ================= шейдеры ================= */
const VS = `
in vec3 aPos, aNor, aInf;
uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uC, uEye; uniform float uS;
centroid out vec3 vPos, vNor, vInf, vV;
void main() {
  vec3 q = uR * (aPos - uC) * uS, w = vec3(uT.x + q.x, uT.y - q.y, uT.z + q.z);
  gl_Position = uP * vec4(w, 1.0);
  vPos = aPos; vNor = aNor; vInf = aInf; vV = vec3(uEye.x - w.x, w.y - uEye.y, uEye.z - w.z);
}`;
// Студия вокруг тарелки: большое окно мягкого света, узкая полоса напротив, снизу отсвет глины
const ENV = `
uniform vec3 uLight, uBounce; uniform float uDark;
vec3 room(vec3 r, float e, float s) {                                   // s: 1 у осколков, от окон остаются только узкие блики
  vec2 q = r.xy / max(r.z + .35, .06) - uLight.xy * vec2(.35, .30) + vec2(-.15, .19);
  float side = 1.0 - r.z, u = dot(q, vec2(-.42, .907)), v = dot(q, vec2(.907, .42)), b = dot(q, vec2(.86, -.51));
  vec3 c = mix(vec3(.014, .010, .008), uBounce, smoothstep(.10, 1.0, side) * smoothstep(1.2, -.6, r.y + r.x * .25));
  // полосы окна: резкий край, быстрый спад, перед краем тонкая линия рамы
  float w = e + fwidth(u) * .7, f = fract((u - .10) * 2.5) * .4, far = u - .5;
  float a = smoothstep(0.0, 2.0 * w, f) * exp(-f * f * 1100.0) + smoothstep(.366 - w, .366 + w, f) * smoothstep(.380 + w, .380 - w, f) * .75;
  a = a * exp(-far * far * 1.7) * 4.9 + smoothstep(.95, 1.9, u) * exp(-max(u - 1.5, 0.0)) * .7 * (1.0 - s);
  float w2 = e + fwidth(b) * .7, d = b - .55;
  d = smoothstep(-w2, w2, d) * (exp(-d * d * 150.0) * 3.4 + exp(-max(d, 0.0) * 1.6) * .28 * (1.0 - s));
  a *= exp(-v * v * .55); a = a * a / (a + .9); d = d * d / (d + .9);    // между полосами лак остаётся чёрным
  c += vec3(1.0, .90, .78) * a * 1.12 + vec3(1.0, .78, .58) * d * 1.1;
  return c * smoothstep(-.12, .22, r.z);
}
vec3 grade(vec3 c) { c = max(c, 0.0); c = c * (1.0 + c * .12) / (1.0 + c * .30); return pow(min(c, 1.0), vec3(.4545)); }
`;
// Следы гончарного круга и неровности глины: g1 и g2 это крупный и мелкий шум в той же точке
const WHEEL = `
#define WHEEL(p, r) ((g1.rb - .5) * .0095 + (g2.rb - .5) * .0018 + p / max(r, .001) * (sin(r * 118.0 + g1.g * 5.0) * .0022 + sin(r * 47.0 + g1.r * 4.0) * .0046))
`;
const FS = WHEEL + `
centroid in vec3 vPos, vNor, vInf, vV; out vec4 o;
uniform sampler2D uPaint, uCrack, uNoise;
uniform mat3 uR; uniform vec4 uFront, uGlint; uniform vec2 uGrain; uniform float uSoft, uChip, uFog, uCross, uGap, uFlash; uniform vec3 uGround, uC;
${ENV}
const vec3 CLAY = vec3(.80, .098, .021), PALE = vec3(.86, .29, .12), DEEP = vec3(.36, .040, .010), RAW = vec3(.90, .40, .20);
void main() {
  float r = length(vPos.xy); vec2 uv = vPos.xy * .5 + .5;
  vec3 V = normalize(vV), n = normalize(vNor), L = normalize(uLight), H = normalize(L + V), w = uR * vPos;
  float key = 1.0 + mix(.30, .46, uDark) * dot(w.xy, uLight.xy);                         // свет ближе к одному краю
  vec3 col;
  if (vInf.x > .5 && vInf.x < 1.5) {                                    // излом: сырая глина, тёмная сердцевина
    vec4 a = texture(uNoise, vec2(vInf.z * 1.7, vInf.y * .16)), b = texture(uNoise, vec2(vInf.z * 5.3, vInf.y * .62 + .3)), c = texture(uNoise, vec2(vInf.z * 15.0, vInf.y * 1.7));
    n = normalize(uR * normalize(n + vec3(a.rb - .5, b.g - .5) * 1.0 + vec3(b.r - .5, b.b - .5, a.g - .5) * 1.0 + vec3(c.g - .5, c.r - .5, c.b - .5) * .8));
    float s = vInf.y + (a.g - .5) * .2 + (b.r - .5) * .1, core = smoothstep(.22, .40, s) * smoothstep(.82, .62, s), e = fwidth(vInf.y);
    vec3 alb = mix(PALE, RAW, b.g) * (.66 + .5 * a.r + .22 * (c.g - .5));
    alb = mix(alb, vec3(.17, .046, .022) * (.6 + .8 * b.r), core * .82);
    alb *= mix(.04, 1.0, smoothstep(0.0, max(.045, e), vInf.y) * smoothstep(0.0, max(.045, e), 1.0 - vInf.y));
    float d = max(0.0, dot(n, L) * .85 + .15), up = .5 + .5 * n.z;
    col = alb * (key * d * 1.6 + mix(vec3(.16, .09, .07), vec3(.32, .22, .17), up) * mix(1.0, .5, uDark) + uBounce * .35 * (1.0 - up));
  } else {
    float fig, tint, bare = 0.0, line = 0.0, gap = 0.0; vec2 dn; vec3 raw = vec3(0.0);
    if (vInf.x < .5) { vec4 p = texture(uPaint, uv); fig = p.r; dn = (p.gb - .5) * .15; tint = p.a; }                       // всё уже сведено в BAKE
    else {                                                              // изнанка: лак, поясок сырой глины на ножке и круги мастера
      vec4 g1 = texture(uNoise, vPos.xy * .9), g2 = texture(uNoise, vPos.xy * 4.3 + .37); float w = fwidth(r) + .0015;
      dn = WHEEL(vPos.xy, r); tint = g1.g + (g2.g - .5) * .5;
      #define BAND(a, b) (smoothstep(a - w, a + w, r) * (1.0 - smoothstep(b - w, b + w, r)))
      fig = max(BAND(.428, .476), max(BAND(.20, .212), max(BAND(.232, .262), max(BAND(.045, .075), max(BAND(.60, .612), BAND(.86, .885))))));
    }
    if (uFront.w > 0.0) {                                               // трещины и сколы лака вдоль них
      vec4 k = texture(uCrack, uv); float hair = max(k.r, k.g * uCross), t = k.b * 2.25 - .625, at = mix(1.20, .84, uChip), e = fwidth(t) + uGrain.y;
      float reach = smoothstep(uFront.z, uFront.z - .06, distance(vPos.xy, uFront.xy));
      if (t > at - e - .20) {                                           // мелкий шум нужен только у самой трещины
        float g = textureLod(uNoise, vPos.xy * 4.3 + .37, uGrain.x).g; t += (g - .5) * .36;
        bare = smoothstep(at - e, at + e, t) * reach * step(.001, uChip); raw = mix(PALE, RAW, g) * (.62 + .55 * k.a) * mix(.50, 1.0, smoothstep(at, at + .15, t));
      }
      line = smoothstep(.10, .38, hair) * reach * uFront.w * (1.0 - bare); gap = smoothstep(.52, .90, hair) * reach * uGap;
    }
    n.xy += dn; vec3 nb = n; nb.xy += (vPos.xy - uC.xy) * uSoft * .62; n = normalize(uR * n); nb = normalize(uR * nb);   // выпуклый лак: блик узкий и бежит по осколку
    float m = max(fig, bare), nv = max(dot(n, V), 0.0), F = .042 + .40 * pow(1.0 - nv, 5.0), dl = max(0.0, dot(n, L) * .74 + .26), nh = max(dot(n, H), 0.0), nl = max(dot(nb, H), 0.0), ao = 1.0 - .30 * smoothstep(.15, 0.0, abs(r - .67)) - .18 * smoothstep(.05, 0.0, abs(r - .842));
    float lit = dl * key * 1.30 + .12;
    vec3 clay = mix(DEEP, mix(CLAY, PALE, .16 * tint), .72 + .52 * (tint - .2)) * (lit * ao + uBounce * .10);
    raw *= lit * 1.05 + .05;
    vec3 glaze = vec3(.0050, .0027, .0018) * (.6 + dl) + uBounce * .004;
    vec3 sheen = room(reflect(-V, nb), mix(.007, .42, m), uSoft) * F * mix(1.0, .10, m) * ao;
    col = mix(mix(glaze, clay, fig), raw, bare) + sheen;
    col += vec3(1.0, .90, .78) * key * (pow(nl, 420.0) * mix(.16, 1.7, smoothstep(.57, .66, r)) * (1.0 - m) + pow(nh, 16.0) * .040 * m);
    col = mix(col, PALE * (.25 + lit * .8), line * mix(.92, .55, fig)); col = mix(col, vec3(.004, .002, .001), gap);
    if (uGlint.w > 0.0) {
      float gx = (dot(vPos.xy, uGlint.xy) + dot(vPos.xy, vec2(-uGlint.y, uGlint.x)) * .22 - uGlint.z) / .020;
      col += vec3(1.0, .84, .60) * uGlint.w * (exp(-gx * gx) + .22 * exp(-gx * gx * .06)) * mix(.34, 1.0, fig) * (1.0 - bare);
    }
    col += vec3(1.0, .97, .92) * uFlash * mix(1.0, .55, m) * (.35 + .65 * smoothstep(-.7, .8, dot(w.xy, uLight.xy)));
  }
  o = vec4(mix(grade(col), uGround, uFog), 1.0);
}`;
const CVS = `
in vec2 aV; in vec4 aO, aD;
uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uImp, uEye; uniform float uS; uniform vec4 uB;
out vec3 vW, vV; out vec2 vUv, vK, vF; uniform float uCap;
float h(float a) { return fract(sin(a * 91.17 + 3.1) * 4375.53); }
void main() {
  float sd = aO.w * 37.0, k = aV.x, big = aO.z;
  float a = k * .7854 + h(sd + k) * .55, m = k < 0.0 ? 0.0 : .50 + .62 * h(sd + k * 3.0 + 1.0);
  vF = vec2(cos(a), sin(a) * (.42 + .6 * aD.x)) * m; vec2 f = vF * big * 1.15;
  vec3 p = vec3(f * (1.0 - .22 * aV.y), -aV.y * min(.036, .006 + big * (.34 + .40 * aD.y)));
  float lat = uB.x / uS, on = smoothstep(.0, .05, lat);
  vec3 ax = normalize(aD.xyz - .5 + vec3(.01)); float an = uB.w * (2.0 + 7.0 * aD.w) * (aD.z > .5 ? 1.0 : -1.0), s = sin(an), c = cos(an);
  p = p * c + cross(ax, p) * s + ax * dot(ax, p) * (1.0 - c);
  float r = length(aO.xy); vec3 home = uR * vec3(aO.xy, .034 * r * r + .1 * smoothstep(.6, .85, r));
  vec2 out2 = home.xy - uImp.xy; float l = length(out2); out2 = out2 / max(l, .06) ;
  vec2 jit = (aD.zw - .5) * 1.5;
  vec3 p3 = uR * p, q = home + p3 * on;
  q.xy += (out2 * (.5 + 1.7 * aD.x) + jit) * lat * (.7 + .5 * exp(-l * 3.0));
  vec3 w = vec3(uT.x + q.x * uS, uT.y - q.y * uS + uB.z * (.75 + .6 * aD.y), uT.z + q.z * uS + uB.y * (.15 + 1.35 * aD.y * aD.x + .3 * exp(-l * 4.0)));
  float cap = min(1.0, uCap / (big * uS * uEye.z / max(uEye.z - w.z, uEye.z * .06)));       // у самой камеры крошка не вырастает в плиту
  w += vec3(p3.x, -p3.y, p3.z) * uS * (cap - 1.0) * on;
  gl_Position = uP * vec4(w, 1.0);
  vW = vec3(w.x, -w.y, w.z); vV = vec3(uEye.x - w.x, w.y - uEye.y, uEye.z - w.z); vUv = (aO.xy + f) * .5 + .5; vK = vec2(aV.y, aD.x);
}`;
const CFS = `
in vec3 vW, vV; in vec2 vUv, vK, vF; out vec4 o;
uniform sampler2D uPaint, uNoise; uniform vec3 uGround; uniform float uFog;
${ENV}
void main() {
  vec3 V = normalize(vV), n = normalize(cross(dFdx(vW), dFdy(vW))), L = normalize(uLight); if (dot(n, V) < 0.0) n = -n;
  float d = max(0.0, dot(n, L) * .75 + .25), fig = texture(uPaint, vUv).r; bool top = vK.x < .04 || vK.x > .96;
  vec4 g = texture(uNoise, vUv * 7.0 + vK.x * .6);
  float core = smoothstep(.2, .45, vK.x + (g.g - .5) * .3) * smoothstep(.85, .6, vK.x + (g.g - .5) * .3);
  vec3 raw = mix(vec3(.80, .27, .11), vec3(.90, .42, .22), vK.y) * (.55 + .8 * g.g) * mix(1.0, .42, core) * (d * 1.35 + .12);
  vec3 col = top ? mix(vec3(.012, .007, .005), vec3(.77, .14, .04) * (d * 1.2 + .16), fig) : raw;
  if (top) { vec3 nb = normalize(n + vec3(vF * .55 + (g.rb - .5) * .10, 0.0) + vec3(sin(length(vUv - .5) * 236.0) * .02)); col += room(reflect(-V, nb), .03, 1.0) * .07 * (1.0 - fig * .8); }
  o = vec4(mix(grade(col), uGround, uFog), 1.0);
}`;
const DVS = `
in vec4 aA, aB; uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uImp; uniform vec4 uB, uK; uniform float uS, uEyeZ;
out float vA;
void main() {                                                           // uK: время, прозрачность, пиксель, 1 = кольцо от удара о глину
  float r = length(aA.xy); vec2 o2; vec3 w;
  if (uK.w > .5) {
    float a = aA.z * 6.2832, l = uB.x * (.35 + 1.3 * aB.x); vec2 d = vec2(cos(a), sin(a));
    w = vec3(uT.xy + d * (uS * .97 + l), uT.z - .1 * uS + uB.y * aB.y);
  } else {
    vec3 home = uR * vec3(aA.xy, .1 * r * r); o2 = home.xy - uImp.xy; o2 /= max(length(o2), .12);
    vec2 v = o2 * (.25 + 2.1 * aB.x * aB.x) + (aA.zw - .5) * 1.7;
    w = vec3(uT.x + home.x * uS + v.x * uB.x, uT.y - home.y * uS - v.y * uB.x + uB.z * .35, uT.z + home.z * uS + uB.y * (1.5 * aB.y * aB.z));
  }
  w.xy += vec2(sin(uK.x * .31 + aB.w * 40.0), cos(uK.x * .27 + aB.z * 40.0)) * 9.0 * min(1.0, uB.x / uS);
  gl_Position = uP * vec4(w, 1.0);
  float puff = step(.90, aB.z), near = clamp(uEyeZ / max(gl_Position.w, 1.0), .2, 6.0);
  gl_PointSize = min(200.0, uK.z * near * (puff > .5 ? 46.0 + 60.0 * aB.w : 1.2 + 2.6 * aB.w * aB.w));
  vA = uK.y * (puff > .5 ? .075 * exp(-2.4 * uB.x / uS) * smoothstep(.5, .2, uB.x / uS) : .35 + .6 * aB.x) * smoothstep(6.0, 3.0, near);
}`;
const DFS = 'in float vA; out vec4 o; uniform vec3 uTone; void main() { float d = length(gl_PointCoord - .5) * 2.0, a = vA * smoothstep(1.0, .15, d); o = vec4(uTone * a, a); }';
const QUAD = 'in vec2 aPos; out vec2 vUv; void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0.0, 1.0); }';
// Роспись сводим один раз: R маска, G и B наклон поверхности (лак чуть выше глины, круг, неровности), A оттенок глины
const BAKE = WHEEL + `
in vec2 vUv; out vec4 o; uniform sampler2D uT, uNoise;
float at(float x, float y) { return texture(uT, vec2(vUv.x + x, 1.0 - vUv.y - y)).r; }
void main() {
  const float e = .00078; vec2 p = vUv * 2.0 - 1.0; float r = length(p);
  vec4 g1 = texture(uNoise, p * .9), g2 = texture(uNoise, p * 4.3 + .37);
  vec2 dn = vec2(at(-e, 0.0) - at(e, 0.0), at(0.0, -e) - at(0.0, e)) * .06 + WHEEL(p, r);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;           // без ступенек в бликах
  o = vec4(at(0.0, 0.0), .5 + dn / .15 + grain / 255.0, g1.g + (g2.g - .5) * .5);
}`;
// Карту трещин тоже: R волос, G поперечный излом, B близость к излому вместе с шумом, A шум для сырой глины
const MARKS = `
in vec2 vUv; out vec4 o; uniform sampler2D uT, uNoise;
void main() { vec3 k = texture(uT, vUv).rgb; vec4 g = texture(uNoise, (vUv * 2.0 - 1.0) * .9); o = vec4(k.r, k.b, (k.g + (g.g - .5) * 1.25 + .625) / 2.25, g.r); }`;
const SVS = `
in vec3 aPos; uniform mat4 uP; uniform mat3 uR; uniform vec3 uT, uC, uSun; uniform vec2 uZ; uniform float uS; out float vA;
void main() {                                                           // проекция на глину по лучу света
  vec3 q = uR * (aPos - uC) * uS; float h = max(0.0, uT.z + q.z - uZ.x);
  vec3 w = vec3(uT.x + q.x - uSun.x * h, uT.y - q.y + uSun.y * h, uZ.x); gl_Position = uP * vec4(w, 1.0); gl_Position.z = 0.0;
  vA = 1.0 / (1.0 + max(0.0, h * uZ.y - .35) * 1.1);
}`;
const SFS = 'in float vA; out vec4 o; void main() { o = vec4(vA); }';
const BLUR = `
in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main() { float s = texture(uT, vUv).r * .227; s += (texture(uT, vUv + uD * 1.385).r + texture(uT, vUv - uD * 1.385).r) * .3162 + (texture(uT, vUv + uD * 3.231).r + texture(uT, vUv - uD * 3.231).r) * .0703; o = vec4(s); }`;
const GFS = `
in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec4 uDisc; uniform vec2 uPx; uniform float uDark, uAo;
void main() {
  float s = texture(uT, vUv).r * .55;
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uPx - uDisc.xy; float d = length(p) - uDisc.z;
  s = max(s, 0.0) + uAo * .26 * exp(-max(d, 0.0) / uDisc.w);
  s = min(s, .86) * (1.0 - uDark);
  o = vec4(vec3(.135, .022, .006) * s, s);
}`;

/* ================= повороты ================= */
const Q = () => new Float32Array([0, 0, 0, 1]);
function qmul(o, a, b) { const [x, y, z, w] = a, X = b[0], Y = b[1], Z = b[2], W = b[3]; o[0] = w * X + x * W + y * Z - z * Y; o[1] = w * Y - x * Z + y * W + z * X; o[2] = w * Z + x * Y - y * X + z * W; o[3] = w * W - x * X - y * Y - z * Z; return o; }
function qaxis(o, x, y, z, a) { const l = hypot(x, y, z) || 1, s = sin(a / 2) / l; o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = cos(a / 2); return o; }
function qmat(m, q) { const [x, y, z, w] = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[3] = 2 * (x * y - z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + x * w); m[6] = 2 * (x * z + y * w); m[7] = 2 * (y * z - x * w); m[8] = 1 - 2 * (x * x + y * y); return m; }
const apply = (o, m, x, y, z) => { o[0] = m[0] * x + m[3] * y + m[6] * z; o[1] = m[1] * x + m[4] * y + m[7] * z; o[2] = m[2] * x + m[5] * y + m[8] * z; return o; };

/* ================= сцена ================= */
const SLOT = [[0, 0, .75, -1], [.80, .74, .12, -1], [2.30, .92, .70, 1], [2.88, .32, .10, 1], [3.40, -.32, .82, 1], [3.98, -.92, .22, 1], [-.80, -.74, .20, -1]];
const SOFT = .45, LAND = .62;                                                      // сколько секунд тарелка летит до глины
const SH = 190;                                                         // длинная сторона карты теней
const pose = () => ({ z: 0, q: Q(), m: new Float32Array(9), t: new Float32Array(3), c: new Float32Array(3), g: new Float32Array(4), s: 1, fog: 0, flash: 0, on: false });

// Форму, осколки, шум и трещины считает отдельный поток. Если его нет или он молчит, считаем здесь же
const shapes = () => new Promise(ok => {
  let w = null, late = 0;
  const done = r => { clearTimeout(late); w?.terminate(); w = null; ok(r); }, here = () => done(prepare());
  try {
    w = new Worker(new URL('./shape.js', import.meta.url), { type: 'module' });
    w.onmessage = e => done(e.data); w.onerror = e => { e.preventDefault(); if (w) here(); };
    late = setTimeout(here, 5000);
  } catch { here(); }
});

export function createPlate(canvas, { paint: painting, adaptive = true, knock = () => {} } = {}) {
  let proj = null, eye = new Float32Array([0, 0, 1]), W = 1, H = 1, D = 1;
  const surface = new Surface(canvas, build);
  if (!surface.ok) return null;

  const plate = pose(), pieces = KIND.map(k => { const p = pose(); p.c.set(pivot(k)); return p; });
  const spare = pose(), lean = Q(), wind = new Array(7).fill(0), windO = new Array(7).fill(0), came = new Array(7).fill(0), rnd = rng(12), kick = pieces.map((_, i) => ({ lat: .75 + .55 * rnd(), z: .72 + .5 * rnd(), far: .25 + 1.7 * rnd() ** 1.4, g: .85 + .3 * rnd(), w: (.6 + 1.1 * rnd() ** 1.5) * (i % 2 ? 1 : -1), ax: rnd() - .5, ay: rnd() - .5, az: (rnd() - .5) * 1.6, order: rnd() }));
  const order = BIG.slice().sort((a, b) => kick[a].order - kick[b].order), rank = order.reduce((o, v, i) => (o[v] = i, o), []);
  const qa = Q(), qb = Q(), qc = Q(), v = new Float32Array(3), imp = new Float32Array(3), B = new Float32Array(4), front = new Float32Array(4), light = new Float32Array(3), bounce = new Float32Array(3), ground = new Float32Array(3), sun = new Float32Array(3), blastB = new Float32Array(4), ringB = new Float32Array(4);
  const view = { wholeOn: true, list: null, chips: false, chip: 0, dust: 0, apart: 0, fade: 0 };
  let last = null, ev = null, fresh = false, want = [1, 1, 1], turn = null, spun = 0, shift = 0, placed = false;

  async function build(gl) {
    const [[main, chip, bake, marks, shadow, dust, blur, soil], geo, art] = await Promise.all([programs(gl, [[VS, FS], [CVS, CFS], [QUAD, BAKE], [QUAD, MARKS], [SVS, SFS], [DVS, DFS], [QUAD, BLUR], [QUAD, GFS]]), shapes(), painting()]);
    const calm = () => soon().then(() => !gl.isContextLost());           // передышка между шагами: страница успевает ответить на палец
    if (gl.isContextLost()) return null;
    const P = { main, chip, bake, marks, shadow, dust, blur, ground: soil };
    const M = g => mesh(gl, main, { aPos: { data: g.pos, size: 3 }, aNor: { data: g.nor, size: 3 }, aInf: { data: g.inf, size: 3 } }, g.idx), Sh = g => mesh(gl, shadow, { aPos: { data: g.shadow, size: 3 } });
    const whole = M(geo.whole), shw = Sh(geo.whole), parts = geo.pieces.map(M), shp = geo.pieces.map(Sh);
    const chips = mesh(gl, chip, { aV: { data: geo.chips.v, size: 2 }, aO: { data: geo.chips.o, size: 4, divisor: 1 }, aD: { data: geo.chips.d, size: 4, divisor: 1 } });
    const motes = gl.createVertexArray(); gl.bindVertexArray(motes);
    for (const [name, data] of [['aA', geo.dust.a], ['aB', geo.dust.b]]) { const l = dust.loc(name); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); }
    gl.bindVertexArray(null);
    const quad = {}; for (const k of ['bake', 'marks', 'blur', 'ground']) quad[k] = mesh(gl, P[k], { aPos: { data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 } });

    if (!await calm()) return null;

    // tilt: сколько проб брать, когда поверхность наклонена. Росписи хватает двух, шуму и трещинам одной
    const mipped = (t, tilt = 1, way = gl.LINEAR_MIPMAP_LINEAR) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, way); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const x = tilt > 1 && gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, tilt); };
    const blank = (w, h, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    const target = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
    const use = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    gl.activeTexture(gl.TEXTURE0); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const noise = blank(1, 1, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, geo.noise); mipped(noise, 1, gl.LINEAR_MIPMAP_NEAREST);
    // Роспись и трещины один раз сводим с шумом: потом на точку хватает одного чтения вместо трёх
    const dress = (p, sheet, src, tilt) => {
      const S = src.width, raw = textureFrom(gl, src, { mip: false, flip: false }), t = blank(S, S), fb = target(t);
      gl.viewport(0, 0, S, S); gl.useProgram(p.p); use(1, noise); use(0, raw); gl.uniform1i(p.u.uT, 0); gl.uniform1i(p.u.uNoise, 1); sheet.draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(raw); mipped(t, tilt); src.close?.(); return t;
    };
    const paint = dress(bake, quad.bake, art, 2); if (!await calm()) return null;
    const crack = dress(marks, quad.marks, geo.cracks || cracksHere()); if (!await calm()) return null;
    let sh = null;
    const shadowSize = (w, h) => {
      const k = SH / max(w, h), a = max(8, Math.round(w * k)), b = max(8, Math.round(h * k));
      if (sh && sh.w === a && sh.h === b) return sh;
      if (sh) { gl.deleteFramebuffer(sh.fa); gl.deleteFramebuffer(sh.fb); gl.deleteTexture(sh.a); gl.deleteTexture(sh.b); }
      const ta = blank(a, b), tb = blank(a, b); sh = { w: a, h: b, k, a: ta, b: tb, fa: target(ta), fb: target(tb) }; return sh;
    };
    const body = (p, u) => { gl.uniformMatrix3fv(u.uR, false, p.m); gl.uniform3fv(u.uT, p.t); gl.uniform3fv(u.uC, p.c); gl.uniform1f(u.uS, p.s); };

    // Репетиция: каждый слой один раз рисуем в точку, и видеокарта готовит всё заранее. Первый бросок не запнётся
    {
      const t = blank(8, 8), f = target(t); gl.viewport(0, 0, 1, 1); use(0, paint); use(1, crack); use(2, noise);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(shadow.p); shw.draw(); shp.forEach(m => m.draw()); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
      gl.useProgram(blur.p); quad.blur.draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
      gl.useProgram(soil.p); quad.ground.draw(); gl.enable(gl.DEPTH_TEST);
      gl.useProgram(main.p); gl.uniform1i(main.u.uCrack, 1); gl.uniform1i(main.u.uNoise, 2); whole.draw(); parts.forEach(m => m.draw());
      gl.useProgram(chip.p); gl.uniform1i(chip.u.uNoise, 2); chips.draw(1);
      gl.useProgram(dust.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(motes); gl.drawArrays(gl.POINTS, 0, 1); gl.bindVertexArray(null); gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      await idle(gl); if (gl.isContextLost()) return null;
    }

    return st => {
      const cw = canvas.width, ch = canvas.height, dark = st.dark;
      // тень
      if (dark < .995) {
        const S = shadowSize(W, H), u = P.shadow.u, held = st.fk >= 1, size = held ? st.fr * 2 : plate.s, floorZ = (held ? -.30 : -.13) * size;
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fa); gl.viewport(0, 0, S.w, S.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(P.shadow.p); gl.uniformMatrix4fv(u.uP, false, proj); gl.uniform3fv(u.uSun, sun); gl.uniform2f(u.uZ, floorZ, 1 / size);
        if (view.wholeOn) { body(plate, u); shw.draw(); }
        if (view.list) for (const i of view.list) if (pieces[i].on && !(held && pieces[i].t[2] < -size * .5)) { body(pieces[i], u); shp[i].draw(); }
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        gl.useProgram(P.blur.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.blur.u.uT, 0); for (let n = 0; n < 2; n++) {
          const k = view.soft * (n ? .55 : 1);
          gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.bindTexture(gl.TEXTURE_2D, S.a); gl.uniform2f(P.blur.u.uD, k / S.w, 0); quad.blur.draw();
          gl.bindFramebuffer(gl.FRAMEBUFFER, S.fa); gl.bindTexture(gl.TEXTURE_2D, S.b); gl.uniform2f(P.blur.u.uD, 0, k / S.h); quad.blur.draw();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (dark < .995) {
        const u = P.ground.u; gl.useProgram(P.ground.p); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sh.a); gl.uniform1i(u.uT, 0); gl.uniform1f(u.uDark, dark);
        const lift = max(0, plate.t[2]) / plate.s; gl.uniform4f(u.uDisc, plate.t[0], plate.t[1], plate.s * .9, plate.s * (.09 + lift * .3)); gl.uniform1f(u.uAo, view.wholeOn ? 1 / (1 + lift * 5) : view.near); gl.uniform2f(u.uPx, W, H); quad.ground.draw();
      }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const common = p => {
        const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uP, false, proj); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLight, light); gl.uniform3fv(u.uBounce, bounce); gl.uniform1f(u.uDark, dark); gl.uniform3fv(u.uGround, ground);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, paint); gl.uniform1i(u.uPaint, 0); return u;
      };
      const u = common(P.main), big = plate.s * surface.dpr;
      use(1, crack); gl.uniform1i(u.uCrack, 1); use(2, noise); gl.uniform1i(u.uNoise, 2);
      gl.uniform2f(u.uGrain, Math.log2(max(1, 1100 / big)), .015 + 14 / big);                     // какой слой мелкого шума брать и насколько мягок край скола
      if (view.wholeOn) { body(plate, u); gl.uniform4fv(u.uFront, front); gl.uniform1f(u.uChip, view.wholeChip); gl.uniform1f(u.uFog, 0); gl.uniform1f(u.uSoft, SOFT); gl.uniform1f(u.uFlash, 0); gl.uniform4f(u.uGlint, 0, 0, 0, 0); gl.uniform1f(u.uCross, view.cross); gl.uniform1f(u.uGap, view.gap); whole.draw(); }
      if (view.list) { gl.uniform4f(u.uFront, 0, 0, 9, view.hair); gl.uniform1f(u.uChip, view.chip); gl.uniform1f(u.uSoft, lerp(SOFT, 1, view.apart)); gl.uniform1f(u.uCross, 0); gl.uniform1f(u.uGap, 0); for (const i of view.list) if (pieces[i].on) { const p = pieces[i]; body(p, u); gl.uniform1f(u.uFog, p.fog); gl.uniform1f(u.uFlash, p.flash); gl.uniform4fv(u.uGlint, p.g); parts[i].draw(); } }
      if (view.chips) { const c = common(P.chip); gl.uniform1i(c.uNoise, 2); gl.uniformMatrix3fv(c.uR, false, view.from.m); gl.uniform3fv(c.uT, view.from.t); gl.uniform1f(c.uS, view.from.s); gl.uniform3fv(c.uImp, imp); gl.uniform4fv(c.uB, blastB); gl.uniform1f(c.uFog, view.fade); gl.uniform1f(c.uCap, W > 700 ? 15 : 11); chips.draw(CHIPS); }
      if (view.dust > .004) {
        const d = P.dust.u, f = view.from; gl.useProgram(P.dust.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.uniformMatrix4fv(d.uP, false, proj); gl.uniformMatrix3fv(d.uR, false, f.m); gl.uniform3fv(d.uT, f.t); gl.uniform3fv(d.uImp, imp); gl.uniform4fv(d.uB, view.ring ? ringB : blastB); gl.uniform1f(d.uS, f.s); gl.uniform1f(d.uEyeZ, D);
        gl.uniform4f(d.uK, st.t, view.dust, surface.dpr, view.ring ? 1 : 0); gl.uniform3f(d.uTone, .97, lerp(.70, .62, dark), lerp(.52, .42, dark)); gl.bindVertexArray(motes); gl.drawArrays(gl.POINTS, 0, DUST); gl.bindVertexArray(null); gl.depthMask(true);
      }
      return true;
    };
  }

  // Полёт осколка: B = [в стороны, к зрителю, вниз, поворот] в пикселях и радианах
  // aim: 0…1 насколько осколок уже тянется к своему месту над строкой или под ней
  function fly(p, i, base, b, wild = false, aim = 0) {
    const k = kick[i], wide = W > H ? min(wild ? 1.2 : 2.1, W / H * 1.25) : 1;                 // на широком экране разлёт шире, середина свободна для слов
    apply(v, base.m, p.c[0], p.c[1], p.c[2]);
    let veer = 0;
    if (aim > 0) {
      const l = hypot(v[0], v[1]), a = Math.atan2(v[0], v[1]), to = SLOT[slotOf(i)][0]; veer = to - a; veer -= Math.round(veer / TAU) * TAU; veer *= aim;
      v[0] = sin(a + veer) * l; v[1] = cos(a + veer) * l;
    }
    let dx = v[0] - imp[0], dy = v[1] - imp[1]; const l = hypot(dx, dy) || 1, f = 1 / max(l, .25); dx *= f; dy *= f;
    p.t[0] = base.t[0] + v[0] * base.s + dx * b[0] * k.lat * wide; p.t[1] = base.t[1] - v[1] * base.s - dy * b[0] * k.lat + b[2] * k.g; p.t[2] = base.t[2] + v[2] * base.s + b[1] * (wild ? k.far + .5 * exp(-l * 3) : k.z);
    qaxis(qa, -dy + k.ax, dx + k.ay, k.az, b[3] * k.w); qmul(p.q, qa, wild ? base.q : lean); p.z = wild ? 0 : plate.z - veer; p.s = base.s; p.fog = p.flash = p.g[3] = 0; p.on = p.t[2] < D * .94;
  }
  const place = (p, sx, sy, z) => { const k = (D - z) / D; p.t[0] = W / 2 + (sx - W / 2) * k; p.t[1] = H / 2 + (sy - H / 2) * k; p.t[2] = z; };
  // Осколок в руке: k = 0 впереди, следующие ждут справа на овале меандра, прошедшие уходят налево
  function stand(p, i, st) {
    const k = i - st.focus, a = abs(k), e = smooth(min(1, a)) ** 1.35, w = 1 - e, side = k < 0 ? -1 : 1, t = st.t, al = side * (.80 + .42 * (max(1, a) - 1));
    const R = st.fr * (i === 6 ? 1 + .17 * w : 1), small = min(st.rx, st.ry) * .40;
    let x = st.fx + sin(al) * st.rx * e, y = st.fy - cos(al) * st.ry * e, yaw = sin(t * .52 + i * 1.7) * .40 * e + side * e * .55, pitch = -.08 + sin(t * .38 + i * 2.3) * .16 * e, roll = side * e * .22;
    p.flash = p.g[3] = 0;
    if (w > 0) {                                                        // у каждого бога своё движение
      const since = came[i] ? t - came[i] : 0;
      if (i === 0) { yaw += w * sin(t * .5) * .26; pitch += w * sin(t * .41) * .10; const g = since % 3.6; p.g[0] = 1; p.g[1] = 0; p.g[2] = lerp(-.40, .46, g / 1.05); p.g[3] = came[i] && g < 1.05 ? .85 * w * sin(g / 1.05 * PI) ** .7 : 0; }          // блик по струнам
      else if (i === 1) { const s = sin(t * .92); roll -= w * s * .13; x += w * s * R * .11; y += w * (1 - s * s) * R * .05; yaw += w * sin(t * .46) * .22; }                    // качается, как на ветке
      else if (i === 2) { yaw += k * 1.5 * w; const g = since % 5.4, n = floor(since / 5.4) % 2 ? -1 : 1; roll += w * n * .27 * (smooth(seg(g, 1.3, 1.62)) - smooth(seg(g, 3, 3.4))); }       // сова смотрит прямо и наклоняет голову
      else if (i === 3) { yaw += w * sin(t * .44) * .78; pitch += w * .05 * sin(t * .3); }                                                                                       // медленный царский поворот
      else if (i === 4) {                                               // молния: белая вспышка по лаку и толчок
        const g = came[i] ? since % 4.6 : 9, j = exp(-g * 7) * w; p.flash = w * (exp(-g * 15) + .75 * exp(-max(0, g - .13) * 11) * (g > .13 ? 1 : 0)) * .95;
        x += j * sin(g * 71) * R * .05; y += j * cos(g * 57) * R * .055; roll += j * sin(g * 49) * .07; yaw += w * sin(t * .4) * .14;
      } else if (i === 5) { const s = t * 1.05; pitch += w * sin(s) * .36; roll += w * sin(s + 1.1) * .13; y += w * sin(s - .6) * R * .075; x += w * cos(s) * R * .05; yaw += w * sin(s * .5) * .2; }   // катит волной
      else { yaw += w * sin(t * .33) * .18; pitch += w * sin(t * .27) * .06; }                                                                                                     // Арес стоит ближе всех
    }
    const z = -D * 1.3 * e; place(p, x, y, z);
    qaxis(qa, 0, 1, 0, yaw); qaxis(qb, 1, 0, 0, pitch); qmul(p.q, qb, qa); p.z = i * STEP - roll;
    p.s = lerp(R * 2, small, e) * (D - z) / D; p.fog = smooth(e) * min(.90, .66 + .07 * (max(1, a) - 1)); p.on = true;
  }
  // Места вокруг строки: угол от верха по часовой, доля полуширины, доля высоты от строки к краю. Три сверху, четыре снизу
  const slotOf = i => ((i + shift) % 7 + 7) % 7;
  function orbit(p, i, st) {
    const n = slotOf(i), [, sx, q, up] = SLOT[n], z = -D * (.16 + .08 * sin(st.t * .3 + i * 2.4)), d = st.oh + 10 + st.or * .54, e = max(d, st.oh + st.or2 - st.or * .36);
    place(p, st.ox + sx * st.oa + sin(st.t * .4 + i * 2) * 4, st.oy + up * lerp(d, e, q) + up * (.5 + .5 * sin(st.t * .47 + i * 1.3)) * 8, z);
    qaxis(qa, 0, 1, 0, sin(st.t * .5 + i * 1.7) * .42); qaxis(qb, 1, 0, 0, sin(st.t * .41 + i * 2.3) * .30); qmul(p.q, qb, qa); p.z = i * STEP - sx * .30 + sin(st.t * .36 + i) * .05;
    p.s = st.or * (D - z) / D; p.fog = .06; p.flash = p.g[3] = 0; p.on = true;
  }
  // p идёт к позе q на долю k
  function toward(p, q, k, turns = 0) {
    if (k <= 0) return;
    p.z = lerp(p.z, q.z - turns * TAU, k);
    const f = p.q[0] * q.q[0] + p.q[1] * q.q[1] + p.q[2] * q.q[2] + p.q[3] * q.q[3] < 0 ? -1 : 1; let l = 0;
    for (let n = 0; n < 4; n++) { p.q[n] = lerp(p.q[n], q.q[n] * f, k); l += p.q[n] ** 2; } l = 1 / sqrt(l || 1); for (let n = 0; n < 4; n++) p.q[n] *= l;
    for (let n = 0; n < 3; n++) p.t[n] = lerp(p.t[n], q.t[n], k);
    p.s = lerp(p.s, q.s, k); p.fog = lerp(p.fog, q.fog, k); p.flash = q.flash * k; p.g.set(q.g); p.g[3] *= k; p.on = p.t[2] < D * .94 && p.fog < .985;
  }

  const pop = u => 1 - exp(-9 * u);
  function blast(b, u, r) { b[0] = r * (.30 * pop(u) + .62 * u); b[1] = D * (.20 * pop(u) + 1.0 * u ** 2.3); b[2] = r * .10 * u; b[3] = .34 * pop(u) + 1.25 * u; return b; }

  function draw(st) {
    const t = st.t || 0, dt = min(.05, st.dt || .016), dark = st.dark || 0, tilt = st.tilt || [0, 0], L = st.light || [0, 0];
    const s = last = { ...st, t, dark, burst: clamp(st.burst || 0), fk: clamp(st.fk || 0), join: clamp(st.join || 0), focus: st.focus || 0, orb: clamp(st.orb || 0), ox: st.ox ?? W / 2, oy: st.oy ?? H / 2, oa: st.oa || W * .4, oh: st.oh || H * .1, or2: st.or2 || H * .3, or: st.or || st.r * .7, rx: st.rx || W * .4, ry: st.ry || H * .3, fx: st.fx ?? W / 2, fy: st.fy ?? H * .4, fr: st.fr || st.r };
    if (adaptive && !st.rest) pace.frame(dt * 1000);
    // свет и земля
    light[0] = -.42 + L[0] * .5; light[1] = .62 - L[1] * .4; light[2] = .80;
    sun[0] = light[0] / light[2] * .6; sun[1] = light[1] / light[2] * .6;
    const day = 1 - dark; bounce[0] = lerp(.045, .62, day); bounce[1] = lerp(.016, .115, day); bounce[2] = lerp(.008, .032, day);
    ground[0] = lerp(226, 18, dark) / 255; ground[1] = lerp(86, 10, dark) / 255; ground[2] = lerp(43, 7, dark) / 255;
    // тарелка
    const ax = tilt[0], ay = tilt[1], lift = st.lift || 0;
    plate.s = st.r; plate.t[0] = st.x; plate.t[1] = st.y; plate.t[2] = lift * st.r;
    qaxis(qa, 1, 0, 0, -ax); qaxis(qb, 0, 1, 0, ay); qmul(lean, qa, qb); turn = plateTurn(s); plate.z = -turn; qaxis(qa, 0, 0, 1, plate.z); qmul(plate.q, lean, qa); qmat(plate.m, plate.q);
    imp.fill(0); front.fill(0); view.wholeOn = true; view.list = null; view.chips = false; view.dust = 0; view.ring = false; view.cross = 0; view.gap = 0; view.wholeChip = 0; view.chip = 1; view.hair = 1; view.from = plate; view.near = 0; view.apart = 0; view.fade = 0;
    view.soft = (.10 + max(0, plate.t[2]) / st.r * .10) * st.r * SH / max(W, H) / 2.4;

    if (s.join < 1) fresh = false;
    const joined = s.join > 0, seam = st.seam ?? .6;
    if (ev && ev.on) event(s, dt);
    else if (joined ? s.join < 1 : s.burst > .06 || s.fk > 0) {
      view.wholeOn = false; view.list = BIG;
      const u0 = seg(s.burst, .06, 1), uj = .5 * (1 - seg(s.join, 0, .94)), ud = joined ? uj : u0;
      for (let i = 0; i < 7; i++) {
        const p = pieces[i], q = rank[i]; came[i] = s.fk >= 1 && abs(i - s.focus) < .16 ? came[i] || t : 0;
        if (s.fk >= 1) { stand(p, i, s); wind[i] = Math.round((p.z - plate.z) / TAU); }
        else {
          fly(p, i, plate, blast(B, joined ? .5 * (1 - smooth(seg(s.join, q * .03, .74 + q * .04))) : u0, st.r), false, joined ? 0 : smooth(seg(u0, 0, .2)));
          if (!joined) { orbit(spare, i, s); if (s.orb <= 0) windO[i] = Math.round((spare.z - p.z) / TAU); else toward(p, spare, smooth(seg(s.orb, q * .05, .7 + q * .05)), windO[i]); }
          stand(spare, i, s); if (s.fk <= 0) wind[i] = Math.round((spare.z - p.z) / TAU);
          else if (abs(i - s.focus) < .5) { const k = seg(s.fk, .22, 1); toward(p, spare, smooth(k), wind[i]); p.s *= 1 - .30 * sin(k * PI); }     // первый бог выходит вперёд по оси
          else toward(p, spare, smooth(seg(s.fk, q * .04, .52 + q * .05)), wind[i]);                                                      // остальные раньше уходят на овал
        }
        qaxis(qa, 0, 0, 1, p.z); qmul(p.q, p.q, qa); qmat(p.m, p.q);
      }
      const calm = max(s.fk, .75 * s.orb);                               // после взрыва мелочь редеет
      blast(blastB, ud, st.r); view.chips = s.fk < .62; view.fade = smooth(seg(s.fk, 0, .6)); view.apart = smooth(seg(ud, 0, .16));
      view.dust = smooth(seg(ud, 0, .05)) * lerp(1, .45, seg(ud, .3, 1)) * (1 - .3 * calm);
      view.near = joined ? smooth(seg(s.join, .7, 1)) : 1 - seg(u0, 0, .1);
      if (joined) view.hair = lerp(1, seam, seg(s.join, .9, 1)); view.chip = joined ? 1 - seg(s.join, .90, .995) : lerp(.45, 1, seg(u0, 0, .06));
    } else if (joined) { front[2] = 9; front[3] = fresh ? 0 : seam; }
    else if (s.burst > 0) { front[2] = seg(s.burst, 0, .05) * 1.25; front[3] = view.gap = 1; view.wholeChip = seg(s.burst, .04, .06) * .45; }
    else if (s.tease > 0 && s.tease < 1.1) {                              // приглашение: одна трещинка от края вспыхнула и погасла
      const j = Math.floor(s.nth || 0) % 7, p = polar(theta(j, .97), .97); front[0] = p[0]; front[1] = p[1]; front[2] = .05 + .62 * (1 - exp(-s.tease * 13)); front[3] = 1.6 * (1 - smooth(seg(s.tease, .30, 1.1)));
    }
    surface.draw(s);
  }
  // Пока тарелка цела, она крутится; разбитая не крутится, иначе осколки поплывут через строку
  function plateTurn(s) {
    const spin = s.spin || 0; if (turn === null) spun = turn = spin;
    const hold = s.join > 0 ? 0 : s.fk > 0 ? 1 : smooth(seg(s.burst, .05, .18)), to = turn + (spin - spun) * (1 - hold); spun = spin;
    if (hold < .01 || !placed) { shift = Math.round(to / STEP); placed = true; }
    return to;
  }

  // Бросок по касанию и падение новой тарелки
  function event(s, dt) {
    if (s.rush) dt *= 4.6;                                                                     // человек уже листает: тарелка ложится сразу
    ev.t += dt; const r = s.r;
    if ((s.burst > .004 || s.fk > 0 || (s.join > 0 && s.join < 1)) ) { ev = null; draw({ ...s, dt: 0 }); return; }
    if (ev.kind === 'drop' && ev.breaks && ev.t >= LAND) { ev = { kind: 'smash', on: true, t: ev.t - LAND, s: 0, x: .22, y: -.30, base: pose() }; knock('break'); }
    const T = ev.t, once = (n, kind) => { if (!(ev.done >= n)) { ev.done = n; knock(kind); } };
    if (ev.kind === 'smash') {
      const crack = seg(T, 0, .11);
      apply(imp, plate.m, ev.x, ev.y, 0);
      if (T < .12) { front[0] = ev.x; front[1] = ev.y; front[2] = crack * 2.3; front[3] = 1; view.cross = view.gap = 1; view.wholeChip = .3 * crack; plate.t[2] -= sin(crack * PI) * r * .03; return; }
      const speed = lerp(1, .13, smooth(seg(T, .20, .36))) + 1.35 * smooth(seg(T, .92, 1.35)); ev.s += dt * speed;
      const q = ev.s, e = (1 - exp(-1.3 * q)) / 1.3;
      B[0] = r * 1.45 * e; B[1] = r * 1.9 * e; B[2] = r * 5.2 * q * q; B[3] = 2.9 * q;
      view.wholeOn = false;
      if (T < 2.3) { view.list = WILD; view.chips = true; view.apart = smooth(seg(q, 0, .16)); view.dust = seg(q, 0, .03) * (1 - seg(T, .5, 1.7)); for (const i of WILD) { const p = pieces[i]; fly(p, i, plate, B, true); p.on &&= p.t[1] < H + r * 1.2; qmat(p.m, p.q); } blastB.set(B); view.from = ev.base; ev.base.m.set(plate.m); ev.base.t.set(plate.t); ev.base.s = plate.s; }
      view.near = 1 - seg(q, 0, .1);
      if (T > 1.35) { view.wholeOn = true; fresh = true; fall(T - 1.35, r, s); if (T > 1.35 + LAND) once(1, 'land'); if (T > 3.2) ev = null; }
    } else { if (T < 0) { view.wholeOn = false; return; } fall(T, r, s); if (T > LAND) once(1, 'land'); if (T > 1.8) ev = null; }
  }
  // Тарелка падает сверху кадра на глину и ложится: сначала вес, потом короткое качание
  function fall(T, r, s) {
    const k = min(1, T / LAND), h = 1 - k * k, after = max(0, T - LAND), high = r * 1.5, y0 = H / 2 - H / 2 * (D - high) / D - r * 1.06;   // y0: ровно за верхним краем кадра
    plate.t[1] = s.y - h * max(r * .8, s.y - y0); plate.t[2] = h * high + (s.lift || 0) * r;
    const a = h * .85 + .085 * exp(-6.5 * after) * sin(after * 23), b = h * .25 - .06 * exp(-6 * after) * sin(after * 27);
    qaxis(qa, 1, 0, 0, a); qaxis(qb, 0, 1, 0, b); qmul(qc, qa, qb); qmul(qa, qc, plate.q); qaxis(qb, 0, 0, 1, h * 1.5); qmul(plate.q, qa, qb); qmat(plate.m, plate.q);
    view.soft = (.10 + max(0, plate.t[2]) / r * .12) * r * SH / max(W, H) / 2.4;
    if (after > 0 && after < .8) { view.ring = true; view.dust = (1 - after / .8) * .8; view.from = plate; const e = 1 - exp(-after * 5); ringB[0] = r * .42 * e; ringB[1] = r * .25 * e; }
  }

  // Луч из глаза через палец до плоскости тарелки
  function local(px, py) {
    if (!last) return null;
    const m = plate.m, zc = EDGE * .8, nx = m[6], ny = m[7], nz = m[8], ex = W / 2 - plate.t[0], ey = plate.t[1] - H / 2, ez = D - plate.t[2], dx = px - W / 2, dy = H / 2 - py, dz = -D;
    const dn = dx * nx + dy * ny + dz * nz; if (abs(dn) < 1e-4) return null;
    const k = (zc * plate.s - (ex * nx + ey * ny + ez * nz)) / dn, x = (ex + dx * k) / plate.s, y = (ey + dy * k) / plate.s, z = (ez + dz * k) / plate.s;
    return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z];
  }
  const free = () => last && last.burst < .02 && last.fk === 0 && (last.join === 0 || last.join > .97) && (!ev || ev.on && (ev.kind === 'smash' ? ev.t > 2.05 : ev.t > .7));
  function hit(px, py) { const p = free() && local(px, py); return !!p && hypot(p[0], p[1]) < 1.03; }

  const pace = pacer(!adaptive ? [1] : navigator.deviceMemory <= 4 ? [.82, .67] : [1, .82, .67], () => apply2());                // скромный телефон сразу начинает с чуть меньшей чёткости
  // Не больше четырёх миллионов точек. На обычном мониторе (одна точка на пиксель) сильно не мельчим: тонкие линии росписи поплывут
  function apply2() { const top = min(want[2], sqrt(4e6 / (want[0] * want[1]))); surface.size(want[0], want[1], max(top * pace.k, min(top, 1) * .8)); }

  let audio = null;
  return {
    get ready() { return surface.ready.then(() => surface.ok && !!surface.scene); },
    size(w, h, dpr) { want = [w, h, dpr]; W = w; H = h; D = hypot(w, h); proj = M4.screen(w, h, D); eye = new Float32Array([w / 2, h / 2, D]); apply2(); },
    draw, hit,
    smash(px, py) { if (!hit(px, py)) return false; const p = local(px, py); ev = { kind: 'smash', on: true, t: 0, s: 0, x: p[0], y: p[1], base: pose() }; knock('break'); return true; },
    drop(delay = 0, breaks = false) { ev = { kind: 'drop', on: true, t: -delay, breaks }; },
    get busy() { return !!ev; },
    get down() { return !ev || (ev.kind === 'drop' ? !ev.breaks && ev.t >= LAND : ev.t >= 1.35 + LAND); },
    stop() { ev = null; },                                              // прервать бросок
    crash() {
      try {
        audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
        const A = audio;
        const t0 = A.currentTime + .01, R = Math.random, out = A.createGain();
        out.gain.value = .58; out.connect(A.destination);
        const noise = A.createBuffer(1, A.sampleRate, A.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
        const hiss = (t, dur, gain, f, q = .8, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(out); s.start(t, R() * .4, dur + .02); };
        const ring = (t, f, dur, gain) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .0012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); };
        hiss(t0, .05, 1.5, 2600, .4); hiss(t0, .14, 1.5, 620, .6); hiss(t0 + .003, .34, .8, 5200, .5);           // удар
        [310, 545, 910, 1480, 2130, 2890, 3760, 4980, 6350].forEach((f, i) => ring(t0, f * (.97 + R() * .06), .05 + .09 * R() + (i < 2 ? .03 : 0), .17 / (1 + i * .3)));   // звон
        for (let i = 0; i < 13; i++) {                                                                              // осколки: каждый подпрыгивает всё чаще и тише
          let t = t0 + .07 + R() ** 1.3 * .42, step = .09 + R() * .13, v = .085 + R() * .075; const f = 2300 + R() ** 1.4 * 5200, k = 1.42 + R() * .3;
          for (let n = 0; n < 5 && v > .008; n++) { ring(t, f, .03 + R() * .05, v); ring(t, f * k, .02 + R() * .03, v * .6); hiss(t, .012, v * 1.5, f * 1.2, 1.2); t += step; step *= .6; v *= .52; }
        }
        for (let i = 0; i < 26; i++) hiss(t0 + .05 + R() ** 1.8 * 1.05, .008 + R() * .014, .05 * R(), 6500 + R() * 4500, 3);   // крошка
      } catch { /* звука может не быть */ }
    },
  };
}
