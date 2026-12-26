// Supplemental public publisher-advisory audit for npm lockfiles.
// Only committed, reviewed configuration defines feeds. Never use PR-supplied
// URLs or a production credential. Findings are not exploitability determinations.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import semver from 'semver';

const GHSA = /^GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/i;
const REPO = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i;
const PACKAGE = /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i;
const severity = new Set(['low','medium','moderate','high','critical','unknown']);
const settings = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url),'utf8'));

export function lockedVersions(lock) {
  if (lock?.lockfileVersion !== 3 || !lock.packages || Array.isArray(lock.packages) || typeof lock.packages !== 'object')
    throw new Error('Expected npm v3 lockfile with packages');
  const result = new Map();
  for (const [path, meta] of Object.entries(lock.packages)) {
    const name = path.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)$/)?.[1];
    if (!name) continue;
    if (!meta || typeof meta !== 'object') throw new Error('Invalid lockfile package');
    // Skip workspaces/links unless their resolved entries can be independently
    // inventoried; refuse to call a covered linked package clean.
    const canonical = meta.name || name;
    if (!result.has(canonical)) result.set(canonical,new Map());
    const versions = result.get(canonical);
    const version = meta.version || '';
    versions.set(version,{version,devOnly:meta.dev === true && (versions.get(version)?.devOnly ?? true)});
  }
  return result;
}

export function normalizedRange(id, raw, patched, reviewed = []) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Missing affected range: '+id);
  const related = reviewed.filter(r => r.id===id && r.raw===raw);
  const overrides = related.filter(r => r.patched===patched);
  if (related.length && !overrides.length) throw new Error('Reviewed patch metadata changed: '+id);
  if (overrides.length > 1) throw new Error('Duplicate reviewed range: '+id);
  let range;
  if (overrides.length) range=overrides[0].range;
  else {
    range = raw.replaceAll('=>','>=').replaceAll('=<','<=').replace(/\band\b/gi,' ')
      .split(/;|\|\|/).map(clause => {
        const parts=clause.split(',').map(s=>s.trim());
        if (parts.some(s=>!s)) throw new Error('Empty version alternative: '+id);
        if (parts.length===1) return parts[0];
        if (parts.every(s=>semver.valid(s))) return parts.join(' || ');
        const lower=/^>=?\s*v?\d[\w.+-]*$/i, upper=/^<=?\s*v?\d[\w.+-]*$/i;
        if (parts.length===2 && parts.some(s=>lower.test(s)) && parts.some(s=>upper.test(s))) return parts.join(' ');
        // Mixed standalone bounds can encode multiple intervals. Do not
        // interpret these as a union of individual comparators.
        if (parts.some(s=>lower.test(s)) && parts.some(s=>upper.test(s)))
          throw new Error('Ambiguous comma-delimited bounds: '+id);
        if (parts.every(s=>/^[<>]/.test(s) && semver.validRange(s))) return parts.join(' || ');
        throw new Error('Ambiguous comma-delimited range: '+id);
      }).join(' || ')
      .replace(/(^|\|\|)\s*(\d+\.\d+\.\d+)\s+(?=<)/g,'$1 >=$2 ');
    // A missing upper bound may contradict an advertised patched version. Require
    // an exact reviewed correction instead of inventing the unaffected versions.
    if (typeof patched==='string' && patched.trim() && !/[<>~=^*]/.test(range.replaceAll('>=','').replaceAll('>','')) &&
        /^\s*(?:>=?|\d)/.test(range) && /^\s*>=?\s*v?\d[\w.+-]*\s*$/.test(range))
      throw new Error('Open-ended affected range needs review: '+id);
  }
  if (typeof range!=='string' || !semver.validRange(range,{includePrerelease:true})) throw new Error('Unsupported affected range: '+id);
  return range;
}

export function match(repo, aliases, advisories, versions, reviewed=[]) {
  if (!Array.isArray(advisories)) throw new Error('Invalid publisher response');
  const findings=new Map(), errors=[];
  for (const a of advisories) {
    if (a?.withdrawn_at || a?.state==='withdrawn') continue;
    if (!(GHSA.test(a?.ghsa_id || '') && a.state==='published' && severity.has(a.severity) && Array.isArray(a.vulnerabilities))) {
      errors.push('Invalid published advisory record'); continue;
    }
    for (const v of a.vulnerabilities) {
      if (v?.package?.ecosystem!=='npm' || !Object.hasOwn(aliases,v.package.name)) continue;
      const name=aliases[v.package.name], installed=versions.get(name);
      if (!installed) continue;
      try {
        const range=normalizedRange(a.ghsa_id,v.vulnerable_version_range,v.patched_versions,reviewed);
        for (const [version,meta] of installed) {
          if (!semver.valid(version)) throw new Error('Unknown locked version: '+name);
          if (!semver.satisfies(version,range,{includePrerelease:true})) continue;
          const key=a.ghsa_id+':'+name+'@'+version;
          const patched=typeof v.patched_versions==='string' && /^[0-9A-Za-z .<>=~^|,;+-]{1,200}$/.test(v.patched_versions)
            ? v.patched_versions : null;
          findings.set(key,{id:a.ghsa_id,package:name,version,severity:a.severity,devOnly:meta.devOnly,patched,url:'https://github.com/'+repo+'/security/advisories/'+a.ghsa_id});
        }
      } catch (e) {errors.push(e.message);}
    }
  }
  return {findings:[...findings.values()],errors};
}

