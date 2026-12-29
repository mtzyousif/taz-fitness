import sys; sys.path.insert(0,'.')
exec(open('fingers.py').read().split('print("per-finger fine grid')[0])
import itertools
# each label group's most distal vertex, against each finger bone chain's own tip
lab={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in '2345'}
bontip={}
for d in '2345':
    nm=names[d][3] if len(names[d])>3 else names[d][-1]
    if nm in b.jidx:
        j=b.jidx[nm]
        # bone head position of the distal-most joint = the chain's tip joint
        bontip[d]=b.node_of.get(nm)
print("rest-pose distance from each label group's tip vertex to each finger's last bone head (mm)")
D={}
for d in '2345':
    for e in '2345':
        n=bontip[e]
        if n is None: D[(d,e)]=9999; continue
        # world position of that joint node in the rest pose
        W=b.G.world_matrix(n) if hasattr(b.G,'world_matrix') else None
        if W is None:
            W=b.G.world_matrices()[0][n]
        D[(d,e)]=float(np.linalg.norm(L['pts'][lab[d]]-W[:3,3]))*1000
    print("  label %s: "%d + "  ".join("%s %.1f"%(e,D[(d,e)]) for e in '2345'))
best=None
for perm in itertools.permutations('2345'):
    tot=sum(D[(d,e)] for d,e in zip('2345',perm))
    if best is None or tot<best[0]: best=(tot,perm)
print("\nbest assignment label -> bone digit: "+", ".join("%s->%s"%(d,e) for d,e in zip('2345',best[1]))+"  (total %.1f mm)"%best[0])
direct=sum(D[(d,d)] for d in '2345')
print("identity assignment total %.1f mm, so %s"%("the labels are swapped" if best[1]!=tuple('2345') else "the labels agree"))
