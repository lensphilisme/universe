#!/usr/bin/env python3
"""Build optional lossless transport candidates. Never alter production manifests."""
import gzip, hashlib, json, pathlib, shutil
base=pathlib.Path('assets/models')
out=pathlib.Path('lossless-transport-candidate')
report=[]
for kind in ('launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60','lunx-dragon-v60'):
    source=base/kind
    manifest=json.loads((source/'manifest.json').read_text())
    destination=out/kind
    destination.mkdir(parents=True,exist_ok=True)
    original=wire=compressed_count=0
    digest=hashlib.sha256()
    for p in manifest['parts']:
        raw=(source/p['path']).read_bytes()
        assert len(raw)==p['size'] and hashlib.sha256(raw).hexdigest()==p['sha256']
        digest.update(raw)
        original+=len(raw)
        compressed=gzip.compress(raw,compresslevel=6,mtime=0)
        # Skip small wins to avoid unnecessary decompression work.
        if len(compressed)<len(raw)*.9:
            assert gzip.decompress(compressed)==raw
            name=p['path']+'.gz'
            (destination/name).write_bytes(compressed)
            p['transport']={'encoding':'gzip','path':name,'size':len(compressed)}
            wire+=len(compressed);compressed_count+=1
        else: wire+=len(raw)
    assert original==manifest['bytes'] and digest.hexdigest()==manifest['sha256']
    (destination/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    report.append({'kind':kind,'originalBytes':original,'candidateWireBytes':wire,'savedBytes':original-wire,'compressedParts':compressed_count,'sourceSHA256':manifest['sha256']})
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
