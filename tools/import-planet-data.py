#!/usr/bin/env python3
"""Import measured raster datasets. Never replace failed downloads with generated data."""
import json, math, pathlib, io, urllib.parse, urllib.request, concurrent.futures, tempfile
import numpy as np
from PIL import Image
import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
ROOT=pathlib.Path("assets"); HI=ROOT/"tex"/"hires"; DEM=ROOT/"terrain"
HI.mkdir(parents=True,exist_ok=True); DEM.mkdir(parents=True,exist_ok=True)
manifest=json.loads((HI/"manifest.json").read_text()) if (HI/"manifest.json").exists() else {}
def get(url):
 s=requests.Session();s.mount("https://",HTTPAdapter(max_retries=Retry(total=2,backoff_factor=.5,status_forcelist=[429,502,503,504])))
 r=s.get(url,timeout=(20,180),headers={"User-Agent":"Universe open-data importer/1.0"});r.raise_for_status();return r.content
def image(url):return Image.open(io.BytesIO(get(url)))
def globe(key,im,src,minimum=1024):
 im=im.convert("RGB");w,h=im.size
 if w<minimum or abs(w/h-2)>.06: raise ValueError(f"invalid {key} globe {w}x{h}")
 if w>8192:im=im.resize((8192,4096),Image.Resampling.LANCZOS)
 fn=key+".jpg";im.save(HI/fn,quality=91,optimize=True)
 manifest[key]={"file":fn,"width":im.width,"height":im.height,"source":src}
 print(key,im.size,src,flush=True)
def earth():
 base="https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a002900/a002915/"
 def hemisphere(side):
  try:return image(base+"bluemarble-"+side+"-4096.png").convert("RGB")
  except Exception:return image("https://svs.gsfc.nasa.gov/vis/a000000/a002900/a002915/bluemarble-"+side+"-4096.png").convert("RGB")
 west,east=hemisphere("west"),hemisphere("east")
 if west.size!=(4096,4096) or east.size!=west.size:raise ValueError("NASA source dimensions changed")
 im=Image.new("RGB",(8192,4096));im.paste(west,(0,0));im.paste(east,(4096,0))
 globe("earth",im,"NASA SVS Blue Marble #2915, Reto Stockli / NASA GSFC",8192)
def moon():
 globe("moon",image("https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_8k.tif"),"NASA LRO LROC CGI Moon Kit, SVS 4720",8192)
def planet(key,name,quality):
 globe(key,image(f"https://cloud.solarsystemscope.com/textures/download/{quality}_{name}.jpg"),"Solar System Scope / CC BY 4.0 (representative planetary map)")
def moonmaps(system,names):
 from urllib.parse import urljoin
 base=f"https://maps.jpl.nasa.gov/tmaps/{system}.html"
 soup=BeautifulSoup(get(base),"html.parser")
 for row in soup.find_all("tr"):
  cells=row.find_all("td")
  if len(cells)<3:continue
  name=cells[1].get_text(strip=True).lower()
  if name not in names:continue
  for link in cells[2].find_all("a",href=True):
   if "jpg" in link.get_text().lower() or link["href"].lower().endswith(".jpg"):
    try:globe(name,image(urljoin(base,link["href"])),"NASA JPL / Caltech / USGS Voyager mosaic (historic, incomplete coverage)")
    except Exception as e:print("moon map skipped",name,str(e))
    break
def grid(name,arr,span,source,res,site,lat,lon,albedo=None):
 arr=np.asarray(arr,dtype=float)
 if arr.shape!=(101,101) or not np.isfinite(arr).all():raise ValueError("invalid terrain")
 doc={"n":101,"span":span,"heights":np.round(arr,2).ravel().tolist(),"source":source,"resolution":res,"site":site,"latitude":lat,"longitude":lon}
 if albedo:doc["albedo"]=albedo
 (DEM/(name+".json")).write_text(json.dumps(doc,separators=(",",":")))
