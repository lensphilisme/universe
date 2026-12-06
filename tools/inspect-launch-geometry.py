#!/usr/bin/env python3
"""Inspect the original pad geometry and V60 texture metadata without loading vertices."""
import pathlib,json,struct,collections,math
from PIL import Image
import numpy as np,io
root=pathlib.Path('assets/models')
def read(kind):
 p=root/kind;manifest=json.loads((p/'manifest.json').read_text())
 with (p/manifest['parts'][0]['path']).open('rb') as f:
  magic,v,total,n,typ=struct.unpack('<4sIIII',f.read(20));assert magic==b'glTF'
  return json.loads(f.read(n))
def matrix(n):
 if 'matrix' in n:return np.array(n['matrix']).reshape((4,4),order='F')
 x,y,z,w=n.get('rotation',[0,0,0,1]);m=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w,0],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w,0],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y,0],[0,0,0,1]],float)
 m[:3,:3]=m[:3,:3]@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
d=read('launchpad');rows=[]
def walk(i,parent):
 n=d['nodes'][i];m=parent@matrix(n)
 if 'mesh' in n:
  for p in d['meshes'][n['mesh']]['primitives']:
   a=d['accessors'][p['attributes']['POSITION']]
   if 'min' not in a:continue
   lo,hi=a['min'],a['max']
   pts=np.array([m@np.array([x,y,z,1.]) for x in [lo[0],hi[0]] for y in [lo[1],hi[1]] for z in [lo[2],hi[2]]])[:,:3]
   rows.append({'name':n.get('name',''),'mesh':d['meshes'][n['mesh']].get('name',''),'min':pts.min(axis=0).round(3).tolist(),'max':pts.max(axis=0).round(3).tolist()})
 for c in n.get('children',[]):walk(c,m)
for i in d['scenes'][d.get('scene',0)]['nodes']:walk(i,np.eye(4))
lo=np.min([x['min'] for x in rows],axis=0);hi=np.max([x['max'] for x in rows],axis=0)
print('PAD GLOBAL BOUNDS',lo,hi,'span',hi-lo)
print('LARGEST FOOTPRINTS',json.dumps(sorted(rows,key=lambda x:(x['max'][0]-x['min'][0])*(x['max'][2]-x['min'][2]),reverse=True)[:22]))
print('HIGHEST PARTS',json.dumps(sorted(rows,key=lambda x:x['max'][1],reverse=True)[:12]))
for i in d['scenes'][d.get('scene',0)]['nodes']:
 n=d['nodes'][i]
 if n.get('name') in ('pad_apron','env_terrain','env_roads','env_asphalt_ring','env_pad_detail','env_dl_mast_ne','env_dl_watertower'):
  rows=[];walk(i,np.eye(4))
  if rows:print('ROOT DETAIL',n.get('name'), 'transform',json.dumps({k:n[k] for k in ('matrix','translation','rotation','scale') if k in n}), 'accessor bounds',np.min([x['min'] for x in rows],axis=0),np.max([x['max'] for x in rows],axis=0))

# Inspect actual encoded image dimensions from the complete master and pad.
def texture_audit(kind):
 p=root/kind;mf=json.loads((p/'manifest.json').read_text())
 import tempfile
 with tempfile.TemporaryFile() as f:
  for part in mf['parts']:
   with (p/part['path']).open('rb') as q:
    import shutil
    shutil.copyfileobj(q,f)
  f.seek(12);n,t=struct.unpack('<II',f.read(8));d=json.loads(f.read(n));bn,bt=struct.unpack('<II',f.read(8));start=f.tell()
  images=[]
  for i,im in enumerate(d.get('images',[])):
   if 'bufferView' not in im:continue
   v=d['bufferViews'][im['bufferView']];f.seek(start+v.get('byteOffset',0));raw=f.read(v['byteLength'])
   try:
    with Image.open(io.BytesIO(raw)) as pic:images.append({'name':im.get('name',str(i)),'size':list(pic.size)})
   except Exception:pass
  print(kind,'IMAGE DIMENSIONS',json.dumps(images))
  print(kind,'MATERIALS',len(d.get('materials',[])),'IMAGE COUNT',len(images))
texture_audit('launchpad')
texture_audit('falcon-v60')
