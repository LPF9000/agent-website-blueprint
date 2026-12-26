import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lockedVersions,normalizedRange,match,fetchFeed,scan} from './scan.mjs';

const config={publishers:{'nodejs/undici':{undici:'undici'},'react/react':{'react-server-dom-webpack':'react-server-dom-webpack'}}};
const fixture=(version,more={})=>({lockfileVersion:3,packages:{'node_modules/undici':{version,dev:true},...more}});
const record=(raw,opts={})=>({ghsa_id:'GHSA-aaaa-bbbb-cccc',state:'published',severity:'high',vulnerabilities:[{package:{ecosystem:'npm',name:opts.name||'undici'},vulnerable_version_range:raw,patched_versions:opts.patched||'7.30.4'}],...opts});
const scanRecords=(version,row,more={})=>match('nodejs/undici',config.publishers['nodejs/undici'],[row],lockedVersions(fixture(version,more)));
test('matches vulnerable exact and nested versions without mislabeling mixed scope',()=>{
  const row=record('>= 7.0.0, < 7.30.4');
  assert.equal(scanRecords('7.30.1',row).findings[0].devOnly,true);
  assert.equal(scanRecords('7.30.4',row).findings.length,0);
  const f=scanRecords('7.30.4',row,{'node_modules/a/node_modules/undici':{version:'7.30.3'},'node_modules/b/node_modules/undici':{version:'7.30.3',dev:true}}).findings;
  assert.equal(f.length,1);assert.equal(f[0].devOnly,false);
});
test('exact comma lists and distinct comparator ranges are alternatives; upper/lower pair intersects',()=>{
  for(const v of ['7.30.1','7.30.3','7.30.4']) {
    assert.equal(scanRecords(v,record('7.30.1, 7.30.3')).findings.length,v==='7.30.4'?0:1);
    assert.equal(scanRecords(v,record('>= 6.0.0 < 6.1.0, >= 7.0.0 < 7.30.4')).findings.length,v==='7.30.4'?0:1);
    assert.equal(scanRecords(v,record('>= 6.0.0 < 6.1.0; 7.0.0 < 7.30.4')).findings.length,v==='7.30.4'?0:1);
  }
});
test('unknown and withdrawn records, invalid range and open-ended fixes',()=>{
  assert.equal(scanRecords('7.30.1',record('<7.30.4',{withdrawn_at:'2026-12-21'})).findings.length,0);
  for(const range of ['nonsense','7.30.1, <7.30.4','>=7.0.0'])assert.equal(scanRecords('7.30.1',record(range)).errors.length,1);
  assert.throws(()=>lockedVersions({lockfileVersion:2}),/lockfile/);
});
test('reviewed correction matches exact advisory and patched text; older RCE range does not match newer release',()=>{
  const reviewed=JSON.parse(fs.readFileSync(new URL('./reviewed-ranges.json',import.meta.url)));
  const item=reviewed.find(r=>r.id==='GHSA-9qr9-h5gf-34mp');
  assert.equal(normalizedRange(item.id,item.raw,item.patched,reviewed),item.range);
  assert.throws(() => normalizedRange(item.id,item.raw,'new patched metadata',reviewed), /metadata changed/);
});
test('fixed allowed API endpoint, cursor, never forward supplied hostile link',async()=>{
  const calls=[];
  const response=(records,link)=>new Response(JSON.stringify(records),{headers:link?{link}:{}});
  const results=await fetchFeed('nodejs/undici',{token:'test-only',request:async(url,opts)=>{
    calls.push([url.toString(),opts.headers.Authorization]);
    return calls.length===1?response([record('<7.30.4')],'<https://api.github.com/repositories/123/security-advisories?after=abc>; rel="next"'):response([]);
  }});
  assert.equal(results.length,1);assert.ok(calls[1][0].startsWith('https://api.github.com/repos/nodejs/undici/security-advisories?'));assert.equal(calls[1][1],'Bearer test-only');
  await assert.rejects(fetchFeed('nodejs/undici',{request:async()=>response([],'<https://example.invalid/security-advisories?after=abc>; rel="next"')}),/pagination/);
});
test('failed coverage does not hide valid findings; all severities fail',async()=>{
  const lock=fixture('7.30.1',{'node_modules/react-server-dom-webpack':{version:'19.0.1'}});
  const result=await scan(lock,config,[],{request:async(url)=>url.pathname.includes('undici')?new Response(JSON.stringify([record('<7.30.4')])):new Response('{}',{status:429})});
  assert.equal(result.findings.length,1);assert.equal(result.errors.length,1);assert.equal(result.blocking,true);
  for(const severity of ['low','medium','moderate','high','critical','unknown']){
    const matched=await scan(fixture('7.30.1'),config,[],{request:async()=>new Response(JSON.stringify([record('<7.30.4',{severity})]))});
    assert.equal(matched.blocking,true);assert.equal(matched.findings.length,1);
    assert.equal(matched.findings[0].patched,'7.30.4');
  }
  const clean=await scan(fixture('7.30.4'),config,[],{request:async()=>new Response(JSON.stringify([record('<7.30.4')]))});
  assert.equal(clean.blocking,false);
  const absent=await scan({lockfileVersion:3,packages:{}},config,[],{});
  assert.equal(absent.blocking,true);
});

