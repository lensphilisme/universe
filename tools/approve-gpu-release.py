#!/usr/bin/env python3
"""Validate completed runtime acceptance artifacts; create an opt-in release marker."""
import json, pathlib, sys, hashlib, math

KINDS = ("launchpad", "lunx-site-v60", "lunx-booster-v60", "lunx-upper-v60")
MASTER = "46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc"

def require(ok, message):
    if not ok:
        raise ValueError(message)

def verify_report(report, packages):
    require(not report.get("error") and report.get("errors")==[], "Browser errors")
    require(report["ready"]["status"]["assetMode"]=="partitioned-gpu-candidate", "Wrong runtime representation")
    require(report["ready"]["status"]["originalAssembly"]["ownedNodes"]==7014, "Incomplete assembly")
    require(len(report["ready"]["animations"])==41, "Clip inventory")
    require(report["gpuCandidates"]["compressedTextures"]>0, "No compressed textures")
    for p in report["gpuCandidates"]["assemblies"]:
        require(p["loadedSHA256"]==packages[p["kind"]]["sha256"], "Runtime package identity")
    for kind,m in packages.items():
        cache=report["relaunch"]["cache"][kind]
        require(cache["bytes"]==m["bytes"] and cache["cachedBytes"]==m["bytes"] and cache["networkBytes"]==0, "Cached relaunch failed")
    proofs=[report["liveAssemblyReload"],report["upperStageReload"]]
    for p in proofs:
        a,b=p["before"],p["restored"]
        require(p["evicted"]["coldGeometries"]>0 and p["verifiedGeometrySamples"]>0, "Missing geometry restoration")
        require(b["coldGeometries"]==b["coldImages"]==0 and b["failures"]==a["failures"], "Incomplete restoration")
        require(b["fullAssemblyRestores"]>a["fullAssemblyRestores"] and b["rangeRestores"]==a["rangeRestores"], "Wrong restore path")
    require(proofs[1]["protectedGeometryCount"]>0, "Missing Dragon protection")
    last=proofs[-1]["restored"]
    require(last["compressedBytesReleased"]>0 and last["compressedEvicted"]==last["compressedRestored"], "Incomplete mip restoration")
    require(any(p["verifiedCompressedTextures"]>0 for p in proofs), "No mip byte evidence")
    views=report["gpuVisualParity"]["views"]
    require(set(views)=={"wide","engine","dragon"}, "Missing native views")
    for view,v in views.items():
        p=v["parity"]; a,b=p["baselineRepeat"],p["compressed"]
        require(all(math.isfinite(x) and x>=0 for x in (a["rmse"],a["largeErrorFraction"],b["rmse"],b["largeErrorFraction"])), "Invalid parity metrics")
        require(a["rmse"]<=2 and a["largeErrorFraction"]<=.005, view+" unstable baseline")
        require(b["rmse"]<=max(2,a["rmse"]+.5) and b["largeErrorFraction"]<=max(.005,a["largeErrorFraction"]+.002), view+" visual mismatch")

def build(root, evidence, run_id, commit):
    packages={}
    for kind in KINDS:
        name=kind+"-gpu-candidate"
        folder=root/name
        m=json.loads((folder/"manifest.json").read_text())
        require(m["sourceKind"]==kind and m["evidenceRunId"]=="48734138556", "Candidate provenance")
        digest=hashlib.sha256(); count=0
        for p in m["parts"]:
            data=(folder/p["path"]).read_bytes()
            require(len(data)==p["size"] and hashlib.sha256(data).hexdigest()==p["sha256"], "Chunk integrity")
            digest.update(data); count+=len(data)
        require(count==m["bytes"] and digest.hexdigest()==m["sha256"], "Package integrity")
        packages[name]=m
    for profile in ("0","1"):
        report=json.loads((evidence/profile/"manifest.json").read_text())
        expected="iPhone 13 landscape emulation / Chromium SwiftShader" if profile=="1" else "desktop Chromium SwiftShader"
        require(report["deviceProfile"]==expected,"Wrong device profile")
        verify_report(report,packages)
    marker=dict(version=1,sourceSHA256=MASTER,runtimeValidated=True,acceptanceRunId=run_id,acceptanceCommit=commit,
                profiles=["desktop-webgl","mobile-emulated-webgl"],packages=[dict(kind=k,sha256=m["sha256"],bytes=m["bytes"],sourceSHA256=m["sourceSHA256"]) for k,m in packages.items()])
    target=root/"v60-gpu-release-approved.json"
    require(not target.exists(),"Refusing to overwrite approval")
    target.write_text(json.dumps(marker,indent=2)+"\n")
    print(json.dumps(marker))

if __name__=="__main__":
    root,evidence,run_id,commit=sys.argv[1:]
    require(run_id.isdigit() and len(commit)==40 and all(c in "0123456789abcdef" for c in commit),"Invalid evidence provenance")
    build(pathlib.Path(root),pathlib.Path(evidence),run_id,commit)
