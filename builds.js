'use strict';
// Local read-state for public, verified builds. Never fetches private repositories or stores app data.
const MilinBuilds=(()=>{
 const key='mil1n-os:seen-builds-v1';
 const safeRepo=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(s);
 const safeSlug=s=>typeof s==='string'&&/^[a-z0-9-]{1,40}$/.test(s);
 const sha=s=>typeof s==='string'&&/^[0-9a-f]{40}$/i.test(s);
 const seen=()=>{try{const raw=JSON.parse(localStorage.getItem(key)||'{}');return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}}catch{return {}}};
 const list=rows=>Array.isArray(rows)?rows.filter(p=>p&&safeRepo(p.repo)&&safeSlug(p.slug)&&sha(p.publishedSha)&&typeof p.title==='string'&&Number.isFinite(Date.parse(p.publishedAt))).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.repo.localeCompare(b.repo)):[];
 function mark(rows){const saved=seen();for(const p of list(rows))saved[p.repo]=p.publishedSha;try{localStorage.setItem(key,JSON.stringify(saved))}catch{}dispatchEvent(new Event('milin-builds-seen'))}
 const isUnread=(p,known=seen())=>known[p.repo]!==p.publishedSha;
 const label=p=>p.packageVersion&&/^[\w.\-+]{1,40}$/.test(p.packageVersion)?'v'+p.packageVersion+' · '+p.publishedSha.slice(0,8):p.publishedSha.slice(0,8);
 return {key,list,seen,mark,isUnread,label};
})();
