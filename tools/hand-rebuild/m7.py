import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
b0=model.Body('/workspace/handfit/body.step1.glb')
paths=[('/workspace/taz-fitness/public/anatomy/body.fitted.glb','orig'),('/workspace/handfit/body.step3.glb','s3A')]
cfg=handlib.LEFT
el=b0.joint_pos('LeftForeArm'); wr=b0.joint_pos('LeftHand'); ax=(wr-el); ax/=np.linalg.norm(ax)
E1=np.cross(ax,np.array([0,1.0,0])); E1/=np.linalg.norm(E1); E2=np.cross(ax,E1)
arm=np.isin(b0.comp,cfg['arm']); A=np.where(arm)[0]
u0=(b0.P[A]-el)@ax*1000
def perp(X): return X-el-np.outer((X-el)@ax,ax)
rows={}
for path,tag in paths:
    b=model.Body(path); P=b.P[A]
    out=[]
    for uu in range(-240,180,40):
        m=(u0>=uu)&(u0<uu+40)
        if m.sum()<8: out.append((uu,None)); continue
        X=perp(P[m]); xy=np.c_[X@E1,X@E2]
        cbox=(xy.min(0)+xy.max(0))/2
        cen=xy.mean(0)
        C=np.cov(xy.T); w,V=np.linalg.eigh(C)
        out.append((uu,dict(n=int(m.sum()),bbox_off=round(float(np.linalg.norm(cbox)),1),
                            cen_off=round(float(np.linalg.norm(cen)),1),
                            sd=[round(float(np.sqrt(x))*1000,1) for x in w],
                            rmax=round(float(np.linalg.norm(xy-cbox,axis=1).max()),1),
                            rmin=round(float(np.linalg.norm(xy-cbox,axis=1).min()),1))))
    rows[tag]=out
print("u-band | orig: bbox_off cen_off sd1 sd2 rmax | s3A: bbox_off cen_off sd1 sd2 rmax")
for (uu,o),(_,n) in zip(rows['orig'],rows['s3A']):
    if o is None: print(uu,'skip'); continue
    print("%5d | %6.1f %6.1f  %5.1f %5.1f %5.1f | %6.1f %6.1f  %5.1f %5.1f %5.1f"%(
        uu,o['bbox_off'],o['cen_off'],o['sd'][0],o['sd'][1],o['rmax'],
        n['bbox_off'],n['cen_off'],n['sd'][0],n['sd'][1],n['rmax']))
