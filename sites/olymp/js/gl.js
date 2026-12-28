// Маленькая обёртка над WebGL2: без библиотек, чтобы первый экран открывался мгновенно.

export function getGL(canvas, opts = {}) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', ...opts });
  } catch { gl = null; }
  return gl && !byHand(gl) ? gl : null;
}
// Видеокарты нет, рисует процессор: анимация шла бы рывками. Тогда остаётся спокойная версия страницы.
function byHand(gl) {
  let name = String(gl.getParameter(gl.RENDERER));
  const info = /webkit/i.test(name) && gl.getExtension('WEBGL_debug_renderer_info');
  if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

// Все программы собираются разом и в стороне: страница в это время живёт, а мы заглядываем между кадрами, готово ли.
// list: [[вершины, точки], …]; ответ: [{ p, u, loc }, …]
export const soon = () => new Promise(ok => setTimeout(ok, 12));
export async function programs(gl, list) {
  const make = (p, type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
    gl.compileShader(s); gl.attachShader(p, s);
    return s;
  };
  const made = list.map(([vs, fs]) => { const p = gl.createProgram(), s = [make(p, gl.VERTEX_SHADER, vs), make(p, gl.FRAGMENT_SHADER, fs)]; gl.linkProgram(p); return { p, s }; });
  const side = gl.getExtension('KHR_parallel_shader_compile'), limit = performance.now() + 4000;     // дольше не ждём: спросим прямо
  if (side) while (!gl.isContextLost() && performance.now() < limit && !made.every(m => gl.getProgramParameter(m.p, side.COMPLETION_STATUS_KHR))) await soon();
  return made.map(({ p, s }) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(s.map(x => gl.getShaderInfoLog(x) || '').join('') + (gl.getProgramInfoLog(p) || ''));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, loc: name => gl.getAttribLocation(p, name) };
  });
}

// Ждём, пока видеокарта закончит всё, что ей уже поручили: анимация начнётся, когда она свободна
export async function idle(gl, most = 1500) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), limit = performance.now() + most; gl.flush();
  do await soon(); while (mark && !gl.isContextLost() && performance.now() < limit && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED);
  if (mark) gl.deleteSync(mark);
}

// attrs: { name: { data: Float32Array, size: 3, divisor?: 1, dynamic?: true } }, index?: Uint16Array | Uint32Array
export function mesh(gl, prog, attrs, index) {
  const vao = gl.createVertexArray(), buffers = {};
  gl.bindVertexArray(vao);
  for (const name in attrs) {
    const a = attrs[name], loc = prog.loc(name), b = gl.createBuffer();
    buffers[name] = b;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, a.data, a.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    if (loc < 0) continue;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, a.size, gl.FLOAT, false, 0, 0);
    if (a.divisor) gl.vertexAttribDivisor(loc, a.divisor);
  }
  let count = 0, type = 0;
  if (index) {
    const e = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    count = index.length; type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  } else { const k = Object.keys(attrs).find(k => !attrs[k].divisor); count = attrs[k].data.length / attrs[k].size; }
  gl.bindVertexArray(null);
  return {
    count, buffers,
    update(name, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); },
    draw(instances = 0) {
      gl.bindVertexArray(vao);
      if (index) instances ? gl.drawElementsInstanced(gl.TRIANGLES, count, type, 0, instances) : gl.drawElements(gl.TRIANGLES, count, type, 0);
      else instances ? gl.drawArraysInstanced(gl.TRIANGLES, 0, count, instances) : gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.bindVertexArray(null);
    },
  };
}

export function textureFrom(gl, source, { mip = true, wrap = 'CLAMP_TO_EDGE', srgb = false, flip = true } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) {
    gl.generateMipmap(gl.TEXTURE_2D);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  return t;
}

