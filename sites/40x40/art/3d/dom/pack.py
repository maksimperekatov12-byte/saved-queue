# Два прохода (рассеянный свет и лампы) → out/face.png: сверху дом без огней, снизу только огни. Рядом out/face_look.jpg: как это выглядит при свете сайта
import os, sys
import bpy, cv2, numpy as np
D = os.path.dirname(os.path.abspath(__file__))+'/out/'
def exr(n):                                         # картинка рендера: цвет и прозрачность
    i = bpy.data.images.load(D+n); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.empty(w*h*4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1].copy(); return a[..., :3], a[..., 3]
enc = lambda x: np.where(x <= .0031308, x*12.92, 1.055*np.clip(x, 0, None)**(1/2.4)-.055)
def soft(x, w=1.):                                  # плёночное плечо по яркости, в пересвете цвет уходит в белый
    l = (x*[.25, .60, .15]).sum(-1, keepdims=True); m = 1-np.exp(-l*w); y = x*(m/np.maximum(l, 1e-6)); over = np.clip(y-1, 0, None).sum(-1, keepdims=True); y = np.minimum(y, 1); return np.clip(y+(1-y)*np.clip(over*.45, 0, .85), 0, 1)
scr = lambda a, b: 1-(1-np.clip(a, 0, 1))*(1-np.clip(b, 0, 1))
def bloom(x):                                       # ореол вокруг ярких точек, как на снимке
    hi = np.clip(x-.55, 0, 6); r = x*1.
    for s, k in ((2.2, .22), (7, .10), (24, .05)): r = r+cv2.GaussianBlur(hi, (0, 0), s*x.shape[1]/1400)*k
    return r
def fill(rgb, al):                                  # за краем дома продолжаем его же цвет: небо не просвечивает по контуру
    k = (al > .98).astype(np.float32)[..., None]; c = rgb*k; w = k.copy()
    for s in (1, 2, 4, 8, 16, 32):
        b = cv2.GaussianBlur(c, (0, 0), s); v = cv2.GaussianBlur(w, (0, 0), s); v = v[..., None] if v.ndim == 2 else v; g = b/np.maximum(v, 1e-5); m = (w < .5)&(v > .02); c = np.where(m, g, c); w = np.where(m, 1., w)
    return np.where(w > .5, c, 0)
def main(env='env.exr', lamps='lamps.exr', out='face', e1=.60, e2=1.0):
    a, al = exr(env); b, _ = exr(lamps); H, W = a.shape[:2]
    cy = ((b[..., 1] > 2.2*b[..., 0])&(b[..., 2] > 2.2*b[..., 0])&(b[..., 1] > .25)).astype(np.float32); cy = cv2.GaussianBlur(cy, (0, 0), .8)[..., None]; b = b*(1-cy*(1-.07*np.linspace(2.2, .5, H)[:, None, None])); a = a*(1-.5*cy)      # бирюзовое окно светится едва
    if al.min() < .5: a = fill(a, al); b = fill(b, al)
    base = enc(soft(a*float(e1), 1.5)); base = np.clip(base-.10*(1-base)*base*2, 0, 1); glow = enc(soft(bloom(b)*float(e2), 1.6)); glow = np.clip((glow-.035)/.965, 0, 1)
    both = np.concatenate([base, glow], 0); cv2.imwrite(D+out+'.png', (both[..., ::-1]*255+.5).astype(np.uint8))
    AMB = {'0': (1, 1, 1), '1': (.52, .62, .80), '2': (.54, .60, .76), '3': (.96, .96, .98)}; HOME = {'0': .5, '1': .7, '2': 1, '3': 0}
    r = [scr(base*AMB[k], glow*HOME[k]) for k in '0123']; r = np.concatenate([np.concatenate(r[:2], 1), np.concatenate(r[2:], 1)], 0); cv2.imwrite(D+out+'_look.jpg', cv2.resize((r[..., ::-1]*255).astype(np.uint8), None, fx=.9, fy=.9, interpolation=cv2.INTER_AREA), [1, 90])
    print('размер', W, H, 'среднее', base.mean((0, 1)).round(2), glow.mean((0, 1)).round(3))
if __name__ == '__main__': main(*sys.argv[1:6])
