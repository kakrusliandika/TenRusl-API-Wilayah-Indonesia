/** Real generator integration in a tiny isolated fixture. No production writes. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const version='v0.0.0-publish-fixture.1';
const hash=value=>createHash('sha256').update(value).digest('hex');
const json=value=>JSON.stringify(value)+'\n';
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tenrusl-publish-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'scripts'));fs.mkdirSync(path.join(dir,'docs'));
  fs.cpSync(path.join(root,'src/core'),path.join(dir,'src/core'),{recursive:true});
  for(const file of ['normalize-ids.mjs','normalize-names.mjs','generate-json-shards.mjs','generate-json-tree.mjs','generate-json-manifest.mjs','generate-json-checksum.mjs','validate-json-shards.mjs','publish-release-safe.mjs'])fs.copyFileSync(path.join(root,'scripts',file),path.join(dir,'scripts',file));
  fs.copyFileSync(path.join(root,'docs/openapi.yaml'),path.join(dir,'docs/openapi.yaml'));
  fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
  const files={},entries={};let parent;const selected=[];
  const put=(relative,value)=>{const dest=path.join(dir,'data',relative);fs.mkdirSync(path.dirname(dest),{recursive:true});const text=json(value);fs.writeFileSync(dest,text);return hash(text);};
  for(const level of ['provinsi','kabupaten','kecamatan','kelurahan']){
    const relative=parent?`${level}/${parent.id}.json`:'provinsi.json';
    const row=JSON.parse(fs.readFileSync(path.join(root,'data',relative),'utf8'))[0];
    selected.push(row);parent=row;
  }
  const village=selected[3],sourceId='official-'+'a'.repeat(64),rwId=`${village.id}:rw:001`,rtId=`${rwId}:rt:002`;
  // Synthetic data is isolated here and must never be copied into a real registry.
  village.kode_pos=['12345'];village.rukun_warga=[{id:rwId,kelurahan_id:village.id,nomor:'001',jenis:'rw',nama:null,source_id:sourceId,rukun_tetangga:[{id:rtId,rw_id:rwId,nomor:'002',jenis:'rt',nama:null,source_id:sourceId}]}];
  for(let i=0;i<selected.length;i++){const row=selected[i],relative=i?`${row.level}/${selected[i-1].id}.json`:'provinsi.json';files[relative]=put(relative,[row]);entries[row.id]={level:row.level,kode_kemendagri:row.kode_kemendagri,kode_bps:row.kode_bps,status:'active_in_snapshot'};}
  const proof=value=>({status:'verified',source_id:sourceId,value_sha256:hash(JSON.stringify(value))});
  put('registry/sources.json',{schema_version:2,sources:[{id:sourceId,sha256:'a'.repeat(64),evidence_sha256:'b'.repeat(64),review_status:'human_attested_integrity_verified',scope:'TEST ONLY'}],canonical_files:files,field_coverage:{[village.id]:{kode_pos:proof(village.kode_pos),rukun_warga:proof(village.rukun_warga)}}});
  put('registry/ids.json',{schema_version:2,entries});put('registry/migrations.json',{schema_version:2,events:[]});
  function run(script,args=[],extra={}){
    const env={...process.env,NODE_ENV:'test',TENRUSL_DATA_VERSION:version,...extra};delete env.TENRUSL_RELEASE_CHECKSUM_SHA256;delete env.SOURCE_DATE_EPOCH;
    if(extra.TENRUSL_RELEASE_CHECKSUM_SHA256)env.TENRUSL_RELEASE_CHECKSUM_SHA256=extra.TENRUSL_RELEASE_CHECKSUM_SHA256;
    return spawnSync(process.execPath,[...(Number(process.versions.node.split('.')[0])<24?['--experimental-strip-types']:[]),`scripts/${script}`,...args],{cwd:dir,env,encoding:'utf8',timeout:30000});
  }
  const stages=()=>fs.existsSync(path.join(dir,'.staging'))?fs.readdirSync(path.join(dir,'.staging')):[];
  const stage=()=>{const result=run('generate-json-shards.mjs',['--build','--stage-only']);assert.equal(result.status,0,result.stderr);return path.join(dir,'.staging',stages().find(name=>name.startsWith('data-')));};
  const destination=path.join(dir,'public/data',version);
  const publish=(args=[],extra={})=>run('publish-release-safe.mjs',['--compatibility-verified',...args],extra);
  return {dir,stage,run,stages,destination,publish,village,rwId,rtId};
}
test('approved pin, deterministic rebuild, real publish and immutable collision',t=>{
  const f=fixture(t),s=f.stage(),pin=hash(fs.readFileSync(path.join(s,'release/checksum.json')));fs.rmSync(s,{recursive:true});
  const result=f.publish(['--sha256',pin]);assert.equal(result.status,0,result.stderr);assert.equal(hash(fs.readFileSync(path.join(f.destination,'checksum.json'))),pin);assert.deepEqual(f.stages(),[]);
  assert.notEqual(f.publish(['--sha256',pin]).status,0);assert.equal(hash(fs.readFileSync(path.join(f.destination,'checksum.json'))),pin);assert.deepEqual(f.stages(),[]);
  const verify=f.run('validate-json-shards.mjs',['--sha256',pin]);assert.equal(verify.status,0,verify.stderr);
});
test('wrong pin, absent approval, invalid version and production local opt-in fail closed',t=>{
  const f=fixture(t);assert.notEqual(f.publish().status,0);assert.notEqual(f.publish(['--sha256','f'.repeat(64)]).status,0);assert.notEqual(f.publish(['--allow-local-checksum'],{NODE_ENV:'production'}).status,0);assert.notEqual(f.publish(['--allow-local-checksum','--version','../bad']).status,0);assert.equal(fs.existsSync(f.destination),false);assert.deepEqual(f.stages(),[]);
});
test('foreign lock is preserved and candidate cleanup is safe',t=>{
  const f=fixture(t),lock=path.join(f.dir,'.staging',`publish-${version}.lock`);fs.mkdirSync(path.dirname(lock),{recursive:true});fs.writeFileSync(lock,'other publisher');
  const result=f.publish(['--allow-local-checksum']);assert.notEqual(result.status,0);assert.match(result.stderr,/lock exists/);assert.equal(fs.readFileSync(lock,'utf8'),'other publisher');assert.deepEqual(f.stages(),[path.basename(lock)]);assert.equal(fs.existsSync(f.destination),false);
});
test('tampered stage rejected, original stage retained for inspection; no publication',t=>{
  const f=fixture(t),s=f.stage(),pin=hash(fs.readFileSync(path.join(s,'release/checksum.json')));fs.writeFileSync(path.join(s,'release/lookup/coverage.json'),'{}');
  const result=f.run('generate-json-shards.mjs',['--stage',s,'--publish','--compatibility-verified','--sha256',pin]);assert.notEqual(result.status,0);assert.equal(fs.existsSync(f.destination),false);assert.equal(fs.existsSync(s),true);assert.equal(f.stages().length,1);
});
test('missing or foreign lookup payload rejected',t=>{
  const f=fixture(t),s=f.stage(),file=path.join(s,'release/lookup/openapi.json'),original=fs.readFileSync(file);fs.rmSync(file);assert.notEqual(f.run('validate-json-shards.mjs',['--stage',s]).status,0);fs.writeFileSync(file,original);fs.writeFileSync(path.join(s,'release/lookup/foreign.json'),'{}');assert.notEqual(f.run('validate-json-shards.mjs',['--stage',s]).status,0);
});
test('positive postal and local-unit endpoint contracts, conditional GET and bad IDs',t=>{
  const f=fixture(t),s=f.stage();const program=`import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {tenruslCreateConfig} from './src/core/config.ts';import {tenruslCreateRouter} from './src/core/router.ts';
const base=${JSON.stringify(path.join(s,'release'))},pin=createHash('sha256').update(await fs.readFile(path.join(base,'checksum.json'))).digest('hex');
const router=tenruslCreateRouter(tenruslCreateConfig({dataVersion:${JSON.stringify(version)},releaseChecksumSha256:pin,environment:'test'},{}),{exists:async key=>{try{await fs.access(path.join(base,key));return true}catch{return false}},read:async key=>{try{return {bytes:new Uint8Array(await fs.readFile(path.join(base,key)))}}catch(e){if(e.code==='ENOENT')return null;throw e}}});
async function get(url,status=200,method='GET',headers={}){const response=await router.handleRequest(method,'/api/v1/'+url,headers,undefined,undefined,'test');assert.equal(response.status,status,url+' '+response.body);return response;}
const postal=JSON.parse((await get('kode-pos?kode_pos=12345')).body);assert.equal(postal.data.matches[0].kelurahan_id,${JSON.stringify(f.village.id)});
const rw=JSON.parse((await get('rukun-warga?kelurahan_id=${f.village.id}')).body);assert.equal(rw.data.items[0].id,${JSON.stringify(f.rwId)});
const rt=JSON.parse((await get('rukun-tetangga?rw_id=${f.rwId}')).body);assert.equal(rt.data.items[0].id,${JSON.stringify(f.rtId)});
await get('rukun-warga/${f.rwId}');await get('rukun-tetangga/${f.rtId}');await get('rukun-tetangga/${f.rwId}:rt:999',404);await get('rukun-warga/bad',400);await get('kode-pos?kode_pos=abc',400);
const spec=await get('openapi.json');assert.equal(JSON.parse(spec.body).openapi,'3.1.0');assert.equal((await get('openapi.json',200,'HEAD')).body,null);assert.equal((await get('openapi.json',304,'GET',{'if-none-match':spec.headers.etag})).body,null);`;
  fs.writeFileSync(path.join(f.dir,'probe.mjs'),program);const result=spawnSync(process.execPath,[...(Number(process.versions.node.split('.')[0])<24?['--experimental-strip-types']:[]),'probe.mjs'],{cwd:f.dir,encoding:'utf8',timeout:30000});assert.equal(result.status,0,result.stderr);
});

test('conflicting pins, symlink and missing compatibility approval preserve candidate and old release',t=>{
  const f=fixture(t),s=f.stage(),pin=hash(fs.readFileSync(path.join(s,'release/checksum.json')));
  const publish=(...args)=>f.run('generate-json-shards.mjs',['--stage',s,'--publish',...args]);
  assert.notEqual(publish('--sha256',pin).status,0);
  assert.notEqual(f.run('generate-json-shards.mjs',['--stage',s,'--publish','--compatibility-verified','--sha256',pin],{TENRUSL_RELEASE_CHECKSUM_SHA256:'f'.repeat(64)}).status,0);
  assert.notEqual(publish('--compatibility-verified','--sha256',pin,'--allow-local-checksum').status,0);
  assert.notEqual(f.run('validate-json-shards.mjs',['--stage',s],{NODE_ENV:'production'}).status,0);
  const file=path.join(s,'release/lookup/openapi.json'),original=fs.readFileSync(file),external=path.join(f.dir,'external.json');
  fs.writeFileSync(external,original);fs.unlinkSync(file);
  if(process.platform!=='win32'){
    fs.symlinkSync(external,file);assert.notEqual(publish('--compatibility-verified','--sha256',pin).status,0);assert.equal(fs.lstatSync(file).isSymbolicLink(),true);fs.unlinkSync(file);
  }
  fs.writeFileSync(file,original);assert.equal(fs.existsSync(f.destination),false);assert.equal(publish('--compatibility-verified','--sha256',pin).status,0);
  assert.equal(hash(fs.readFileSync(path.join(f.destination,'checksum.json'))),pin);
  // Rollback means selecting a previously retained immutable version, not deleting it.
  const next=f.run('generate-json-shards.mjs',['--build','--version','v0.0.0-publish-fixture.2','--compatibility-verified','--sha256','f'.repeat(64)]);
  assert.notEqual(next.status,0);assert.equal(hash(fs.readFileSync(path.join(f.destination,'checksum.json'))),pin);assert.deepEqual(f.stages(),[]);
});

test('cache clear aborts bypass, missing checksummed object is 503, invalid method is 400',async t=>{
  const f=fixture(t),s=f.stage();
  const program=`import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {TenRuslLRUCache} from './src/core/cache.ts';import {tenruslCreateConfig} from './src/core/config.ts';import {tenruslCreateRouter} from './src/core/router.ts';import {TenRuslSearchService} from './src/core/search.ts';
const cache=new TenRuslLRUCache({enabled:true,ttl:60,maxSize:4});let loaderSignal;
const task=cache.getOrLoad('bypass',signal=>{loaderSignal=signal;return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));},{bypass:true});await Promise.resolve();cache.clear();await assert.rejects(task);assert.equal(loaderSignal.aborted,true);await Promise.resolve();assert.equal(cache.getStats().inflight,0);
const base=${JSON.stringify(path.join(s,'release'))},storage={exists:async key=>{try{await fs.access(path.join(base,key));return true}catch{return false}},read:async key=>{try{return {bytes:new Uint8Array(await fs.readFile(path.join(base,key)))}}catch(e){if(e.code==='ENOENT')return null;throw e}}};
const router=tenruslCreateRouter(tenruslCreateConfig({dataVersion:${JSON.stringify(version)},environment:'test',cors:{origins:['https://allowed.example']}},{}),storage);
assert.equal((await router.handle({method:null,url:'/api/v1/meta',headers:{}})).status,400);
const rows=JSON.parse(await fs.readFile(path.join(base,'provinsi/index.json'),'utf8'));assert.throws(()=>new TenRuslSearchService().search([rows[0],rows[0]],rows[0].nama),/Duplicate search source ID/);
await fs.unlink(path.join(base,'provinsi/index.json'));assert.equal((await router.handleRequest('GET','/api/v1/provinsi')).status,503);
const preflight=await router.handleRequest('OPTIONS','/api/v1/meta',{origin:'https://allowed.example','access-control-request-method':'GET'});assert.equal(preflight.status,204);assert.equal(preflight.headers['access-control-allow-origin'],'https://allowed.example');`;
  fs.writeFileSync(path.join(f.dir,'regression.mjs'),program);const result=spawnSync(process.execPath,[...(Number(process.versions.node.split('.')[0])<24?['--experimental-strip-types']:[]),'regression.mjs'],{cwd:f.dir,encoding:'utf8',timeout:30000});assert.equal(result.status,0,result.stderr);
});
