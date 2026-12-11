#!/usr/bin/env python3
"""Numerical verification of upstream SU2-NEMO, not validation of LUNX geometry."""
import ast
import hashlib
import json
import os
import pathlib
import subprocess
import sys

SOURCE = "d170b54ee68aba1fb75c62caa3c6ad68d98cab23"
MESHES = "4d2b3728e93f657199c9eec1919c4a752e1159cb"
BINARY_SHA = "7fabe31817f42eb2b96ffe540d0693b7087b31fcc0547033e2a6db3a64360424"
NAMES = ("thermalbath", "thermalbath_frozen", "invwedge", "visc_cone")

def revision(path):
    return subprocess.check_output(["git","-C",str(path),"rev-parse","HEAD"], text=True).strip()

def verify(source, meshes, archive, out):
    if revision(source) != SOURCE or revision(meshes) != MESHES:
        raise ValueError("Unpinned upstream revision")
    if hashlib.sha256(archive.read_bytes()).hexdigest() != BINARY_SHA:
        raise ValueError("Wrong solver release binary")
    suite = source / "TestCases"
    sys.path.insert(0,str(suite))
    from TestCase import TestCase
    # Extract only the four upstream NEMO case definitions, with their
    # reference values and architecture-specific values unchanged.
    tree = ast.parse((suite/"serial_regression.py").read_text())
    main = next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=="main")
    assignments = []
    for node in main.body:
        if isinstance(node,ast.Assign):
            target=node.targets[0]
            if isinstance(target,ast.Name) and target.id in NAMES:
                assignments.append(node)
            elif isinstance(target,ast.Attribute) and isinstance(target.value,ast.Name) and target.value.id in NAMES:
                assignments.append(node)
    namespace={"TestCase":TestCase}
    exec(compile(ast.fix_missing_locations(ast.Module(body=assignments,type_ignores=[])),"pinned NEMO case definitions","exec"),namespace)
    out.mkdir(parents=True,exist_ok=True)
    report={"solver":"SU2-NEMO","version":"8.3.0","solverSourceCommit":SOURCE,"meshCommit":MESHES,
            "releaseSHA256":BINARY_SHA,"scope":"upstream numerical regression only",
            "experimentalValidation":False,"dragonGeometryValidated":False,"passed":False,"cases":[]}
    def save():
        (out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    save()
    os.chdir(suite)
    for name in NAMES:
        case=namespace[name]
        folder=suite/case.cfg_dir
        # The independent upstream TestCases repository supplies the actual mesh.
        for item in (meshes/case.cfg_dir).iterdir():
            if item.is_file():
                import shutil
                shutil.copy2(item,folder/item.name)
        case.command=TestCase.Command(exec="SU2_CFD")
        case.timeout=1600
        case.tol=0.00001
        passed=False
        try:
            passed=bool(case.run_test())
        finally:
            os.chdir(suite)
            dest=out/name
            dest.mkdir(exist_ok=True)
            for file in folder.iterdir():
                if file.is_file() and file.suffix in (".log",".cfg",".csv",".dat"):
                    import shutil
                    shutil.copy2(file,dest/file.name)
            report["cases"].append({"case":name,"passed":passed,"iteration":case.test_iter,"absoluteTolerance":case.tol,"reference":case.test_vals})
            save()
    report["passed"]=all(c["passed"] for c in report["cases"]) and len(report["cases"])==len(NAMES)
    save()
    if not report["passed"]:
        raise SystemExit("NEMO numerical regression failed")

if __name__=="__main__":
    verify(*(pathlib.Path(x).resolve() for x in sys.argv[1:]))
