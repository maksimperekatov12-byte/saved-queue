// Вечерний город под горами: проспект, дома, окна, фонари, машины и дом 40×40 в конце. Город объёмный, а стены, асфальт, снег, деревья и горы взяты
// с реалистичных картинок (папка art/real). «Снимок» ниже: картинка города img/town-…, на первом экране она натянута прямо на дома.
import { Surface, programs, pacer, mesh, idle, M4 } from './gl.js';
import { plan, route, friends, scale, HOME, FRONT, END, CROSS, ALONG, FRONTS } from './town.js';
import { WALLS } from './walls.js';

export const MARK = { w: 2928, h: 724, d: 'M0 569H595V455H452L435 467H188L359 221V513L349 524V700H485V0H399ZM759 350Q759 296 770 251Q780 206 800 173Q819 141 846 123Q874 106 907 106Q942 106 969 123Q996 141 1015 173Q1035 206 1045 251Q1056 296 1056 350Q1056 404 1045 449Q1035 494 1015 527Q996 559 969 577Q942 594 907 594Q874 594 846 577Q819 559 800 527Q780 494 770 449Q759 404 759 350ZM629 350Q629 460 665 541Q700 622 762 667Q825 712 907 712Q991 712 1054 667Q1116 622 1151 541Q1185 460 1185 350Q1185 240 1151 159Q1116 78 1054 33Q991 -12 907 -12Q825 -12 762 33Q700 78 665 159Q629 240 629 350ZM1307 594 1473 423 1639 594 1717 516 1546 350 1717 184 1639 106 1473 277 1307 106 1229 184 1400 350 1229 516ZM1743 569H2338V455H2195L2178 467H1931L2102 221V513L2091 524V700H2228V0H2141ZM2502 350Q2502 296 2512 251Q2523 206 2542 173Q2562 141 2589 123Q2616 106 2650 106Q2684 106 2711 123Q2738 141 2758 173Q2777 206 2788 251Q2798 296 2798 350Q2798 404 2788 449Q2777 494 2758 527Q2738 559 2711 577Q2684 594 2650 594Q2616 594 2589 577Q2562 559 2542 527Q2523 494 2512 449Q2502 404 2502 350ZM2372 350Q2372 460 2407 541Q2442 622 2505 667Q2568 712 2650 712Q2734 712 2797 667Q2859 622 2893 541Q2928 460 2928 350Q2928 240 2893 159Q2859 78 2797 33Q2734 -12 2650 -12Q2568 -12 2505 33Q2442 78 2407 159Q2372 240 2372 350Z' };

/* ---------- свет по времени: время; свет на предметах; дымка; небо и его насыщенность; фонари, доля горящих окон, их сила, рассвет, бок от заката, звёзды, густота дымки ---------- */
const TIME = [
  [0, 1, 1, 1, .486, .478, .647, 1, 1, 1, 1, .8, .42, 1, 0, 1, 0, .0072],
  [1, .52, .62, .80, .305, .345, .50, .58, .66, .82, .88, 1, .46, 1.05, 0, .5, .35, .0060],
  [1.5, .52, .59, .77, .235, .27, .40, .47, .55, .72, .80, 1.05, .40, 1.08, 0, .4, .7, .0068],
  [2, .54, .60, .76, .195, .225, .345, .36, .43, .58, .74, 1.05, .26, 1.06, 0, .4, .8, .0072],
  [2.2, .45, .51, .69, .165, .19, .305, .30, .365, .51, .72, 1.05, .18, 1.06, 0, .4, 1, .0072],
  [2.6, .58, .61, .74, .36, .375, .48, .55, .60, .70, .85, .45, .12, 1, .35, .7, .3, .0075],
  [3, .96, .96, .98, .467, .459, .634, .96, .96, .98, 1, 0, .05, .9, 1, 1, 0, .0078],
];
export function moodAt(t) {
  let i = 0; while (i < TIME.length - 2 && t > TIME[i + 1][0]) i++;
  const a = TIME[i], b = TIME[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), v = a.map((x, j) => x + (b[j] - x) * k), [lamp, win, gain, dawn, side, star, thick] = v.slice(11), g = [.80, .60, .50];
  return { amb: v.slice(1, 4), sky: v.slice(7, 11), lamp, win, gain, dawn, side, star, thick, haze: v.slice(4, 7).map((c, j) => c + (1 - (1 - c) * (1 - g[j]) - c) * dawn) };
}

