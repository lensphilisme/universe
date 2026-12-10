#!/usr/bin/env python3
"""Extract the original master Crew Dragon without changing selected buffer bytes.
Preserve authored transforms, cabin, trunk, skins and every animation channel
targeting retained nodes. No remeshing, texture resizing or material conversion.
"""
import copy, hashlib, json, pathlib, struct, sys
ROOT = pathlib.Path("assets/models/falcon-v60")
TARGET = "V26_Upper_stack_visual_ROOT"
OUT = pathlib.Path("/tmp/lunx-dragon-v60.glb")
def extract(doc, binary):
    # Master uses ordinary glTF accessors, not meshopt or Draco. Refuse
    # unsupported index-bearing extensions instead of corrupting references.
    supported = {"KHR_lights_punctual", "KHR_materials_clearcoat", "KHR_materials_ior",
        "KHR_materials_sheen", "KHR_materials_specular", "KHR_materials_transmission",
        "KHR_materials_unlit", "KHR_materials_volume", "KHR_materials_emissive_strength",
        "KHR_texture_transform", "KHR_mesh_quantization", "KHR_materials_anisotropy",
        "KHR_materials_iridescence", "KHR_materials_dispersion", "KHR_materials_pbrSpecularGlossiness"}
    assert set(doc.get("extensionsUsed", [])) <= supported, doc.get("extensionsUsed")
    nodes = doc["nodes"]
    roots = doc["scenes"][doc.get("scene",0)]["nodes"]
    def find(i, path):
        if nodes[i].get("name") == TARGET:
            yield path+[i]
        for child in nodes[i].get("children",[]):
            yield from find(child,path+[i])
    matches = [p for i in roots for p in find(i,[])]
    assert len(matches)==1, ("Dragon paths",matches)
    path = matches[0]
    keep = set(path)
    def descendants(i):
        for child in nodes[i].get("children",[]):
            if i == path[-1] and "secondstage" in "".join(c for c in nodes[child].get("name","").lower() if c.isalnum()):
                continue
            keep.add(child);descendants(child)
    descendants(path[-1])
    index = {old:new for new,old in enumerate(sorted(keep))}
    out = {k:copy.deepcopy(doc[k]) for k in ("asset","extensionsUsed","extensionsRequired") if k in doc}
    out.update(scene=0,scenes=[{"name":"Original V60 isolated Crew Dragon","nodes":[index[path[0]]]}])
    out["nodes"]=[]
    for i in sorted(keep):
        n=copy.deepcopy(nodes[i])
        n["children"]=[index[c] for c in n.get("children",[]) if c in keep]
        if not n["children"]:n.pop("children")
        if i in path[:-1]:
            # Ancestor transforms are kept, but not their unrelated geometry.
            for key in ("mesh","skin","camera","extensions","weights"):n.pop(key,None)
        # Keep authored cockpit camera definitions and their node transforms.
        out["nodes"].append(n)
    caches={}
    payload=bytearray()
    def ref(kind,i):
        cache=caches.setdefault(kind,{})
        if i in cache:return cache[i]
        arr=out.setdefault(kind,[])
        k=cache[i]=len(arr);arr.append(None)
        obj=copy.deepcopy(doc[kind][i])
        if kind=="meshes":
            for p in obj["primitives"]:
                for key in ("indices",):
                    if key in p:p[key]=ref("accessors",p[key])
                p["attributes"]={a:ref("accessors",v) for a,v in p["attributes"].items()}
                if "targets" in p:p["targets"]=[{a:ref("accessors",v) for a,v in t.items()} for t in p["targets"]]
                if "material" in p:p["material"]=ref("materials",p["material"])
                assert not p.get("extensions"),p.get("extensions")
        elif kind=="accessors":
            if "bufferView" in obj:obj["bufferView"]=ref("bufferViews",obj["bufferView"])
            for v in obj.get("sparse",{}).values():
                if isinstance(v,dict) and "bufferView" in v:v["bufferView"]=ref("bufferViews",v["bufferView"])
        elif kind=="bufferViews":
            assert obj["buffer"]==0 and not obj.get("extensions")
            start=obj.get("byteOffset",0);length=obj["byteLength"]
            assert start+length<=len(binary)
            payload.extend(b"\0"*((-len(payload))%4))
            obj["byteOffset"]=len(payload)
            payload.extend(binary[start:start+length])
        elif kind=="materials":
            def texture_refs(o):
                if isinstance(o,dict):
                    for key,v in o.items():
                        if key.lower().endswith("texture") and isinstance(v,dict) and "index" in v:v["index"]=ref("textures",v["index"])
                        else:texture_refs(v)
                elif isinstance(o,list):
                    for v in o:texture_refs(v)
            texture_refs(obj)
        elif kind=="textures":
            assert not obj.get("extensions"),obj.get("extensions")
            if "source" in obj:obj["source"]=ref("images",obj["source"])
            if "sampler" in obj:obj["sampler"]=ref("samplers",obj["sampler"])
        elif kind=="images":
            assert "bufferView" in obj and "uri" not in obj
            obj["bufferView"]=ref("bufferViews",obj["bufferView"])
        elif kind=="cameras":
            assert obj.get("type") in ("perspective","orthographic")
        elif kind=="skins":
            assert all(j in index for j in obj["joints"]),"Dragon skin references external joint"
            obj["joints"]=[index[j] for j in obj["joints"]]
            if "skeleton" in obj:obj["skeleton"]=index[obj["skeleton"]]
            if "inverseBindMatrices" in obj:obj["inverseBindMatrices"]=ref("accessors",obj["inverseBindMatrices"])
        arr[k]=obj
        return k
    for n in out["nodes"]:
        if "mesh" in n:n["mesh"]=ref("meshes",n["mesh"])
        if "skin" in n:n["skin"]=ref("skins",n["skin"])
        if "camera" in n:n["camera"]=ref("cameras",n["camera"])
        if n.get("extensions",{}).get("KHR_lights_punctual"):
            out.setdefault("extensions",{})["KHR_lights_punctual"]=copy.deepcopy(doc["extensions"]["KHR_lights_punctual"])
    # Remap animation channels and only the samplers they actually use.
    for anim in doc.get("animations",[]):
        channels=[];samplers=[];sampler_map={}
        for channel in anim["channels"]:
            target=channel["target"]
            if target.get("node") not in keep:continue
            ch=copy.deepcopy(channel)
            ch["target"]["node"]=index[target["node"]]
            old=ch["sampler"]
            if old not in sampler_map:
                sampler_map[old]=len(samplers)
                sm=copy.deepcopy(anim["samplers"][old])
                for key in ("input","output"):sm[key]=ref("accessors",sm[key])
                samplers.append(sm)
            ch["sampler"]=sampler_map[old];channels.append(ch)
        if channels:
            a=copy.deepcopy(anim);a["channels"]=channels;a["samplers"]=samplers
            out.setdefault("animations",[]).append(a)
    out["buffers"]=[{"byteLength":len(payload)}]
    # Confirm every extracted buffer view equals the exact authored bytes.
    for old,new in caches.get("bufferViews",{}).items():
        a,b=doc["bufferViews"][old],out["bufferViews"][new]
        x,y=a.get("byteOffset",0),b["byteOffset"];n=a["byteLength"]
        assert binary[x:x+n]==payload[y:y+n]
    assert len(out["nodes"])<len(nodes)
    names=[n.get("name","") for n in out["nodes"]+out["meshes"]]
    # GLTFLoader normalizes node names; compare exporter spelling without
    # punctuation or spaces, but retain exact authored names in the output.
    canonical=lambda n:"".join(c for c in n.lower() if c.isalnum())
    for required in ("Falcon9Crew_DragonExterior","DragonCabin_Interior"):
        assert any(canonical(required) in canonical(n) for n in names), (required+" missing", [n for n in names if "dragon" in n.lower()][:100])
    clips={a.get("name") for a in out.get("animations",[])}
    for required in ("V26_Dragon_hatch_open_close","V26_Dragon_nose_cone_open","V26_Parachute_compartment_and_deployment"):
        assert required in clips, required+" missing"
    assert not any(n=="V26_Booster_visual_ROOT" for n in names)
    return out,payload
