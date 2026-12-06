#!/usr/bin/env python3
"""Prepare video assets from captures/ and write video/data.js (timing, beats, works manifest)."""
import json, os, glob, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAP = os.path.join(ROOT, 'captures')
OUT = os.path.join(ROOT, 'video', 'assets', 'w')
os.makedirs(OUT, exist_ok=True)
MUSIC_OFFSET = 0.927
TAIL = 4.0  # seconds after last word
# (left, top, right, bottom) px trimmed from prepared images, by work id and screen-name prefix:
# Lod captures are screenshots of a phone mock-up (own status bar, island, bezel corners);
# Ratinov app screens have light page corners and, on screen-05, a scrollbar
CROP = {
    ('lod-app', 'phone-'): (0, 140, 0, 60),
    ('ratinov', 'screen-05'): (0, 56, 30, 56),
    ('ratinov', 'screen-'): (0, 56, 0, 56),
}
def crop_for(wid, stem):
    for (w, pre), box in CROP.items():
        if w == wid and stem.startswith(pre):
            return box
    return None

def prep(src, dst, width, max_h=None, crop=None):
    if not crop and os.path.exists(dst) and os.path.getmtime(dst) > os.path.getmtime(src):
        im = Image.open(dst); return im.size
    im = Image.open(src).convert('RGB')
    w, h = im.size
    nh = round(h * width / w)
    im = im.resize((width, nh), Image.LANCZOS)
    if crop:
        l, t, r, b = crop
        im = im.crop((l, t, width - r, nh - b))
    if max_h and im.size[1] > max_h:
        im = im.crop((0, 0, im.size[0], max_h))
    im.save(dst, 'JPEG', quality=88, optimize=True, progressive=False)
    return im.size

def edges(path):  # median colour of the top and bottom rows: fills a phone screen around a screenshot that does not cover it
    im = Image.open(path).convert('RGB')
    w, h = im.size
    out = []
    for box in ((0, 0, w, min(8, h)), (0, max(0, h - 8), w, h)):
        px = sorted(im.crop(box).resize((64, 1)).getdata(), key=sum)
        out.append('#%02x%02x%02x' % px[len(px) // 2])
    return out

works = {}
for d in sorted(glob.glob(os.path.join(CAP, '*'))):
    if not os.path.isdir(d):
        continue
    wid = os.path.basename(d)
    meta = {}
    mp = os.path.join(d, 'meta.json')
    if os.path.exists(mp):
        try:
            meta = json.load(open(mp))
        except Exception:
            meta = {}
    entry = {'id': wid, 'title': meta.get('title', wid), 'desc': meta.get('description_ru', ''), 'category': meta.get('category', ''),
             'score': meta.get('visual_score', 0), 'sensitive': meta.get('sensitive', False), 'img': {}}
    for f in sorted(glob.glob(os.path.join(d, '*.png'))):
        stem = os.path.splitext(os.path.basename(f))[0]
        if stem == 'desktop':
            size = prep(f, os.path.join(OUT, f'{wid}__desktop.jpg'), 1000, 7000)
        elif stem == 'mobile':
            size = prep(f, os.path.join(OUT, f'{wid}__mobile.jpg'), 600, 9000)
        else:
            im = Image.open(f); w, h = im.size
            width = 1000 if w >= 1000 else w
            size = prep(f, os.path.join(OUT, f'{wid}__{stem}.jpg'), width, 7000, crop_for(wid, stem))
        dst = os.path.join(OUT, f'{wid}__{stem}.jpg')
        tc, bc = edges(dst)
        entry['img'][stem] = {'src': f'assets/w/{wid}__{stem}.jpg', 'w': size[0], 'h': size[1], 'tc': tc, 'bc': bc}
    works[wid] = entry

timing = json.load(open(os.path.join(ROOT, 'build', 'timing.json')))
beats = json.load(open(os.path.join(ROOT, 'build', 'beats.json')))
duration = round(timing['segments'][-1]['speech_end'] + TAIL, 2)
clips = {}
ci = os.path.join(ROOT, 'video', 'assets', 'clips', 'index.json')
if os.path.exists(ci):
    for c in json.load(open(ci)):
        d = os.path.join(ROOT, 'video', 'assets', 'clips', c['slug'])
        n = len(glob.glob(os.path.join(d, 'f*.jpg')))
        if n:
            clips[c['slug']] = {**c, 'frames': n}
data = {'clips': clips, 'timing': timing, 'beats': beats['beats'], 'bpm': beats['bpm'], 'musicOffset': MUSIC_OFFSET, 'duration': duration, 'works': works}
with open(os.path.join(ROOT, 'video', 'data.js'), 'w') as f:
    f.write('window.DATA = ' + json.dumps(data, ensure_ascii=False) + ';\n')
print('duration', duration, 'works', len(works))
for k, v in works.items():
    print(f"  {k:18s} cat={v['category']:20s} score={v['score']} sens={v['sensitive']} imgs={list(v['img'].keys())}")
