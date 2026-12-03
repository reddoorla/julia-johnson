from PIL import Image
import numpy as np
import sys; src=sys.argv[1] if len(sys.argv)>1 else 'static/brand/julia-johnson-wordmark-on-light.png'
im=Image.open(src).convert('RGBA'); W,H=im.size
S=4
A=np.array(im.getchannel('A').resize((W*S,H*S),Image.BICUBIC)).astype(float)
TARGET=21.0*S
def runs_of(row):
    xs=np.where(row>127)[0]
    if not len(xs): return []
    out=[];s=xs[0];p=xs[0]
    for x in xs[1:]:
        if x!=p+1: out.append((s,p+1)); s=x
        p=x
    out.append((s,p+1)); return out
def squeeze(cx_at, y0,y1,ramp=24,tail=70):
    y0*=S;y1*=S;ramp*=S;tail*=S
    prev=None
    for y in range(y0,y1):
        t=min(1,(y-y0)/ramp,(y1-1-y)/tail)
        t=t*t*(3-2*t)
        cx=cx_at(y/S)*S if prev is None or y<(y1-tail) else prev
        for (s,e) in runs_of(A[y]):
            if not (s-8*S<=cx<=e+8*S): continue
            prev=(s+e)/2
            w=e-s
            cut=int(round(max(0,w-TARGET)*t))
            if cut<=0: break
            # include the AA fringe around the run
            s2=max(0,s-3*S); e2=min(A.shape[1],e+3*S)
            prof=A[y,s2:e2].copy(); mid=(s-s2)+w//2
            newp=np.concatenate([prof[:mid-cut//2],prof[mid-cut//2+cut:]])
            A[y,s2:e2]=0
            off=s2+cut//2
            A[y,off:off+len(newp)]=np.maximum(A[y,off:off+len(newp)],newp)
            break
# stem centre lines from the measured runs (y100: 152+17, y300: 106+16; second J: 700+17, 654+16)
squeeze(lambda y: 169+(y-100)*(122-169)/200, 30, 400)
squeeze(lambda y: 717+(y-100)*(670-717)/200, 30, 400)
alpha=Image.fromarray(A.clip(0,255).astype(np.uint8)).resize((W,H),Image.LANCZOS)
out=im.copy(); out.putalpha(alpha)
out.save('julia-johnson-wordmark-even-weight-on-light.png')
a=np.array(alpha)>128
for y in (60,100,200,300,340):
    print(y,[r for r in runs_of(np.array(alpha)[y])][:4])
o=im
c=Image.new('RGBA',(W+80,2*H+120),'white')
c.alpha_composite(o,(40,30)); c.alpha_composite(out,(40,H+90))
c.convert('RGB').save('compare-full.png')
c.convert('RGB').resize(((W+80)//2,(2*H+120)//2),Image.LANCZOS).save('compare.png')
c.convert('RGB').crop((40,250,900,850)).save('zoom.png')
