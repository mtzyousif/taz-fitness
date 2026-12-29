import sys; sys.path.insert(0,'.')
import numpy as np, model, lm3, handlib
p='/workspace/taz-fitness/public/anatomy/body.fitted.glb'
b=model.Body(p); W0,_=b.G.world_matrices(); node={nd.get('name',''):i for i,nd in enumerate(b.g['nodes'])}
def H(nm):
    i=node.get(nm); return None if i is None else W0[i][:3,3]
for side,key in (('l',handlib.LEFT),('r',handlib.RIGHT)):
    bf=lm3.bone_frame(b,key)
    mesh=np.asarray(bf['nb'],float).ravel(); mesh/=np.linalg.norm(mesh)
    wr=H('LeftHand' if side=='l' else 'RightHand')
    p2=H('Proximal phalanx of hand-2nd finger.%s'%side)
    p3=H('Proximal phalanx of hand-3rd finger.%s'%side)
    if p3 is None: p3=H('LeftFingerBase' if side=='l' else 'RightFingerBase')
    p5=H('Proximal phalanx of hand-5th finger.%s'%side)
    b235=np.cross(p3-p2,p5-p2); b235/=np.linalg.norm(b235)
    b25=np.cross(p2-wr,p5-wr); b25/=np.linalg.norm(b25)
    ang=lambda v: float(np.degrees(np.arccos(np.clip(v@mesh,-1,1))))
    print("%s hand: lm3 mesh palm normal vs"%(("left" if side=='l' else "right")))
    print("   bones 2,3,5 : %6.1f deg  dot %+.3f"%(ang(b235),float(b235@mesh)))
    print("   wrist, 2, 5 : %6.1f deg  dot %+.3f"%(ang(b25),float(b25@mesh)))
    idx=lm3.hand_frame_mesh(b,key)['idx']
    Jh=b.J[idx]; Wh=b.W[idx]; dom=Jh[np.arange(len(idx)),np.argmax(Wh,1)]
    gaps=[]
    nm_=handlib.digit_bone_names(side)
    for d in '2345':
        for k in (1,2,3):
            nm=nm_[d][k]
            if nm not in b.jidx: continue
            m=np.where(dom==b.jidx[nm])[0]
            if len(m)<3: continue
            head=W0[node[nm]][:3,3]
            gaps.append(float(np.median(np.linalg.norm(b.P[idx][m]-head,axis=1)))*1000)
    if gaps:
        print("   mesh-to-bone: median head-to-driven-vertices %.1f mm (range %.1f-%.1f)"%(np.median(gaps),min(gaps),max(gaps)))
