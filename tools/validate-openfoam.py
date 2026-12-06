#!/usr/bin/env python3
"""Independent exact ideal-gas Riemann pressure benchmark for OpenFOAM
rhoCentralFoam's standard 1D shock tube. Not a Falcon nozzle certification."""
import json,math,pathlib,re,sys
import numpy as np
case=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.parent.mkdir(parents=True,exist_ok=True)
def scalar(p,n=None):
 s=p.read_text()
 m=re.search(r'internalField\s+nonuniform\s+(?:List<scalar>|scalarField)\s+(\d+)\s*\((.*?)\)\s*;',s,re.S)
 if m:
  x=np.fromstring(m.group(2),sep=' ');assert len(x)==int(m.group(1));return x
 m=re.search(r'internalField\s+uniform\s+([-+0-9.eE]+)',s);assert m,p
 assert n is not None,p
 return np.full(n,float(m.group(1)))
if (case/'0/Cx').exists():
 x=scalar(case/'0/Cx');n=len(x)
else:
 # The stock case is a single uniform 1D hex block. Validate this
 # explicitly before reconstructing the cell-centre coordinates.
 mesh=(case/'system/blockMeshDict').read_text()
 mesh=re.sub(r'/\*.*?\*/|//[^\n]*','',mesh,flags=re.S)
 vertices=re.search(r'vertices\s*\((.*?)\)\s*;',mesh,re.S).group(1)
 xyz=np.array([[float(v) for v in s.split()] for s in re.findall(r'\(([^()]+)\)',vertices)])
 blocks=re.findall(r'hex\s*\([^)]*\)\s*\((\d+)\s+(\d+)\s+(\d+)\)\s*simpleGrading\s*\(\s*1\s+1\s+1\s*\)',mesh)
 assert len(blocks)==1,blocks
 nx,ny,nz=map(int,blocks[0]);assert ny==nz==1
 sm=re.search(r'(?:convertToMeters|scale)\s+([\d.eE+-]+)\s*;',mesh);s=float(sm.group(1)) if sm else 1
 a,b=xyz[:,0].min()*s,xyz[:,0].max()*s;n=nx;x=a+(np.arange(nx)+.5)*(b-a)/nx
order=np.argsort(x);x=x[order]
p0=scalar(case/'0/p',n)[order];T0=scalar(case/'0/T',n)[order]
thermo=(case/'constant/thermophysicalProperties').read_text()
mw=float(re.search(r'molWeight\s+([\d.]+)',thermo).group(1));cp=float(re.search(r'\bCp\s+([\d.]+)',thermo).group(1))
R=8314.46261815324/mw;g=cp/(cp-R)
j=int(np.argmax(abs(np.diff(p0))));x0=(x[j]+x[j+1])/2
pl,pr=float(p0[0]),float(p0[-1]);rl,rr=pl/(R*T0[0]),pr/(R*T0[-1]);assert pl>pr>0 and rl>0 and rr>0
assert np.allclose(p0[:j+1],pl) and np.allclose(p0[j+1:],pr)
al,ar=math.sqrt(g*pl/rl),math.sqrt(g*pr/rr)
def f(p,pk,rk,ak):
 if p>pk:return (p-pk)*math.sqrt(2/((g+1)*rk)/(p+(g-1)/(g+1)*pk))
 return 2*ak/(g-1)*((p/pk)**((g-1)/(2*g))-1)
lo,hi=pr,pl
for _ in range(90):
 mid=(lo+hi)/2
 if f(mid,pl,rl,al)+f(mid,pr,rr,ar)>0:hi=mid
 else:lo=mid
ps=(lo+hi)/2;us=.5*(f(ps,pr,rr,ar)-f(ps,pl,rl,al))
# Left rarefaction, contact, right shock. Pressure is continuous at contact.
ast=al*(ps/pl)**((g-1)/(2*g));head=-al;tail=us-ast;shock=ar*math.sqrt((g+1)/(2*g)*ps/pr+(g-1)/(2*g))
times=[]
for p in case.iterdir():
 if not p.is_dir():continue
 try:t=float(p.name)
 except ValueError:continue
 if t>0 and (p/'p').exists():times.append((t,p))
t,last=max(times);xi=(x-x0)/t
exact=np.where(xi<head,pl,np.where(xi<tail,pl*np.maximum(0,2/(g+1)-(g-1)*xi/((g+1)*al))**(2*g/(g-1)),np.where(xi<shock,ps,pr)))
p=scalar(last/'p',n)[order];assert np.isfinite(p).all() and np.min(p)>0
err=float(np.mean(abs(p-exact))/(pl-pr));assert err<.08,err
report={'solver':'OpenFOAM rhoCentralFoam','benchmark':'stock 1D shockTube compared to independent exact ideal-gas Riemann pressure','timeSeconds':t,'cells':n,'gamma':g,'normalizedMeanAbsolutePressureError':err,'starPressurePa':ps,'shockSpeedMps':shock,'scope':'inviscid shock tube only; not validated launch plume, chemistry, turbulence, heat transfer or water deluge','xM':x.tolist(),'pressurePa':p.tolist(),'exactPressurePa':exact.tolist()}
out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items() if k not in ('xM','pressurePa','exactPressurePa')},indent=2))
