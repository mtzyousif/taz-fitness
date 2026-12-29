import numpy as np, json
from geom import Body, acc_arr
import render_ref as RR

def quat_mat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                     [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                     [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])

class Rig:
    def __init__(self,path):
        self.B=Body(path); B=self.B; j=B.j
        self.parent={}
        for i,n in enumerate(j['nodes']):
            for c in n.get('children',[]): self.parent[c]=i
        self.local=[]
        for n in j['nodes']:
            if 'matrix' in n:
                m=np.array(n['matrix'],float).reshape(4,4).T
            else:
                t=np.array(n.get('translation',[0,0,0]),float)
                q=np.array(n.get('rotation',[0,0,0,1]),float)
                s=np.array(n.get('scale',[1,1,1]),float)
                m=np.eye(4); m[:3,:3]=quat_mat(q)*s[None,:]; m[:3,3]=t
            self.local.append(m)
        self.W=self.world()
        self.IBM=acc_arr(j,B.bin,6).astype(float).reshape(-1,4,4).transpose(0,2,1)
        self.joints=j['skins'][0]['joints']
        self.jname=[B.jointnames[k] for k in range(len(self.joints))]
    def world(self):
        W=[None]*len(self.local)
        def get(i):
            if W[i] is None:
                W[i]=get(self.parent[i])@self.local[i] if i in self.parent else self.local[i]
            return W[i]
        for i in range(len(self.local)): get(i)
        return W
    def subtree(self,i):
        out=[i]
        for c,p in self.parent.items():
            if p==i: out+=self.subtree(c)
        return out
    def node(self,name):
        for i,n in enumerate(self.B.j['nodes']):
            if n.get('name')==name: return i
        return self.joints[self.jname.index(name)]
    def delta(self,name,axis,deg,joint_override=None):
        jnode=self.node(name)
        j=self.W[jnode][:3,3]
        a=np.array(axis,float); a/=np.linalg.norm(a)
        th=np.radians(deg); c,s=np.cos(th),np.sin(th); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
        R=np.eye(3)+s*K+(1-c)*(K@K)
        D=np.eye(4); D[:3,:3]=R; D[:3,3]=j-R@j
        for n in self.subtree(jnode): self.W[n]=D@self.W[n]
    def skin(self,P,N):
        B=self.B; out=np.zeros_like(P); outn=np.zeros_like(N)
        S=[self.W[self.joints[k]]@self.IBM[k] for k in range(len(self.joints))]
        for v in range(len(P)):
            p=np.append(P[v],1.0); n=N[v]; acc=np.zeros(4); accn=np.zeros(3)
            for k in range(4):
                w=B.W[v,k]
                if w<1e-6: continue
                j=int(B.J[v,k]); M=S[j]
                acc+=w*(M@p); accn+=w*(np.linalg.inv(M[:3,:3]).T@n)
            out[v]=acc[:3]/acc[3] if acc[3]!=0 else P[v]
            ln=np.linalg.norm(accn); outn[v]=accn/ln if ln>1e-12 else n
        return out,outn
if __name__=='__main__':
    import sys
    r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    # rest check
    P,N=r.skin(r.B.P,r.B.N)
    print('rest skin max dev mm %.4f'%(np.abs(P-r.B.P).max()*1000))
