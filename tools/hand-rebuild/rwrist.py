import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, render as R
from scipy.spatial import cKDTree

def shot(path,tag):
    body=model.Body(path); P=body.P; cfg=handlib.LEFT
    arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
    col=np.tile(np.array([0.35,0.35,0.38]),(len(P),1))
    col[arm]=[0.20,0.35,0.85]; col[np.isin(body.comp,[cfg['hand'][-1]])]=[0.15,0.75,0.30]
    col[np.isin(body.comp,cfg['hand'][:2])]=[0.85,0.30,0.25]
    el=body.joint_pos('LeftForeArm'); wr=body.joint_pos('LeftHand')
    ring=handlib.boundary_loops(body.I,arm)[0]
    uu=(P[ring]-el)@(wr-el)/np.linalg.norm(wr-el)*1000
    ring=ring[uu>140]
    loopsH=handlib.boundary_loops(body.I,hand)
    best=min(((cKDTree(P[arm]).query(P[l2],k=1)[0].min(),l2) for l2 in loopsH),key=lambda t:t[0])
    rim=best[1]
    m=P[:,0]>0.05
    F=body.I[m[body.I].all(1)]
    res=(820,820)
    for name,cam,up,ortho,tgt in (
        ('wfront',np.array([0.30,0.92,-0.45]),(0,1,0),0.20,np.array([0.30,0.93,0.0])),
        ('wside',np.array([1.05,0.93,0.02]),(0,1,0),0.20,np.array([0.29,0.93,0.02])),
        ('wtop',np.array([0.29,1.45,0.02]),(0,0,-1),0.20,np.array([0.29,0.93,0.02])),
    ):
        img=R.render(P,F,cam=cam,target=tgt,up=up,ortho=ortho,res=res,colors=col)
        sp,_=R.project(P[ring],cam,tgt,up,0,res,ortho=ortho)
        img=R.draw_points(img,sp,radius=3,color=(1,1,0.1))
        sp2,_=R.project(P[rim],cam,tgt,up,0,res,ortho=ortho)
        img=R.draw_points(img,sp2,radius=3,color=(0.1,1,1))
        sp3,_=R.project(np.array([el,wr]),cam,tgt,up,0,res,ortho=ortho)
        img=R.draw_lines(img,[(sp3[0],sp3[1])],width=1,color=(1,0.4,1))
        R.save(img,'/workspace/handfit/w_%s_%s.png'%(tag,name))
    print(tag,'ring',len(ring),'rim',len(rim))
shot('/workspace/taz-fitness/public/anatomy/body.fitted.glb','fit')
shot('/workspace/handfit/body.step1.glb','s1')
