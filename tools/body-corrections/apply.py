import numpy as np, json, time
from geom import Body, sec
from measure import head, head_cache, landmarks, ORIG, THIGH_REG, CALF_REG
from fields import Fields, ss

B=Body('/workspace/work/orig.glb')
def m_chest_depth(Q): return sec(Q,B.I,1.2575,B.torso)['depth']*1000
def m_chest_breadth(Q): return sec(Q,B.I,1.2575,B.torso)['breadth']*1000
def m_neck(Q): return sec(Q,B.I,1.475,B.torso)['girth']*1000
def m_thigh(Q): return sec(Q,B.I,0.873,B.thigh>.01,THIGH_REG(B.P))['girth']*1000
def m_calf(Q):
    vals=[]
    for y in np.arange(0.10,0.47,0.002):
        s=sec(Q,B.I,y,B.calf>.01,CALF_REG(B.P))
        if s and len(s['hull'])>3: vals.append((y,s['girth']*1000))
    return max(vals,key=lambda q:q[1])[1]
def m_head(Q):
    h=head(B,head_cache(B,Q),Q); return h
ARM_LM=(4707,3285)   # skin acromion and radiale vertices established on the unmodified mesh
def m_armlong(Q):
    return float(np.linalg.norm(Q[ARM_LM[0]]-Q[ARM_LM[1]]))*1000

# ---- aux ----
s=sec(B.P,B.I,1.475,B.torso); neck_c=s['hull'].mean(0)
st=sec(B.P,B.I,0.873,B.thigh>.01,THIGH_REG(B.P)); th_c=st['hull'].mean(0)
sc=sec(B.P,B.I,0.340,B.calf>.01,CALF_REG(B.P)); ca_c=sc['hull'].mean(0)
h0=head(B,head_cache(B))
glab=h0['glabella']; opis=h0['length_pt']
head_zc=float((glab[2]+opis[2])/2)
lm=landmarks(B); acr_i,ra_i=lm['ac_r'][0],lm['radiale'][0]
org=B.bone('Scapular'); u=B.bone('Radiusr')-org; u/=np.linalg.norm(u)
t_rad=float((B.P[ra_i]-org)@u)
aux=dict(neck_c=neck_c,
         thigh_c={-1:th_c, 1:th_c*np.array([-1,1])},
         calf_c={-1:ca_c, 1:ca_c*np.array([-1,1])}, calf_y=0.340,
         head_zc=head_zc, head_anchor_y=float(h0['crown'][1]),
         arms={-1:(org,u,t_rad,B.armR), 1:(np.array([-org[0],org[1],org[2]]),np.array([-u[0],u[1],u[2]]),t_rad,B.armL)})
F=Fields(B,aux)
json.dump({'neck_c':neck_c.tolist(),'thigh_c':th_c.tolist(),'calf_c':ca_c.tolist(),'calf_y':0.340,'head_zc':head_zc,'head_anchor_y':float(h0['crown'][1]),'t_rad':t_rad},open('aux.json','w'),indent=1)

STEPS=[
 ('chest depth',F.chest_depth,lambda Q: m_chest_depth(Q),228.1,0.0321),
 ('chest breadth',F.chest_breadth,lambda Q: m_chest_breadth(Q),296.8,0.0039),
 ('neck girth',F.neck,lambda Q: m_neck(Q),372.2,0.0058),
 ('thigh girth',F.thigh,lambda Q: m_thigh(Q),572.3,0.0097),
 ('calf girth',F.calf,lambda Q: m_calf(Q),365.2,0.0106),
 ('head length',F.head_length,lambda Q: m_head(Q)['length'],194.1,0.052),
 ('head breadth',F.head_breadth,lambda Q: m_head(Q)['breadth'],149.1,0.065),
 ('head height',F.head_height,lambda Q: m_head(Q)['height'],232.1,0.0285),
 ('upper arm',F.arm_long,lambda Q: m_armlong(Q),326.2,0.0093),
]
def solve(field,meas,target,A0,tol=0.02,maxit=8):
    A_prev=A0; f_prev=meas(B.P+field(A0))-target
    A=A0*1.25+1e-4; f=meas(B.P+field(A))-target
    for _ in range(maxit):
        if abs(f)<tol: break
        if abs(f-f_prev)<1e-9: break
        An=A-f*(A-A_prev)/(f-f_prev); A_prev,f_prev=A,f; A=An; f=meas(B.P+field(A))-target
    return A,f
if __name__=='__main__':
    Q=B.P.copy(); rows=[]; APPLIED=[]
    for name,field,meas,target,A0 in STEPS:
        t0=time.time(); before=meas(Q)
        # root-find on the residual field applied to current Q
        def f_at(A): return meas(Q+field(A,Q))-target
        A_prev=A0; f_prev=f_at(A0); A=A0*1.25+1e-4; f=f_at(A)
        for _ in range(8):
            if abs(f)<0.02: break
            if abs(f-f_prev)<1e-9: break
            An=A-f*(A-A_prev)/(f-f_prev); A_prev,f_prev=A,f; A=An; f=f_at(A)
        Q=Q+field(A,Q); APPLIED.append((name,A))
        after=meas(Q)
        rows.append(dict(name=name,before=before,after=after,target=target,A=A,resid=f))
        print(f"{name:14s} {before:8.2f} -> {after:8.2f} target {target:7.1f}  A={A:+.6f} resid {f:+.3f}  {time.time()-t0:.1f}s",flush=True)
    # closed-loop convergence of the head axes: the height field shortens the
    # glabella-opisthocranion y-gap, so re-solve the three head targets in the
    # specialist's order until all three sit on target.
    HEADS=[('head length',F.head_length,lambda Q: m_head(Q)['length'],194.1),
           ('head breadth',F.head_breadth,lambda Q: m_head(Q)['breadth'],149.1),
           ('head height',F.head_height,lambda Q: m_head(Q)['height'],232.1)]
    for it in range(4):
        worst=0.0
        for name,field,meas,target in HEADS:
            def f_at(A,field=field,meas=meas,target=target): return meas(Q+field(A,Q))-target
            A=0.0; f=f_at(0.0)
            if abs(f)<0.02: continue
            A1=0.05 if abs(f)>1 else 0.004
            f1=f_at(A1)
            for _ in range(6):
                if abs(f1)<0.02: break
                A2=A1-f1*(A1-A)/(f1-f); A,f=A1,f1; A1,f1=A2,f_at(A2)
            Q=Q+field(A1,Q); APPLIED.append((name,A1))
            print(f"  converge {name}: applied A={A1:+.6f} -> {meas(Q):.2f} (target {target})",flush=True)
        if max(abs(meas(Q)-target) for _,_,meas,target in HEADS)<0.05: break
    np.save('Q.npy',Q)
    json.dump(APPLIED,open('applied.json','w'),indent=1)
    print('saved Q',Q.shape)
