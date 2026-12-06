#!/usr/bin/env python3
"""Re-cut 16:9 series clips into vertical 9:16 frames (540x960) centred on the subject, from the full-resolution sources.

usage: python3 tools/clips_vertical.py <dir with the downloaded source mp4s>
Sources are looked up as <dir>/<prefix>_<source_shot>.mp4 (andrey_02-05.mp4, nevr_v10.mp4, ...).
Updates video/assets/clips/<slug>/f*.jpg, poster.jpg and w/h/aspect in index.json.
"""
import glob, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CL = os.path.join(ROOT, 'video', 'assets', 'clips')
SRC = sys.argv[1]
OW, OH = 540, 960
idx_p = os.path.join(CL, 'index.json')
idx = json.load(open(idx_p))


def probe(f):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], text=True)
    w, h = out.strip().split(',')[:2]
    return int(w), int(h)


for c in idx:
    shot = str(c.get('source_shot', '')).lower()
    cands = glob.glob(os.path.join(SRC, f'*_{shot}.mp4')) + glob.glob(os.path.join(SRC, f'*{shot}.mp4'))
    if not cands:
        print('skip (no source)', c['slug'], shot)
        continue
    src = sorted(cands, key=len)[0]
    w, h = probe(src)
    if w <= h:
        print('already vertical', c['slug'])
        continue
    cw = int(h * 9 / 16) // 2 * 2
    cx = float(c.get('subject_cx', 0.5))
    x = max(0, min(w - cw, int(w * cx - cw / 2)))
    d = os.path.join(CL, c['slug'])
    for f in glob.glob(os.path.join(d, 'f*.jpg')):
        os.remove(f)
    vf = f'crop={cw}:{h}:{x}:0,scale={OW}:{OH}:flags=lanczos,fps=30'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(c['start_s']), '-t', str(c['dur_s']), '-i', src, '-vf', vf, '-q:v', '3', os.path.join(d, 'f%03d.jpg')], check=True)
    n = len(glob.glob(os.path.join(d, 'f*.jpg')))
    pf = min(n, int(c.get('poster_frame', 1)) or 1)
    subprocess.run(['cp', os.path.join(d, f'f{pf:03d}.jpg'), os.path.join(d, 'poster.jpg')], check=True)
    c.update({'w': OW, 'h': OH, 'aspect': '9:16 (cropped from 16:9)', 'frames': n})
    print('vertical', c['slug'], src, f'crop x={x} w={cw}', n, 'frames')

json.dump(idx, open(idx_p, 'w'), ensure_ascii=False, indent=1)
