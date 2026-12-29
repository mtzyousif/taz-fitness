import numpy as np
from geom import Body
from measure import all_rows, ORIG, head, head_cache
B=Body('/workspace/work/orig.glb'); Q=np.load('Q.npy')
A=all_rows(B,P=B.P); C=all_rows(B,P=Q)
# arm landmark tracked
A['upper_arm_long']['v']=float(np.linalg.norm(B.P[4707]-B.P[3285]))*1000
C['upper_arm_long']['v']=float(np.linalg.norm(Q[4707]-Q[3285]))*1000
TARGET={'biacromial':401.2,'bideltoid':478.3,'chest_full':967.6,'waist_navel':828.5,'hip':942.5,
 'neck_infrathyroid':372.2,'thigh_furrow':572.3,'calf':365.2,'upper_arm_long':326.2,'head_length':194.1,
 'head_breadth':149.1,'head_height':232.1}
EXTRA={'chest_full.depth':228.1,'chest_full.breadth':296.8,'waist_navel.depth':205.1}
print(f"{'row':24s}{'before':>9s}{'after':>9s}{'delta':>8s}{'target':>8s}{'after-tgt':>10s}")
def pr(k,b,a,t=None):
    print(f"{k:24s}{b:9.1f}{a:9.1f}{a-b:+8.1f}{(('%8.1f'%t) if t else '       -')}{(('%+10.1f'%(a-t)) if t else '         -')}")
for k in ['biacromial','bideltoid','chest_full','waist_navel','hip','neck_infrathyroid','thigh_furrow','calf','upper_arm_long','head_length','head_breadth','head_height']:
    pr(k,A[k]['v'],C[k]['v'],TARGET.get(k))
pr('chest depth',A['chest_full']['depth'],C['chest_full']['depth'],228.1)
pr('chest breadth',A['chest_full']['breadth'],C['chest_full']['breadth'],296.8)
pr('waist depth',A['waist_navel']['depth'],C['waist_navel']['depth'],205.1)
pr('hip breadth',A['hip']['breadth'],C['hip']['breadth'])
for k in ['nipple','waist_narrow','neck_narrow','thigh_widest','upperarm_girth','forearm_girth','calf_widest_scan','chest_max_scan','thigh_widest_scan']:
    pr(k,A[k]['v'],C[k]['v'])
print('levels: chest max now %.4f, calf widest now %.3f, thigh widest now %.3f'%(C['chest_max_scan']['y'],C['calf_widest_scan']['y'],C['thigh_widest_scan']['y']))
d=np.linalg.norm(Q-B.P,axis=1)
print('disp mm: max %.2f mean %.2f  >1mm %d'%(d.max()*1000,d.mean()*1000,(d>0.001).sum()))
# degenerate / flipped triangles
def areas(P):
    t=P[B.I]; a=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/2
    return a
a0=areas(B.P); a1=areas(Q)
print('min tri area mm2 before %.4f after %.4f ; tris shrinking >60%%: %d'%(a0.min()*1e6,a1.min()*1e6,(a1<a0*0.4).sum()))
n0=np.cross(B.P[B.I[:,1]]-B.P[B.I[:,0]],B.P[B.I[:,2]]-B.P[B.I[:,0]])
n1=np.cross(Q[B.I[:,1]]-Q[B.I[:,0]],Q[B.I[:,2]]-Q[B.I[:,0]])
flip=(np.einsum('ij,ij->i',n0,n1)<0).sum()
print('triangles with flipped orientation:',int(flip))
