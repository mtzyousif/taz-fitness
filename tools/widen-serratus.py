import json, struct, collections, sys
BIN='/downloads/shell-muscles-23201fe1.bin'; LAY='/downloads/shell-layers-e55b1ee1.json'; GLB='/downloads/body.fitted-2adf0b8a.glb'
OUT='/workspace/work/render/model/shell-muscles-serratus.bin'
L=json.load(open(LAY))['layers']; SER=L.index('serratus')+1
b=bytearray(open(BIN,'rb').read()); n=len(b)//6
buf=open(GLB,'rb').read(); off=12; j=None; binc=None
while off<len(buf):
    ln=struct.unpack('<I',buf[off:off+4])[0]; t=struct.unpack('<I',buf[off+4:off+8])[0]
    if t==0x4E4F534A: j=json.loads(buf[off+8:off+8+ln].decode())
    if t==0x004E4942: binc=buf[off+8:off+8+ln]
    off+=8+ln
def read(ai):
    a=j['accessors'][ai]; bv=j['bufferViews'][a['bufferView']]
    st=bv.get('byteOffset',0)+a.get('byteOffset',0)
    c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; f={5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
    return list(struct.unpack_from('<'+f*(a['count']*c), binc, st))
prim=j['meshes'][0]['primitives'][0]
P=read(prim['attributes']['POSITION']); IDX=read(prim['indices'])
jn=j['skins'][0]['joints']; names=[j['nodes'][x].get('name','') for x in jn]
SI=read(prim['attributes']['JOINTS_0']); SW=read(prim['attributes']['WEIGHTS_0'])
def dom(i):
    bi,bw=-1,-1.0
    for k in range(4):
        if SW[i*4+k]>bw: bw=SW[i*4+k]; bi=SI[i*4+k]
    return names[bi] if 0<=bi<len(names) else ''
adj=collections.defaultdict(set)
for t in range(0,len(IDX),3):
    a,c,d=IDX[t],IDX[t+1],IDX[t+2]
    adj[a].update((c,d)); adj[c].update((a,d)); adj[d].update((a,c))
def layer_of(bufb,i):
    ids=[bufb[i*6],bufb[i*6+1],bufb[i*6+2]]; w=[bufb[i*6+3],bufb[i*6+4],bufb[i*6+5]]
    k=max(range(3),key=lambda q:w[q]); lid=ids[k]
    return L[lid-1] if 0<lid<=len(L) else None
ser0=[i for i in range(n) if layer_of(b,i)=='serratus']
# grow along the ribs, inward, 3 rings, never past |x| 0.150, only rib-dominant vertices
ring=set(ser0)
for _ in range(3):
    nxt=set(ring)
    for i in list(ring): nxt.update(adj[i])
    ring=nxt
OUTER=max(abs(P[i*3]) for i in ser0)  # the shipped patch's own outer edge, untouched
new=[]
for i in ring-set(ser0):
    x,y,z=P[i*3],P[i*3+1],P[i*3+2]
    if not(abs(x)<=0.150 and 1.14<=y<=1.30 and z>=-0.02): continue
    if not dom(i).startswith('Rib'): continue
    if layer_of(b,i) not in (None,'chest','obliques'): continue
    new.append(i)
new=sorted(set(new))
for i in new:
    b[i*6]=0; b[i*6+1]=0; b[i*6+2]=SER; b[i*6+3]=0; b[i*6+4]=0; b[i*6+5]=255
open(OUT,'wb').write(bytes(b))

# --- validation of the whole bin, not just the serratus vertices
errs=[]
if len(b)!=len(open(BIN,'rb').read()): errs.append('length changed')
for i in range(n):
    ids=[b[i*6],b[i*6+1],b[i*6+2]]; w=[b[i*6+3],b[i*6+4],b[i*6+5]]
    s=sum(w)
    if s not in (0,255): errs.append('vert %d weight sum %d'%(i,s)); break
    nz=[x for x in ids if x!=0]
    if len(nz)!=len(set(nz)): errs.append('vert %d duplicate layer %s'%(i,nz)); break
    if any(x>len(L) for x in ids): errs.append('vert %d layer id out of range'%i); break
    if s==0 and any(x!=0 for x in ids): errs.append('vert %d id set but weight 0'%i); break
    if s==255 and 0 in ids and ids.index(0) < 3 and any(w[k]>0 and ids[k]==0 for k in range(3)): errs.append('vert %d weight on empty slot'%i); break
before=collections.Counter(layer_of(open(BIN,'rb').read(),i) for i in range(n))
after=collections.Counter(layer_of(b,i) for i in range(n))
diff={k:(before.get(k,0),after.get(k,0)) for k in set(before)|set(after) if before.get(k,0)!=after.get(k,0)}
xs=[abs(P[i*3]) for i in new]; ys=[P[i*3+1] for i in new]
print('shipped serratus', len(ser0), '-> widened', after['serratus'], ' added', len(new))
print('added verts |x| %.3f-%.3f  y %.3f-%.3f  (shipped outer edge |x| max %.3f)'%(min(xs),max(xs),min(ys),max(ys),OUTER))
print('per-layer counts that changed:', diff)
print('validation:', 'PASS' if not errs else errs[:3])
print('wrote', OUT, len(b), 'bytes')
