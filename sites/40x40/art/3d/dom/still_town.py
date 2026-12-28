# Дом в готовых картинках города: town-*, dawn-*, og.jpg. Сам дом снят живым городом с точки снимка (shot.js, вдвое крупнее), снимки берутся из истории: какими были до нового дома
import cv2, numpy as np, os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.normpath(D+'/../../..')+'/'; O = S = D+'/out/'; BEFORE = open(D+'/before').read().strip()
def git(p):
    return cv2.imdecode(np.frombuffer(subprocess.run(["git", "-C", R, "show", BEFORE+":./"+p], capture_output=True, check=True).stdout, np.uint8), cv2.IMREAD_COLOR).astype(np.float32)
half = lambda n: cv2.resize(cv2.imread(S+n), (800, 800), interpolation=cv2.INTER_AREA).astype(np.float32)
X0, Y0 = 980, 188; ss = lambda a, b, v: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
yy, xx = np.mgrid[0:800, 0:800].astype(np.float32); px, py = xx+X0, yy+Y0
rng = np.random.default_rng(4); n1 = cv2.GaussianBlur(rng.random((800, 800)).astype(np.float32), (0, 0), 1.6); n2 = cv2.GaussianBlur(rng.random((800, 800)).astype(np.float32), (0, 0), 5); nz = (n1-n1.mean())/n1.std()*2.2+(n2-n2.mean())/n2.std()*3.2
def patch(photo, new):                                  # photo: кусок снимка 800×800
    m = half('q_mask.png')[..., 0]/255; m = cv2.GaussianBlur(m, (0, 0), .7)
    side = ss(70, 92, np.abs(px-1380)); low = 1-side*ss(-3, 4, py-(703+nz))-(1-side)*ss(717, 720, py)      # перед углами дома кусты и фонари самого снимка
    box = ss(1222, 1246, px)*(1-ss(1512, 1536, px))*ss(486, 506, py)*(1-ss(700, 712, py))*(1-ss(604, 614, py)*(1-ss(1286, 1296, px))); a = np.maximum(m, box)*np.clip(low, 0, 1); return a[..., None]
def run(kind):
    new = half('q_on.png' if kind == 'on' else 'q_off.png'); out = {}
    for name, ox, oy in (('town-wide', 0, 0), ('town-tall', 756, -668)):
        full = git(f'art/real/{name}.jpg'); x, y = X0-ox, Y0-oy; p = full[y:y+800, x:x+800].copy(); p2 = cv2.remap(p, np.minimum(px, 2515-px)-X0, yy, cv2.INTER_LINEAR); w = ((px < 1290)*ss(606, 616, py)*(1-ss(698, 706, py)))[..., None]; p = p*(1-w)+p2*w; a = patch(p, new); r = p*(1-a)+new*a
        if kind == 'on':                                # тёплый отсвет на снег и воздух вокруг, огоньки фонарей перед домом
            g = np.exp(-(((px-1380)/190)**2+((py-640)/120)**2))[..., None]*np.array([.18, .42, .62], np.float32)*34; r = 255-(255-r)*(255-g)/255
            for gx, gy, s, k in ((1303, 706, 2.2, .9), (1297, 714, 2.6, 1), (1290, 722, 3, 1), (1448, 706, 2.2, .9), (1454, 714, 2.6, 1), (1461, 722, 3, 1)):
                d = (px-gx)**2+(py-gy)**2; g = (np.exp(-d/(2*s*s))*.95+np.exp(-d/(2*(s*3.4)**2))*.28)[..., None]*np.array([150, 214, 255], np.float32)*k; r = 255-(255-r)*(255-np.clip(g, 0, 255))/255
        full[y:y+800, x:x+800] = r; out[name] = full
    return out
