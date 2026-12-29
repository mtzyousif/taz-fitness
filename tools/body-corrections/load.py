import json,struct,numpy as np
GLB='/workspace/taz-fitness/public/anatomy/body.fitted.glb'
def load(p=GLB):
    b=open(p,'rb').read()
    off=12; ch=[]
    while off<len(b):
        cl,ct=struct.unpack_from('<II',b,off); ch.append((ct,off+8,cl)); off+=8+cl
    j=json.loads(b[ch[0][1]:ch[0][1]+ch[0][2]].decode())
    bin0=b[ch[1][1]:ch[1][1]+ch[1][2]]
    return b,j,bin0
def acc_arr(j,bin0,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    ct=a['componentType']; dt={5126:np.float32,5121:np.uint8,5123:np.uint16,5125:np.uint32,5122:np.int16,5120:np.int8}[ct]
    ncomp={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    start=bv['byteOffset']+a.get('byteOffset',0)
    arr=np.frombuffer(bin0,dtype=dt,count=a['count']*ncomp,offset=start)
    if a.get('normalized'):
        mx={np.int16:32767.0,np.int8:127.0,np.uint8:255.0,np.uint16:65535.0}.get(dt)
        if mx: arr=arr.astype(np.float64)/mx
    return arr.reshape(a['count'],ncomp) if ncomp>1 else arr
