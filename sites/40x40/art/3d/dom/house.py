# Дом 40×40 по фотографии фасада. Метры: X вправо, Y вглубь, Z вверх; плоскость нижнего этажа Y=0.
import bpy, math, random
from mathutils import Vector, noise
random.seed(40)
C = bpy.context

def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- сетки ----------
def obj(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.update()
    if mat: me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); C.scene.collection.objects.link(o); return o

def box(x0, x1, y0, y1, z0, z1, mat, name='b'):
    v = [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    return obj(name, v, [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], mat)

def prism(pts, y0, y1, mat, name='p'):            # многоугольник в плоскости XZ, вытянутый вглубь
    n = len(pts); a = sum(pts[i][0]*pts[(i+1)%n][1]-pts[(i+1)%n][0]*pts[i][1] for i in range(n))
    if a < 0: pts = pts[::-1]
    v = [(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    f = [tuple(range(n)), tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    f = [f[0], f[1]]+[tuple(reversed(q)) for q in f[2:]]
    return obj(name, v, f, mat)

def side(pts, x0, x1, mat, name='s'):              # многоугольник в плоскости YZ, вытянутый вправо
    n = len(pts); v = [(x0,y,z) for y,z in pts]+[(x1,y,z) for y,z in pts]
    f = [tuple(range(n)), tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o = obj(name, v, f, mat); fix(o); return o

def fix(o):
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()

def face(pts, mat, name='f'): return obj(name, pts, [tuple(range(len(pts)))], mat)

def tube(pts, r, mat, name='t', n=10):              # труба по точкам
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, n//4); cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    cu.materials.append(mat); o = bpy.data.objects.new(name, cu); C.scene.collection.objects.link(o); return o

def lathe(profile, x, y, z, mat, n=20, name='l'):   # фигура вращения: [(радиус, высота)]
    v = []; f = []
    for r, h in profile:
        for i in range(n): a = 2*math.pi*i/n; v.append((x+r*math.cos(a), y+r*math.sin(a), z+h))
    for j in range(len(profile)-1):
        for i in range(n): f.append((j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i))
    f.append(tuple(range((len(profile)-1)*n, len(profile)*n)))
    return obj(name, v, f, mat, True)

def snow(x0, x1, y0, y1, z, h, mat, seed=0, step=.05, zf=None, edge=.10, lim=None):      # валик снега на карнизе; lim(y): от какого до какого x он может лежать
    nx = max(4, int((x1-x0)/step)); ny = max(4, int((y1-y0)/step)); v = []; f = []
    for j in range(ny+1):
        for i in range(nx+1):
            y = y0+(y1-y0)*j/ny; p, r = lim(y) if lim else (x0, x1); p, r = max(p, x0), min(r, x1); x = p+(r-p)*i/nx
            d = min(x-p, r-x, y-y0, y1-y); k = math.sqrt(max(0, 1-(1-min(1, d/edge))**2))
            q = noise.noise((x*1.1+seed*7.3, y*1.1, seed*3.1))*.5+noise.noise((x*4+seed, y*4, 5.))*.22
            t = max(0, h*(.72+q*.9))*k; v.append((x, y, (zf(x, y) if zf else z)+t))
    for j in range(ny):
        for i in range(nx): a = j*(nx+1)+i; f.append((a, a+1, a+nx+2, a+nx+1))
    return obj('snow', v, f, mat, True)

# ---------- материалы ----------
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]; return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)

class M:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, kind, **k):
        o = s.t.nodes.new(kind)
        for a, b in k.items():
            if a.startswith('i_'): o.inputs[a[2:].replace('_', ' ')].default_value = b
            else: setattr(o, a, b)
        return o
    def l(s, a, b): s.t.links.new(a, b)
    def math(s, op, a, b=0., c=0.):
        o = s.n('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links') or hasattr(v, 'is_output'): s.l(v, o.inputs[i])
            else: o.inputs[i].default_value = v
        return o.outputs[0]
    def mix(s, k, a, b, mode='MIX'):
        o = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); I = o.inputs
        for sock, v in ((I[0], k), (I[6], a), (I[7], b)):
            if hasattr(v, 'is_output'): s.l(v, sock)
            else: sock.default_value = v
        return o.outputs[2]
    def ramp(s, v, stops):
        o = s.n('ShaderNodeValToRGB'); s.l(v, o.inputs[0]); e = o.color_ramp.elements
        while len(e) > 1: e.remove(e[-1])
        e[0].position, e[0].color = stops[0][0], stops[0][1]
        for p, c in stops[1:]: q = e.new(p); q.color = c
        return o.outputs[0]
    def noise(s, vec, scale, detail=4., rough=.55, dim='3D'):
        o = s.n('ShaderNodeTexNoise', noise_dimensions=dim); s.l(vec, o.inputs['Vector']); o.inputs['Scale'].default_value = scale; o.inputs['Detail'].default_value = detail; o.inputs['Roughness'].default_value = rough; return o.outputs[0]
    def pos(s): return s.n('ShaderNodeNewGeometry').outputs['Position']
    def uvw(s, sx=1., sy=1., sz=1., ang=0.):        # (x+y, z): развёртка для стен, смотрящих вперёд и вбок
        q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); u = s.math('ADD', q.outputs[0], q.outputs[1]); v = q.outputs[2]
        if ang:
            c, d = math.cos(ang), math.sin(ang); u, v = s.math('ADD', s.math('MULTIPLY', u, c), s.math('MULTIPLY', v, -d)), s.math('ADD', s.math('MULTIPLY', u, d), s.math('MULTIPLY', v, c))
        o = s.n('ShaderNodeCombineXYZ'); s.l(s.math('MULTIPLY', u, sx), o.inputs[0]); s.l(s.math('MULTIPLY', v, sy), o.inputs[1]); s.l(s.math('MULTIPLY', q.outputs[1], sz), o.inputs[2]); return o.outputs[0]
    def bump(s, h, k=.4, d=.02):
        o = s.n('ShaderNodeBump'); s.l(h, o.inputs['Height']); o.inputs['Strength'].default_value = k; o.inputs['Distance'].default_value = d; return o.outputs[0]
    def bsdf(s, col, rough=.7, nrm=None, metal=0., spec=.4):
        o = s.n('ShaderNodeBsdfPrincipled'); I = o.inputs
        for name, v in (('Base Color', col), ('Roughness', rough), ('Metallic', metal), ('Specular IOR Level', spec)):
            if hasattr(v, 'is_output'): s.l(v, I[name])
            else: I[name].default_value = v
        if nrm is not None: s.l(nrm, I['Normal'])
        s.l(o.outputs[0], s.out.inputs[0]); return o
    def emit(s, col, k):
        o = s.n('ShaderNodeEmission'); o.inputs[0].default_value = col; o.inputs[1].default_value = k; s.l(o.outputs[0], s.out.inputs[0]); return s.m

