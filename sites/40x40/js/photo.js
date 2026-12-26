// Вечерний город на фотографиях. Камера летит вглубь снимка по улице к дому с вывеской, свет зажигается и гаснет, идёт снег.
import { Surface, programs, pacer, mesh } from './gl.js';

/* Все места заданы в точках широкого снимка города, 2752 × 1536. Дом с крупного снимка стоит в нём в масштабе K, левый верхний угол в точке E */
const K = .219477, E = [1002, 443], G = [1377, 586], SIGN = [1709, 650], ROAD = [1380, 588];
const SETS = {                                                       // файл, где лежит относительно широкого снимка, размер; куда на экране ставить вывеску
  tall: { town: ['town-tall', 756, -668, 1240, 2204], home: ['house-tall', 1116, -1094, 1230, 2630], at: [.5, .57, .5, .66] },
  wide: { town: ['town-wide', 0, 0, 2752, 1536], home: ['house-wide', 0, 0, 2752, 1536], at: [.5, .39, .665, .42] },
};
/* Окна, откуда пишут друзья: середина и половина размера */
const FRIENDS = {
  tall: [[914, 674, 7, 7], [1595, 694, 5, 4.5], [1013, 702, 6, 5], [1852, 889, 6, 11], [914, 733, 7, 7], [1610, 665, 9, 3.5]],
  wide: [[788, 846, 4, 16], [2217, 602, 8, 28], [568.5, 922, 8, 23], [1852, 889, 6, 11], [886, 871, 3.5, 15], [2268, 602, 14, 22]],
};