/* ---------- шейдеры ---------- */
const f1 = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
// Ближайшая из улиц по порядку от нас к горам: vec2(где она, её множитель)
const near = (l, v) => l.map(([z, k], i) => `${i < l.length - 1 ? `${v}>${f1((z + l[i + 1][0]) / 2)}?` : ''}vec2(${f1(z)},${f1(k)})`).join(':');
const HEAD = `
uniform mat4 u_vp; uniform vec3 u_eye,u_right,u_up,u_amb,u_haze; uniform vec4 u_lit,u_k,u_pic; uniform float u_t,u_wave,u_cars,u_px;      // u_lit: фонари, доля окон, их сила, рассвет; u_k: дымка, снимок, бок от заката, зима; u_px: точка экрана на расстоянии 1
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wave(vec3 w){return clamp((u_wave-(10.-w.z)-abs(w.x)*.35)*.22,0.,1.);}      // свет включается от нас к горам
float fogK(vec3 w){float d=distance(w,u_eye)*u_k.x;return (1.-exp(-d*sqrt(d)))*mix(1.,.74,clamp(w.y/7.,0.,1.));}
`;
const TAIL = `
uniform sampler2D u_town,u_map;
vec3 scr(vec3 a,vec3 b){return 1.-(1.-min(a,1.))*(1.-b);}
const vec3 TOWN=vec3(.075,.044,.022);                              // над городом в дымке стоит его собственный свет
vec3 done(vec3 c,vec3 w,float e){ c=mix(c,scr(c,vec3(.40,.35,.37)),u_lit.w*(1.-e)); float d=distance(w,u_eye); return mix(c,u_haze+TOWN*u_lit.x*smoothstep(20.,190.,d)*(1.-u_k.y),fogK(w)*(1.-.62*e)); }      // e: сам светится, дымка его гасит меньше
vec3 done(vec3 c,vec3 w){ return done(c,w,0.); }
vec4 around(vec2 p){ vec2 uv=(p-vec2(-100.,-190.))/vec2(200.,214.); return uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.?texture(u_map,uv):vec4(1.,0.,0.,1.); }      // тень у домов и свет фонарей
// Снимок города натянут на сам город: точка мира → точка снимка
vec2 spot(vec3 w){ vec3 d=w-vec3(0.,5.6,4.); float z=max(.3,-d.z); return vec2(1380.+2284.*d.x/z,588.-2284.*d.y/z); }
vec3 take(vec2 p,float l){ return texture(u_town,(p-u_pic.xy)*u_pic.zw,l).rgb; }
const vec4 BOX[${FRONTS.length}]=vec4[${FRONTS.length}](${FRONTS.map(b => `vec4(${b.slice(0, 4).map(f1).join()})`).join()}); const float TOP[${FRONTS.length}]=float[${FRONTS.length}](${FRONTS.map(b => f1(b[4])).join()});
bool hid(vec3 w){ vec3 e=vec3(0.,5.6,4.), d=w-e; d+=step(abs(d),vec3(1e-4))*2e-4; for(int i=0;i<${FRONTS.length};i++){ vec3 a=(vec3(BOX[i].x,0.,BOX[i].y)-e)/d, b=(vec3(BOX[i].z,TOP[i],BOX[i].w)-e)/d, n=min(a,b), f=max(a,b); float t=max(max(n.x,n.y),n.z); if(t<min(min(f.x,f.y),f.z)&&t>0.&&t<.985)return true; } return false; }      // на снимке эту точку закрывает дом
float trust(vec2 p,vec3 w){ vec2 q=(p-u_pic.xy)*u_pic.zw; vec2 e=min(q,1.-q); float k=u_k.y*smoothstep(-.035,-.005,min(e.x,e.y*.6+.004))*step(w.z,2.5); if(u_eye.y>5.75&&k>0.&&hid(w))k=0.; return k; }
// Что на снимке светится, то умеет гаснуть: в окне темно, а на месте следов от фар виден асфальт рядом
vec3 snap(vec2 p,vec3 w,float street,float road){
  vec3 c=take(p,-.6); float on=wave(w); vec2 r=p-vec2(1380.,588.);
  float L=max(max(smoothstep(.10,.32,c.r-c.b)*smoothstep(.36,.70,c.r),smoothstep(.80,.93,min(c.g,c.b))),road*max(smoothstep(.62,.84,c.r),smoothstep(.16,.40,c.r-c.g)));
  vec3 off=c; if(u_wave<900.){ vec3 dark=c*vec3(.27,.29,.40)+vec3(.018,.016,.024); float l=dot(take(p,5.5),vec3(.3,.5,.2)); off=mix(dark,vec3(.98,.95,1.08)*min(l,mix(.46,.31,road)),street); if(road>.01)off=mix(off,take(vec2(1374.+r.x*.26,p.y),0.)*vec3(1.02,1.,1.03)+.012,road); }
  float s=fract(.0657*(4.-w.z)+(r.x<0.?1.:-1.)*u_t*.42), run=smoothstep(0.,.22,s)*smoothstep(1.,.40,s); vec3 a=mix(c*u_amb,mix(off*u_amb,min(c*u_lit.z,1.),on),L); return a*mix(1.,.66+.62*run,road*L*on);
}
`;
/* Дома, надстройки на крышах и ряды балконов: ящики с картинкой. Стена: 0…3 с окнами, 4 штукатурка, 5…8 балкон со стены 0…3 */
const HOUSE_VS = HEAD + `
in vec3 a_pos,a_nrm; in vec4 i_a,i_b,i_c,i_d; const float PER[4]=float[4](${WALLS.map(w => f1(w.period))}), FLO[4]=float[4](${WALLS.map(w => f1(w.floors))});
out vec3 v_w,v_n; out vec2 v_uv; out vec4 v_f; flat out vec4 v_h; flat out float v_top;
void main(){
  vec3 p=vec3(i_a.x+a_pos.x*i_a.z,mix(i_b.y,i_b.x,a_pos.y),i_a.y+a_pos.z*i_a.w); v_w=p; v_n=a_nrm; bool fx=abs(a_nrm.x)>.5; float len=fx?i_a.w:i_a.z, kind=i_b.z, fl=i_c.x, end=i_c.y;
  float t=fx?(a_nrm.x>0.?.5-a_pos.z:.5+a_pos.z):(a_nrm.z>0.?.5+a_pos.x:.5-a_pos.x), layer=4., win=0.; vec2 uv=vec2(.03+.4*t,.3+.1*a_pos.y);      // t: слева направо, если смотреть снаружи
  if(kind>4.5){ vec3 to=end<.5?vec3(1.,0.,0.):end<1.5?vec3(-1.,0.,0.):vec3(0.,0.,1.); layer=kind-5.; uv.y=1.-p.y/i_b.w; if(dot(a_nrm,to)>.5){ uv.x=mix(i_d.x,i_d.y,t); win=1.; } else uv.x=mix(i_d.z,i_d.w,dot(a_pos,to)+.5); }
  else if(kind<3.5){ int k=int(kind+.5); if(end>8.5||(fx?i_a.w>=i_a.z:i_a.z>i_a.w)){ layer=kind; win=1.; uv=vec2(i_b.w+t*len/(PER[k]*fl),(i_b.x-p.y)/(FLO[k]*fl)); } else uv=vec2((end>.5?.5:0.)+.005+.49*t,(i_b.x-p.y)/i_b.x*(end>1.5?.62:1.)); }
  v_uv=uv; v_f=vec4((a_pos.x+.5)*i_a.z,(a_pos.z+.5)*i_a.w,i_a.z,i_a.w); v_h=vec4(layer,win,i_c.z,kind); v_top=i_b.x; gl_Position=u_vp*vec4(p,1.);
}`;
const HOUSE_FS = HEAD + TAIL + `
in vec3 v_w,v_n; in vec2 v_uv; in vec4 v_f; flat in vec4 v_h; flat in float v_top; out vec4 o; uniform mediump sampler2DArray u_wall,u_glow,u_id; uniform sampler2D u_snow;
void main(){
  vec3 c; float em=0., s=v_h.z, kind=v_h.w, tr=0.; vec2 q=vec2(0.); if(u_k.y>.001){ q=spot(v_w); tr=trust(q,v_w)*step(0.,dot(v_n,vec3(0.,5.6,4.)-v_w)); }      // чего со снимка не видно, то показываем своим
  if(tr>.996){ o=vec4(done(snap(q,v_w,0.,0.),v_w),1.); return; }
  if(v_n.y>.5){                                                     // крыша: снег, бортик, протоптанное
    vec2 e=min(v_f.xy,v_f.zw-v_f.xy); float edge=min(e.x,e.y), big=step(kind,3.5), rim=big*(1.-smoothstep(.05,.085,edge)), sh=mix(1.,smoothstep(.07,.30,edge),big);
    vec3 a=texture(u_snow,v_w.xz*.21+s*7.).rgb, b=texture(u_snow,v_w.zx*.057+s*3.).rgb; c=mix(a,vec3(.60,.585,.68),.45)*(.90+(b.g-.53)*1.5)*mix(vec3(.62,.65,.78),vec3(1.04,1.03,1.02),sh);
    c=mix(c,vec3(.36,.33,.36),big*smoothstep(.60,.64,b.r+(a.r-.55)*.6)*.30*sh); float lip=big*smoothstep(.045,.062,edge)*(1.-smoothstep(.075,.10,edge)); c=mix(c,vec3(.68,.67,.76),rim*.8); c=mix(c,vec3(.25,.23,.27),lip*.55*(1.-smoothstep(30.,70.,distance(v_w,u_eye)))); c*=u_amb*1.02;
  } else {
    vec3 t=texture(u_wall,vec3(v_uv,v_h.x)).rgb*mix(vec3(1.),vec3(.93,.98,1.06)*(.88+.26*s),.55); float y=v_w.y, up=wave(v_w); vec4 m=around(v_w.xz+v_n.xz*.55);
    vec3 side=v_n.x>.5?vec3(.90,.84,.88):v_n.x<-.5?vec3(.60,.63,.75):vec3(.88,.85,.90); side=mix(vec3(.76,.76,.84),side,u_k.z); if(u_lit.w>0.)side=mix(side,v_n.x>.5?vec3(1.06,.98,.90):v_n.x<-.5?vec3(.74,.77,.88):vec3(.90,.89,.93),u_lit.w);
    c=t*side*u_amb*mix(.62,1.,smoothstep(-.1,1.5,y))*(kind>4.5?1.07:1.);
    c=scr(c,t*vec3(1.,.66,.36)*u_lit.x*up*m.g*exp(-y*.85)*1.25);
    if(v_h.y>.5){ vec4 g=texture(u_glow,vec3(v_uv,v_h.x));
      if(g.a>.012){ vec3 id=texture(u_id,vec3(v_uv,v_h.x)).rgb; float n=floor(id.r*255.+.5)+floor(v_uv.x)*41., r=h21(vec2(n,s*917.)), hue=h21(vec2(n*1.7,s*311.)), l=h21(vec2(n*3.1,s*71.)), far=smoothstep(.016,.045,fwidth(v_uv.x));
        float on=mix(step(r,u_lit.y),u_lit.y,far)*clamp(up*1.6-l*.6,0.,1.); vec3 warm=hue<.90?mix(vec3(1.04,.98,.86),vec3(1.05,.80,.52),hue/.9):vec3(.82,.92,1.02); vec3 lit=g.rgb/g.a*warm*(.62+.52*l); lit=mix(lit,t*vec3(2.05,1.42,.78)*(.72+.6*l)+vec3(.13,.06,.01),step(.5,id.b)*(1.-far)); em=g.a*on; c=mix(c,min(lit*u_lit.z,1.),em); } }
  }
  if(tr>.002)c=mix(c,snap(q,v_w,0.,0.),tr);
  o=vec4(done(c,v_w,em*(1.-tr)),1.);
}`;
const GROUND_VS = HEAD + `in vec2 a_pos; out vec3 v_w; void main(){ v_w=vec3(a_pos.x,0.,a_pos.y); gl_Position=u_vp*vec4(v_w,1.); }`;
const GROUND_FS = HEAD + TAIL + `
in vec3 v_w; out vec4 o; uniform sampler2D u_ave,u_snow,u_plaza,u_path; uniform float u_home,u_flow;
float sc(float z){ return 1.-.43*clamp((-z-25.)/60.,0.,1.); }
float fold(float d){ return d<14.8?d:6.8+abs(mod(d-14.8,16.)-8.); }
uniform float u_soft;
vec3 strip(vec2 q,vec2 dx,vec2 dy,float gray,float soft){ vec2 uv=vec2(q.x/7.5+.5,q.y/15.); vec3 c=textureGrad(u_ave,uv,dx,dy).rgb; float k=min(1.,u_soft*soft); if(k>.01)c=mix(c,textureLod(u_ave,uv,4.6).rgb,k); return mix(c,dot(c,vec3(.34,.46,.20))*vec3(.98,.99,1.10),gray); }      // полоса проспекта: поперёк от середины, вдоль от середины перекрёстка
void main(){
  vec2 p=v_w.xz, dx=dFdx(p), dy=dFdy(p); float S=sc(p.y), X=abs(p.x), d=distance(v_w,u_eye), up=wave(v_w); vec4 m=around(p);
  vec2 g=vec2(0.); float tr=0., street=0., road=0.; if(u_k.y>.001){ g=spot(v_w); tr=trust(g,v_w); street=smoothstep(6.3,5.4,X); road=smoothstep(3.36,2.8,X); if(tr>.996){ o=vec4(done(snap(g,v_w,street,road),v_w),1.); return; } }
  float q=X/S; bool mid=q<3.40&&p.y>${f1(END)}; vec3 c=vec3(0.); vec2 k=1./vec2(7.5,15.);
  if(!mid){                                                        // посередине проспекта снега и дворов нет, и считать их незачем
  float L=.5*log2(max(dot(dx,dx),dot(dy,dy)))+log2(float(textureSize(u_snow,0).x)); vec3 s1=textureLod(u_snow,p*.19,max(0.,L-3.1)).rgb, s2=textureLod(u_snow,mat2(.8,.6,-.6,.8)*p*.061,max(0.,L-4.5)).rgb, snow=s1*mix(.80,1.22,s2.g*s2.g*1.75);
  float path=0.; vec2 pu=(p-vec2(-60.,-134.))/vec2(120.,148.); if(pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.)path=textureLod(u_path,pu,max(0.,L-6.9)).r; float worn=smoothstep(.36,.62,path+(s2.r-.545)*1.6+(s1.r-.545)*.9);
  c=mix(snow,mix(vec3(.265,.245,.285),vec3(.42,.395,.47),clamp((s1.g-.525)*4.+.45,0.,1.)),worn*.66);
  vec2 r=${near(CROSS.concat(END).map(z => [z, 1.81 / scale(z)]), 'p.y')}, l=vec2((p.y-r.x)*r.y,(X-(X<${f1((ALONG[0] + ALONG[1]) / 2)}?${f1(ALONG[0])}:X<${f1((ALONG[1] + ALONG[2]) / 2)}?${f1(ALONG[1])}:${f1(ALONG[2])}))*1.9);      // x: поперёк ближайшей улицы, y: поперёк ближайшей продольной
  if(abs(l.x)<3.75){ float Q=r.y/1.81; c=mix(c,strip(vec2(l.x,6.8+abs(mod(X*Q,16.)-8.)),dx.yx*k*vec2(1.81,1.)*Q,dy.yx*k*vec2(1.81,1.)*Q,.72,1.7),smoothstep(3.7,3.2,abs(l.x))); }
  if(abs(l.y)<3.75&&p.y>-212.)c=mix(c,strip(vec2(l.y,6.8+abs(mod(p.y,16.)-8.)),dx*k*vec2(1.9,1.),dy*k*vec2(1.9,1.),.72,1.7),smoothstep(3.7,3.2,abs(l.y)));
  }
  if(q<3.75&&p.y>${f1(END)}){ float a=min(min(abs(p.y-(${f1(CROSS[0])})),abs(p.y-(${f1(CROSS[1])}))),min(abs(p.y-(${f1(CROSS[2])})),abs(p.y-(${f1(END)}))))/S; c=mix(c,strip(vec2(p.x/S,fold(a)),dx*k/S,dy*k/S,.42,1.),smoothstep(3.72,3.40,q)); }
  float yard=smoothstep(-91.0,-91.35,p.y)*step(-97.6,p.y)*smoothstep(6.9,5.6,X); if(yard>0.){ vec3 t=textureGrad(u_plaza,vec2(clamp((p.x+6.4)/12.8,.004,.996),(p.y+97.45)/6.4),dx/vec2(12.8,6.4),dy/vec2(12.8,6.4)).rgb; c=mix(c,mix(dot(t,vec3(.3,.5,.2))*vec3(.80,.79,.96),t*vec3(.96,.93,.98),clamp(u_home*1.1,0.,1.)),yard); }
  if(d<8.)c*=1.+(h21(floor(p*46.))-.5)*.16*(1.-smoothstep(2.5,8.,d));
  vec3 t=c; c*=u_amb*mix(vec3(.46,.48,.60),vec3(1.),m.r);
  float w=u_lit.x*up*(m.g*1.10+(p.y>-88.?exp(-pow((q-3.25)*1.1,2.))*.20+.07*step(q,3.3):0.)); c*=mix(vec3(1.),vec3(1.,.90,.78),min(w,1.)); c=scr(c,min(t*1.50+.08,1.)*vec3(1.,.735,.43)*w);
  if(u_flow>.01&&q<3.2&&p.y>-89.){                                 // следы фар, как на снимке с выдержкой: к нам золотые, от нас красные
    float a=p.x/S, e=length(vec2(dx.x,dy.x))/S, w=max(.042,e*.85), g=0.; bool to=a<0.; vec4 at=to?vec4(1.50,1.78,2.16,2.42):vec4(1.44,1.68,2.10,2.32); for(int i=0;i<4;i++){ float v=(abs(a)-at[i])/w; g+=exp(-v*v)*(i<2?1.:.6); } g*=.042/w;
    float s=fract(.0657*(4.-p.y)+(to?1.:-1.)*u_t*.42), run=.42+.58*smoothstep(0.,.22,s)*smoothstep(1.,.40,s); c=scr(c,min((to?vec3(1.,.80,.46):vec3(1.,.13,.07))*g*run*u_flow*u_lit.x*up,1.)); }
  vec2 h=vec2(max(X-${f1(HOME.w / 2 - .6)},0.),p.y+${f1(-FRONT)}); if(h.y>0.)c=scr(c,t*vec3(1.,.62,.32)*u_home*(1.-u_lit.w)*(exp(-(h.x*h.x*.22+h.y*h.y*.055))*.50+exp(-(p.x*p.x*.5+h.y*h.y*.10))*.62));
  if(tr>.002)c=mix(c,snap(g,v_w,street,road),tr);
  o=vec4(done(c,v_w),1.);
}`;
const TREE_VS = HEAD + `
in vec2 a_pos; in vec4 i_a; out vec3 v_w; out vec2 v_uv; flat out vec3 v_s;
void main(){ float s=i_a.w, k=floor(fract(s*7.31)*4.); vec3 up=normalize(mix(vec3(0.,1.,0.),u_up,.30)), foot=vec3(i_a.x,0.,i_a.y), w=foot+u_right*a_pos.x*i_a.z*.375*(fract(s*3.7)>.5?-1.:1.)+up*a_pos.y*i_a.z; w.x+=sin(u_t*.6+s*40.+w.z)*.008*a_pos.y; v_w=w; v_s=vec3(s,i_a.x,i_a.y); v_uv=vec2((k+a_pos.x*.496+.5)*.25,1.-a_pos.y); gl_Position=u_vp*vec4(w,1.); }`;
const TREE_FS = HEAD + TAIL + `
in vec3 v_w; in vec2 v_uv; flat in vec3 v_s; out vec4 o; uniform sampler2D u_tree; uniform float u_fest;
void main(){
  vec4 t=texture(u_tree,v_uv,-.5); if(t.a<.02)discard; float y=1.-v_uv.y, up=wave(v_w), show=1.-u_k.y; vec3 a=t.rgb/max(t.a,.02); vec4 m=around(v_s.yz);
  vec3 c=a*u_amb*mix(vec3(.70,.70,.82),vec3(.95,.93,1.0),y)*(.86+.24*fract(v_s.x*5.3)); if(u_lit.w>0.)c=mix(c,a*vec3(1.02,.98,.95),u_lit.w*.6);
  float w=u_lit.x*up*m.g*mix(1.05,.26,smoothstep(.1,.8,y)); c*=mix(vec3(1.),vec3(1.,.93,.72),min(w,1.)); c=scr(c,a*vec3(1.,.74,.38)*w); float gold=u_fest*smoothstep(5.2,4.6,abs(v_s.y))*min(1.,u_lit.x)*up; float l=dot(c,vec3(.3,.5,.2)); c=mix(c,l*vec3(1.08,.89,.70),gold*(.22+.48*smoothstep(1.,.40,y))); c=scr(c,a*vec3(1.,.66,.28)*gold*.26*smoothstep(.12,.45,y));
  o=vec4(done(c,v_w)*t.a,t.a)*show;
}`;
/* Столбы, машины под снегом */
const POST_VS = HEAD + `in vec3 a_pos,a_nrm; in vec4 i_a,i_b; out vec3 v_w,v_n; flat out float v_k; void main(){ vec3 p=a_pos; float h=i_a.w, S=h/1.95, tip=step(1.5,p.y); p.xz*=S; p.y=min(p.y,1.)*h+(p.y>1.?(p.y>1.5?p.y-2.:p.y-1.)*S:0.); if(i_b.y==0.&&a_pos.y>1.)p=vec3(0.,h,0.); p.x*=i_b.y==0.?1.:i_b.y; vec3 w=vec3(i_a.x,0.,i_a.z)+p; v_w=w; v_n=vec3(a_nrm.x*(i_b.y==0.?1.:i_b.y),a_nrm.yz); v_k=tip; gl_Position=u_vp*vec4(w,1.); }`;
const POST_FS = HEAD + TAIL + `in vec3 v_w,v_n; flat in float v_k; out vec4 o; void main(){ vec3 a=mix(vec3(.30,.28,.32),vec3(.62,.60,.70),step(.5,v_n.y)); vec4 m=around(v_w.xz); vec3 c=a*u_amb*(.72+.28*v_n.z)+a*vec3(1.,.70,.40)*u_lit.x*wave(v_w)*(.10+.6*m.g*exp(-v_w.y*.6)); float e=v_k*step(v_n.y,.5)*min(1.,u_lit.x)*wave(v_w); c=mix(c,vec3(1.,.92,.74),e); o=vec4(done(c,v_w,e),1.-u_k.y); }`;
const CAR_MOVE = `
in vec4 i_a; in vec3 i_b;
float sq(float z){ return 1.-.43*clamp((-z-25.)/60.,0.,1.); }
float seen(){ return abs(i_a.x)<1.&&i_a.w!=0.&&fract(i_b.z*7.13)>u_cars?0.:1.; }     // на нашем проспекте машин к ночи всё меньше
vec4 ride(float back){ float q=fract(i_b.z+u_t*i_b.y/i_b.x), go=max(0.,q*i_b.x-back), z=i_a.y+i_a.w*go; float x=i_a.x+i_a.z*go; if(abs(i_a.x)<1.&&i_a.w!=0.)x*=2.9*sq(z); return vec4(x,z,q,sq(z)); }`;
const BODY_VS = HEAD + `in vec3 a_pos,a_nrm;` + CAR_MOVE + ` uniform float u_still; in vec4 i_p; out vec3 v_w,v_n,v_o; flat out vec2 v_s;
void main(){ vec4 r=ride(0.); vec2 d=i_a.zw; float s=seen()*smoothstep(0.,.012,r.z)*(1.-smoothstep(.988,1.,r.z))*smoothstep(3.4,6.5,distance(u_eye.xz,r.xy)), id=i_b.z; if(u_still>.5){ r=vec4(i_a.xy,0.,i_b.y); s=1.; d=vec2(i_a.z*cos(i_b.x)-i_a.w*sin(i_b.x),i_a.w*cos(i_b.x)+i_a.z*sin(i_b.x)); } vec3 p=a_pos*s*r.w; vec3 w=vec3(r.x+d.x*p.z-d.y*p.x,p.y,r.y+d.y*p.z+d.x*p.x); v_w=w; v_o=a_pos; v_n=vec3(d.x*a_nrm.z-d.y*a_nrm.x,a_nrm.y,d.y*a_nrm.z+d.x*a_nrm.x); v_s=vec2(id,u_still); gl_Position=u_vp*vec4(w,1.); }`;
const BODY_FS = HEAD + TAIL + `in vec3 v_w,v_n,v_o; flat in vec2 v_s; out vec4 o;
void main(){ float s=fract(v_s.x*13.7), up=wave(v_w); vec3 a=s<.3?vec3(.50,.50,.56):s<.5?vec3(.24,.24,.29):s<.68?vec3(.30,.31,.36):s<.82?vec3(.36,.13,.13):s<.92?vec3(.21,.27,.41):vec3(.48,.42,.36), e=vec3(0.); vec4 m=around(v_w.xz);
  bool wheel=abs(v_o.x)>.0985, glass=!wheel&&v_o.y>.1215&&v_n.y<.93; if(wheel)a=vec3(.07,.07,.08); else if(glass)a=mix(vec3(.10,.11,.15),vec3(.26,.30,.42),max(v_n.y,0.)); float cover=v_s.y>.5?.96:.18; if(v_s.y>.5&&(glass||wheel))a=mix(a,vec3(.42,.42,.52),.62); if(v_n.y>.4)a=mix(a,vec3(.60,.58,.69),cover*u_k.w); else if(!glass&&!wheel)a=mix(a,vec3(.55,.53,.62),step(.5,v_s.y)*u_k.w*smoothstep(.06,.10,v_o.y)*.7);
  vec3 c=a*u_amb*(.55+.45*v_n.y+.12*v_n.z)*mix(.6,1.,m.r)+a*vec3(1.,.68,.38)*u_lit.x*m.g*(.34+.6*max(v_n.y,0.))*up; float back=step(v_o.z,-.231), front=step(.2275,v_o.z), x=abs(v_o.x), k=v_s.y>.5?0.:min(1.,u_lit.x)*up;
  e=vec3(1.,.10,.06)*back*step(.052,x)*step(.080,v_o.y)*step(v_o.y,.108)+vec3(1.,.93,.78)*front*step(.050,x)*step(.066,v_o.y)*step(v_o.y,.098); float l=max(e.r,0.)*k; o=vec4(done(mix(c,e,l),v_w,l),1.-u_k.y); }`;
