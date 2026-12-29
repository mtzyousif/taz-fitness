import sys; sys.path.insert(0,'.')
import numpy as np, model
def run(path,tag):
    b=model.Body(path); G=b.G; g=b.g
    W0,_=G.world_matrices()
    node={nd.get('name',''):i for i,nd in enumerate(g['nodes'])}
    def H(nm):
        i=node.get(nm)
        return None if i is None else W0[i][:3,3]
    out={}
    for side in ('l','r'):
        wr=H('LeftHand' if side=='l' else 'RightHand')
        p2=H('Proximal phalanx of hand-2nd finger.%s'%side)
        p3=H('Proximal phalanx of hand-3rd finger.%s'%side) or H('LeftFingerBase' if side=='l' else 'RightFingerBase')
        p5=H('Proximal phalanx of hand-5th finger.%s'%side)
        if wr is None or p2 is None or p5 is None:
            print("  %s: missing joints"%side); continue
        bone235=np.cross(p3-p2,p5-p2); bone235/=np.linalg.norm(bone235)
        wrist=np.cross(p2-wr,p5-wr); wrist/=np.linalg.norm(wrist)
        # the skin vertices the hand's chains drive
        chain=set()
        for i,nm in enumerate(g['nodes']):
            n=nm.get('name','')
            if n.endswith('.'+side) and ('phalanx' in n.lower() or 'hand' in n.lower() or 'Finger' in n or 'Thumb' in n):
                chain.add(i)
        jmap={int(j):k for k,j in enumerate(b.joint_nodes)}
        sel=[]
        for vi in range(len(b.P)):
            for k in range(4):
                if b.W[vi,k]>0.5 and int(b.J[vi,k]) in jmap and b.joint_nodes[int(b.J[vi,k])] in chain:
                    sel.append(vi); break
        V=b.P[np.array(sel)]
        c=V.mean(0); A=V-c
        w,vec=np.linalg.eigh(A.T@A)
        mesh=vec[:,0]                      # smallest variance = the palm's thickness direction
        if mesh@bone235<0: mesh=-mesh
        ang_b=np.degrees(np.arccos(np.clip(abs(bone235@mesh),-1,1)))
        ang_w=np.degrees(np.arccos(np.clip(abs(wrist@mesh),-1,1)))
        signed_w=np.degrees(np.arccos(np.clip(wrist@mesh,-1,1)))
        # mesh-to-bone distance: mean distance from each hand joint to the vertices it dominates
        dd=[]
        for j in chain:
            k=jmap.get(j)
            if k is None: continue
            m=np.where((b.J==k).any(1)&(b.W[:,list(b.J).index(k)] if False else True))[0]
            wts=b.W[:,k] if k<b.W.shape[1] else None
        print("  %s hand: bone(2,3,5) vs mesh plane %.1f deg | wrist(2,5) vs mesh %.1f deg (signed %.1f) | verts %d"%(
            side,ang_b,ang_w,signed_w,len(V)))
        out[side]=(bone235,wrist,mesh)
    return b,out
for p in ('/workspace/taz-fitness/public/anatomy/body.fitted.glb','/workspace/taz-fitness/public/anatomy/body.rig.glb'):
    print(p.split('/')[-1]+":")
    try: run(p,p)
    except Exception as e: print("   failed:",type(e).__name__,e)
