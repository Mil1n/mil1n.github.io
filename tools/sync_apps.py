#!/usr/bin/env python3
"""Stage new browser snapshots from the allowlisted public Mil1n repositories.

Run --plan to check source HEADs. Run --apply [--repo NAME ...] to build changed
apps into this local portal checkout, leaving publishing and browser verification
to the caller. No GitHub token, private repository, or remote mutation is used.
"""
from pathlib import Path
import argparse, datetime, json, os, re, shutil, subprocess, tempfile, urllib.request, concurrent.futures, base64, hashlib

from build_echo_portal import build_echo
from build_atlas_editions import build as build_atlas_editions

ROOT=Path(__file__).resolve().parents[1]
APP_DIRS={
 'Radio-Online':('radio',['assets','js','css']),
 'Tic-Tac-Toe-Game':('neo-tac',['assets','src']),
 'Password-Generator':('password',['fonts','vendor']),
 'Snake-Game':('snake',[]),
 'Weather-Pulse':('weather',['modules']),
 'To-Do':('todo',[]),
 'Ultimate-Timer':('timer',['assets','icons','js']),
 'Calculator':('calculator',['fonts','src']),
 'Global-Converter':('converter',['fonts','icons','src']),
 'Guess-The-Number-Game':('guess',['assets']),
 'Calculator-BMI':('bmi',['assets','src']),
 'my-project':('project-board',[]),
 'Dev-Center':('project-board',[]),
 'captcha':('captcha',['widget']),
 'Chat-Bot-Hacker':('cybersec',[]),
 'Checkers':('checkers',['src']),
 'MAISON-ROYALE':('maison',[]),
 '3D-Game-Vector':('vector',None),
 'Echo-Arena-Survival':('echo-arena',None),
 'Chess':('chess',None),
 'Habit-Tracker':('habits',None),
 'Chat-Bot':('milo',None),
}
EXT={'.html','.css','.js','.mjs','.json','.webmanifest','.svg','.png','.webp','.jpg','.jpeg','.ico','.woff','.woff2','.ttf','.txt','.md','.license'}
OWNER='Mil1n'
def cmd(*args,cwd=None,env=None):
 return subprocess.check_output(args,cwd=cwd,env=env,text=True,stderr=None).strip()
def public_catalog(local=None):
 if local:
  # The caller may supply a fresh authenticated GitHub connector repository listing.
  rows=json.loads(Path(local).read_text());return {v["name"]:v for v in rows if v.get("owner",{}).get("login","").lower()==OWNER.lower() and v.get("visibility")=="public"}
 request=urllib.request.Request('https://api.github.com/users/Mil1n/repos?type=owner&per_page=100',headers={'Accept':'application/vnd.github+json','User-Agent':'MIL1N-OS-snapshot-builder'})
 with urllib.request.urlopen(request,timeout=20) as r:rows=json.load(r)
 if not isinstance(rows,list):raise RuntimeError('No valid public repository listing')
 return {v['name']:v for v in rows if v.get('owner',{}).get('login','').lower()==OWNER.lower() and v.get('private') is False and v.get('visibility','public')=='public'}
def remote_head(p,public):
 name=p['repo'];branch=p['branch']
 if name not in APP_DIRS or p['slug']!=APP_DIRS[name][0] or name not in public:raise RuntimeError('Not an allowlisted public project: '+name)
 if not re.fullmatch(r'[A-Za-z0-9._/-]+',branch) or branch.startswith('-') or '..' in branch:raise RuntimeError('Invalid branch')
 ref=cmd('git','ls-remote','--heads',f'https://github.com/{OWNER}/{name}.git','refs/heads/'+branch)
 sha=ref.split()[0];assert re.fullmatch(r'[a-f0-9]{40}',sha),ref
 return sha
