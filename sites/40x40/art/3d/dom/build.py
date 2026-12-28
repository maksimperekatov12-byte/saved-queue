# Сборка дома, свет и камеры. Запуск: python build.py камера проход ширина высота сэмплы выход.exr (все шаги по порядку: sobrat.sh)
# Камеры: site (точка, где останавливается полёт), still (крупная готовая картинка), photo (как на фотографии фасада). Проходы: env рассеянный свет, lamps одни лампы, day и both для глаз
import sys, os, math, random, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import house as H
from house import *
clean(); C = bpy.context; scn = C.scene; H.C = C

def build(people=None):
    st = stone('stone', '#CDB296', '#B4977A', '#94785E'); st2 = stone('stone2', '#D0B69B', '#BB9F84', '#A08468', row=.31, wide=1.25); tile = stone('tile', '#CBB094', '#B3977B', '#93775C', row=.44, ang=math.pi/4, tile=True, joint=.006)
    pil = stone('pilaster', '#CFB9A0', '#BDA58B', '#A28A70', row=.62, wide=2.4, joint=.004); cap = plain('cap', '#C9B69C', .7, grain=.22); trim = plain('trim', '#C9C4B8', .45, .0); flash = plain('flash', '#9AA0A6', .35, .6)
    roof = roofing(); gut = plain('gutter', '#17355C', .35, 0., .5); white = plain('white', '#D9D8D2', .6); blue = plain('bluebox', '#2F6CA6', .35, .0, .5, .25); guard = plain('guard', '#1F4F80', .45)
    tl = tiles(); mar = marble(); wd = wood(); frame = plain('frame', '#B5A581', .38, .25); gold = plain('gold', '#C9A95C', .3, .75); teal = M('teal').emit((.02, .20, .21, 1), 2.4) if os.environ.get('LIT') == '1' else plain('teal', '#0F5F62', .12, 0., .6); plaster = plain('plaster', '#D8C29C', .8, grain=.25); grey = plain('sconce', '#70757A', .4, .5)
    sn = snowy(); pave = plain('pave', '#6F6A68', .85, grain=.5); G = glass(); bw = brick_wall()
    M_ = dict(stone=st, tile=tile)
    # земля: расчищенная дорожка перед лестницей, вокруг снег
    face([(-40,-40,0),(40,-40,0),(40,30,0),(-40,30,0)], sn, 'ground')
    # ---- нижний этаж
    for s in (-1, 1): a, b = sorted((s*2.70, s*6.7)); box(a, b, .24, 7.5, 0, 5.15, st, 'body')
    box(-2.75, 2.75, .24, 7.5, 0, 1.40, st, 'body'); box(-2.75, 2.75, .9, 7.5, 4.60, 5.15, st, 'body'); box(-2.75, 2.75, 5.3, 7.5, 1.3, 5.15, st, 'body')
    for s in (-1, 1):
        a, b = sorted((s*2.95, s*6.7)); box(a, b, -.03, .3, 0, 1.60, st, 'plinth'); box(a-.02, b+.02, -.08, .3, 1.60, 1.675, cap, 'ledge')
        a, b = sorted((s*3.0, s*6.08)); box(a, b, .20, .26, 1.67, 4.64, tile, 'panel')
        for x0, x1 in ((6.08, 6.72), (2.52, 3.0)):
            a, b = sorted((s*x0, s*x1)); n = 3; w = b-a; g = .045; edge = [a]+[v for i in range(n) for v in (a+w*(i+1)/(n+1)-g/2, a+w*(i+1)/(n+1)+g/2)]+[b]
            for i in range(0, len(edge), 2): box(edge[i], edge[i+1], 0, .3, 1.675, 4.98, pil, 'pil')
            box(a, b, .035, .3, 1.675, 4.98, pil, 'pilback'); box(a, b, -.004, .3, 1.675, 1.95, pil); box(a, b, -.004, .3, 4.72, 4.98, pil)
        a, b = sorted((s*2.5, s*6.72)); box(a, b, -.012, .3, 4.985, 5.2, st2, 'frieze'); a, b = sorted((s*3.0, s*6.08)); box(a, b, -.009, .3, 4.68, 4.99, st2, 'frieze'); box(a, b, -.055, .22, 4.62, 4.70, trim, 'mold')
        a, b = sorted((s*2.5, s*6.80)); box(a, b, -.10, .4, 5.17, 5.235, cap); box(a, b, -.15, .5, 5.235, 5.31, cap, 'cornice')
        a, b = sorted((s*3.45, s*6.80)); snow(a, b, -.13, 1.15, 5.30, .13, sn, 3+s)
        a, b = sorted((s*3.0, s*6.7)); snow(a, b, -.07, -.005+.02, 1.672, .035, sn, 9+s, .03, edge=.03)
    face([(-6.7,.4,5.29),(6.7,.4,5.29),(6.7,1.3,5.29),(-6.7,1.3,5.29)], sn)
    # ---- верхний объём и трапеция под крышей
    box(-6.5, 6.5, 1.2, 7.5, 5.1, 8.32, st, 'upper'); prism([(-3.22,8.30),(3.35,8.30),(2.24,9.66),(-2.21,9.66)], 1.2, 2.6, st, 'gable')
    for s in (-1, 1): a, b = sorted((s*5.82, s*6.54)); box(a, b, 1.14, 1.3, 5.3, 8.3, st2); box(s*5.76-.03, s*5.76+.03, 1.11, 1.3, 5.3, 8.3, cap); box(s*5.66-.02, s*5.66+.02, 1.14, 1.3, 5.3, 8.3, cap)
    for x in (-1.55, 1.42):
        for d in (-.05, .05): box(x+d-.03, x+d+.03, 1.15, 1.3, 6.4, 9.6, cap)
    # ---- крыша: скаты, вырез посередине, водосток, белая подшивка, снегозадержатели
    A, B, D, F, Gp, Hp = (-7,.5,8.35), (-3.2,.5,8.35), (-2.19,.5,9.70), (-2.19,4,11.44), (-4.87,4,11.44), (-7,3.02,10.575)
    B2, D2, F2, R, A2 = (3.33,.5,8.35), (2.22,.5,9.70), (2.22,4,11.44), (2.30,4,11.44), (6.95,.5,8.35)
    for f in ([A,B,F,Gp,Hp], [B,D,F], [D,D2,F2,F], [B2,F2,D2], [B2,A2,R,F2], [A2,(6.95,7.5,8.35),R], [Hp,Gp,(-7,4.98,10.575)], [Gp,F,F2,R,(6.95,7.5,8.35),(-7,7.5,8.35),(-7,4.98,10.575)]): face(f, roof, 'roof')
    face([A, Hp, (-7,4.98,10.575), (-7,7.5,8.35)], blue)
    top = [A,B,D,D2,B2,A2]
    for a, b in zip(top, top[1:]):
        o = face([(a[0],.5,a[2]-.02),(b[0],.5,b[2]-.02),(b[0],.5,b[2]-.17),(a[0],.5,a[2]-.17)], white, 'fascia'); face([(a[0],.5,a[2]-.17),(b[0],.5,b[2]-.17),(b[0],1.25,b[2]-.17),(a[0],1.25,a[2]-.17)], white, 'soffit')
    tube([(p[0],.44,p[2]-.045) for p in top], .062, gut, 'gutter')
    tube([Hp, Gp, F, F2, R, A2], .045, gut, 'ridge'); tube([A, Hp], .04, gut); tube([D, F], .035, flash); tube([D2, F2], .035, flash)
    on = lambda x, z: (x, .5+(z-8.35)/.883-.04, z+.05); rim = lambda z: (-6.93+max(0, z-10.575)*2.46, 2.23+(11.44-z)*1.505)      # левый и правый край крыши на высоте z
    for x0, x1, z in ((-6.8,-4.84,10.23),(-4.59,-2.99,10.23),(-6.48,-5.17,9.28),(-4.94,-3.31,9.28),(3.02,4.19,10.18),(3.4,5.42,9.22)):
        a, b = on(x0, z), on(min(x1, rim(z+.17)[1]), z); box(a[0], b[0], a[1]-.012, a[1]+.012, a[2]-.05, a[2]+.10, guard, 'guard')
        snow(x0+.05, x1-.05, a[1]+.02, a[1]+.55, 0, .16, sn, x0, .04, lambda x, y: 8.35+.883*(y-.5), .16, lambda y: rim(8.35+.883*(y-.5)+.10))
    tube([(-5.86,.44,8.30),(-5.84,.75,8.05),(-5.80,1.06,7.9),(-5.80,1.06,5.32)], .052, gut, 'pipe')
    # ---- каменный короб справа, штукатурка с черепицей, бирюзовое окно
    box(2.61, 6.34, .40, 1.3, 5.2, 7.66, st2, 'boxr'); box(2.58, 6.37, .37, 1.3, 7.66, 7.72, cap); snow(2.6, 6.35, .39, 1.18, 7.72, .10, sn, 21)
    prism([(-1.24,7.42),(2.62,7.42),(2.62,7.56),(1.17,8.10),(-1.24,8.10)], .78, 1.3, plaster, 'plaster'); box(-1.2, 2.6, .74, 1.0, 7.38, 7.43, gut)
    face([(-1.38,.42,8.06),(1.20,.42,8.06),(1.20,1.2,8.46),(-1.38,1.2,8.46)], tl); face([(-1.38,.42,8.02),(1.20,.42,8.02),(1.20,.42,8.07),(-1.38,.42,8.07)], gut); face([(1.17,.55,8.14),(2.70,.55,7.58),(2.70,1.2,7.66),(1.17,1.2,8.30)], tl)
    tube([(-1.40,.40,8.03),(1.20,.40,8.03)], .035, gut)
    box(1.36, 2.61, 1.12, 1.2, 5.4, 7.38, teal, 'teal')
    for x in (1.36, 2.58): box(x-.035, x+.035, 1.05, 1.2, 5.4, 7.40, white)
    for z in (6.05, 6.50, 6.95, 7.36): box(1.36, 2.61, 1.05, 1.2, z-.03, z+.03, white)
    # ---- портал
    ped = [(-3.41,4.64),(3.41,4.64),(3.41,5.14),(2.70,5.14),(1.09,6.72),(-1.13,6.72),(-2.63,5.14),(-3.41,5.14)]
    prism(ped, -1.40, -1.05, st2, 'pediment'); box(-3.38, 3.38, -1.06, .3, 4.60, 5.12, st2)
    prism([(-2.6,5.1),(2.66,5.1),(1.06,6.69),(-1.1,6.69)], -1.06, 1.25, st2)
    ins = lambda k: [(-3.41,5.14-k),(-2.63+.41*k,5.14-k),(-1.13+.42*k,6.72-k),(1.09-.42*k,6.72-k),(2.70-.41*k,5.14-k),(3.41,5.14-k)]
    for i in range(5):
        a, b, c, d = ins(0)[i], ins(0)[i+1], ins(.085)[i+1], ins(.085)[i]; prism([a,b,c,d], -1.445, -1.35, cap, 'rim')
    tube([(x,-1.42,z+.012) for x, z in ins(0)], .028, flash); box(-3.46, 3.46, -1.47, -1.05, 4.555, 4.645, trim, 'strip')
    for a, b, k in ((ins(0)[0], ins(0)[1], 0), (ins(0)[2], ins(0)[3], 1), (ins(0)[4], ins(0)[5], 2)): snow(a[0]+.02, b[0]-.02, -1.43, -.95, a[1]+.02, .10, sn, 30+k)
    for a, b, k in ((ins(0)[1], ins(0)[2], 5), (ins(0)[3], ins(0)[4], 6)): snow(a[0], b[0], -1.43, -1.0, 0, .06, sn, k, .05, lambda x, y, a=a, b=b: a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])+.02)
    face([(-3.40,-1.40,4.57),(3.40,-1.40,4.57),(3.40,.22,4.57),(-3.40,.22,4.57)], wd, 'soffit'); face([(-2.53,.2,4.569),(2.53,.2,4.569),(2.53,1.0,4.569),(-2.53,1.0,4.569)], wd)
    # ---- остекление входа
    def pane(x0, x1, y, z0, z1, vs=(), hs=(), fr=.055, glassy=True):
        e = .0012; box(x0+e, x1-e, y-.036, y+.036, z0+e, z0+fr, frame); box(x0+e, x1-e, y-.036, y+.036, z1-fr, z1-e, frame); box(x0+e, x0+fr, y-.043, y+.043, z0+2*e, z1-2*e, frame); box(x1-fr, x1-e, y-.043, y+.043, z0+2*e, z1-2*e, frame)
        for v in vs: box(v-.011, v+.011, y-.014, y+.014, z0+fr, z1-fr, gold)
        for h in hs: box(x0+fr, x1-fr, y-.013, y+.013, h-.011, h+.011, gold)
        if glassy: face([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)], G, 'glass')
    for s in (-1, 1):
        for a, b in ((1.36, 1.94), (1.94, 2.53)):
            x0, x1 = sorted((s*a, s*b)); m = (x0+x1)/2; pane(x0, x1, .30, 1.66, 3.62, (m,), (2.29, 2.94)); pane(x0, x1, .30, 3.62, 4.56, (m,), (4.07,))
        x0, x1 = sorted((s*.76, s*1.25)); pane(x0, x1, .80, 1.66, 3.62, (), (2.29, 2.94)); pane(x0, x1, .80, 3.62, 4.56, (), (4.05,))
        x0, x1 = sorted((s*1.25, s*1.36)); box(x0, x1, .26, .84, 1.66, 4.56, frame, 'return')
    pane(-.76, .76, .80, 3.66, 4.56, (-.25, .25), (4.05,)); box(-.80, .80, .72, .86, 3.60, 3.68, frame)
    for x0, x1 in ((-.74, -.005), (.005, .74)): pane(x0, x1, .80, 1.67, 3.62, ((x0+x1)/2,), (2.12, 2.62, 3.12), .105)
    tube([(.075,.72,2.25),(.075,.66,2.27),(.075,.66,2.86),(.075,.72,2.88)], .014, gold)
    # ---- лестница и перила
    n = 11; r = 1.64/n; t = .30; y0 = -.35
    box(-2.92, 2.92, y0, .9, 1.4, 1.64, mar, 'landing'); box(-2.95, 2.95, y0-.03, y0+.05, 1.60, 1.645, cap)
    for i in range(1, n):
        z = 1.64-r*i; y = y0-t*i; w = 2.92 if i < n-1 else 3.25; box(-w, w, y, y0+.2, 0, z, mar, 'step'); box(-w, w, y-.022, y+.03, z-.032, z+.004, cap, 'nose')
    for s in (-1, 1):
        a, b = sorted((s*2.92, s*3.02)); line = lambda y: 1.64+(y-y0)*(r/t)
        side([(.2,0),(.2,1.70),(y0,1.70),(-3.1,line(-3.1)+.06),(-3.1,0)], a, b, st, 'cheek')
        a, b = sorted((s*2.80, s*3.04)); hy = lambda y: line(y)+.76
        side([(.02,hy(-.25)-.10),(.02,hy(-.25)),(-.25,hy(-.25)),(-3.05,hy(-3.05)),(-3.05,hy(-3.05)-.10),(-.25,hy(-.25)-.10)], a, b, cap, 'rail')
        for i in range(14):
            y = -.32-i*.205; z = line(y)+.05; h = .62; lathe([(.055,0),(.055,.05),(.03,.08),(.062,.24),(.05,.34),(.026,.47),(.045,.55),(.05,h)], s*2.94, y, z, cap, 14)
        a, b = sorted((s*2.76, s*3.08)); box(a, b, -3.38, -3.06, 0, 1.20, st2, 'post'); a, b = sorted((s*2.72, s*3.12)); box(a, b, -3.42, -3.02, 1.20, 1.27, cap)
        lathe([(.05,0),(.045,.03),(.075,.06),(.10,.11),(.112,.17),(.10,.23),(.07,.27),(.02,.29)], s*2.92, -3.22, 1.27, cap, 24)
        snow(a+.02, b-.02, -3.40, -3.04, 1.268, .05, sn, 50+s, .025, edge=.05)
        snow(s*2.92-.11, s*2.92+.11, -3.0, -.3, 0, .055, sn, 52+s, .03, lambda x, y: hy(y), .05)
        for i in range(1, n): y = y0-t*i; z = 1.64-r*i; q = .30+.22*random.random(); a, b = sorted((s*2.90, s*(2.90-q))); snow(a, b, y+.03, y+t-.01, z, .05, sn, 60+i+s, .025, edge=.06)
    # ---- синие эркеры слева
    for z0, z1 in ((7.5, 8.75), (5.5, 6.65)):
        box(-7.85, -6.6, 2.2, 5.5, z0, z1, blue, 'bay'); box(-7.88, -6.6, 2.17, 5.5, z1, z1+.05, gut); prism([(-7.85,z0),(-6.6,z0),(-6.6,z0-.95)], 2.2, 5.5, plaster)
        for x in (-7.25,): box(x-.012, x+.012, 2.18, 2.2, z0, z1, gut)
        box(-7.85, -6.6, 2.18, 2.2, (z0+z1)/2-.01, (z0+z1)/2+.01, gut)
    # ---- светильники
    lamps = []
    for s in (-1, 1):
        for x, z, y in ((6.40, 3.45, 0), (2.76, 3.45, 0)): lathe([(.052,0),(.052,.27)], s*x, y-.085, z-.135, grey, 18); lamps.append((s*x, y-.085, z))
    lathe([(.05,0),(.05,.25)], -6.18, 1.06, 6.72, grey, 18); lamps.append((-6.18, 1.06, 6.85)); lathe([(.05,0),(.05,.25)], 6.18, .30, 6.45, grey, 18); lamps.append((6.18, .30, 6.58))
    return dict(frame=frame, gold=gold, brick=bw, wood=wd, snow=sn, lamps=lamps, plaster=plaster, marble=mar)

