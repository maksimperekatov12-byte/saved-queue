// Занавес, сцена, луч и микрофон: один холст WebGL2.
//
//   const stage = createStage(canvas);            // null, если WebGL2 нет
//   await stage.ready;                            // true: сцена собрана, false: собрать не вышло
//   stage.size(w, h, dpr).draw({ t, dt, open, spot, tint, gel, beam, mic, house });
//   stage.touch(x, y, dx, dy);                    // палец провёл по ткани
//
// Необязательное, сверх основного:
//   draw({ hem })            где кончается занавес, px от верха холста (по умолчанию 0.945 высоты)
//   draw({ side })           откуда падает луч на сцене: 1 справа сверху (по умолчанию), -1 слева
//   draw({ mic: { dx, lit } })  сдвиг микрофона от светового круга, px; lit: сколько света на нём осталось, 0…1
//   draw({ ray })            видимый в дымке луч следящего прожектора, 0…0.06 (по умолчанию 0.024)
//   draw({ sway })           покачивание занавеса, 0…1 (по умолчанию 1)
//   stage.word(bitmap, box)  слово, вышитое на ткани: белые буквы на прозрачном и место на закрытом занавесе в px
//   draw({ word })           { k: видимость 0…1, hot: 8 чисел 0…1, насколько буквы слева направо ещё тёплые }
//   stage.cut(bitmap, box)   прорезь: занавес виден только внутри букв, вокруг темно
//   draw({ cut })            { k: видимость 0…1, y: сдвиг прорези по вертикали в px }
//   createStage(canvas, { auto: false })   не снижать чёткость, если кадры идут медленно
//   stage.calm()             сразу остановить ткань (после резкого перехода)
//   stage.scale              во сколько раз сейчас снижена чёткость (1 = полная)
import { Surface, programs } from './gl.js';
import { PER, ROWS, COLS, hash, prepare } from './bake.js';

const SC = 16, SR = 22;                           // сетка, которая считает движение ткани
const SQUEEZE = .48;                              // во сколько раз сжимается собранная ткань
const EYE = .5, CAM = 2.5, POOL = .37;            // сцена измеряется высотой микрофона: глаза зрителя, расстояние, световой круг

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);

/* ---------- шейдеры ---------- */
// ss: своя плавная ступенька, потому что у встроенной smoothstep обратный порядок краёв не определён
const SS = 'float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }\n';
const FINISH = `
float rnd(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 finish(vec3 c){
  c=1.-exp(-max(c,0.));
  c=pow(c,vec3(.4545));
  return c+(rnd(gl_FragCoord.xy)+rnd(gl_FragCoord.yx+17.)-1.)/150.;
}`;

// Луч: горизонтальный срез в каждой точке высоты, у пола его ширина равна световому кругу
const BEAM = `
uniform vec3 uGel,uDusk,uWarm;
// слабый свет розоватый (отсвет бархата), средний тёплый, сильный почти белый
vec3 lit(float i){ return mix(uDusk,uWarm,ss(0.,.7,i))*i; }

uniform vec4 uMic;   // подножие x, y, высота, видимость
uniform vec4 uBm;    // источник x, y; радиус у пола; радиус у источника
float beamAt(vec2 p,out float q,out float k){
  k=(p.y-uBm.y)/(uMic.y-uBm.y);
  float hw=mix(uBm.w,uBm.z,k);
  q=(p.x-mix(uBm.x,uMic.x,k))/max(hw,1.);
  float a=clamp(1.-q*q,0.,1.);
  return a*a*sqrt(uBm.z/max(hw,1.))*ss(-.02,.05,k);
}`;

const CLOTH_VS = `
in vec4 a0; in vec4 a1; in vec2 a2;
uniform vec2 uView; uniform float uCam,uSide,uFold,uOpen,uOver,uTop,uHem,uLean,uT,uSpan,uFront,uSway;
uniform vec3 uLamp; uniform highp sampler2D uSim; uniform float uSeam,uLive; uniform vec2 uSheet;
out vec3 vP; out vec3 vN; out vec2 vM; out vec4 vSh; out float vV; out vec2 vW;
const float C=${SQUEEZE.toFixed(2)};
vec2 pick(vec4 c){ return uSide<0.?c.xy:c.zw; }
// гладкая выборка (кубический B-сплайн за четыре обращения)
vec2 sim(vec2 uv){
  vec2 g=vec2(${SC}.,${SR}.),p=uv*(g-1.)+.5,f=fract(p-.5),i=p-f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 s0=w0+w1,s1=w2+w3,o0=(i-1.+w1/s0)/g,o1=(i+1.+w3/s1)/g;
  return s0.y*(s0.x*pick(textureLod(uSim,vec2(o0.x,o0.y),0.))+s1.x*pick(textureLod(uSim,vec2(o1.x,o0.y),0.)))
        +s1.y*(s0.x*pick(textureLod(uSim,vec2(o0.x,o1.y),0.))+s1.x*pick(textureLod(uSim,vec2(o1.x,o1.y),0.)));
}
void main(){
  float s=a0.x*uFold,v=a0.y,H=uHem-uTop;
  // ход занавеса: ткань собирается от переднего края, дальние складки ждут своей очереди; низ отстаёт
  float lean=uLean*v*v,D=max(uOpen-lean,0.),kk=.55*D+.5;
  float b=D+C*s,h=clamp(.5+.5*(b-s)/kk,0.,1.);
  float xo=mix(s,b,h)+kk*h*(1.-h),comp=mix(1.,C,h),tight=(1.-comp)/(1.-C);
  float dDdv=uOpen-lean>0.?-2.*uLean*v*h:0.;
  // дыхание и покачивание
  float w1=uT*.52+s*.011+uSide,w2=uT*.31-s*.006+v*1.7;
  float br=1.+uSway*.07*sin(uT*.4+s*.017+v*2.);
  float za=uFold*mix(.36,.6,tight)*br;
  float sw=uSway*v*v*(2.6*sin(w1)+1.8*sin(w2)),dsw=uSway*(2.*v*(2.6*sin(w1)+1.8*sin(w2))+v*v*1.8*1.7*cos(w2));
  vec2 q=vec2(0.),qs=q,qv=q;
  if(uLive>.5){ vec2 g=vec2(clamp(s/uSpan,0.,1.),v); q=sim(g); qs=(sim(g+vec2(.03,0.))-q)/(.03*uSpan); qv=(sim(g+vec2(0.,.025))-q)/.025; }   // иначе ткань спокойна
  float k=uSide,dxk=mix(1.,.7,tight);
  vec3 P=vec3(uView.x*.5+k*(xo-uOver+uFold*a0.z*dxk)+q.x+sw,mix(uTop,uHem,v),za*a0.w+q.y+uFront);
  // низ чуть неровный, на полу складки стоят по-разному
  P.y+=v*v*v*(3.*sin(s*.045+1.)+2.*sin(s*.021));
  vec3 Ts=vec3(k*(comp+a1.x*dxk)+qs.x,0.,za/uFold*a1.y+qs.y);
  vec3 Tv=vec3(k*(dDdv+uFold*a1.z*dxk)+qv.x+dsw,H,za*a1.w+qv.y);
  vN=normalize(cross(Ts,Tv)*k);
  vP=P; vM=vec2(uSide>0.?1.-s/uSheet.x:s/uSheet.x,v*H/uSheet.y); vV=v;      // правая половина берёт узор с другого конца листа
  // место на расправленной ткани: по нему ложится вышитое слово
  // глубина складки почти вычтена, чтобы контур букв не ломался на каждом сгибе
  vW=vec2(uView.x*.5+k*(s-uSeam+uFold*a0.z*.96),uTop+v*H);
  vW+=(vW-uView*.5)*(1./(1.-(uFold*.36*a0.w+uFront)/uCam)-1.)*.8;
  // тени: углы, под которыми соседние складки закрывают точку
  float amp=pow((za/uFold)/.3/max(comp,.05),.72);
  vec2 hz=(k>0.?a2.xy:a2.yx)*amp;                         // слева, справа
  vec2 an=atan(hz);
  float ao=1.-(an.x+an.y)/3.1416;
  vec3 L=normalize(uLamp-P);
  float la=atan(max(L.z,.0),abs(L.x)+1e-3),lh=L.x>0.?an.y:an.x;
  float shade=ss(-.2,.22,la-lh);
  float side=ss(-.15,.4,.62-an.x);                 // холодный свет сбоку, слева
  float back=ss(-.1,.5,.35-(k>0.?an.x:an.y));       // свет со сцены на край занавеса
  vSh=vec4(ao,shade,side,back);
  float W=1.-P.z/uCam;
  gl_Position=vec4(((P.x-uView.x*.5)/W/uView.x*2.)*W,(-(P.y-uView.y*.5)/W/uView.y*2.)*W,-P.z*.0008*W,W);
}`;

