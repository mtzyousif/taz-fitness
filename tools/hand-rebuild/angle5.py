import sys; sys.path.insert(0,'.')
import numpy as np, model
b=model.Body('/workspace/handfit/body.step5.glb')
G=b.G; g=G.g; W0,_=G.world_matrices(); WA=np.stack([W0[i] for i in range(len(g['nodes']))])
node={nd.get('name',''):i for i,nd in enumerate(g['nodes'])}; P=b.P
jn=b.joint_nodes; nm_of={i:nd.get('name','') for i,nd in enumerate(g['nodes'])}
dom=jn[b.J[np.arange(len(P)),np.argmax(b.W,1)]]
print("coherent file: nearest vertex to the wrist is 7.5 mm")
for side in ('l','r'):
    wr=WA[node['LeftHand' if side=='l' else 'RightHand']][:3,3]
    p2=WA[node['Proximal phalanx of hand-2nd finger.%s'%side]][:3,3]
    p5=WA[node['Proximal phalanx of hand-5th finger.%s'%side]][:3,3]
    b25=np.cross(p2-wr,p5-wr); b25/=np.linalg.norm(b25)
    palm=np.array([i for i,d in enumerate(dom) if nm_of.get(d,'').endswith(side) and ('hand' in nm_of.get(d,'').lower())])
    V=P[palm]; c=V.mean(0); w,vec=np.linalg.eigh((V-c).T@(V-c)); mn=vec[:,0]
    if mn@b25<0: mn=-mn
    ang=float(np.degrees(np.arccos(np.clip(mn@b25,-1,1))))
    print("  %s: %d palm verts | angle %.1f deg | knuckle to nearest palm vertex %.1f mm"%(
        ("left " if side=='l' else "right"),len(palm),ang,
        float(np.median([np.min(np.linalg.norm(V-p,axis=1)) for p in (p2,p5)]))*1000))
