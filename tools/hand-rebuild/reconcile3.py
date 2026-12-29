import sys; sys.path.insert(0,'.')
import numpy as np, model
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
G=b.G; g=G.g; W0,_=G.world_matrices()
node={nd.get('name',''):i for i,nd in enumerate(g['nodes'])}
name={i:nd.get('name','') for i,nd in enumerate(g['nodes'])}
IBM=np.array([G.acc(g['skins'][0]['inverseBindMatrices'])]).reshape(-1,4,4)
jn=b.joint_nodes
# CPU-skin the whole mesh in the rest pose: jointWorld x inverseBind x position
WA=np.stack([W0[i] for i in range(len(g['nodes']))])
Pw=np.zeros((len(b.P),3))
for s in range(4):
    for k in range(4):
        w=b.W[:,k]
        m=np.where(w>0)[0]
        if len(m)==0: continue
        M=WA[jn[b.J[m,k]]]@IBM[b.J[m,k]]
        Pw[m]+=w[m][:,None]*np.einsum('nij,nj->ni',M,np.c_[b.P[m],np.ones(len(m))])[:,:3]
print("space check: skinned vs raw position, median offset %.1f mm"%(np.median(np.linalg.norm(Pw-b.P,axis=1))*1000))
for side in ('l','r'):
    wr=WA[node['LeftHand' if side=='l' else 'RightHand']][:3,3]
    p2=WA[node['Proximal phalanx of hand-2nd finger.%s'%side]][:3,3]
    p3=WA[node['Proximal phalanx of hand-3rd finger.%s'%side]][:3,3]
    p5=WA[node['Proximal phalanx of hand-5th finger.%s'%side]][:3,3]
    bn=np.cross(p3-p2,p5-p2); bn/=np.linalg.norm(bn)
    wn=np.cross(p2-wr,p5-wr); wn/=np.linalg.norm(wn)
    # the palm's own vertices: dominated by a hand or metacarpal bone on this side
    dom=jn[b.J[np.arange(len(b.P)),np.argmax(b.W,1)]]
    palm=np.array([i for i,d in enumerate(dom) if ('hand' in name.get(d,'').lower() or 'metacarpal' in name.get(d,'').lower()) and name.get(d,'').endswith(side)])
    if len(palm)<20:
        palm=np.array([i for i,d in enumerate(dom) if name.get(d,'').endswith(side) and ('hand' in name.get(d,'').lower())])
    V=Pw[palm]; c=V.mean(0); A=V-c
    w,vec=np.linalg.eigh(A.T@A); mn=vec[:,0]
    if mn@bn<0: mn=-mn
    ang=float(np.degrees(np.arccos(np.clip(mn@bn,-1,1))))
    angw=float(np.degrees(np.arccos(np.clip(abs(mn@wn),-1,1))))
    # mesh-to-bone: distance from each knuckle to the nearest palm vertex, skinned space
    ds=[float(np.min(np.linalg.norm(V-p,axis=1)))*1000 for p in (p2,p3,p5)]
    print("%s hand: %d palm verts | bone(2,3,5) vs MESH palm plane %.1f deg | wrist(2,5) vs mesh %.1f deg | knuckle to nearest palm vertex %.1f mm"%(
        ("left" if side=='l' else "right"),len(palm),ang,angw,float(np.median(ds))))
