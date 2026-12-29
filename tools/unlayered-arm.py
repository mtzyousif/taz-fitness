import json, struct, collections
buf = open('/downloads/body.fitted-2adf0b8a.glb', 'rb').read()
off = 12; j = None; binc = None
while off < len(buf):
    ln = struct.unpack('<I', buf[off:off+4])[0]; t = struct.unpack('<I', buf[off+4:off+8])[0]
    if t == 0x4E4F534A: j = json.loads(buf[off+8:off+8+ln].decode())
    if t == 0x004E4942: binc = buf[off+8:off+8+ln]
    off += 8 + ln
def read(ai):
    a = j['accessors'][ai]; bv = j['bufferViews'][a['bufferView']]
    st = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    comps = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    fmt = {5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
    return list(struct.unpack_from('<' + fmt*(a['count']*comps), binc, st))
prim = j['meshes'][0]['primitives'][0]
P = read(prim['attributes']['POSITION']); SI = read(prim['attributes']['JOINTS_0']); SW = read(prim['attributes']['WEIGHTS_0'])
jn = j['skins'][0]['joints']; names = [j['nodes'][x].get('name', '') for x in jn]
b = open('/downloads/shell-muscles-23201fe1.bin', 'rb').read()
L = json.load(open('/downloads/shell-layers-e55b1ee1.json'))['layers']
n = len(b) // 6
cnt = collections.Counter(); pts = []
for i in range(n):
    ids = [b[i*6], b[i*6+1], b[i*6+2]]; w = [b[i*6+3], b[i*6+4], b[i*6+5]]
    k = max(range(3), key=lambda q: w[q]); lid = ids[k]
    sh = None if lid == 0 or lid > len(L) else L[lid-1]
    if sh is not None: continue
    x, y, z = P[i*3], P[i*3+1], P[i*3+2]
    best = -1; bw = -1
    for q in range(4):
        if SW[i*4+q] > bw: bw = SW[i*4+q]; best = SI[i*4+q]
    nm = names[best] if 0 <= best < len(names) else ''
    if nm in ('LeftArm', 'RightArm') and abs(x) > 0.28:
        pts.append((x, y, z)); cnt[nm] += 1
print('unlayered arm-dominant verts with |x|>0.28:', len(pts), dict(cnt))
if pts:
    xs = [abs(p[0]) for p in pts]; ys = [p[1] for p in pts]; zs = [p[2] for p in pts]
    print('  |x| %.3f-%.3f  y %.3f-%.3f  z %.3f-%.3f' % (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
