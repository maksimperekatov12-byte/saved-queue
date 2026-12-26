// Вечерний город под горами: проспект, дома, окна, фонари, машины и дом 40×40 в конце. Рисуется видеокартой, без библиотек.
import { Surface, programs, idle, pacer, mesh, M4 } from './gl.js';
import { plan, route, friends, HOME, FRONT, END } from './town.js';
import { person } from './people.js';

const lin = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
export const MARK = { w: 2928, h: 724, d: 'M0 569H595V455H452L435 467H188L359 221V513L349 524V700H485V0H399ZM759 350Q759 296 770 251Q780 206 800 173Q819 141 846 123Q874 106 907 106Q942 106 969 123Q996 141 1015 173Q1035 206 1045 251Q1056 296 1056 350Q1056 404 1045 449Q1035 494 1015 527Q996 559 969 577Q942 594 907 594Q874 594 846 577Q819 559 800 527Q780 494 770 449Q759 404 759 350ZM629 350Q629 460 665 541Q700 622 762 667Q825 712 907 712Q991 712 1054 667Q1116 622 1151 541Q1185 460 1185 350Q1185 240 1151 159Q1116 78 1054 33Q991 -12 907 -12Q825 -12 762 33Q700 78 665 159Q629 240 629 350ZM1307 594 1473 423 1639 594 1717 516 1546 350 1717 184 1639 106 1473 277 1307 106 1229 184 1400 350 1229 516ZM1743 569H2338V455H2195L2178 467H1931L2102 221V513L2091 524V700H2228V0H2141ZM2502 350Q2502 296 2512 251Q2523 206 2542 173Q2562 141 2589 123Q2616 106 2650 106Q2684 106 2711 123Q2738 141 2758 173Q2777 206 2788 251Q2798 296 2798 350Q2798 404 2788 449Q2777 494 2758 527Q2738 559 2711 577Q2684 594 2650 594Q2616 594 2589 577Q2562 559 2542 527Q2523 494 2512 449Q2502 404 2502 350ZM2372 350Q2372 460 2407 541Q2442 622 2505 667Q2568 712 2650 712Q2734 712 2797 667Q2859 622 2893 541Q2928 460 2928 350Q2928 240 2893 159Q2859 78 2797 33Q2734 -12 2650 -12Q2568 -12 2505 33Q2442 78 2407 159Q2372 240 2372 350Z' };

/* ---------- краски вечера: от заката до рассвета ---------- */
export const mood = o => ({ ...o, top: lin(o.top), mid: lin(o.mid), low: lin(o.low), haze: lin(o.haze), amb: lin(o.amb), hill: lin(o.hill), sun: lin(o.sun).map(v => v * o.city), glow: lin(o.sun).map(v => v * o.peak) });
export const MOODS = [
  mood({ top: '#1F3352', mid: '#4F6A8C', low: '#F3B48A', haze: '#77788F', amb: '#46587F', sun: '#FFA268', city: .14, peak: 1.7, hill: '#53688F', dusk: 1, dawn: 0, lamp: .95, win: .56, fog: .0074, star: 0 }),
  mood({ top: '#1A2B47', mid: '#3A5472', low: '#C08F84', haze: '#5C6680', amb: '#3E5078', sun: '#E09A80', city: .08, peak: .62, hill: '#4A6086', dusk: .8, dawn: 0, lamp: 1, win: .56, fog: .0074, star: .4 }),
  mood({ top: '#14223A', mid: '#294260', low: '#7D727F', haze: '#434F69', amb: '#364A70', sun: '#9FB2DA', city: .14, peak: .30, hill: '#3F547C', dusk: .5, dawn: 0, lamp: 1.05, win: .20, fog: .0076, star: 1 }),
  mood({ top: '#5C92BF', mid: '#B4CBD9', low: '#FFDCAE', haze: '#E9D0BE', amb: '#8298BE', sun: '#FFBE82', city: 1.7, peak: 2.1, hill: '#7F97BD', dusk: 0, dawn: 1, lamp: .0, win: .06, fog: .0082, star: 0 }),
];
export function moodAt(k) {                                         // k: 0 закат, 1 вечер, 2 ночь, 3 рассвет
  k = Math.min(MOODS.length - 1, Math.max(0, k)); const i = Math.min(MOODS.length - 2, Math.floor(k)), a = MOODS[i], b = MOODS[i + 1], o = {};
  for (const n in a) o[n] = mix(a[n], b[n], k - i);
  return o;
}

/* ---------- шейдеры ---------- */
const HEAD = `
uniform mat4 u_vp; uniform vec3 u_eye,u_right,u_up; uniform float u_t,u_wave,u_cars;
uniform vec3 u_haze,u_amb,u_sun,u_lamp; uniform vec4 u_k;   // дымка, окна, снег, яркость
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wave(vec3 w){return clamp((u_wave-(10.-w.z)-abs(w.x)*.35)*.22,0.,1.);}      // свет включается от нас к горам
float fogK(vec3 w){float d=distance(w,u_eye)*u_k.x;return (1.-exp(-d*sqrt(d)))*mix(1.,.62,clamp(w.y/7.,0.,1.));}
`;
const TAIL = `
const vec3 L=vec3(.86,.30,.16);
vec3 tone(vec3 c){c=1.-exp(-c*u_k.w);return pow(c,vec3(.4545));}
vec3 done(vec3 c,vec3 w){return tone(mix(c,u_haze,fogK(w)));}
`;
const HOUSE_VS = HEAD + `
in vec3 a_pos,a_nrm; in vec4 i_a,i_b; in float i_y;
out vec3 v_w,v_n; out vec4 v_f; flat out vec3 v_h;
void main(){ vec3 s=vec3(i_a.z,i_b.x-i_y,i_a.w), p=a_pos*s+vec3(i_a.x,i_y,i_a.y);
  v_w=p; v_n=a_nrm; bool side=abs(a_nrm.x)>.5; float len=side?i_a.w:i_a.z;
  v_f=vec4(((side?a_pos.z:a_pos.x)+.5)*len,p.y,len,a_pos.x*s.x); v_h=vec3(i_b.x,i_b.y,i_b.z); if(a_nrm.y>.5)v_f=vec4((a_pos.x+.5)*s.x,(a_pos.z+.5)*s.z,s.x,s.z);
  gl_Position=u_vp*vec4(p,1.); }`;
