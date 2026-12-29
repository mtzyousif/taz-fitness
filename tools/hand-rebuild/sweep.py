import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3
b=model.Body('/workspace/handfit/body.step5.glb')
L=lm3.hand_frame_mesh(b,handlib.LEFT); bf=lm3.bone_frame(b,handlib.LEFT)
W0,_=b.G.world_matrices(); idx=L['idx']; nH=len(idx)
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}; cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row); rowmid=(mcp['2']+mcp['5'])/2
palm_dir=-n; r=0.014
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
axp=(palmv-cmcp)@fdir; latp=(palmv-rowmid)@row; depp=(palmv-cmcp)@n
band=(axp>-0.032)&(axp<0.006)&(np.abs(latp)<0.012)
crease=palmv[band]; plate=depp[band]<depp[band].min()+0.004
Pc=crease[plate].mean(0)
print("crease plateau centroid: lateral %+.1f mm, axial %+.1f mm, n %+.1f mm"%((Pc-rowmid)@row*1000,(Pc-cmcp)@fdir*1000,(Pc-cmcp)@n*1000))
print("the four MCPs: lateral %+.1f %+.1f %+.1f %+.1f, n %+.1f %+.1f %+.1f %+.1f mm"%tuple(
  [ (mcp[d]-rowmid)@row*1000 for d in '2345']+[(mcp[d]-cmcp)@n*1000 for d in '2345']))
Jh=b.J[idx]; Wh=b.W[idx]; dom=Jh[np.arange(nH),np.argmax(Wh,1)]
prox={d:np.where(dom==b.jidx[names[d][1]])[0] for d in '2345'}
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def rot(a,ang):
    a=np.asarray(a,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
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
    return np.einsum('nij,nj->ni',T,np.c_[b.P[idx],np.ones(nH)])[:,:3]
tchain=[x for x in names['1'] if x in b.node_of]
def skinpose(s,depth,phi=10,theta=110,tau=0.6):
    ov={}
    for d in '2345':
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            a=np.radians(ANG[d][min(i,3)]*s[d])
            if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@bar_axis,a)
    e1=np.cross(palm_dir,bar_axis); e1/=np.linalg.norm(e1)
    axs=np.cos(np.radians(phi))*e1+np.sin(np.radians(phi))*bar_axis; axs/=np.linalg.norm(axs)
    for i,nm in enumerate(tchain):
        a=np.radians(theta) if i==0 else np.radians(32*tau)
        if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@(axs if i==0 else bar_axis),a)
    return skinhand(ov)
def meas(s,depth,phi=10,theta=110,tau=0.6):
    P=skinpose(s,depth,phi,theta,tau); bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    digv=np.zeros(nH,bool)
    for d in L['digits']: digv|=L['digits'][d]
    g={d:float(dd[prox[d]].min()) for d in prox}
    return dd,digv,g,bc,P
print("\nA. where the palm penetration is at the accepted solution (depth 3 mm, s=0.96/0.90/0.78/0.51)")
dd,digv,g,bc,P=meas({'2':0.96,'3':0.90,'4':0.78,'5':0.51},0.003)
pp=np.where((dd<-0.001)&~digv)[0]
print("   %d palm vertices inside 1 mm"%len(pp))
if len(pp):
    lat=(P[pp]-rowmid)@row*1000; ax=(P[pp]-cmcp)@fdir*1000
    print("   lateral along the row: %+.1f .. %+.1f mm (median %+.1f)"%(lat.min(),lat.max(),np.median(lat)))
    print("   axial along the fingers: %+.1f .. %+.1f mm (median %+.1f)"%(ax.min(),ax.max(),np.median(ax)))
    print("   worst %+.2f mm"%(dd[pp].min()*1000))
    for lo,hi in ((-50,-20),(-20,-10),(-10,10),(10,20),(20,50)):
        m=(lat>=lo)&(lat<hi)
        if m.sum(): print("     lat %+3d..%+3d: %2d vertices, worst %+.2f mm"%(lo,hi,m.sum(),dd[pp][m].min()*1000))
print("\nB. depth sweep, finger scales re-solved at each depth (one greedy pass)")
print("  depth | palm pen   palm pen | digit pen | prox gaps 2/3/4/5 (mm) | axis lat 2/5")
for depth in np.arange(0.0,0.021,0.002):
    s={d:0.85 for d in '2345'}
    for _ in range(2):
        for d in '2345':
            bb=None
            for v in np.arange(0.20,1.35,0.05):
                s2=dict(s); s2[d]=v; dd2,dv2,g2,_,_=meas(s2,depth)
                pal=max(0.0,-dd2[~dv2].min()-0.002); dg=max(0.0,-dd2[dv2].min()-0.001)
                sc=1000*(pal+dg)+200*max(0.0,max(abs(g2[k]) for k in g2)-0.003)
                if bb is None or sc<bb[0]: bb=(sc,v)
            s[d]=bb[1]
    dd,digv,g,bc,P=meas(s,depth)
    pal=dd[~digv].min()*1000; dg=dd[digv].min()*1000
    print("  %+5.1f | %+7.2f (%d>2mm) | %+8.2f | %+5.1f %+5.1f %+5.1f %+5.1f | %+5.1f %+5.1f"%(
      depth*1000,pal,int((dd[~digv]<-0.002).sum()),dg,g['2']*1000,g['3']*1000,g['4']*1000,g['5']*1000,
      (mcp['2']-bc)@row*1000,(mcp['5']-bc)@row*1000))