def stone(name, light='#D8BA95', mid='#C4A27C', dark='#A5835F', row=.30, wide=.92, ang=0., joint=.005, tile=False):
    s = M(name); uv = s.uvw(ang=ang)
    br = s.n('ShaderNodeTexBrick', offset=0. if tile else .37, offset_frequency=2, squash=1.); s.l(uv, br.inputs['Vector'])
    for k, v in (('Scale', 1.), ('Mortar Size', joint), ('Mortar Smooth', .25), ('Bias', 0.), ('Brick Width', row if tile else wide), ('Row Height', row)): br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = (0, 0, 0, 1); br.inputs['Color2'].default_value = (1, 1, 1, 1); br.inputs['Mortar'].default_value = (.5, .5, .5, 1)
    plate, joint_ = br.outputs['Color'], br.outputs['Fac']
    flat = s.uvw(1., 3.1, 1.); vein = s.noise(flat, 2.3, 8., .70); fine = s.noise(s.uvw(1., 1.9), 13., 6., .75); big = s.noise(s.uvw(), .55, 3., .5); spot = s.noise(s.uvw(1., 1.7), 3.6, 5., .68)
    k = s.math('ADD', s.math('MULTIPLY', vein, .34), s.math('MULTIPLY', fine, .38)); k = s.math('ADD', k, s.math('MULTIPLY', plate, .07)); k = s.math('ADD', k, s.math('MULTIPLY', big, .22))
    col = s.ramp(k, [(.34, srgb(dark)), (.48, srgb(mid)), (.62, srgb(light)), (.76, srgb('#E6CFAE'))])
    blot = s.ramp(spot, [(.52, (0, 0, 0, 1)), (.66, (1, 1, 1, 1))]); col = s.mix(s.math('MULTIPLY', blot, .26), col, srgb('#9A7552'), 'MIX')
    q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); streak = s.noise(s.uvw(3.2, .22), 1.6, 4., .6); drip = s.ramp(streak, [(.55, (0, 0, 0, 1)), (.75, (1, 1, 1, 1))]); col = s.mix(s.math('MULTIPLY', drip, .20), col, srgb('#6E5138'), 'MIX')      # потёки
    if not tile:                                    # вертикальные швы на настоящей стене почти не видны
        q2 = s.n('ShaderNodeSeparateXYZ'); s.l(uv, q2.inputs[0]); fr = s.math('PINGPONG', s.math('DIVIDE', q2.outputs[1], row), .5); hor = s.math('LESS_THAN', fr, joint/row*1.1); joint_ = s.math('MAXIMUM', hor, s.math('MULTIPLY', joint_, .22))
    col = s.mix(s.math('MULTIPLY', joint_, .62 if not tile else .60), col, srgb('#6B5038'))
    h = s.math('ADD', s.math('MULTIPLY', joint_, -1.), s.math('MULTIPLY', s.math('ADD', fine, vein), .22))
    s.bsdf(col, .82, s.bump(h, .55, .018), spec=.25); return s.m