const HOUSE_FS = HEAD + TAIL + `
in vec3 v_w,v_n; in vec4 v_f; flat in vec3 v_h; out vec4 o; uniform sampler2D u_orn;
vec3 warm(float r){ return r<.46?vec3(1.,.68,.36):r<.72?vec3(1.,.55,.25):r<.90?vec3(1.,.79,.54):r<.97?vec3(.66,.80,1.):vec3(1.,.44,.28); }
void main(){
  float kind=v_h.y, s=v_h.z, y=v_f.y; vec3 c;
  vec3 tint=s<.22?vec3(.60,.52,.46):s<.45?vec3(.55,.43,.40):s<.68?vec3(.45,.47,.53):s<.86?vec3(.58,.48,.38):vec3(.38,.46,.47);
  if(kind>4.5){ c=vec3(.10,.10,.12)*(u_amb+u_sun*.4)+vec3(.22,.13,.07)*u_lamp.r*wave(v_w)*smoothstep(.3,1.05,v_w.y); }
  else if(v_n.y>.5){                                                // крыша
    vec2 e=min(v_f.xy,v_f.zw-v_f.xy); float edge=min(e.x,e.y), rim=1.-smoothstep(.05,.09,edge), sh=smoothstep(.09,.34,edge);
    vec3 snow=vec3(.80,.81,.88), tar=vec3(.20,.19,.21); vec3 alb=mix(tar,snow,u_k.z*(kind>3.5?.9:1.));
    alb*=mix(.74,1.,sh); alb=mix(alb,mix(tint*.8,snow*1.05,u_k.z),rim); alb*=.92+.12*h21(floor(v_w.xz*1.7));
    c=alb*(u_amb*1.10+u_sun*max(L.y,0.)*1.3+u_lamp*.012);
  } else {
    float sun=max(dot(v_n,L),0.); vec3 alb=tint;
    float x=v_f.x, len=v_f.z, n=max(1.,floor(len/(kind>2.5?.42:.34))), p=len/n, fl=.3;
    vec2 g=vec2(x/p,y/fl), id=floor(g), f=fract(g), w=fwidth(g); float far=smoothstep(.35,.9,max(w.x,w.y));
    bool blind=kind<.5&&len<1.6, roofBox=kind>3.5; float col=mod(id.x+floor(s*7.),3.); bool lodge=kind<1.5&&col<.5&&!blind;
    vec2 a=lodge?vec2(.06,.40):vec2(.24,.30), b=lodge?vec2(.94,.90):vec2(.76,.84); w=max(w*.75,.012);
    float m=smoothstep(a.x-w.x,a.x+w.x,f.x)*(1.-smoothstep(b.x-w.x,b.x+w.x,f.x))*smoothstep(a.y-w.y,a.y+w.y,f.y)*(1.-smoothstep(b.y-w.y,b.y+w.y,f.y));
    m*=step(id.y*fl+fl,v_h.x-.02);
    if(blind){ m=0.; float q=x/len, z=texture(u_orn,vec2(q,y/len*.5)).r, fade=smoothstep(.12,.2,y)*(1.-smoothstep(v_h.x-.2,v_h.x-.1,y)); alb*=.90; alb=mix(alb,alb*1.26+.015,z*fade); }
    if(roofBox)m=0.;
    float seam=(1.-smoothstep(.0,.03+w.y,f.y))*.5+(1.-smoothstep(.0,.03+w.x,f.x))*.35; alb*=1.-seam*(1.-far)*(blind?.18:.35);
    if(lodge)alb=mix(alb,alb*1.22,(1.-smoothstep(.38,.40,f.y))*(1.-far));
    float ledge=smoothstep(a.y-.10-w.y,a.y-.10+w.y,f.y)*(1.-smoothstep(a.y-w.y,a.y+w.y,f.y))*smoothstep(a.x-.05-w.x,a.x-.05+w.x,f.x)*(1.-smoothstep(b.x+.05-w.x,b.x+.05+w.x,f.x)); if(!blind&&!roofBox)alb=mix(alb,vec3(.8,.81,.88),ledge*u_k.z*(1.-far)*step(id.y*fl+fl,v_h.x-.02));
    vec2 vn=floor(v_n.xz+.5); float r=h21(id+s*vec2(371.,97.)+vn*13.), up=wave(v_w), on=step(r,u_k.y*(id.y<.5?.5:1.)*clamp(up*1.6-h21(id.yx+s*31.)*.6,0.,1.));
    float hue=h21(id*1.7+s*51.+vn.yx*7.), lum=.55+.9*h21(id*3.1+s*17.);
    float ao=mix(.50,1.,smoothstep(0.,1.3,y));
    c=alb*(u_amb*(.60+.22*v_n.z)*ao+u_sun*sun*1.25);
    float road=exp(-max(0.,abs(v_w.x)-3.2)*.35)*step(${(END - 2).toFixed(1)},v_w.z);
    c+=alb*u_lamp*exp(-y*1.7)*(.10+.42*road)*up;
    vec2 q=(f-a)/(b-a); float cur=h21(id*2.3+s*7.), cw=cur<.7?.30*cur+.06:0., drape=max(1.-smoothstep(cw,cw+.05,q.x),smoothstep(1.-cw-.05,1.-cw,q.x));   // шторы по краям, свет от люстры
    vec3 glass=u_amb*.10+u_haze*.05, light=warm(hue)*lum*(.62+.55*q.y-.22*abs(q.x-.5))*1.85; light=mix(light,light*vec3(.62,.50,.46),drape*(1.-far)); light*=1.-.5*(1.-smoothstep(.0,.03+w.x,abs(q.x-.5)))*(1.-far);
    c=mix(c,mix(glass,light,on),m*(1.-far));
    float mean=blind||roofBox?0.:.27; c=mix(c,c*(1.-mean)+mix(glass,vec3(1.,.66,.36)*1.25,u_k.y*up)*mean,far);
    if(abs(v_w.x)<6.&&v_n.x*v_w.x<0.&&y<.27&&kind<1.5&&v_w.z>${END.toFixed(1)}){  // витрины вдоль проспекта
      float j=floor(v_w.z/1.15), hq=h11(j*7.3+s*91.), gap=smoothstep(.03,.06,.5-abs(fract(v_w.z/1.15)-.5)), vit=gap*smoothstep(.02,.05,y)*(1.-smoothstep(.22,.25,y));
      float vx=fract(v_w.z/1.15), vk=1.-far, thing=step(y,.075+.075*h11(floor(vx*13.)+j*3.7))*step(.35,h11(floor(vx*13.)*1.9+j)); vec3 vc=hq<.62?vec3(1.,.74,.42):hq<.86?vec3(1.,.84,.64):vec3(.78,.86,.78);
      vc*=mix(.62,1.22,smoothstep(.05,.24,y))*(1.-.55*thing*vk)*(1.-.62*vk*max(1.-smoothstep(.008,.014+fwidth(vx),abs(vx-.36)),1.-smoothstep(.008,.014+fwidth(vx),abs(vx-.66)))); c=mix(c,vc*(1.0+.4*hq)*(.22+u_lamp.r*.9*up),vit*step(.16,hq));
    }
  }
  o=vec4(done(c,v_w),1.);
}`;
const GROUND_VS = HEAD + `in vec2 a_pos; out vec3 v_w; void main(){ v_w=vec3(a_pos.x,0.,a_pos.y); gl_Position=u_vp*vec4(v_w,1.); }`;
const GROUND_FS = HEAD + TAIL + `
in vec3 v_w; out vec4 o; uniform sampler2D u_ao; uniform float u_home;
float line(float v,float c,float h,float w){return 1.-smoothstep(h-w,h+w,abs(v-c));}
void main(){
  vec2 p=v_w.xz; float w=max(fwidth(p.x),fwidth(p.y))*.7+.02;
  float X=abs(mod(p.x+12.,24.)-12.), Z=abs(mod(p.y+9.,18.)-9.); bool mid=abs(p.x)<12.;
  float past=1.-smoothstep(${(END - .8).toFixed(1)},${(END + .8).toFixed(1)},p.y), plaza=past*step(${(HOME.z - 3).toFixed(1)},p.y)*step(abs(p.x),17.);
  float ave=line(p.x,0.,1.5,w)*(1.-past), sx=mid?0.:line(X,0.,.78,w), sz=line(Z,0.,.78,w); float road=max(ave,max(sx,sz));
  float walk=max(line(p.x,0.,2.75,w)*(1.-past),max(mid?0.:line(X,0.,1.15,w),line(Z,0.,1.15,w))); walk=max(walk,plaza*.55);
  float n=h21(floor(p*2.3)); vec3 snow=vec3(.78,.79,.87)*(.95+.06*n), grass=vec3(.17,.20,.13)*(.8+.4*n), asph=mix(vec3(.15,.15,.17),vec3(.25,.245,.28),u_k.z*.8);
  vec3 alb=mix(mix(grass,snow,u_k.z),mix(vec3(.30,.29,.30),vec3(.50,.49,.55),u_k.z),walk); alb=mix(alb,asph,road);
  float tr=ave*(line(abs(p.x),.36,.17,w)+line(abs(p.x),.92,.17,w)); alb*=1.-.20*tr*u_k.z;
  float dash=line(abs(p.x),.64,.016,w)*step(.45,fract(p.y*.55)), axis=line(p.x,0.,.028,w), cross=line(Z,1.18,.17,w)*step(.42,fract(p.x*2.6)); float paint=ave*max(max(axis,dash)*(1.-line(Z,0.,1.45,w)),cross);
  alb=mix(alb,vec3(.72),paint*.62*clamp(.09/w,0.,1.));
  vec2 uv=(p-vec2(-100.,-190.))/vec2(200.,214.); float ao=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.?texture(u_ao,uv).r:1.;
  vec3 c=alb*(u_amb*ao*.92+u_sun*L.y*ao*.8); float up=wave(v_w);
  float lz=mod(p.y-14.,5.); lz=min(lz,5.-lz); float la=exp(-(pow(abs(p.x)-1.72,2.)*.75+lz*lz*.42))*step(${(END - 3).toFixed(1)},p.y);       // круги света под фонарями
  float st=(mid?0.:exp(-X*X*.6))*.5+exp(-Z*Z*.6)*.42;
  c+=alb*u_lamp*(la*1.2+.14*ave+st*.42*(1.-past*.6))*up;
  vec2 q=vec2(max(abs(p.x)-${(HOME.w / 2 - .6).toFixed(2)},0.),p.y+${(-FRONT).toFixed(2)}); if(q.y>0.)c+=alb*vec3(1.,.60,.30)*u_home*(exp(-(q.x*q.x*.22+q.y*q.y*.055))*1.15+exp(-(p.x*p.x*.5+q.y*q.y*.10))*1.5);  // свет из окон нашего дома
  float d=distance(v_w,u_eye), far=smoothstep(60.,150.,d); vec2 i=floor(p/2.1); float r=h21(i);
  c=mix(c,u_amb*.30+vec3(1.,.62,.36)*u_lamp.r*(.05+.55*step(.72,r)*(.4+r)),far*step(p.y,-168.)*.8);
  o=vec4(done(c,v_w),1.);
}`;
const TREE_VS = HEAD + `
in vec2 a_pos; in vec4 i_a; out vec3 v_w; out vec2 v_uv; flat out float v_s;
void main(){ float s=i_a.w; vec3 up=normalize(mix(vec3(0.,1.,0.),u_up,.38)), w=vec3(i_a.x,0.,i_a.y)+u_right*a_pos.x*i_a.z*.4*(s>.5?-1.:1.)+up*a_pos.y*i_a.z; w.x+=sin(u_t*.6+s*40.+w.z)*.010*a_pos.y; v_w=w; v_s=s; float k=floor(fract(s*7.31)*3.); v_uv=vec2((k+a_pos.x*.5+.5)/3.,a_pos.y); gl_Position=u_vp*vec4(w,1.); }`;
const TREE_FS = HEAD + TAIL + `
in vec3 v_w; in vec2 v_uv; flat in float v_s; out vec4 o; uniform sampler2D u_tree;
void main(){
  vec4 t=texture(u_tree,vec2(v_uv.x,1.-v_uv.y)); if(t.a<.06)discard; vec2 k=t.rg/t.a;
  vec3 bark=mix(vec3(.13,.10,.11),vec3(.76,.78,.88),k.r), leaf=mix(vec3(.05,.09,.04),vec3(.19,.27,.10),k.r)*(.85+.3*v_s); vec3 alb=mix(bark,leaf,k.g);
  float near=abs(v_w.x)<4.?1.:.28; vec3 c=alb*(u_amb*(.55+.35*v_uv.y)+u_sun*(.35+.5*v_uv.x)*.8); c+=alb*u_lamp*near*exp(-abs(v_w.y-.8)*1.1)*.62*wave(v_w);
  o=vec4(done(c,v_w),min(1.,t.a*1.35));
}`;
const BULB_FS = HEAD + `
in vec3 v_w; in vec2 v_uv; flat in float v_s; out vec4 o; uniform sampler2D u_bulb; uniform float u_fest;
void main(){ float t=texture(u_bulb,vec2(v_uv.x,1.-v_uv.y)).r; if(t<.01)discard; float tw=.86+.14*sin(u_t*1.3+v_s*50.+v_uv.y*9.); o=vec4(vec3(1.,.58,.25)*t*t*(1.6-t*.4)*tw*u_fest*wave(v_w)*(1.-fogK(v_w)*.75),0.); }`;
// светящиеся точки: фонари, окна друзей, ореол вывески, машины. Складываются с картинкой
const GLOW_VS = HEAD + `
in vec2 a_pos; in vec4 i_a,i_c; out vec2 v_p; out vec4 v_c;
void main(){ vec3 w=i_a.xyz; v_p=a_pos; float d=distance(w,u_eye), s=i_a.w*(1.+d*.012), lamp=step(0.,i_c.a); v_c=vec4(i_c.rgb*abs(i_c.a)*mix(1.,u_lamp.r*wave(w),lamp)*mix(.25,1.,1.-fogK(w)),1.); w+=(u_right*a_pos.x+u_up*a_pos.y)*s; gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0004*gl_Position.w; }`;
const CAR_MOVE = `
in vec4 i_a; in vec3 i_b;
float seen(){ return abs(i_a.x)<1.5&&fract(i_b.z*7.13)>u_cars?0.:1.; }     // на нашем проспекте машин к ночи всё меньше
vec4 ride(){ float q=fract(i_b.z+u_t*i_b.y/i_b.x), go=q*i_b.x; return vec4(i_a.x+i_a.z*go,i_a.y+i_a.w*go,q,1.); }`;
const CAR_VS = HEAD + `in vec2 a_pos;` + CAR_MOVE + ` out vec2 v_p; out vec4 v_c;
void main(){ vec4 r=ride(); vec3 dir=vec3(i_a.z,0.,i_a.w), w=vec3(r.x,.075,r.y); bool to=dot(dir,u_eye-w)>0.; w+=dir*(to?.23:-.23);
  float d=distance(w,u_eye), ends=smoothstep(0.,.02,r.z)*(1.-smoothstep(.98,1.,r.z)); vec3 c=to?vec3(1.,.84,.64)*1.05:vec3(1.,.13,.07)*.9;
  v_p=a_pos; v_c=vec4(c*ends*mix(.35,1.,1.-fogK(w))*(.35+.65*u_lamp.r)*step(.02,u_lamp.r+.05),2.); float s=(to?.30:.24)*(1.+d*.010)*seen(); w+=(u_right*a_pos.x+u_up*a_pos.y*(a_pos.y<0.?1.9:1.))*s; gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`;