# ---------- гирлянды на боковых стенах ----------
def strings():
    out = []; rnd = random.Random(7)
    for s in (-1, 1):
        n = 15
        for i in range(n):
            x = 3.12+(6.0-3.12)*(i+.5)/n+rnd.uniform(-.05, .05); z = 4.60; pts = [(s*x, .165, z)]; low = rnd.uniform(1.95, 2.6) if rnd.random() < .8 else rnd.uniform(2.8, 3.5); d = 0
            while z > low: z -= .10; d += rnd.uniform(-.016, .016); d *= .96; pts.append((s*(x+d*1.6), .165+rnd.uniform(-.012, .012), z))
            out.append(pts)
        top = [(s*(3.05+.06*k), .16+.02*math.sin(k*1.7), 4.60-.05*abs(math.sin(k*.9))) for k in range(50)]; out.append(top)
    return out
def garlands(on):
    wire = plain('wire', '#3A2C20', .7); G_ = float(os.environ.get('BEAD', 26)); beads = [M('bead%d' % i).emit((1., .60, .25, 1), G_*k) if on else plain('beadoff%d' % i, '#B9A58A', .4) for i, k in enumerate((.55, .85, 1.25))]; heap = [([], []) for _ in beads]
    import random as R; rr = R.Random(3)
    for num, pts in enumerate(strings()):
        v, f = heap[(num*7+num//3) % 3]; tube(pts, .0042, wire, 'wire', 4)
        for a, b in zip(pts, pts[1:]):
            c = [(a[i]+b[i])/2 for i in range(3)]; c[1] -= .02; q = .0115*rr.uniform(.7, 1.25); k = len(v); v += [(c[0]+q,c[1],c[2]),(c[0]-q,c[1],c[2]),(c[0],c[1]+q,c[2]),(c[0],c[1]-q,c[2]),(c[0],c[1],c[2]+q),(c[0],c[1],c[2]-q)]
            f += [(k+4,k,k+2),(k+4,k+2,k+1),(k+4,k+1,k+3),(k+4,k+3,k),(k+5,k+2,k),(k+5,k+1,k+2),(k+5,k+3,k+1),(k+5,k,k+3)]
    for (v, f), m in zip(heap, beads): obj('beads', v, f, m)

def spot(loc, to, watt, col, size=60, blend=.6, r=.03):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = watt; l.color = col; l.spot_size = math.radians(size); l.spot_blend = blend; l.shadow_soft_size = r; o = bpy.data.objects.new('s', l); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); C.scene.collection.objects.link(o); return o
def area(loc, to, watt, col, sx, sy):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = watt; l.color = col; l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; C.scene.collection.objects.link(o); return o

WARM = (1., .66, .36); SOFT = (1., .74, .46)
CROWD = os.path.normpath(os.path.dirname(os.path.abspath(__file__))+'/../../real/lyudi-holl.jpg')
def crowd(path, on):                                # люди в вестибюле: снимок стоит за стеклом в натуральную величину и сам немного светится
    s = M('crowd'); im = bpy.data.images.load(os.path.abspath(path)); q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); c = s.n('ShaderNodeCombineXYZ'); h = 5.4*im.size[1]/im.size[0]
    s.l(s.math('ADD', s.math('DIVIDE', q.outputs[0], 5.4), .5), c.inputs[0]); s.l(s.math('DIVIDE', s.math('SUBTRACT', q.outputs[2], 1.60), h), c.inputs[1]); t = s.n('ShaderNodeTexImage', image=im, interpolation='Cubic', extension='EXTEND'); s.l(c.outputs[0], t.inputs[0])
    o = s.n('ShaderNodeEmission'); s.l(t.outputs[0], o.inputs[0]); o.inputs[1].default_value = 1.5 if on else .10; s.l(o.outputs[0], s.out.inputs[0]); face([(-2.7,1.75,1.60),(2.7,1.75,1.60),(2.7,1.75,1.60+h),(-2.7,1.75,1.60+h)], s.m, 'crowd')
