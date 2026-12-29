import json, struct, numpy as np

COMP = {5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
NCOMP = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}

class GLB:
    def __init__(self, path):
        self.path = path
        with open(path,'rb') as f: data = f.read()
        magic, ver, length = struct.unpack_from('<III', data, 0)
        assert magic == 0x46546C67, 'not glb'
        off = 12
        self.json = None; self.bin = None
        while off < length:
            clen, ctype = struct.unpack_from('<II', data, off); off += 8
            chunk = data[off:off+clen]; off += clen
            if ctype == 0x4E4F534A: self.json = json.loads(chunk.decode('utf-8'))
            elif ctype == 0x004E4942: self.bin = chunk
        self.g = self.json

    def acc(self, idx):
        a = self.g['accessors'][idx]
        n = NCOMP[a['type']]; fmt, sz = COMP[a['componentType']]
        if 'bufferView' not in a: return np.zeros((a['count'], n), dtype=np.float64)
        bv = self.g['bufferViews'][a['bufferView']]
        base = bv.get('byteOffset',0) + a.get('byteOffset',0)
        stride = bv.get('byteStride') or (sz*n)
        dt = np.dtype(fmt)
        raw = np.frombuffer(self.bin, dtype=np.uint8, count=stride*(a['count']-1)+sz*n, offset=base)
        if stride == sz*n:
            out = np.array(raw[:a['count']*sz*n].view(dt).reshape(a['count'], n), dtype=np.float64)
        else:
            out = np.empty((a['count'], n), dtype=np.float64)
            for i in range(a['count']):
                out[i] = np.frombuffer(raw[i*stride:i*stride+sz*n].tobytes(), dtype=dt)
        return out

    def local_matrix(self, node):
        if 'matrix' in node:
            return np.array(node['matrix'], dtype=np.float64).reshape(4,4).T
        T = np.array(node.get('translation',[0,0,0]), dtype=np.float64)
        R = np.array(node.get('rotation',[0,0,0,1]), dtype=np.float64)
        S = np.array(node.get('scale',[1,1,1]), dtype=np.float64)
        x,y,z,w = R
        rot = np.array([
            [1-2*(y*y+z*z), 2*(x*y-z*w),   2*(x*z+y*w)],
            [2*(x*y+z*w),   1-2*(x*x+z*z), 2*(y*z-x*w)],
            [2*(x*z-y*w),   2*(y*z+x*w),   1-2*(x*x+y*y)]])
        M = np.eye(4)
        M[:3,:3] = rot @ np.diag(S)
        M[:3,3] = T
        return M

    def world_matrices(self, overrides=None):
        nodes = self.g['nodes']
        parent = {}
        for i,n in enumerate(nodes):
            for c in n.get('children',[]): parent[c] = i
        W = {}
        def calc(i):
            if i in W: return W[i]
            L = overrides[i] if overrides and i in overrides else self.local_matrix(nodes[i])
            M = (calc(parent[i]) @ L) if i in parent else L
            W[i] = M
            return M
        for i in range(len(nodes)): calc(i)
        return W, parent

    def name_to_node(self):
        return {n.get('name',''): i for i,n in enumerate(self.g['nodes'])}

def save_glb(path, g, binchunk):
    js = json.dumps(g, separators=(',',':')).encode('utf-8')
    js += b' ' * ((4 - len(js)%4)%4)
    binchunk = bytes(binchunk)
    bn = binchunk + b'\x00'*((4 - len(binchunk)%4)%4)
    total = 12 + 8 + len(js) + 8 + len(bn)
    with open(path,'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(bn), 0x004E4942)); f.write(bn)