/* ---------- матрицы 4×4, по столбцам ---------- */
export const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), n = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]);
  },
  // Перспектива «как в CSS»: плоскость z=0 совпадает с экраном, 1 единица = 1 CSS-пиксель,
  // начало координат в левом верхнем углу, y вниз, z к зрителю. d: расстояние до камеры в пикселях.
  screen(w, h, d) {
    const near = d * .02, far = d * 6;
    const a = (far + near) / (near - far), b = 2 * far * near / (near - far);
    // x_clip = 2*(x-w/2)*d/(w*(d-z)), y_clip = -2*(y-h/2)*d/(h*(d-z))
    return new Float32Array([
      2 * d / w, 0, 0, 0,
      0, -2 * d / h, 0, 0,
      0, 0, a, -1,
      -d, d, -a * d + b, d,
    ]);
  },
  lookAt(e, c, up = [0, 1, 0]) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  },
  translate(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
  scale(x, y = x, z = x) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
  rotate(ax, ay, az) {
    const [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
    const X = new Float32Array([1, 0, 0, 0, 0, a, b, 0, 0, -b, a, 0, 0, 0, 0, 1]), Y = new Float32Array([c, 0, -d, 0, 0, 1, 0, 0, d, 0, c, 0, 0, 0, 0, 1]), Z = new Float32Array([e, f, 0, 0, -f, e, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return M4.mul(X, M4.mul(Y, Z));
  },
  invert(m) {
    const o = new Float32Array(16), b = [], a = m;
    b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6];
    b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d;
    o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d;
    o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d;
    o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d;
    return o;
  },
  apply(m, x, y, z) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
  },
};

// Следит за скоростью телефона: кадры идут долго, значит, рисуем мельче. steps: доли чёткости, от полной к самой мелкой.
// Дошли до самой мелкой, а легче не стало: пробуем полную ещё раз. Разницы нет (экран сам держит 30 кадров): остаёмся на полной
export function pacer(steps, apply) {
  let at = 0, skip = 12, count = 0, sum = 0, late = 0, first = 0, trial = 0, done = false;
  const floor = steps.length - 1, go = i => { at = i; skip = 12; apply(); };
  return {
    get k() { return steps[at]; },
    stop() { at = 0; done = true; },
    frame(ms) {
      if (done || !(ms >= 1 && ms <= 160)) return;
      if (skip) { skip--; return; }
      count++; sum += ms; if (ms > 21) late++;
      if (count < 30) return;
      const mean = sum / count, slow = mean > 22.5 && late > count * .4; count = sum = late = 0;
      if (trial) { done = true; if (mean > trial * 1.12) go(floor); return; }
      if (!slow) { first = 0; return; }                                // один рывок не в счёт: долгих кадров должно быть много
      if (at < floor) { first ||= mean; go(at + 1); return; }
      if (!first || mean < first * .88) { done = true; return; }       // стало легче, мельче уже некуда
      trial = mean; go(0);
    },
  };
}

// Сцена с потерей контекста: build(gl) вызывается заново после восстановления. ready: обещание, что сцена собрана.
export class Surface {
  constructor(canvas, build, opts) {
    this.canvas = canvas; this.build = build;
    this.gl = getGL(canvas, opts);
    this.ok = !!this.gl; this.w = this.h = 0; this.dpr = 1;
    if (!this.gl) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.scene = null; this.turn++; });
    canvas.addEventListener('webglcontextrestored', () => this.start());
    this.start();
  }
  start() {
    const turn = this.turn = (this.turn || 0) + 1;                 // пока собирали, контекст могли забрать снова: старую сборку бросаем
    this.scene = null;
    return this.ready = this.build(this.gl).then(scene => { if (turn === this.turn) this.scene = scene; }, e => { if (turn === this.turn) { console.warn(e); this.ok = false; } });
  }
  size(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.w = w; this.h = h; this.dpr = dpr;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
  }
  draw(state) {
    if (!this.scene || this.gl.isContextLost()) return null;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return this.scene(state, this);
  }
}
