import sys; sys.path.insert(0,'.')
import numpy as np, model
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
G=b.G; g=G.g; W0,_=G.world_matrices(); WA=np.stack([W0[i] for i in range(len(g['nodes']))])
node={nd.get('name',''):i for i,nd in enumerate(g['nodes'])}; P=b.P
print("vertices:",len(P))
for nm in ('LeftHand','LeftThumb','LeftArm'):
    p=WA[node[nm]][:3,3]; d=np.linalg.norm(P-p,axis=1)
    print("  %-9s %s | within 50mm %d, within 100mm %d, nearest %.1f mm"%(nm,np.round(p,3),int((d<0.05).sum()),int((d<0.10).sum()),d.min()*1000))
jn=b.joint_nodes; dom=jn[b.J[np.arange(len(P)),np.argmax(b.W,1)]]
nm_of={i:nd.get('name','') for i,nd in enumerate(g['nodes'])}
handv=np.array([i for i,d in enumerate(dom) if nm_of.get(d,'').endswith('l') and ('hand' in nm_of.get(d,'').lower() or 'phalanx' in nm_of.get(d,'').lower())])
if len(handv):
    V=P[handv]
    print("  hand-chain verts %d, bbox %s .. %s, centroid %s"%(len(handv),np.round(V.min(0),3),np.round(V.max(0),3),np.round(V.mean(0),3)))