export async function fetchFeed(repo, {request=fetch,token='',limit=20}={}) {
  if (!REPO.test(repo) || repo.split('/').some(s=>s==='.'||s==='..')) throw new Error('Invalid publisher repository');
  const endpoint='https://api.github.com/repos/'+repo+'/security-advisories';
  const headers={Accept:'application/vnd.github+json','User-Agent':'blueprint-advisory-check'};
  if (token) headers.Authorization='Bearer '+token;
  const records=[], seen=new Set();
  let cursor;
  for (let page=0;page<limit;page++) {
    const url=new URL(endpoint);
    url.searchParams.set('state','published');
    url.searchParams.set('per_page','100');
    if(cursor) url.searchParams.set('after',cursor);
    const get=async h=>{
      try{return await request(url,{headers:h,redirect:'error',signal:AbortSignal.timeout(15_000)});}
      catch{return request(url,{headers:h,redirect:'error',signal:AbortSignal.timeout(15_000)});}
    };
    let response=await get(headers);
    if(token && [401,403,404].includes(response.status) && response.headers.get('x-ratelimit-remaining')!=='0'){
      const pub={...headers}; delete pub.Authorization; response=await get(pub);
    }
    if(!response.ok) throw new Error('Publisher HTTP '+response.status);
    const batch=await response.json();
    if(!Array.isArray(batch)) throw new Error('Invalid publisher response');
    records.push(...batch);
    const links=response.headers.get('link')||'';
    const next=links.match(/<([^>]+)>;\s*rel="next"/i);
    if(!next){if(/rel\s*=\s*"?next/i.test(links))throw new Error('Invalid pagination');return records;}
    const supplied=new URL(next[1]);
    cursor=supplied.searchParams.get('after');
    if(supplied.origin!=='https://api.github.com'||!supplied.pathname.endsWith('/security-advisories')||!cursor||seen.has(cursor))throw new Error('Invalid pagination cursor');
    seen.add(cursor); // reconstruct fixed endpoint; never follow supplied host/path
  }
  throw new Error('Pagination limit reached');
}

export async function scan(lock, config, reviewed, options={}) {
  const versions=lockedVersions(lock), findings=[], errors=[], coverage=[];
  if(!config?.publishers||typeof config.publishers!=='object'||Array.isArray(config.publishers))throw new Error('Missing publisher configuration');
  if(!Array.isArray(reviewed))throw new Error('Missing reviewed range list');
  for (const [repo, aliases] of Object.entries(config.publishers)) {
    if(!REPO.test(repo)||!aliases||typeof aliases!=='object'||Array.isArray(aliases)||
        !Object.entries(aliases).every(([from,to])=>/^[a-z0-9@/_.-]+$/i.test(from)&&PACKAGE.test(to)))throw new Error('Invalid reviewed publisher mapping');
    const selected=[...new Set(Object.values(aliases))].filter(n=>versions.has(n));
    if(!selected.length)continue;
    try {
      const advisoryList=await fetchFeed(repo,options);
      const result=match(repo,aliases,advisoryList,versions,reviewed);
      findings.push(...result.findings);
      errors.push(...result.errors.map(error=>({repo,error})));
      coverage.push({repo,packages:selected,records:advisoryList.length,complete:result.errors.length===0});
    }catch(e){errors.push({repo,error:/^(Publisher HTTP \d{3}|Invalid publisher response|Invalid pagination(?: cursor)?|Pagination limit reached)$/.test(e.message)?e.message:'Publisher feed unavailable'});}
  }
  if(!coverage.length&&!errors.length)errors.push({repo:'configuration',error:'No configured publisher packages found; remove optional module or configure relevant feeds'});
  // A publisher may publish the same advisory in more than one repository.
  // Preserve disagreements instead of silently choosing a less severe result.
  const unique=new Map();
  for(const finding of findings){
    const key=finding.id+':'+finding.package+'@'+finding.version;
    const earlier=unique.get(key);
    if(earlier && (earlier.severity!==finding.severity || earlier.patched!==finding.patched))
      errors.push({repo:'configuration',error:'Conflicting publisher metadata: '+finding.id});
    if(!earlier) unique.set(key,finding);
  }
  const matches=[...unique.values()];
  return {findings:matches,errors,coverage,blocking:errors.length>0||matches.length>0};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const result=await scan(JSON.parse(fs.readFileSync(process.argv[2]||'package-lock.json','utf8')),settings('./publishers.json'),settings('./reviewed-ranges.json'),{token:process.env.GITHUB_TOKEN||''});
    console.log('Supplemental publisher coverage; not exhaustive. npm audit remains required.');
    for(const c of result.coverage)console.log(c.repo+': '+c.records+' published records; '+c.packages.join(', ')+'; '+(c.complete?'complete':'INCOMPLETE'));
    for(const f of result.findings)console.log(f.severity.toUpperCase()+' '+f.package+'@'+f.version+' '+(f.devOnly?'build/dev':'potential runtime')+' '+f.id+' '+f.url+'; publisher patched versions: '+(f.patched||'unspecified; review advisory'));
    for(const e of result.errors)console.error(e.repo+': '+e.error);
    console.log(result.findings.length+' matching advisory/package/version combinations.');
    process.exitCode=result.blocking?1:0;
  }catch{console.error('Publisher scan unavailable: invalid configuration or lockfile');process.exitCode=1;}
}
