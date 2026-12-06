#!/usr/bin/env python3
"""Losslessly split GLB files below GitHub's ordinary file limit; preserve every animation."""
import argparse, hashlib, json, pathlib, struct, shutil
p=argparse.ArgumentParser()
p.add_argument("kind",choices=["launchpad","falcon-v60"])
p.add_argument("file",type=pathlib.Path)
args=p.parse_args()
src=args.file
size=src.stat().st_size
with src.open("rb") as f:
 magic,version,total=struct.unpack("<4sII",f.read(12))
 if magic!=b"glTF" or version!=2 or total!=size: raise ValueError("Invalid GLB v2")
 n,typ=struct.unpack("<II",f.read(8))
 if typ!=0x4e4f534a or n>size-20: raise ValueError("Invalid JSON chunk")
 doc=json.loads(f.read(n))
digest=hashlib.file_digest(src.open("rb"),"sha256").hexdigest()
if args.kind=="falcon-v60":
 if digest!="46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc": raise ValueError("Not our exact V60 binary")
 if len(doc.get("animations",[]))!=42: raise ValueError("Missing animation clips")
out=pathlib.Path("assets/models")/args.kind
out.mkdir(parents=True,exist_ok=True)
for old in out.glob("part-*.bin"): old.unlink()
parts=[]
with src.open("rb") as f:
 while True:
  data=f.read(40*1024*1024)
  if not data: break
  name=f"part-{len(parts):03d}.bin"
  (out/name).write_bytes(data)
  parts.append({"path":name,"size":len(data),"sha256":hashlib.sha256(data).hexdigest()})
manifest={"version":1,"bytes":size,"sha256":digest,"parts":parts,"animations":[x.get("name","") for x in doc.get("animations",[])],"nodes":len(doc.get("nodes",[])),"meshes":len(doc.get("meshes",[]))}
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print(json.dumps({k:v for k,v in manifest.items() if k!="parts"},indent=2))
