import { test } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { tenruslWithServer } from '../helpers/http.ts';

test('TenRusl native frontend browser matrix (Chromium, Firefox, WebKit)', {timeout:1800000}, async()=>{
 await tenruslWithServer(async origin=>{
  try {
  const result=await promisify(execFile)(process.env.TENRUSL_BROWSER_PYTHON??'python',['-X','utf8',fileURLToPath(new URL('./frontend.py',import.meta.url)),origin],{timeout:1740000,maxBuffer:4*1024*1024,windowsHide:true});
  console.log(result.stdout);
  }catch(error){
   const failure=error as {code?:number|string;stderr?:string};
   if(failure.code===2&&failure.stderr?.includes('TENRUSL_BROWSER_BLOCKED:'))throw new Error(failure.stderr.trim()+'; install playwright==1.57.0 and all three engines using the same Python interpreter');
   if(failure.code==='ENOENT')throw new Error('TENRUSL_BROWSER_BLOCKED: Python executable unavailable; configure TENRUSL_BROWSER_PYTHON');
   throw error;
  }
 });
});