const CONE = `
uniform vec4 uRay;   // лампа x, y; радиус у лампы; яркость луча
float cone(vec2 p){
  vec2 a=uRay.xy,d=uSpot.xy-a; float L=max(length(d),1.); d/=L;
  float k=dot(p-a,d)/L,w=mix(uRay.z,uSpot.z*.98,clamp(k,0.,1.)),q=dot(p-a,vec2(-d.y,d.x))/w,a1=clamp(1.-q*q,0.,1.);
  return a1*a1*uRay.w*uSpot.w*sqrt(uSpot.z/w)*ss(1.05,.55,k)*ss(-.05,.1,k);
}
`;

const CLOTH_FS = `
uniform float uPx,uDpr; uniform vec4 uCut;   // прорезь: сдвиг, видимость, высота холста
in vec3 vP; in vec3 vN; in vec2 vM; in vec4 vSh; in float vV; in vec2 vW;
uniform vec2 uView; uniform float uCam,uSide,uHem,uHouse,uGlow,uGap,uT,uDepth,uInk,uHot[8]; uniform vec4 uBox; uniform sampler2D uWord;
uniform vec4 uSpot; uniform vec3 uLamp,uBody,uHi,uGel,uPale,uDusk; uniform sampler2D uNoise,uPile;
out vec4 o;
${FINISH}${CONE}
// ворс: в лоб почти чёрный, на скользящем свету загорается. x: тело ткани, y: блик кончиков ворса
// nv: N·V; наклон к середине между L и V выводится из уже известных косинусов
vec2 pile(vec3 N,vec3 V,vec3 L,vec3 r,float nv){
  float nl=dot(N,L),w=clamp((nl+.35)/1.35,0.,1.); w*=w*(1.6-.6*w);
  float nh=nl+nv,s2=max(1.-nh*nh/(2.0001+2.*dot(L,V)),0.);
  return vec2(w*(.085+.75*r.x+.34*s2),w*(r.y*(.45+s2)+r.z*1.5));
}
void main(){
  vec3 V=normalize(vec3(uView*.5,uCam)-vP);
  vec4 n=texture(uPile,vM)-.5; float cloud=n.r,streak=n.g,grain=n.b,crease=n.a;
  // причёсанный ворс: направление плывёт пятнами, штрихами и мягкими заломами
  vec3 N=normalize(normalize(vN)+vec3(streak*.10+cloud*.34+crease*.42,cloud*.25+crease*.5,0.));
  float nv=dot(N,V),g=1.-clamp(nv,0.,1.),g2=g*g;
  vec3 r=vec3(pow(g,1.35),g2*g,g2*g2*g2);
  float ao=vSh.x*vSh.x*(3.-2.*vSh.x);
  // общий свет зала
  vec2 a=pile(N,V,normalize(vec3(.42,-.72,.62)),r,nv);
  float sx=vP.x/uView.x-.5,fall=mix(1.,.5,ss(.0,.85,vV))*(1.-1.3*sx*sx);
  vec2 acc=a*ao*uHouse*.5*fall;
  // боковой холодный контур
  a=pile(N,V,normalize(vec3(-.95,-.2,.3)),r,nv);
  vec2 cool=a*vSh.z*uHouse*.55;
  // рампа снизу
  float fy=exp(-(uHem-vP.y)/(uView.y*.17));
  a=pile(N,V,normalize(vec3(.12,.9,.6)),r,nv);
  vec2 foot=a*ao*uHouse*fy*1.9;
  // следящий прожектор
  vec3 L=normalize(uLamp-vP);
  vec2 c=vP.xy-uSpot.xy+L.xy/max(L.z,.2)*(-vP.z);
  float d=length(c)/max(uSpot.z,1.);
  float pool=ss(1.08,.84,d)*(1.35-.8*d*d)+.075*exp(-max(d-.9,0.)*2.6);
  vec3 sp=vec3(0.);
  if(uSpot.w>0.) sp=vec3(pile(N,V,L,r,nv),g2*g2*g2*g2*clamp(dot(N,L)+.2,0.,1.))*vSh.y*mix(.12,1.,ao)*pool*vec3(uSpot.w*2.6,uSpot.w*6.6,3.6);
  // свет со сцены на подвёрнутом крае
  float off=max(abs(vP.x-uView.x*.5)-uGap,0.); vec2 bk=vec2(0.);
  if(uGlow>0.){
    float deep=clamp(-vP.z*uDepth,0.,1.2),turn=clamp(-N.x*uSide,0.,1.),flick=(1.+cloud*1.6+streak*.5)*(.35+.8*exp(-(vV-.28)*(vV-.28)*6.8)+.35*vV*vV);
    float t2=turn*turn;
    bk=vec2(.75*t2*t2,1.5*t2*t2*t2)*(.04+deep*deep*deep)*exp(-off/(uView.x*.02+8.))*flick*vSh.w*uGlow;
    // рассеянный свет сцены скользит по собранным складкам
    a=pile(N,V,normalize(vec3(-uSide,-.15,.22)),r,nv);
    bk+=a*vSh.w*exp(-off/(uView.x*.07+34.))*uGlow*1.7*(1.1-.5*vV)*(.16+.84*ss(.2,.95,turn))*(1.+cloud*1.5+streak*.8);
  }
  float body=1.+cloud*.7+streak*.22+grain*.35,hi=1.+grain*.6+streak*.4+cloud*.9;
  vec3 warm=vec3(1.,.8,.72),blue=vec3(.82,.76,1.);
  vec3 col=uBody*body*(acc.x+cool.x*blue+foot.x*warm+(sp.x+bk.x)*uGel)
     +uPale*hi*sp.z*uSpot.w
     +uHi*hi*(acc.y+cool.y*blue+foot.y*warm+(sp.y+bk.y)*uGel);
  if(uGlow>0.) col+=uHi*uGel*uGlow*.055*exp(-off/(uView.x*.012+9.))*(1.2-vV*.6);        // зарево у щели
  // вышитое слово: гладкая кремовая нить, лежит на складках и чуть приподнята над ворсом
  if(uInk>.002){
    vec2 wq=(vW-uBox.xy)/uBox.zw;
    float a=textureLod(uWord,wq,max(log2(length(fwidth(vW))*.7*uPx),0.)).a,under=textureLod(uWord,(vW-vec2(-.012,.022)*uBox.w-uBox.xy)/uBox.zw,2.).a;
    vec2 in2=step(vec2(0.),wq)*step(wq,vec2(1.)); float inn=in2.x*in2.y; a*=inn; under*=inn;
    float f=clamp(wq.x,0.,1.)*7.; int i=int(min(f,6.)); float hot=mix(uHot[i],uHot[i+1],f-float(i));
    float nl=clamp(dot(N,L)*.55+.45,0.,1.),thread=1.+.22*(texture(uNoise,vec2(vW.y*.022,vW.x*.0035)).b-.5);
    float fold=nl*nl*mix(.35,1.,vSh.y);
    float li=(.13+.52*hot)*(.5+.5*nl)+uSpot.w*min(pool,1.35)*(.12+.88*fold)*1.35;
    li*=mix(.45,1.,ao)*thread*(1.+.5*clamp(a-under,0.,1.));
    vec3 ink=vec3(1.,.77,.57)*mix(vec3(1.06,.79,.70),vec3(1.),clamp(li*1.1-.2,0.,1.))*(li+uGlow*.7*exp(-off/(uView.x*.05+20.))*uGel);
    col*=1.-.62*under*uInk;
    col=mix(col,ink,a*uInk);
  }
  // подгиб внизу
  float st=vP.y-(uHem-34.);
  col*=1.-.4*exp(-st*st*.35)*ss(.9,1.,vV);
  col*=mix(1.,.5,ss(uHem-12.,uHem+4.,vP.y));
  if(uCut.y>0.){
    vec2 at=vec2(gl_FragCoord.x/uDpr,uCut.z-gl_FragCoord.y/uDpr-uCut.x),cq=(at-uBox.xy)/uBox.zw;
    vec2 in3=step(vec2(0.),cq)*step(cq,vec2(1.));
    float ca=textureLod(uWord,cq,0.).a*in3.x*in3.y*uCut.y;
    float nl=clamp(dot(N,L)*.6+.4,0.,1.),lamp=ss(1.05,.55,d)*uSpot.w;
    vec3 velvet=col*3.2+uBody*(.07+.62*ao*ao*nl)+uHi*.02;
    velvet=mix(velvet,vec3(1.,.78,.58)*(.3+2.3*nl*nl*mix(.35,1.,ao)*mix(.4,1.,vSh.y)),clamp(lamp*.75,0.,.94));
    o=vec4(mix(vec3(.0706,.0118,.0392),finish(velvet*2.),ca),1.); return;
  }
  float ray=uRay.w*uSpot.w>0.?cone(vP.xy):0.;
  if(ray>.0005) col+=(uHi*1.3+uDusk*uDusk*.25)*ray*(.35+1.3*ss(.3,.75,texture(uNoise,vP.xy/uView.y*vec2(1.1,.8)+vec2(uT*.007,-uT*.012)).a));
  o=vec4(finish(col*2.),1.);
}`;