def main():
    manifest=json.loads((ROOT/"manifest.json").read_text())
    raw=bytearray()
    for part in manifest["parts"]:
        data=(ROOT/part["path"]).read_bytes()
        assert len(data)==part["size"] and hashlib.sha256(data).hexdigest()==part["sha256"]
        raw.extend(data)
    assert len(raw)==manifest["bytes"] and hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    magic,version,total=struct.unpack_from("<4sII",raw)
    assert (magic,version,total)==(b"glTF",2,len(raw))
    jn,jt=struct.unpack_from("<II",raw,12);assert jt==0x4e4f534a
    doc=json.loads(raw[20:20+jn])
    bn,bt=struct.unpack_from("<II",raw,20+jn);assert bt==0x004e4942
    assert len(doc["buffers"])==1 and "uri" not in doc["buffers"][0]
    out,body=extract(doc,memoryview(raw)[28+jn:28+jn+bn])
    j=json.dumps(out,separators=(",",":")).encode();j+=b" "*((-len(j))%4)
    body.extend(b"\0"*((-len(body))%4))
    with OUT.open("wb") as f:
        f.write(struct.pack("<4sII",b"glTF",2,28+len(j)+len(body)))
        f.write(struct.pack("<II",len(j),0x4e4f534a));f.write(j)
        f.write(struct.pack("<II",len(body),0x004e4942));f.write(body)
    # Publish manifest only after exact buffer checks and required clips pass.
    destination=pathlib.Path("assets/models/lunx-dragon-v60")
    destination.mkdir(parents=True,exist_ok=True)
    for old in destination.glob("part-*.bin"):old.unlink()
    parts=[]
    with OUT.open("rb") as f:
        while data:=f.read(40*1024*1024):
            name=f"part-{len(parts):03d}.bin"
            (destination/name).write_bytes(data)
            parts.append(dict(path=name,size=len(data),sha256=hashlib.sha256(data).hexdigest()))
    assert OUT.stat().st_size < len(raw), "Isolated asset must be smaller than master"
    report=dict(version=1,bytes=OUT.stat().st_size,sha256=hashlib.sha256(OUT.read_bytes()).hexdigest(),parts=parts,
        sourceSHA256=manifest["sha256"],sourceBytes=len(raw),exactBufferViews=len(out["bufferViews"]),
        geometryPolicy="master-buffer-identical",nodes=len(out["nodes"]),meshes=len(out["meshes"]),
        animations=[a["name"] for a in out.get("animations",[])])
    (destination/"manifest.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report),flush=True)
if __name__=="__main__":main()