/* Свет фар: яркая точка впереди и след за ней, как на снимке с выдержкой */
const RUN_VS = HEAD + `in vec2 a_pos;` + CAR_MOVE + ` out vec3 v_p; out vec4 v_c;
void main(){ vec3 dir=vec3(i_a.z,0.,i_a.w); vec4 r0=ride(0.); bool to=dot(dir,u_eye-vec3(r0.x,.1,r0.y))>0.; float L=mix(3.2,5.2,i_b.z)*r0.w, t=a_pos.y*.5+.5; vec4 r=ride(L*t); vec3 w=vec3(r.x,.085*r.w,r.y)+dir*(to?.20:-.20)*r0.w; float d=distance(w,u_eye), h=max(.20*r.w,d*u_px*5.); w+=vec3(-dir.z,0.,dir.x)*a_pos.x*h;
  float ends=smoothstep(0.,.02,r0.z)*(1.-smoothstep(.98,1.,r0.z)); v_p=vec3(a_pos.x,t,smoothstep(1.05,1.9,h/(.20*r.w))); v_c=vec4((to?vec3(1.,.90,.70):vec3(1.,.15,.09))*ends*seen()*mix(.45,1.,1.-fogK(w)),to?1.:0.); gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0010*gl_Position.w; }`;
const RUN_FS = HEAD + `in vec3 v_p; in vec4 v_c; out vec4 o; void main(){ float a=abs(v_p.x), two=exp(-pow((a-.42)*7.5,2.)), one=exp(-a*a*9.), l=mix(two,one,v_p.z), halo=exp(-a*a*2.6)*.20*max(0.,1.-a), tail=pow(1.-v_p.y,1.7); vec3 c=v_c.rgb*(l*.95+halo)*tail+(v_c.rgb*.7+.3*v_c.r)*l*exp(-v_p.y*v_p.y*500.); o=vec4(min(c,1.)*u_lit.x*(1.-u_k.y),0.); }`;
/* Светящиеся точки. Сила i_c.a: от 0 до 1 фонарь, 2 и больше огонёк гирлянды или дальнего окна, меньше нуля окно друга и ореол вывески */
const GLOW_VS = HEAD + `
in vec2 a_pos; in vec4 i_a,i_c; out vec2 v_p; flat out vec4 v_c;
void main(){ vec3 w=i_a.xyz; v_p=a_pos; float d=distance(w,u_eye), a=i_c.a, kind=a<0.?0.:a<1.5?1.:2., s=kind==2.?max(i_a.w,d*u_px*2.1):kind==1.?max(i_a.w*(1.+d*.009),d*u_px*8.):i_a.w*(1.+d*.010), p=kind==2.?a-2.:abs(a); if(kind==2.)p*=(.80+.20*sin(u_t*1.7+i_a.x*31.+i_a.z*17.))*clamp(i_a.w/(d*u_px*1.1),.34,1.);
  v_c=vec4(i_c.rgb*p*(kind==0.?1.:u_lit.x*wave(w)*(1.-u_k.y))*mix(kind==2.?.5:.42,1.,1.-fogK(w)),kind); w+=(u_right*a_pos.x+u_up*a_pos.y)*s+(kind==1.?(u_eye-w)/d*.16:vec3(0.)); gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0005*gl_Position.w; }`;
