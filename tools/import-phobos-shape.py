#!/usr/bin/env python3
"""Import the measured Gaskell Q64 vertex-facet table from the official PDS.
Weld only identical/quantization-level seam vertices, never smooth relief."""
import pathlib, urllib.request, hashlib, math, json, io, zipfile
from collections import Counter
url="https://sbnarchive.psi.edu/pds3/multi_mission/VO1_SA_VISA_VISB_5_PHOBOSSHAPE_V1_0/data/phobos_ver64q.tab"
bundle="https://sbnarchive.psi.edu/pds4/non_mission/gaskell.phobos.shape-model.zip"
def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Universe scientific PDS importer/1.0"}),timeout=100) as r:
        return r.read()
try:
    raw=fetch(url)
except Exception as e:
    print("Direct PDS table unavailable:",e)
    z=zipfile.ZipFile(io.BytesIO(fetch(bundle)))
    members=[n for n in z.namelist() if n.lower().endswith("/phobos_ver64q.tab")]
    assert len(members)==1,members
    raw=z.read(members[0]);url=bundle+"#"+members[0]
# PDS label: 25350 vertex records, 49152 plate records; indexed fixed ASCII.
rows=raw.decode("ascii").splitlines()
if len(rows)==1: # fixed-length records without newline
    rows=[rows[0][i:i+57] for i in range(0,len(rows[0]),57)]
nv,nf=map(int,rows[0].split()[:2])
assert (nv,nf)==(25350,49152),(nv,nf)
assert len(rows)==1+nv+nf,len(rows)
v=[];faces=[];by_id={};weld={}
for line in rows[1:1+nv]:
    ident=int(line[:10]);p=tuple(float(line[10+i*15:25+i*15]) for i in range(3))
    assert ident not in by_id and all(math.isfinite(x) for x in p)
    key=tuple(round(x,5) for x in p)
    if key not in weld:
        weld[key]=len(v);v.append(p)
    by_id[ident]=weld[key]
plate_ids=set()
for line in rows[1+nv:]:
    ident=int(line[:10]);assert ident not in plate_ids;plate_ids.add(ident)
    f=[by_id[int(line[10+i*10:20+i*10])] for i in range(3)]
    assert len(set(f))==3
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
data={"id":"phobos","source":"NASA PDS Small Bodies Node, Gaskell Phobos shape model Q64 (DOI 10.26033/xzv5-bw95)","url":url,"sha256":hashlib.sha256(raw).hexdigest(),"sourceVertexCount":nv,"sourcePlateCount":nf,"weldedVertexCount":len(v),"volumeRadiusKm":r,"positions":[round(c/r,7) for x,y,z in v for c in (x,z,-y)],"indices":[i for f in faces for i in f],"textureRegistration":"approximate; no co-registration verification"}
(p/"phobos.json").write_text(json.dumps(data,separators=(",",":")))
print(len(v),len(faces),r)
