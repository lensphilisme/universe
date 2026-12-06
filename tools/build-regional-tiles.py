#!/usr/bin/env python3
"""Build local OGC 3D Tiles 1.1 GLBs from the actual surveyed LC-39A DEM.
Coordinates are local east/up/south in glTF and ENU in tileset (Y-up conversion).
Mapzen elevations are retained; no invented topography. Existing pad grading
matches the simulator. WGS84 transform is approximate (no geoid correction)."""
import json, math, pathlib, struct, io
from PIL import Image
d=json.loads(pathlib.Path('assets/terrain/earth.json').read_text())
N=d['n'];span=d['span'];heights=d['heights'];out=pathlib.Path('assets/terrain-tiles/earth-lc39a');out.mkdir(parents=True,exist_ok=True)
image=Image.open('assets/terrain/'+d['albedo']).convert('RGB')
def sample(x,z):
    u=max(0,min(N-1,(x/span+.5)*(N-1)));v=max(0,min(N-1,(z/span+.5)*(N-1)))
    i=min(N-2,int(u));j=min(N-2,int(v));a=u-i;b=v-j
    return (1-b)*((1-a)*heights[j*N+i]+a*heights[j*N+i+1])+b*((1-a)*heights[(j+1)*N+i]+a*heights[(j+1)*N+i+1])
def graded(x,z):
    h=sample(x,z)
    for xx,zz,r in [(16,-34,24),(47,12,17)]:
        dist=math.hypot(x-xx,z-zz)
        if dist<r:
            t=max(0,min(1,(dist-r*.5)/(r*.5)));w=1-t*t*(3-2*t)
            h=h*(1-w)+sample(xx,zz)*w
    dist=max(abs(x-16),abs(z+34));t=max(0,min(1,(dist-39)/21));w=t*t*(3-2*t)
    return sample(16,-34)*(1-w)+h*w
def mesh(x0,z0,size,name,level):
    n=33;pos=[];uv=[];indices=[]
    for j in range(n):
        for i in range(n):
            x=x0+size*i/(n-1);z=z0+size*j/(n-1)
            pos.extend([x,graded(x,z),z]);uv.extend([i/(n-1),j/(n-1)])
    for j in range(n-1):
        for i in range(n-1):
            a=j*n+i;b=a+1;c=a+n;dd=c+1
            indices.extend([a,c,b,b,c,dd])
    # Smooth vertex normals from surveyed gradients.
    normals=[]
    for i in range(0,len(pos),3):
        x,y,z=pos[i:i+3];e=1
        dx=(graded(x+e,z)-graded(x-e,z))/(2*e);dz=(graded(x,z+e)-graded(x,z-e))/(2*e)
        length=math.sqrt(dx*dx+1+dz*dz);normals.extend([-dx/length,1/length,-dz/length])
    w,h=image.size;crop=(round((x0/span+.5)*w),round((z0/span+.5)*h),round(((x0+size)/span+.5)*w),round(((z0+size)/span+.5)*h))
    im=image.crop(crop);im.thumbnail((512,512),Image.Resampling.LANCZOS);jpg=io.BytesIO();im.save(jpg,format='JPEG',quality=88)
    data=bytearray();views=[]
    def append(blob,target=None):
        while len(data)%4:data.append(0)
        idx=len(views);v={'buffer':0,'byteOffset':len(data),'byteLength':len(blob)}
        if target:v['target']=target
        views.append(v);data.extend(blob);return idx
    def floats(seq):return struct.pack('<'+'f'*len(seq),*seq)
    p=append(floats(pos),34962);normal=append(floats(normals),34962);tex=append(floats(uv),34962);ind=append(struct.pack('<'+'H'*len(indices),*indices),34963);img=append(jpg.getvalue())
    mins=[min(pos[k::3]) for k in range(3)];maxs=[max(pos[k::3]) for k in range(3)]
    doc={'asset':{'version':'2.0','generator':'Universe measured terrain tiles'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}],'materials':[{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}],'textures':[{'source':0}],'images':[{'bufferView':img,'mimeType':'image/jpeg'}],'bufferViews':views,'buffers':[{'byteLength':len(data)}],'accessors':[{'bufferView':p,'componentType':5126,'count':n*n,'type':'VEC3','min':mins,'max':maxs},{'bufferView':normal,'componentType':5126,'count':n*n,'type':'VEC3'},{'bufferView':tex,'componentType':5126,'count':n*n,'type':'VEC2'},{'bufferView':ind,'componentType':5123,'count':len(indices),'type':'SCALAR'}]}
    jb=json.dumps(doc,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4);data+=b'\0'*((-len(data))%4)
    raw=struct.pack('<4sII',b'glTF',2,12+8+len(jb)+8+len(data))+struct.pack('<I4s',len(jb),b'JSON')+jb+struct.pack('<I4s',len(data),b'BIN\0')+data
    (out/(name+'.glb')).write_bytes(raw)
    # Bounding volume in tileset local ENU (glTF y-up -> tiles z-up).
    low=min(heights)-1;high=max(heights)+1
    return {'boundingVolume':{'box':[x0+size/2,-z0-size/2,(low+high)/2,size/2,0,0,0,size/2,0,0,0,(high-low)/2]},'geometricError':0 if level==2 else size/32,'refine':'REPLACE','content':{'uri':name+'.glb'}}
def build(x,z,size,name,level):
    tile=mesh(x,z,size,name,level)
    if level<2:tile['children']=[build(x+i*size/2,z+j*size/2,size/2,name+str(j*2+i),level+1) for j in range(2) for i in range(2)]
    return tile
root=build(-span/2,-span/2,span,'t',0)
lat,lon=map(math.radians,[d['latitude'],d['longitude']]);a=6378137.;e2=6.69437999014e-3;nu=a/math.sqrt(1-e2*math.sin(lat)**2)
east=[-math.sin(lon),math.cos(lon),0];north=[-math.sin(lat)*math.cos(lon),-math.sin(lat)*math.sin(lon),math.cos(lat)];up=[math.cos(lat)*math.cos(lon),math.cos(lat)*math.sin(lon),math.sin(lat)]
origin=[nu*up[0]-16*east[0]-34*north[0],nu*up[1]-16*east[1]-34*north[1],nu*(1-e2)*up[2]-16*east[2]-34*north[2]]
root['transform']=east+[0]+north+[0]+up+[0]+origin+[1]
manifest={'asset':{'version':'1.1'},'geometricError':span/16,'root':root,'extras':{'source':d['source'],'site':d['site'],'spanM':span,'nativeResolution':d['resolution'],'datum':'source orthometric elevation, approximate WGS84 anchor; no geoid correction'}}
(out/'tileset.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Generated',len(list(out.glob('*.glb'))),'surveyed regional tiles')
