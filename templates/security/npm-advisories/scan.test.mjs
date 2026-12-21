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
test('failed coverage does not hide valid findings and moderate stays report-only',async()=>{
  const lock=fixture('7.30.1',{'node_modules/react-server-dom-webpack':{version:'19.0.1'}});
  const result=await scan(lock,config,[],{request:async(url)=>url.pathname.includes('undici')?new Response(JSON.stringify([record('<7.30.4')])):new Response('{}',{status:429})});
  assert.equal(result.findings.length,1);assert.equal(result.errors.length,1);assert.equal(result.blocking,true);
  const medium=await scan(fixture('7.30.1'),config,[],{request:async()=>new Response(JSON.stringify([record('<7.30.4',{severity:'medium'})]))});
  assert.equal(medium.blocking,false);assert.equal(medium.findings.length,1);
  const absent=await scan({lockfileVersion:3,packages:{}},config,[],{});
  assert.equal(absent.blocking,true);
});
