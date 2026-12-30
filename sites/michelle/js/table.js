// Стол, на который падает свет: штукатурка, тени листвы, солнце из веток и тарелки. Всё считает видеокарта, библиотек нет.
// Координаты в точках страницы от левого верхнего угла окна.
import { programs, idle, Surface } from './gl.js';
import { picture } from './core.js';
import { RECTS } from './wood.js';

export const STICKS = 92, SEEN = 3, BITS = 24;                        // веток в кольце, тарелок на столе разом, кусочков еды в конструкторе

const LIGHT = `
uniform vec2 uView; uniform float uTable, uTime, uLeaf, uGlow; uniform vec4 uRing;      // кольцо: центр, радиус, радиус тарелки
uniform vec3 uAmb, uSun, uDir, uLamp; uniform vec4 uCalm; uniform float uHush;          // uDir: куда падает тень и какой она длины
uniform vec4 uPlate[${SEEN}]; uniform vec2 uLift[${SEEN}];                              // тарелка: x, y, радиус, видна; высота над столом
uniform sampler2D uNear, uFar;
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
float leaves(vec2 p) {
  float t = uTime, k = 1. / max(uView.y * 1.05, uView.x * .92);
  vec2 sway = vec2(sin(t * .55 + p.y * .0021) + .5 * sin(t * 1.27 + p.x * .003), cos(t * .47 + p.x * .0019) + .5 * cos(t * 1.13)) ;
  vec2 q = p + vec2(0., uTable * .9), run = uDir.xy * uDir.z;
  float a = texture(uNear, spin(q + sway * 7., -.16 + .012 * sin(t * .4)) * k + vec2(.05, .02) - run * .10).r;
  float b = texture(uFar, spin(q + sway.yx * 15., .5) * k * .82 + vec2(.31, .12) - run * .17).r;
  float calm = uHush * smoothstep(1., .35, length((p - uCalm.xy) / uCalm.zw));
  return mix(1., mix(a * smoothstep(-.12, .78, b), .93, calm), uLeaf);
}
float blocked(vec2 p, float own) {                                    // тень тарелок. own: высота точки, на которую падает свет
  float s = 0.;
  for (int i = 0; i < ${SEEN}; i++) {
    float h = uLift[i].x + .055 - own; if (uPlate[i].w <= 0. || h <= 0.) continue;
    float r = uPlate[i].z, soft = r * (.03 + h * .34);
    s = max(s, uPlate[i].w * (1. - smoothstep(-soft, soft, length(p - uPlate[i].xy - uDir.xy * uDir.z * h * r * 1.05) - r * .985)));
  }
  return s;
}
float under(vec2 p) {                                                 // мягкая тень прямо под краем тарелки
  float s = 0.;
  for (int i = 0; i < ${SEEN}; i++) { float r = uPlate[i].z, h = uLift[i].x, d = length(p - uPlate[i].xy) - r; s = max(s, uPlate[i].w * exp(-max(d, 0.) / (r * (.05 + h * .3))) * .42 / (1. + h * 7.)); }
  return s;
}
vec3 lamp(vec2 p) { float R = uRing.w, d = abs(length(p - uRing.xy) - uRing.z); return uGlow * uLamp * (.66 / (1. + pow(d / (.12 * R), 2.)) + .46 * exp(-d / (.5 * R))); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 film(vec3 c) { c = mix(c, 1. - exp(-(c - .72) / .28) * .28, step(.72, c)); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;

const FULL = 'const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.)); out vec2 vUv; void main() { vUv = P[gl_VertexID] * .5 + .5; gl_Position = vec4(P[gl_VertexID], 0., 1.); }';

const WALL = LIGHT + `
in vec2 vUv; out vec4 o; uniform sampler2D uPlaster, uShade; uniform vec3 uPaint;
float h(vec2 q) { return texture(uPlaster, q).r; }
void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uView, q = (p + vec2(0., uTable)) / 620.;
  float e = 1.6 / 620., c = h(q); vec2 g = vec2(h(q + vec2(e, 0.)) - c, h(q + vec2(0., e)) - c);
  vec2 sh = texture(uShade, vUv).rg;
  float lit = leaves(p) * (1. - blocked(p, 0.)) * (1. - .9 * sh.r), ao = (1. - under(p)) * (1. - .5 * sh.g);
  vec2 away = normalize(p - uRing.xy + .001);
  float rake = clamp(-dot(g, uDir.xy) * (3.4 + min(uDir.z, 1.6) * 1.1), -.22, .22), low = clamp(dot(g, away * sign(length(p - uRing.xy) - uRing.z)) * -5., -.3, .3);
  vec3 col = lin(uPaint) * (1. + (c - .5) * .10) * (uAmb * ao * (1. + rake * .15) + uSun * lit * (1. + rake) + lamp(p) * (1. + low) * mix(1., ao, .5) * (1. - .35 * sh.g));
  o = vec4(film(col), 1.);
}`;

const WOOD_V = `
layout(location = 0) in vec4 aRect; layout(location = 1) in vec4 aRay; layout(location = 2) in vec4 aKind;   // место на картинке; угол, наклон, сдвиг, размер; ряд, случай, отражение
uniform vec2 uView, uMove; uniform vec4 uRing; uniform float uCut, uGrow, uBump, uSunAt, uPush, uTouch, uWave, uTime, uPass;
out vec2 vUv, vAt; out vec4 vRay; out float vX, vBack;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);                    // x поперёк ветки, y вдоль: от кольца наружу
  float R = uRing.w, k = R * .98 / 508. * aRay.w, a = aRay.x, L = aRect.w * k;
  float turn = abs(mod(a - uSunAt + 3.14159, 6.28318) - 3.14159), reach = abs(mod(a - uPush + 3.14159, 6.28318) - 3.14159);
  float first = abs(mod(a - 3.14159 + 3.14159, 6.28318) - 3.14159) / 3.14159;                               // солнце встаёт слева, лучи расходятся в обе стороны
  float g = clamp(uGrow * 1.9 - first * .75 - aKind.y * .15, 0., 1.); g = 1. - pow(1. - g, 3.) * (1. + 2.2 * g);
  float out1 = R * (uBump * .15 * exp(-pow(turn / .36, 2.)) + uTouch * .10 * exp(-pow(reach / .22, 2.)) + .012 * sin(uTime * .8 + aKind.y * 40.)) + uWave * R * .07 * sin(a * 3. - uTime * 5.);
  L += out1; float r0 = uRing.z + R * (aRay.z - .055) - uCut * L - (1. - g) * (L * 1.06 + R * .1);
  float dir = a + aRay.y; vec2 u = vec2(cos(dir), sin(dir)), n = vec2(-u.y, u.x), base = uRing.xy + vec2(cos(a), sin(a)) * r0;
  vec2 p = base + u * (c.y * L) + n * ((c.x - .5) * aRect.z * k);
  vX = c.x * 2. - 1.; vBack = aKind.x; vAt = p; vRay = vec4(u, c.y * L / R, aKind.y); vUv = vec2(aRect.x + aRect.z * mix(c.x, 1. - c.x, aKind.z), aRect.y + aRect.w * (1. - c.y)) / 1024.;
  p += uMove; gl_Position = vec4(p / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const WOOD_F = LIGHT + `
in vec2 vUv, vAt; in vec4 vRay; in float vX, vBack; out vec4 o; uniform sampler2D uWood; uniform float uPass;
void main() {
  vec4 t = texture(uWood, vUv); float r = length(vAt - uRing.xy);
  float a = t.a * smoothstep(uRing.z - 2., uRing.z, r); if (a < .01) discard;
  if (uPass > .5) { o = vec4(uPass < 1.5 ? a : 0., uPass > 1.5 ? a : 0., 0., 1.); return; }
  float z = sqrt(max(0., 1. - vX * vX * .92)); vec2 side = vec2(-vRay.y, vRay.x) * vX;
  float face = clamp(z * .72 - dot(side, uDir.xy) * .62 * min(uDir.z, 1.6), 0., 1.3);
  float lit = leaves(vAt) * (1. - blocked(vAt, .05)), ao = mix(.5, 1., z) * mix(1., .58, vBack) * mix(.55, 1., smoothstep(0., .14, vRay.z)) * (1. - under(vAt) * .8);
  vec3 glow = uGlow * uLamp * (1.5 * exp(-vRay.z / .16) + .5 * exp(-vRay.z / .5)) * (.35 + .65 * z) * mix(1., .55, vBack);
  vec3 c = lin(t.rgb * 1.34) * (uAmb * ao * 1.05 + uSun * lit * face * 1.25 * mix(1., .55, vBack) + glow);
  o = vec4(film(c) * a, a);
}`;

const HOOP_V = 'uniform vec2 uView; uniform vec4 uRing; out vec2 vP; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = uRing.xy + c * uRing.z * 1.14; gl_Position = vec4(vP / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }';
const HOOP_F = LIGHT + `
in vec2 vP; out vec4 o; uniform float uGrow;
void main() {
  vec2 d = vP - uRing.xy; float r = length(d), R = uRing.w, w = R * .034, x = (r - uRing.z) / w; vec2 u = d / r;
  float on = clamp(uGrow * 5., 0., 1.), a = (1. - smoothstep(w - .8, w + .8, abs(r - uRing.z))) * on;
  float bend = clamp(x, -1., 1.), z = sqrt(1. - bend * bend * .8), lit = leaves(vP) * (1. - blocked(vP, .07));
  float at = atan(d.y, d.x), grain = .955 + .045 * sin(at * 190. + 2.2 * sin(at * 7.) + r * .5);
  vec3 c = lin(vec3(.86, .78, .66) * grain) * (uAmb * (.6 + .4 * z) + uSun * lit * clamp(z * .8 - dot(u, uDir.xy) * bend * .6, 0., 1.3) * 1.2);
  float tube = exp(-pow((r - uRing.z + w * .72) / (w * .5), 2.)), halo = exp(-abs(r - uRing.z + w * .5) / (R * .035));
  c += uGlow * vec3(1., .86, .62) * tube * 2.4; vec3 add = uGlow * uLamp * halo * .55 * on;
  o = vec4(film(c) * a + add * (1. - a * .4), a);
}`;

const DISH_V = 'uniform vec2 uView; uniform vec4 uDish; out vec2 vP, vQ; void main() { vQ = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 1.02; vP = uDish.xy + vQ * uDish.z; gl_Position = vec4(vP / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }';
const DISH_F = LIGHT + `
in vec2 vP, vQ; out vec4 o; uniform vec4 uDish; uniform float uTurn, uHigh; uniform sampler2D uFood;
void main() {
  float r = length(vQ), e = 1. / uDish.z, a = (1. - smoothstep(1. - e * 1.6, 1., r)) * uDish.w; if (a <= 0.) discard;
  vec2 q = spin(vQ, -uTurn); vec3 t = texture(uFood, q * .5 + .5).rgb;
  float lit = leaves(vP - uDir.xy * uDir.z * uDish.z * uHigh * .4) * (1. - blocked(vP, uHigh + .056));
  float rim = smoothstep(.93, .985, r) * (1. - smoothstep(.985, 1., r)), edge = -dot(vQ / max(r, .001), uDir.xy) * rim;
  vec3 c = lin(t) * (uAmb * 1.02 + uSun * lit * (1.04 + edge * .5) + lamp(vP) * (1.25 + .9 * (1. - r)));
  o = vec4(film(c) * a, a);
}`;

// Кусочек еды на пустой тарелке: сначала тень, потом сам кусочек
const BIT_V = 'uniform vec2 uView; uniform vec4 uBit, uCell; out vec2 vP, vUv; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), q = (c - .5) * uBit.z; float s = sin(uBit.w), k = cos(uBit.w); vP = uBit.xy + vec2(q.x * k - q.y * s, q.x * s + q.y * k); vUv = (uCell.xy + c) * uCell.zw; gl_Position = vec4(vP / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }';
const BIT_F = LIGHT + `
in vec2 vP, vUv; out vec4 o; uniform sampler2D uFood; uniform vec4 uCell; uniform float uSoft, uOn, uHigh;
void main() {
  if (uSoft > 0.) {
    float a = 0.; vec2 e = uCell.zw * .012 * uSoft; for (int i = 0; i < 9; i++) a += textureLod(uFood, vUv + vec2(i % 3 - 1, i / 3 - 1) * e, uSoft).a / 9.;
    o = vec4(0., 0., 0., a * uOn); return;
  }
  vec4 t = texture(uFood, vUv, -.4); float a = t.a * uOn; if (a < .004) discard;
  float lit = leaves(vP) * (1. - blocked(vP, uHigh + .07));
  o = vec4(film(lin(t.rgb) * (uAmb * 1.04 + uSun * lit * 1.08 + lamp(vP) * 1.2)) * a, a);
}`;

const BLUR_F = 'in vec2 vUv; out vec4 o; uniform sampler2D uShade; uniform vec2 uStep; void main() { vec2 s = vec2(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float f = float(i), k = exp(-f * f / 11.); s += texture(uShade, vUv + uStep * f).rg * k; w += k; } o = vec4(s / w, 0., 1.); }';

/* ---------- кольцо: какая ветка где стоит ---------- */
function rays() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const list = [], half = STICKS / 2;
  for (const back of [1, 0]) for (let i = 0; i < half; i++) {
    const r = RECTS[(i * 7 + (back ? 3 : 0) + (rnd() * 3 | 0)) % RECTS.length], a = (i + (back ? .5 : 0) + (rnd() - .5) * .34) / half * Math.PI * 2;
    list.push([...r, a, (rnd() - .5) * .10, (back ? .035 : 0) + (rnd() - .5) * .03, (back ? .94 : .9) + rnd() * .16, back, rnd(), rnd() < .5 ? 1 : 0, 0]);
  }
  return new Float32Array(list.flat());
}

