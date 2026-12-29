import numpy as np
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)

class Fields:
    def __init__(self,B,aux):
        self.B=B; self.aux=aux
    def win(self,y0,h,y): return ss(y0-h,y0,y)*(1-ss(y0,y0+h,y))
    def chest_depth(self,A,p):
        y=p[:,1]; z=p[:,2]; x=np.abs(p[:,0])
        w=self.win(1.2575,0.115,y)*ss(-0.010,0.100,z)*(1-ss(0.120,0.260,x))*(1-ss(0.0,1.0,self.B.armw))
        d=np.zeros_like(p); d[:,2]=-A*w; return d
    def chest_breadth(self,A,p):
        y=p[:,1]; x=p[:,0]
        w=self.win(1.2575,0.115,y)*ss(0.055,0.125,np.abs(x))*(1-np.clip(self.B.armw,0,1))
        d=np.zeros_like(p); d[:,0]=-np.sign(x)*A*w; return d
    def neck(self,A,p):
        y=p[:,1]; c=self.aux['neck_c']
        w=self.win(1.475,0.032,y)
        rad=p[:,[0,2]]-c; n=np.linalg.norm(rad,axis=1); n=np.where(n<1e-6,1.0,n)
        d=np.zeros_like(p); d[:,[0,2]]=-A*(w/n)[:,None]*rad; return d
    def _limb(self,A,p,centers,fac,y0,h):
        y=p[:,1]; d=np.zeros_like(p)
        w=self.win(y0,h,y)*fac
        for side,c in centers.items():
            m=(np.sign(p[:,0])==side)
            rad=p[:,[0,2]]-c; n=np.linalg.norm(rad,axis=1); n=np.where(n<1e-6,1.0,n)
            d[:,[0,2]]+=(A*w*m/n)[:,None]*rad
        return d
    def thigh(self,A,p):
        y=p[:,1]; d=np.zeros_like(p)
        w=ss(0.800,0.873,y)*(1-ss(0.873,0.945,y))*ss(0.0,0.85,self.B.thigh)
        for side,c in self.aux['thigh_c'].items():
            m=(np.sign(p[:,0])==side)
            rad=p[:,[0,2]]-c; n=np.linalg.norm(rad,axis=1); n=np.where(n<1e-6,1.0,n)
            d[:,[0,2]]+=(A*w*m/n)[:,None]*rad
        return d
    def calf(self,A,p):
        return self._limb(A,p,self.aux['calf_c'],ss(0.0,0.85,self.B.calf),self.aux['calf_y'],0.070)
    def headfac(self,p):
        return ss(0.50,0.90,self.B.headw)*ss(1.455,1.520,p[:,1])
    def head_length(self,A,p):
        f=self.headfac(p); d=np.zeros_like(p); d[:,2]=-A*f*(p[:,2]-self.aux['head_zc']); return d
    def head_breadth(self,A,p):
        f=self.headfac(p); d=np.zeros_like(p); d[:,0]=-A*f*p[:,0]; return d
    def head_height(self,A,p):
        f=self.headfac(p); d=np.zeros_like(p); d[:,1]=-A*f*(p[:,1]-self.aux['head_anchor_y']); return d
    def arm_long(self,A,p):
        d=np.zeros_like(p)
        for side,(org,u,t_rad,warr) in self.aux['arms'].items():
            m=(np.sign(p[:,0])==side)
            t=(p-org)@u
            ramp=ss(0.20,0.33,t)*(1-ss(t_rad+0.005,t_rad+0.095,t))
            d-=(A*ramp*ss(0.0,1.0,warr)*m)[:,None]*u[None,:]
        return d
