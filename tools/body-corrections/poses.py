import numpy as np
from PIL import Image, ImageDraw
from skin import Rig
import render_ref as RR

def translate(r,name,vec):
    idx=r.jname.index(name); n=r.joints[idx]
    D=np.eye(4); D[:3,3]=vec
    for m in r.subtree(n): r.W[m]=D@r.W[m]

def pose_A(r):   # arms overhead
    r.delta('RightShoulder',[0,0,1],-12); r.delta('LeftShoulder',[0,0,1],12)
    r.delta('RightArm',[0,0,1],-150); r.delta('LeftArm',[0,0,1],150)
    r.delta('RightForeArm',[1,0,0],-15); r.delta('LeftForeArm',[1,0,0],-15)
def translate_all(r,vec):
    D=np.eye(4); D[:3,3]=vec
    for i in range(len(r.W)): r.W[i]=D@r.W[i]

def pose_B(r):   # deep squat
    translate_all(r,[0,-0.34,0.02])
    r.delta('Spine',[1,0,0],-18); r.delta('Spine1',[1,0,0],-10)
    for s in ('Right','Left'):
        r.delta(s+'UpLeg',[1,0,0],-100); r.delta(('Knee.r' if s=='Right' else 'Knee.l'),[1,0,0],120); r.delta(s+'Foot',[1,0,0],-32)
    r.delta('RightArm',[0,0,1],-25); r.delta('LeftArm',[0,0,1],25)
    r.delta('RightArm',[1,0,0],-70); r.delta('LeftArm',[1,0,0],-70)
def pose_C(r):   # twist and side bend
    r.delta('Spine',[0,1,0],20); r.delta('Spine1',[0,1,0],16)
    r.delta('Spine',[0,0,1],14); r.delta('Spine1',[0,0,1],10)
    r.delta('Neck1',[0,1,0],-12)
    r.delta('RightArm',[1,0,0],-35); r.delta('LeftArm',[1,0,0],35)
if __name__=='__main__':
    r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    B=r.B
    for name,fn in (('A-overhead',pose_A),('B-squat',pose_B),('C-twist',pose_C)):
        r.W=r.world(); fn(r)
        P,N=r.skin(B.P,B.N)
        for view,W in (('front',1000),('side',760)):
            im=RR.shoot(P,N,B.I,view,W,1028,995,0.0)
            im.save(f'/workspace/work/pose-{name}-{view}.png')
        print(name,'done',flush=True)
