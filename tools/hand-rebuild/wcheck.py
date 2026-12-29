import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3
b=model.Body('/workspace/handfit/body.step4.glb'); cfg=handlib.LEFT
L=lm3.hand_frame_mesh(b,cfg)
names=handlib.digit_bone_names('l')
mapd={'2':'5','5':'2','3':'3','4':'4','1':'1'}
print("per digit: total weight on its own phalanx chain vs on other bones")
for d,bd in mapd.items():
    sel=L['digits'][d]; idx=L['idx'][sel]
    chain=[n for n in names[bd] if n in b.jidx]
    js=[b.jidx[n] for n in chain]
    own=0.0; tot=0.0; other={}
    for v in idx:
        for k in range(4):
            j=b.J[v,k]; w=b.W[v,k]
            if w<=0: continue
            tot+=w
            if j in js: own+=w
            else: other[b.jn[j]]=other.get(b.jn[j],0)+w
    top=sorted(other.items(),key=lambda z:-z[1])[:3]
    print("  digit %s (n=%3d): own chain %.1f%% of %.1f ; others %s"%(d,len(idx),100*own/max(tot,1e-9),tot,
          [(n,round(100*w/max(tot,1e-9),0)) for n,w in top]))
sel=np.ones(len(L['pts']),bool)
for d in L['digits']: sel&=~L['digits'][d]
idx=L['idx'][sel]
cnt={}
for v in idx:
    for k in range(4):
        j=b.J[v,k]; w=b.W[v,k]
        if w>0.01: cnt[b.jn[j]]=cnt.get(b.jn[j],0)+1
print("\npalm/other hand vertices n=%d ; bones: %s"%(len(idx),sorted(cnt.items(),key=lambda z:-z[1])[:6]))