def copy_licenses(src,dst,deps=None):
 for p in src.iterdir():
  if p.is_file() and re.match(r'^(licen[cs]e|(?:third.party.)?notice|copying)(?:[._-].*)?$',p.name,re.I):shutil.copy2(p,dst/p.name)
 if deps:
  d=dst/'third-party-licenses';d.mkdir(exist_ok=True)
  for dep in deps:
   pkg=src/'node_modules'/dep
   if not pkg.is_dir():continue
   for p in pkg.iterdir():
    if p.is_file() and p.name.lower().startswith(('license','copying','notice')):
     shutil.copy2(p,d/(dep.replace('/','-').replace('@','')+'-'+p.name))
def copy_static(src,dst,name,dirs):
 for f in subprocess.check_output(['git','-C',str(src),'ls-files','-z']).decode().split('\0'):
  if not f:continue
  p=Path(f);n=p.name
  if name=='MAISON-ROYALE' and f not in ('index.html','icon.svg','LICENSE','THIRD_PARTY_NOTICES.txt','README.md'):continue
  if len(p.parts)>1 and p.parts[0] not in dirs:continue
  if p.suffix.lower() not in EXT and not re.search(r'licen[cs]e|notice',n,re.I):continue
  if len(p.parts)==1 and (n in ('server.js','server.mjs','package.json','package-lock.json','tests.html','test-core.js','test-engine.js','test-server.js') or '.test.' in n or n.startswith('test-')):continue
  if n=='README.md' and name!='MAISON-ROYALE':continue
  if p.is_absolute() or '..' in p.parts or any(x.startswith('.') for x in p.parts) or src.joinpath(p).is_symlink():raise RuntimeError('Unexpected path '+f)
  target=dst/p;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src/p,target)
def unpack_maison_assets(dst):
 # Byte-for-byte extraction of existing embedded graphics and fonts only.
 # Source assets/author's artwork and licensing stay unchanged; no audio is generated or fetched.
 html=dst/'index.html';text=html.read_text();folder=dst/'embedded';folder.mkdir(exist_ok=True)
 types={'image/webp':'webp','image/jpeg':'jpg','font/woff':'woff'}
 def extract(match):
  kind=match.group(1)
  if kind not in types:return match.group(0)
  data=base64.b64decode(match.group(2),validate=True)
  name=hashlib.sha256(data).hexdigest()[:16]+'.'+types[kind]
  (folder/name).write_bytes(data)
  return 'embedded/'+name
 html.write_text(re.sub(r'data:([\w+./-]+);base64,([A-Za-z0-9+/=]+)',extract,text))