def plain(name, col, rough=.6, metal=0., spec=.4, grain=0.):
    s = M(name); c = srgb(col); n = None
    if grain: v = s.noise(s.pos(), 14., 5., .6); c = s.mix(s.math('MULTIPLY', v, grain), c, (0, 0, 0, 1)); n = s.bump(v, .25, .01)
    s.bsdf(c, rough, n, metal, spec); return s.m

def snowy():
    s = M('snow'); p = s.pos(); a = s.noise(p, 9., 6., .6); b = s.noise(p, 60., 3., .6); s.bsdf(s.ramp(a, [(.3, (.70, .74, .82, 1)), (.7, (.88, .90, .94, 1))]), .75, s.bump(s.math('ADD', a, s.math('MULTIPLY', b, .25)), .5, .03), spec=.2); return s.m

def roofing():                                      # синий профнастил, местами под снегом
    s = M('roof'); q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); x, z = q.outputs[0], q.outputs[2]
    saw = s.math('PINGPONG', s.math('MULTIPLY', x, 1/.19), .5); rib = s.math('MINIMUM', s.math('MULTIPLY', s.math('MAXIMUM', s.math('SUBTRACT', saw, .10), 0.), 7.), 1.)
    paint = s.noise(s.pos(), 1.3, 5., .6); blue = s.ramp(paint, [(.3, srgb('#2C5F94')), (.7, srgb('#4B86BD'))])
    m1 = s.noise(s.pos(), .75, 5., .62); m2 = s.noise(s.pos(), 5., 5., .65); cover = s.math('ADD', s.math('MULTIPLY', m1, .72), s.math('MULTIPLY', m2, .28))
    cover = s.math('ADD', cover, s.math('MULTIPLY', rib, -.022)); mask = s.ramp(cover, [(.505, (0, 0, 0, 1)), (.565, (1, 1, 1, 1))]); frost = s.ramp(s.noise(s.pos(), 2.2, 6., .7), [(.35, (.05, .05, .05, 1)), (.75, (.42, .42, .42, 1))])
    col = s.mix(mask, s.mix(frost, blue, (.62, .70, .80, 1)), (.84, .87, .93, 1)); rough = s.math('ADD', s.math('MULTIPLY', mask, .4), .42)
    h = s.math('ADD', s.math('MULTIPLY', rib, 1.), s.math('MULTIPLY', mask, .5)); s.bsdf(col, rough, s.bump(h, .8, .035), 0., .5); return s.m

def tiles():
    s = M('tiles'); q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); w = s.math('SINE', s.math('MULTIPLY', q.outputs[0], 2*math.pi/.17)); n = s.noise(s.pos(), 6., 4., .6)
    s.bsdf(s.ramp(n, [(.3, srgb('#3E1E1A')), (.7, srgb('#6B352A'))]), .6, s.bump(w, .8, .03)); return s.m

def marble():
    s = M('marble'); uv = s.uvw(1., 1.5, 1., .6); a = s.noise(uv, 2.6, 8., .70); b = s.noise(s.uvw(.5, 2.2, 1., .9), 5.1, 6., .65)
    br = s.n('ShaderNodeTexBrick', offset=.5); s.l(s.uvw(), br.inputs['Vector'])
    for k, v in (('Scale', 1.), ('Mortar Size', .003), ('Brick Width', .62), ('Row Height', 9.)): br.inputs[k].default_value = v
    col = s.ramp(s.math('ADD', s.math('MULTIPLY', a, .65), s.math('MULTIPLY', b, .35)), [(.33, srgb('#A88A74')), (.44, srgb('#CDB49E')), (.56, srgb('#DECDBB')), (.72, srgb('#EDE4D8'))])
    s.bsdf(s.mix(s.math('MULTIPLY', br.outputs['Fac'], .5), col, srgb('#6E5542')), .38, None, 0., .5); return s.m

def wood():
    s = M('wood'); q = s.n('ShaderNodeSeparateXYZ'); s.l(s.pos(), q.inputs[0]); x = q.outputs[0]; saw = s.math('PINGPONG', s.math('MULTIPLY', x, 1/.10), .5); gap = s.math('LESS_THAN', saw, .05)
    m = s.n('ShaderNodeCombineXYZ'); s.l(s.math('MULTIPLY', x, 9.), m.inputs[0]); s.l(s.math('MULTIPLY', q.outputs[1], .9), m.inputs[1]); n = s.noise(m.outputs[0], 2., 5., .6)
    col = s.ramp(n, [(.3, srgb('#4A2417')), (.7, srgb('#8A4A2E'))]); s.bsdf(s.mix(gap, col, srgb('#1E0E09')), .45); return s.m

