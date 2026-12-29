import sys; sys.path.insert(0,'.')
import numpy as np, model
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
G=b.G; g=G.g; W0,_=G.world_matrices()
WA=np.stack([W0[i] for i in range(len(g['nodes']))])
jn=b.joint_nodes
raw=G.acc(g['skins'][0]['inverseBindMatrices'])
print("inverseBindMatrices: %d floats, %d joints"%(raw.size,len(jn)))
A=raw.reshape(-1,4,4)
for tag,M in (("row-major read",A),("column-major read",np.transpose(A,(0,2,1)))):
    Ms=WA[jn]@M
    spread=float(np.abs(Ms-Ms[0]).max())
    print("  %-28s IBM[0] bottom row %s | max|M_j-M_0| = %.5f"%(tag,np.round(M[0,3],3),spread))
    if spread<1e-3:
        ref=Ms[0]
        print("     all joints share one bind matrix -> REST IS BIND; B translation %s"%np.round(ref[:3,3],4))
        Pw=np.einsum('nij,nj->ni',np.broadcast_to(ref,(len(b.P),4,4)),np.c_[b.P,np.ones(len(b.P))])[:,:3]
        d=np.linalg.norm(Pw-b.P,axis=1)
        print("     skinned vs raw: median %.1f mm, std %.1f mm"%(np.median(d)*1000,float(np.std(d))*1000))
