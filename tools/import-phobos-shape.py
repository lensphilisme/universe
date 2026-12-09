#!/usr/bin/env python3
"""Import PDS Gaskell Phobos shape without synthetic smoothing or relief.
Keep measured facets; convert from body-fixed XYZ (north +Z) to app X,Y,-Z.
Use volume-equivalent normalisation so the runtime radius stays physical."""
import pathlib, urllib.request, hashlib, math, json
from collections import Counter
url="https://sbn.psi.edu/pds/shape-models/files/phobos/phobos_ver64q.tab.obj"
raw=urllib.request.urlopen(url,timeout=100).read()
v=[];faces=[]
for line in raw.decode("utf-8").splitlines():
 p=line.split()
 if not p: continue
 if p[0]=="v": v.append(tuple(map(float,p[1:4])))
 if p[0]=="f":
  f=[int(x.split("/")[0])-1 for x in p[1:]]
  assert len(f)==3
  faces.append(f)
assert len(v)>1000 and len(faces)>2000 and all(all(math.isfinite(x) for x in p) for p in v)
assert all(0<=i<len(v) for f in faces for i in f)
edges=Counter(tuple(sorted((f[i],f[(i+1)%3]))) for f in faces for i in range(3))
assert all(n==2 for n in edges.values()),"Shape must be watertight"
def det(a,b,c): return a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])
vol=sum(det(v[f[0]],v[f[1]],v[f[2]])/6 for f in faces)
if vol<0: faces=[f[::-1] for f in faces];vol=-vol
r=(3*vol/(4*math.pi))**(1/3)
assert 9<r<13,r
p=pathlib.Path("assets/shape");p.mkdir(parents=True,exist_ok=True)
data={"id":"phobos","source":"NASA PDS Small Bodies Node, Gaskell Phobos shape model ver64q","url":url,"sha256":hashlib.sha256(raw).hexdigest(),"volumeRadiusKm":r,"positions":[round(c/r,7) for x,y,z in v for c in (x,z,-y)],"indices":[i for f in faces for i in f],"textureRegistration":"approximate; no co-registration verification"}
(p/"phobos.json").write_text(json.dumps(data,separators=(",",":")))
print(len(v),len(faces),r)