def brick_wall():
    s = M('brickwall'); br = s.n('ShaderNodeTexBrick', offset=.5); s.l(s.uvw(), br.inputs['Vector'])
    for k, v in (('Scale', 1.), ('Mortar Size', .008), ('Brick Width', .25), ('Row Height', .075)): br.inputs[k].default_value = v
    br.inputs['Color1'].default_value = srgb('#7A4030'); br.inputs['Color2'].default_value = srgb('#A05A3E'); br.inputs['Mortar'].default_value = srgb('#6A5548'); s.bsdf(br.outputs[0], .85); return s.m

def glass(tint=(.93, .96, .95, 1), mirror=.5):
    s = M('glass'); fr = s.n('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.45; a = s.n('ShaderNodeBsdfTransparent'); a.inputs[0].default_value = tint; b = s.n('ShaderNodeBsdfGlossy'); b.inputs['Roughness'].default_value = .03; b.inputs[0].default_value = (.9, .95, 1, 1)
    m = s.n('ShaderNodeMixShader'); s.l(s.math('MULTIPLY', fr.outputs[0], mirror), m.inputs[0]); s.l(a.outputs[0], m.inputs[1]); s.l(b.outputs[0], m.inputs[2]); s.l(m.outputs[0], s.out.inputs[0]); return s.m

# ---------- вывеска: четвёрки, крестик и нули-микрофоны ----------
SX, SZ = 1/108.7, 1/108.7                            # точки фотографии (1600 px) → метры в плоскости портала
def P(px, py): return ((px-826)*SX, 1.13+(928-py)*SZ)
def ring(cx, cy, rx, ry, t, a0=0., a1=360., n=72):
    q = [math.radians(a0+(a1-a0)*i/n) for i in range(n+1)]; full = abs(a1-a0) >= 360
    if full: q = q[:-1]
    A = [(cx+rx*math.cos(a), cy-ry*math.sin(a)) for a in q]; B = [(cx+(rx-t)*math.cos(a), cy-(ry-t)*math.sin(a)) for a in q]; return A, B, full
def flat_shapes():
    four = lambda x: [[(x+0,472),(x+37,398),(x+53,398),(x+53,452),(x+66,452),(x+66,467),(x+53,467),(x+53,486),(x+37,486),(x+37,467),(x+0,467)]]
    return four
def sign(mat, edge, y=-1.47, deep=.07, bold=1.):
    out = []
    def slab(outer, holes=()):
        cu = bpy.data.curves.new('sign', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = deep/2; cu.bevel_depth = .006; cu.offset = .004*(bold-1)
        for pts in (outer, *holes):
            s = cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u = True
            for q, (a, b) in zip(s.points, pts): X, Z = P(a, b); q.co = (X, Z, 0, 1)
        cu.materials.append(mat); o = bpy.data.objects.new('sign', cu); o.rotation_euler = (math.pi/2, 0, 0); o.location = (0, y, 0); C.scene.collection.objects.link(o); out.append(o)
    for x in (643, 846):                             # 4
        slab([(x,467),(x+40,397),(x+55,397),(x+55,455),(x+67,455),(x+67,470),(x+55,470),(x+55,486),(x+38,486),(x+38,470),(x,470)], [[(x+18,455),(x+38,455),(x+38,419)]])
    x = 799; w = 9                                   # крестик
    slab([(x+2,430),(x+18,430),(x+27.5,447),(x+37,430),(x+53,430),(x+36,457.5),(x+55,486),(x+38,486),(x+27.5,468),(x+17,486),(x,486),(x+19,457.5)])
    for cx, up in ((750.5, 0), (951.5, 1)):          # 0 как микрофон в держателе
        A, B, _ = ring(cx, 441.5, 33, 45.5, 15); slab(A, [B[::-1]])
        a0, a1 = (-168, -12) if not up else (12, 168); y0 = 441 if not up else 441
        A, B, _ = ring(cx, y0, 43, 54, 5, a0, a1, 40); slab(A+B[::-1])
        for s in (-1, 1): slab([(cx+s*46,436),(cx+s*52,436),(cx+s*52,447),(cx+s*46,447)][::s])
        slab([(cx-3,493),(cx+3,493),(cx+3,546),(cx-3,546)] if not up else [(cx-3,336),(cx+3,336),(cx+3,389),(cx-3,389)])
    return out