const FULL_VS = `
out vec2 vUV;
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUV=p*vec2(.5,-.5)+.5; gl_Position=vec4(p,.99,1.); }`;

// Ворс не меняется, поэтому его узор рисуется один раз на лист размером с ткань: пятна, штрихи, зерно, мягкие заломы
const PILE_FS = `
in vec2 vUV; out vec4 o; uniform vec2 uSheet; uniform sampler2D uNoise;
void main(){
  vec2 m=vec2(vUV.x,1.-vUV.y)*uSheet;
  vec4 n1=texture(uNoise,m*vec2(.0047,.0016)),n2=texture(uNoise,m*vec2(.0171,.0051)+.37),n3=texture(uNoise,m*vec2(.0092,.0061)),n4=texture(uNoise,m*vec2(.0112,.0072)+vec2(.6,m.x*.0012));
  o=vec4(n1.g,n2.b,n3.r,clamp(n4.g+(n2.g-.5)*.24,0.,1.));
}`;

const STAGE_FS = `
in vec2 vUV; out vec4 o;
uniform vec2 uView; uniform float uT,uBeam,uGap,uHem,uHouse,uSide,uLeak,uNear; uniform vec3 uTint; uniform vec4 uSpot; uniform sampler2D uNoise;
${FINISH}${BEAM}${CONE}
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
void main(){
  vec2 p=vUV*uView; float H=uMic.z,hz=uMic.y-E*H;
  vec3 col=vec3(0.); float q,k,b=beamAt(p,q,k);
  vec2 hp=p/(H*1.9);
  float haze=texture(uNoise,hp*vec2(1.1,.7)+vec2(uT*.006,-uT*.009)).a*.6+texture(uNoise,hp*vec2(2.7,1.9)+vec2(-uT*.011,-uT*.014)).a*.4;
  haze=ss(.3,.72,haze);
  if(p.y<hz){
    // задник: тяжёлые тёмные складки, видны только возле луча
    float u=(p.x-uMic.x)/H,n=texture(uNoise,vec2(u*.23,.31)).g,f=.5+.5*sin(u*39.+n*15.);
    f=f*f*(.4+n);
    float near=exp(-abs(q)*.6)*ss(-.2,.9,k);
    col+=uTint*(f*.85+.1)*(near*uBeam*.07+uHouse*.018)
      +(uTint*(f*.85+.1)*uGel+uGel*uGel*.05)*uSpot.w*.16*ss(.35,.72,uGap/(uView.x*.5))*ss(1.15,.35,length(p-uSpot.xy)/max(uSpot.z,1.));
    col*=1.-.98*ss(hz-.22*H,hz-.01*H,p.y);
  } else {
    float s=max((p.y-hz)/(E*H),.02),Z=CAM-CAM/s,X=(p.x-uMic.x)/H/s;
    // доски
    float bw=.105,bx=X/bw+.37,id=floor(bx),fx=bx-id,aa=fwidth(bx);
    float rn=rnd(vec2(id,3.)),jz=Z*.75+rn*7.,jd=floor(jz),jf=jz-jd,rj=rnd(vec2(id,jd));
    float grain=texture(uNoise,vec2(X*3.1+rj*.7,Z*.16+rj)).b,cl=texture(uNoise,vec2(X*.5,Z*.35)).g;
    float seam=(1.-ss(0.,.035+aa,fx)*ss(0.,.035+aa,1.-fx))*clamp(1.4-aa*2.,0.,1.);
    float jaa=fwidth(jz); seam=max(seam,(1.-ss(0.,.006+jaa,jf))*.7);
    vec3 wood=vec3(.142,.06,.047)*(.5+.7*rj)*(.4+1.2*grain)*(.7+.6*cl)*(1.-.85*seam);
    // световой круг
    vec2 c=vec2(X,Z)/${POOL}; float r=length(c);
    float pool=ss(1.03,.84,r)*(1.25-.75*r*r)+.10*exp(-max(r-.85,0.)*2.2);
    // тень микрофона: чем дальше от стойки, тем мягче
    vec2 d=normalize(vec2(-uSide*.62,.78)),fp=vec2(X,Z); float al=dot(fp,d),ac=dot(fp,vec2(-d.y,d.x)),w=.006+max(al,0.)*.03;
    float sh=ss(w*2.2,0.,abs(ac)-.004)*ss(-.01,.05,al)*ss(.31,.24,al)*.85;
    float hd=length(vec2(ac/.05,(al-.3)/.075)); sh=max(sh,ss(1.35,.35,hd)*.72);
    float bs=length(vec2(X,Z)-d*.02)/.125; sh=max(sh,ss(1.3,.92,bs)*.9);
    sh*=uMic.w;
    float light=pool*uBeam*7.*(1.-sh);
    float sr=length((p-uSpot.xy)*vec2(1.,2.6))/max(uSpot.z,1.);           // прожектор на полу
    light+=uSpot.w*1.2*ss(1.1,.7,sr);
    col+=wood*(uGel*light+vec3(1.,.6,.6)*uHouse*.07);
    // лак: отражение луча, светлого круга и дымки
    float q2,k2,rb=beamAt(vec2(p.x,2.*uMic.y-p.y),q2,k2),near=clamp((s-.2)*.9,0.,1.),fr=.05+.35*(1.-near)*(1.-near);
    float gloss=(.35+1.1*grain)*(1.-.7*seam)*(.6+.8*cl);
    col+=lit(rb*uBeam*fr*gloss*pow(ss(.35,1.,k2),2.)*(1.-sh*.6)*step(uMic.y,p.y));
    col+=uDusk*uBeam*gloss*.05*ss(1.4,.2,r);
    // отсвет занавеса у рампы
    float ry=p.y-uHem,sx=(p.x-uSpot.x)/max(uSpot.z,1.);
    if(ry>-20.){ float rf=exp(-max(ry,0.)/22.); col+=uTint*rf*(uHouse*.10+uSpot.w*.35*exp(-sx*sx*1.4)*exp(-max(uHem-uSpot.y-uSpot.z,0.)/90.))*(.2+1.2*grain)*(1.-.6*seam)*ss(uGap*.9-6.,uGap*1.05+26.,abs(p.x-uView.x*.5)); }
    float front=ss(uHem-6.,uHem+8.,p.y);
    col*=mix(1.,ss(uGap*1.25+14.,uGap*.8,abs(p.x-uView.x*.5))*.8+.2,front);
    col*=ss(0.,.35,s-.72+.35);
  }
  // сам луч в дымке
  float end=ss(1.13,.93,k);
  float ray=texture(uNoise,vec2(q*.21+.13,k*.045-uT*.0035)).a*.65+texture(uNoise,vec2(q*.47+.4,k*.06+uT*.005)).a*.35;
  haze=haze*.75+.9*ss(.36,.66,ray)*ss(1.1,.5,k)+.12;
  float core=b*(.18+1.*haze),halo=exp(-q*q*.8)*.045*(.4+haze);
  float air=core*(.05+1.75*pow(clamp(1.-clamp(p.y/uMic.y,0.,1.)*.88,0.,1.),2.1))+halo; air*=air/(air+.17)*1.16*mix(1.,max(.16,1.1-1.05*vUV.y),uNear);
  col+=lit(uBeam*air*end);
  col+=uTint*uBeam*.016*(.3+haze);
  if(uRay.w*uSpot.w>0.) col+=lit(cone(p)*2.*(.35+1.1*haze));
  // первая щель: свет бьёт сквозь неё, пока занавес почти закрыт
  if(uLeak>0.) col+=lit(uBeam*uLeak*(.75+.5*haze)*exp(-abs(p.x-uView.x*.5)/(uView.x*.022+5.))*mix(1.,.35,ss(hz,uHem,p.y)));
  o=vec4(finish(col),1.);
}`;

