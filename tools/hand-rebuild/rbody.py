import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, render as R
from PIL import Image
def shots(path,tag):
    b=model.Body(path); P=b.P
    col=np.tile(np.array([0.62,0.60,0.58]),(len(P),1))
    cfg=handlib.LEFT
    col[np.isin(b.comp,cfg['arm'])]=[0.25,0.45,0.95]
    res=(620,860)
    for name,cam,tgt,up in (('front',(0.0,0.9,-3.2),(0,0.9,0),(0,1,0)),
                            ('side',(3.2,0.9,0.0),(0,0.9,0),(0,1,0)),
                            ('sh',(0.75,1.35,-1.1),(0.20,1.24,0.02),(0,1,0))):
        fov=32 if name!='sh' else 22
        img=R.render(P,b.I,cam=cam,target=tgt,up=up,fov=fov,res=res,colors=col)
        R.save(img,'/workspace/handfit/bb_%s_%s.png'%(tag,name))
for p,t in [('/workspace/taz-fitness/public/anatomy/body.fitted.glb','orig'),('/workspace/handfit/body.step1.glb','s1'),('/workspace/handfit/body.step4.glb','s4')]:
    shots(p,t)
for view in ('front','side','sh'):
    A=Image.open('/workspace/handfit/bb_orig_%s.png'%view); B=Image.open('/workspace/handfit/bb_s1_%s.png'%view); C=Image.open('/workspace/handfit/bb_s4_%s.png'%view)
    W=A.width+B.width+C.width; D=Image.new('RGB',(W,A.height)); D.paste(A,(0,0)); D.paste(B,(A.width,0)); D.paste(C,(2*A.width,0))
    D.save('/workspace/handfit/bb3_%s.png'%view)
print('ok')
