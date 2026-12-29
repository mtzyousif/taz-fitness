import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
b=model.Body('/workspace/handfit/body.step5.glb'); cfg=handlib.LEFT
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
W0,_=b.G.world_matrices()
def rot(ax,ang):
    a=np.asarray(ax,float); a=a/np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
def world_from(ov):
    loc={}
    for i,node in enumerate(b.g['nodes']):
        M=b.G.local_matrix(node)
        if i in ov:
            a,th=ov[i]; R4=np.eye(4); R4[:3,:3]=rot(a,th); M=M@R4
        loc[i]=M
    W={}
    def calc(i):
        if i in W: return W[i]
        p=b.parent.get(i); W[i]=(calc(p)@loc[i]) if p is not None else loc[i]; return W[i]
    for i in range(len(b.g['nodes'])): calc(i)
    return W
def skin(P,W):
    acc=np.zeros((len(P),4)); Ph=np.c_[P,np.ones(len(P))]
    for k in range(4):
        jn=b.J[:,k]; w=b.W[:,k]
        T=np.array([(W[b.joint_nodes[j]]@b.IBM[j]) for j in jn])
        acc+=w[:,None]*np.einsum('nij,nj->ni',T,Ph)
    return acc[:,:3]
mapd={'2':'5','5':'2','3':'3','4':'4','1':'1'}
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def pose_fingers(scales, extra=None):
    ov={}
    for d in ['2','3','4','5']:
        ch=names[d]; s=scales.get(d,1.0)
        for i,nm in enumerate(ch):
            if nm not in b.node_of: continue
            ni=b.node_of[nm]; ang=np.radians(ANG[d][min(i,3)]*s)
            if abs(ang)>1e-9: ov[ni]=(W0[ni][:3,:3].T@bar_axis,ang)
    if extra: ov.update(extra)
    return ov
# --- bar from the palm's plateau centroid
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
rowmid=(mcp['2']+mcp['5'])/2
ax=(palmv-cmcp)@fdir
lat=(palmv-rowmid)@row
cand=palmv[(ax>-0.032)&(ax<0.006)&(np.abs(lat)<0.012)]
proj=(cand-cmcp)@n
depth=proj.min()
plateau=cand[proj<depth+0.004]
Pcrease=plateau.mean(0)
palm_dir=-n
r=0.014; bar_c=Pcrease+palm_dir*r
print("crease plateau n=%d centroid %s ; bar centre %s"%(len(plateau),np.round(Pcrease,4),np.round(bar_c,4)))
# assertion: axis between index and little MCPs
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
s_i=(mcp['2']-bar_c)@row; s_l=(mcp['5']-bar_c)@row
print("CHECK 5 axis between index and little MCPs: %s (index %+.1f mm, little %+.1f mm along the row)"%(
    "PASS" if s_i*s_l<0 else "FAIL",s_i*1000,s_l*1000))
def seg_zone(d,frac):
    """vertices of digit d between the MCP and a fraction along the proximal phalanx"""
    ch=bf['chains'][d]; a=ch[1]; bb=ch[1]+(ch[2]-ch[1])*frac
    sel=L['digits'][d]; pts=L['pts'][sel]
    ab=bb-a; t=np.clip(((pts-a)@ab)/(ab@ab),0,1)
    dd=np.linalg.norm(pts-(a+t[:,None]*ab),axis=1)
    return dd
def surf_dist(P,idx):
    v=P[idx]-bar_c; rad=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)
    return rad-r
def tips(P):
    out={}
    for d in ['1','2','3','4','5']:
        sel=L['digits'][d]; i=np.where(sel)[0]; j=i[np.argmax(L['a'][sel])]
        out[d]=P[L['idx'][j]]
    return out
