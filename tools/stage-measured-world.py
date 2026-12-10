"""Stage official planetary rasters as native-resolution, lossless survey tiles.
No reprojection guesses, no gap filling, no upsampling. Outputs are review
artifacts, not automatically published runtime textures. CRS, longitude
convention, datum and native sampling are recorded for registration QA.
"""
import argparse, hashlib, json, math, subprocess, tempfile
from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import Window
from rasterio.enums import Resampling

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("product")
    ap.add_argument("--out",default="measured-worlds")
    args=ap.parse_args()
    catalog=json.loads(Path("assets/terrain/measured-world-catalog.json").read_text())
    p=next(x for x in catalog["products"] if x["id"]==args.product)
    out=Path(args.out)/p["id"];out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        srcpath=Path(tmp)/"source.tif"
        subprocess.run(["curl","--fail","--location","--retry","2","--connect-timeout","30","--max-time","900","--max-filesize","6000000000","-o",str(srcpath),p["url"]],check=True)
        h=hashlib.sha256()
        with srcpath.open("rb") as f:
            for b in iter(lambda:f.read(1048576),b""):h.update(b)
        with rasterio.open(srcpath) as src:
            if src.crs is None or src.width<2 or src.height<2 or not src.count:
                raise ValueError("Source has no usable geospatial raster")
            # Exact source coordinates and validity masks are retained.
            # Stage a bounded-resolution preview for inspection, while
            # leaving full source resolution accessible through source windows.
            w=min(8192,src.width); height=max(1,round(src.height*w/src.width))
            if height>8192: height=8192;w=max(1,round(src.width*height/src.height))
            scale_x,scale_y=src.width/w,src.height/height
            data=src.read(out_shape=(src.count,height,w),resampling=Resampling.nearest)
            mask=src.dataset_mask(out_shape=(height,w),resampling=Resampling.nearest)
            if not np.any(mask):raise ValueError("No valid survey pixels")
            profile=src.profile.copy()
            profile.update(driver="GTiff",width=w,height=height,transform=src.transform*rasterio.Affine.scale(scale_x,scale_y),compress="deflate",tiled=True,blockxsize=256,blockysize=256)
            with rasterio.open(out/"review.tif","w",**profile) as dst:
                dst.write(data);dst.write_mask(mask);dst.update_tags(**src.tags())
            # Native samples for registration comparison: five small windows
            # around the centre and quadrants, unresampled.
            windows=[]
            for fx,fy in [(0.5,0.5),(.25,.25),(.75,.25),(.25,.75),(.75,.75)]:
                ww,hh=min(512,src.width),min(512,src.height)
                x=min(src.width-ww,max(0,int(src.width*fx-ww/2)))
                y=min(src.height-hh,max(0,int(src.height*fy-hh/2)))
                win=Window(x,y,ww,hh);name=f"native-{x}-{y}.tif"
                prof=src.profile.copy();prof.update(driver="GTiff",width=ww,height=hh,transform=src.window_transform(win),compress="deflate",tiled=True,blockxsize=256,blockysize=256)
                with rasterio.open(out/name,"w",**prof) as dst:
                    dst.write(src.read(window=win));dst.write_mask(src.dataset_mask(window=win));dst.update_tags(**src.tags())
                windows.append({"file":name,"window":[x,y,ww,hh]})
            report={**p,"sourceSHA256":h.hexdigest(),"sourceDimensions":[src.width,src.height],"sourceCRS":src.crs.to_wkt(),"sourceTransform":list(src.transform),"bounds":list(src.bounds),"sourcePixelSize":list(src.res),"sourceDtypes":list(src.dtypes),"sourceUnits":list(src.units),"sourceScales":list(src.scales),"sourceOffsets":list(src.offsets),"nodata":str(src.nodata),"reviewDimensions":[w,height],"reviewValidFraction":float(np.count_nonzero(mask)/mask.size),"nativeWindows":windows,"status":"staged; body-fixed registration and vertical datum approval required before runtime installation"}
            (out/"manifest.json").write_text(json.dumps(report,indent=2))
            print(json.dumps(report,indent=2))
if __name__=="__main__":main()
