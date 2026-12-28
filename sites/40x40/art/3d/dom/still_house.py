# Крупный дом в спокойной версии: чистовой рендер ложится в реалистичную картинку house-wide на место прежнего дома
import cv2, numpy as np
from pack import exr, enc, soft, scr, bloom
from still_town import git, ss, O
X0, Y0, X1, Y1 = 1090, 230, 2370, 1290
H0, W0 = 1536, 2752; yy, xx = np.mgrid[0:H0, 0:W0].astype(np.float32); rng = np.random.default_rng(7)
def grow(src, out, y0, y1, edge, side, step, slope=0., tone=6., wide=64, soft_=7):      # продолжаем вид за край прежнего дома: берём соседний кусок со сдвигом step, линии земли идут с наклоном slope
    e = np.round([edge(y) for y in range(H0)]).astype(int); k = (xx-e[:, None])*side; back = np.where(k > 0, k-np.ceil(np.maximum(k, 1)/step)*step, k); t = cv2.remap(src.astype(np.float32), (e[:, None]+back*side).astype(np.float32), (yy+slope*(k-back)*(k > 0)).astype(np.float32), cv2.INTER_LINEAR)
    rows = np.arange(H0); near = lambda im, s: np.stack([im[rows, e+s*i*side] for i in range(2, 13)]).mean(0); d = cv2.GaussianBlur((near(src, -1)-near(t, 1)).astype(np.float32)[:, None], (1, 0), 0, sigmaY=tone).reshape(H0, 1, 3); t = t+d*np.exp(-np.clip(k, 0, 999)/45)[..., None]      # тон без скачка на стыке
    a = ss(y0-soft_, y0+soft_, yy)*(1-ss(y1-soft_, y1+soft_, yy))*ss(-3, 3, k)*(k < wide); out[:] = out*(1-a[..., None])+t*a[..., None]
