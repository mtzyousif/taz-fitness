# Compare the shipped per-vertex layer map with the bone+band map derived here.
# for the five layers both describe, and list where they disagree.
import json, collections, math

BIN = '/downloads/shell-muscles-23201fe1.bin'
LAYERS = '/downloads/shell-layers-e55b1ee1.json'
GLB = '/downloads/body.fitted-2adf0b8a.glb'

L = json.load(open(LAYERS))['layers']
bin_data = open(BIN, 'rb').read()
n = len(bin_data) // 6

# --- geometry and dominant joint of the old body
import struct
buf = open(GLB, 'rb').read()
off = 12
j = None
binchunk = None
while off < len(buf):
    ln = struct.unpack('<I', buf[off:off+4])[0]
    t = struct.unpack('<I', buf[off+4:off+8])[0]
    if t == 0x4E4F534A:
        j = json.loads(buf[off+8:off+8+ln].decode('utf-8'))
    if t == 0x004E4942:
        binchunk = buf[off+8:off+8+ln]
    off += 8 + ln

def read(ai):
    a = j['accessors'][ai]; bv = j['bufferViews'][a['bufferView']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    comps = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    fmt = {5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
    size = struct.calcsize(fmt)
    return list(struct.unpack_from('<' + fmt*(a['count']*comps), binchunk, start))

prim = j['meshes'][0]['primitives'][0]
P = read(prim['attributes']['POSITION'])
SI = read(prim['attributes']['JOINTS_0'])
SW = read(prim['attributes']['WEIGHTS_0'])
joints = j['skins'][0]['joints']
names = [j['nodes'][x].get('name', '') for x in joints]

def dominant(i):
    best, bw = -1, -1
    for k in range(4):
        w = SW[i*4+k]
        if w > bw:
            bw, best = w, SI[i*4+k]
    return names[best] if 0 <= best < len(names) else ''

# --- the derived map's rules, the same ones the render uses
ARMS = ('LeftArm', 'RightArm')
def mine(i):
    x, y, z = P[i*3], P[i*3+1], P[i*3+2]
    ax = abs(x)
    name = dominant(i)
    if name in ARMS:
        # anterior half is biceps, posterior is triceps; the body faces +Z
        return 'biceps' if z >= 0 else 'triceps'
    if z > 0.02 and 0.92 < y < 1.27 and ax < 0.105: return 'abs'
    if z > 0.0 and 0.92 < y < 1.22 and 0.105 <= ax < 0.165: return 'obliques'
    if z > 0.01 and 1.20 <= y < 1.32 and 0.10 <= ax < 0.15: return 'serratus'
    return None

def shipped(i):
    ids = bin_data[i*6:i*6+3]; w = bin_data[i*6+3:i*6+6]
    k = max(range(3), key=lambda q: w[q])
    lid = ids[k]
    if lid == 0 or lid > len(L): return None
    return L[lid-1]

WATCH = ['biceps', 'triceps', 'abs', 'obliques', 'serratus']
agree = collections.Counter(); disagree = collections.Counter()
both = collections.Counter(); only_mine = collections.Counter(); only_bin = collections.Counter()
where = collections.defaultdict(list)
for i in range(n):
    m, s = mine(i), shipped(i)
    if m in WATCH or s in WATCH:
        if m == s: agree[m] += 1
        elif m and s: disagree[(m, s)] += 1
        elif m: only_mine[m] += 1
        elif s: only_bin[s] += 1
        if m != s:
            where[(m, s)].append((round(P[i*3], 3), round(P[i*3+1], 3), round(P[i*3+2], 3)))

print('agreements', dict(agree))
print('disagreements (mine, shipped):', {f'{a}->{b}': c for (a, b), c in disagree.items()})
print('only mine:', dict(only_mine))
print('only shipped:', dict(only_bin))
print()
for (a, b), pts in sorted(where.items(), key=lambda kv: -len(kv[1]))[:6]:
    ys = [p[1] for p in pts]; xs = [abs(p[0]) for p in pts]; zs = [p[2] for p in pts]
    print(f'{str(a):10s} -> {str(b):10s} {len(pts):5d} verts   mean y {sum(ys)/len(ys):.3f}  mean |x| {sum(xs)/len(xs):.3f}  mean z {sum(zs)/len(zs):.3f}')

# the shipped map's own extent for each watched layer, for comparison
for layer in WATCH:
    pts = [(P[i*3], P[i*3+1], P[i*3+2]) for i in range(n) if shipped(i) == layer]
    if not pts: print(f'shipped {layer}: none'); continue
    ys = [p[1] for p in pts]; xs = [abs(p[0]) for p in pts]; zs = [p[2] for p in pts]
    print(f'shipped {layer:10s} {len(pts):5d} verts  y {min(ys):.2f}-{max(ys):.2f} (mean {sum(ys)/len(ys):.2f})  |x| mean {sum(xs)/len(xs):.3f}  z mean {sum(zs)/len(zs):.3f}')