def build_bundled(src,dst,name,tmp):
 env={k:v for k,v in os.environ.items() if not re.search(r'TOKEN|SECRET|PASSWORD|API_KEY|AUTHORIZATION|CREDENTIAL',k,re.I)}
 env.update({'npm_config_cache':str(tmp/'npm-cache'),'XDG_CACHE_HOME':str(tmp/'cache'),'XDG_DATA_HOME':str(tmp/'data')})
 if name=='Echo-Arena-Survival':
  cmd('pnpm','--store-dir='+str(tmp/'pnpm'),'install','--frozen-lockfile','--ignore-scripts',cwd=src,env=env)
  return build_echo(src,dst,env,cmd('git','rev-parse','HEAD',cwd=src))
 if name=='3D-Game-Vector':
  cmd('pnpm','--store-dir='+str(tmp/'pnpm'),'install','--frozen-lockfile','--ignore-scripts',cwd=src,env=env)
  cmd('pnpm','run','build',cwd=src,env=env)
 else:
  cmd('npm','ci','--ignore-scripts','--no-audit','--no-fund',cwd=src,env=env)
  if name=='Habit-Tracker':
   cmd('npm','exec','--','tsc','-b',cwd=src,env=env);cmd('npm','exec','--','vite','build','--base=./',cwd=src,env=env)
  else:cmd('npm','run','build',cwd=src,env=env)
 if any(x.is_symlink() for x in (src/'dist').rglob('*')):raise RuntimeError('Unexpected symlink in compiled output')
 shutil.copytree(src/'dist',dst,dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.map'),symlinks=False)
 pkg=json.loads((src/'package.json').read_text());deps=list(pkg.get('dependencies',{}))
 copy_licenses(src,dst,deps)
 if name=='3D-Game-Vector':
  for p in (dst/'assets').glob('*.js'):p.write_text(re.sub(r'\n?//# sourceMappingURL=.*$','',p.read_text()))
 if name=='Chess':
  shutil.copy2(src/'README.md',dst/'README.md')
  names=['knight.svg','vector.svg','daily.svg','main.css','main.js','sw.js','stockfish-19-lite-single.js','stockfish-license.txt']
  for f in ('index.html','main.js','sw.js'):
   p=dst/f;t=p.read_text()
   for n in names:t=t.replace('/'+n,'/apps/chess/'+n)
   if f=='sw.js':
    m=re.match(r'(const cacheName=.*?, assets=)(\[.*?\]);',t,re.S)
    if not m:raise RuntimeError('Unexpected Stockfish service worker format')
    old=json.loads(m.group(2));fixed=[x if x.startswith('/apps/chess/') else '/apps/chess'+x for x in old]
    t=t[:m.start(2)]+json.dumps(fixed)+t[m.end(2):]
   p.write_text(t)
 if name=='Habit-Tracker':
  for p in [dst/'index.html',*list((dst/'assets').glob('*.js')),dst/'manifest.webmanifest']:
   t=p.read_text()
   for n in ['icon.svg','icon-192.png','icon-512.png','manifest.webmanifest','sw.js']:t=re.sub(r'(?<![.\w/])/'+re.escape(n),'/apps/habits/'+n,t)
   if p.suffix=='.webmanifest':
    m=json.loads(t);m.update(id='/apps/habits/',start_url='/apps/habits/',scope='/apps/habits/')
    for s in m.get('shortcuts',[]):s['url']='/apps/habits/'+s['url'].lstrip('/')
    t=json.dumps(m,ensure_ascii=False,indent=2)
   p.write_text(t)
  worker=(src/'scripts/worker.js').read_text().replace("url.pathname === '/' ? '/index.html'","url.pathname === '/apps/habits/' ? '/apps/habits/index.html'").replace("openWindow('/#today')","openWindow('/apps/habits/#today')")
  assets=['/apps/habits/'+p.relative_to(dst).as_posix() for p in dst.rglob('*') if p.is_file()]
  (dst/'sw.js').write_text('const CACHE="better-shell-mil1n-'+cmd('git','rev-parse','--short','HEAD',cwd=src)+'";\nconst ASSETS='+json.dumps(assets)+';\n'+worker)
 return pkg.get('version')
def build(p,sha):
 name=p['repo'];slug,dirs=APP_DIRS[name]
 with tempfile.TemporaryDirectory(prefix='mil1n-build-') as td:
  tmp=Path(td);src=tmp/'source';dst=tmp/'browser'
  cmd('git','clone','--quiet','--depth=1','--branch',p['branch'],f'https://github.com/{OWNER}/{name}.git',str(src))
  if cmd('git','rev-parse','HEAD',cwd=src)!=sha:raise RuntimeError('Branch moved; retry after reading new HEAD')
  dst.mkdir()
  version=None
  if dirs is None:version=build_bundled(src,dst,name,tmp)
  else:
   copy_static(src,dst,name,dirs);copy_licenses(src,dst)
   if name=='MAISON-ROYALE':unpack_maison_assets(dst)
   if (src/'package.json').is_file():version=json.loads((src/'package.json').read_text()).get('version')
  if not (dst/'index.html').is_file():raise RuntimeError('No browser entry point')
  forbidden=('node_modules','.git','.env','id_rsa','id_ed25519')
  for f in dst.rglob('*'):
   if f.is_symlink() or any(x in forbidden or x.startswith('.env.') or x.endswith(('.pem','.key')) for x in f.relative_to(dst).parts):raise RuntimeError('Unexpected sensitive or build path: '+str(f))
  source=f'Source: https://github.com/{OWNER}/{name}/tree/{sha}\nSnapshot: {sha}\nPublic browser build; original licenses retained.\n'
  if name=='Chess':source+='Stockfish.js is GPLv3; see bundled license and README for corresponding source links.\n'
  (dst/'SOURCE.txt').write_text(source)
  target=ROOT/'apps'/slug
  # Retain previously distributed third-party notices that the latest bundler
  # may no longer locate (for example, transitive npm dependencies).
  if target.is_dir() and not target.is_symlink():
   for old in target.iterdir():
    if old.is_file() and not old.is_symlink() and re.search(r'licen[cs]e|notice|copying',old.name,re.I) and not (dst/old.name).exists():shutil.copy2(old,dst/old.name)
  previous=target/'third-party-licenses'
  if previous.is_dir() and not previous.is_symlink():
   notices=dst/'third-party-licenses';notices.mkdir(exist_ok=True)
   for old in previous.iterdir():
    if old.is_file() and not old.is_symlink() and re.search(r'licen[cs]e|notice|copying',old.name,re.I) and not (notices/old.name).exists():shutil.copy2(old,notices/old.name)
  # Only the single known app directory is replaced, and only after the stage succeeds.
  if target.exists():shutil.rmtree(target)
  shutil.copytree(dst,target)
  return version
def sync_offline_manifest():
 # A derived allowlist for the optional static offline cache. Do not retain old
 # file names if a browser build's structure changes.
 target=ROOT/'offline-assets.json'
 if not target.is_file():return
 exts={'.html','.js','.mjs','.css','.svg','.png','.webp','.jpg','.jpeg','.woff','.woff2','.ttf','.webmanifest','.ico','.mp3','.wav','.json'}
 out={}
 for slug in ('calculator','snake','guess','checkers','todo','timer'):
  folder=ROOT/'apps'/slug
  paths=[]
  for file in folder.rglob('*'):
   if not file.is_file() or file.suffix.lower() not in exts:continue
   rel=file.relative_to(ROOT).as_posix()
   if any(x in file.parts for x in ('tests','test','docs','node_modules','api')) or file.name in ('package.json','package-lock.json','server.js','server.mjs'):continue
   if re.fullmatch(r'apps/(?:calculator|snake|guess|checkers|todo|timer)/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+',rel) and '..' not in rel and '/server' not in rel and '/test' not in rel:paths.append('/'+rel)
  out[slug]=['/apps/'+slug+'/']+sorted(paths)
 target.write_text(json.dumps(out,indent=2)+'\n')
def main():
 ap=argparse.ArgumentParser();g=ap.add_mutually_exclusive_group(required=True);g.add_argument('--plan',action='store_true');g.add_argument('--apply',action='store_true');ap.add_argument('--repo',action='append');ap.add_argument('--public-repos-json',help='Fresh repository metadata from authenticated GitHub connector');ap.add_argument('--force',action='store_true',help='Rebuild selected app even if SHA has not changed');args=ap.parse_args()
 vfile=ROOT/'versions.json';data=json.loads(vfile.read_text());selected=[p for p in data['apps'] if not args.repo or p['repo'] in args.repo]
 if not selected or (args.repo and len(selected)!=len(set(args.repo))):raise SystemExit('Unknown project')
 public=public_catalog(args.public_repos_json)
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:heads=list(pool.map(lambda p:remote_head(p,public),selected))
 plan=[(p,sha) for p,sha in zip(selected,heads) if args.force or p['publishedSha']!=sha]
 print(json.dumps([{'repo':p['repo'],'old':p['publishedSha'],'new':sha} for p,sha in plan]),flush=True)
 if not args.apply:return
 for p,sha in plan:
  version=build(p,sha);now=datetime.datetime.now(datetime.timezone.utc).isoformat();p.update(publishedSha=sha,publishedAt=now);data['updatedAt']=now
  data['latestHeads']={**data.get('latestHeads',{}),**{x['repo']:h for x,h in zip(selected,heads)}}
  if len(selected)==len(data['apps']):data['lastCheckedAt']=now
  if version:p['packageVersion']=str(version)
  vfile.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
  sync_offline_manifest()
  # Edition manifests must describe the exact newly staged app bytes.
  (ROOT/'atlas-editions.json').write_text(json.dumps(build_atlas_editions(),indent=2)+'\n')
  print('STAGED '+p['repo']+' '+sha,flush=True)
if __name__=='__main__':main()
