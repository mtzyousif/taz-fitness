import numpy as np, re, json
from load import load, acc_arr

def sanitize(n):
    if n is None: return ''
    return re.sub(r'[\[\]\.:/]', '', n).replace(' ', '_')

class Body:
    def __init__(self, path='/workspace/taz-fitness/public/anatomy/body.fitted.glb'):
        self.path=path
        b,j,bin0=load(path)
        self.glb=b; self.j=j; self.bin=bin0
        self.P=acc_arr(j,bin0,0).astype(np.float64)
        self.N=acc_arr(j,bin0,1).astype(np.float64)
        self.I=acc_arr(j,bin0,5).reshape(-1,3).astype(np.int64)
        self.J=acc_arr(j,bin0,3).astype(np.int64); self.W=acc_arr(j,bin0,4).astype(np.float64)
        self.jointnames=[sanitize(j['nodes'][n].get('name')) for n in j['skins'][0]['joints']]
        self.node_world()
        self.masks()
    # ---- node world transforms (TRS hierarchy) ----
    def node_world(self):
        j=self.j; nodes=j['nodes']
        parent={}
        for i,n in enumerate(nodes):
            for c in n.get('children',[]): parent[c]=i
        cache={}
        def mat(i):
            if i in cache: return cache[i]
            n=nodes[i]
            if 'matrix' in n:
                m=np.array(n['matrix'],dtype=np.float64).reshape(4,4).T
            else:
                t=np.array(n.get('translation',[0,0,0]),dtype=np.float64)
                q=np.array(n.get('rotation',[0,0,0,1]),dtype=np.float64)
                s=np.array(n.get('scale',[1,1,1]),dtype=np.float64)
                x,y,z,w=q
                R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                            [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                            [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
                m=np.eye(4); m[:3,:3]=R*s[None,:]; m[:3,3]=t
            if i in parent: m=mat(parent[i])@m
            cache[i]=m; return m
        self.world={self.jointnames[k]:mat(n) for k,n in enumerate(j['skins'][0]['joints'])}
        self.node_mat={i:mat(i) for i in range(len(nodes))}
    def bone(self,name): return self.world[name][:3,3].copy()
    # ---- weights ----
    def masks(self):
        W=self.W; J=self.J
        arm_re=re.compile(r'arm|radius|ulna|hand|carpal|finger|thumb|metacarpal',re.I)
        isarm=np.array([bool(arm_re.search(self.jointnames[jj])) for jj in range(len(self.jointnames))])
        armw=np.zeros(len(W))
        for k in range(4): armw+=np.where(isarm[J[:,k]],W[:,k],0.0)
        def wt(name):
            out=np.zeros(len(W))
            idx=[i for i,n in enumerate(self.jointnames) if n==name]
            if not idx: return out
            for k in range(4): out+=np.where(np.isin(J[:,k],idx),W[:,k],0.0)
            return out
        self.armw=armw; self.wt=wt
        self.armL=wt('LeftArm')+wt('LeftForeArm')+wt('Radiusl')+wt('Ulnal')+wt('LeftHand')
        self.armR=wt('RightArm')+wt('RightForeArm')+wt('Radiusr')+wt('Ulnar')+wt('RightHand')
        self.torso=armw<1e-8
        self.thigh=wt('RightUpLeg')+wt('RHipJoint')
        self.calf=wt('Tibiar')
        self.headw=wt('Head')+wt('Mandible')

def hull2(pts):
    pts=np.unique(np.round(np.asarray(pts,dtype=np.float64),8),axis=0)
    if len(pts)<3: return pts
    pts=pts[np.lexsort((pts[:,1],pts[:,0]))]
    def cr(o,a,b): return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    lo=[]
    for p in pts:
        while len(lo)>=2 and cr(lo[-2],lo[-1],p)<=1e-12: lo.pop()
        lo.append(p)
    hi=[]
    for p in pts[::-1]:
        while len(hi)>=2 and cr(hi[-2],hi[-1],p)<=1e-12: hi.pop()
        hi.append(p)
    return np.array(lo[:-1]+hi[:-1])

def sec(P,I,y,mask,region=None):
    tids=np.all(mask[I],axis=1); tri=P[I[tids]]
    if region is not None:
        tri=tri[np.all(region[I[tids]],axis=1)]
    if len(tri)==0: return None
    lo=tri[:,:,1].min(axis=1); hi=tri[:,:,1].max(axis=1)
    tri=tri[(lo<=y+1e-10)&(hi>=y-1e-10)]
    pts=[]
    for t in tri:
        out=[]
        for k in range(3):
            a,b=t[k],t[(k+1)%3]; ya,yb=a[1],b[1]
            if abs(ya-y)<1e-10: out.append(a[[0,2]])
            if (ya<y<yb) or (yb<y<ya): out.append((a+(b-a)*(y-ya)/(yb-ya))[[0,2]])
        if len(out)>=2: pts+=out
    if not pts: return None
    h=hull2(pts)
    if len(h)<3: return None
    d=np.roll(h,-1,axis=0)-h
    per=float(np.linalg.norm(d,axis=1).sum())
    return dict(girth=per, breadth=float(h[:,0].max()-h[:,0].min()), depth=float(h[:,1].max()-h[:,1].min()),
                hull=h, xmin=h[h[:,0].argmin()], xmax=h[h[:,0].argmax()], zmin=h[h[:,1].argmin()], zmax=h[h[:,1].argmax()])
