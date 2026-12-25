#!/usr/bin/env python3
"""Restore 148 KTX2/gpu-candidate binaries omitted by UTF-8 snapshot push, then restore this script."""
import base64,hashlib,io,pathlib,subprocess,tarfile
import requests
URLS=['https://muse.ai/files/1476624312206095/1726842322133731/tiaq5o0e8ibu1yniw0h6sisq/ktx2-20mb.part-00', 'https://muse.ai/files/1476624312206095/4807036579583205/06t3g2z5md2ag46xfjipg7o3/ktx2-20mb.part-01', 'https://muse.ai/files/1476624312206095/1751269489966111/gd4gwrn06u077o2azf89l9p6/ktx2-20mb.part-02', 'https://muse.ai/files/1476624312206095/1213694731000405/490wqkiik71u7pmxcrsh32ny/ktx2-20mb.part-03', 'https://muse.ai/files/1476624312206095/1742677310797454/fyln9mzomw5f4b09o8zrrp50/ktx2-20mb.part-04', 'https://muse.ai/files/1476624312206095/1193504856744286/m6q2k9k0w0ws2x88y5gv14h5/ktx2-20mb.part-05', 'https://muse.ai/files/1476624312206095/1180022211499593/uk0giton8go0ymwwi6x6rkj6/ktx2-20mb.part-06', 'https://muse.ai/files/1476624312206095/1793131721777425/1yq1v5mb1ukjfo9bpsc4clnp/ktx2-20mb.part-07', 'https://muse.ai/files/1476624312206095/2668242750315892/7a764psbwaeoxrzy5bidpvfv/ktx2-20mb.part-08', 'https://muse.ai/files/1476624312206095/1699824801786557/a2or3wc6vtclrs5djlbs5oj2/ktx2-20mb.part-09', 'https://muse.ai/files/1476624312206095/1617832936815614/r9e9r60xtu8dbbgy4gxfdo8d/ktx2-20mb.part-10', 'https://muse.ai/files/1476624312206095/1182335258092956/0a82ttzarleyxb3apdqmezue/ktx2-20mb.part-11', 'https://muse.ai/files/1476624312206095/2353739531867023/3q4sw5pvbz55yfkv23lscct0/ktx2-20mb.part-12']
data=b"".join(requests.get(u,timeout=300).content for u in URLS)
assert hashlib.sha256(data).hexdigest()=="edf4314c58a47178bfef68b7b7c88f00dcacf425267e654af3f56bb244aabe20", "tar sha256 mismatch"
with tarfile.open(fileobj=io.BytesIO(data)) as t:
    members=t.getmembers()
    assert len(members)==148, len(members)
    t.extractall(".")
pathlib.Path("tools/import-detail-maps.py").write_bytes(base64.b64decode("IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJGZXRjaCBnZW51aW5lIDRLIG5vcm1hbCBtYXBzIGZvciBnZW5lcmljIG1hdGVyaWFsIGRldGFpbCwgbm90IHZlaGljbGUgcGhvdG9ncmFwaHMuIiIiCmltcG9ydCByZXF1ZXN0cyx6aXBmaWxlLGlvLHBhdGhsaWIsanNvbgpmcm9tIFBJTCBpbXBvcnQgSW1hZ2UKb3V0PXBhdGhsaWIuUGF0aCgnYXNzZXRzL2xpZ2h0aW5nL2RldGFpbCcpO291dC5ta2RpcihwYXJlbnRzPVRydWUsZXhpc3Rfb2s9VHJ1ZSkKcz1yZXF1ZXN0cy5TZXNzaW9uKCk7cy5oZWFkZXJzWydVc2VyLUFnZW50J109J1VuaXZlcnNlIG9wZW4tc291cmNlIGVkdWNhdGlvbmFsIHNpbXVsYXRvcicKc291cmNlcz1bXQpkZWYgc2F2ZShuYW1lLHJhdyxzb3VyY2UpOgogaW09SW1hZ2Uub3Blbihpby5CeXRlc0lPKHJhdykpLmNvbnZlcnQoJ1JHQicpO2Fzc2VydCBtaW4oaW0uc2l6ZSk+PTQwOTYsaW0uc2l6ZQogaW0uc2F2ZShvdXQvbmFtZSxxdWFsaXR5PTk2LHN1YnNhbXBsaW5nPTApO3NvdXJjZXMuYXBwZW5kKHsnZmlsZSc6bmFtZSwnc291cmNlJzpzb3VyY2UsJ3NpemUnOmxpc3QoaW0uc2l6ZSksJ2xpY2Vuc2UnOidDQzAnLCd1c2UnOidnZW5lcmljIG1hdGVyaWFsIG5vcm1hbCBkZXRhaWwsIG5vdCBGYWxjb24tc3BlY2lmaWMgcGhvdG9ncmFwaGljIGRhdGEnfSkKcj1zLmdldCgnaHR0cHM6Ly9hbWJpZW50Y2cuY29tL2dldD9maWxlPU1ldGFsMDUyQV80Sy1KUEcuemlwJyx0aW1lb3V0PTE4MCk7ci5yYWlzZV9mb3Jfc3RhdHVzKCkKd2l0aCB6aXBmaWxlLlppcEZpbGUoaW8uQnl0ZXNJTyhyLmNvbnRlbnQpKSBhcyB6Ogogbj1uZXh0KHggZm9yIHggaW4gei5uYW1lbGlzdCgpIGlmICdOb3JtYWxHTCcgaW4geCBhbmQgeC5sb3dlcigpLmVuZHN3aXRoKCcuanBnJykpO3NhdmUoJ3N0ZWVsLW5vcm1hbC5qcGcnLHoucmVhZChuKSwnaHR0cHM6Ly9hbWJpZW50Y2cuY29tL3ZpZXc/aWQ9TWV0YWwwNTJBJykKcj1zLmdldCgnaHR0cHM6Ly9hcGkucG9seWhhdmVuLmNvbS9maWxlcy9yb3VnaF9jb25jcmV0ZScsdGltZW91dD02MCk7ci5yYWlzZV9mb3Jfc3RhdHVzKCk7dXJsPXIuanNvbigpWydub3JfZ2wnXVsnNGsnXVsnanBnJ11bJ3VybCddCnI9cy5nZXQodXJsLHRpbWVvdXQ9MTgwKTtyLnJhaXNlX2Zvcl9zdGF0dXMoKTtzYXZlKCdjb25jcmV0ZS1ub3JtYWwuanBnJyxyLmNvbnRlbnQsJ2h0dHBzOi8vcG9seWhhdmVuLmNvbS9hL3JvdWdoX2NvbmNyZXRlJykKKG91dC8nbWFuaWZlc3QuanNvbicpLndyaXRlX3RleHQoanNvbi5kdW1wcyhzb3VyY2VzLGluZGVudD0yKSsnXG4nKQpwcmludChqc29uLmR1bXBzKHNvdXJjZXMpKQo="))
def run(*a): subprocess.run(a,check=True)
run("git","config","user.name","github-actions[bot]")
run("git","config","user.email","41898282+github-actions[bot]@users.noreply.github.com")
run("git","add","assets","tools/import-detail-maps.py")
run("git","commit","-m","Restore 148 KTX2/gpu-candidate binary packages omitted by snapshot push")
for attempt in range(3):
    run("git","fetch","origin","main")
    run("git","rebase","origin/main")
    if subprocess.run(["git","push","origin","HEAD:main"]).returncode==0: break
else: raise SystemExit("push failed")
print("KTX2-148 restored and pushed")
