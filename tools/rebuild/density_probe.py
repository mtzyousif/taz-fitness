import json,struct,sys
import numpy as np
def load(p):
    b=open(p,'rb').read(); off=12; js=None; bin_=None
    while off<len(b):
        ln,ty=struct.unpack_from('<II',b,off); c=b[off+8:off+8+ln]
        if ty==0x4E4F534A: js=json.loads(c)
        elif ty==0x004E4942: bin_=c
        off+=8+ln
    def acc(i):
        a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
        n={'VEC3':3,'SCALAR':1}[a['type']]; ct={5126:('f',4),5125:('I',4),5123:('H',2)}[a['componentType']]
        st=bv.get('byteOffset',0)+a.get('byteOffset',0)
        return np.array([struct.unpack_from('<'+ct[0]*n,bin_,st+k*n*ct[1]) for k in range(a['count'])])
    groups={}
    for node in js['nodes']:
        if 'mesh' not in node: continue
        g=node.get('extras',{}).get('member','mesh')
        P=[];N=[];T=[];base=0
        for pr in js['meshes'][node['mesh']]['primitives']:
            P.append(acc(pr['attributes']['POSITION'])); N.append(acc(pr['attributes']['NORMAL']))
            idx=[x[0] for x in acc(pr['indices'])]
            T+=[(idx[i]+base,idx[i+1]+base,idx[i+2]+base) for i in range(0,len(idx),3)]
            base+=len(P[-1])
        groups[g]=(np.vstack(P),np.vstack(N),np.array(T))
    return groups
def subdivide(P,N,T):
    mid={}
    newP=list(P); newN=list(N)
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k in mid: return mid[k]
        i=len(newP); newP.append((P[a]+P[b])/2); n=(N[a]+N[b]); l=np.linalg.norm(n); newN.append(n/l if l>0 else n)
        mid[k]=i; return i
    out=[]
    for a,b,c in T:
        ab,bc,ca=m(a,b),m(b,c),m(c,a)
        out += [(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)]
    return np.array(newP),np.array(newN),np.array(out)
def write(groups,path):
    js={"asset":{"version":"2.0","generator":"subdivide probe"},
        "scene":0,"scenes":[{"nodes":list(range(len(groups)))}],"nodes":[],"meshes":[],"accessors":[],"bufferViews":[],"buffers":[]}
    blob=bytearray()
    def add(arr,ctype,atype,target=None,minmax=False):
        off=len(blob); data=arr.tobytes(); blob.extend(data)
        while len(blob)%4: blob.append(0)
        bv={"buffer":0,"byteOffset":off,"byteLength":len(data)}
        if target: bv["target"]=target
        js["bufferViews"].append(bv)
        acc={"bufferView":len(js["bufferViews"])-1,"componentType":ctype,"count":int(len(arr)),"type":atype}
        if minmax:
            acc["min"]=[float(x) for x in arr.min(0)]; acc["max"]=[float(x) for x in arr.max(0)]
        js["accessors"].append(acc)
        return len(js["accessors"])-1
    for gi,(g,(P,N,T)) in enumerate(groups.items()):
        pa=add(P.astype(np.float32),5126,"VEC3",34962,True)
        na=add(N.astype(np.float32),5126,"VEC3",34962)
        ia=add(T.astype(np.uint32).reshape(-1),5125,"SCALAR",34963)
        js["meshes"].append({"name":g,"primitives":[{"attributes":{"POSITION":pa,"NORMAL":na},"indices":ia,"mode":4}]})
        js["nodes"].append({"name":g,"mesh":gi,"extras":{"member":g}})
    js["buffers"]=[{"byteLength":len(blob)}]
    jb=json.dumps(js).encode()
    while len(jb)%4: jb+=b" "
    out=bytearray()
    out+=struct.pack('<III',0x46546C67,2,12+8+len(jb)+8+len(blob))
    out+=struct.pack('<II',len(jb),0x4E4F534A)+jb
    out+=struct.pack('<II',len(blob),0x004E4942)+bytes(blob)
    open(path,'wb').write(bytes(out))
if __name__=="__main__":
    src,dst,mode=sys.argv[1],sys.argv[2],sys.argv[3]
    G=load(src)
    if mode!='copy':
        for name in mode.split(','):
            P,N,T=G[name]; G[name]=subdivide(P,N,T); print('subdivided',name,'->',len(G[name][0]),'verts',len(G[name][2]),'tris')
    write(G,dst)
    tot_v=sum(len(v[0]) for v in G.values()); tot_t=sum(len(v[2]) for v in G.values())
    print('wrote',dst,'total',tot_v,'verts',tot_t,'tris')
