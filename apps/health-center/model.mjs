export const APP_SLUGS=Object.freeze(['calculator','converter','password','timer','weather','bmi','todo','habits','radio','snake','neo-tac','guess','checkers','chess','vector','maison','milo','cybersec','project-board','captcha','echo-arena','browser','pdf-studio','finance','dev-toolbox','server-monitor','sync','image-studio','flow','command-center','connect','vault','media-center','sheets','lab','health-center','documents','slides','photo-studio','app-builder']);
export const ENTRIES=Object.freeze([{slug:'desktop',title:'MIL1N OS',path:'/desktop/'},...APP_SLUGS.map(slug=>Object.freeze({slug,title:slug.replaceAll('-',' '),path:`/apps/${slug}/`}))]);
const BY_SLUG=new Map(ENTRIES.map(a=>[a.slug,a]));
export const MAX_SELECTED=12, MAX_CACHE_ENTRIES=500, MAX_CACHES=8, MAX_JSON=512*1024;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/i.test(x)?x.toLowerCase():null;
const version=x=>typeof x==='string'&&/^[A-Za-z0-9.+-]{1,40}$/.test(x)?x:null;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
const safeTitle=x=>typeof x==='string'&&x.trim()&&x.length<=100?x.trim():null;
export function publicBuilds(projects,versions,manifest){
  const map=new Map();
  for(const p of Array.isArray(projects)?projects.slice(0,200):[]){
    if(!p||!BY_SLUG.has(p.slug)||p.slug==='desktop')continue;
    if(!['local','web','pwa','game','browser'].includes(p.kind)&&p.distribution!=='browser-only'&&p.kind!=='site')continue;
    const title=safeTitle(p.title);if(title)map.set(p.slug,title);
  }
  const builds=new Map();
  for(const p of Array.isArray(versions?.apps)?versions.apps.slice(0,200):[]){
    if(!p||!BY_SLUG.has(p.slug))continue;
    const publishedSha=sha(p.publishedSha); if(!publishedSha)continue;
    builds.set(p.slug,{sha:publishedSha,version:version(p.packageVersion),at:date(p.publishedAt)});
    const title=safeTitle(p.title);if(title)map.set(p.slug,title);
  }
  const apps=ENTRIES.map(a=>({...a,title:map.get(a.slug)|| (a.slug==='health-center'?'MIL1N Health Center':a.slug==='sheets'?'MIL1N Sheets':a.slug==='lab'?'MIL1N Lab':a.title),...builds.get(a.slug)}));
  return {apps,portalVersion:version(versions?.portalVersion),updatedAt:date(versions?.updatedAt),manifestName:safeTitle(manifest?.short_name)||safeTitle(manifest?.name),manifestDisplay: ['standalone','browser','fullscreen','minimal-ui'].includes(manifest?.display)?manifest.display:null};
}
export function normalizeSelection(slugs){return Array.from(new Set(Array.isArray(slugs)?slugs:[])).filter(s=>BY_SLUG.has(s)).slice(0,MAX_SELECTED)}
export function entryFor(slug){return BY_SLUG.get(slug)||null}
export function publicCacheName(name){return typeof name==='string'&&(/^(?:mil1n-os-shell-v[0-9][A-Za-z0-9._-]{0,80}|mil1n-os-offline-v1)$/.test(name))}
const shellPaths=new Set(['/','/index.html','/styles.css','/app.js','/os.js','/projects.json','/versions.json','/favicon.svg','/manifest.webmanifest','/icon-192.png','/icon-512.png','/icon-maskable.png','/offline-assets.json','/i18n.js','/builds.js','/showcase.js','/public-activity.json','/sw.js']);
export function publicPath(path){
  if(typeof path!=='string'||path.length>240||path.includes('..')||path.includes('%'))return false;
  if(shellPaths.has(path))return true;
  if(/^\/desktop\/(?:[A-Za-z0-9_-]+\.(?:html|css|js|mjs))?$/.test(path))return true;
  if(/^\/(?:app-sdk|previews|project-icons)\/[A-Za-z0-9._-]+\.(?:mjs|js|css|webp|svg)$/.test(path))return true;
  const m=path.match(/^\/apps\/([a-z0-9-]+)\/(.*)$/);
  if(!m||!BY_SLUG.has(m[1]))return false;
  if(!m[2])return true;
  if(/(?:^|\/)(?:api|server|tests?|data|uploads?|private|user|storage)(?:\/|\.|$)/i.test(m[2]))return false;
  // Only public runtime/static file names; never read cache bodies for sizing.
  return /^(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:html|js|mjs|css|svg|png|webp|jpe?g|woff2?|ttf|pfb|webmanifest|ico|mp3|wav|json)$/i.test(m[2]);
}
export function publicCacheRequest(request,origin){
  try{const u=new URL(request.url);return request.method==='GET'&&u.origin===origin&&!u.search&&!u.hash&&!u.username&&!u.password&&!request.headers?.has('authorization')&&publicPath(u.pathname)?u.pathname:null}catch{return null}
}
export function sizeHeader(response){
  const s=response?.headers?.get('content-length');if(s===null||s===undefined||!/^\d{1,15}$/.test(s))return null;
  const n=Number(s);return Number.isSafeInteger(n)&&n>=0?n:null;
}
export function normalizeErrorCounts(value){
  if(!value||typeof value!=='object')return null;const counts={};
  for(const key of ['windowError','unhandledRejection','resourceError']){
    const n=value[key];if(!Number.isInteger(n)||n<0||n>1000000)return null;counts[key]=n;
  }
  return counts;
}
export function cleanReport({builds,results,cache,online,worker,metadata,errors,generatedAt}){
  return {format:'mil1n-health-report-v1',generatedAt:date(generatedAt),onlineHint:!!online,
    portalVersion:builds?.portalVersion??null,manifestUpdatedAt:builds?.updatedAt??null,
    manifestName:builds?.manifestName??null,manifestDisplay:builds?.manifestDisplay??null,
    manifestSources:Object.fromEntries(Object.entries(metadata||{}).filter(([k,v])=>['projects','versions','manifest'].includes(k)&&['network','cached','unavailable','http-unknown'].includes(v))),
    worker:['root','other','none','unsupported'].includes(worker)?worker:'unsupported',
    builds:(builds?.apps||[]).filter(a=>a.sha).map(a=>({slug:a.slug,version:a.version??null,sha:a.sha,publishedAt:a.at??null})),
    cache:cache?{available:!!cache.available,publicCaches:cache.publicCaches||0,entries:cache.entries||0,uniquePaths:cache.uniquePaths||0,knownBytes:cache.knownBytes||0,unknownSizes:cache.unknownSizes||0,truncated:!!cache.truncated,at:date(cache.at)}:null,
    appChecks:[...results.values()].filter(r=>BY_SLUG.has(r.slug)).map(r=>({slug:r.slug,status:r.status,httpCode:r.httpCode??null,ms:r.ms??null,cached:!!r.cached,at:date(r.at)})),
    desktopErrorCounts:normalizeErrorCounts(errors)};
}