def lobby(d, on):
    if os.path.exists(CROWD): crowd(CROWD, on)
    box(-2.7, 2.7, .95, 5.2, 1.55, 1.64, d['marble'], 'floor'); wall = d['brick']
    face([(-2.7,.95,4.55),(2.7,.95,4.55),(2.7,5.2,4.55),(-2.7,5.2,4.55)], d['plaster'])
    for s in (-1, 1): face([(s*2.7,.4,1.64),(s*2.7,5.2,1.64),(s*2.7,5.2,4.55),(s*2.7,.4,4.55)], wall)
    face([(-2.7,5.15,1.64),(2.7,5.15,1.64),(2.7,5.15,4.55),(-2.7,5.15,4.55)], wall)
    if on:
        for x in (-1.7, 0, 1.7):
            for y in (1.8, 3.6): spot((x, y, 4.5), (x, y, 1.6), 60, SOFT, 110, .8, .08)
        for x in (-2.0, -.9, .9, 2.0): lathe([(.09,0),(.13,.05),(.13,.22),(.09,.28)], x, 4.9, 3.2, M('lamp').emit((1.,.55,.20,1), 14.), 20)

def night(d):                                       # только лампы
    for x, y, z in d['lamps']:
        spot((x, y, z+.14), (x, y+.03, z+3), 46, WARM, 62, .75, .03); spot((x, y, z-.14), (x, y+.03, z-3), 46, WARM, 62, .75, .03)
    for x, y in ((-2.7,-.95),(-.9,-.95),(.9,-.95),(2.7,-.95),(-1.75,-.15),(0,-.15),(1.75,-.15)):
        lathe([(.055,0),(.055,.012)], x, y, 4.553, M('spotlamp').emit((1.,.80,.55,1), 30.), 18); spot((x, y, 4.54), (x, y-.35, 0), 150, SOFT, 96, .85, .04)
    area((0, .66, 3.1), (0, -6, 1.0), 260, WARM, 4.6, 2.6)             # тёплый свет из вестибюля на ступени