const BODY_VS = HEAD + `in vec3 a_pos,a_nrm;` + CAR_MOVE + ` out vec3 v_w,v_n,v_o; flat out float v_s;
void main(){ vec4 r=ride(); vec2 d=i_a.zw; vec3 p=a_pos; p*=smoothstep(0.,.012,r.z)*(1.-smoothstep(.988,1.,r.z))*seen(); vec3 w=vec3(r.x+d.x*p.z-d.y*p.x,p.y,r.y+d.y*p.z+d.x*p.x); v_w=w; v_o=a_pos; v_n=vec3(d.x*a_nrm.z-d.y*a_nrm.x,a_nrm.y,d.y*a_nrm.z+d.x*a_nrm.x); v_s=i_b.z; gl_Position=u_vp*vec4(w,1.); }`;
const BODY_FS = HEAD + TAIL + `in vec3 v_w,v_n,v_o; flat in float v_s; out vec4 o;
void main(){ float s=fract(v_s*13.7); vec3 a=s<.3?vec3(.62,.62,.66):s<.5?vec3(.10,.10,.13):s<.68?vec3(.32,.33,.38):s<.82?vec3(.34,.09,.09):s<.92?vec3(.12,.18,.30):vec3(.55,.46,.34); bool cab=v_o.y>.098; if(cab&&v_n.y<.5)a=vec3(.16,.19,.24); if(v_n.y>.5&&cab)a=mix(a,vec3(.8,.81,.88),u_k.z*.75);
  vec3 c=a*(u_amb*(.55+.45*v_n.y)+u_sun*max(dot(v_n,L),0.)+u_lamp*(.25+.45*max(v_n.y,0.))*.7*exp(-abs(v_w.x)*.03)); o=vec4(done(c,v_w),1.); }`;