const MIC_VS = `
in vec3 aP; in vec3 aN; in vec2 aM;
uniform vec2 uView,uMove; uniform float uFlip; uniform vec4 uMic;
out vec3 vN; out vec3 vP; out vec2 vM; out vec2 vS;
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
void main(){
  float s=CAM/(CAM-aP.z),y=uFlip>0.?-aP.y:aP.y;
  vec2 p=vec2(uMic.x+aP.x*uMic.z*s,uMic.y-E*uMic.z+(E-y)*uMic.z*s);
  p+=uFlip>0.?vec2(uMove.x,-uMove.y):uMove;
  vN=aN; vP=aP; vM=aM; vS=p;
  float w=1./s; vec2 c=vec2(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.);
  gl_Position=vec4(c*w,(.55-aP.z*.3)*w,w);
}`;
const MIC_FS = `
in vec3 vN; in vec3 vP; in vec2 vM; in vec2 vS; out vec4 o;
uniform vec2 uView; uniform float uT,uBeam,uFlip,uHouse,uSide,uLit; uniform vec3 uTint; uniform vec4 uSpot; uniform sampler2D uNoise;
${FINISH}${BEAM}
const float E=${EYE.toFixed(2)},CAM=${CAM.toFixed(2)};
vec2 ss2(vec2 w,vec2 d){ return vec2(ss(.15+w.x,.15,d.x),ss(.15+w.y,.15,d.y)); }
// что отражается в хроме: лампа наверху, пол в свете, бархат по бокам
vec3 room(vec3 r,vec3 key,float rough){
  float d=max(dot(r,key),0.),az=r.x*uSide;
  vec3 c=uGel*uBeam*(pow(d,mix(60.,12.,rough))*mix(16.,2.,rough)+pow(d,7.)*.7);
  // узкие софиты по бокам дают длинные блики на трубе и рёбрах
  float st=mix(.05,.22,rough),up=ss(-.6,.25,r.y);
  c+=uGel*uBeam*(ss(st*3.,st,abs(az-.6))*6.*step(-.2,r.z)+ss(st*1.6,st*.4,abs(az+.86))*3.)*up*mix(1.,.28,rough);
  float fl=ss(-.12,-.9,r.y); c+=uDusk*uBeam*fl*.2;
  c+=(uGel*.3+uTint*1.2)*uBeam*pow(max(dot(r,normalize(vec3(-key.x,.35,-.6))),0.),10.)*2.6;
  c+=uTint*(uBeam*.45+uHouse*.3+uSpot.w*.25)*ss(.55,.98,abs(r.x))*(1.-abs(r.y))*(.6+.4*sin(r.x*23.));
  c+=(uDusk*.4+uTint)*uBeam*.012;
  return c;
}
void main(){
  vec3 N=normalize(vN),V=normalize(vec3(0.,E,CAM)-vP);
  if(dot(N,V)<0.) N=-N;
  vec3 key=normalize(vec3(uSide*.42,1.,.12)),R=reflect(-V,N);
  float dark=vM.x,ao=vM.y,fr=pow(1.-max(dot(N,V),0.),5.);
  vec3 spec=mix(vec3(.86,.83,.8),vec3(.045),dark); spec+=(1.-spec)*fr*.6;
  vec3 col=spec*room(R,key,mix(mix(.1,.62,dark),1.,clamp(dot(fwidth(N),vec3(1.1)),0.,1.)))*ao*ao;
  col+=mix(vec3(.03),vec3(.008),dark)*uGel*uBeam*max(dot(N,key),0.)*2.*ao;
  float sr=length(vS-uSpot.xy)/max(uSpot.z,1.);
  col+=spec*uGel*uSpot.w*ss(1.2,.5,sr)*(.05+pow(max(R.z,0.),9.)*1.1)*ao*ao;
  col*=mix(.75,1.,ss(0.,.2,vP.y));
  // за рёбрами видна тонкая сетка
  float deep=ss(.6,.12,ao)*ss(.8,.82,vP.y);
  if(deep>.01){
    vec2 g=vec2(vP.x*.88-vP.z*.48+vP.y,vP.x*.88-vP.z*.48-vP.y)*330.,w=fwidth(g);
    vec2 l=ss2(w,abs(fract(g)-.5)); float fine=clamp(1.3-max(w.x,w.y)*1.6,0.,1.);
    col+=(uGel*.10+uTint*.5)*uBeam*deep*mix(.3,max(l.x,l.y),fine)*(.25+.75*ss(.82,.96,vP.y));
  }
  col*=uLit;
  float q,k,b=beamAt(vS,q,k);
  if(uFlip>0.){ float a=.34*exp(-vP.y*3.4)*uMic.w*uLit; o=vec4(finish(col)*a,a); return; }
  col+=lit(uBeam*b*.03*uLit);
  o=vec4(finish(col),1.)*uMic.w;
}`;