def wash():                                         # прожекторы на кровле первого этажа: стена мягко светлеет снизу вверх
    for x in (-5.0, -3.9, -2.75): spot((x, .78, 5.42), (x, 1.32, 9.0), 95, (1., .72, .45), 74, .95, .06)
    for x in (3.3, 4.45, 5.6): spot((x, .02, 5.42), (x, .52, 9.0), 80, (1., .72, .45), 74, .95, .06)
    for x in (-.75, .55): spot((x, .62, 6.80), (x, 1.25, 10.5), 60, (1., .72, .45), 80, .95, .06)

def halo(d):                                        # отсвет вывески на камне
    for x in (-1.35, -.72, -.05, .55, 1.15): l = bpy.data.lights.new('h', 'POINT'); l.energy = 7.; l.color = (1., .80, .58); l.shadow_soft_size = .18; o = bpy.data.objects.new('h', l); o.location = (x, -1.72, 5.62); C.scene.collection.objects.link(o)

def world(col, k):
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True; n = w.node_tree.nodes['Background']; n.inputs[0].default_value = (*col, 1); n.inputs[1].default_value = k

def camera(kind, W, Hh):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); scn.collection.objects.link(o); scn.camera = o; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.clip_end = 500; o.rotation_euler = (math.pi/2, 0, 0)
    if kind == 'photo': o.location = (-.26, -20.2, 1.13); c.lens = 2044/1600*36; c.shift_y = (928-600)/1600
    elif kind == 'still':                           # крупная готовая картинка: точка съёмки найдена по углам прежнего дома на снимке
        k = float(os.environ.get('K', .74)); ex, ey, ez, yaw, tilt, f = .004, 1.848, -78.301, -9.426, 6.008, 1944.5; o.location = (ex/k, (-97.5-ez)/k, ey/k); o.rotation_euler = (math.pi/2+math.radians(tilt), 0, -math.radians(yaw)); c.lens = f/2752*36
        x0, y0, x1, y1 = [int(v) for v in os.environ.get('BOX', '1090,230,2370,1290').split(',')]; scn.render.use_border = True; scn.render.use_crop_to_border = True; scn.render.border_min_x = x0/2752; scn.render.border_max_x = x1/2752; scn.render.border_min_y = 1-y1/1536; scn.render.border_max_y = 1-y0/1536
    else:                                           # site: точка, откуда на дом смотрят в конце полёта
        k = float(os.environ.get('K', .68)); D = 22/k; o.location = (0, -D, 1.6/k); w = 16.2; h = w*Hh/W; mid = float(os.environ.get('MID', 5.25)); c.lens = 36*D/w; c.shift_y = (mid-1.6/k)/w
    scn.render.resolution_x = W; scn.render.resolution_y = Hh; scn.render.resolution_percentage = 100
    return o

