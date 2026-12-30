import numpy as np, struct, json, sys
from PIL import Image, ImageDraw
def load(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); bo=20+jl+8
    CT={5126:np.float32,5123:np.uint16,5125:np.uint32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
        v=np.frombuffer(b,dtype=CT[a['componentType']],count=a['count']*NC[a['type']],offset=bo+bv.get('byteOffset',0)+a.get('byteOffset',0))
        return v.reshape(a['count'],NC[a['type']]) if NC[a['type']]>1 else v
    pr=j['meshes'][0]['primitives'][0]
    return acc(pr['attributes']['POSITION']).astype(np.float64), acc(pr['attributes']['NORMAL']).astype(np.float64), acc(pr['indices']).astype(np.int64).reshape(-1,3)
def shot(P,N,I,back,size=320):
    P=P.copy(); N=N.copy()
    if back: P[:,0]=-P[:,0]; N[:,0]=-N[:,0]
    h=P[:,1].max(); u=(P[:,0]-0)/ (h*1.05) *size + size/2; v=size-(P[:,1]/ (h*1.05))*size
    img=Image.new('RGB',(size,size),(250,250,250)); dr=ImageDraw.Draw(img)
    Lt=np.array([-0.35,0.45,0.82]); Lt/=np.linalg.norm(Lt)
    sh=0.28+0.72*np.clip(N[I].mean(1)@Lt,0,1)
    order=np.argsort(P[I][:,:,2].mean(1))
    for t in order:
        a=sh[t]; col=tuple(int(255*c) for c in (0.82*a+0.10,0.73*a+0.10,0.69*a+0.10))
        dr.polygon([(u[I[t,0]],v[I[t,0]]),(u[I[t,1]],v[I[t,1]]),(u[I[t,2]],v[I[t,2]])],fill=col)
    return img
P,N,I=load(sys.argv[1]); a=shot(P,N,I,False); b=shot(P,N,I,True)
out=Image.new('RGB',(640,320),(255,255,255)); out.paste(a,(0,0)); out.paste(b,(320,0)); out.save(sys.argv[2])
print("saved",sys.argv[2])