const GLOW_FS = `in vec2 v_p; in vec4 v_c; out vec4 o;
void main(){ float r=length(v_p); if(r>1.)discard; float k=exp(-r*r*26.)*1.6+exp(-r*r*5.)*.26*(1.-r); if(v_c.a>1.5){ float a=length(v_p-vec2(.26,0.)), b=length(v_p+vec2(.26,0.)); k=exp(-a*a*52.)*1.35+exp(-b*b*52.)*1.35+exp(-r*r*5.)*.16*(1.-r); if(v_p.y<0.)k+=(exp(-pow(v_p.x-.26,2.)*60.)+exp(-pow(v_p.x+.26,2.)*60.))*exp(-v_p.y*v_p.y*3.6)*.14*(1.-r); } o=vec4(v_c.rgb*k,0.); }`;
const SKY_VS = `in vec2 a_pos; out vec2 v_p; void main(){ v_p=a_pos; gl_Position=vec4(a_pos,1.,1.); }`;
const SKY_FS = HEAD + TAIL + `
in vec2 v_p; out vec4 o; uniform mat4 u_inv; uniform vec3 u_top,u_mid,u_low,u_hill,u_glow; uniform vec4 u_s; uniform sampler2D u_ridge,u_noise;
void main(){
  vec4 a=u_inv*vec4(v_p,1.,1.); vec3 d=normalize(a.xyz/a.w-u_eye); float az=atan(d.x,-d.z), el=d.y/length(d.xz);
  float side=u_s.y>.5?-az:az, warm=clamp(.5+side*.8,0.,1.);
  vec3 low=mix(u_low,u_low*vec3(1.12,.98,.88),warm); vec3 c=mix(low,u_mid,smoothstep(.02,.32,el)); c=mix(c,u_top,smoothstep(.20,.74,el));
  float n=texture(u_noise,vec2(az*.42+u_t*.0011,el*2.3)).r*.6+texture(u_noise,vec2(az*.95-u_t*.0016,el*5.1+.3)).g*.4;
  float cl=smoothstep(.50,.80,n)*smoothstep(.10,.22,el)*(1.-smoothstep(.35,.75,el)); c=mix(c,mix(u_low*1.02,u_mid,.38),cl*.40*(1.-u_s.z*.6));
  if(u_s.z>.01&&el>.1){ vec2 q=vec2(az,el)*vec2(70.,64.), i=floor(q), f=fract(q)-.5; float r=h21(i); float st=step(.90,r)*smoothstep(.10,.0,length(f-(vec2(fract(r*31.),fract(r*57.))-.5)*.7)); c+=vec3(.9,.92,1.)*st*(.35+.65*fract(r*91.))*u_s.z*smoothstep(.16,.5,el)*(.8+.2*sin(u_t*2.+r*90.))*.55; }
  vec2 uv=vec2((az+.045)/1.6406+.5,1.-el/.2053); if(el<.205&&el>-.02){ vec4 m=texture(u_ridge,vec2(uv.x,clamp(uv.y,.004,.996)));
    float tip=smoothstep(.04,.17,el); vec3 hill=u_hill*m.b*1.05+u_glow*(m.r*u_s.x*mix(.18,1.,tip)+m.g*u_s.y)*1.35+u_hill*.06*m.a; float hz=exp(-max(el,0.)*21.); vec3 far=mix(u_haze,low,.30)*m.a; hill=mix(hill,far,clamp(hz*.96+.05,0.,1.)); c=c*(1.-m.a)+hill; }
  if(el<.012)c=mix(u_haze,c,clamp(el/.012,0.,1.));
  o=vec4(tone(c)+(h21(gl_FragCoord.xy)-.5)/255.,1.);
}`;
const SNOW_VS = HEAD + `
in vec2 a_pos; in vec4 i_a; out vec2 v_p; out float v_a;
void main(){ vec3 b=vec3(16.,12.,20.), v=vec3(sin(u_t*.35+i_a.w*30.)*.5+u_t*.22,-u_t*(.55+i_a.w*.5),u_t*.05), w=mod(i_a.xyz*b+v-u_eye,b)-b*.5; float d=length(w); w+=u_eye; v_p=a_pos; v_a=smoothstep(.6,2.2,d)*(1.-smoothstep(6.,9.5,d)); w+=(u_right*a_pos.x+u_up*a_pos.y)*(.014+.016*i_a.w); gl_Position=u_vp*vec4(w,1.); }`;
const SNOW_FS = HEAD + `in vec2 v_p; in float v_a; out vec4 o; uniform float u_fall; void main(){ float k=smoothstep(1.,.2,length(v_p))*v_a*u_fall; vec3 c=pow(u_amb*1.5+u_lamp*.35,vec3(.4545)); o=vec4(min(c,1.)*k*.8,k*.55); }`;
// Дом 40×40. a_m: 0 камень, 1 фасад, 2 снег, 3 тёмный металл, 4 буквы, 5 торец букв
const HOME_VS = HEAD + `in vec3 a_pos,a_nrm,a_uv; out vec3 v_w,v_n; out vec2 v_uv; flat out float v_m; void main(){ v_w=a_pos; v_n=a_nrm; v_uv=a_uv.xy; v_m=a_uv.z; gl_Position=u_vp*vec4(a_pos,1.); }`;
const HOME_FS = HEAD + TAIL + `in vec3 v_w,v_n; in vec2 v_uv; flat in float v_m; out vec4 o; uniform sampler2D u_face,u_sign; uniform float u_home,u_on;
void main(){ vec3 c; vec3 snow=vec3(.80,.81,.88); float al=1.;
  if(v_m>3.5){ vec2 uv=vec2(v_uv.x,1.-v_uv.y); float m=texture(u_sign,uv).r, aw=fwidth(m)*.8+.001; al=smoothstep(.45-aw,.45+aw,m); if(al<.02)discard; float cap=(1.-texture(u_sign,uv-vec2(0.,.045)).r)*u_k.z; if(v_m>4.5){ c=vec3(.16,.11,.10)*(u_amb+u_sun*.6)+vec3(.55,.26,.10)*u_on*.55; }
    else { vec3 off=vec3(.86,.80,.74)*(u_amb*.9+u_sun*.7); c=mix(off,vec3(1.,.74,.44)*(1.75+.55*v_uv.y),u_on); c=mix(c,snow*(u_amb*1.2+u_sun)+vec3(1.,.72,.45)*u_on*.8,smoothstep(.3,.8,cap)); } }
  else { float y=v_w.y, d=v_w.z+${(-FRONT).toFixed(2)}; vec3 alb=v_m>2.5?vec3(.09,.08,.10):v_m>1.5?mix(vec3(.24,.23,.25),snow,u_k.z):vec3(.50,.43,.42), e=vec3(0.);
    if(v_m>.5&&v_m<1.5){ vec2 uv=vec2(v_uv.x,(1.-v_uv.y)*.5); alb=pow(texture(u_face,uv).rgb,vec3(2.2)); e=pow(texture(u_face,uv+vec2(0.,.5)).rgb,vec3(2.2)); vec2 id=floor(vec2(v_uv.x*6.,v_uv.y*3.)); float r=h21(id+3.7), k=smoothstep(r*.86,r*.86+.12,u_home); if(id.y<.5)k=max(k,min(1.,u_home*3.)); e*=k; }
    float sun=max(dot(v_n,L),0.); c=alb*(u_amb*(.62+.30*v_n.y+.16*v_n.z)*mix(.6,1.,smoothstep(0.,1.4,y))+u_sun*sun)+alb*vec3(1.,.60,.32)*(u_lamp.r*.16*wave(v_w)+u_home*.42*exp(-y*.55))*(v_n.z>.5||v_m>2.5?1.:.4)+alb*vec3(1.,.62,.32)*u_on*.55*smoothstep(${(HOME.h - 1.2).toFixed(2)},${(HOME.h + .3).toFixed(2)},y)*max(v_n.y,.35)+e*2.1; }
  o=vec4(done(c,v_w),al); }`;
