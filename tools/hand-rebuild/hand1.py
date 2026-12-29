import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3
b=model.Body('/workspace/handfit/body.step4.glb')
cfg=handlib.LEFT
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
wr=b.joint_pos('LeftHand')
print("wrist bone",np.round(wr,4))
tgt={'2':(31.0,21.9),'3':(37.0,24.1),'4':(35.0,22.6),'5':(27.5,19.6),'1':(71.0,None)}
tiptgt={'2':192,'3':199,'4':186,'5':169,'1':113}
for d in ['1','2','3','4','5']:
    ch=bf['chains'][d]
    segs=[np.linalg.norm(ch[i+1]-ch[i])*1000 for i in range(len(ch)-1)]
    m=np.linalg.norm(L['tips'][d]-wr)*1000
    bt=np.linalg.norm(bf['tips'][d]-wr)*1000
    print(" digit %s: rig segs %s | target %s | mesh tip %.1f (target %s) | bone tip %.1f | mesh-bone gap %.1f"%(
        d,np.round(segs,1).tolist(),tgt[d],m,tiptgt[d],bt,np.linalg.norm(L['tips'][d]-bf['tips'][d])*1000))
print("mesh digit cluster sizes:",{d:int(L['digits'][d].sum()) for d in L['digits']},"hand region n=%d"%len(L['pts']))
def seg_dist(P,a,b):
    ab=b-a; L2=ab@ab
    t=np.clip(((P-a)@ab)/max(L2,1e-12),0,1)
    return np.linalg.norm(P-(a+t[:,None]*ab),axis=1)
print("\nper digit: mesh digit vertices to the bone chain (mm) min/p50/p90/max")
for d in ['1','2','3','4','5']:
    sel=L['digits'][d]; pts=L['pts'][sel]
    ch=bf['chains'][d]; dd=np.full(len(pts),1e9)
    for i in range(len(ch)-1): dd=np.minimum(dd,seg_dist(pts,ch[i],ch[i+1]))
    print("  %s n=%3d  %.1f / %.1f / %.1f / %.1f"%(d,len(pts),dd.min()*1000,np.median(dd)*1000,np.percentile(dd,90)*1000,dd.max()*1000))