const GLOW_FS = `in vec2 v_p; flat in vec4 v_c; out vec4 o; void main(){ float r=length(v_p); if(r>1.)discard; float q=r*r; vec3 c=v_c.a==1.?v_c.rgb*(exp(-q*52.)*1.6+exp(-q*12.)*.42+exp(-q*3.5)*.17*(1.-r))+vec3(1.,.95,.86)*exp(-q*130.)*v_c.r:v_c.a==2.?v_c.rgb*(exp(-q*9.)*1.5+exp(-q*2.5)*.22*(1.-r)):v_c.rgb*(exp(-q*5.)*(1.-r)+exp(-q*60.)*.5); o=vec4(min(c,1.),0.); }`;
/* Небо и горы со снимка, на бесконечности */
const SKY_VS = `in vec2 a_pos; out vec2 v_p; void main(){ v_p=a_pos; gl_Position=vec4(a_pos,1.,1.); }`;
const SKY_FS = HEAD + TAIL + `
in vec2 v_p; out vec4 o; uniform mat4 u_inv; uniform sampler2D u_dome; uniform vec4 u_s,u_sky;
void main(){
  vec4 a=u_inv*vec4(v_p,1.,1.); vec3 d=normalize(a.xyz/a.w-u_eye); float f=max(.05,-d.z); vec2 p=vec2(1380.+2284.*d.x/f,588.-2284.*d.y/f), z=p; float el=d.y, out_=max(-p.x,p.x-2752.);
  if(out_>0.){ float h=max(0.,588.-p.y), m=out_*mix(1.9,1.,smoothstep(300.,700.,h)); z.x=p.x<0.?m:2752.-m; z.y=p.y-.42*h/(1.+pow(h/420.,4.))*smoothstep(0.,380.,out_); }      // за краем снимка горы продолжаются шире и ниже
  vec3 c=texture(u_dome,vec2(z.x/2752.,clamp((min(z.y,594.)+668.)/1264.,.002,.998)),-.4).rgb; float r0=smoothstep(.62,1.,u_k.y)*(1.-smoothstep(1930.,2116.,p.x)*smoothstep(270.,334.,p.y)), over=smoothstep(-420.,-660.,p.y); if(over>0.)c=mix(c,textureLod(u_dome,vec2(z.x/2752.,max((p.y+668.)/1264.,.05)),6.).rgb*(1.-.16*clamp((-668.-p.y)/500.,0.,1.)),over);
  if(r0>.002&&p.y>400.){ vec2 q=(p-u_pic.xy)*u_pic.zw, e=min(q,1.-q); vec2 b=smoothstep(vec2(1242.,520.),vec2(1262.,534.),p)*(1.-smoothstep(vec2(1496.,720.),vec2(1516.,740.),p)); c=mix(c,take(p,-.4),r0*smoothstep(400.,450.,p.y)*smoothstep(.0,.03,e.x)*(1.-b.x*b.y)); }      // выше небо и горы те же, что на снимке
  c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,u_sky.a)*u_sky.rgb;
  if(u_s.x>.01&&el>.13){ vec2 q=vec2(atan(d.x,-d.z),el)*vec2(70.,64.), i=floor(q), g=fract(q)-.5; float r=h21(i), st=step(.90,r)*smoothstep(.09,.0,length(g-(vec2(fract(r*31.),fract(r*57.))-.5)*.7)); c+=vec3(.9,.94,1.)*st*(.3+.7*fract(r*91.))*u_s.x*smoothstep(.17,.42,el)*(.8+.2*sin(u_t*2.+r*90.))*.42; }
  if(u_lit.w>0.)c=mix(c,scr(c,mix(vec3(.52,.60,.66),vec3(.80,.60,.50),smoothstep(-520.,560.,p.y))),u_lit.w);
  c=mix(c,u_haze,smoothstep(440.,590.,p.y)*(1.-r0)); c+=TOWN*u_lit.x*(1.-r0)*exp(-max(el,0.)*11.);
  o=vec4(c+(h21(gl_FragCoord.xy)-.5)/255.,1.);
}`;
const SNOW_VS = HEAD + `
in vec2 a_pos; in vec4 i_a; out vec2 v_p; out float v_a;
void main(){ vec3 b=vec3(16.,12.,20.), v=vec3(sin(u_t*.35+i_a.w*30.)*.5+u_t*.22,-u_t*(.55+i_a.w*.5),u_t*.05), w=mod(i_a.xyz*b+v-u_eye,b)-b*.5; float d=length(w); w+=u_eye; v_p=a_pos; v_a=smoothstep(.6,2.2,d)*(1.-smoothstep(6.,9.5,d)); w+=(u_right*a_pos.x+u_up*a_pos.y)*(.013+.015*i_a.w); gl_Position=u_vp*vec4(w,1.); }`;
const SNOW_FS = HEAD + `in vec2 v_p; in float v_a; out vec4 o; uniform float u_fall; void main(){ float k=smoothstep(1.,.15,length(v_p))*v_a*u_fall; o=vec4((vec3(.80,.82,.94)*u_amb+vec3(.08,.07,.07))*k*.8,k*.6); }`;
/* Дом 40×40. a_uv.z: 0 камень, 1 фасад, 2 снег, 3 тёмный металл, 4 буквы, 5 торец букв */
const HOME_VS = HEAD + `in vec3 a_pos,a_nrm,a_uv; out vec3 v_w,v_n; out vec2 v_uv; flat out float v_m; uniform float u_grow; void main(){ vec3 p=a_pos; p.xy*=u_grow; v_w=p; v_n=a_nrm; v_uv=a_uv.xy; v_m=a_uv.z; gl_Position=u_vp*vec4(p,1.); }`;
const HOME_FS = HEAD + TAIL + `in vec3 v_w,v_n; in vec2 v_uv; flat in float v_m; out vec4 o; uniform sampler2D u_face,u_sign,u_snow; uniform float u_home,u_on;
float rc(vec2 p,vec4 r){ vec2 d=max(r.xy-p,p-r.zw); return 1.-smoothstep(-2.,1.,max(d.x,d.y)); }
void main(){ vec3 c; float al=1., em=0.;
  if(v_m>3.5){ vec2 uv=vec2(v_uv.x,1.-v_uv.y); float m=texture(u_sign,uv).r, aw=fwidth(m)*.8+.001; al=smoothstep(.45-aw,.45+aw,m); if(al<.02)discard; float in_=smoothstep(.5,1.,texture(u_sign,uv,2.5).r), cap=1.-texture(u_sign,uv-vec2(0.,.04)).r;
    em=u_on; if(v_m>4.5)c=mix(vec3(.30,.27,.33)*u_amb,vec3(.86,.55,.34),u_on); else { c=mix(vec3(.60,.57,.64)*u_amb,mix(vec3(1.,.90,.74),vec3(1.,.975,.93),in_),u_on); c=mix(c,vec3(.74,.72,.82)*u_amb+vec3(.45,.36,.26)*u_on,smoothstep(.35,.8,cap)*.7*u_k.w); } }
  else { float y=v_w.y; vec3 a=vec3(.56,.49,.53); float hot=0.; vec3 e=vec3(0.);
    if(v_m>2.5)a=vec3(.17,.155,.19); else if(v_m>1.5)a=texture(u_snow,v_w.xz*.3).rgb*1.12;
    else if(v_m>.5){ vec2 p=vec2(v_uv.x*1120.,(1.-v_uv.y)*376.); vec3 t=texture(u_face,vec2(v_uv.x,1.-v_uv.y),-.5).rgb; float j=p.y<135.?0.:p.y<255.?1.:2., i=clamp(floor((p.x-5.)/185.),0.,5.), mid=97.5+185.*i, hw=j<1.5?72.:82.; bool door=j>1.5&&i>1.5&&i<3.5;
      vec4 r=door?vec4(408.,262.,727.,374.):vec4(mid-hw,j<.5?27.:j<1.5?144.:265.,mid+hw,j<.5?125.:j<1.5?245.:359.); hot=rc(p,r); float q=h21(vec2(i,j)+3.7), k=smoothstep(q*.86,q*.86+.12,u_home); if(j>1.5)k=max(k,min(1.,u_home*3.)); vec2 l=(p-r.xy)/(r.zw-r.xy);
      vec3 glass=mix(vec3(.24,.27,.38),vec3(.12,.13,.19),l.y)*u_amb; glass*=1.-.55*step(.06,l.x)*step(l.x,.94)*(1.-smoothstep(.005,.012,abs(l.x-.5))); float beat=1.+.05*sin(u_t*2.1+i*2.7+j*4.1)*sin(u_t*.7+i*1.3); e=mix(glass,min(t*1.04*beat,1.),k); a=t; }
    vec3 s=v_n.y>.5?vec3(1.):v_n.z>.5?vec3(.98):vec3(.72,.72,.84); c=a*u_amb*s; 
    c=scr(c,a*vec3(1.,.62,.34)*(u_home*.30*exp(-y*.45)*step(.5,v_n.z)*step(v_m,1.5)*(1.-u_lit.w)+u_on*.42*smoothstep(${f1(HOME.h - .8)},${f1(HOME.h + .3)},y)*max(v_n.y,.3))); if(v_m>2.5)c=mix(c,vec3(.55,.36,.30),u_on*.28*smoothstep(${f1(HOME.h)},${f1(HOME.h + .9)},y)); c=mix(c,e,hot); em=hot*.8*min(1.,u_home*2.); }
  o=vec4(done(c,v_w,em),al); }`;
