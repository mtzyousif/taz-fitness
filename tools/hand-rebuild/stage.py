import sys; sys.path.insert(0,'.')
import numpy as np, json, struct
from scipy.spatial import cKDTree
import model, handlib, handlib2, lm3, fit5
from glbio import save_glb

COMP={5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}

def bone_segments(body,cfg):
    bf=lm3.bone_frame(body,cfg); ch=fit5.chains(bf)
    segs={}
    for d,dd in ch.items():
        js=dd['joints']; names=[n for n in handlib.digit_bone_names(cfg['side'])[d] if n in body.jidx]
        for i,nm in enumerate(names):
            a=js[i]
            if i+1<len(js): b=js[i+1]
            else:
                p=js[i-1]; v=a-p; L=np.linalg.norm(v); b=a+v/L*(L*0.8)
            segs[nm]=(a,b)
    s=cfg['side']
    extra=['LeftHand' if s=='l' else 'RightHand','Proximal carpal bones-Flexion.'+s,'Proximal carpal bones-abduction.'+s,'Distal carpal bones.'+s]
    for nm in extra:
        if nm in body.jidx:
            a=body.joint_pos(nm)
            kids=[n for n in body.jn if body.parent.get(body.node_of[n])==body.node_of[nm]]
            b=body.joint_pos(kids[0]) if kids else a+np.array([0,-0.012,0])
            segs[nm]=(a,b)
    return segs

def seg_dist_one(p,a,b):
    ab=b-a; L2=ab@ab
    t=np.clip(((p-a)@ab)/max(L2,1e-12),0,1)
    return np.linalg.norm(p-(a+t*ab))

def reweight(body,cfg,L,ch,x_hand,sigma=0.018,smooth_iters=3):
    segs=bone_segments(body,cfg); dn=handlib.digit_bone_names(cfg['side']); s=cfg['side']
    wrist='LeftHand' if s=='l' else 'RightHand'
    carpals=['Proximal carpal bones-Flexion.'+s,'Proximal carpal bones-abduction.'+s,'Distal carpal bones.'+s]
    palm_bones=[wrist]+[c for c in carpals if c in segs]+[dn[d][0] for d in ['1','2','3','4','5'] if dn[d][0] in segs]
    sleeve_sel=np.isin(body.comp,[cfg['hand'][-1]])[L['idx']]
    palm_sel=(L['gd']<0.10)&~sleeve_sel
    region=np.zeros(len(L['pts']),int); region[palm_sel]=1
    for k,d in enumerate(['1','2','3','4','5']): region[L['digits'][d]]=2+k
    cand=[]
    for r in region:
        if r==0: cand.append([wrist]+[c for c in carpals if c in segs])
        elif r==1: cand.append(palm_bones)
        else:
            d=['1','2','3','4','5'][r-2]
            cand.append([n for n in dn[d] if n in segs]+[wrist])
    names=list(segs.keys()); index={n:i for i,n in enumerate(names)}
    W=np.zeros((len(L['pts']),len(names)))
    for i,p in enumerate(x_hand):
        for nm in cand[i]:
            a,b=segs[nm]; W[i,index[nm]]=np.exp(-(seg_dist_one(p,a,b)/sigma)**2)
    t=cKDTree(x_hand); dd,ii=t.query(x_hand,k=9)
    for _ in range(smooth_iters):
        W=0.5*W+0.5*W[ii].mean(1)
    J=np.zeros((len(L['pts']),4),int); Wt=np.zeros((len(L['pts']),4))
    for i in range(len(W)):
        o=np.argsort(W[i])[::-1][:4]; v=W[i][o]; ssum=v.sum()
        if ssum<=0: v=np.array([1.0,0,0,0]); o=np.array([index[cand[i][0]],0,0,0])
        else: v=v/ssum
        J[i]=[index[names[k]] for k in o]; Wt[i]=v
    return J,Wt,names,segs

def export(body,path,pos_over=None,joint_over=None,weight_over=None):
    g=json.loads(json.dumps(body.g)); data=[]
    for k,a in enumerate(g['accessors']):
        arr=body.G.acc(k)
        if k==0 and pos_over is not None:
            arr=arr.copy(); arr[pos_over[0]]=pos_over[1]
        if k==3 and joint_over is not None:
            arr=arr.copy(); arr[joint_over[0]]=joint_over[1]
        if k==4 and weight_over is not None:
            arr=arr.copy(); arr[weight_over[0]]=weight_over[1]
        data.append(arr)
    buf=bytearray(); views=[]
    for k,a in enumerate(g['accessors']):
        arr=np.asarray(data[k])
        if a['componentType']==5126: raw=arr.astype('<f4').tobytes()
        elif a['componentType']==5121: raw=arr.astype(np.uint8).tobytes()
        elif a['componentType']==5123: raw=arr.astype('<u2').tobytes()
        elif a['componentType']==5125: raw=arr.astype('<u4').tobytes()
        else: raise ValueError(a['componentType'])
        while len(buf)%4: buf+=b'\x00'
        off=len(buf); buf+=raw
        v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        tgt=g['bufferViews'][a['bufferView']].get('target')
        if tgt is not None: v['target']=tgt
        views.append(v); a['bufferView']=k; a['byteOffset']=0
    g['bufferViews']=views; g['buffers']=[{'byteLength':len(buf)}]
    save_glb(path,g,buf); return path