// Следы друзей: свет, который тянется за машиной, как на снимке с долгой выдержкой
const TRAIL_VS = HEAD + `in vec4 a_pos; in vec3 a_way; out vec2 v_s; flat out float v_id; void main(){ vec3 w=vec3(a_pos.x,.06,a_pos.y); float d=distance(w,u_eye), h=max(.30,d*.0085); w.xz+=a_pos.zw*a_way.y*h; v_s=vec2(a_way.x,a_way.y*max(1.,h/.30*.55)); v_id=a_way.z; gl_Position=u_vp*vec4(w,1.); gl_Position.z-=.0008*gl_Position.w; }`;
const TRAIL_FS = HEAD + `in vec2 v_s; flat in float v_id; out vec4 o; uniform float u_go[6]; uniform float u_trail;
void main(){ int i=int(v_id+.5); float go=u_go[i], s=v_s.x; if(s>go||u_trail<=0.)discard; float a=v_s.y; float core=exp(-a*a*34.), halo=exp(-a*a*5.)*.20*(1.-min(1.,a*a*.9)); float back=go-s, tail=.50+.50*exp(-back*.05), head=exp(-back*back*.6)*1.6; vec3 col=mix(vec3(1.,.63,.28),vec3(1.,.42,.22),mod(v_id,2.)); o=vec4((mix(col,vec3(1.,.90,.74),core*.7)*(core+halo)*tail+col*head*(core+halo*2.))*u_trail*smoothstep(0.,1.2,s),0.); }`;

/* ---------- сетки ---------- */
function box(x0, x1, y0, y1, z0, z1, faces = 'xXYzZ') {              // грани: x левая, X правая, Y верх, z дальняя, Z ближняя
  const p = [], n = [], uv = [], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (const f of faces) {
    const ax = 'xyz'.indexOf(f.toLowerCase()), s = f === f.toLowerCase() ? -1 : 1, u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1, q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    const cross = ax === 0 ? -1 : ax === 1 ? -1 : 1; if (cross * s < 0) q.reverse();
    for (const [a, b] of q) { const c = [0, 0, 0], m = [0, 0, 0]; c[ax] = s > 0 ? hi[ax] : lo[ax]; c[u] = a ? hi[u] : lo[u]; c[v] = b ? hi[v] : lo[v]; m[ax] = s; p.push(...c); n.push(...m); uv.push(a, b); }
  }
  return { p, n, uv };
}
const QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), CARD = new Float32Array([-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]);

export const SIGN = { w: 9.4, h: 9.4 * 300 / 1140, y: HOME.h + .55, z: FRONT - .5 };   // вывеска вместе с полями картинки
function homeMesh() {
  const P = [], N = [], U = [], { x, w, h } = HOME, z0 = HOME.z - HOME.d / 2, z1 = FRONT, put = (b, m, own) => { P.push(...b.p); N.push(...b.n); for (let i = 0; i < b.uv.length; i += 2) U.push(b.uv[i], b.uv[i + 1], m); };
  put(box(x - w / 2, x + w / 2, 0, h, z0, z1, 'xXz'), 0); put(box(x - w / 2, x + w / 2, 0, h, z0, z1, 'Z'), 1); put(box(x - w / 2 - .06, x + w / 2 + .06, h, h + .16, z0 - .06, z1 + .06, 'xXzZ'), 0); put(box(x - w / 2 - .06, x + w / 2 + .06, h, h + .165, z0 - .06, z1 + .06, 'Y'), 2);
  put(box(-1.5, 1.5, 1.02, 1.12, z1, z1 + .95, 'xXZ'), 3); put(box(-1.5, 1.5, 1.02, 1.17, z1, z1 + .95, 'Y'), 2); put(box(-1.1, 1.1, 0, .07, z1, z1 + .8), 0); put(box(-1.35, 1.35, 0, .035, z1, z1 + 1.1), 0);
  for (const s of [-1.42, 1.42]) put(box(s - .025, s + .025, 0, 1.05, z1 + .85, z1 + .9), 3);
  const { w: sw, h: sh, y, z } = SIGN;                              // каркас вывески
  for (let i = 0; i <= 8; i++) { const a = -sw * .44 + sw * .88 * i / 8; put(box(a - .025, a + .025, h + .1, y + sh * .82, z - .42, z - .37), 3); put(box(a - .02, a + .02, h + .1, h + .16, z - .9, z - .37), 3); }
  for (const k of [.2, .5, .8]) put(box(-sw * .46, sw * .46, y + sh * k - .02, y + sh * k + .02, z - .42, z - .37), 3);
  for (let i = 0; i < 5; i++) put(box(-sw / 2, sw / 2, y, y + sh, z - .07 * i, z - .07 * i, 'Z'), i ? 5 : 4);      // спереди назад: закрытое не рисуется дважды
  return { p: new Float32Array(P), n: new Float32Array(N), u: new Float32Array(U) };
}

