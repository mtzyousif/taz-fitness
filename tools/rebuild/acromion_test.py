import json,struct,sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

def load(p):
    b=open(p,'rb').read(); off=12; js=None; bin_=None
    while off<len(b):
        ln,ty=struct.unpack_from('<II',b,off); c=b[off+8:off+8+ln]
        if ty==0x4E4F534A: js=json.loads(c)
        elif ty==0x004E4942: bin_=c
        off+=8+ln
    def acc(i):
        a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
        n={'VEC3':3,'SCALAR':1}[a['type']]; ct={5126:('f',4),5125:('I',4),5123:('H',2)}[a['componentType']]
        st=bv.get('byteOffset',0)+a.get('byteOffset',0)
        return np.array([struct.unpack_from('<'+ct[0]*n,bin_,st+k*n*ct[1]) for k in range(a['count'])])
    P=[];T=[]
    for m in js['meshes']:
        for pr in m['primitives']:
            base=len(P); P.append(acc(pr['attributes']['POSITION']))
            I=[x[0] for x in acc(pr['indices'])]
            T+= [(I[i]+base,I[i+1]+base,I[i+2]+base) for i in range(0,len(I),3)]
    return np.vstack(P)*1000.0, np.array(T)

P,T=load(sys.argv[1])
MEAS=1418.3; TARGET=1401.6
def panel(xlim,ylim,fname,px_w,title,labels):
    h=(ylim[1]-ylim[0])/(xlim[1]-xlim[0])*px_w
    fig=plt.figure(figsize=(px_w/100.0, h/100.0), dpi=100)
    ax=fig.add_axes([0,0,1,1]); ax.set_xlim(*xlim); ax.set_ylim(*ylim); ax.axis("off")
    ax.scatter(P[:,0],P[:,1],s=0.6,c="#b9a89a",linewidths=0,alpha=0.9)
    for y,c,lab in ((TARGET,"#1b7f3a","target 1401.6"),(MEAS,"#b02020","measured 1418.3")):
        ax.axhline(y,color=c,lw=1.2)
        if labels: ax.text(xlim[0]+ (xlim[1]-xlim[0])*0.02, y+4, lab, color=c, fontsize=5)
    if title: ax.set_title(title,fontsize=5,pad=1)
    fig.savefig(fname,dpi=100); plt.close(fig)
    return Image.open(fname).convert("RGB")

a=panel((-560,560),(0,1716),"/tmp/acr_full.png",320,"v3 front, 320 px, full body",True)
b=panel((90,320),(1330,1490),"/tmp/acr_zoom.png",320,"shoulder, same 320 px width",True)
W=a.width+b.width; H=max(a.height,b.height)
out=Image.new("RGB",(W,H),"white"); out.paste(a,(0,0)); out.paste(b,(a.width,0))
out.save("/tmp/acromion_320.png")
px_per_mm=320.0/1716.0
print("full-body scale: %.4f px/mm -> 16.7 mm = %.1f px at 320 px width"%(px_per_mm,16.7*px_per_mm))
print("image /tmp/acromion_320.png", out.size)
