# Сжать роспись для сайта: python3 art/pack.py <папка от plate.mjs>. Нужен Pillow. Четыре тона: края остаются гладкими, файл втрое легче
import pathlib, sys
from PIL import Image
src, img = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'img'
tones = lambda n: (lambda v: round(round(v / 255 * (n - 1)) * 255 / (n - 1)))
paint = Image.open(src / 'paint.png').convert('L')
for name, size in (('paint', 2048), ('paint-s', 1536)):
    a = paint if size == 2048 else paint.resize((size, size), Image.LANCZOS)
    a.point(tones(4)).convert('RGB').save(img / f'{name}.webp', 'WEBP', lossless=True, quality=100, method=6)
(img / 'gods').mkdir(exist_ok=True)
for p in sorted(src.glob('*.png')):
    if p.stem in ('paint', 'cracks'): continue
    a = Image.open(p).convert('RGBA').getchannel('A').resize((640, 640), Image.LANCZOS).point(tones(5))
    m = Image.new('RGBA', a.size, (255, 255, 255, 0)); m.putalpha(a); m.save(img / 'gods' / f'{p.stem}.webp', 'WEBP', lossless=True, quality=100, method=6)
for f in sorted(img.rglob('*.webp')): print(f.relative_to(img), f.stat().st_size // 1024, 'КБ')
