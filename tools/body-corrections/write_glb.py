import numpy as np, json, struct, hashlib, sys
from geom import Body
from fields import Fields
import apply as AP

B=Body('/workspace/work/orig.glb')
APPLIED=json.load(open('applied.json'))
Q=np.load('Q.npy')
F=AP.F
FIELDS={'chest depth':F.chest_depth,'chest breadth':F.chest_breadth,'neck girth':F.neck,
        'thigh girth':F.thigh,'calf girth':F.calf,'head length':F.head_length,
        'head breadth':F.head_breadth,'head height':F.head_height,'upper arm':F.arm_long}
def compose(Pin):
    p=Pin.copy()
    for name,A in APPLIED: p=p+FIELDS[name](A,p)
    return p
def jacobians(Pin,h=1e-4):
    cols=[]
    for k in range(3):
        e=np.zeros(3); e[k]=h
        dp=(compose(Pin+e)-compose(Pin-e))/(2*h)
        cols.append(dp)
    J=np.stack(cols,axis=2)   # J[i,:,k] = dD_k/dx_i ... careful
    return J
# D(p) = compose(p)-p ; dD_k/dx_i = cols[i][:,k]
def normals(Pin,Nin):
    h=1e-4; G=np.zeros((len(Pin),3,3))
    for i in range(3):
        e=np.zeros(3); e[i]=h
        d=(compose(Pin+e)-compose(Pin-e))/(2*h)   # (n,3): dD_k/dx_i for k
        G[:,i,:]=d
    # dcompose/dx: G[:,i,k] = d(compose_k)/dx_i, so A[k,i] = G[:,i,k]
    A=np.transpose(G,(0,2,1))
    det=np.linalg.det(A)
    invT=np.linalg.inv(A).transpose(0,2,1)
    n2=np.einsum('nij,nj->ni',invT,Nin)
    ln=np.linalg.norm(n2,axis=1); ln=np.where(ln<1e-12,1.0,ln)
    n2=n2/ln[:,None]
    return n2,det
if __name__=='__main__':
    Qc=compose(B.P)
    print('compose reproduces Q: max diff mm %.4f'%(np.abs(Qc-Q).max()*1000))
    N2,det=normals(B.P,B.N)
    print('normal flip dot<0:',int((np.einsum('ij,ij->i',N2,B.N)<0).sum()),'det range %.3f..%.3f'%(det.min(),det.max()))
    np.save('N2.npy',N2)