def wide(env='s_env.exr', lamps='s_lamps.exr'):
    im = git('art/real/house-wide.jpg')[..., ::-1]/255; a, al = exr(env); b, _ = exr(lamps); al = al[..., None]; H, W = al.shape[:2]
    full = lambda v: np.pad(v, ((Y0, H0-Y1), (X0, W0-X1), (0, 0)))
    # 1. прежний дом и буквы убираем: вверху ровное небо, ниже его крыши продолжаем то, что видно слева и справа от него
    bg = im.copy(); L, R = 1166, 2290
    for y in range(480, 1172): bg[y, L:L+170] = im[y, L-1:L-171:-1]; bg[y, R-170:R] = im[y, R+169:R-1:-1]
    bl = cv2.GaussianBlur(bg, (0, 0), 5); m = (ss(1150, 1172, xx)*(1-ss(1330, 1336, xx))+ss(2120, 2126, xx)*(1-ss(2284, 2306, xx)))[..., None]*ss(766, 790, yy)[..., None]*(1-ss(1158, 1172, yy))[..., None]; bg = im*(1-m)+(bg*.65+bl*.35)*m
    for y in range(400, 860): l = bg[y, 1288:1300].mean(0); r = bg[y, 2180:2192].mean(0); t = np.linspace(0, 1, 880)[:, None]; bg[y, 1300:2180] = l*(1-t)+r*t
    el = lambda y: 1174-(y-850)*.016; er = lambda y: 2267+(y-850)*.0476                                  # края прежнего дома
    for y0, y1, step, slope, tone in ((940, 1000, 13, 0, 6), (1000, 1100, 50, 0, 6), (1100, 1140, 40, .17, 6), (1140, 1186, 40, 0, 1.2)): grow(im, bg, y0, y1, el, 1, step, slope, tone)
    for y0, y1, step, slope, tone in ((890, 912, 46, 0, 6), (912, 1024, 26, 0, 6), (1024, 1104, 30, 0, 6), (1104, 1146, 30, .21, 2), (1146, 1186, 30, 0, 1.2)): grow(im, bg, y0, y1, er, -1, step, slope, tone)
    # 2. дом: рассеянный свет вечера и лампы
    base = enc(soft(a[..., :3]*.56, 1.5)); base = np.clip(base-.10*(1-base)*base*2, 0, 1)*np.array([.70, .64, .74]); cy = ((b[..., 1] > 2.2*b[..., 0])&(b[..., 2] > 2.2*b[..., 0])&(b[..., 1] > .25)).astype(np.float32); cy = cv2.GaussianBlur(cv2.dilate(cy, np.ones((5, 5))), (0, 0), .8)[..., None]; lamp = b[..., :3]*(1-cy*.9); l = lamp.max(-1, keepdims=True); v, u = np.mgrid[0:H, 0:W]; reg = ((u+X0 > 1540)&(u+X0 < 1850)&(v+Y0 > 610)&(v+Y0 < 830))[..., None]; dim = 1-.62*np.exp(-(((u+X0-1692)/150)**2+((v+Y0-722)/62)**2))[..., None]; near = cv2.GaussianBlur((reg&(l > 3)).astype(np.float32), (0, 0), 2.2)[..., None]; lamp = np.where(reg&(l > 3), lamp*.72/np.maximum(l, 1e-6), lamp*dim)*(1-.35*near*(l <= 3)); core = cv2.GaussianBlur((reg&(l > 3)).astype(np.float32), (0, 0), .7)[..., None];      # буквы светятся, но не сливаются в пятно
    base = base*(1-.5*cy)
    glow = enc(soft(bloom(lamp)*1.0, 1.6)); house = scr(base, glow); house = house*(1-core)+np.array([1., .965, .90])*core;  g = full(glow*(1-al)); A = full(al); F = full(house)
    # 3. снег перед домом: от прежнего цоколя следа нет, у стен сугроб, тёплый свет от входа и тень
    wing = ss(1192, 1204, xx)*(1-ss(1408, 1420, xx))+ss(1990, 2002, xx)*(1-ss(2244, 2262, xx)); line = 1187+10*ss(1500, 1900, xx)-17*ss(2090, 2150, xx); sy = np.where(xx < 1700, 2*1187-yy, yy+44).astype(np.float32)      # ниже line чистый снег: берём его
    lay = [cv2.remap(im.astype(np.float32), xx+s, sy, cv2.INTER_LINEAR) for s in (170, 0, -190)]; k = ss(1280, 1400, xx)[..., None]; q = ss(2010, 2130, xx)[..., None]; lay = lay[0]*(1-k)+lay[1]*(k-q)+lay[2]*q
    tone = cv2.blur(im[:, 1118:1168].mean(1)[:, None], (1, 7))-cv2.blur(lay[:, 1190:1260].mean(1)[:, None], (1, 7)); lay = lay+tone.reshape(H0, 1, 3)*(1-ss(1180, 1400, xx))[..., None]
    m = ss(1176, 1188, xx)*(1-ss(2262, 2276, xx))*ss(1140, 1146, yy)*(1-ss(line-4, line+4, yy)); bg = bg*(1-m[..., None])+lay*m[..., None]
    cx = 1726; warm = (np.exp(-(((xx-cx)/330)**2+((yy-1214)/46)**2))*.60+np.exp(-(((xx-cx)/620)**2+((yy-1196)/40)**2))*.34)*ss(1150, 1176, yy); foot = np.where(xx < 1700, 1157+(xx-1200)*.019, 1171+(xx-1990)*.014); n = lambda s: (lambda v: v/v.std())(cv2.GaussianBlur(rng.standard_normal((1, W0)).astype(np.float32), (0, 0), s)); top = foot-3.4-n(26)*1.5-n(5)*.7
    sh = np.exp(-np.clip(yy-top, 0, 99)/7)*ss(-1, 1, yy-top)*wing*.20
    r = bg*(1-sh[..., None]); r = scr(r, r*np.array([1., .68, .36])*warm[..., None]*1.25); snow = r = scr(r, g*.9); F = F*(1-(np.exp(-np.clip(top-yy, 0, 99)/8)*wing*.26)[..., None]); r = r*(1-A)+F*A
    m = (wing*ss(-1.1, 1.1, yy-top)*(yy < 1187))[..., None]; r = r*(1-m)+snow*m
    lum = im.mean(-1); up = np.roll(lum-cv2.GaussianBlur(lum, (0, 0), 3), -16, 0)/.06+ss(1160, 1184, yy)*2.4-1.2; tw = (cv2.GaussianBlur(ss(0, 1, up), (0, 0), .7)*(1-ss(1186, 1194, yy))*ss(1150, 1158, yy)*ss(2120, 2200, xx+n(9))*(1-ss(2274, 2286, xx))*(np.abs(xx-2213) > 8))[..., None]; r = r*(1-tw)+np.roll(im, -16, 0)*tw      # ветки перед правым углом
    # 4. фонари, что стоят ближе дома
    out = np.clip(r, 0, 1)[..., ::-1]*255; src = im[..., ::-1]*255
    for px, top, hx, hy in ((1230, 1147, 1270, 1141), (2213, 1158, 2166, 1144)):      # столб продолжаем вверх его же картинкой
        for y in range(top, 1196): w = 5; k = .5+.5*np.clip((y-top)/2, 0, 1); row = src[1200+(y-top)%22, px-w-3:px+w+4]; al_ = np.clip(1.4-np.abs(np.arange(-w-3, w+4))/w*1., 0, 1)[:, None]*k; out[y, px-w-3:px+w+4] = out[y, px-w-3:px+w+4]*(1-al_)+row*al_
        arm = np.zeros((H0, W0), np.uint8); cv2.line(arm, (px*16, top*16+8), (hx*16, hy*16+16), 255, 3, cv2.LINE_AA, 4); arm = arm[..., None]/255.*.92; out = out*(1-arm)+np.array([62, 54, 60])*arm
    for hx, hy in ((1270, 1141), (2166, 1144)): d = (xx-hx)**2+(yy-hy)**2; q = (np.exp(-d/(2*7**2))*1.0+np.exp(-d/(2*24**2))*.40+np.exp(-d/(2*66**2))*.12)[..., None]*np.array([150, 215, 255], np.float32); out = 255-(255-out)*(255-np.clip(q, 0, 255))/255
    return np.clip(out, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    w = wide(); cv2.imwrite(O+'house-wide.png', w); old = git('art/real/house-wide.jpg'); T = git('art/real/house-tall.jpg'); tpl = T[2300:2600, 100:1100].astype(np.uint8)      # высокая картинка: тот же снимок с продолженным небом
    q = cv2.matchTemplate(old.astype(np.uint8), tpl, cv2.TM_CCOEFF_NORMED); _, v, _, at = cv2.minMaxLoc(q); ox, oy = at[0]-100, at[1]-2300; print('высокая картинка: совпадение', round(float(v), 4), 'сдвиг', ox, oy)
    y0 = -oy; h = min(1536, 2630+oy); part = old[:h, ox:ox+1230]; diff = np.abs(T[y0:y0+h]-part).mean(-1); print('отличие по строкам', [round(float(diff[i].mean()), 1) for i in (0, 60, 120, 200, 300, 600, 1000, 1400)])
    new = w[:h, ox:ox+1230].astype(np.float32); a = ss(150, 330, np.arange(h, dtype=np.float32))[:, None, None]; T[y0:y0+h] = T[y0:y0+h]*(1-a)+new*a; cv2.imwrite(O+'house-tall.png', np.clip(T, 0, 255).astype(np.uint8))
