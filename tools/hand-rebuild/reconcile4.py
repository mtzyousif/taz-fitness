import sys; sys.path.insert(0,'.')
import numpy as np, model, lm3, handlib
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
G=b.G; g=G.g; W0,_=G.world_matrices()
WA=np.stack([W0[i] for i in range(len(g['nodes']))]); jn=b.joint_nodes
A=np.transpose(G.acc(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4),(0,2,1))
Ms=WA[jn]@A
sp=float(np.abs(Ms-Ms[0]).max())
print("GATE: %d joints, max |M_j - M_0| = %.2e -> rest is bind ; B translation %s"%(len(jn),sp,np.round(Ms[0][:3,3],4)))
node={nd.get('name',''):i for i,nd in enumerate(g['nodes'])}
name={i:nd.get('name','') for i,nd in enumerate(g['nodes'])}
P=b.P
dom=jn[b.J[np.arange(len(P)),np.argmax(b.W,1)]]
print("side  | bone vs MESH palm plane | bone vs three-vertex | wrist ring -> hand joint | knuckle -> joint")
for side,key in (('l',handlib.LEFT),('r',handlib.RIGHT)):
    wr=WA[node['LeftHand' if side=='l' else 'RightHand']][:3,3]
    p2=WA[node['Proximal phalanx of hand-2nd finger.%s'%side]][:3,3]
    p5=WA[node['Proximal phalanx of hand-5th finger.%s'%side]][:3,3]
    bn=np.cross(p2-wr,p5-wr); bn/=np.linalg.norm(bn)
    palm=np.array([i for i,d in enumerate(dom) if name.get(d,'').endswith(side) and
                   ('hand' in name.get(d,'').lower() or 'metacarpal' in name.get(d,'').lower())])
    V=P[palm]; c=V.mean(0); w,vec=np.linalg.eigh((V-c).T@(V-c)); mn=vec[:,0]
    if mn@bn<0: mn=-mn
    angA=float(np.degrees(np.arccos(np.clip(mn@bn,-1,1))))
    L=lm3.hand_frame_mesh(b,key); idx=L['idx']
    t2=L['tips']['2']; t5=L['tips']['5']
    ring=P[idx][np.argsort(np.linalg.norm(P[idx]-wr,axis=1))[:12]].mean(0)
    vn=np.cross(t2-ring,t5-ring); vn/=np.linalg.norm(vn)
    angB=float(np.degrees(np.arccos(np.clip(abs(vn@bn),-1,1))))
    print("%s   | %8.1f deg (%3d verts) | %8.1f deg | %6.1f mm | %6.1f mm"%(
        ("left " if side=='l' else "right"),angA,len(palm),angB,
        float(np.linalg.norm(ring-wr))*1000,
        float(np.median([np.min(np.linalg.norm(V-p,axis=1)) for p in (p2,p5)]))*1000))
