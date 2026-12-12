"""Pack original launch bytes into shared, bounded gzip objects. Run at repo root."""
import gzip
import hashlib
import json
from collections import defaultdict
from pathlib import Path
import struct

ROOT = Path('assets/models')
DEST = ROOT / 'launch-gzip'
LIMIT = 5 * 1024**2
KINDS = ['launchpad', 'lunx-site-v60', 'lunx-booster-v60', 'lunx-upper-v60']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def build():
    # Identify image bytes only. Never rewrite GLB JSON, padding or geometry.
    manifests, images, parts = {}, defaultdict(list), []
    for kind in KINDS:
        path = ROOT / kind / 'manifest.json'
        doc = manifests[path] = json.loads(path.read_text())
        raw = b''.join((path.parent / p['path']).read_bytes() for p in doc['parts'])
        assert digest(raw) == doc['sha256'] and len(raw) == doc['bytes']
        length = struct.unpack_from('<I', raw, 12)[0]
        gltf = json.loads(raw[20:20+length])
        offset = 0
        for p in doc['parts']:
            stop = offset + p['size']
            assert digest(raw[offset:stop]) == p['sha256']
            for view in sorted({im['bufferView'] for im in gltf.get('images', [])}):
                v = gltf['bufferViews'][view]
                a = 28 + length + v.get('byteOffset', 0)
                b = a + v['byteLength']
                if offset <= a < b <= stop:
                    images[digest(raw[a:b])].append((len(parts), a-offset, b-offset))
            parts.append((p, raw[offset:stop]))
            offset = stop

    # Group only data needed by the same set of parts, so an independent
    # assembly load never has to retrieve the other assemblies.
    runs, groups = defaultdict(list), defaultdict(bytearray)
    saved = 0
    for image, refs in images.items():
        if len(refs) < 2:
            continue
        ids = tuple(sorted({r[0] for r in refs}))
        index, a, b = refs[0]
        where = len(groups[ids])
        groups[ids].extend(parts[index][1][a:b])
        for i, start, end in refs:
            assert parts[i][1][start:end] == parts[index][1][a:b]
            runs[i].append((start, end, ids, where))
        saved += (len(refs)-1)*(b-a)
    recipes = []
    for i, (p, raw) in enumerate(parts):
        private = (i,)
        cursor, recipe = 0, []
        for a, b, ids, where in sorted(runs[i]) + [(len(raw), len(raw), (), 0)]:
            assert a >= cursor
            if a > cursor:
                recipe.append((private, len(groups[private]), a-cursor))
                groups[private].extend(raw[cursor:a])
            if b > a:
                recipe.append((ids, where, b-a))
            cursor = b
        recipes.append(recipe)

    DEST.mkdir(exist_ok=True)
    resources, files = {}, {}
    for ids, data in groups.items():
        for i in range(0, len(data), LIMIT):
            chunk = data[i:i+LIMIT]
            packed = gzip.compress(chunk, compresslevel=9, mtime=0)
            key = digest(packed)
            path = DEST / (key + '.gz')
            path.write_bytes(packed)
            assert gzip.decompress(path.read_bytes()) == chunk
            files[key] = len(packed)
            resources[ids, i//LIMIT] = dict(id=key, size=len(packed), bytes=len(chunk), shared=len(ids)>1)

    for (p, raw), recipe in zip(parts, recipes):
        chunks, slices = [], []
        for ids, where, size in recipe:
            while size:
                block, offset = divmod(where, LIMIT)
                chunk = resources[ids, block]
                if chunk not in chunks:
                    chunks.append(chunk)
                take = min(size, LIMIT-offset)
                slices.append([chunks.index(chunk), offset, take])
                where += take
                size -= take
        decoded = [gzip.decompress((DEST / (c['id']+'.gz')).read_bytes()) for c in chunks]
        assert b''.join(decoded[i][a:a+n] for i, a, n in slices) == raw
        p.pop('transport', None)
        p['packed'] = dict(chunks=chunks, slices=slices)
    for path, doc in manifests.items():
        path.write_text(json.dumps(doc, indent=2)+'\n')
    print('Raw', sum(len(d) for p,d in parts), 'duplicate', saved,
          'wire', sum(files.values()), 'gzip objects', len(files))


if __name__ == '__main__':
    build()