const DUST_VS = `
in vec4 aD;
uniform vec2 uView; uniform float uT,uDpr,uBeam,uVis; uniform vec4 uSpot;
out float vA;
${BEAM}
void main(){
  bool front=aD.w>.72; float sz=fract(aD.w*37.7),T=uT*(.5+.6*sz);
  vec2 p;
  float q,k,a;
  if(front){
    p=vec2(aD.x+.03*sin(T*.21+aD.z*40.)+T*.004,aD.y+.02*cos(T*.17+aD.z*70.)-T*.005);
    p=fract(p)*uView; float r=length(p-uSpot.xy)/max(uSpot.z,1.); a=ss(1.,.45,r)*uSpot.w*.5;
  } else {
    k=fract(aD.y-T*.0045+.02*sin(T*.13+aD.z*30.)); q=(aD.x*2.-1.)*1.02+.10*sin(T*.19+aD.z*50.);
    float hw=mix(uBm.w,uBm.z,k); p=vec2(mix(uBm.x,uMic.x,k)+q*hw,mix(uBm.y,uMic.y,k));
    a=clamp(1.-q*q,0.,1.)*uBeam*uVis*ss(0.,.08,k)*ss(1.,.9,k);
  }
  float tw=.55+.45*sin(uT*(.5+aD.z)+aD.z*90.);
  float big=pow(sz,7.);
  vA=a*tw*mix(.8,.09,big);
  gl_PointSize=mix(1.6,2.8,sz)*uDpr+big*9.*uDpr;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,front?-.6:(aD.z>.5?.3:.8),1.);
}`;
const DUST_FS = `
in float vA; out vec4 o; uniform vec3 uGel;
void main(){ float r=length(gl_PointCoord-.5)*2.,a=ss(1.,.25,r)*vA; o=vec4(pow(uGel,vec3(.6))*a,0.); }`;

/* ---------- движение ткани ----------
   Сетка нитей, подвешенных сверху: внизу тяжёлый край, поэтому низ отстаёт и докачивается сам.
   q: сдвиг вбок, p: сдвиг в глубину; всё в CSS-пикселях. */
class Cloth {
  constructor() {
    const n = SC * SR;
    this.q = [new Float32Array(n), new Float32Array(n)]; this.p = [new Float32Array(n), new Float32Array(n)];
    this.vq = [new Float32Array(n), new Float32Array(n)]; this.vp = [new Float32Array(n), new Float32Array(n)];
    this.out = new Float32Array(n * 4); this.live = false; this.rest = 0; this.dirty = true;
  }
  calm() { for (const a of [this.q, this.p, this.vq, this.vp]) { a[0].fill(0); a[1].fill(0); } this.live = false; this.dirty = true; }
  step(dt, carry, limit) {
    const G = 5.2, W = .3, K = 26, dv = 1 / (SR - 1), n = Math.max(1, Math.ceil(dt * 125)), h = dt / n;
    let peak = 0;
    for (let sd = 0; sd < 2; sd++) {
      const q = this.q[sd], p = this.p[sd], vq = this.vq[sd], vp = this.vp[sd], c = carry[sd];
      for (let it = 0; it < n; it++) {
        for (let i = 0; i < SC; i++) for (let j = 1; j < SR; j++) {
          const k = i * SR + j, v = j * dv, T0 = G * (1 - v + dv * .5 + W), T1 = G * (1 - v - dv * .5 + W), L = i ? k - SR : k, R = i < SC - 1 ? k + SR : k, D = j < SR - 1;
          const m = D ? 1 : 2.2;                              // нижний ряд тяжелее
          let a = (T0 * (q[k - 1] - q[k]) + (D ? T1 * (q[k + 1] - q[k]) : 0)) / (dv * dv * m) + K * (q[L] + q[R] - 2 * q[k]);
          let b = (T0 * (p[k - 1] - p[k]) + (D ? T1 * (p[k + 1] - p[k]) : 0)) / (dv * dv * m) + K * .5 * (p[L] + p[R] - 2 * p[k]) - 5 * p[k];
          a -= 2.3 * (vq[k] + c[i]); b -= 2.9 * vp[k];
          // вязкость гасит мелкую дрожь
          a += 9 * (vq[L] + vq[R] + vq[k - 1] + (D ? vq[k + 1] : vq[k]) - 4 * vq[k]);
          b += 9 * (vp[L] + vp[R] + vp[k - 1] + (D ? vp[k + 1] : vp[k]) - 4 * vp[k]);
          vq[k] += a * h; vp[k] += b * h;
        }
        for (let k = 0; k < q.length; k++) { q[k] = clamp(q[k] + vq[k] * h, -limit, limit); p[k] = clamp(p[k] + vp[k] * h, -60, 60); }
      }
      for (let k = 0; k < q.length; k++) peak = Math.max(peak, Math.abs(q[k]) + Math.abs(p[k]) + .1 * (Math.abs(vq[k]) + Math.abs(vp[k])));
    }
    if (!(peak < 1e4)) this.calm();
    this.dirty = true; this.live = peak > .02;
    if (!this.live) this.calm();
  }
  pack() {
    const o = this.out;
    for (let i = 0; i < SC; i++) for (let j = 0; j < SR; j++) { const k = i * SR + j, e = (j * SC + i) * 4; o[e] = this.q[0][k]; o[e + 1] = this.p[0][k]; o[e + 2] = this.q[1][k]; o[e + 3] = this.p[1][k]; }
    this.dirty = false;
    return o;
  }
}

