// Маленькая обёртка над WebGL2: без библиотек, чтобы первый экран открывался мгновенно.

function getGL(canvas, opts = {}) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', ...opts });
  } catch { gl = null; }
  return gl;
}

// Все программы собираются разом и в стороне: страница в это время живёт, а мы заглядываем между кадрами, готово ли.
// list: [[вершины, точки], …]; ответ: [{ p, u, loc }, …]
const soon = () => new Promise(ok => setTimeout(ok, 12));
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
