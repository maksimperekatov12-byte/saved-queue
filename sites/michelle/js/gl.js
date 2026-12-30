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

// Ждём, пока видеокарта закончит всё, что ей уже поручили: анимация начнётся, когда она свободна
export async function idle(gl, most = 1500) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), limit = performance.now() + most; gl.flush();
  do await soon(); while (mark && !gl.isContextLost() && performance.now() < limit && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED);
  if (mark) gl.deleteSync(mark);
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
    return this.scene(state, this);
  }
}
