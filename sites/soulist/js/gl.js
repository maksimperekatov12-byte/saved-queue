// Маленькая обёртка над WebGL2: без библиотек, чтобы первый экран открывался мгновенно.

export function getGL(canvas, opts = {}) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', ...opts });
  } catch { gl = null; }
  return gl;
}

export function program(gl, vs, fs) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram(), v = make(gl.VERTEX_SHADER, vs), f = make(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error((gl.getShaderInfoLog(v) || '') + (gl.getShaderInfoLog(f) || '') + (gl.getProgramInfoLog(p) || ''));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u, loc: name => gl.getAttribLocation(p, name) };
}

// Сцена с потерей контекста: build(gl) вызывается заново после восстановления.
export class Surface {
  constructor(canvas, build, opts) {
    this.canvas = canvas; this.build = build;
    this.gl = getGL(canvas, opts);
    this.ok = !!this.gl; this.w = this.h = 0; this.dpr = 1;
    if (!this.gl) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.scene = null; });
    canvas.addEventListener('webglcontextrestored', () => { this.start(); });
    this.start();
  }
  start() { try { this.scene = this.build(this.gl); } catch (e) { console.warn(e); this.ok = false; this.scene = null; } }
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
