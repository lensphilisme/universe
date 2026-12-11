#!/usr/bin/env python3
"""Stage a verified compression candidate; never change an original or approve runtime."""
import hashlib
import json
import pathlib
import struct
import sys

KINDS = {"launchpad", "lunx-site-v60", "lunx-booster-v60", "lunx-upper-v60", "lunx-dragon-v60"}
def require(value, message):
    if not value:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def read_doc(data):
    require(len(data) >= 20, "Truncated GLB")
    magic, version, size, jlen, jtype = struct.unpack_from("<4sIIII", data)
    require(magic == b"glTF" and version == 2 and size == len(data), "Invalid GLB header")
    require(jtype == 0x4e4f534a and jlen <= len(data)-20, "Invalid GLB JSON")
    return json.loads(data[20:20+jlen])

def pack(kind, source_manifest, artifact, output, run_id):
    require(kind in KINDS, "Unknown original assembly")
    require(str(run_id).isdigit(), "Missing source workflow run")
    source = json.loads(source_manifest.read_text())
    structural = json.loads((artifact / "report.json").read_text())
    visual = json.loads((artifact / "texture-fidelity.json").read_text())
    data = (artifact / "candidate.glb").read_bytes()
    digest = sha(data)
    require(structural.get("originalSHA256") == source.get("sha256") and structural.get("originalBytes") == source.get("bytes"), "Original asset changed")
    require(structural.get("candidateSHA256") == digest and structural.get("candidateBytes") == len(data), "Candidate hash mismatch")
    require(structural.get("profile") == "hybrid" and structural.get("transportEligible") is True and len(data) <= source["bytes"], "Candidate exceeds original transport size")
    require(structural.get("triangleTopologyAndWindingIdentical") is True and structural.get("textureDimensionsIdentical") is True and structural.get("checkedAccessors",0)>0, "Structural gate incomplete")
    doc = read_doc(data)
    require("EXT_meshopt_compression" in doc.get("extensionsUsed",[]), "Missing meshopt extension")
    expected = {i for i, image in enumerate(doc.get("images",[])) if image.get("mimeType") == "image/ktx2"}
    pairs = visual.get("pairs",[])
    require(visual.get("passed") is True and visual.get("errors") == [], "Texture browser gate failed")
    require(expected == {p.get("i") for p in pairs} and len(pairs) == len(expected), "Missing or duplicate compressed-image evidence")
    for p in pairs:
        require(p.get("passed") is True and p.get("psnr",0)>=30 and 0<=p.get("alphaRMSE",999)<=8 and 0<=p.get("largeErrorFraction",999)<=.02 and p.get("sampled",0)>0, "Texture fidelity threshold failed")
    for field, key in (("nodes","nodes"),("meshes","meshes"),("animations","animations")):
        require(structural.get(field)==len(doc.get(key,[])), "Structural count mismatch: "+field)
    require(not output.exists(), "Refusing to overwrite existing output")
    output.mkdir(parents=True)
    parts=[]
    for offset in range(0,len(data),40*1024*1024):
        chunk=data[offset:offset+40*1024*1024]
        name=f"part-{len(parts):03d}.bin"
        (output/name).write_bytes(chunk)
        parts.append(dict(path=name,size=len(chunk),sha256=sha(chunk)))
    m=dict(version=1,bytes=len(data),sha256=digest,parts=parts,
           sourceKind=kind,sourceSHA256=source["sha256"],sourceBytes=source["bytes"],
           evidenceRunId=str(run_id),extensions=doc.get("extensionsUsed",[]),
           animations=[x.get("name","") for x in doc.get("animations",[])],
           nodes=len(doc.get("nodes",[])),meshes=len(doc.get("meshes",[])),
           textureEvidenceCount=len(expected),approvedForRuntime=False)
    (output/"manifest.json").write_text(json.dumps(m,indent=2)+"\n")
    for name in ("report.json","texture-fidelity.json"):
        (output/name).write_bytes((artifact/name).read_bytes())
    print(json.dumps(dict(kind=kind,sourceBytes=source["bytes"],candidateBytes=len(data),savedBytes=source["bytes"]-len(data),textureEvidenceCount=len(expected),approvedForRuntime=False)))

if __name__ == "__main__":
    kind, artifact, output, run_id = sys.argv[1:]
    pack(kind,pathlib.Path("assets/models")/kind/"manifest.json",pathlib.Path(artifact),pathlib.Path(output),run_id)