if __name__ == '__main__':
    on, off = run('on'), run('off'); same = np.abs(git('art/real/town-tall.jpg')[668:668+1536, :]-git('art/real/town-wide.jpg')[:, 756:1996]).mean(); print('высокая и широкая совпадают, отличие', same.round(2))
    for n, f in on.items(): cv2.imwrite(O+n+'.png', np.clip(f, 0, 255).astype(np.uint8))
    for n, f in off.items(): cv2.imwrite(O+n+'-off.png', np.clip(f, 0, 255).astype(np.uint8))
    for n in ('wide', 'tall'):                          # рассвет: та же картинка в другом свете. Перевод цвета берём по соседним местам
        d = git(f'img/dawn-{n}.webp'); h, w = d.shape[:2]; old = cv2.resize(git(f'art/real/town-{n}.jpg'), (w, h), interpolation=cv2.INTER_AREA); new = cv2.resize(off['town-'+n], (w, h), interpolation=cv2.INTER_AREA); k = w/(2752 if n == 'wide' else 1240); ox, oy = (0, 0) if n == 'wide' else (756, -668)
        Y, X = np.mgrid[0:h, 0:w].astype(np.float32); PX, PY = X/k+ox, Y/k+oy; feat = lambda im: np.stack([np.ones_like(PY), im[..., 0]/255, im[..., 1]/255, im[..., 2]/255, (PY-600)/200, ((PY-600)/200)**2, im[..., 0]/255*(PY-600)/200, im[..., 1]/255*(PY-600)/200, im[..., 2]/255*(PY-600)/200, (im/255).mean(-1)**2], -1)
        near = (PY > 470)&(PY < 760)&(np.abs(PX-1380) > 150)&(np.abs(PX-1380) < 420); A = feat(old)[near]; c, *_ = np.linalg.lstsq(A, d[near], rcond=None); err = np.abs(A@c-d[near]).mean()
        lamp = (((new[..., 2]-new[..., 0] > 45)|(new.mean(-1) > 200))&(PY > 700)&(PY < 740)&(np.abs(PX-1380) > 60)).astype(np.uint8); new = cv2.inpaint(np.clip(new, 0, 255).astype(np.uint8), cv2.dilate(lamp, np.ones((5, 5), np.uint8)), 5, cv2.INPAINT_TELEA).astype(np.float32)      # фонари погасли
        r = feat(new)@c; g = r.mean(-1, keepdims=True)*d[near].mean(0)/d[near].mean(); hm = cv2.warpAffine(half('q_mask.png')[..., 0]/255, np.float32([[k, 0, (X0-ox)*k], [0, k, (Y0-oy)*k]]), (w, h))[..., None]; r = r*(1-.55*hm)+g*.55*hm      # камень на рассвете бледнее
        a = ss(1205, 1230, PX)*(1-ss(1528, 1553, PX))*ss(470, 495, PY)*(1-ss(722, 738, PY)); a = a[..., None]; f = d*(1-a)+r*a; cv2.imwrite(O+f'dawn-{n}.png', np.clip(f, 0, 255).astype(np.uint8)); print('рассвет', n, 'ошибка перевода', err.round(2))
    # картинка для ссылок: ищем, как она вырезана из широкой, и кладём туда же новый дом
    og = git('img/og.jpg'); W = git('art/real/town-wide.jpg'); best = None; tpl = og[200:560, 60:1140].astype(np.uint8)
    for k in np.arange(.40, .56, .002):
        s = cv2.resize(W, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.uint8)
        if s.shape[0] < 360 or s.shape[1] < 1080: continue
        q = cv2.matchTemplate(s, tpl, cv2.TM_CCOEFF_NORMED); _, v, _, at = cv2.minMaxLoc(q)
        if best is None or v > best[0]: best = (v, k, at[0]-60, at[1]-200)
    v, k, ax, ay = best; print('картинка для ссылок: совпадение', round(float(v), 4), 'масштаб', round(float(k), 4), 'сдвиг', ax, ay)
    M = np.float32([[k, 0, -ax], [0, k, -ay]]); new = cv2.warpAffine(on['town-wide'], M, (1200, 630), flags=cv2.INTER_AREA); s = cv2.resize(on['town-wide'], None, fx=k, fy=k, interpolation=cv2.INTER_AREA); new = np.zeros_like(og); h0, w0 = min(630, s.shape[0]-ay), min(1200, s.shape[1]-ax); new[:h0, :w0] = s[ay:ay+h0, ax:ax+w0]
    Y, X = np.mgrid[0:630, 0:1200].astype(np.float32); PX, PY = (X+ax)/k, (Y+ay)/k; a = ss(1190, 1222, PX)*(1-ss(1536, 1568, PX))*ss(452, 490, PY)*(1-ss(728, 742, PY)); a = a[..., None]; f = og*(1-a)+new*a; cv2.imwrite(O+'og.png', np.clip(f, 0, 255).astype(np.uint8)); print('шов', np.abs(og-new)[(a[..., 0] > .02)&(a[..., 0] < .5)].mean().round(2))
