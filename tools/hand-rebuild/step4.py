import sys; sys.path.insert(0,'.')
import numpy as np, json, model, handlib, stage
from scipy.spatial import cKDTree

def smoothstep(x): x=np.clip(x,0,1); return x*x*(3-2*x)

def offsets(uu, XY, edges):
    """bbox-centre offset per band, smoothed, plus interpolation function"""
    cs=[];us=[]
    for a,b in edges:
        m=(uu>=a)&(uu<b)
        if m.sum()<4: continue
        xy=XY[m]; cs.append((xy.min(0)+xy.max(0))/2); us.append((a+b)/2)
    cs=np.array(cs); us=np.array(us)
    if len(cs)>=3:
        cs=np.vstack([cs[0],(cs[:-2]+cs[1:-1]+cs[2:])/3,cs[-1]])
    def f(u):
        u=np.asarray(u)
        out=np.empty((len(u),2))
        for k in range(2): out[:,k]=np.interp(u,us,cs[:,k])
        return out
    return f,us,cs

def build(U1=0.087, U0=-0.233, UT0=0.020, path='/workspace/handfit/body.step4.glb', weld=True, verbose=True):
    body=model.Body('/workspace/handfit/body.step1.glb')
    P=body.P.copy(); J=body.J.copy(); W=body.W.copy(); N=body.N.copy()
    info={}
    for side,cfg in (('l',handlib.LEFT),('r',handlib.RIGHT)):
        S='Left' if side=='l' else 'Right'
        el=body.joint_pos(S+'ForeArm'); wr=body.joint_pos(S+'Hand')
        ax=(wr-el); ax/=np.linalg.norm(ax)
        E1=np.cross(ax,np.array([0,1.0,0])); E1/=np.linalg.norm(E1); E2=np.cross(ax,E1)
        arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
        A=np.where(arm)[0]
        u=(P[A]-el)@ax
        perp=lambda X: X-el-np.outer((X-el)@ax,ax)
        XY=np.c_[perp(P[A])@E1,perp(P[A])@E2]*1000
        edges=[(a,a+20) for a in np.arange(-240,180,20)]
        f,us,cs=offsets(u*1000,XY,edges)
        # sleeve rim
        loopsH=handlib.boundary_loops(body.I,hand)
        rim=min(((cKDTree(P[arm]).query(P[l2],k=1)[0].min(),l2) for l2 in loopsH),key=lambda z:z[0])[1]
        o_rim=perp(P[rim]).mean(0)
        rim_off=np.array([o_rim@E1,o_rim@E2])*1000
        # flat-top translation: target(rim_off) - offset at U1
        o1=f(np.array([U1*1000]))[0]
        dcap2=rim_off-o1     # (E1,E2) mm
        dcap=dcap2[0]*E1+dcap2[1]*E2
        umm=u*1000
        w=smoothstep((umm-U0*1000)/(U1*1000-U0*1000))
        v=smoothstep((umm-UT0*1000)/(U1*1000-UT0*1000))
        o=f(umm)                       # (n,2) mm
        tgt=v[:,None]*rim_off[None,:]
        d2=(tgt-o)*w[:,None]           # mm in (E1,E2)
        disp=d2[:,0][:,None]*E1[None,:]+d2[:,1][:,None]*E2[None,:]
        flat=umm>=U1*1000
        disp[flat]=dcap                # rigid distal block
        P[A]=P[A]+disp/1000
        info[side]=dict(n=int(len(A)),nflat=int(flat.sum()),dcap_mm=np.round(dcap*1000,1).tolist(),
                        rim_off_mm=np.round(rim_off,1).tolist(),dmax=float(np.linalg.norm(disp,axis=1).max()),
                        dmean=float(np.linalg.norm(disp,axis=1).mean()))
        if weld:
            jw=body.jidx[S+'Hand']
            a=smoothstep((umm-((U1*1000)-60))/60.0)
            for k,i in enumerate(A):
                ai=a[k]
                if ai<=0: continue
                js=list(J[i]); ws=list(W[i])
                tot=sum(ws[m] for m in range(4) if js[m]==jw)
                neww=ai+(1-ai)*tot
                rest=[(js[m],ws[m]*(1-ai)) for m in range(4) if js[m]!=jw]
                rest=[(j,wv) for j,wv in rest if wv>1e-6]; rest.sort(key=lambda z:-z[1]); rest=rest[:3]
                ssum=sum(wv for j,wv in rest)
                if ssum>0 and neww<1: rest=[(j,wv/ssum*(1-neww)) for j,wv in rest]
                js2=[jw]+[j for j,_ in rest]; ws2=[neww]+[wv for _,wv in rest]
                while len(js2)<4: js2.append(0); ws2.append(0.0)
                J[i]=js2[:4]; W[i]=ws2[:4]
            hv=np.where(hand)[0]
            dmin=cKDTree(P[rim]).query(P[hv],k=1)[0]
            for k,i in enumerate(hv):
                ai=1.0-smoothstep(dmin[k]/0.030)
                if ai<=0: continue
                js=list(J[i]); ws=list(W[i])
                tot=sum(ws[m] for m in range(4) if js[m]==jw)
                neww=ai+(1-ai)*tot
                rest=[(js[m],ws[m]*(1-ai)) for m in range(4) if js[m]!=jw]
                rest=[(j,wv) for j,wv in rest if wv>1e-6]; rest.sort(key=lambda z:-z[1]); rest=rest[:3]
                ssum=sum(wv for j,wv in rest)
                if ssum>0 and neww<1: rest=[(j,wv/ssum*(1-neww)) for j,wv in rest]
                js2=[jw]+[j for j,_ in rest]; ws2=[neww]+[wv for _,wv in rest]
                while len(js2)<4: js2.append(0); ws2.append(0.0)
                J[i]=js2[:4]; W[i]=ws2[:4]
    # normals for moved verts
    moved=np.linalg.norm(P-body.P,axis=1)>1e-9
    if moved.any():
        v0=P[body.I[:,0]]; v1=P[body.I[:,1]]; v2=P[body.I[:,2]]
        fn=np.cross(v1-v0,v2-v0); acc=np.zeros_like(P)
        for c in range(3): np.add.at(acc,body.I[:,c],fn)
        ln=np.linalg.norm(acc,axis=1); ln[ln==0]=1
        N[moved]=(acc/ln[:,None])[moved]
    g=json.loads(json.dumps(body.g)); data=[body.G.acc(k) for k in range(len(g['accessors']))]
    data[0]=P; data[1]=N; data[3]=J.astype(np.uint8); data[4]=W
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
    if verbose:
        print("wrote",path,"rest-skin err %.4f mm"%(np.abs(G2.skin_rest()-P).max()*1000))
        for s in info: print("  side",s,info[s])
    return path

if __name__=='__main__':
    build(path='/workspace/handfit/body.step4.glb')