# --- solve per-finger flexion so the proximal phalanx contacts the bar
scales={d:1.0 for d in '2345'}
for it in range(4):
    P=skin(b.P,world_from(pose_fingers(scales)))
    for d in ['2','3','4','5']:
        best=None
        for s in np.arange(0.05,1.30,0.02):
            sc=dict(scales); sc[d]=s
            P2=skin(b.P,world_from(pose_fingers(sc)))
            sel=L['digits'][d]; idx=L['idx'][sel]
            # only the proximal phalanx zone
            dd=surf_dist(P2,idx)
            t=seg_zone(d,1.0)
            m=t<1e9
            prox=dd[np.argsort(t)[:40]]
            val=abs(prox.min())    # closest approach of the proximal phalanx to the bar surface
            if best is None or val<best[0]: best=(val,s)
        scales[d]=best[1]
print("\nflexion scales",{k:round(v,2) for k,v in scales.items()})
P=skin(b.P,world_from(pose_fingers(scales)))
# --- the five checks
print("\nCHECK 1 proximal phalanx vs bar surface (mm, min over the phalanx's vertices):")
ok1=True
for d in ['2','3','4','5']:
    sel=L['digits'][d]; idx=L['idx'][sel]; dd=surf_dist(P,idx)
    t=seg_zone(d,1.0); k=np.argsort(t)[:40]
    v=dd[k]; mn=v.min(); npen=(v<-1.0).sum()
    print("   digit %s: closest %+.2f mm, vertices penetrating >1 mm: %d"%(d,mn*1000,npen))
    ok1 &= (mn*1000<=3.0 and mn*1000>-1.0 and npen==0)
print("   -> %s"%("PASS" if ok1 else "FAIL"))
T=tips(P)
print("\nCHECK 2 fingertips past the bar's axis on the far side:")
ok2=True
for d in ['2','3','4','5']:
    proj=(T[d]-bar_c)@palm_dir
    sel=L['digits'][d]; idx=L['idx'][sel]
    prox=(P[idx[np.argsort(seg_zone(d,1.0))[:40]]].mean(0)-bar_c)@palm_dir
    print("   digit %s: tip %+.1f mm, proximal phalanx %+.1f mm along the palm normal -> %s"%(d,proj*1000,prox*1000,"past the axis" if proj<0 else "SHORT"))
    ok2 &= proj<0
print("   -> %s"%("PASS" if ok2 else "FAIL"))
print("\nCHECK 3 thumb pad on the far side: thumb tip %+.2f mm from the bar surface, %+.1f mm along the palm normal"%(
    surf_dist(P,[L['idx'][np.where(L['digits']['1'])[0][np.argmax(L['a'][L['digits']['1']])]]])[0]*1000,
    (T['1']-bar_c)@palm_dir*1000))
# check 4: any hand vertex penetrating the bar by >1 mm
allidx=L['idx']; dd=surf_dist(P,allidx)
print("\nCHECK 4 penetration: %d hand vertices inside the bar by >1 mm (worst %+.2f mm)"%((dd<-1.0).sum(),dd.min()*1000))
np.save('/tmp/scales.npy',np.array([scales[d] for d in ['2','3','4','5']]))
def cyl(c,ax_,rr,Lh=0.30,nseg=20):
    e1=np.cross(ax_,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax_,e1)
    V=[]
    for t in (-Lh/2,Lh/2):
        for k in range(nseg):
            a=2*np.pi*k/nseg; V.append(c+ax_*t+rr*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V); F=[]
    for k in range(nseg):
        k2=(k+1)%nseg; F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(bar_c,bar_axis,r)
H=L['idx']; Pp=P[H]
inH=np.zeros(len(b.P),bool); inH[H]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[H]=np.arange(len(H)); Fh=mapv[Fh]
allP=np.vstack([Pp,Vb]); allF=np.vstack([Fh,Fb+len(Pp)])
col=np.tile(np.array([246,234,208])/255.0,(len(allP),1)); col[len(Pp):]=np.array([0.40,0.42,0.47])
ctr=np.mean(Pp,0)
for name,camv in (('row',bar_axis),('n',palm_dir),('fdir',fdir)):
    cam=ctr+np.asarray(camv,float)*0.40
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.28,res=(860,860),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/g3_%s.png'%name)
print("rendered g3_row g3_n g3_fdir")
