import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
b=model.Body('/workspace/handfit/body.step5.glb')
L=lm3.hand_frame_mesh(b,handlib.LEFT); bf=lm3.bone_frame(b,handlib.LEFT)
W0,_=b.G.world_matrices()
idx=L['idx']; nH=len(idx)
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
rowmid=(mcp['2']+mcp['5'])/2
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
ax=(palmv-cmcp)@fdir; lat=(palmv-rowmid)@row
cand=palmv[(ax>-0.032)&(ax<0.006)&(np.abs(lat)<0.012)]
proj=(cand-cmcp)@n
plateau=cand[proj<proj.min()+0.004]
Pcrease=plateau.mean(0); palm_dir=-n
r=0.014; depth=0.003; bc=Pcrease+palm_dir*(r+depth)
SC={'2':0.96,'3':0.90,'4':0.78,'5':0.51}      # frozen from the joint solve
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def rot(axv,ang):
    a=np.asarray(axv,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
Jh=b.J[idx]; Wh=b.W[idx]
def skinhand(ov):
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
    T=np.zeros((nH,4,4))
    for k in range(4):
        M4=np.array([W[b.joint_nodes[j]]@b.IBM[j] for j in Jh[:,k]])
        T+=Wh[:,k][:,None,None]*M4
    P=np.einsum('nij,nj->ni',T,np.c_[b.P[idx],np.ones(nH)])
    return P[:,:3]
tchain=[x for x in names['1'] if x in b.node_of]
def pose_thumb(phi,theta,tau):
    ov={}
    for d in ['2','3','4','5']:
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            ni=b.node_of[nm]; a=np.radians(ANG[d][min(i,3)]*SC[d])
            if abs(a)>1e-9: ov[ni]=(W0[ni][:3,:3].T@bar_axis,a)
    e1=np.cross(palm_dir,bar_axis); e1/=np.linalg.norm(e1)
    axs=np.cos(np.radians(phi))*e1+np.sin(np.radians(phi))*bar_axis
    axs/=np.linalg.norm(axs)
    for i,nm in enumerate(tchain):
        ni=b.node_of[nm]
        a=np.radians(theta) if i==0 else np.radians(32*tau)
        axu=axs if i==0 else bar_axis
        if abs(a)>1e-9: ov[ni]=(W0[ni][:3,:3].T@axu,a)
    return ov
thidx=L['digits']['1']
tsel=np.where(thidx)[0]
ti=tsel[np.argmax(L['a'][thidx])]
def evaluate(phi,theta,tau):
    P=skinhand(pose_thumb(phi,theta,tau))
    t=P[ti]; v=t-bc
    gap=float(np.linalg.norm(v-(v@bar_axis)*bar_axis)-r)
    side=float((t-bc)@palm_dir)
    vt=P[tsel]-bc
    dd=np.linalg.norm(vt-(vt@bar_axis)[:,None]*bar_axis,axis=1)-r
    pen=int((dd<-0.001).sum()); worst=float(dd.min())
    sc=(max(0.0,side+0.002)*100 + max(0.0,abs(gap)-0.003)*100 + pen*0.02 + max(0.0,-worst-0.001)*50)
    return sc,gap,side,pen,worst,P
best=None
for phi in range(0,91,10):
    for theta in range(20,121,5):
        for tau in np.arange(0.4,1.9,0.1):
            r_=evaluate(phi,theta,tau)
            if best is None or r_[0]<best[0]: best=(r_[0],phi,theta,tau,r_)
sc,phi,theta,tau,res=best
print("THUMB SOLVE: swing axis %.0f deg off the palm-plane axis (0=palm plane, 90=about the bar), swing %.0f deg, flexion %.1f"%(phi,theta,tau))
print("  score %.4f ; tip gap %+.2f mm ; tip side %+.1f mm (%s) ; penetrating vertices %d ; worst %+.2f mm"%(
    sc,res[1]*1000,res[2]*1000,"past the axis" if res[2]<0 else "NEAR side",res[3],res[4]*1000))
sc2,gap,side,pen,worst,P=evaluate(phi,theta,tau)
# full five checks with the final pose
dom=Jh[np.arange(nH),np.argmax(Wh,1)]
print("\nFIVE CHECKS")
ok=True
for d in ['2','3','4','5']:
    jj=b.jidx[names[d][1]]; m=np.where(dom==jj)[0]
    v=P[m]-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    print("  1 digit %s proximal phalanx %+.2f mm"%(d,dd.min()*1000))
v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
tipi={}
for d in ['1','2','3','4','5']:
    sel=L['digits'][d]; ii=np.where(sel)[0]; tipi[d]=ii[np.argmax(L['a'][sel])]
print("  2 fingertips past the axis:"," ".join("%s %+.1f"%(d,(P[tipi[d]]-bc)@palm_dir*1000) for d in ['2','3','4','5']))
print("  3 thumb tip %+.2f mm from the surface, %+.1f mm along the palm normal (%s)"%(gap*1000,side*1000,"far side" if side<0 else "NEAR side"))
print("  4 penetration: %d hand vertices inside by >1 mm (worst %+.2f mm)"%((dd<-0.001).sum(),dd.min()*1000))
print("  5 axis between the MCPs: %s"%("PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL"))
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
Vb,Fb=cyl(bc,bar_axis,r)
inH=np.zeros(len(b.P),bool); inH[idx]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[idx]=np.arange(nH); Fh=mapv[Fh]
allP=np.vstack([P,Vb]); allF=np.vstack([Fh,Fb+nH])
col=np.tile(np.array([246,234,208])/255.0,(len(allP),1)); col[nH:]=np.array([0.40,0.42,0.47])
ctr=np.mean(P,0)
for name,camv in (('thumb',palm_dir),('row',bar_axis),('front',fdir)):
    cam=ctr+np.asarray(camv,float)*0.42
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.30,res=(900,900),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/t_%s.png'%name)
print("rendered t_thumb t_row t_front")
