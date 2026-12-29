import sys; sys.path.insert(0,'.')
import numpy as np, json
from scipy.optimize import minimize
import model, handlib, lm3, stage
from fit4 import frame_rigid
import step1 as S

body=model.Body(); out={}
for cfg in (handlib.LEFT,handlib.RIGHT):
    L0=lm3.hand_frame_mesh(body,cfg); bf=lm3.bone_frame(body,cfg)
    best=None
    for flip in (1,-1):
        for roll in (0,180):
            R0,t0=frame_rigid(L0,bf,flip,roll)
            R,t,f,L,bf2=S.place(body,cfg,R0,t0)
            if best is None or f<best[0]: best=(f,R,t,flip,roll)
    f,R,t,flip,roll=best
    out[cfg['side']]=dict(R=R.tolist(),t=t.tolist(),cost=f,flip=flip,roll=roll)
    print(cfg['side'],'cost %.2f'%(f*1000),'flip',flip,'roll',roll)
json.dump(out,open('/workspace/handfit/step1_T.json','w'),indent=1)