/* Дорога друга: две тонкие нити света и мягкое зарево на асфальте */
const TRAIL_VS = HEAD + `in vec4 a_pos; in vec3 a_way; out vec2 v_s; flat out float v_id; out float v_far; void main(){ vec3 w=vec3(a_pos.x,.07,a_pos.y); float d=distance(w,u_eye), h=max(.34,d*.0105); w.xz+=a_pos.zw*a_way.y*h; v_s=vec2(a_way.x,a_way.y); v_far=d*.0105/.34; v_id=a_way.z; gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0012*gl_Position.w; }`;
const TRAIL_FS = HEAD + `in vec2 v_s; in float v_far; flat in float v_id; out vec4 o; uniform float u_go[6];
void main(){ int i=int(v_id+.5); float go=u_go[i], s=v_s.x; if(s>go)discard; float a=abs(v_s.y), two=1.-smoothstep(.55,1.25,v_far); float line=mix(exp(-a*a*42.),exp(-pow((a-.24)*13.,2.)),two), halo=exp(-a*a*4.6)*.30*(1.-min(1.,a*a)); float back=go-s, tail=.62+.38*exp(-back*.05), head=exp(-back*back*.5);
  vec3 col=mix(vec3(1.,.62,.24),vec3(1.,.72,.38),mod(v_id,2.)); vec3 c=(mix(col,vec3(1.,.94,.80),line*.85)*line+col*halo)*tail+vec3(1.,.88,.66)*head*(line+halo*2.2); o=vec4(min(c,1.)*smoothstep(0.,1.2,s),0.); }`;

/* ---------- сетки ---------- */
function box(x0, x1, y0, y1, z0, z1, faces = 'xXYzZ') {              // грани: x левая, X правая, Y верх, y низ, z дальняя, Z ближняя
  const p = [], n = [], uv = [], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (const f of faces) {
    const ax = 'xyz'.indexOf(f.toLowerCase()), s = f === f.toLowerCase() ? -1 : 1, u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1, q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    const cross = ax === 0 ? -1 : ax === 1 ? -1 : 1; if (cross * s < 0) q.reverse();
    for (const [a, b] of q) { const c = [0, 0, 0], m = [0, 0, 0]; c[ax] = s > 0 ? hi[ax] : lo[ax]; c[u] = a ? hi[u] : lo[u]; c[v] = b ? hi[v] : lo[v]; m[ax] = s; p.push(...c); n.push(...m); uv.push(a, b); }
  }
  return { p, n, uv };
}
function car(wheels = true) {
  const side = [[-.232, .026], [-.236, .112], [-.165, .126], [-.105, .175], [.040, .178], [.122, .125], [.214, .109], [.232, .026]], half = y => y > .15 ? .070 : .097, p = [], n = [];
  const tri = (...v) => { const [a, b, c] = v, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; for (const q of v) { p.push(...q); n.push(...m.map(x => x / l)); } };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, P = (i, s) => [s * half(side[i][1]), side[i][1], side[i][0]];
  for (let i = 0; i < 7; i++) quad(P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1));
  for (const s of [-1, 1]) { const f = (...i) => { const q = i.map(k => P(k, s)); if (s > 0) q.reverse(); for (let k = 2; k < q.length; k++) tri(q[0], q[k - 1], q[k]); }; f(0, 7, 6, 5, 2, 1); f(2, 5, 4, 3); }
  const w = !wheels ? [] : [-.142, .142].flatMap(z => [-1, 1].map(s => box(s * .084 - .017, s * .084 + .017, 0, .062, z - .033, z + .033, 'xXYzZ')));
  return { p: [...p, ...w.flatMap(v => v.p)], n: [...n, ...w.flatMap(v => v.n)] };
}
const join = (...b) => ({ p: new Float32Array(b.flatMap(v => v.p)), n: new Float32Array(b.flatMap(v => v.n)) });
const QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), CARD = new Float32Array([-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]);

