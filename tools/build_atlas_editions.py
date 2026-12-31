"""Generate exact public static edition fingerprints from the reviewed offline allowlist.
Run after every app build / offline-assets.json update. No network or user files.
"""
import hashlib,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SLUGS=('calculator','snake','guess','checkers','todo','timer')
MAX_FILE=2*1024*1024
MAX_TOTAL=8*1024*1024
def digest(b):return hashlib.sha256(b).hexdigest()
def build():
 allow=json.loads((ROOT/'offline-assets.json').read_text())
 editions={}
 for slug in SLUGS:
  prefix=f'/apps/{slug}/'
  files=[]
  for path in sorted(set(allow[slug])):
   if path==prefix:continue
   if not path.startswith(prefix) or '..' in path:raise ValueError(path)
   rel=path[len(prefix):]
   # Do not publish or install app-specific workers in the virtual edition.
   if rel in ('sw.js','service-worker.js'):continue
   if re.search(r'(?:^|/)(?:api|server[^/]*|test[^/]*|node_modules|\.git|\.env[^/]*|secrets?)(?:/|\.|$)',rel,re.I):raise ValueError(path)
   if not re.fullmatch(r'(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+\.(?:html|js|mjs|css|svg|png|webp|jpe?g|woff2?|ttf|webmanifest|ico|mp3|wav)',rel):raise ValueError(path)
   p=ROOT/path[1:]
   if p.is_symlink() or not p.resolve().is_relative_to(ROOT/'apps'/slug):raise ValueError(path)
   data=p.read_bytes()
   if not 0<len(data)<=MAX_FILE:raise ValueError(f'Asset size: {path}')
   files.append({'path':rel,'size':len(data),'sha256':digest(data)})
  if not any(f['path']=='index.html' for f in files) or len(files)>100 or sum(f['size'] for f in files)>MAX_TOTAL:raise ValueError(slug)
  # This canonical descriptor can be independently recomputed by the SW.
  fp=digest(''.join(f"{f['path']}\t{f['size']}\t{f['sha256']}\n" for f in files).encode())
  editions[slug]={'id':fp,'files':files}
 return {'format':'mil1n-atlas-editions-1','editions':editions}
if __name__=='__main__':
 (ROOT/'atlas-editions.json').write_text(json.dumps(build(),indent=2)+'\n')
