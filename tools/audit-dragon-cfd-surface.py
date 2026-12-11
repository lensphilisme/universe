#!/usr/bin/env python3
"""Export original exterior triangle candidates and audit topology, never approve a flight mesh."""
import hashlib
import io
import json
import pathlib
import sys
import numpy as np
import trimesh

MASTER = "46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc"
ISOLATED = "087aabd43786a77942d9a3b6366123180f6d8a390abc313d7cb87a0e2cf34d29"
def sha(data): return hashlib.sha256(data).hexdigest()
def canon(name): return "".join(c for c in str(name).lower() if c.isalnum())

def audit(root, out):
    out.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((root/"manifest.json").read_text())
    assert manifest["sourceSHA256"]==MASTER and manifest["sha256"]==ISOLATED
    chunks=[]
    for p in manifest["parts"]:
        data=(root/p["path"]).read_bytes()
        assert len(data)==p["size"] and sha(data)==p["sha256"]
        chunks.append(data)
    raw=b"".join(chunks)
    assert len(raw)==manifest["bytes"] and sha(raw)==ISOLATED
    scene=trimesh.load(io.BytesIO(raw),file_type="glb",force="scene",process=False)
    # Include the authored exterior subtree, not cabin interiors, booster,
    # second-stage geometry or a fabricated analytical capsule.
    parents=scene.graph.transforms.parents
    def path(node):
        names=[str(node)]
        while node in parents:
            node=parents[node];names.append(str(node))
        return "/".join(reversed(names))
    candidates=[];inventory=[]
    for node in scene.graph.nodes_geometry:
        transform,geom=scene.graph[node]
        name=path(node);key=canon(name)
        if "falcon9crewdragonexterior" not in key:
            continue
        if any(x in key for x in ("parachute","astronaut","trunksolar","solararray","collision","helper","cutaway","inspection")):
            continue
        g=scene.geometry[geom]
        if not isinstance(g,trimesh.Trimesh):continue
        g=g.copy();g.apply_transform(transform)
        assert np.isfinite(g.vertices).all()
        inventory.append({"path":name,"faces":len(g.faces),"boundsM":g.bounds.tolist()})
        candidates.append(g)
    assert candidates, "Original exterior hierarchy not found"
    original=trimesh.util.concatenate(candidates)
    # Original exterior may contain the trunk and separate intersecting
    # components. Preserve that fact, do not seal holes or fabricate TPS.
    original.export(out/"original-exterior-candidate.stl")
    welded=original.copy()
    welded.merge_vertices(digits_vertex=6,merge_tex=True,merge_norm=True)
    incidence=np.bincount(welded.edges_unique_inverse,minlength=len(welded.edges_unique))
    degenerate=int(np.count_nonzero(welded.area_faces<=1e-14))
    report={"sourceSHA256":MASTER,"isolatedSHA256":ISOLATED,
            "geometryPolicy":"original transformed exterior triangles; audit-only vertex welding at 1 micron",
            "candidateFaces":len(original.faces),"candidateVertices":len(original.vertices),
            "boundsM":original.bounds.tolist(),"weldedVertices":len(welded.vertices),
            "boundaryEdges":int(np.count_nonzero(incidence==1)),
            "nonManifoldEdges":int(np.count_nonzero(incidence>2)),
            "degenerateFaces":degenerate,"watertight":bool(welded.is_watertight),
            "windingConsistent":bool(welded.is_winding_consistent),
            "components":int(welded.body_count),"selfIntersectionChecked":False,
            "trunkSeparationAndWettedSurfaceVerified":False,
            "approvedForCFD":False,"inventory":inventory,
            "limitations":["visual asset is not engineering CAD","may include separated/intersecting detail surfaces and trunk","no material catalysis or ablation inputs","no fluid-domain volume mesh or convergence study"]}
    (out/"surface-audit.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({k:v for k,v in report.items() if k!="inventory"},indent=2))
if __name__=="__main__":
    audit(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]))
