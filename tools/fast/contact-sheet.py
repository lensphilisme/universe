#!/usr/bin/env python3
"""Screenshot contact sheet + pixel stats (deterministic, PIL only).
Catches blank/black/grey-disc/blurry proof shots without opening each PNG.
Usage:
  python3 tools/fast/contact-sheet.py moon214-return/*.png --out /tmp/sheet.png
  python3 tools/fast/contact-sheet.py moon214-return --cols 4 --thumb 320 --json /tmp/stats.json
Flags are heuristics, labelled as such: BLANK std<2, MOSTLY-BLACK >98% near-black,
GREY? >35% near-grey pixels and std<40 (grey-disc / washed Earth candidate), SOFT sharpness<2."""
import argparse, json, os, sys
from PIL import Image, ImageDraw, ImageFont
ap=argparse.ArgumentParser(); ap.add_argument('inputs',nargs='+')
ap.add_argument('--out',default='/tmp/contact-sheet.png'); ap.add_argument('--cols',type=int,default=4)
ap.add_argument('--thumb',type=int,default=320); ap.add_argument('--json')
a=ap.parse_args()
files=[]
for i in a.inputs:
    if os.path.isdir(i): files+=sorted(os.path.join(i,f) for f in os.listdir(i) if f.lower().endswith(('.png','.jpg','.jpeg')))
    else: files.append(i)
files=sorted(files)
def stats(path):
    im=Image.open(path).convert('RGB'); w,h=im.size
    small=im.resize((min(256,w),max(1,int(h*min(256,w)/w))))
    px=list(small.getdata()); n=len(px)
    lum=[0.2126*r+0.7152*g+0.0722*b for r,g,b in px]
    mean=sum(lum)/n; var=sum((x-mean)**2 for x in lum)/n; std=var**0.5
    black=sum(1 for x in lum if x<16)/n; white=sum(1 for x in lum if x>240)/n
    grey=sum(1 for (r,g,b),x in zip(px,lum) if max(r,g,b)-min(r,g,b)<12 and 40<x<220)/n
    mr=sum(p[0] for p in px)/n; mg=sum(p[1] for p in px)/n; mb=sum(p[2] for p in px)/n
    uniq=len(set((r>>4,g>>4,b>>4) for r,g,b in px))
    sw=small.size[0]; sharp=sum(abs(lum[i]-lum[i-1]) for i in range(1,n) if i%sw)/max(1,n-small.size[1])
    flags=[]
    if std<2: flags.append('BLANK')
    if black>0.98: flags.append('MOSTLY-BLACK')
    if grey>0.35 and std<40: flags.append('GREY?')
    if sharp<2: flags.append('SOFT')
    return dict(file=path,w=w,h=h,bytes=os.path.getsize(path),meanRGB=[round(mr,1),round(mg,1),round(mb,1)],
        lumMean=round(mean,1),lumStd=round(std,1),pctBlack=round(black*100,1),pctWhite=round(white*100,1),
        pctGrey=round(grey*100,1),colors16=uniq,sharpness=round(sharp,2),flags=flags)
rows=[stats(f) for f in files]
for r in rows:
    print(f"{os.path.basename(r['file']):40} {r['w']}x{r['h']} lum {r['lumMean']:6}±{r['lumStd']:6} "
          f"black {r['pctBlack']:5}% grey {r['pctGrey']:5}% colors {r['colors16']:4} sharp {r['sharpness']:6} {' '.join(r['flags'])}")
# sheet
try: font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
except Exception: font=ImageFont.load_default()
cols=a.cols; tw=a.thumb; labelH=34
thumbs=[]
for f,r in zip(files,rows):
    im=Image.open(f).convert('RGB'); im.thumbnail((tw,tw)); thumbs.append((im,r))
cellH=max((im.size[1] for im,_ in thumbs),default=tw)+labelH
sheet=Image.new('RGB',(cols*tw,((len(thumbs)+cols-1)//cols)*cellH),(24,24,24))
d=ImageDraw.Draw(sheet)
for i,(im,r) in enumerate(thumbs):
    x,y=(i%cols)*tw,(i//cols)*cellH; sheet.paste(im,(x,y))
    d.text((x+4,y+im.size[1]+2),os.path.basename(r['file'])[:44],fill=(255,255,255),font=font)
    d.text((x+4,y+im.size[1]+18),f"lum{r['lumMean']}±{r['lumStd']} blk{r['pctBlack']}% gry{r['pctGrey']}% {' '.join(r['flags'])}",
           fill=(255,180,80) if r['flags'] else (170,170,170),font=font)
sheet.save(a.out); print('sheet',a.out,sheet.size,len(files),'images')
if a.json: json.dump(rows,open(a.json,'w'),indent=1); print('json',a.json)
