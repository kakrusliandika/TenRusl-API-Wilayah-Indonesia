/** TenRusl — canonical name normalization; imports are side-effect free. */
import { fileURLToPath as tenruslFileURLToPath } from 'node:url';
import { resolve as tenruslResolve } from 'node:path';

export function tenruslIsMain(tenruslUrl) {
  return Boolean(process.argv[1]) && tenruslResolve(process.argv[1]) === tenruslFileURLToPath(tenruslUrl);
}

export function tenruslNormalizeName(tenruslName) {
  if (typeof tenruslName !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffd]/u.test(tenruslName)) {
    throw new TypeError('TenRusl: invalid region name');
  }
  if (!tenruslName.trim() || tenruslName.length > 512) throw new TypeError('TenRusl: invalid region name length');
  return tenruslName;
}
export function tenruslFoldName(value) { return tenruslNormalizeName(value).normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim(); }
export async function tenruslRunCli(tenruslTask) {
  try { await tenruslTask(); }
  catch (tenruslError) {
    console.error(`TenRusl FAIL: ${tenruslError instanceof Error ? tenruslError.message : String(tenruslError)}`);
    process.exitCode = 1;
  }
}

if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const { tenruslNormalizeRaw, tenruslStats } = await import('./normalize-ids.mjs');
  console.log('TenRusl PASS: preserved names', tenruslStats(tenruslNormalizeRaw()));
});