def earth_dem():
 # local x east / z south, LC-39A centered at x=16 z=-34
 lat,lon=28.6084,-80.6043;R=6378137.;span=680.;zoom=15;W=256*2**zoom
 xx,zz=np.meshgrid(np.linspace(-340,340,101)-16,np.linspace(-340,340,101)+34)
 la=lat-zz/R*180/math.pi;lo=lon+xx/(R*math.cos(math.radians(lat)))*180/math.pi
 u=(lo+180)/360*W;v=(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*W
 cache={}
 def tile(x,y):
  key=(x,y)
  if key not in cache:
   im=image(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png").convert("RGB");a=np.asarray(im,dtype=float);cache[key]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
  return cache[key]
 arr=np.empty_like(u)
 for j in range(101):
  for i in range(101):
   x,y=int(u[j,i]),int(v[j,i]);arr[j,i]=tile(x//256,y//256)[y%256,x%256]
 albedo=None
 try:
  params={"bbox":f"{lo.min()},{la.min()},{lo.max()},{la.max()}","bboxSR":"4326","imageSR":"4326","size":"1024,1024","format":"jpg","f":"image"}
  im=image("https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?"+urllib.parse.urlencode(params)).convert("RGB")
  if im.size!=(1024,1024):raise ValueError("imagery size")
  im.save(DEM/"earth.jpg",quality=90);albedo="earth.jpg"
 except Exception as e:print("NAIP imagery not imported",e)
 grid("earth",arr,span,"Mapzen / AWS open elevation tiles; imagery USGS National Map if present","zoom 15 grid; native DEM resolution varies","Kennedy Space Center LC-39A",lat,lon,albedo)
def lunar_dem():
 # The global 16 ppd LOLA data is too coarse for astronaut-scale relief. Use a real 120-km terrain overview, not fabricated 680-m detail.
 lat,lon=.674,23.473
 im=image("https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif")
 a=np.asarray(im,dtype=float)*.5-10000.;h,w=a.shape
 # source centered on longitude zero. sample ±60km around Apollo 11 site
 span=120000.;x,z=np.meshgrid(np.linspace(-span/2,span/2,101),np.linspace(-span/2,span/2,101))
 u=((lon+x/(1737400*math.cos(math.radians(lat)))*180/math.pi+180)%360)/360*(w-1)
 v=(90-lat+z/1737400*180/math.pi)/180*(h-1)
 out=a[np.clip(np.rint(v).astype(int),0,h-1),np.rint(u).astype(int)]
 grid("moon",out,span,"NASA LRO LOLA 16 pixels/degree","~1.9 km samples, local detail not resolved","Apollo 11 region, Mare Tranquillitatis",lat,lon)
def mars_dem():
 # Read a real regional window via range requests; do not fetch the entire global raster.
 import rasterio
 from rasterio.windows import from_bounds
 from rasterio.warp import transform
 url="https://planetarymaps.usgs.gov/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif";lat,lon=18.4447,77.4508;span=120000.
 with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",GDAL_HTTP_TIMEOUT="60",GDAL_HTTP_MAX_RETRY="2",CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif"):
  with rasterio.open(url) as ds:
   if ds.crs and ds.crs.is_geographic:
    delta=span/2/3389500*180/math.pi;bounds=(lon-delta/math.cos(math.radians(lat)),lat-delta,lon+delta/math.cos(math.radians(lat)),lat+delta)
   else:
    # USGS global simple cylindrical centered at 0 longitude
    R=3389500.;cx=math.radians(lon)*R;cy=math.radians(lat)*R;bounds=(cx-span/2,cy-span/2,cx+span/2,cy+span/2)
   out=ds.read(1,window=from_bounds(*bounds,transform=ds.transform),out_shape=(101,101),resampling=rasterio.enums.Resampling.bilinear,masked=True)
   if np.ma.getmaskarray(out).any():raise ValueError("missing MOLA cells")
   grid("mars",out,span,"NASA MGS MOLA / USGS 463m DEM","463 m source, resampled","Jezero Crater overview",lat,lon)
jobs=[("NASA Earth",earth),("NASA Moon",moon),("Earth DEM",earth_dem),("Moon DEM",lunar_dem),("Mars DEM",mars_dem)]
for key,name,q in [("mercury","mercury","8k"),("venus","venus_atmosphere","4k"),("mars","mars","8k"),("jupiter","jupiter","8k"),("saturn","saturn","8k"),("uranus","uranus","2k"),("neptune","neptune","2k")]:
 jobs.append((key,lambda k=key,n=name,q=q:planet(k,n,q)))
jobs.extend([("Jovian moons",lambda:moonmaps("jupiter",{"io","europa","ganymede","callisto"})),("Saturn moons",lambda:moonmaps("saturn",{"mimas","enceladus","tethys","dione","rhea","iapetus"})),("Triton",lambda:moonmaps("neptune",{"triton"}))])
# Run independently; a missing source is reported and cannot overwrite a valid prior file.
for name,fn in jobs:
 try:fn()
 except Exception as e:print("SOURCE UNAVAILABLE:",name,repr(e),flush=True)
(HI/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
if not manifest:raise RuntimeError("No imagery available")