export const SIGN = { w: 9.4, h: 9.4 * 300 / 1140, y: HOME.h + .55, z: FRONT - .5 };   // вывеска вместе с полями картинки
function homeMesh() {
  const P = [], N = [], U = [], { x, w, h } = HOME, z0 = HOME.z - HOME.d / 2, z1 = FRONT, put = (b, m) => { P.push(...b.p); N.push(...b.n); for (let i = 0; i < b.uv.length; i += 2) U.push(b.uv[i], b.uv[i + 1], m); };
  put(box(x - w / 2, x + w / 2, 0, h + .16, z0, z1, 'xXz'), 0); put(box(x - w / 2, x + w / 2, 0, h + .16, z0, z1, 'Z'), 1); put(box(x - w / 2 - .03, x + w / 2 + .03, h, h + .175, z0 - .03, z1 + .03, 'Y'), 2);
  put(box(-1.56, 1.56, 1.03, 1.10, z1, z1 + .55, 'xXZ'), 3); put(box(-1.56, 1.56, 1.03, 1.13, z1, z1 + .55, 'Y'), 2); for (const s of [-1.5, 1.5]) put(box(s - .03, s + .03, 0, 1.04, z1 + .48, z1 + .54), 3);
  const { w: sw, h: sh, y, z } = SIGN;                              // каркас вывески
  for (let i = 0; i <= 8; i++) { const a = -sw * .44 + sw * .88 * i / 8; put(box(a - .022, a + .022, h + .1, y + sh * .84, z - .42, z - .37), 3); put(box(a - .02, a + .02, h + .1, h + .19, z - .9, z - .37), 3); }
  for (const k of [.2, .5, .8]) put(box(-sw * .46, sw * .46, y + sh * k - .02, y + sh * k + .02, z - .42, z - .37), 3);
  for (let i = 0; i < 5; i++) put(box(-sw / 2, sw / 2, y, y + sh, z - .06 * i, z - .06 * i, 'Z'), i ? 5 : 4);      // спереди назад: закрытое не рисуется дважды
  return { p: new Float32Array(P), n: new Float32Array(N), u: new Float32Array(U) };
}
/* Ряды балконов на картинке стены: лицо от и до, бок от стены к лицу (доли ширины), верх и низ (доли высоты) */
const STACKS = [
  [[.029, .112, .001, .029], [.272, .362, .241, .272], [.533, .614, .490, .533], [.788, .876, .739, .788]].map(v => [...v, .062, 1]),
  [[.001, .102, .196, .102], [.278, .400, .477, .400], [.690, .838, .905, .838]].map(v => [...v, .045, 1]),
  [[.249, .533, .160, .249, .04, .775]],
  [0, 1, 2].flatMap(i => [[(161 + 400 * i) / 1200, (294 + 400 * i) / 1200, (123 + 400 * i) / 1200, (161 + 400 * i) / 1200, .03, 1]]),
];
function boxes(town) {
  const all = [], put = (x, z, w, dd, y0, y1, kind, u, fl, end, s, e = [0, 0, 0, 0]) => all.push({ z: z - dd / 2, v: [[x, z, w, dd], [y1, y0, kind, u], [fl, end, s, 0], e] });
  for (const h of town.houses) {
    const W = WALLS[h.wall], fl = h.low ? .6 * scale(h.z) : h.h / W.floors, long = h.d >= h.w; put(h.x, h.z, h.w, h.d, 0, h.h, h.wall, h.u, fl, h.end, h.s);
    if (h.far || h.low || Math.abs(h.x) > 52 || h.z < -132) continue;
    const sides = []; if (long) sides.push(h.x < 0 ? 0 : 1); if (!long || h.end === 9) sides.push(2);
    for (const o of sides) {                                         // 0: лицом вправо, 1: влево, 2: к нам
      const len = o < 2 ? h.d : h.w, per = W.period * fl, dp = .34 * fl;
      for (let k = Math.floor(h.u); k <= Math.ceil(h.u + len / per); k++) for (const [f0, f1_, s0, s1, top, low] of STACKS[h.wall]) {
        const lo = Math.min(f0, s0), hi = Math.max(f1_, s0), p0 = (k + lo - h.u) * per, p1 = (k + hi - h.u) * per; if (p0 < .03 || p1 > len - .03) continue;
        const m = (p0 + p1) / 2, l = p1 - p0, y1 = h.h * (1 - top), y0 = h.h * (1 - low);
        const [x, z, w, dd] = o === 0 ? [h.x + h.w / 2 + dp / 2, h.z + h.d / 2 - m, dp, l] : o === 1 ? [h.x - h.w / 2 - dp / 2, h.z - h.d / 2 + m, dp, l] : [h.x - h.w / 2 + m, h.z + h.d / 2 + dp / 2, l, dp];
        put(x, z, w, dd, y0, y1, 5 + h.wall, h.h, fl, o, h.s, [f0, f1_, s0, s1]);
      }
    }
  }
  for (const t of town.tops) if (t.z > -150 && Math.abs(t.x) < 74 || t.s < .3) put(t.x, t.z, t.w, t.d, t.y, t.h, 4, 0, 1, 0, t.s);
  return all;
}
// Полосы по дальности: то, что осталось за спиной или под нами, не рисуем
const EDGES = [-14, -32, -52, -76, -108, -190, -1e4];
function bands(list, z, make) { return EDGES.map((e, i) => { const l = list.filter(v => z(v) >= e && (!i || z(v) < EDGES[i - 1])); return l.length ? { far: Math.min(...l.map(z)), n: l.length, m: make(l) } : null; }).filter(Boolean); }

// Картинки. Понимает ли браузер AVIF, узнаём по картинке в одну точку, без лишней загрузки
const DOT = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAHgAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAJm1kYXQSAAoIGAAGiAhoNCAyEBlHh4Yhh5555oAAAJBAzeg=';
const load = async (src, first) => { const i = new Image(); i.fetchPriority = first ? 'high' : 'low'; i.src = src; await i.decode(); return i; };
const pictures = {}; let format = null;
const picture = (name, first) => pictures[name] ||= (async () => {
  const type = await (format ||= load(DOT).then(() => 'avif', () => 'webp'));
  try { return await load(`img/${name}.${type}`, first); } catch { return load(`img/${name}.${type === 'avif' ? 'webp' : 'avif'}`, first); }
})().catch(e => { delete pictures[name]; throw e; });
const SHOT = { tall: ['town-tall', [756, -668, 1 / 1240, 1 / 2204]], wide: ['town-wide', [0, 0, 1 / 2752, 1 / 1536]] };

