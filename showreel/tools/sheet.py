import sys
from PIL import Image, ImageDraw
files=sys.argv[2:]; out=sys.argv[1]
w=300; h=int(w*1920/1080)
cols=min(len(files),6); rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(cols*(w+8),rows*(h+30)),(40,40,40))
d=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im=Image.open(f).resize((w,h))
    x=(i%cols)*(w+8); y=(i//cols)*(h+30)
    sheet.paste(im,(x,y+26)); d.text((x+4,y+6),f.split('_')[-1],fill=(255,255,255))
sheet.save(out)