/* ---------- сборка ---------- */
// Складки, микрофон и шум считает отдельный поток. Если его нет или он молчит, считаем здесь же.
let baked = null;
const bake = () => baked ||= new Promise(ok => {
  let w = null, late = 0;
  const done = r => { clearTimeout(late); w?.terminate(); w = null; ok(r); }, here = () => done(prepare());
  try {
    w = new Worker(new URL('./bake.js', import.meta.url), { type: 'module' });
    w.onmessage = e => done(e.data); w.onerror = e => { e.preventDefault(); if (w) here(); };
    late = setTimeout(here, 5000);
  } catch { here(); }
});

async function build(gl, cloth) {
  const get = [bake(), programs(gl, [[CLOTH_VS, CLOTH_FS], [FULL_VS, STAGE_FS], [MIC_VS, MIC_FS], [DUST_VS, DUST_FS], [FULL_VS, PILE_FS]].map(pair => pair.map(src => SS + src)))];
  const [B, [pc, ps, pm, pd, pw]] = await Promise.all(get);
  const vaoOf = (prog, data, stride, list, idx) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let off = 0;
    for (const [name, size] of list) { const l = prog.loc(name); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, off * 4); } off += size; }
    if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx.buffer || idx); }
    gl.bindVertexArray(null);
    return vao;
  };
  const elements = data => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const list = [['a0', 4], ['a1', 4], ['a2', 2]], ci = elements(B.idx);
  const halves = [vaoOf(pc, B.left, 10, list, ci), vaoOf(pc, B.right, 10, list, ci)];
  const near = elements(B.micIdx), far = elements(B.micFar), mic = vaoOf(pm, B.mic, 8, [['aP', 3], ['aN', 3], ['aM', 2]], near);
  // издали хватает половины рядов: они всё равно мельче трёх точек экрана
  const drawMic = () => { const l = f.mh * f.dpr < 1000 ? far : near; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l); gl.drawElements(gl.TRIANGLES, (l === far ? B.micFar : B.micIdx).length, gl.UNSIGNED_SHORT, 0); };
  const DUST = 260, dd = new Float32Array(DUST * 4); for (let i = 0; i < dd.length; i++) dd[i] = hash(i, 9, 77);
  const dust = vaoOf(pd, dd, 4, [['aD', 4]]), empty = gl.createVertexArray();
  const noiseT = gl.createTexture(), simT = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noiseT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, B.noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindTexture(gl.TEXTURE_2D, simT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SC, SR, 0, gl.RGBA, gl.FLOAT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  cloth.dirty = true;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  // слово: пока его нет, пустая точка
  const wordT = [gl.createTexture(), gl.createTexture()], stitched = [null, null];
  const stitch = (n, src) => {
    gl.bindTexture(gl.TEXTURE_2D, wordT[n]);
    if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, src ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    stitched[n] = src;
  };
  gl.activeTexture(gl.TEXTURE2); stitch(0, null); stitch(1, null); gl.activeTexture(gl.TEXTURE0);

  // лист ворса: один на обе половины, перерисовывается, только когда меняется размер занавеса
  const pileT = gl.createTexture(), pileF = gl.createFramebuffer(); let pileAs = '';
  const look = () => gl.viewport(0, 0, f.trial ? 1 : gl.canvas.width, f.trial ? 1 : gl.canvas.height);
  const comb = () => {
    const [S, H] = f.sheet, k = Math.min(f.dpr, Math.sqrt(2.6e6 / (S * H))), w = Math.min(2048, Math.round(S * k)), h = Math.min(2048, Math.round(H * k)), as = w + 'x' + h;
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, pileT);
    if (as === pileAs) return;
    pileAs = as;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pileF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pileT, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noiseT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, w, h);
    gl.useProgram(pw.p); gl.uniform1i(pw.u.uNoise, 0); gl.uniform2f(pw.u.uSheet, S, H);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);                      // рисуем в этот лист, читать его сейчас нельзя
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); look();
    gl.bindTexture(gl.TEXTURE_2D, pileT); gl.generateMipmap(gl.TEXTURE_2D);
  };

  let f = null;
  const common = u => {
    gl.uniform2f(u.uView, f.w, f.h); gl.uniform1f(u.uT, f.t); gl.uniform1i(u.uNoise, 0);
    gl.uniform4f(u.uSpot, f.sx, f.sy, f.sr, f.sk); gl.uniform3fv(u.uGel, f.gel);
    gl.uniform1f(u.uHem, f.hem); gl.uniform1f(u.uGap, f.gap); gl.uniform1f(u.uHouse, f.house);
    gl.uniform4f(u.uMic, f.mx, f.my, f.mh, f.mk); gl.uniform4f(u.uBm, f.bx, f.by, f.br, f.b0); gl.uniform1f(u.uBeam, f.beam); gl.uniform4f(u.uRay, f.rx, f.ry, f.r0, f.rk);
    gl.uniform3fv(u.uTint, f.tint); gl.uniform3fv(u.uDusk, f.dusk); gl.uniform3fv(u.uWarm, f.warm);
  };
  return state => {
    f = state; look(); comb();
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    const cut = f.cutK > 0, sheet = cut ? f.cutout : f.word;
    gl.clearColor(cut ? .0706 : 0, cut ? .0118 : 0, cut ? .0392 : 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (cut) {                                       // считаем только прямоугольник с буквами
      const d = f.dpr, y0 = Math.max(0, f.h - f.cutY - sheet.y - sheet.h), y1 = Math.min(f.h, f.h - f.cutY - sheet.y);
      if (y1 <= y0) return true;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(Math.max(0, sheet.x) * d), Math.floor(y0 * d), Math.ceil(sheet.w * d), Math.ceil((y1 - y0) * d));
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, simT);
    if (cloth.dirty && cloth.live) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SC, SR, gl.RGBA, gl.FLOAT, cloth.pack());
    gl.activeTexture(gl.TEXTURE2); [f.word, f.cutout].forEach((b, n) => { if (b && b.src !== stitched[n]) stitch(n, b.src); });
    gl.bindTexture(gl.TEXTURE_2D, wordT[cut ? 1 : 0]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noiseT);
    // занавес: ближе всех, поэтому первым; за ним ничего не рисуется
    gl.useProgram(pc.p); common(pc.u);
    const u = pc.u;
    gl.uniform1i(u.uSim, 1); gl.uniform1f(u.uLive, cloth.live ? 1 : 0); gl.uniform1f(u.uCam, f.cam); gl.uniform1f(u.uFold, f.fold); gl.uniform1f(u.uOpen, f.run); gl.uniform1f(u.uOver, f.over);
    gl.uniform1f(u.uTop, f.top); gl.uniform1f(u.uLean, f.lean); gl.uniform1f(u.uSpan, f.span); gl.uniform1f(u.uSway, f.sway);
    gl.uniform3f(u.uLamp, f.lx, f.ly, f.lz); gl.uniform3fv(u.uBody, f.body); gl.uniform3fv(u.uGel, f.wash); gl.uniform3fv(u.uHi, f.hi); gl.uniform3fv(u.uPale, f.pale); gl.uniform1f(u.uGlow, f.glow); gl.uniform1f(u.uDepth, 1 / (f.fold * .62));
    gl.uniform1i(u.uWord, 2); gl.uniform1i(u.uPile, 3); gl.uniform2fv(u.uSheet, f.sheet); gl.uniform1f(u.uInk, f.ink); gl.uniform1f(u.uSeam, f.seam); gl.uniform1fv(u.uHot, f.hot);
    gl.uniform4f(u.uCut, f.cutY, f.cutK, f.h, 0); gl.uniform1f(u.uDpr, f.dpr);
    if (sheet) { gl.uniform4f(u.uBox, sheet.x, sheet.y, sheet.w, sheet.h); gl.uniform1f(u.uPx, sheet.src.width / sheet.w); }
    for (let i = 0; i < 2; i++) {
      gl.uniform1f(u.uSide, i ? 1 : -1); gl.uniform1f(u.uFront, i ? 0 : 8);
      gl.bindVertexArray(halves[i]); gl.drawElements(gl.TRIANGLES, f.columns * ROWS * 6, gl.UNSIGNED_SHORT, 0);
    }
    if (cut) { gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); return true; }
    const seen = f.gap > -2;
    if (seen && f.mk > .002) {
      gl.useProgram(pm.p); common(pm.u); gl.uniform2f(pm.u.uMove, f.dx, 0); gl.uniform1f(pm.u.uLit, f.lit); gl.uniform1f(pm.u.uSide, f.side); gl.uniform1f(pm.u.uFlip, 0); gl.bindVertexArray(mic);
      if (f.mk > .999) drawMic();
    }
    gl.disable(gl.BLEND);
    gl.useProgram(ps.p); common(ps.u); gl.uniform4f(ps.u.uMic, f.mx, f.my, f.mh, f.shade); gl.uniform1f(ps.u.uSide, f.side); gl.uniform1f(ps.u.uLeak, f.leak); gl.uniform1f(ps.u.uNear, step(.7, 1.7, f.mh / f.h)); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    if (seen && f.mk > .002) {
      gl.useProgram(pm.p); gl.bindVertexArray(mic); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (f.mk <= .999) {                            // тающий микрофон: сперва глубина, иначе видно его изнанку
        gl.colorMask(false, false, false, false); drawMic();
        gl.colorMask(true, true, true, true); drawMic();
      }
      gl.uniform1f(pm.u.uFlip, 1); drawMic();
    }
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(pd.p); common(pd.u); gl.uniform1f(pd.u.uDpr, f.dpr); gl.uniform1f(pd.u.uVis, seen ? 1 : 0);
    gl.bindVertexArray(dust); gl.drawArrays(gl.POINTS, 0, DUST);
    gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
    return true;
  };
}

