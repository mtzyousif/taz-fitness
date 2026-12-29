import sys; sys.path.insert(0,'.')
import numpy as np, model, lm3, handlib
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
W0,_=b.G.world_matrices(); node={nd.get('name',''):i for i,nd in enumerate(b.g['nodes'])}
for side,key in (('l',handlib.LEFT),('r',handlib.RIGHT)):
    L=lm3.hand_frame_mesh(b,key); V=b.P[L['idx']]
    names=['Proximal phalanx of hand-%s finger.%s'%(o,side) for o in ('2nd','3rd','4th','5th')]
    names.append('LeftThumb' if side=='l' else 'RightThumb')
    ds=[]
    for nm in names:
        if nm not in node: continue
        h=W0[node[nm]][:3,3]
        ds.append(float(np.min(np.linalg.norm(V-h,axis=1)))*1000)
    if ds:
        print("%s hand: %d joints, nearest skin vertex %.1f mm (range %.1f to %.1f)"%(
            ("left" if side=='l' else "right"),len(ds),float(np.median(ds)),min(ds),max(ds)))
