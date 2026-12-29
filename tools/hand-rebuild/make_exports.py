import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, build_variants, stage, json, os

def export_full(body,path,P,J,W):
    g=json.loads(json.dumps(body.g)); data=[]
    for k in range(len(g['accessors'])): data.append(body.G.acc(k))
    data[0]=np.asarray(P,float); data[3]=np.asarray(J,np.uint8); data[4]=np.asarray(W,float)
    buf=bytearray(); views=[]
    for k,a in enumerate(g['accessors']):
        arr=np.asarray(data[k])
        if a['componentType']==5126: raw=arr.astype('<f4').tobytes()
        elif a['componentType']==5121: raw=arr.astype(np.uint8).tobytes()
        elif a['componentType']==5123: raw=arr.astype('<u2').tobytes()
        elif a['componentType']==5125: raw=arr.astype('<u4').tobytes()
        while len(buf)%4: buf+=b'\x00'
        off=len(buf); buf+=raw
        v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        tgt=g['bufferViews'][a['bufferView']].get('target')
        if tgt is not None: v['target']=tgt
        views.append(v); a['bufferView']=k; a['byteOffset']=0
    g['bufferViews']=views; g['buffers']=[{'byteLength':len(buf)}]
    stage.save_glb(path,g,buf); return path

if __name__=='__main__':
    for side in ('l','r'):
        body,out,info=build_variants.build(side)
        for k in ('A','B'):
            P,J,W=out[k]
            path='/workspace/handfit/body.fit%s.%s.glb'%(k,side)
            export_full(body,path,P,J,W)
            G2=model.Body(path)
            print('%s %s: verts %d maxjoint %d rest-skin err %.4f mm size %.1f KB'%(side,k,len(P),G2.J.max(),np.abs(G2.skin_rest()-P).max()*1000,os.path.getsize(path)/1024))
    body=model.Body()
    for k in ('A','B'):
        P=body.P.copy(); J=body.J.copy(); W=body.W.copy()
        for side in ('l','r'):
            b2,out2,info2=build_variants.build(side); idx=info2['L']['idx']
            P[idx]=out2[k][0][idx]; J[idx]=out2[k][1][idx]; W[idx]=out2[k][2][idx]
        path='/workspace/handfit/body.fit%s.glb'%k
        export_full(body,path,P,J,W)
        G2=model.Body(path)
        print('combined %s: rest-skin err %.4f mm size %.1f KB'%(k,np.abs(G2.skin_rest()-P).max()*1000,os.path.getsize(path)/1024))
