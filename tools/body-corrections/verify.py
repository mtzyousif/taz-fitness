import numpy as np, json, struct, hashlib
from load import load, acc_arr
NEW='/workspace/taz-fitness/public/anatomy/body.fitted.glb'; ORIG='/workspace/work/orig.glb'
def parts(p):
    b,j,bin0=load(p); off=12; ch=[]
    while off<len(b):
        cl,ct=struct.unpack_from('<II',b,off); ch.append((ct,off+8,cl)); off+=8+cl
    return b,j,bin0,b[ch[0][1]:ch[0][1]+ch[0][2]]
bo,jo,bino,jso=parts(ORIG); bn,jn,binn,jsn=parts(NEW)
def sha(x): return hashlib.sha256(x).hexdigest()[:16]
print('bytes',len(bo),len(bn),'| file identical:',bo==bn)
print('json chunk identical:',jso==jsn,'len',len(jso),len(jsn))
print('bin identical:',bino==binn,'len',len(bino),len(binn))
for k,bv in enumerate(jo['bufferViews']):
    s=slice(bv['byteOffset'],bv['byteOffset']+bv['byteLength'])
    a=sha(bino[s]); b=sha(binn[s])
    print('bufferView %d %-9s %s %s %s'%(k,['POSITION','NORMAL','TEXCOORD','JOINTS','WEIGHTS','indices','IBM'][k],a,b,'SAME' if a==b else 'CHANGED'))
print('accessors same except 0:', all(jo['accessors'][k]==jn['accessors'][k] for k in range(1,7)))
d0={k:v for k,v in jo['accessors'][0].items() if k not in ('min','max')}
d1={k:v for k,v in jn['accessors'][0].items() if k not in ('min','max')}
print('accessor 0 identical except min/max:',d0==d1,'| count',jn['accessors'][0]['count'])
print('mesh/skin/nodes identical:',jo['meshes']==jn['meshes'],jo['skins']==jn['skins'],jo['nodes']==jn['nodes'])
print('joints',len(jn['skins'][0]['joints']),'nodes',len(jn['nodes']),'tris',jn['accessors'][5]['count']//3)
# arrays
Po=acc_arr(jo,bino,0); Pn=acc_arr(jn,binn,0); No=acc_arr(jo,bino,1); Nn=acc_arr(jn,binn,1)
print('positions dtype/shape',Pn.dtype,Pn.shape,'changed rows',int((np.abs(Pn-Po).max(1)>0).sum()),'max move mm %.2f'%(np.abs(Pn-Po).max()*1000))
print('normals unit length err max %.2e'%np.abs(np.linalg.norm(Nn,axis=1)-1).max())
print('nan positions',int(np.isnan(Pn).sum()),'nan normals',int(np.isnan(Nn).sum()))
print('joints idx equal',np.array_equal(acc_arr(jo,bino,3),acc_arr(jn,binn,3)),
      'weights equal',np.array_equal(acc_arr(jo,bino,4),acc_arr(jn,binn,4)),
      'indices equal',np.array_equal(acc_arr(jo,bino,5),acc_arr(jn,binn,5)),
      'uv equal',np.array_equal(acc_arr(jo,bino,2),acc_arr(jn,binn,2)),
      'ibm equal',np.array_equal(acc_arr(jo,bino,6),acc_arr(jn,binn,6)))