export function createTable(canvas) {
  const food = {};                                                    // тарелки, которые уже приехали: имя -> текстура
  const build = async gl => {
    const [near, far, plaster, wood] = await Promise.all(['near', 'far', 'plaster', 'wood'].map(n => picture(n, true)));
    const P = await programs(gl, [[FULL, WALL], [WOOD_V, WOOD_F], [HOOP_V, HOOP_F], [DISH_V, DISH_F], [FULL, BLUR_F], [BIT_V, BIT_F]]);
    const [wall, stick, hoop, dish, blur, bit] = P;
    const tex = (img, wrap, mips = true) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
    };
    const T = { near: tex(near, gl.REPEAT), far: tex(far, gl.REPEAT), plaster: tex(plaster, gl.REPEAT), wood: tex(wood, gl.CLAMP_TO_EDGE) };
    for (const k in food) food[k].t = null;
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, rays(), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    const none = gl.createVertexArray(), shade = [0, 1].map(() => ({ t: gl.createTexture(), f: gl.createFramebuffer() })); let sw = 0, sh = 0;
    const fitShade = (w, h) => {
      if (sw === w && sh === h) return; sw = w; sh = h; gl.activeTexture(gl.TEXTURE7);
      for (const s of shade) {
        gl.bindTexture(gl.TEXTURE_2D, s.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0);
      }
    };
    const put = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    const plate = new Float32Array(SEEN * 4), lift = new Float32Array(SEEN * 2);
    await idle(gl);

    return (s, surf) => {
      const { w, h, dpr } = surf, W = canvas.width, H = canvas.height, R = s.ring;
      plate.fill(0); lift.fill(0);
      const list = s.plates.filter(p => p.on > .002 && food[p.name]).slice(0, SEEN).sort((a, b) => a.lift - b.lift);
      list.forEach((p, i) => { plate.set([p.x, p.y, p.r, p.on], i * 4); lift.set([p.lift, 0], i * 2); });
      const light = q => {
        const u = q.u; gl.useProgram(q.p);
        gl.uniform2f(u.uView, w, h); u.uTable && gl.uniform1f(u.uTable, s.table); u.uTime && gl.uniform1f(u.uTime, s.time % 1000);
        u.uLeaf && gl.uniform1f(u.uLeaf, s.leaf); u.uGlow && gl.uniform1f(u.uGlow, s.glow); u.uRing && gl.uniform4f(u.uRing, R.x, R.y, R.in, R.r);
        u.uAmb && gl.uniform3fv(u.uAmb, s.amb); u.uSun && gl.uniform3fv(u.uSun, s.sun); u.uDir && gl.uniform3f(u.uDir, s.dir[0], s.dir[1], s.len); u.uLamp && gl.uniform3fv(u.uLamp, s.lamp);
        u.uCalm && gl.uniform4f(u.uCalm, ...s.calm); u.uHush && gl.uniform1f(u.uHush, s.hush);
        u.uPlate && gl.uniform4fv(u.uPlate, plate); u.uLift && gl.uniform2fv(u.uLift, lift);
        u.uNear && gl.uniform1i(u.uNear, 0); u.uFar && gl.uniform1i(u.uFar, 1);
      };
      const ringSeen = R.grow > 0 && R.y > -R.r * 2.6 && R.y < h + R.r * 2.6;
      const sticks = (pass, mx, my) => {
        const u = stick.u; light(stick); gl.uniform2f(u.uMove, mx, my); gl.uniform1f(u.uPass, pass); gl.uniform1f(u.uGrow, R.grow); gl.uniform1f(u.uCut, R.cut || 0); gl.uniform1f(u.uBump, R.bump); gl.uniform1f(u.uSunAt, R.at);
        gl.uniform1f(u.uPush, R.push); gl.uniform1f(u.uTouch, R.touch); gl.uniform1f(u.uWave, R.wave); gl.uniform1i(u.uWood, 2);
        gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, STICKS); gl.bindVertexArray(none);
      };
      put(0, T.near); put(1, T.far); put(2, T.wood); put(3, T.plaster);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);

      /* тени веток: силуэты в маленькой картинке, потом размываем */
      const qw = Math.max(2, Math.round(w / 2.6)), qh = Math.max(2, Math.round(h / 2.6)); fitShade(qw, qh); put(4, null);
      gl.viewport(0, 0, qw, qh); gl.bindFramebuffer(gl.FRAMEBUFFER, shade[0].f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (ringSeen) {
        gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
        const far = R.r * .085 * s.len; sticks(1, s.dir[0] * far, s.dir[1] * far); sticks(2, 0, 0); gl.blendEquation(gl.FUNC_ADD);
        gl.disable(gl.BLEND); gl.useProgram(blur.p); gl.uniform1i(blur.u.uShade, 4); const b = R.r * .0062;
        gl.bindFramebuffer(gl.FRAMEBUFFER, shade[1].f); put(4, shade[0].t); gl.uniform2f(blur.u.uStep, b / w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shade[0].f); put(4, shade[1].t); gl.uniform2f(blur.u.uStep, 0, b / h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); put(4, shade[0].t);

      gl.disable(gl.BLEND); light(wall); gl.uniform1i(wall.u.uPlaster, 3); gl.uniform1i(wall.u.uShade, 4); gl.uniform3fv(wall.u.uPaint, s.paint); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (ringSeen) { sticks(0, 0, 0); light(hoop); gl.uniform1f(hoop.u.uGrow, R.grow); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      for (const p of list) {
        const f = food[p.name]; if (!f.t) f.t = tex(f.img, gl.CLAMP_TO_EDGE);
        light(dish); gl.uniform4f(dish.u.uDish, p.x, p.y, p.r, p.on); gl.uniform1f(dish.u.uTurn, p.turn); gl.uniform1f(dish.u.uHigh, p.lift); gl.uniform1i(dish.u.uFood, 5); put(5, f.t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      /* еда конструктора */
      const host = list.find(p => p.name.startsWith('empty')), tray = food.bits;
      if (host && tray && s.bits?.length) {
        tray.t ||= tex(tray.img, gl.CLAMP_TO_EDGE); light(bit); const u = bit.u, r = host.r; put(5, tray.t); gl.uniform1i(u.uFood, 5);
        const each = (b, soft, on, dx, dy) => {
          const z = b.size * r * (1 + b.lift * .5); gl.uniform4f(u.uCell, b.at[0], b.at[1], 1 / 6, 1 / 4); gl.uniform1f(u.uSoft, soft); gl.uniform1f(u.uOn, on); gl.uniform1f(u.uHigh, b.lift);
          gl.uniform4f(u.uBit, host.x + b.x * r + dx, host.y + b.y * r + dy, z, b.rot); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        for (const b of s.bits) {
          if (b.on < .01) continue; const h = .035 + b.lift * .9, far = h * r * Math.min(s.len, 1.8);
          if (b.lift < .5) each(b, 2.2, b.on * .34 * (1 - b.lift * 2), 0, r * .012);
          each(b, 2.4 + b.lift * 2.4, b.on * .36 / (1 + b.lift * 1.6), s.dir[0] * far, s.dir[1] * far); each(b, 0, b.on, 0, 0);
        }
      }
      return true;
    };
  };
  const surf = new Surface(canvas, build, { alpha: false, antialias: false, depth: false });
  return {
    get ok() { return surf.ok; }, get ready() { return surf.ready; }, surf,
    size: (w, h, dpr) => surf.size(w, h, dpr),
    draw: s => surf.draw(s),
    async serve(name, first) { if (!food[name]) { const img = await picture(name === 'bits' ? name : 'plate-' + name, first); food[name] ||= { img, t: null }; } return food[name]; },
    has: name => !!food[name],
  };
}
