import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
BODY=sys.argv[1] if len(sys.argv)>1 else '/workspace/handfit/body.step5.glb'
b=model.Body(BODY); cfg=handlib.LEFT; S='Left'
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
W0,_=b.G.world_matrices()
def rot(axis,ang):
    a=np.asarray(axis,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
def world_from(overrides):
    loc={}
    for i,node in enumerate(b.g['nodes']):
        M=b.G.local_matrix(node)
        if i in overrides:
            a,th=overrides[i]; R4=np.eye(4); R4[:3,:3]=rot(a,th); M=M@R4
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
n=bf['nb']; n=np.asarray(n,float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
finger=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); finger/=np.linalg.norm(finger)
bar_axis=np.cross(n,finger); bar_axis/=np.linalg.norm(bar_axis)
def one_bone(nm,ang,tag):
    ni=b.node_of[nm]; Rw=W0[ni][:3,:3]
    axw=bar_axis if 'phalanx' in nm and '1st' not in nm else np.cross(n,np.asarray(bf['tips']['1']-bf['chains']['1'][0],float).ravel())
    axw=axw/np.linalg.norm(axw)
    W=world_from({ni:(Rw.T@axw,np.radians(ang))})
    P=skin(b.P,W)
    d=np.linalg.norm(P-b.P,axis=1)*1000
    print("\nONE-BONE TEST %s (%s, %.0f deg): max displacement per digit (mm)"%(tag,nm,ang))
    for dg in ['1','2','3','4','5']:
        print("   digit %s: %.3f mm"%(dg,d[L['idx'][L['digits'][dg]]].max()))
    others=np.ones(len(b.P),bool)
    handall=L['idx']
    print("   whole mesh outside the hand: %.4f mm ; hand max %.1f mm"%(d[np.setdiff1d(np.arange(len(b.P)),handall)].max(),d[handall].max()))
    ctr=np.mean(b.P[np.isin(b.comp,cfg['hand'])],0)
    img=R.render(P,b.I,cam=ctr+np.array([0.15,-0.30,-0.35]),target=ctr,up=(0,1,0),ortho=0.26,res=(760,760))
    R.save(img,'/workspace/handfit/bt_%s.png'%tag)
    return d
one_bone(names[mapd['2']][1],40,'index_prox')      # index proximal phalanx (mesh digit 2 -> bone 5)
one_bone('Distal phalanx of hand-1st finger.l',40,'thumb_dist')
