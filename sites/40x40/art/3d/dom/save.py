# Готовые картинки → сайт (AVIF и WebP) и папка art/real в полном качестве. Без имён сохраняет все, с именами только названные
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import cv2, numpy as np
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.normpath(D+'/../../..')+'/'; S = D+'/out/'; BEFORE = open(D+'/before').read().strip()
import io, subprocess
JOBS = [('town-wide', 2560, 1429, 1), ('town-tall', 1240, 2204, 1), ('house-wide', 2560, 1429, 1), ('house-tall', 1230, 2630, 1), ('dawn-wide', 1920, 1074, 0), ('dawn-tall', 1000, 1777, 0)]
def square(a, x, y, s, lean=None):                      # квадрат из снимка; за краем снимок продолжается отражением и чем дальше, тем сильнее размыт
    w = a.shape[1]; p = w//4; b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_REFLECT_101).astype(np.float32); far = cv2.distanceTransform(np.pad(np.zeros(a.shape[:2], np.uint8), p, constant_values=1), cv2.DIST_L2, 5)[..., None]/w
    if lean:                                            # левый край: полоска у самого края растянута вдвое, и линии потолка идут дальше прямо. Наклон, на какой высоте он такой и где линии ровные (доли ширины)
        k, top, flat = lean; Y, X = np.mgrid[0:b.shape[0], 0:p].astype(np.float32); b[:, :p] = cv2.remap(b, p+(p-X)*.5, Y+1.5*k*(flat*w-(Y-p))/((flat-top)*w)*(p-X), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
    for d in (.004, .012) if lean else (.004, .012, .03): b = b+(cv2.GaussianBlur(b, (0, 0), w*d)-b)*np.clip(far/(d*(6 if lean else 2.4)), 0, 1)
    x, y, s = p+round(x*w), p+round(y*w), round(s*w); return Image.fromarray(cv2.resize(np.clip(b[y:y+s, x:x+s], 0, 255).astype(np.uint8), (900, 900), interpolation=cv2.INTER_AREA if s > 900 else cv2.INTER_CUBIC)[..., ::-1].copy())
def people(n, src, x, y, s, lean, off):                 # люди за окнами: комната без людей и отдельно люди с прозрачным фоном, на сайте качаются только они
    a = cv2.imread(R+f'art/real/{src}.jpg'); m = cv2.imread(R+f'art/real/{src}-kontur.png', 0); w = a.shape[1]; z = np.zeros_like(m)
    if off: x0, y0, x1, y1 = (round(v*w) for v in off); z[y0:y1, x0:x1] = 255; z[m > 40] = 0; a = cv2.inpaint(a, z, 7, cv2.INPAINT_TELEA)      # закрашиваем лишнее
    room = square(cv2.inpaint(a, cv2.dilate((m > 8).astype(np.uint8), np.ones((9, 9), np.uint8)), 5, cv2.INPAINT_TELEA), x, y, s, lean); near = cv2.GaussianBlur(cv2.dilate(m, np.ones((31, 31), np.uint8)), (0, 0), 6)[..., None]/255
    alpha = square(cv2.merge([m]*3), x, y, s, lean).convert('L'); folk = square((a*near+cv2.GaussianBlur(a, (0, 0), 40)*(1-near)).astype(np.uint8), x, y, s, lean); whole = Image.composite(folk, room, alpha); folk.putalpha(alpha)
    whole.save(R+f'img/{n}.webp', quality=74, method=6)  # цельный снимок: для браузеров без скриптов
    for im, k in ((room, 'fon'), (folk, 'lyudi')): im.save(R+f'img/{n}-{k}.webp', quality=74, method=6); im.save(R+f'img/{n}-{k}.avif', quality=52, speed=3, subsampling='4:2:0')
    return n, {f: os.path.getsize(R+'img/'+f)//1024 for f in sorted(os.listdir(R+'img')) if f.startswith(n)}
def was(p): return int(subprocess.run(['git', '-C', R, 'cat-file', '-s', BEFORE+':./'+p], capture_output=True, text=True, check=True).stdout)
def fit(im, kind, goal, qs):                            # качество подбираем так, чтобы картинка весила как прежняя
    lo, hi = 0, len(qs)-1; best = None
    while lo <= hi:
        m = (lo+hi)//2; f = io.BytesIO(); im.save(f, kind, quality=qs[m], **({'method': 6} if kind == 'WEBP' else {'speed': 5, 'subsampling': '4:2:0'})); n = f.tell()
        if n <= goal*1.04: best = (qs[m], f.getvalue()); lo = m+1
        else: hi = m-1
    return best
def one(j):
    n, w, h, art = j; im = Image.open(S+n+'.png').convert('RGB'); out = []
    if art: im.save(R+f'art/real/{n}.jpg', quality=93, subsampling=0, optimize=True)
    if im.size != (w, h): im = im.resize((w, h), Image.LANCZOS)
    for kind, ext in (('WEBP', 'webp'), ('AVIF', 'avif'))[:2 if art else 1]:
        q, d = fit(im, kind, was(f'img/{n}.{ext}'), list(range(40, 90, 3))); open(R+f'img/{n}.{ext}', 'wb').write(d); out.append(f'{ext} q{q} {len(d)//1024} КБ')
    return n, out
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(one, [j for j in JOBS if len(sys.argv) < 2 or j[0] in sys.argv[1:]]): print(*r)
    if len(sys.argv) < 2 or 'face' in sys.argv: im = Image.open(S+'face.png').convert('RGB'); im.save(R+'img/face.webp', quality=82, method=6); im.save(R+'img/face.avif', quality=50, speed=3, subsampling='4:2:0'); print('face', im.size)
    for j in (('hall', 'lyudi-zal', -.05, 0, .84, None, (.343, .598, .365, .628)), ('cabin', 'lyudi-kabinka', -.15, -.15, 1.15, (.16, .29, .55), (0, .925, .05, 1))):      # какой квадрат снимка берём (левый край, верх, сторона), куда уходят линии потолка, что закрасить: всё в долях ширины снимка
        if len(sys.argv) < 2 or j[0] in sys.argv[1:]: print(*people(*j), 'КБ')
    if len(sys.argv) < 2 or 'touch' in sys.argv: im = Image.open(S+'house-wide.png').convert('RGB').crop((1396, 508, 1990, 1102)).resize((180, 180), Image.LANCZOS); im.save(R+'img/touch.png', optimize=True); print('touch', os.path.getsize(R+'img/touch.png')//1024)      # значок на экране телефона
    if len(sys.argv) < 2 or 'og' in sys.argv: Image.open(S+'og.png').convert('RGB').save(R+'img/og.jpg', quality=90, optimize=True, progressive=True); print('og', os.path.getsize(R+'img/og.jpg')//1024)