/* Насколько близко точка снимка: 0 горы и небо, 1 дом 40×40, 10 у самых ног. По этой карте картинка становится объёмной */
const line = p => x => { let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const [a, b] = [p[i], p[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); };
const SKY = line([[0, 596], [320, 600], [395, 628], [985, 632], [1000, 606], [1215, 610], [1256, 604], [1259, 620], [1500, 617], [1503, 606], [1640, 626], [1832, 630], [2116, 640], [2119, 497], [2752, 368]]);
const LEFT = line([[0, 900], [560, 760], [926, 750]]), RIGHT = line([[1812, 758], [2117, 812], [2119, 497], [2752, 368]]);
function near(x, y) {
  x = Math.min(2752, Math.max(0, x)); if (y < SKY(x)) return .06;
  let d = Math.max(1, (y - ROAD[1]) / 120);
  if (x < 926 && y > LEFT(x)) d = Math.max(d, (ROAD[0] - x) / 138);
  else if (x > 1812 && y > RIGHT(x)) d = Math.max(d, (x - ROAD[0]) / 138);
  else if ((x > 395 && x < 988) || (x > 1020 && x < 1172 && y > 715) || (x > 1638 && x < 1834)) d = Math.max(d, 2.2);
  return d;
}
function relief([, dx, dy, w, h]) {                                  // сетка поверх снимка, с запасом по краям: там картинка отражается
  const xs = [-300], ys = [-260], p = [], idx = [], step = w > 2000 ? 24 : 20;
  for (let x = 0; x < w; x += step) xs.push(x); xs.push(w, w + 300);
  for (let y = 0; y < h; y += y + dy < 340 ? 160 : step) ys.push(y); ys.push(h, h + 160);
  for (const y of ys) for (const x of xs) p.push(x + dx, y + dy, near(x + dx, y + dy));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return [new Float32Array(p), new Uint16Array(idx)];
}

const HEAD = `const vec2 G=vec2(${G}.),E=vec2(${E}.),R=vec2(${ROAD}.); const float K=${K};
uniform vec4 u_view,u_cam,u_pic,u_lit; uniform vec3 u_amb; uniform float u_t,u_wave;
`;
/* Свет: что на снимке светится, то умеет гаснуть. h: точка в координатах крупного снимка дома */
const LIGHT = `
float inside(vec2 p, vec2 a, vec2 b, float s){ vec2 d=max(a-p,p-b); return 1.-smoothstep(0.,s,max(d.x,d.y)); }
vec3 light(vec3 c, vec3 rest, vec2 h, float gate, float extra, float on, float y){
  float L=max(max(smoothstep(.10,.32,c.r-c.b)*smoothstep(.36,.70,c.r),smoothstep(.80,.93,min(c.g,c.b)))*gate,extra), rim=length(max(max(vec2(1400.,600.)-h,h-vec2(2020.,705.)),0.)), glow=exp(-rim*rim/26000.);
  float S=inside(h,vec2(1282.,528.),vec2(2140.,768.),12.)*smoothstep(.80,.92,min(c.r,c.g)); L*=1.-inside(h,vec2(1282.,528.),vec2(2140.,800.),10.);
  vec3 off=rest, dim=c*u_amb;
  vec3 a=mix(dim,mix(off*u_amb,min(c*u_lit.z,1.),on),L);
  vec3 halo=(c-vec3(.30,.10,.05)*glow*smoothstep(.42,.86,c.r))*u_amb, dead=vec3(.40,.38,.46)*u_amb;
  vec3 s=mix(mix(a,halo,glow),dead,S), l=mix(mix(a,c*mix(u_amb,vec3(1.),.30),glow*.8),min(c*1.04,1.),S);
  a=mix(a,mix(s,l,u_lit.y),max(glow,S));
  float k=smoothstep(-520.,560.,y); vec3 g=mix(vec3(.52,.60,.66),vec3(.80,.60,.50),k); g=mix(g,vec3(.40,.35,.37),smoothstep(585.,760.,y));
  return mix(a,1.-(1.-a)*(1.-g),u_lit.w);
}
/* Погасший свет: в окне темно, а на месте фонарей, гирлянд и следов машин видно то, что вокруг */
vec3 rest(vec3 c, vec3 near_, float street, float road){ vec3 dark=c*vec3(.27,.29,.40)+vec3(.018,.016,.024); float l=dot(near_,vec3(.3,.5,.2)); return mix(dark,vec3(.98,.95,1.08)*min(l,mix(.46,.31,road)),street); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
`;
/* Город: каждая точка отъезжает от вывески тем быстрее, чем она ближе к нам */
const TOWN_VS = HEAD + `in vec3 a_pos; out vec2 v_p; out float v_d;
void main(){ float d=a_pos.z, w=1.-u_cam.x*d; vec2 q=a_pos.xy-G-u_cam.yz*(d-1.); v_p=a_pos.xy; v_d=d; gl_Position=vec4(u_view.z*w+u_view.x*q.x, u_view.w*w-u_view.y*q.y, w-.02*d, w); }`;
const TOWN_FS = HEAD + LIGHT + `in vec2 v_p; in float v_d; out vec4 o; uniform sampler2D u_town; uniform vec4 u_who[6]; uniform float u_say[6]; uniform float u_flow,u_mist,u_swap;
vec3 take(vec2 p){ return texture(u_town,(p-u_pic.xy)*u_pic.zw,-.6).rgb; }
vec3 at(vec2 p, float l){ return textureLod(u_town,(p-u_pic.xy)*u_pic.zw,l).rgb; }
void main(){
  float w=max(.02,1.-u_cam.x*v_d), b=clamp(u_cam.w*v_d/w,-.42,.42); vec2 r=v_p-R, px=fwidth(v_p); float l=log2(max(px.x,px.y)); vec3 c=take(v_p);
  if(abs(b)>.004){ float j=hash(gl_FragCoord.xy), n=clamp(floor(abs(b)*120.),3.,8.); for(float i=1.;i<=n;i++) c+=at(R+r*(1.-b*(i-j)/n),l+.4); c/=n+1.; }
  if(u_swap>.004&&v_d<.5){ float k=u_swap*inside(v_p,vec2(1272.,552.),vec2(1486.,640.),22.); if(k>.004){ float ay=min(v_p.y,594.); c=mix(c,mix(at(vec2(1232.,ay),l),at(vec2(1528.,ay),l),clamp((v_p.x-1232.)/296.,0.,1.)),k); } }
  if(u_mist>0.){ float y=v_p.y; vec3 air=mix(vec3(.13,.30,.55),vec3(.30,.45,.71),smoothstep(-668.,40.,y)); air=mix(air,vec3(.62,.53,.76),smoothstep(40.,470.,y)); air=mix(air,vec3(.53,.47,.65),smoothstep(480.,590.,y)); c=mix(c,air,u_mist*smoothstep(.6,.1,v_d)); }
  float road=step(1.02,v_d)*smoothstep(72.,60.,abs(r.x)/v_d)*step(706.,v_p.y), trail=road*max(smoothstep(.62,.84,c.r),smoothstep(.16,.40,c.r-c.g));
  float on=u_lit.x*smoothstep(u_wave,u_wave+.9,v_d); vec2 h=(v_p-E)/K;
  float s=fract(7./v_d+(r.x<0.?1.:-1.)*u_t*.42), run=smoothstep(0.,.22,s)*smoothstep(1.,.40,s); float street=smoothstep(136.,118.,abs(r.x)/v_d)*step(706.,v_p.y); on=max(on,street*(1.-road)*u_lit.w*.35);
  vec3 off=c; if(u_lit.x<.999||u_wave>-.9){ off=rest(c,at(v_p,5.5),street,road); if(road>.01) off=mix(off,at(vec2(R.x-6.+r.x*.26,v_p.y),l-.4)*vec3(1.02,1.,1.03)+.012,road); }
  vec3 lit=light(c,off,h,smoothstep(.3,.8,v_d),trail,on,v_p.y);
  lit*=mix(1.,.66+.62*run,trail*on*u_flow);
  for(int i=0;i<6;i++){ float k=u_say[i]; if(k>.003){ vec2 e=abs(v_p-u_who[i].xy), m=e/u_who[i].zw; float in_=smoothstep(1.12,.94,max(m.x,m.y)), n=length(e)/(u_who[i].z+u_who[i].w); lit+=vec3(1.,.70,.36)*k*(in_*.72+exp(-n*n*.55)*.34); } }
  o=vec4(lit,1.);
}`;
/* Дом вблизи: проступает на месте далёкого и постепенно занимает весь кадр */
const HOME_VS = HEAD + `in vec2 a_pos; out vec2 v_h; void main(){ v_h=u_pic.xy+a_pos*u_pic.zw; vec2 q=(E+K*v_h-G)/(1.-u_cam.x); gl_Position=vec4(u_view.z+u_view.x*q.x, u_view.w-u_view.y*q.y, 0., 1.); }`;
const HOME_FS = HEAD + LIGHT + `in vec2 v_h; out vec4 o; uniform sampler2D u_home; uniform vec4 u_open; uniform float u_all,u_yard,u_glyph;
float box(vec2 p, vec2 a, vec2 b){ vec2 d=abs(p-(a+b)*.5)-(b-a)*.5; return length(max(d,0.))+min(max(d.x,d.y),0.); }
void main(){
  vec2 t=(v_h-u_pic.xy)/u_pic.zw; float yard=u_yard, wall=box(v_h,vec2(1178.,814.),vec2(2266.,1160.+220.*yard)), d=min(wall,box(v_h,vec2(1400.,600.),vec2(2020.,760.)));
  vec2 e=min(t,1.-t)*u_pic.zw, px=fwidth(v_h); float l=log2(max(px.x,px.y)); vec3 c0=texture(u_home,t,-.6).rgb; float edge=smoothstep(0.,1.,min(e.x,e.y)/max(u_open.w,.5)), glyph=inside(v_h,vec2(1282.,528.),vec2(2140.,768.),6.)*smoothstep(.74,.90,min(c0.r,c0.g)), core=max(u_open.x*(1.-smoothstep(0.,14.+80.*yard,wall)),u_glyph*glyph)*smoothstep(0.,45.,min(e.x,e.y)+u_all*45.), a=max(core,max(u_open.y*(1.-smoothstep(0.,u_open.z,d)),u_all)*edge); vec3 far=textureLod(u_home,t,5.6).rgb; vec3 ray=vec3(.34,.19,.15)*smoothstep(.58,1.,min(far.r,far.g+.06))*inside(v_h,vec2(1300.,560.),vec2(2120.,740.),170.)*u_glyph*u_lit.y*(1.-u_lit.w)*(1.-a); if(a<.004&&ray.r<.004)discard;
  float b=clamp(u_cam.w/(1.-u_cam.x),-.3,.3); vec2 z=vec2(1709.,650.); vec3 c=c0;
  if(abs(b)>.004){ float j=hash(gl_FragCoord.xy), n=clamp(floor(abs(b)*120.),3.,7.); for(float i=1.;i<=n;i++) c+=textureLod(u_home,((z+(v_h-z)*(1.-b*(i-j)/n))-u_pic.xy)/u_pic.zw,l+.4).rgb; c/=n+1.; }
  float gate=max(smoothstep(790.,812.,v_h.y),step(v_h.x,1118.)*smoothstep(330.,380.,v_h.y));
  vec2 cell=floor(vec2((v_h.x-1178.)/183.,(v_h.y-820.)/118.)); float beat=1.+.07*sin(u_t*2.1+cell.x*2.7+cell.y*4.1)*sin(u_t*.7+cell.x*1.3)*inside(v_h,vec2(1190.,835.),vec2(2260.,1160.),6.)*smoothstep(.12,.3,c.r-c.b);
  float lane=smoothstep(1235.,1260.,v_h.y)*step(1330.,v_h.x)*step(v_h.x,2080.);
  vec3 off=c; if(u_lit.x<.999) off=rest(c,textureLod(u_home,t,6.).rgb,smoothstep(1185.,1215.,v_h.y)*step(600.,v_h.x),lane);
  vec3 lit=light(c,off,v_h,gate,lane*max(smoothstep(.62,.84,c.r),smoothstep(.16,.40,c.r-c.g)),u_lit.x,E.y+K*v_h.y);
  o=vec4(lit*beat*a+ray*u_amb,a);
}`;
/* Снег висит в воздухе по-настоящему, в глубину: на ходу он летит навстречу */
const SNOW_VS = `in vec2 a_pos; in vec4 i_a; uniform vec4 u_air; uniform vec2 u_px; uniform float u_t; out vec2 v_p; out float v_a;
void main(){ float z=mix(.09,1.,fract(i_a.z-u_air.x)); vec2 p=fract(vec2(i_a.x+u_t*.010+sin(u_t*.45+i_a.w*40.)*.010, i_a.y-u_t*(.030+.026*i_a.w)))*2.-1.; p=p*1.15/z+u_air.zw/z; v_p=a_pos;
  v_a=smoothstep(.09,.22,z)*(1.-smoothstep(.72,1.,z))*(.42+.5*z); vec2 px=p/u_px; float l=length(px), s=.0019+.0017*i_a.w; vec2 dir=l>.001?px/l:vec2(0.,1.), side=vec2(-dir.y,dir.x);
  px+=(side*a_pos.x+dir*a_pos.y)*s/z+dir*a_pos.y*min(l*abs(u_air.y)/z,.5); gl_Position=vec4(px*u_px,0.,1.); }`;
const SNOW_FS = `in vec2 v_p; in float v_a; out vec4 o; uniform vec4 u_tint; void main(){ float k=smoothstep(1.,.15,length(v_p))*v_a*u_tint.a; o=vec4(u_tint.rgb*k,k*.8); }`;

const QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), UNIT = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
async function photo(name) {                                         // AVIF легче, старым браузерам WebP
  for (const type of ['avif', 'webp']) { const i = new Image(); i.src = `img/${name}.${type}`; try { await i.decode(); return i; } catch { /* пробуем следующий */ } }
  throw new Error('нет снимка ' + name);
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createPhoto(canvas, { winter = 1 } = {}) {
  let W = 1, H = 1, DPR = 1, kind = innerWidth / innerHeight > .95 ? 'wide' : 'tall', cam = null, fit = null, load = null;
  const pace = pacer(navigator.deviceMemory <= 4 ? [.85, .65] : [1, .8, .65], () => sharp()), shots = {};
  const sharp = () => surface.size(W, H, Math.min(DPR, 2.5, Math.sqrt(3.6e6 / (W * H))) * pace.k);      // чётче самого снимка рисовать незачем
  const pick = (name) => shots[name] ||= photo(name).catch(e => { delete shots[name]; throw e; });
  const surface = new Surface(canvas, build, { alpha: false, antialias: false }); if (!surface.ok) return null;

  async function build(gl) {
    const want = kind, first = pick(SETS[want].town[0]), [town, home, snow] = await programs(gl, [[TOWN_VS, TOWN_FS], [HOME_VS, HOME_FS], [SNOW_VS, SNOW_FS]]), own = {};
    const grow = gl.getExtension('EXT_texture_filter_anisotropic');
    const texture = src => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      if (grow) gl.texParameterf(gl.TEXTURE_2D, grow.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
    };
    const card = mesh(gl, home, { a_pos: { data: UNIT, size: 2 } }), flakes = mesh(gl, snow, { a_pos: { data: QUAD, size: 2 }, i_a: { data: new Float32Array(1680).map((_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1), size: 4, divisor: 1 } });
    const put = async (k, part) => {                                 // снимок в видеопамять, один раз на положение экрана
      const o = own[k] ||= {}; if (o[part] || o['_' + part]) return; o['_' + part] = 1;
      try { const src = await pick(SETS[k][part][0]); if (gl.isContextLost()) return; if (part === 'town') { const [v, i] = relief(SETS[k].town); o.mesh = mesh(gl, town, { a_pos: { data: v, size: 3 } }, i); } o[part] = texture(src); }
      catch (e) { o['_' + part] = 0; console.warn(e); }
    };
    await first; await put(want, 'town'); if (!own[want].town && !gl.isContextLost()) throw new Error('нет снимка');
    load = part => put(kind, part);
    const common = (p, s, c, pic) => { const u = p.u; gl.useProgram(p.p); gl.uniform4fv(u.u_view, c.view); gl.uniform4f(u.u_cam, c.D, c.x, c.y, s.blur); gl.uniform4fv(u.u_pic, pic); gl.uniform4f(u.u_lit, s.lights, s.sign, s.gain, s.dawn); gl.uniform3fv(u.u_amb, s.amb); gl.uniform1f(u.u_t, s.t); gl.uniform1f(u.u_wave, s.wave); };
    return s => {
      const o = own[kind]?.town ? own[kind] : Object.values(own).find(v => v.town), k = Object.keys(own).find(n => own[n] === o), c = aim(s, k), full = c.z >= .999 && o.home;
      if (!own[kind]?.town) put(kind, 'town');
      gl.activeTexture(gl.TEXTURE0); gl.disable(gl.BLEND);
      if (!full) {
        gl.clearColor(.13, .17, .29, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        const [, dx, dy, w, h] = SETS[k].town; common(town, s, c, [dx, dy, 1 / w, 1 / h]); gl.bindTexture(gl.TEXTURE_2D, o.town); gl.uniform1f(town.u.u_flow, s.flow); gl.uniform1f(town.u.u_mist, ease(c.z, .50, .86)); gl.uniform1f(town.u.u_swap, o.home ? ease(c.z, .003, .03) : 0); gl.uniform4fv(town.u.u_who, new Float32Array(FRIENDS[k].flat())); gl.uniform1fv(town.u.u_say, s.say); o.mesh.draw(); gl.disable(gl.DEPTH_TEST);
      } else gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (o.home && c.z > .003) { const g = ease(c.z, .26, .74), sky = ease(c.z, .60, .95); common(home, s, c, SETS[k].home.slice(1)); gl.bindTexture(gl.TEXTURE_2D, o.home); gl.uniform4f(home.u.u_open, full ? 1 : ease(c.z, .08, .20), g, 170 + g * 420, full ? 0 : 420 * (1 - ease(c.z, .88, .999))); gl.uniform1f(home.u.u_all, full ? 1 : sky); gl.uniform1f(home.u.u_yard, ease(c.z, .14, .46)); gl.uniform1f(home.u.u_glyph, ease(c.z, .003, .03)); card.draw(); }
      if (winter && s.fall > .01) { const m = Math.min(W, H), u = snow.u; gl.useProgram(snow.p); gl.uniform4f(u.u_air, c.D * 1.1 + s.t * .006, s.blur * 1.4, -c.x * .004 + s.mx * .02, 0); gl.uniform2f(u.u_px, m / W, m / H); gl.uniform1f(u.u_t, s.t); const a = s.amb, l = .92; gl.uniform4f(u.u_tint, l * a[0] + .06, l * a[1] + .07, l * a[2] + .08, s.fall); flakes.draw(420); }
      return true;
    };
  }

  // Куда попадает снимок на экране: вывеска стоит на своём месте, всё остальное расходится от неё
  function place([, dx, dy, w, h], o, tx, ty, s0) { const s = Math.max(W / w, H / h) * s0; return { s, x: clamp(W * tx, W - (dx + w - o[0]) * s, (o[0] - dx) * s), y: clamp(H * ty, H - (dy + h - o[1]) * s, (o[1] - dy) * s) }; }
  function measure() { fit = {}; for (const k in SETS) { const { town, home, at } = SETS[k], a = place(town, G, at[0], H < 560 ? .47 : at[1], 1.02), b = place(home, SIGN, at[2], at[3], 1.0); fit[k] = { a, b, far: Math.log(b.s / (K * a.s)) }; } }
  function aim(s, k = kind) {
    const { a, b, far } = fit[k], z = Math.max(0, s.z), D = 1 - Math.exp(-z * far), m = ease(z, .04, .96), x = a.x + (b.x - a.x) * m, y = a.y + (b.y - a.y) * m;
    return cam = { z, D, x: s.x, y: s.y, sx: x, sy: y, s: a.s, view: [2 * a.s / W, 2 * a.s / H, 2 * x / W - 1, 1 - 2 * y / H], k };
  }

  return {
    get ready() { return surface.ready?.then(() => surface.ok); }, pace, surface,
    size(w, h, dpr) { W = w; H = h; DPR = dpr; kind = w / h > .95 ? 'wide' : 'tall'; measure(); sharp(); },
    more() { load?.('home'); },
    depth: z => 1 - Math.exp(-Math.max(0, z) * fit[kind].far),
    draw(s) { return surface.draw(s); },
    spot(i) { const f = FRIENDS[cam.k][i], d = near(f[0], f[1]), w = Math.max(.02, 1 - cam.D * d); return { x: cam.sx + cam.s * (f[0] - G[0] - cam.x * (d - 1)) / w, y: cam.sy + cam.s * (f[1] - f[3] - G[1] - cam.y * (d - 1)) / w }; },
  };
}
