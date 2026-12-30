import numpy as np, struct, json, sys
def load(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); bo=20+jl+8
    CT={5126:np.float32,5123:np.uint16,5125:np.uint32}
    NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
        return np.frombuffer(b,dtype=CT[a['componentType']],count=a['count']*NC[a['type']],offset=bo+bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],NC[a['type']]) if NC[a['type']]>1 else np.frombuffer(b,dtype=CT[a['componentType']],count=a['count'],offset=bo+bv.get('byteOffset',0)+a.get('byteOffset',0))
    pr=j['meshes'][0]['primitives'][0]
    return acc(pr['attributes']['POSITION']).astype(np.float64), acc(pr['indices']).astype(np.int64).reshape(-1,3)
P6,I6=load("out/anny_body_v6_skinned.glb"); P7,I7=load("out/anny_body_v7_skinned.glb")
print("verts",len(P6),"->",len(P7),"tris",len(I6),"->",len(I7))
print("original vertices unchanged: max move %.6f mm"%(np.abs(P6-P7[:len(P6)]).max()*1000))
def area(P,I):
    a=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]])
    return 0.5*np.linalg.norm(a,axis=1).sum()
print("surface area m2: %.6f -> %.6f  (difference %.3e)"%(area(P6,I6),area(P7,I7),area(P7,I7)-area(P6,I6)))
# every new vertex must lie on an original edge (distance to nearest original triangle plane ~0)
from scipy.spatial import cKDTree
cen6=P6[I6].mean(1); t=cKDTree(cen6)
new=P7[len(P6):]
d,_=t.query(new,k=1)
print("new vertices: %d, nearest original triangle centroid max %.1f mm"%(len(new),d.max()*1000))
