import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
W0,_=b.G.world_matrices()
# grip-pose.js palmNormal: the plane through the proximal heads of digits 2, 3 and 5
def H(d,k=1):
    nm=names[d][k] if len(names[d])>k else None
    return None if nm is None or nm not in b.node_of else W0[b.node_of[nm]][:3,3]
a,bb,c=H('2'),H('3'),H('5')
cr=np.cross(bb-a,c-a); cr/=np.linalg.norm(cr)
print("cross(b-a, c-a) . palm normal n = %+.3f  (n is dorsal; the fingers curl toward -n)"%float(cr@n))
print("so the palmar direction is %s the cross product"%("minus" if float(cr@n)>0 else "plus"))
print("palm normal n = %s"%np.round(n,3))
print("cross        = %s"%np.round(cr,3))
