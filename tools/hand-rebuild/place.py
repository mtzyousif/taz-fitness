import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
W0,_=b.G.world_matrices()
w=W0[b.node_of['LeftHand']][:3,3]
imcp=W0[b.node_of[names['5'][1]]][:3,3]
u=(imcp-w)/np.linalg.norm(imcp-w)
print("wrist -> index knuckle: %.1f mm"%((imcp-w)@u*1000))
print("crease plateau centroid: %.1f mm along that line from the wrist"%(((Pc-w)@u)*1000))
print("palm_along anchor: 55.0 mm along that line (fixed in buildProp)")
print("so the anchor sits %.1f mm PROXIMAL of the crease along the hand"%((((Pc-w)@u)-0.055)*1000))
print("")
print("axis after bb06359: anchor + 33.1 mm along the palmar normal")
print("  depth from the crease plateau: %.1f mm palmar (correct: one radius, 14.0)"%(((Pc-w)@n*1000)-((( (Pc+(-n)*0.014)-w)@n)*1000)))
bc=Pc+(-n)*0.014
print("  along the hand: %.1f mm proximal of the crease -> that is the 'too high' in the frame"%(((Pc-w)@u - (bc-w)@u)*1000))
print("")
print("where the axis needs to be for the closed fist: at the crease along the hand, one radius palmar")
print("  = %.1f mm along the wrist-to-knuckle line (the code uses 55.0), so +%.1f mm"%(((Pc-w)@u)*1000,(((Pc-w)@u)*1000)-55.0))
