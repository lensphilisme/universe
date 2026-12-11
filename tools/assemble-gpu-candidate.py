#!/usr/bin/env python3
"""Assemble one exact original GLB for isolated GPU compression QA."""
import hashlib, json, pathlib, sys
kind, target = sys.argv[1:3]
assert kind in ('launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60','lunx-dragon-v60')
root=pathlib.Path('assets/models')/kind
m=json.loads((root/'manifest.json').read_text())
digest=hashlib.sha256()
size=0
with open(target,'wb') as out:
    for part in m['parts']:
        raw=(root/part['path']).read_bytes()
        assert len(raw)==part['size'] and hashlib.sha256(raw).hexdigest()==part['sha256'],part['path']
        digest.update(raw)
        out.write(raw)
        size+=len(raw)
assert size==m['bytes'] and digest.hexdigest()==m['sha256']
print(kind,size,digest.hexdigest())