export function createCity(canvas, { winter = 1, fest = 1 } = {}) {
  const town = plan(); let W = 0, H = 0, DPR = 1, kind = innerWidth / innerHeight > .95 ? 'wide' : 'tall';
  const pace = pacer(navigator.deviceMemory <= 4 ? [.8, .62] : [1, .8, .62], () => fit());
  let done = false, tail = null, round = 0;                           // done: загружен весь город, а не только первый кадр
  const surface = new Surface(canvas, build, { alpha: false, antialias: true }); if (!surface.ok) return null;
  const fit = () => { const top = Math.min(DPR, Math.sqrt(3.6e6 / (W * H))); surface.size(W, H, Math.max(top * pace.k, Math.min(top, 1) * .8)); };
  const cam = { eye: [0, 5, 8], vp: null }, ways = friends.map(f => route(f.path));

  async function build(gl) {
    // Первому кадру хватает снимка, неба, снега и дома. Остальное догружаем следом: на медленной связи город виден сразу
    const my = ++round, early = Promise.all([SHOT[kind][0], 'dome', 'snow', 'face'].map(n => picture(n, true))), other = Promise.all(['walls', 'ends', 'lit', 'ave', 'plaza', 'trees'].map(n => picture(n))); done = false; other.catch(() => {});
    const [house, ground, tree, post, body, run, glow, sky, snow, home, trail] = await programs(gl, [[HOUSE_VS, HOUSE_FS], [GROUND_VS, GROUND_FS], [TREE_VS, TREE_FS], [POST_VS, POST_FS], [BODY_VS, BODY_FS], [RUN_VS, RUN_FS], [GLOW_VS, GLOW_FS], [SKY_VS, SKY_FS], [SNOW_VS, SNOW_FS], [HOME_VS, HOME_FS], [TRAIL_VS, TRAIL_FS]]);
    const flat = (l, fn) => new Float32Array(l.flatMap(fn)), inst = (data, size) => ({ data, size, divisor: 1 }), geo = (data, size) => ({ data, size });
    const unit = join(box(-.5, .5, 0, 1, -.5, .5, 'xXYZ')), own = homeMesh();      // дальней грани не видно никогда: смотрим всегда к горам
    const houses = bands(boxes(town), v => v.z, l => mesh(gl, house, { a_pos: geo(unit.p, 3), a_nrm: geo(unit.n, 3), i_a: inst(flat(l, v => v.v[0]), 4), i_b: inst(flat(l, v => v.v[1]), 4), i_c: inst(flat(l, v => v.v[2]), 4), i_d: inst(flat(l, v => v.v[3]), 4) }));
    const floor = mesh(gl, ground, { a_pos: geo(new Float32Array([-400, 30, 400, 30, 400, -640, -400, 30, 400, -640, -400, -640]), 2) });
    const trees = bands([...town.avenue, ...town.trees].sort((a, b) => a[1] - b[1]), v => v[1], l => mesh(gl, tree, { a_pos: geo(CARD, 2), i_a: inst(flat(l, t => t), 4) })).reverse();      // дальние первыми
    const pole = join(box(-.026, .026, 0, 1, -.026, .026), box(-.022, .62, 1.0, 1.03, -.013, .013, 'xXYyzZ'), box(.50, .72, 1.985, 2.03, -.035, .035, 'xXYyzZ')), posts = bands(town.lamps.filter((l, i) => i < town.near || Math.abs(l[0]) < 34 && l[1] > -112), v => v[1], q => mesh(gl, post, { a_pos: geo(pole.p, 3), a_nrm: geo(pole.n, 3), i_a: inst(flat(q, l => [l[0], 0, l[1], l[2]]), 4), i_b: inst(flat(q, l => [0, l[4], 0, 0]), 4) }));
    const lamps = mesh(gl, glow, { a_pos: geo(QUAD, 2), i_a: inst(new Float32Array([...flat(town.lamps, l => [l[0] + l[4] * .61 * l[2] / 1.95, l[2], l[1], (l[3] > .9 ? .74 : .60) * (l[2] / 1.95) ** .5]), ...flat(town.doors, l => [l[0], .34 * l[2], l[1], .30 * l[2]])]), 4), i_c: inst(new Float32Array([...flat(town.lamps, l => [1, .70, .40, l[3] > .9 ? 1 : .8]), ...flat(town.doors, (l, i) => i % 5 ? [1, .72, .44, .62] : [.86, .92, 1, .55])]), 4) });
    const HUE = [[1, .70, .38], [1, .80, .55], [1, .62, .30], [.92, .95, 1], [1, .74, .46], [1, .66, .36]], far = mesh(gl, glow, { a_pos: geo(QUAD, 2), i_a: inst(flat(town.sparks, v => [v[0], v[1], v[2], .05]), 4), i_c: inst(flat(town.sparks, v => [...HUE[Math.floor(v[4] * 6)], 2 + .85 * v[3]]), 4) });
    const beads = bands(town.bulbs, v => v[2], l => mesh(gl, glow, { a_pos: geo(QUAD, 2), i_a: inst(flat(l, v => [v[0], v[1], v[2], .030]), 4), i_c: inst(flat(l, v => [1, .58 + .12 * v[4], .16 + .12 * v[4], 2 + v[3]]), 4) }));
    const spots = 12, lit = new Float32Array(spots * 4), where = new Float32Array(spots * 4);
    friends.forEach((f, i) => { where.set([f.x, f.y, f.z + .06, .80], i * 4); }); for (let i = 0; i < 5; i++) where.set([-SIGN.w * .36 + SIGN.w * .18 * i, SIGN.y + SIGN.h * .5, SIGN.z - .1, 3.1], (6 + i) * 4); where.set([0, .6, FRONT + .5, 2.6], 11 * 4);
    const marks = mesh(gl, glow, { a_pos: geo(QUAD, 2), i_a: inst(where, 4), i_c: { data: lit, size: 4, divisor: 1, dynamic: true } });
    const cars4 = flat(town.cars, c => c.slice(0, 4)), cars3 = flat(town.cars, c => c.slice(4));
    const runs = mesh(gl, run, { a_pos: geo(QUAD, 2), i_a: inst(cars4, 4), i_b: inst(cars3, 3) });
    const auto = join(car()), bodies = mesh(gl, body, { a_pos: geo(auto.p, 3), a_nrm: geo(auto.n, 3), i_a: inst(cars4, 4), i_b: inst(cars3, 3) }), plain = join(car(false)), parked = bands(town.parked.filter(c => Math.abs(c[0]) < 36 && c[1] > -112), v => v[1], l => mesh(gl, body, { a_pos: geo(plain.p, 3), a_nrm: geo(plain.n, 3), i_a: inst(flat(l, c => c.slice(0, 4)), 4), i_b: inst(flat(l, c => c.slice(4)), 3) }));
    const dome = mesh(gl, sky, { a_pos: geo(new Float32Array([-1, -1, 3, -1, -1, 3]), 2) });
    const flakes = mesh(gl, snow, { a_pos: geo(QUAD, 2), i_a: inst(new Float32Array(2400).map((_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1), 4) });
    const nest = mesh(gl, home, { a_pos: geo(own.p, 3), a_nrm: geo(own.n, 3), a_uv: geo(own.u, 3) });
    const line = ribbon(ways), tracks = mesh(gl, trail, { a_pos: geo(line.p, 4), a_way: geo(line.s, 3) });

    const ask = gl.getExtension('EXT_texture_filter_anisotropic'), T2 = gl.TEXTURE_2D, TA = gl.TEXTURE_2D_ARRAY;
    const tex = (unit, kind, set, { mip = true, s = gl.CLAMP_TO_EDGE, t = gl.CLAMP_TO_EDGE, near = false, sharp = 1 } = {}) => {
      const id = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, id); set(); if (mip) gl.generateMipmap(kind); const par = (k, v) => gl.texParameteri(kind, k, v);
      par(gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); par(gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); par(gl.TEXTURE_WRAP_S, s); par(gl.TEXTURE_WRAP_T, t); if (ask && sharp > 1) gl.texParameterf(kind, ask.TEXTURE_MAX_ANISOTROPY_EXT, sharp); return id;
    };
    const rgb = src => () => gl.texImage2D(T2, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src), one = src => () => gl.texImage2D(T2, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
    const layers = (unit, size, list, opt) => tex(unit, TA, () => { gl.texImage3D(TA, 0, gl.RGBA, size, size, list.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); list.forEach((c, i) => gl.texSubImage3D(TA, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, c)); }, opt);
    const rest = () => idle(gl, 250), [shot, domeP, snowP, faceP] = await early;                       // отдаём видеокарте по одной, с передышкой: страница в это время листается
    tex(0, T2, rgb(shot), { s: gl.MIRRORED_REPEAT, t: gl.MIRRORED_REPEAT }); let have = kind; await rest();
    tex(7, T2, rgb(domeP), { s: gl.MIRRORED_REPEAT }); tex(5, T2, rgb(snowP), { s: gl.REPEAT, t: gl.REPEAT }); await rest();
    const [land, paths] = around(town); tex(8, T2, rgb(land)); tex(9, T2, one(paths)); tex(12, T2, rgb(faceP), { sharp: 4 }); tex(13, T2, one(sign())); await rest();
    const late = async () => {
      const [wallsP, endsP, litP, aveP, plazaP, treesP] = await other, stale = () => my !== round || gl.isContextLost(); if (stale()) return false;
      const N = 1024, cut = (src, x, y, w, h) => { const [c, g] = sheet(N, N); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, w, h, 0, 0, N, N); return c; }, u = wallsP.naturalWidth / 2;
      layers(1, N, [cut(wallsP, 0, 0, u, u), cut(wallsP, u, 0, u, u), cut(wallsP, 0, u, u, u / 2), cut(wallsP, u, u, u, u / 2), cut(endsP, 0, 0, endsP.naturalWidth, endsP.naturalHeight)], { s: gl.REPEAT, sharp: 4 }); await rest(); if (stale()) return false;
      const pan = windows(litP); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); layers(2, 512, pan.map(p => p[0]), { s: gl.REPEAT }); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); layers(3, 256, pan.map(p => p[1]), { s: gl.REPEAT, near: true, mip: false });
      tex(4, T2, rgb(aveP), { sharp: 4 }); tex(6, T2, rgb(plazaP), { sharp: 4 }); await rest(); if (stale()) return false;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); tex(10, T2, () => gl.texImage2D(T2, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, treesP), { sharp: 2 }); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); await rest();
      return done = !stale();
    };
    if (await Promise.race([other.then(() => true, () => true), new Promise(ok => setTimeout(ok, 250, false))])) await (tail = late());      // связь быстрая: начинаем сразу со всем городом
    else {
      const plain = (unit, kind, v) => tex(unit, kind, () => kind === T2 ? gl.texImage2D(T2, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(v)) : gl.texImage3D(TA, 0, gl.RGBA, 1, 1, 5, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(20).map((_, i) => v[i % 4])), { mip: false });
      plain(1, TA, [116, 104, 108, 255]); plain(2, TA, [0, 0, 0, 0]); plain(3, TA, [0, 0, 0, 0]); plain(4, T2, [84, 78, 90, 255]); plain(6, T2, [84, 78, 90, 255]); plain(10, T2, [0, 0, 0, 0]);
      tail = late().catch(e => { console.warn(e); return false; });
    }

    const all = [house, ground, tree, post, body, run, glow, sky, snow, home, trail], units = { u_town: 0, u_wall: 1, u_glow: 2, u_id: 3, u_ave: 4, u_snow: 5, u_plaza: 6, u_dome: 7, u_map: 8, u_path: 9, u_tree: 10, u_face: 12, u_sign: 13 };
    for (const p of all) { gl.useProgram(p.p); for (const n in units) if (p.u[n]) gl.uniform1i(p.u[n], units[n]); }
    const go = new Float32Array(6), see = list => { for (const b of list) if (b.far < cam.near) b.m.draw(b.n); };
    return s => {
      const m = moodAt(s.time), on = s.sign ?? 1, inside = s.home ?? 0, shot = Math.min(1, Math.max(0, s.photo ?? 0));
      if (have !== kind && shot > 0) { have = kind; const k = kind; picture(SHOT[k][0]).then(i => { if (!gl.isContextLost()) tex(0, T2, rgb(i), { s: gl.MIRRORED_REPEAT, t: gl.MIRRORED_REPEAT }); }, () => {}); }
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const p of all) {
        gl.useProgram(p.p); const u = p.u;
        gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_eye, cam.eye); gl.uniform1f(u.u_t, s.t); gl.uniform1f(u.u_wave, s.wave ?? 999); gl.uniform3fv(u.u_haze, m.haze); gl.uniform3fv(u.u_amb, m.amb);
        gl.uniform4f(u.u_lit, m.lamp, m.win, m.gain, m.dawn); gl.uniform4f(u.u_k, m.thick, shot, m.side, winter); gl.uniform1f(u.u_px, cam.px); gl.uniform1f(u.u_flow, (s.flow ?? 0) * (s.cars ?? 1)); gl.uniform1f(u.u_soft, .52 * Math.min(1, Math.max(0, (cam.eye[1] - 3) / 9))); gl.uniform4fv(u.u_pic, SHOT[have][1]); gl.uniform3fv(u.u_right, cam.right); gl.uniform3fv(u.u_up, cam.up); gl.uniform1f(u.u_home, inside); gl.uniform1f(u.u_on, on); gl.uniform1f(u.u_cars, s.cars ?? 1);
      }
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(home.p); gl.uniform1f(home.u.u_grow, s.grow ?? 1); nest.draw();
      if (shot < .99) { gl.useProgram(post.p); see(posts); gl.useProgram(body.p); gl.uniform1f(body.u.u_still, 0); bodies.draw(town.cars.length); gl.uniform1f(body.u.u_still, 1); see(parked); }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(house.p); see(houses);
      gl.disable(gl.CULL_FACE); gl.useProgram(ground.p); floor.draw();
      gl.depthFunc(gl.LEQUAL); gl.useProgram(sky.p); gl.uniformMatrix4fv(sky.u.u_inv, false, cam.inv); gl.uniform4f(sky.u.u_s, m.star, 0, 0, 0); gl.uniform4fv(sky.u.u_sky, m.sky); dome.draw(); gl.depthFunc(gl.LESS);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);                                  // свет складывается мягко, без пересвета
      if (m.lamp > .02 && shot < .99) { gl.useProgram(run.p); runs.draw(town.cars.length); }
      if (s.go) { s.go.forEach((k, i) => { go[i] = k * ways[i].length; }); gl.useProgram(trail.p); gl.uniform1fv(trail.u.u_go, go); tracks.draw(); }
      if (shot < .99) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(tree.p); gl.uniform1f(tree.u.u_fest, fest ? 1 : 0); see(trees); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE); }
      gl.useProgram(glow.p); if (m.lamp > .01 && shot < .99) { lamps.draw(town.lamps.length + town.doors.length); far.draw(town.sparks.length); if (fest) see(beads); }
      for (let i = 0; i < 6; i++) { const k = s.friends ? s.friends[i] : 0; lit.set([1, .74, .42, -k * 1.5], i * 4); } for (let i = 6; i < 11; i++) lit.set([1, .60, .48, -on * .30], i * 4); lit.set([1, .62, .32, -inside * .34 * (1 - m.dawn)], 44); marks.update('i_c', lit); marks.draw(spots);
      if (winter) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(snow.p); gl.uniform1f(snow.u.u_fall, s.fall ?? 1); flakes.draw(600); }
      gl.depthMask(true);
      return true;
    };
  }

  return {
    get ready() { return surface.ready?.then(() => surface.ok); }, get whole() { return surface.ready?.then(() => surface.ok && tail); }, get done() { return done; }, get lost() { return surface.gl.isContextLost(); }, cam, pace, surface, friends,
    size(w, h, dpr) { W = w; H = h; DPR = dpr; kind = w / h > .95 ? 'wide' : 'tall'; fit(); },
    aim(eye, at, fov) {                                             // откуда и куда смотрим; fov: угол обзора по высоте
      const f = 1 / Math.tan(fov * Math.PI / 360), a = W / H, n = .3, r = 900, P = new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]), V = M4.lookAt(eye, at);
      // near: ближе этой линии на экране ничего нет, ни домов, ни деревьев
      const low = Math.asin(Math.min(1, Math.max(-1, eye[1] - at[1]))) + fov * Math.PI / 360; cam.near = eye[2] + 3 - (low > .05 ? Math.max(0, (eye[1] - 7) / Math.tan(low) - 9) : 0); cam.px = 2 * Math.tan(fov * Math.PI / 360) / Math.max(1, surface.canvas.height);
      cam.eye = eye; cam.vp = M4.mul(P, V); cam.inv = M4.invert(cam.vp); cam.right = [V[0], V[4], V[8]]; cam.up = [V[1], V[5], V[9]];
    },
    draw(s) { this.aim(s.eye, s.at, s.fov); return surface.draw(s); },
    spot(x, y, z) { const p = M4.apply(cam.vp, x, y, z); return { x: (p[0] * .5 + .5) * W, y: (.5 - p[1] * .5) * H, front: p[3] > 0, far: p[3] }; },
  };
}