export function createCity(canvas, { ridge, winter = 1, fest = 1 } = {}) {
  const town = plan(); let W = 0, H = 0, DPR = 1;
  const pace = pacer(navigator.deviceMemory <= 4 ? [.8, .62] : [1, .8, .62], () => fit());
  const surface = new Surface(canvas, build, { alpha: false, antialias: true }); if (!surface.ok) return null;
  const fit = () => { const top = Math.min(DPR, Math.sqrt(3.6e6 / (W * H))); surface.size(W, H, Math.max(top * pace.k, Math.min(top, 1) * .8)); };
  const cam = { eye: [0, 5, 8], vp: null }, ways = friends.map(f => route(f.path));

  async function build(gl) {
    const picture = ridge();
    const [house, ground, tree, bulb, glow, car, body, sky, snow, home, trail] = await programs(gl, [[HOUSE_VS, HOUSE_FS], [GROUND_VS, GROUND_FS], [TREE_VS, TREE_FS], [TREE_VS, BULB_FS], [GLOW_VS, GLOW_FS], [CAR_VS, GLOW_FS], [BODY_VS, BODY_FS], [SKY_VS, SKY_FS], [SNOW_VS, SNOW_FS], [HOME_VS, HOME_FS], [TRAIL_VS, TRAIL_FS]]);
    const flat = (l, fn) => new Float32Array(l.flatMap(fn)), hs = town.houses, unit = box(-.5, .5, 0, 1, -.5, .5), own = homeMesh();
    const houses = mesh(gl, house, { a_pos: { data: new Float32Array(unit.p), size: 3 }, a_nrm: { data: new Float32Array(unit.n), size: 3 }, i_a: { data: flat(hs, h => [h.x, h.z, h.w, h.d]), size: 4, divisor: 1 }, i_b: { data: flat(hs, h => [h.h, h.kind, h.s, 0]), size: 4, divisor: 1 }, i_y: { data: flat(hs, h => [h.y || 0]), size: 1, divisor: 1 } });
    const floor = mesh(gl, ground, { a_pos: { data: new Float32Array([-400, 30, 400, 30, 400, -640, -400, 30, 400, -640, -400, -640]), size: 2 } });
    const wood = [...town.avenue, ...town.trees], trees = mesh(gl, tree, { a_pos: { data: CARD, size: 2 }, i_a: { data: flat(wood, t => t), size: 4, divisor: 1 } });
    const bulbs = mesh(gl, bulb, { a_pos: { data: CARD, size: 2 }, i_a: { data: flat(town.avenue, t => t), size: 4, divisor: 1 } });
    const lamps = mesh(gl, glow, { a_pos: { data: QUAD, size: 2 }, i_a: { data: flat(town.lamps, l => [l[0], l[2], l[1], l[3] * .62]), size: 4, divisor: 1 }, i_c: { data: flat(town.lamps, l => [1, .66, .36, l[3] > .9 ? 1.1 : .7]), size: 4, divisor: 1 } });
    const spots = 12, lit = new Float32Array(spots * 4), where = new Float32Array(spots * 4);
    friends.forEach((f, i) => { where.set([f.x, f.y, f.face + .05, .95], i * 4); }); for (let i = 0; i < 5; i++) where.set([-SIGN.w * .36 + SIGN.w * .18 * i, SIGN.y + SIGN.h * .5, SIGN.z - .1, 3.1], (6 + i) * 4); where.set([0, .6, FRONT + .5, 2.6], 11 * 4);
    const marks = mesh(gl, glow, { a_pos: { data: QUAD, size: 2 }, i_a: { data: where, size: 4, divisor: 1 }, i_c: { data: lit, size: 4, divisor: 1, dynamic: true } });
    const cars4 = flat(town.cars, c => c.slice(0, 4)), cars3 = flat(town.cars, c => c.slice(4));
    const cars = mesh(gl, car, { a_pos: { data: QUAD, size: 2 }, i_a: { data: cars4, size: 4, divisor: 1 }, i_b: { data: cars3, size: 3, divisor: 1 } });
    const low = box(-.09, .09, .02, .1, -.22, .22), cab = box(-.075, .075, .1, .155, -.12, .1);
    const bodies = mesh(gl, body, { a_pos: { data: new Float32Array([...low.p, ...cab.p]), size: 3 }, a_nrm: { data: new Float32Array([...low.n, ...cab.n]), size: 3 }, i_a: { data: cars4, size: 4, divisor: 1 }, i_b: { data: cars3, size: 3, divisor: 1 } });
    const dome = mesh(gl, sky, { a_pos: { data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 } });
    const flakes = mesh(gl, snow, { a_pos: { data: QUAD, size: 2 }, i_a: { data: new Float32Array(2400).map((_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1), size: 4, divisor: 1 } });
    const nest = mesh(gl, home, { a_pos: { data: own.p, size: 3 }, a_nrm: { data: own.n, size: 3 }, a_uv: { data: own.u, size: 3 } });
    const line = ribbon(ways), tracks = mesh(gl, trail, { a_pos: { data: line.p, size: 4 }, a_way: { data: line.s, size: 3 } });

    const tex = (unit, set) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); set(); return t; };
    const par = (min, wrapS, wrapT = wrapS) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT); };
    const image = (unit, src, wrap = gl.CLAMP_TO_EDGE) => tex(unit, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); par(gl.LINEAR_MIPMAP_LINEAR, wrap, gl.CLAMP_TO_EDGE); });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    image(0, await picture, gl.MIRRORED_REPEAT);
    tex(1, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, clouds()); par(gl.LINEAR, gl.REPEAT); });
    tex(2, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shade(town)); par(gl.LINEAR, gl.CLAMP_TO_EDGE); });
    const [wooden, strings] = forest(winter); image(3, wooden); image(4, strings); image(5, facade()); image(6, sign()); tex(7, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ornament()); gl.generateMipmap(gl.TEXTURE_2D); par(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE, gl.REPEAT); });

    const all = [house, ground, tree, bulb, glow, car, body, sky, snow, home, trail], units = { u_ridge: 0, u_noise: 1, u_ao: 2, u_tree: 3, u_bulb: 4, u_face: 5, u_sign: 6, u_orn: 7 };
    for (const p of all) { gl.useProgram(p.p); for (const n in units) if (p.u[n]) gl.uniform1i(p.u[n], units[n]); }
    const go = new Float32Array(6);
    return s => {
      const m = moodAt(s.time), on = s.sign ?? 1, inside = s.home ?? 0;
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const p of all) {
        gl.useProgram(p.p); const u = p.u;
        gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_eye, cam.eye); gl.uniform1f(u.u_t, s.t); gl.uniform1f(u.u_wave, s.wave ?? 999); gl.uniform3fv(u.u_haze, m.haze); gl.uniform3fv(u.u_amb, m.amb); gl.uniform3fv(u.u_sun, m.sun);
        gl.uniform3f(u.u_lamp, m.lamp, m.lamp * .62, m.lamp * .34); gl.uniform4f(u.u_k, m.fog, m.win, winter, s.exposure ?? 1.55); gl.uniform3fv(u.u_right, cam.right); gl.uniform3fv(u.u_up, cam.up); gl.uniform1f(u.u_home, inside); gl.uniform1f(u.u_on, on); gl.uniform1f(u.u_cars, s.cars ?? 1);
      }
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(home.p); nest.draw(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(house.p); houses.draw(hs.length); gl.useProgram(body.p); bodies.draw(town.cars.length);
      gl.disable(gl.CULL_FACE); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(tree.p); trees.draw(wood.length); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE);
      gl.useProgram(ground.p); floor.draw();
      gl.depthFunc(gl.LEQUAL); gl.useProgram(sky.p); gl.uniformMatrix4fv(sky.u.u_inv, false, cam.inv); gl.uniform3fv(sky.u.u_top, m.top); gl.uniform3fv(sky.u.u_mid, m.mid); gl.uniform3fv(sky.u.u_low, m.low); gl.uniform3fv(sky.u.u_hill, m.hill); gl.uniform3fv(sky.u.u_glow, m.glow); gl.uniform4f(sky.u.u_s, m.dusk, m.dawn, m.star, 0); dome.draw(); gl.depthFunc(gl.LESS);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE);
      if (s.go) { s.go.forEach((k, i) => { go[i] = k * ways[i].length; }); gl.useProgram(trail.p); gl.uniform1fv(trail.u.u_go, go); gl.uniform1f(trail.u.u_trail, s.trail ?? 1); tracks.draw(); }
      if (fest && m.lamp > .02) { gl.depthFunc(gl.LEQUAL); gl.useProgram(bulb.p); gl.uniform1f(bulb.u.u_fest, Math.min(1, m.lamp)); bulbs.draw(town.avenue.length); gl.depthFunc(gl.LESS); }
      gl.useProgram(glow.p); if (m.lamp > .01) lamps.draw(town.lamps.length);
      for (let i = 0; i < 6; i++) { const k = s.friends ? s.friends[i] : 0; lit.set([1, .66, .34, -k * 1.5], i * 4); } for (let i = 6; i < 11; i++) lit.set([1, .46, .17, -on * .34], i * 4); lit.set([1, .60, .30, -inside * .9], 44); marks.update('i_c', lit); marks.draw(spots);
      if (m.lamp > .02) { gl.useProgram(car.p); cars.draw(town.cars.length); }
      if (winter) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(snow.p); gl.uniform1f(snow.u.u_fall, s.fall ?? 1); flakes.draw(600); }
      gl.depthMask(true);
      return true;
    };
  }

  return {
    get ready() { return surface.ready?.then(() => surface.ok); }, cam, pace, surface, friends,
    size(w, h, dpr) { W = w; H = h; DPR = dpr; fit(); },
    aim(eye, at, fov) {                                             // откуда и куда смотрим; fov: угол обзора по высоте
      const f = 1 / Math.tan(fov * Math.PI / 360), a = W / H, n = .3, r = 900, P = new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]), V = M4.lookAt(eye, at);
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

