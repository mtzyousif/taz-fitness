import sys; sys.path.insert(0,'.')
import numpy as np, json, os
from glbio import GLB, save_glb

BODY = '/workspace/taz-fitness/public/anatomy/body.fitted.glb'
CLIPS = '/workspace/taz-fitness/public/anatomy/clips'

def comps_of(I, n):
    par=np.arange(n)
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    def union(a,b):
        ra,rb=find(a),find(b)
        if ra!=rb: par[ra]=rb
    for t in I: union(t[0],t[1]); union(t[1],t[2])
    roots=np.array([find(i) for i in range(n)])
    uniq,inv=np.unique(roots,return_inverse=True)
    return inv

class Body:
    def __init__(self, path=BODY):
        self.G=GLB(path); g=self.G.g; self.g=g
        prim=g['meshes'][0]['primitives'][0]; self.prim=prim; A=prim['attributes']
        self.P=self.G.acc(A['POSITION']); self.N=self.G.acc(A['NORMAL'])
        self.J=self.G.acc(A['JOINTS_0']).astype(int); self.W=self.G.acc(A['WEIGHTS_0'])
        self.I=self.G.acc(prim['indices']).astype(int).ravel().reshape(-1,3)
        self.n=len(self.P)
        self.skin=g['skins'][0]
        self.joint_nodes=np.array(self.skin['joints'])
        self.IBM=self.G.acc(self.skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        self.names=[x.get('name','') for x in g['nodes']]
        self.node_of={nm:i for i,nm in enumerate(self.names)}
        self.jn=[self.names[j] for j in self.joint_nodes]
        self.comp=comps_of(self.I,self.n)
        self.restW,self.parent=self.G.world_matrices()
        self.jpos=np.array([self.restW[j][:3,3] for j in self.joint_nodes])
        self.jidx={nm:k for k,nm in enumerate(self.jn)}
    def joint_pos(self,nm):
        return self.jpos[self.jidx[nm]]
    def skin_rest(self):
        """verify skinning reproduces P at rest"""
        M=self.restW
        out=np.zeros_like(self.P)
        for k in range(4):
            Mi=np.array([M[self.joint_nodes[j]] for j in range(len(self.joint_nodes))])
        A=np.einsum('nij,nj->ni', np.tile(np.eye(4),(self.n,1,1)), np.c_[self.P,np.ones(self.n)])
        acc=np.zeros((self.n,4))
        for k in range(4):
            jn=self.J[:,k]; w=self.W[:,k]
            T=np.array([ (M[self.joint_nodes[j]] @ self.IBM[j]) for j in jn ])  # n,4,4
            acc += w[:,None]*np.einsum('nij,nj->ni', T, np.c_[self.P,np.ones(self.n)])
        return acc[:,:3]

def node_trs(node):
    T=np.array(node.get('translation',[0,0,0]),float)
    R=np.array(node.get('rotation',[0,0,0,1]),float)
    S=np.array(node.get('scale',[1,1,1]),float)
    return T,R,S

def trs_matrix(T,R,S):
    x,y,z,w=R
    rot=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                  [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                  [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M=np.eye(4); M[:3,:3]=rot@np.diag(S); M[:3,3]=T
    return M

def sanitize(nm): return nm.replace(' ','_').replace('.','')

class Clip:
    def __init__(self, slug):
        self.slug=slug
        self.G=GLB(os.path.join(CLIPS,slug+'.glb')); g=self.G.g
        self.channels=[]  # (node_name, path, times, values, interp)
        anim=g['animations'][0]
        names=[x.get('name','') for x in g['nodes']]
        self.duration=0.0
        for ch in anim['channels']:
            s=anim['samplers'][ch['sampler']]
            nm=names[ch['target']['node']]; path=ch['target']['path']
            t=self.G.acc(s['input']).ravel(); v=self.G.acc(s['output'])
            t=np.nan_to_num(t,nan=0.0)
            order=np.argsort(t); t=t[order]; v=v[order]
            self.duration=max(self.duration,float(t.max()) if len(t) else 0.0)
            self.channels.append((nm,path,t,v,s.get('interpolation','LINEAR')))
        self.fps=30.0
        self.nframes=int(round(self.duration*self.fps))+1

    def sample(self, t):
        """return dict node_name -> (T,R,S) partial overrides"""
        out={}
        for nm,path,times,vals,interp in self.channels:
            if len(times)==0: continue
            if t<=times[0]: v=vals[0]
            elif t>=times[-1]: v=vals[-1]
            else:
                i=np.searchsorted(times,t)-1
                t0,t1=times[i],times[i+1]
                f=0.0 if t1<=t0 else (t-t0)/(t1-t0)
                if interp=='STEP': v=vals[i]
                elif interp=='CUBICSPLINE':
                    # values layout: in-tangent, value, out-tangent per key
                    v0=vals[3*i+1]; v1=vals[3*(i+1)+1]
                    m0=vals[3*i+2]*(t1-t0); m1=vals[3*(i+1)]*(t1-t0)
                    h00=2*f**3-3*f**2+1; h10=f**3-2*f**2+f; h01=-2*f**3+3*f**2; h11=f**3-f**2
                    v=h00*v0+h10*m0+h01*v1+h11*m1
                else:
                    v=vals[i]*(1-f)+vals[i+1]*f
            out.setdefault(nm,{})[path]=v
        return out

def apply_overrides(body, overrides):
    """build local matrices for every node with clip overrides applied by name"""
    local={}
    for i,node in enumerate(body.g['nodes']):
        T,R,S=node_trs(node)
        nm=body.names[i]
        if nm in overrides:
            o=overrides[nm]
            if 'translation' in o: T=np.array(o['translation'],float)[:3]
            if 'rotation' in o:
                q=np.array(o['rotation'],float)[:4]; q=q/np.linalg.norm(q); R=q
            if 'scale' in o: S=np.array(o['scale'],float)[:3]
        local[i]=trs_matrix(T,R,S)
    return local

def world_from_local(body, local):
    W={}
    order=np.argsort([len([1]) for _ in range(1)])  # noop
    def calc(i):
        if i in W: return W[i]
        p=body.parent.get(i)
        W[i]=(calc(p)@local[i]) if p is not None else local[i]
        return W[i]
    for i in range(len(body.g['nodes'])): calc(i)
    return W