def engine(spp, thr=.02):
    scn.render.engine = 'CYCLES'; y = scn.cycles; y.device = 'CPU'; y.samples = spp; y.use_adaptive_sampling = True; y.adaptive_threshold = thr; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'
    y.max_bounces = 6; y.diffuse_bounces = 3; y.glossy_bounces = 2; y.transmission_bounces = 2; y.transparent_max_bounces = 12; y.sample_clamp_indirect = 4; y.sample_clamp_direct = 0; y.caustics_reflective = False; y.caustics_refractive = False; y.use_light_tree = True
    scn.render.film_transparent = False; scn.view_settings.view_transform = 'Standard'; scn.view_settings.look = 'None'; scn.view_settings.exposure = 0; scn.view_settings.gamma = 1
    scn.render.threads_mode = 'AUTO'; scn.render.use_persistent_data = False

if __name__ == '__main__':
    cam, what, W, Hh, spp, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
    letters = os.environ.get('LETTERS', '1') == '1'; t0 = time.time(); lit = what in ('lamps', 'both'); os.environ['LIT'] = '1' if lit else '0'; d = build()
    camera(cam, W, Hh); engine(spp); lobby(d, lit); garlands(lit)
    if os.environ.get('THREADS'): scn.render.threads_mode = 'FIXED'; scn.render.threads = int(os.environ['THREADS'])
    if what == 'both': world((.22, .32, .62), .30)
    elif what == 'env': world((.95, .975, 1.), 1.0)
    elif what == 'day': world((.80, .86, 1.), 1.0)
    else: world((0, 0, 0), 0)
    if letters and not lit: sg = plain('sign', '#C9C6BE', .35, .3); sign(sg, sg)
    if lit:
        night(d); wash(); halo(d)
        if letters: sg = M('signlit').emit((1., .90, .76, 1), 6.); sign(sg, sg)
    if what == 'day': l = bpy.data.lights.new('sun', 'SUN'); l.energy = 1.2; l.angle = .6; o = bpy.data.objects.new('sun', l); o.rotation_euler = (math.radians(48), 0, math.radians(-28)); scn.collection.objects.link(o)
    if out.endswith('.exr'): scn.render.image_settings.file_format = 'OPEN_EXR'; scn.render.image_settings.color_mode = 'RGBA'; scn.render.image_settings.color_depth = '16'; scn.render.film_transparent = os.environ.get('CUT', '1') == '1'
    else: scn.render.image_settings.file_format = 'PNG'
    if os.environ.get('GROUND') == '0': bpy.data.objects['ground'].visible_camera = False
    scn.render.filepath = os.path.abspath(out); t1 = time.time(); bpy.ops.render.render(write_still=True); print(f'сборка {t1-t0:.1f} с, рендер {time.time()-t1:.1f} с', out)
