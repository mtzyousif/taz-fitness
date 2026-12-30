"""Are the seam normals on the tagged export continuous, and where do they break?"""
import sys,json,struct,numpy as np
path=sys.argv[1]
d=open(path,'rb').read()
jl=struct.unpack('<I',d[12:16])[0]
J=json.loads(d[20:20+jl]); bin_off=20+jl+8
CT={5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=J['accessors'][i]; bv=J['bufferViews'][a['bufferView']]
    fmt,sz=CT[a['componentType']]; n=NC[a['type']]
    off=bin_off+bv.get('byteOffset',0)+a.get('byteOffset',0)
    stride=bv.get('byteStride',sz*n)
    out=np.zeros((a['count'],n),dtype=np.float64 if fmt=='f' else np.int64)
    for k in range(a['count']):
        out[k]=struct.unpack_from('<'+fmt*n,d,off+k*stride)
    return out
pos=[];nrm=[];grp=[]
for ni,node in enumerate(J['nodes']):
    if 'mesh' not in node: continue
    m=J['meshes'][node['mesh']]
    g=node.get('extras',{}).get('member') or node.get('name')
    for pi,prim in enumerate(m['primitives']):
        a=prim['attributes']
        if 'NORMAL' not in a: continue
        pos.append(acc(a['POSITION'])); nrm.append(acc(a['NORMAL']))
        grp+= [g]*len(pos[-1])
P=np.vstack(pos); N=np.vstack(nrm); G=np.array(grp)
key=np.round(P,5)
uniq,inv,cnt=np.unique(key,axis=0,return_inverse=True,return_counts=True)
print(f"vertices {len(P)}  unique positions {len(uniq)}  duplicated positions {int((cnt>1).sum())}")
dupmask=cnt[inv]>1
worst=(0,None,None); pairs=0; bad=0
bygroup={}
for u in np.where(cnt>1)[0]:
    idx=np.where(inv==u)[0]
    for i in range(len(idx)):
        for k in range(i+1,len(idx)):
            c=float(np.clip(N[idx[i]]@N[idx[k]],-1,1)); ang=np.degrees(np.arccos(c))
            pairs+=1
            if ang>5:
                bad+=1
                kk=("SAME:"+str(G[idx[i]])) if G[idx[i]]==G[idx[k]] else tuple(sorted((str(G[idx[i]]),str(G[idx[k]]))))
                bygroup[kk]=max(bygroup.get(kk,0),ang)
                if ang>worst[0]: worst=(ang,kk,idx[i])
print(f"duplicate-pairs compared {pairs}  disagreeing >5 deg {bad}  worst {worst[0]:.1f} deg between {worst[1]}")
for kk,v in sorted(bygroup.items(),key=lambda x:-x[1])[:12]: print(f"   {kk[0]} | {kk[1]}: {v:.1f} deg")
# single-vertex normals disagreeing is impossible by construction, so report the reverse check:
print("all disagreeing pairs are duplicate positions:", bad<=pairs)
