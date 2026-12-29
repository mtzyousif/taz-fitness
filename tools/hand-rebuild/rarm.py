import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, render as R

def colors_for(body,cfg):
    n=len(body.P); c=np.tile(np.array([0.55,0.55,0.58]),(n,1))
    c[np.isin(body.comp,cfg['arm'])]=[0.25,0.45,0.95]
    c[np.isin(body.comp,[cfg['hand'][-1]])]=[0.15,0.85,0.35]
    c[np.isin(body.comp,cfg['hand'][:2])]=[0.95,0.35,0.30]
    return c

def shots(path,tag):
    body=model.Body(path); cfg=handlib.LEFT
    el=body.joint_pos('LeftForeArm'); wr=body.joint_pos('LeftHand')
    col=colors_for(body,cfg)
    m=body.P[:,0]>0.05
    F=body.I[m[body.I].all(1)]
    ctr=np.array([0.28,1.10,0.02])
    for name,cam,up,ortho,tgt in (
        ('front',ctr+np.array([0,0,-1.2]),(0,1,0),0.30,ctr),
        ('side',ctr+np.array([1.2,0,0]),(0,1,0),0.30,ctr),
        ('wrist',np.array([0.30,0.90,-0.55]),(0,1,0),0.14,np.array([0.29,0.90,0.02])),
        ('wristtop',np.array([0.29,1.55,0.02]),(0,0,-1),0.14,np.array([0.29,0.90,0.02])),
    ):
        img=R.render(body.P,F,cam=cam,target=tgt,up=up,ortho=ortho,res=(760,760),colors=col)
        sp,_=R.project(np.array([el,wr]),cam,tgt,up,0,(760,760),ortho=ortho)
        img=R.draw_lines(img,[(sp[0],sp[1])],width=2,color=(1,1,0))
        R.save(img,'/workspace/handfit/a_%s_%s.png'%(tag,name))
    print(tag,'done')

shots('/workspace/taz-fitness/public/anatomy/body.fitted.glb','fitted')
shots('/workspace/handfit/body.step1.glb','step1')