function ribbon(ways) {
  const p = [], s = [];
  ways.forEach(({ pts }, id) => {
    const nrm = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const v = (i, k) => { p.push(pts[i][0], pts[i][1], ...nrm[i]); s.push(pts[i][2], k, id); };
    for (let i = 1; i < pts.length; i++) { v(i - 1, -1); v(i, -1); v(i, 1); v(i - 1, -1); v(i, 1); v(i - 1, 1); }
  });
  return { p: new Float32Array(p), s: new Float32Array(s) };
}

/* ---------- картинки, которые собирает сама страница ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// Горящие окна на прозрачном и карта: какая точка стены к какому окну относится
function windows(strip) {
  const pw = strip.naturalWidth / 16, ph = strip.naturalHeight;
  return WALLS.map(({ win }, n) => {
    const [a, x] = sheet(512, 512), [b, y] = sheet(256, 256), at = v => v * .256; x.imageSmoothingQuality = 'high';
    win.forEach(([x0, y0, x1, y1, box], i) => {
      const k = .512, w = (x1 - x0) * k, h = (y1 - y0) * k; x.drawImage(strip, ((i * 7 + n * 5) % 16) * pw + 2, 2, pw - 4, ph - 4, x0 * k, y0 * k, w, h);
      y.fillStyle = `rgb(${i},0,${box ? 255 : 0})`; y.fillRect(Math.floor(at(x0)) - 3, Math.floor(at(y0)) - 3, Math.ceil(at(x1 - x0)) + 6, Math.ceil(at(y1 - y0)) + 6);
    });
    return [a, b];
  });
}
// Земля вокруг домов: красный тень, зелёный свет фонарей; вторым листом дорожки и проезды во дворах
function around(town) {
  const [c, x] = sheet(800, 856), k = 4, X = v => (v + 100) * k, Z = v => (v + 190) * k; x.fillStyle = '#f00'; x.fillRect(0, 0, 800, 856);
  x.globalCompositeOperation = 'multiply'; for (const h of town.houses) if (!h.far) for (let e = .12; e < 1.4; e += .25) { const q = e * Math.min(1.3, .5 + h.h * .26); x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(X(h.x - h.w / 2 - q), Z(h.z - h.d / 2 - q), (h.w + 2 * q) * k, (h.d + 2 * q) * k); }
  x.globalCompositeOperation = 'lighter';
  for (const [lx, lz, lh, pow, arm] of town.lamps) { const r = (pow > .9 ? 3.6 : 2.7) * lh / 1.95 * k * 1.15, cx = X(lx + arm * .6 * lh / 1.95), cz = Z(lz), g = x.createRadialGradient(cx, cz, 0, cx, cz, r), v = Math.round((pow > .9 ? 205 : 150)); g.addColorStop(0, `rgb(0,${v},0)`); g.addColorStop(.35, `rgb(0,${Math.round(v * .52)},0)`); g.addColorStop(.7, `rgb(0,${Math.round(v * .13)},0)`); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cz - r, 2 * r, 2 * r); }
  for (const [dx, dz, S, ox, oz] of town.doors) { const r = 1.5 * S * k, cx = X(dx + ox * .35 * S), cz = Z(dz + oz * .35 * S), g = x.createRadialGradient(cx, cz, 0, cx, cz, r); g.addColorStop(0, 'rgb(0,120,0)'); g.addColorStop(.4, 'rgb(0,52,0)'); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cz - r, 2 * r, 2 * r); }
  const [p, y] = sheet(1200, 1480), q = 10, P = (a, b) => [(a + 60) * q, (b + 134) * q]; let seed = 77; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  y.fillStyle = '#000'; y.fillRect(0, 0, 1200, 1480); y.strokeStyle = '#fff'; y.lineCap = 'round'; y.lineJoin = 'round';
  const line = (w, ...pts) => { y.lineWidth = w * q; y.beginPath(); pts.forEach((v, i) => y[i ? 'lineTo' : 'moveTo'](...P(...v))); y.stroke(); };
  for (const h of town.houses) {
    if (h.far || Math.abs(h.x) > 60 || h.z < -134) continue; const S = scale(h.z), long = h.d >= h.w, s = r() < .5 ? -1 : 1, off = (long ? h.w : h.d) / 2, len = (long ? h.d : h.w) / 2;
    for (const t of [s, -s]) { const o = t * (off + (t === s ? 1.0 : .42) * S), e = len + (t === s ? 1.1 : .2) * S; line((t === s ? .72 : .2) * S, long ? [h.x + o, h.z - e] : [h.x - e, h.z + o], long ? [h.x + o, h.z + e] : [h.x + e, h.z + o]); }
    for (let i = 0; i < 3; i++) { const a = h.x + (r() - .5) * 9 * S, b = h.z + (r() - .5) * 9 * S; line(.13 + r() * .1, [a, b], [a + (r() - .5) * 8 * S, b + (r() - .5) * 8 * S], [a + (r() - .5) * 14 * S, b + (r() - .5) * 14 * S]); }
  }
  return [c, p];
}
// Вывеска: белая буква на чёрном
function sign() { const [c, x] = sheet(1140, 300), k = 1040 / MARK.w; x.fillStyle = '#000'; x.fillRect(0, 0, 1140, 300); x.translate(50, 24); x.scale(k, k); x.fillStyle = '#fff'; x.fill(new Path2D(MARK.d)); return c; }
