import sys; sys.path.insert(0,'.')
import numpy as np, json, model, handlib
b=model.Body('/workspace/handfit/body.step1.glb'); P=b.P
T=json.load(open('/workspace/handfit/step1_T.json'))
el=b.joint_pos('LeftForeArm'); wr=b.joint_pos('LeftHand'); ax=(wr-el); ax/=np.linalg.norm(ax)
E1=np.cross(ax,np.array([0,1.0,0])); E1/=np.linalg.norm(E1); E2=np.cross(ax,E1)
print("E1(z-ish)",np.round(E1,3),"E2(-x-ish)",np.round(E2,3))
ul=b.joint_pos('Ulna.l'); ra=b.joint_pos('Radius.l')
v=ra-ul; v=v-(v@ax)*ax; v/=np.linalg.norm(v)
print("radius-ulna direction (coronal axis) in (E1,E2):",round(float(v@E1),3),round(float(v@E2),3))
arm=np.isin(b.comp,handlib.LEFT['arm']); A=np.where(arm)[0]
def ellipse(X):
    t=(X-el)@ax; Xp=X-el-np.outer(t,ax)
    xy=np.c_[Xp@E1,Xp@E2]
    C=np.cov(xy.T); w,V=np.linalg.eigh(C)
    major=V[:,-1]; ang=np.degrees(np.arctan2(major[1],major[0]))%180
    return ang,np.sqrt(w)
R=np.array(T['l']['R']); t=np.array(T['l']['t'])
for u0,u1 in ((-240,-160),(-160,-80),(-80,0),(0,80),(80,130),(130,170)):
    m=((P[A]-el)@ax*1000>=u0)&((P[A]-el)@ax*1000<u1)
    if m.sum()<8: continue
    a0,s0=ellipse(P[A][m]); a1,s1=ellipse((R@P[A][m].T).T+t)
    print("u %4d..%4d n=%3d  original major %.0f deg (sd %.1f/%.1f) | after T %.0f deg (sd %.1f/%.1f)"%(
        u0,u1,m.sum(),a0,s0[1]*1000,s0[0]*1000,a1,s1[1]*1000,s1[0]*1000))
print("angle 0 deg = major axis along E1 (z-ish); 90 deg = along E2 (-x)")
# hand palm normal from bones
print("\nhand bones: LeftHand->LeftFingerBase dir:",np.round((b.joint_pos('LeftFingerBase')-wr)/np.linalg.norm(b.joint_pos('LeftFingerBase')-wr),3))
