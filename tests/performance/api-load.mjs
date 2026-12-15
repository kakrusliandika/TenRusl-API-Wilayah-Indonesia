/** Bounded, operator-authorized benchmark; never auto-deploys or bypasses rate limits. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { cpus, platform, arch } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { TENRUSL_GATE_ROOT as root, tenruslGateArgs, tenruslGateVersion, tenruslGatePath, tenruslGateMain } from '../../scripts/check-filesize.mjs';
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const percentile=(values,p)=>values.length?values[Math.ceil(values.length*p)-1]:null;
async function readBounded(response,max,hashOnly=false){
 const reader=response.body?.getReader();assert(reader,'missing response body');let bytes=0;const hash=createHash('sha256'),chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;assert(bytes<=max,'response exceeds byte budget');hash.update(value);if(!hashOnly)chunks.push(value);}return {bytes,sha256:hash.digest('hex'),body:hashOnly?null:JSON.parse(Buffer.concat(chunks).toString('utf8'))};}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export async function tenruslLoad({origin='http://127.0.0.1:3000',version,authorized=false,requests=12,concurrency=4,downloads=false,p95Limit=100,searchP95Limit=500}={}){
 const url=new URL(origin);const loopback=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
 assert(url.origin===origin&&!url.username&&!url.password&&(loopback?['http:','https:'].includes(url.protocol):url.protocol==='https:'&&authorized),'bare loopback origin or explicitly authorized HTTPS staging origin required');
 assert(Number.isInteger(requests)&&requests>=4&&requests<=60&&Number.isInteger(concurrency)&&concurrency>=1&&concurrency<=8&&Number.isFinite(p95Limit)&&p95Limit>0&&p95Limit<=10000&&Number.isFinite(searchP95Limit)&&searchP95Limit>0&&searchP95Limit<=10000,'invalid bounded load parameters');
 version=tenruslGateVersion(root,version);const release=tenruslGatePath(root,`public/data/${version}`);const read=key=>readFileSync(tenruslGatePath(release,key));
 const catalogBytes=read('checksum.json'),pin=sha(catalogBytes),catalog=JSON.parse(catalogBytes),meta=JSON.parse(read('meta.json'));
 if(!loopback||process.env.TENRUSL_RELEASE_CHECKSUM_SHA256)assert(process.env.TENRUSL_RELEASE_CHECKSUM_SHA256===pin,'approved local pin mismatch');
 const fetcher=(path,timeout=10000)=>fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(timeout)});
 const remote=await fetcher('/api/v1/meta');assert(remote.status===200,'metadata unavailable');const response=(await readBounded(remote,2*1024*1024)).body;assert(response.success===true&&response.data.version===version&&Object.keys(meta.stats).every(k=>response.data.stats[k]===meta.stats[k]),'remote dataset mismatch');
 if(!loopback){const v=await fetcher('/api/v1/versions');assert(v.status===200,'remote pin endpoint unavailable');const body=(await readBounded(v,2*1024*1024)).body;assert(body.data?.versions?.some(x=>x.version===version&&x.checksum_sha256===pin),'remote pin mismatch');}
 const province=JSON.parse(read('provinsi/index.json'))[0];const paths=['/api/v1/provinsi','/api/v1/provinsi/'+province.id];const stages=[];const cpu=process.cpuUsage(),rss=process.memoryUsage().rss;
 async function stage(name,list,count,parallel,limit){
  const samples=[];let errors=0,rateLimited=0;const start=performance.now();
  for(let offset=0;offset<count;offset+=parallel){
   await Promise.all(Array.from({length:Math.min(parallel,count-offset)},async(_,i)=>{const began=performance.now();try{const res=await fetcher(list[(offset+i)%list.length]);if(res.status===429)rateLimited++;const b=(await readBounded(res,2*1024*1024)).body;assert(res.status===200&&b.success===true,'HTTP contract failure');}catch{errors++;}finally{samples.push(performance.now()-began);}}));
   if(errors||rateLimited)break;await sleep(250); // deliberate burst spacing; no retries
  }
  samples.sort((a,b)=>a-b);const p95=percentile(samples,.95);const status=errors===0&&samples.length===count&&p95<=limit?'PASS':'FAIL';stages.push({name,planned:count,completed:samples.length,concurrency:parallel,errors,rate_limited:rateLimited,error_rate:samples.length?errors/samples.length:null,achieved_rps:samples.length*1000/Math.max(1,performance.now()-start),p50_ms:percentile(samples,.5),p95_ms:p95,p99_ms:percentile(samples,.99),elapsed_ms:performance.now()-start,limit_ms:limit,status});return status==='PASS';
 }
 // List/detail latency stages, then bounded search. No search amplification or parallel downloads.
 let pass=await stage('first-observed-detail',paths.slice(1),1,1,p95Limit);for(const n of [...new Set([1,Math.min(2,concurrency),concurrency])]){if(!pass||!await stage('warm-list-detail',paths,requests,n,p95Limit)){pass=false;break;}}
 if(pass)pass=await stage('search',['/api/v1/search?q='+encodeURIComponent(province.nama)+'&limit=5&provinsi_id='+province.id],4,1,searchP95Limit);
 const transfer=[];if(pass&&downloads){for(const [format,file] of [['json','download/all.min.json'],['csv','download/all.csv'],['ndjson','download/all.ndjson']]){
  try{const began=performance.now(),rssBefore=process.memoryUsage().rss,res=await fetcher('/api/v1/download/'+format,120000);assert(res.status===200,'download status');const result=await readBounded(res,128*1024*1024,true);const expected=catalog[file];assert(result.sha256===expected&&res.headers.get('content-digest')==='sha-256=:'+Buffer.from(expected,'hex').toString('base64')+':','download digest mismatch');transfer.push({format,bytes:result.bytes,sha256:result.sha256,ms:performance.now()-began,client_rss_before_bytes:rssBefore,client_rss_after_bytes:process.memoryUsage().rss,status:'PASS'});}catch{transfer.push({format,status:'FAIL'});pass=false;break;}
 }}
 const used=process.cpuUsage(cpu);return {status:pass?'PASS':'FAIL',version,pin,origin,scope:'bounded client-side measurements; CPU/RSS are benchmark client only, not server resources',machine:{node:process.versions.node,platform:platform(),arch:arch(),cpu_count:cpus().length},stages,downloads:{requested:downloads,results:transfer},client:{rss_before_bytes:rss,rss_after_bytes:process.memoryUsage().rss,cpu_user_us:used.user,cpu_system_us:used.system}};
}
if(tenruslGateMain(import.meta.url)){
 try{const a=tenruslGateArgs(['origin','version','requests','concurrency','p95','search-p95','report'],['authorize-load','downloads']);const result=await tenruslLoad({origin:a.origin,version:a.version,authorized:a['authorize-load'],downloads:a.downloads,requests:a.requests===undefined?undefined:Number(a.requests),concurrency:a.concurrency===undefined?undefined:Number(a.concurrency),p95Limit:a.p95===undefined?undefined:Number(a.p95),searchP95Limit:a['search-p95']===undefined?undefined:Number(a['search-p95'])});if(a.report){mkdirSync(dirname(a.report),{recursive:true});writeFileSync(a.report,JSON.stringify(result,null,2)+'\n');}console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='PASS'?0:1;}
 catch(error){console.error('Load gate failed: '+error.message);process.exitCode=1;}
}