/* ---------- картинки, которые рисует сама страница ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const dice = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function clouds() {                                                 // облака: бесшовный мягкий шум
  const N = 128, o = new Uint8Array(N * N * 4), g = [4, 8, 16, 32].map((k, q) => Array.from({ length: k * k }, (_, i) => ((Math.sin(i * 12.9898 + q * 78.233) * 43758.5453) % 1 + 1) % 1));
  const at = (q, x, y) => { const k = 4 << q, a = g[q], fx = x * k, fy = y * k, ix = Math.floor(fx), iy = Math.floor(fy), s = t => t * t * (3 - 2 * t), u = s(fx - ix), v = s(fy - iy), p = (i, j) => a[((iy + j) % k) * k + (ix + i) % k]; return (p(0, 0) * (1 - u) + p(1, 0) * u) * (1 - v) + (p(0, 1) * (1 - u) + p(1, 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N, Y = y / N, v = at(0, X, Y) * .5 + at(1, X, Y) * .27 + at(2, X, Y) * .15 + at(3, X, Y) * .08, w = at(0, Y, X) * .4 + at(1, Y, X) * .3 + at(2, Y, X) * .2 + at(3, Y, X) * .1; o.set([v * 255, w * 255, 0, 255], (y * N + x) * 4); }
  return o;
}
function shade(town) {                                              // мягкая тень у подножия домов
  const [c, x] = sheet(800, 856), k = 4; x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 856); x.fillStyle = 'rgba(0,0,0,.13)';
  for (const h of town.houses) { if (h.kind > 3) continue; for (let e = .15; e < 1.2; e += .28) { const q = e * Math.min(1.25, .55 + h.h * .3); x.fillRect((h.x - h.w / 2 - q + 100) * k, (h.z - h.d / 2 - q + 190) * k, (h.w + 2 * q) * k, (h.d + 2 * q) * k); } }
  return c;
}
// Три дерева в ряд. Красный: сколько инея или света, зелёный: лист. Рядом такая же картинка с гирляндами
function forest(winter) {
  const CW = 320, CH = 400, [c, x] = sheet(CW * 3, CH), [b, y] = sheet(CW * 3, CH), r = dice(4040), R = (a, z) => a + (z - a) * r();
  y.globalCompositeOperation = 'lighter'; x.lineCap = y.lineCap = 'round';
  [[.5, 1, 74], [.36, 1.1, 80], [.62, .92, 66]].forEach(([wide, tall, first], n) => {
    const lines = Array.from({ length: 8 }, () => []), dots = [], tips = [];
    const grow = (px, py, a, len, d) => {
      const bend = R(-.24, .24), m = [px + Math.cos(a) * len * .5, py + Math.sin(a) * len * .5], q = [m[0] + Math.cos(a + bend) * len * .5, m[1] + Math.sin(a + bend) * len * .5];
      lines[d].push([px, py, ...m, ...q]); if (d < 5) for (let k = 0; k < len; k += 8.5) dots.push([px + (q[0] - px) * k / len + R(-1.6, 1.6), py + (q[1] - py) * k / len + R(-1.6, 1.6)]);
      if (d === 7) { tips.push(q); return; }
      const kids = d === 0 ? 5 : d < 3 ? 3 : r() < .55 ? 3 : 2;
      for (let i = 0; i < kids; i++) { const t = kids > 1 ? i / (kids - 1) * 2 - 1 : 0, k = d === 0 ? R(.62, 1) : R(.7, 1), from = [px + (q[0] - px) * k, py + (q[1] - py) * k]; let g = a + bend * .5 + t * wide * (d < 2 ? 1.25 : 1) + R(-.2, .2); g += (-Math.PI / 2 - g) * .10; grow(...from, g, len * R(.68, .84) * (i === kids - 1 && d === 0 ? tall : 1), d + 1); }
    };
    x.save(); y.save(); x.beginPath(); x.rect(n * CW, 0, CW, CH); x.clip(); x.translate(CW * (n + .5), CH - 2); y.translate(CW * (n + .5), CH - 2);
    grow(0, 0, -Math.PI / 2, first, 0);
    const draw = (l, w, style, dx, dy) => { x.strokeStyle = style; x.lineWidth = w; x.beginPath(); for (const p of l) { x.moveTo(p[0] + dx, p[1] + dy); x.quadraticCurveTo(p[2] + dx, p[3] + dy, p[4] + dx, p[5] + dy); } x.stroke(); };
    const width = [11, 7.4, 5, 3.4, 2.3, 1.6, 1.15, .9];
    lines.forEach((l, d) => draw(l, width[d], winter ? `rgb(${[30, 34, 44, 60, 84, 116, 150, 176][d]},0,0)` : 'rgb(24,0,0)', 0, 0));
    if (winter) lines.forEach((l, d) => d > 0 && draw(l, width[d] * .5, 'rgb(236,0,0)', -width[d] * .18, -width[d] * .28));
    else for (const [i, t] of tips.entries()) if (i % 2) { const v = 40 + r() * 190; x.fillStyle = `rgba(${v | 0},255,0,.92)`; x.beginPath(); x.ellipse(t[0], t[1], R(5, 10), R(4, 8), r() * 3, 0, 7); x.fill(); }
    for (const [px, py] of dots) { y.fillStyle = 'rgba(48,0,0,.30)'; y.beginPath(); y.arc(px, py, 5.5, 0, 7); y.fill(); y.fillStyle = 'rgba(255,0,0,.95)'; y.beginPath(); y.arc(px, py, 1.25, 0, 7); y.fill(); }
    x.restore(); y.restore();
  });
  return [c, b];
}
// Вывеска. Красный: сама буква
function sign() {
  const [c, x] = sheet(1140, 300), k = 1040 / MARK.w; x.fillStyle = '#000'; x.fillRect(0, 0, 1140, 300); x.translate(50, 24); x.scale(k, k); x.fillStyle = '#f00'; x.fill(new Path2D(MARK.d)); return c;
}
// Узор на глухих торцах: рога барана, как на домах и коврах
function ornament() {
  const [c, x] = sheet(128, 256); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const oy of [0, 128]) { for (const s of [-1, 1]) { x.save(); x.translate(64, oy + 64); x.scale(s, oy ? -1 : 1); x.beginPath(); x.moveTo(0, 52); x.lineTo(0, -8); x.bezierCurveTo(2, -40, 44, -44, 44, -14); x.bezierCurveTo(44, 8, 16, 8, 18, -10); x.stroke(); x.beginPath(); x.moveTo(6, 40); x.bezierCurveTo(24, 36, 40, 28, 44, 44); x.stroke(); x.restore(); } }
  return c;
}
// Фасад: сверху краска и камень, снизу только то, что светится
function facade() {
  const Wd = 1120, Hd = 440, [c, x] = sheet(Wd, Hd * 2), r = dice(77), R = (a, b) => a + (b - a) * r(), cols = 6, cw = Wd / cols, fl = Hd / 3;
  x.fillStyle = '#A08D88'; x.fillRect(0, 0, Wd, Hd); x.fillStyle = '#000'; x.fillRect(0, Hd, Wd, Hd);
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,40,44,${.05 + .05 * r()})`; x.fillRect(0, i * Hd / 26, Wd, 1.5); for (let j = 0; j < 20; j++) { x.fillStyle = `rgba(${r() < .5 ? '40,26,30' : '255,238,226'},${.05 * r()})`; x.fillRect((j + (i % 2) * .5) * Wd / 20, i * Hd / 26, Wd / 20 - 2, Hd / 26 - 2); } }
  const room = (px, py, w, h, folk, screen) => {                    // комната за стеклом
    const y0 = py + Hd, g = x.createLinearGradient(0, y0, 0, y0 + h); x.save(); x.beginPath(); x.rect(px, y0, w, h); x.clip();
    g.addColorStop(0, '#FFC583'); g.addColorStop(.55, '#F09A52'); g.addColorStop(1, '#B85C30'); x.fillStyle = g; x.fillRect(px, y0, w, h);
    const l = px + w * R(.3, .7), q = x.createRadialGradient(l, y0 + h * .12, 2, l, y0 + h * .12, h * .7); q.addColorStop(0, 'rgba(255,246,214,.95)'); q.addColorStop(.25, 'rgba(255,222,160,.5)'); q.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = q; x.fillRect(px, y0, w, h);
    if (screen) { x.fillStyle = 'rgba(120,190,196,.75)'; x.shadowColor = 'rgba(120,200,210,.9)'; x.shadowBlur = 16; x.fillRect(px + w * .06, y0 + h * .2, w * .2, h * .2); x.shadowBlur = 0; }
    folk.forEach(([pose, k, s, up], i) => { x.fillStyle = i % 2 ? '#5A2320' : '#451A1C'; person(x, pose, px + w * k, y0 + h * (1.04 + (up || 0)), h * s, i % 2); });
    const cl = w * R(.10, .18); for (const s of [0, 1]) { const cg = x.createLinearGradient(px + (s ? w - cl : 0), 0, px + (s ? w : cl), 0); cg.addColorStop(s ? 1 : 0, 'rgba(120,48,34,.86)'); cg.addColorStop(s ? 0 : 1, 'rgba(178,84,48,.62)'); x.fillStyle = cg; x.fillRect(px + (s ? w - cl : 0), y0, cl, h); }
    x.restore();
    x.fillStyle = '#2B2024'; x.fillRect(px - 5, py - 5, w + 10, h + 10); x.fillStyle = '#17151d'; x.fillRect(px, py, w, h);
    x.fillStyle = '#000'; for (const [a, b, e, f] of [[px + w / 2 - 2, y0, 4, h], [px, y0 + h * .3, w, 3]]) x.fillRect(a, b, e, f); x.fillStyle = '#2B2024'; for (const [a, b, e, f] of [[px + w / 2 - 2, py, 4, h], [px, py + h * .3, w, 3]]) x.fillRect(a, b, e, f);
    x.fillStyle = '#EDEDF6'; x.beginPath(); x.moveTo(px - 9, py + h + 11); x.lineTo(px - 7, py + h + 4); x.quadraticCurveTo(px + w * .3, py + h - 3, px + w * .5, py + h + 2); x.quadraticCurveTo(px + w * .8, py + h + 5, px + w + 7, py + h + 3); x.lineTo(px + w + 9, py + h + 11); x.closePath(); x.fill();
  };
  const crowd = [[[0, .34, .2], [1, .68, .19, .02]], [[3, .5, .21], [4, .2, .18, .03], [6, .8, .18, .02]], [[5, .3, .19], [2, .62, .2]], [[1, .32, .19], [0, .66, .2], [5, .88, .17, .04]], [[6, .36, .2], [3, .7, .2]], [[4, .5, .21]], [[2, .3, .19], [7, .66, .2]], [[4, .3, .19], [0, .6, .21], [1, .86, .18, .03]], [[7, .5, .2]], [[5, .66, .19], [6, .34, .2]], [[1, .5, .21], [2, .82, .18, .03]], [[0, .4, .2], [4, .74, .19]]];
  for (let j = 0; j < 2; j++) for (let i = 0; i < cols; i++) room(i * cw + cw * .14, j * fl + fl * .13, cw * .72, fl * .74, crowd[j * cols + i], (i + j) % 3 === 1);
  for (let i = 0; i < cols; i++) { if (i === 2 || i === 3) continue; room(i * cw + cw * .09, 2 * fl + fl * .16, cw * .82, fl * .66, crowd[(i * 5 + 2) % 12].map(p => [p[0], p[1], p[2] * 1.05, p[3]]), i === 4); }
  const dx = 2 * cw + cw * .22, dw = cw * 1.56, dy = 2 * fl + fl * .14, dh = fl * .86, g = x.createLinearGradient(0, dy + Hd, 0, dy + Hd + dh);                       // вход
  g.addColorStop(0, '#FFE2B0'); g.addColorStop(1, '#F5A55C'); x.fillStyle = g; x.fillRect(dx, dy + Hd, dw, dh); x.fillStyle = '#2B2024'; x.fillRect(dx - 6, dy - 6, dw + 12, dh + 6); x.fillStyle = '#17151d'; x.fillRect(dx, dy, dw, dh);
  for (const k of [.25, .5, .75]) { x.fillStyle = '#000'; x.fillRect(dx + dw * k - 2.5, dy + Hd, 5, dh); x.fillStyle = '#2B2024'; x.fillRect(dx + dw * k - 2.5, dy, 5, dh); }
  return c;
}
