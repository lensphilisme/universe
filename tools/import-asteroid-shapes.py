#!/usr/bin/env python3
"""Import JPL radar shape models and dated SBDB osculating orbital elements.
No fallback shapes or invented orbital phase. Observatory models only."""
import pathlib, json, math, urllib.request, hashlib
from collections import Counter
BASE="https://echo.jpl.nasa.gov/asteroids/shapes/"
MODELS=[("216","Kleopatra","kleo.obj"),("4179","Toutatis","toutatis.obj"),("25143","Itokawa","sf36.v.mod.wf"),("16","Psyche","psyche.v.final.mod.wf")]
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Universe educational astronomy/1.0"}),timeout=90) as r:
        return r.read()
def import_one(number,name,file):
    raw=get(BASE+file);v=[];faces=[]
    for l in raw.decode("ascii").splitlines():
        p=l.split()
        if not p: continue
        if p[0]=="v": v.append(tuple(map(float,p[1:4])))
        elif p[0]=="f":
            f=[int(x.split("/")[0])-1 for x in p[1:]]
            assert len(f)==3
            faces.append(f)
    assert len(v)>50 and len(faces)>100 and len(faces)<250000
    assert all(math.isfinite(x) for p in v for x in p)
    assert all(len(set(f))==3 and all(0<=i<len(v) for i in f) for f in faces)
    edges=Counter(tuple(sorted((f[i],f[(i+1)%3]))) for f in faces for i in range(3))
    assert all(n==2 for n in edges.values()),"non-watertight source"
    def det(a,b,c): return a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])
    vol=sum(det(v[f[0]],v[f[1]],v[f[2]])/6 for f in faces)
    assert abs(vol)>0
    if vol<0: faces=[f[::-1] for f in faces]
    radius=max(math.hypot(*p) for p in v);assert radius>0
    url="https://ssd-api.jpl.nasa.gov/sbdb.api?sstr="+number+"&full-prec=true"
    orbit=json.loads(get(url))["orbit"];epoch=float(orbit["epoch"])
    e={x["name"]:float(x["value"]) for x in orbit["elements"] if x["value"] is not None}
    period=e.get("per",365.256*e["a"]**1.5);lp=e["om"]+e["w"]
    assert 0<=e["e"]<1 and period>0
    L=(e["ma"]+lp+360/period*(2451545.0-epoch))%360
    return dict(id=number,name=name,source=BASE+file,sha256=hashlib.sha256(raw).hexdigest(),orbitSource=url,orbit=dict(a=e["a"],e=e["e"],I=e["i"],L=L,lp=lp,om=e["om"],period=period,epoch=epoch),positions=[round(c/radius,7) for x,y,z in v for c in (x,z,-y)],indices=[i for f in faces for i in f])
def main():
    out=pathlib.Path("assets/shape");out.mkdir(parents=True,exist_ok=True)
    path=out/"asteroids.json";previous=json.loads(path.read_text()) if path.exists() else []
    records={d["id"]:d for d in previous};errors={}
    for number,name,file in MODELS:
        try: records[number]=import_one(number,name,file)
        except Exception as exc: errors[number]=str(exc);print(name,exc)
    assert records,"No validated shape or orbit pairs"
    path.write_text(json.dumps(list(records.values()),separators=(",",":")))
    (out/"asteroid-import-report.json").write_text(json.dumps(dict(imported=list(records),errors=errors),indent=2))
    print("Validated",list(records),"failed",errors)
if __name__=="__main__": main()
