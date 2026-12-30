"""Knee blend width, set in the generator's own weights, swept 10..140 degrees of turn."""
import sys, numpy as np
path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_v8_skinned.glb"
src=open("verify_skinned.py").read().split("# render rest and bent elbow side by side")[0]
src=src.replace('path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_skinned.glb"','path=%r'%path)
exec(src)
names=[nodes[jn].get("name") for jn in joints]
def rotv(w,deg):
    w=np.asarray(w,float); w/=np.linalg.norm(w)
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); K=np.array([[0,-w[2],w[1]],[w[2],0,-w[0]],[-w[1],w[0],0]])
    M=np.eye(4); M[:3,:3]=c*np.eye(3)+s*K+(1-c)*np.outer(w,w); return M
def posev(name,w,deg):
    jn=name2node[name]; R0=world(jn)[:3,:3]
    X=np.eye(4); X[:3,:3]=np.linalg.inv(R0)@rotv(w,deg)[:3,:3]@R0
    return {jn: local(jn)@X}
def lbsW(Wm, override=None):
    M=np.stack([world(jn,override) for jn in joints]); T=M@IBM
    out=np.zeros_like(P)
    for k in range(4):
        Tk=T[J[:,k]]; p=np.einsum('nij,nj->ni',Tk[:,:3,:3],P)+Tk[:,:3,3]
        out+=Wm[:,k:k+1]*p
    return out
K=world(name2node["lowerleg01.L"])[:3,3]
Hh=world(name2node["upperleg02.L"])[:3,3]
ax=(K-Hh); ax/=np.linalg.norm(ax)      # thigh -> knee direction
iu=names.index("upperleg02.L"); il=names.index("lowerleg01.L")
W0=W.copy()
# knee hinge axis: the same epicondylar construction, major direction of the joint cross-section
dom=J[np.arange(len(P)),np.argmax(W,axis=1)]
sel=np.isin(dom,[iu,il])&(np.linalg.norm(P-K,axis=1)<0.045)
Q=P[sel]; rel=Q-K; rel=rel-(rel@ax)[:,None]*ax
_,_,vt=np.linalg.svd(rel-rel.mean(0),full_matrices=False); d=vt[0]
t=rel@d; KAX=(Q[int(np.argmax(t))]-Q[int(np.argmin(t))]); KAX/=np.linalg.norm(KAX)
print("knee axis %s, %.1f deg to the limb, %d vertices in the 45 mm ring"%(np.round(KAX,4),np.degrees(np.arccos(abs(KAX@ax))),int(sel.sum())))
def reblend(B):
    Wm=W0.copy()
    s=(P-K)@ax
    band=np.abs(s)<B
    legs=np.isin(J[:,:4],[[iu],[il]]).reshape(len(P),4)
    other=np.where(legs,0.0,Wm).sum(1)
    tt=np.clip((s+B)/(2*B),0,1)
    for v in np.where(band)[0]:
        wsum=1.0-other[v]
        if wsum<=0: continue
        # rebuild the four influences: the two leg bones plus the strongest other one
        Wm[v]=0.0
        if other[v]>0:
            j=np.argmax(np.where(legs[v],-1.0,Wm[v] if False else W0[v]))
            Wm[v,j]=other[v]
        a=np.argmax(legs[v])
        Wm[v,a]=wsum*tt[v] if J[v,a]==il else wsum*(1-tt[v])
        b=[k for k in range(4) if k!=a]
        bj=[k for k in b if J[v,k]==(iu if J[v,a]==il else il)]
        if bj: Wm[v,bj[0]]=wsum-(Wm[v,a])
        s2=Wm[v].sum();  Wm[v]/= (s2 if s2>0 else 1)
    return Wm,int(band.sum())
def sweep(Wm,label):
    base=lbsW(Wm)
    fn0=np.cross(base[I[:,1]]-base[I[:,0]],base[I[:,2]]-base[I[:,0]])
    first=None; worst_dih=0
    for deg in range(10,141,10):
        Vp=lbsW(Wm,posev("lowerleg01.L",KAX,deg))
        fn=np.cross(Vp[I[:,1]]-Vp[I[:,0]],Vp[I[:,2]]-Vp[I[:,0]])
        flip=int(((fn*fn0).sum(1)<0).sum())
        if flip>0 and first is None: first=deg
        # dihedral across edges near the knee: angle between face normals sharing an edge
        e=np.vstack([I[:,[0,1]],[[]] ]) if False else None
        if deg in (90,):
            pass
    return first
for B_mm in (70,140,170,200):
    Wm,n=reblend(B_mm/1000.0)
    base=lbsW(Wm); fn0=np.cross(base[I[:,1]]-base[I[:,0]],base[I[:,2]]-base[I[:,0]])
    row=[]
    for deg in (10,20,30,40,50,60,70,80,90,100,110,120,130,140):
        Vp=lbsW(Wm,posev("lowerleg01.L",KAX,deg))
        fn=np.cross(Vp[I[:,1]]-Vp[I[:,0]],Vp[I[:,2]]-Vp[I[:,0]])
        flip=int(((fn*fn0).sum(1)<0).sum())
        row.append((deg,flip))
    first=[d for d,f in row if f>0]
    print("band %3d mm (%d vertices in band): inverted faces by angle %s"%(B_mm,n,row))
    print("    first inverted face at %s deg"%("none up to 140" if not first else first[0]))
