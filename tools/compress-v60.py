#!/usr/bin/env python3
"""Verify original split input and pack a compressed derivative; never modify master."""
import pathlib, json, hashlib, struct, sys, collections
root=pathlib.Path('assets/models')
def sha(p): 
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def doc(p):
    with p.open('rb') as f:
        magic,v,n=struct.unpack('<4sII',f.read(12)); assert magic==b'glTF' and v==2 and n==p.stat().st_size
        size,kind=struct.unpack('<II',f.read(8)); assert kind==0x4e4f534a
        return json.loads(f.read(size))
def assemble(kind,path):
    d=root/kind; m=json.loads((d/'manifest.json').read_text())
    with path.open('wb') as out:
        for part in m['parts']:
            p=d/part['path']; assert p.stat().st_size==part['size'] and sha(p)==part['sha256']
            out.write(p.read_bytes())
    assert sha(path)==m['sha256']
def names(d): return [x.get('name','') for x in d.get('animations',[])]
def hierarchy(d):
    nodes=d['nodes']; result=[]
    def walk(i,p):
        n=nodes[i]; q=p+'/'+n.get('name',''); result.append(q)
        for c in n.get('children',[]): walk(c,q)
    for s in d['scenes']:
        for i in s['nodes']: walk(i,'')
    return collections.Counter(result)
if sys.argv[1]=='assemble':
    assemble('falcon-v60-runtime',pathlib.Path(sys.argv[2]))
else:
    before,after=map(pathlib.Path,sys.argv[2:4]); a,b=doc(before),doc(after)
    assert names(a)==names(b) and len(names(b))==42,'Animation clips changed'
    assert hierarchy(a)==hierarchy(b),'Hierarchy changed'
    assert len(a.get('skins',[]))==len(b.get('skins',[])),'Skin count changed'
    assert 'EXT_meshopt_compression' in b.get('extensionsUsed',[]),'Missing meshopt'
    assert 'KHR_texture_basisu' in b.get('extensionsUsed',[]),'Missing KTX2'
    assert after.stat().st_size<before.stat().st_size,'Derivative is not smaller'
    kind=sys.argv[4] if len(sys.argv)>4 else 'falcon-v60-compressed'
    assert kind in ('falcon-v60-compressed','falcon-v60-mobile')
    d=root/kind;d.mkdir(exist_ok=True)
    for p in d.glob('part-*.bin'):p.unlink()
    parts=[]
    with after.open('rb') as f:
        while chunk:=f.read(40*1024*1024):
            name=f'part-{len(parts):03d}.bin';(d/name).write_bytes(chunk)
            parts.append(dict(path=name,size=len(chunk),sha256=hashlib.sha256(chunk).hexdigest()))
    m=dict(version=1,bytes=after.stat().st_size,sha256=sha(after),parts=parts,animations=names(b),nodes=len(b['nodes']),meshes=len(b['meshes']),extensions=b['extensionsUsed'])
    (d/'manifest.json').write_text(json.dumps(m,indent=2)+'\n')
    print(json.dumps(dict(sourceBytes=before.stat().st_size,**m),indent=2))