test('historical multi-branch publisher ranges require exact reviewed metadata',()=>{
  const reviewed=JSON.parse(fs.readFileSync(new URL('./reviewed-ranges.json',import.meta.url)));
  const item=reviewed.find(r=>r.id==='GHSA-3jxr-9vmj-r5cp');
  assert.throws(()=>normalizedRange(item.id,item.raw,item.patched),/Ambiguous/);
  const r=normalizedRange(item.id,item.raw,item.patched,reviewed);
  assert.equal(r,item.range);
  const aliases={'brace-expansion':'brace-expansion'};
  for(const [version,expected] of [['1.1.15',1],['1.1.16',0],['2.1.1',1],['2.1.2',0],['5.0.6',1],['5.0.7',0]]){
    const row={ghsa_id:item.id,state:'published',severity:'medium',vulnerabilities:[{package:{ecosystem:'npm',name:'brace-expansion'},vulnerable_version_range:item.raw,patched_versions:item.patched}]};
    const lock={lockfileVersion:3,packages:{'node_modules/brace-expansion':{version,dev:true}}};
    const result=match('juliangruber/brace-expansion',aliases,[row],lockedVersions(lock),reviewed);
    assert.equal(result.errors.length,0);assert.equal(result.findings.length,expected);
  }
});

test('expanded build-tool feeds detect vulnerable versions, including a superseding advisory',async()=>{
  const all=JSON.parse(fs.readFileSync(new URL('./publishers.json',import.meta.url)));
  assert.equal(Object.keys(all.publishers).length,26);
  const advisory=(id,name,range,patched,severity)=>({ghsa_id:id,state:'published',severity,vulnerabilities:[{package:{ecosystem:'npm',name},vulnerable_version_range:range,patched_versions:patched}]});
  const shared=advisory('GHSA-69rp-mmxg-f33g','@isaacs/nonrecursive-glob-match','>=1.0.1, <=1.1.10','1.1.11','medium');
  const feeds={
    'isaacs/minimatch':[shared,advisory('GHSA-p9q2-3w37-w9wr','minimatch','>=11.0.0, <11.0.25','11.0.25','medium')],
    'isaacs/nonrecursive-glob-match':[shared,advisory('GHSA-5prq-qm3m-j776','@isaacs/nonrecursive-glob-match','>=1.1.4, <1.1.13','1.1.13','low')],
    'websockets/ws':[advisory('GHSA-8862-65x6-997w','ws','>=8.0.0, <8.23.4','8.23.4','high')],
    'juliangruber/brace-expansion':[advisory('GHSA-6jwq-xf8q-xcwh','brace-expansion','>=5.0.0, <5.0.13','5.0.13','high')],
  };
  const request=async url=>new Response(JSON.stringify(feeds[url.pathname.split('/').slice(2,4).join('/')]||[]));
  const lock=versions=>({lockfileVersion:3,packages:Object.fromEntries(Object.entries(versions).map(([name,version])=>['node_modules/'+name,{version,dev:true}]))});
  const old=await scan(lock({minimatch:'11.0.10','@isaacs/nonrecursive-glob-match':'1.1.0',ws:'8.23.1','brace-expansion':'5.0.12'}),all,[],{request});
  assert.equal(old.findings.length,4);assert.equal(old.errors.length,0);assert.equal(old.blocking,true);
  const superseded=await scan(lock({minimatch:'11.0.23','@isaacs/nonrecursive-glob-match':'1.1.11',ws:'8.23.4','brace-expansion':'5.1.6'}),all,[],{request});
  assert.equal(superseded.findings.length,2);assert.equal(superseded.blocking,true);
  const fixed=await scan(lock({minimatch:'11.0.25','@isaacs/nonrecursive-glob-match':'1.1.13',ws:'8.23.4','brace-expansion':'5.1.6'}),all,[],{request});
  assert.equal(fixed.errors.length,0);assert.equal(fixed.findings.length,0);assert.equal(fixed.blocking,false);
});

test('unsafe patch metadata is omitted from logs and conflicting duplicate records fail closed',async()=>{
  const cfg={publishers:{'a/one':{undici:'undici'},'a/two':{undici:'undici'}}};
  const one=record('<7.30.4',{patched:'7.30.4'});
  const two=record('<7.30.4',{patched:'7.30.4\n::warning::untrusted',severity:'medium'});
  const result=await scan(fixture('7.30.1'),cfg,[],{request:async url=>new Response(JSON.stringify([url.pathname.includes('/one/')?one:two]))});
  assert.equal(result.findings.length,1);assert.equal(result.findings[0].patched,'7.30.4');
  assert.equal(result.blocking,true);assert.match(result.errors[0].error,/Conflicting publisher metadata/);
  assert.equal(scanRecords('7.30.1',two).findings[0].patched,null);
});