export function createStage(canvas, { auto = true } = {}) {
  const cloth = new Cloth();
  let scene;
  try { scene = new Surface(canvas, gl => build(gl, cloth), { alpha: false, antialias: true }); } catch { return null; }
  if (!scene.gl) return null;

  const f = { w: 1, h: 1, dpr: 1, gel: new Float32Array(3), tint: new Float32Array(3), body: new Float32Array(3), hi: new Float32Array(3), wash: new Float32Array(3), pale: new Float32Array(3), dusk: new Float32Array(3), warm: new Float32Array(3), hot: new Float32Array(8), word: null, cutout: null, ink: 0, cutK: 0, cutY: 0 };
  const carry = [new Float32Array(SC), new Float32Array(SC)], where = new Float32Array(SC);
  const weak = auto && navigator.deviceMemory <= 4;           // скромный телефон: сразу начинаем с чуть меньшей чёткости
  let W = 0, H = 0, DPR = 1, scale = weak ? .78 : 1, last = 1, lastOpen = -1, lastW = 0, prev = 0, sum = 0, count = 0, slow = 0, cooling = 12, before = 0, settled = false;

  // не больше 4 млн точек: на больших экранах плотность 2 не видна, а стоит дорого
  const apply = () => { const top = Math.min(DPR, Math.sqrt(4e6 / (W * H))); scene.size(W, H, Math.max(Math.min(top, 1), top * scale)); };
  // место вдоль ткани → экран (как в шейдере, для середины высоты)
  const place = (s, run) => { const b = run + SQUEEZE * s, k = .55 * run + .5, t = clamp(.5 + .5 * (b - s) / k); return mix(s, b, t) + k * t * (1 - t); };

  function layout(st) {
    const w = W, h = H, open = clamp(st.open || 0), phone = step(900, 500, w);
    f.w = w; f.h = h; f.dpr = scene.dpr; f.t = st.t || 0;
    f.cam = 1.7 * Math.max(w * .8, h);
    f.fold = clamp(27 + w * .0175, 32, 64);
    f.hem = st.hem || h * .945; f.top = -.05 * h;
    const frame = mix(.16, .12, phone) * w;
    f.seam = 6 + f.fold * .12; f.over = f.seam * (1 - step(0, .05, open));
    f.run = open * (w / 2 - frame);
    f.lean = 4 * open * (1 - open) * Math.min(w * .06, 60) + 3 * step(0, .1, open);
    f.span = w * .5 * 1.25;
    f.gap = f.run - f.over;
    f.columns = Math.min(COLS - 1, Math.ceil((w * .5 / f.fold / mix(1, SQUEEZE, step(.0, 1, open)) + 1.5) * PER));
    f.sheet = [Math.min((COLS - 1) / PER, w * .5 / f.fold / SQUEEZE + 1.5) * f.fold, h * .995];       // сколько ткани видно в самом широком случае
    f.house = st.house ?? .4;
    const sp = st.spot || {}; f.sx = sp.x ?? w / 2; f.sy = sp.y ?? h / 2; f.sr = Math.max(1, sp.r ?? w * .4); f.sk = Math.max(0, sp.k ?? 0);
    // лампа прожектора: сверху, сбоку от пятна, поэтому складки всегда освещены чуть наискось
    f.lx = w * .5 + w * .55 + (f.sx - w / 2) * .1; f.ly = -h * .25; f.lz = f.cam * .62;
    f.rx = w * 1.04; f.ry = -.3 * h; f.r0 = f.sr * .12; f.rk = st.ray ?? .024;
    const m = st.mic || {}; f.mx = m.x ?? w / 2; f.my = m.y ?? h * .8; f.mh = Math.max(8, m.h ?? h * .5); f.mk = clamp(m.k ?? 0);
    f.dx = m.dx || 0; f.lit = clamp(m.lit ?? 1); f.shade = f.mk * f.lit * (1 - step(0, .25 * f.mh, Math.abs(f.dx)));
    f.beam = clamp(st.beam ?? 0, 0, 1.5); f.side = (st.side ?? 1) < 0 ? -1 : 1;
    const room = f.side > 0 ? w - frame - f.mx : f.mx - frame;                 // лампа не прячется за собранной тканью
    // лампа всегда выше кадра: если фигура мелкая, луч продолжается вверх под тем же углом
    const fall = 2.15 * f.mh; f.by = Math.min(f.my - fall, -.12 * h);
    f.bx = f.mx + f.side * Math.min(.52 * f.mh, Math.max(room, .12 * w) * .88 * Math.min(1, fall / f.my)) * (f.my - f.by) / fall; f.br = Math.min(POOL * f.mh, w * .44, h * .42); f.b0 = .055 * f.mh;
    f.glow = f.beam * step(0, .05, open) * mix(1.5, .5, step(.06, .7, open));
    f.leak = 3.4 * step(0, .03, open) * (1 - step(.03, .34, open));
    f.sway = st.sway ?? 1;
    f.ink = f.word ? clamp(st.word?.k ?? 0) : 0; if (st.word?.hot) f.hot.set(st.word.hot);
    f.cutK = f.cutout && !open ? clamp(st.cut?.k ?? 0) : 0; f.cutY = st.cut?.y || 0; if (f.cutK) f.ink = 0;
    const T = st.tint || [.64, .063, .247], G = st.gel || [1, .945, .84];
    let max = 0;
    for (let i = 0; i < 3; i++) { f.tint[i] = lin(clamp(T[i])); f.gel[i] = lin(clamp(G[i])); max = Math.max(max, f.tint[i]); }
    // цвет ткани и цвет блика выводятся из одного цвета: блик светлее, а тёмный бархат остаётся тёмным
    max = Math.max(max, .004);
    const gain = max ** -.5, lift = .028;
    for (let i = 0; i < 3; i++) { f.body[i] = f.tint[i] * .62; f.hi[i] = (f.tint[i] * .92 + max * lift) * gain; f.wash[i] = Math.pow(f.gel[i], .7); const near = mix(f.tint[i] / max, 1, .25); f.dusk[i] = mix(f.gel[i], 1, .6) * mix(1, near, .92); f.warm[i] = f.gel[i] * mix(1, near, .16); f.pale[i] = (f.tint[i] * .6 + max * (i === 2 ? .42 : .3)) * gain * f.wash[i]; }
  }

  function motion(st) {
    const dt = clamp(st.dt || 0, 0, .05), open = clamp(st.open || 0);
    const jump = lastOpen < 0 || Math.abs(open - lastOpen) > .18 || W !== lastW;
    const move = jump || !dt ? 0 : (open - lastOpen) / dt;
    if (jump && lastOpen >= 0 && W !== lastW) cloth.calm();
    lastOpen = open; lastW = W;
    if (!dt) return;
    if (!move && !cloth.live) return;
    const speed = clamp(move * (W / 2) * .75, -W * 1.1, W * 1.1);
    for (let i = 0; i < SC; i++) { const s = i / (SC - 1) * f.span, moved = f.run > 1 ? clamp((place(s, f.run) - s) / f.run) : (i ? 0 : 1); carry[0][i] = -speed * moved; carry[1][i] = speed * moved; }
    cloth.step(dt, carry, W * .12 + 20);
  }

  // Если телефон не успевает, чёткость снижается в два шага. Если от этого не стало быстрее
  // (например, система сама держит 30 кадров), возвращаем как было и больше не трогаем.
  function pace(rest) {
    const now = performance.now(), d = now - prev; prev = rest ? 0 : now;        // в покое кадры реже нарочно, их не считаем
    if (!auto || settled || rest || d > 160 || d < 1) return;
    if (cooling > 0) { cooling--; return; }
    count++; sum += d; if (d > 21) slow++;
    if (count < 30) return;
    const mean = sum / count, late = slow > count * .5; count = sum = slow = 0;
    if (before && mean > before * .88) { scale = last; settled = true; apply(); return; }
    if (!late || scene.dpr <= 1.01 || scale < .65) { before = 0; return; }
    before = mean; last = scale; scale = scale > .9 ? .78 : .6; cooling = 12; apply();
  }

  // Репетиция: каждый слой один раз рисуется в углу 1×1, чтобы видеокарта подготовила его до того, как занавес пойдёт
  function rehearse() {
    if (!scene.scene || !W || scene.gl.isContextLost()) return;
    f.trial = true;
    for (const k of [1, .5]) { layout({ open: .5, beam: 1, spot: { k: 1 }, mic: { k } }); scene.scene(f); }
    f.trial = false;
  }

  const api = {
    ready: null,
    get lost() { return scene.gl.isContextLost(); },
    get scale() { return scale; },
    size(w, h, dpr = 1) {
      const d = Math.min(2, dpr || 1);
      if (w === W && h === H && d < DPR) { settled = true; scale = 1; }        // чёткостью управляет страница
      W = Math.max(1, w); H = Math.max(1, h); DPR = d; apply(); return api;
    },
    draw(st) { if (!W) return api; layout(st); motion(st); pace(st.rest); scene.draw(f); return api; },
    calm() { cloth.calm(); return api; },
    word(src, box) { f.word = { src, ...box }; return api; },
    cut(src, box) { f.cutout = { src, ...box }; return api; },
    touch(x, y, dx = 0, dy = 0) {
      if (!W) return api;
      const sd = x < W / 2 ? 0 : 1, pull = clamp(dx, -40, 40), push = Math.min(36, Math.hypot(dx, dy)), rx = Math.max(34, W * .06), ry = H * .085;
      for (let i = 0; i < SC; i++) where[i] = W / 2 + (sd ? 1 : -1) * place(i / (SC - 1) * f.span, f.run || 0);
      for (let i = 0; i < SC; i++) for (let j = 1; j < SR; j++) {
        const u = (where[i] - x) / rx, v = (mix(f.top, f.hem, j / (SR - 1)) - y) / ry, g = Math.exp(-(u * u + v * v) * .9), k = i * SR + j;
        if (g < .01) continue;
        cloth.vq[sd][k] = clamp(cloth.vq[sd][k] + pull * 9 * g, -420, 420);
        cloth.vp[sd][k] = clamp(cloth.vp[sd][k] - push * 8 * g, -380, 380);
      }
      cloth.live = cloth.dirty = true;
      return api;
    },
  };
  const wait = () => api.ready = scene.ready.then(() => { if (scene.ok) rehearse(); return scene.ok; });
  canvas.addEventListener('webglcontextrestored', wait);
  wait();
  return api;
}
