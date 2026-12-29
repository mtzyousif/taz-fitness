import sys; sys.path.insert(0,'.')
import numpy as np, json, model, handlib, lm3, stage
from scipy.spatial import cKDTree

SIGMA=0.018; NIT=3; TOPK=4
def seg_dist(P,a,b):
    ab=b-a; L2=ab@ab
    t=np.clip(((P-a)@ab)/max(L2,1e-12),0,1)
    return np.linalg.norm(P-(a+t[:,None]*ab),axis=1)

def build(path='/workspace/handfit/body.step5.glb', verbose=True):
    b=model.Body('/workspace/handfit/body.step4.glb')
    P=b.P.copy(); J=b.J.copy(); W=b.W.copy()
    report={}
    for side,cfg in (('l',handlib.LEFT),('r',handlib.RIGHT)):
        S='Left' if side=='l' else 'Right'
        L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
        # 2<->5 swap by tip matching
        def gap(dm,db): return np.linalg.norm(L['tips'][dm]-bf['tips'][db])
        direct=sum(gap(d,d) for d in ['2','3','4','5']); swap=gap('2','5')+gap('5','2')+gap('3','3')+gap('4','4')
        mapd={d:d for d in ['1','2','3','4','5']}
        if swap<direct: mapd={'2':'5','5':'2','3':'3','4':'4','1':'1'}
        names=handlib.digit_bone_names(side)
        wr=S+'Hand'; jw=b.jidx[wr]
        carp=[f'Proximal carpal bones-Flexion.{side}',f'Proximal carpal bones-abduction.{side}',f'Distal carpal bones.{side}']
        meta=[names[d][0] for d in ['1','2','3','4','5'] if names[d][0] in b.jidx]
        idx=L['idx']   # global vertex ids of the hand region
        pos=L['pts']
        # bone segments (joint a,b) for each candidate name
        segs={}
        for d in ['1','2','3','4','5']:
            ch=names[d]; js=bf['chains'][d]
            for i,nm in enumerate(ch):
                if nm not in b.jidx: continue
                a=js[i]; bb=js[i+1] if i+1<len(js) else js[i]+(js[i]-js[i-1])*0.6
                segs[nm]=(a,bb)
        for nm in [wr]+[c for c in carp if c in b.jidx]+meta:
            if nm in segs: continue
            a=b.joint_pos(nm)
            kids=[n for n in b.jn if b.parent.get(b.node_of[n])==b.node_of[nm]]
            segs[nm]=(a,b.joint_pos(kids[0]) if kids else a+np.array([0,-0.012,0]))
        # candidate sets
        cand=[None]*len(idx)
        for k,gv in enumerate(idx):
            dig=None
            for d in ['1','2','3','4','5']:
                if L['digits'][d][k]: dig=d; break
            if dig is None:
                cand[k]=[wr]+[c for c in carp if c in b.jidx]+meta
            else:
                cand[k]=[n for n in names[mapd[dig]] if n in b.jidx]
        # initial weights
        Wn=np.zeros((len(idx),len(segs)))
        bn=list(segs.keys()); bi={n:i for i,n in enumerate(bn)}
        for k in range(len(idx)):
            p=pos[k]
            for nm in cand[k]:
                a,bb=segs[nm]; d=seg_dist(p[None,:],a,bb)[0]
                Wn[k,bi[nm]]=np.exp(-(d/SIGMA)**2)
        W0=Wn.copy()
        # smooth over the hand region's 9 nearest neighbours, then re-mask
        T=cKDTree(pos); dd,ii=T.query(pos,k=9)
        for it in range(NIT):
            Wn=0.5*Wn+0.5*Wn[ii].mean(1)
            Wn=0.5*Wn+0.5*W0
        for k in range(len(idx)):
            mask=np.zeros(len(bn))
            for nm in cand[k]: mask[bi[nm]]=1
            Wn[k]*=mask
        # thumb untouched
        thumb_mask=np.zeros(len(idx),bool)
        for k in range(len(idx)):
            if L['digits']['1'][k]: thumb_mask[k]=True
        # top-4 + normalise
        Jn=np.zeros((len(idx),4),int); Wt=np.zeros((len(idx),4))
        for k in range(len(idx)):
            if thumb_mask[k]: continue
            row=Wn[k]; o=np.argsort(-row)[:TOPK]
            tot=row[o].sum()
            if tot<=0:
                nm=cand[k][0]; Jn[k]=[b.jidx[nm],0,0,0]; Wt[k]=[1,0,0,0]; continue
            js=[b.jidx[bn[i]] for i in o]; ws=list(row[o]/tot)
            while len(js)<4: js.append(0); ws.append(0.0)
            Jn[k]=js[:4]; Wt[k]=ws[:4]
        sel=~thumb_mask
        J[idx[sel]]=Jn[sel]; W[idx[sel]]=Wt[sel]
        # report
        own={}
        for d in ['1','2','3','4','5']:
            m=L['digits'][d]
            js=[b.jidx[n] for n in names[mapd[d]] if n in b.jidx]
            tot=0.0; o=0.0
            for k in np.where(m)[0]:
                for q in range(4):
                    w=W[idx[k],q]
                    if w>0:
                        tot+=w
                        if J[idx[k],q] in js: o+=w
            own[d]=round(100*o/max(tot,1e-9),1)
        report[side]=dict(digit_map=mapd,own_chain_pct=own,
                          thumb_untouched=int(thumb_mask.sum()),n_hand=len(idx))
    # write
    g=json.loads(json.dumps(b.g)); data=[b.G.acc(k) for k in range(len(g['accessors']))]
    data[3]=J.astype(np.uint8); data[4]=W
    buf=bytearray(); views=[]
    for k,arr in enumerate(data):
        a=g['accessors'][k]; arr=np.asarray(arr)
        if a['componentType']==5126: raw=arr.astype('<f4').tobytes()
        elif a['componentType']==5121: raw=arr.astype(np.uint8).tobytes()
        elif a['componentType']==5123: raw=arr.astype('<u2').tobytes()
        elif a['componentType']==5125: raw=arr.astype('<u4').tobytes()
        while len(buf)%4: buf+=b'\x00'
        off=len(buf); buf+=raw
        vv={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        tg=g['bufferViews'][a['bufferView']].get('target')
        if tg is not None: vv['target']=tg
        views.append(vv); a['bufferView']=k; a['byteOffset']=0
    g['bufferViews']=views; g['buffers']=[{'byteLength':len(buf)}]
    stage.save_glb(path,g,buf)
    G2=model.Body(path)
    err=np.abs(G2.skin_rest()-P).max()*1000
    ws=np.abs(G2.W.sum(1)-1).max()
    if verbose:
        print("wrote",path,"rest-skin err %.5f mm  weight-sum err %.2e"%(err,ws))
        for s in report: print("  side",s,report[s])
    return path,report

if __name__=='__main__':
    build()
