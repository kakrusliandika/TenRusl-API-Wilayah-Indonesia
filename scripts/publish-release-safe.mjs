/** CLI compatibility wrapper; the generator exclusively owns approval, immutable promotion and cleanup. A matched external pin is not an independent approval certificate. */
import { tenruslBuildRelease } from './generate-json-shards.mjs';
import { tenruslParseArgs, tenruslVersion, TENRUSL_RELEASE_ROOT } from './normalize-ids.mjs';
import { tenruslValidateRelease } from './validate-json-shards.mjs';
import { tenruslResolveReleasePin } from './generate-json-shards.mjs';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { TENRUSL_DATA_VERSION } from '../src/core/config.ts';

/** Prepare an immutable LOCAL candidate, never replace a release or approve it. */
export async function tenruslPrepareCandidate(versionInput) {
  const version = tenruslVersion(versionInput);
  const pin = tenruslResolveReleasePin({});
  if (!pin && ['production', 'edge'].includes(process.env.NODE_ENV ?? '')) throw Error('production/edge requires a separately reviewed checksum pin');
  const dest = join(TENRUSL_RELEASE_ROOT, version);
  const existing = lstatSync(dest, { throwIfNoEntry: false });
  if (existing) {
    if (!existing.isDirectory() || existing.isSymbolicLink()) throw Error('unsafe existing candidate directory');
    const report = tenruslValidateRelease(dest, version, undefined, undefined, undefined, pin);
    console.log(`TenRusl PASS: existing immutable snapshot ${version}; no independent approval`);
    return report.checksum_sha256;
  }
  if (pin || ['production', 'edge'].includes(process.env.NODE_ENV ?? '')) throw Error('pinned/production snapshot missing; restore the exact reviewed artifact, never regenerate it implicitly');
  if (version !== TENRUSL_DATA_VERSION) throw Error('only the current default candidate can be prepared automatically; restore historical snapshots or explicitly build a new version');
  await tenruslBuildRelease({ version, 'allow-local-checksum': true, 'compatibility-verified': true });
  const { tenruslChecksumDigest } = await import('./generate-json-checksum.mjs');
  return tenruslChecksumDigest(dest);
}
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const args = tenruslParseArgs(['version', 'sha256'], ['allow-local-checksum', 'compatibility-verified', 'prepare-candidate']);
  if (args['prepare-candidate']) {
    if (args.sha256 || args['allow-local-checksum'] || args['compatibility-verified']) throw Error('prepare-candidate is a separate local test operation');
    await tenruslPrepareCandidate(args.version);
  } else await tenruslBuildRelease(args);
});
