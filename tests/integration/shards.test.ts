import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { mkdtemp, cp, mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { TENRUSL_DATA_VERSION } from '../../src/core/config.ts';
import { tenruslRowsFixture, TENRUSL_TEST_LEVELS, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
// Fixture generation launches several real Node processes and writes files. These
// are tooling deadlines, not API/search SLOs. Keep bounded waits on slower disks.
const TENRUSL_FIXTURE_COMMAND_TIMEOUT = 60000;
const TENRUSL_SHARD_TEST_TIMEOUT = 300000;
const TENRUSL_GENERATOR_FILES = ['normalize-ids.mjs', 'normalize-names.mjs', 'validate-id-consistency.mjs', 'validate-code-format.mjs', 'validate-region-relations.mjs', 'generate-json-shards.mjs', 'generate-json-tree.mjs', 'generate-json-manifest.mjs', 'generate-json-checksum.mjs', 'validate-json-shards.mjs'];
async function tenruslWithProject(tenruslTest: (tenruslRoot: string) => Promise<void>) {
  const tenruslRoot = await mkdtemp(join(tmpdir(), 'tenrusl-shards-')); try {
    await mkdir(join(tenruslRoot, 'scripts'));
    await mkdir(join(tenruslRoot, 'data'));
    await mkdir(join(tenruslRoot, 'docs'));
    await cp(new URL('../../docs/openapi.yaml', import.meta.url), join(tenruslRoot, 'docs/openapi.yaml'));
    await writeFile(join(tenruslRoot, 'package.json'), '{"type":"module"}');
    await cp(new URL('../../src/core/', import.meta.url), join(tenruslRoot, 'src/core'), { recursive: true });
    for (const tenruslFile of TENRUSL_GENERATOR_FILES)
      await cp(new URL('../../scripts/' + tenruslFile, import.meta.url), join(tenruslRoot, 'scripts', tenruslFile));
    const rows = tenruslRowsFixture();
    const digests: Record<string, string> = {};
    const ids: Record<string, unknown> = {};
    async function put(path: string, value: unknown) {
      const text = JSON.stringify(value) + '\n';
      await mkdir(join(tenruslRoot, 'data', path, '..'), { recursive: true });
      await writeFile(join(tenruslRoot, 'data', path), text);
      digests[path] = createHash('sha256').update(text).digest('hex');
    }
    await put('provinsi.json', rows.provinsi);
    for (const [index, level] of TENRUSL_TEST_LEVELS.entries()) {
      for (const row of rows[level]) ids[row.id] = { level, kode_kemendagri: row.kode_kemendagri, kode_bps: row.kode_bps, status: 'active_in_snapshot' };
      if (index === 0) continue;
      for (const parent of rows[TENRUSL_TEST_LEVELS[index - 1]]) await put(`${level}/${parent.id}.json`, rows[level].filter(row => row.id.startsWith(parent.id)));
    }
    await mkdir(join(tenruslRoot, 'data/registry'));
    for (const [name, value] of Object.entries({ sources: { schema_version: 2, canonical_files: digests, sources: [{ id: 'synthetic' }] }, ids: { schema_version: 2, entries: ids }, migrations: { schema_version: 2, events: [] } })) await writeFile(join(tenruslRoot, 'data/registry', name + '.json'), JSON.stringify(value));
    await tenruslTest(tenruslRoot);
  }
  finally {
    await rm(tenruslRoot, { recursive: true, force: true });
  }
}
function tenruslRun(tenruslRoot: string, tenruslScript: string, ...tenruslArgs: string[]) {
  const tenruslEnv = { ...process.env, NODE_ENV: 'test' }; delete (tenruslEnv as NodeJS.ProcessEnv).TENRUSL_DATA_VERSION; delete (tenruslEnv as NodeJS.ProcessEnv).SOURCE_DATE_EPOCH; delete (tenruslEnv as NodeJS.ProcessEnv).TENRUSL_RELEASE_CHECKSUM_SHA256; const tenruslNodeArgs = Number(process.versions.node.split('.')[0]) < 24 ? ['--experimental-strip-types'] : []; const tenruslResult = spawnSync(process.execPath, [...tenruslNodeArgs, 'scripts/' + tenruslScript, ...tenruslArgs], { cwd: tenruslRoot, env: tenruslEnv, encoding: 'utf8', timeout: TENRUSL_FIXTURE_COMMAND_TIMEOUT, maxBuffer: 1024 * 1024 }); if (tenruslResult.error)
    throw new Error(`Fixture command ${tenruslScript} failed (${(tenruslResult.error as NodeJS.ErrnoException).code ?? 'spawn error'}; timeout ${TENRUSL_FIXTURE_COMMAND_TIMEOUT} ms)`, { cause: tenruslResult.error });
  tenruslAssert.notEqual(tenruslResult.status, null, `${tenruslScript}: terminated by ${tenruslResult.signal ?? 'unknown signal'}`);
  return tenruslResult;
}
async function tenruslBuildStage(tenruslRoot: string) { const tenruslResult = tenruslRun(tenruslRoot, 'generate-json-shards.mjs', '--build', '--stage-only', '--parent-index-only', '--version', TENRUSL_TEST_VERSION); tenruslAssert.equal(tenruslResult.status, 0, tenruslResult.stderr); const tenruslStages = await readdir(join(tenruslRoot, '.staging')); const tenruslStage = join(tenruslRoot, '.staging', tenruslStages.find(tenruslName => tenruslName.startsWith('data-'))!); return { tenruslStage, tenruslRelease: join(tenruslStage, 'release') }; }
const tenruslJson = async (tenruslPath: string) => JSON.parse(await readFile(tenruslPath, 'utf8'));
test('TenRusl actual generator: exact parent-index, normalized content, checksum and immutable publish', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, async () => {
  await tenruslWithProject(async (tenruslRoot) => {
    const { tenruslStage, tenruslRelease } = await tenruslBuildStage(tenruslRoot); const tenruslExpected = tenruslRowsFixture(); for (const tenruslLevel of TENRUSL_TEST_LEVELS)
      tenruslAssert.deepEqual(await tenruslJson(join(tenruslStage, 'normalized', tenruslLevel + '.json')), tenruslExpected[tenruslLevel]); const tenruslMeta = await tenruslJson(join(tenruslRelease, 'meta.json')); tenruslAssert.equal(tenruslMeta.runtime.index_files, 7); tenruslAssert.equal(tenruslMeta.runtime.detail_files, 0); tenruslAssert.equal(tenruslMeta.stats.total, 9); tenruslAssert.equal(tenruslMeta.schema_version, 2); tenruslAssert.equal(tenruslMeta.official_verification, 'pending'); tenruslAssert.equal(Object.hasOwn(tenruslMeta, 'official_review'), false); const quality = await tenruslJson(join(tenruslRelease, 'lookup/coverage.json')); tenruslAssert.equal(quality.official_verification, 'pending'); tenruslAssert.deepEqual(quality.stats, tenruslMeta.stats); tenruslAssert.ok(tenruslMeta.search_shards.length > 0); tenruslAssert.equal(tenruslMeta.distribution.length, 8); const tenruslManifest = await tenruslJson(join(tenruslRelease, 'manifest.json')); const tenruslChecks: Record<string, string> = await tenruslJson(join(tenruslRelease, 'checksum.json')); tenruslAssert.deepEqual(Object.keys(tenruslChecks).sort(), [...tenruslManifest.files, 'manifest.json'].sort()); for (const [tenruslFile, tenruslHash] of Object.entries(tenruslChecks))
      tenruslAssert.equal(createHash('sha256').update(await readFile(join(tenruslRelease, tenruslFile))).digest('hex'), tenruslHash); const tenruslSeen: string[] = []; for (const tenruslFile of tenruslManifest.files as string[]) {
        if (!tenruslFile.endsWith('/index.json'))
          continue;
        for (const tenruslRow of await tenruslJson(join(tenruslRelease, tenruslFile)))
          tenruslSeen.push(tenruslRow.id);
      } tenruslAssert.deepEqual(tenruslSeen.sort(), Object.values(tenruslExpected).flat().map(tenruslRow => tenruslRow.id).sort()); tenruslAssert.equal(tenruslRun(tenruslRoot, 'validate-json-shards.mjs', '--stage', tenruslStage).status, 0); const tenruslSecond = tenruslRun(tenruslRoot, 'generate-json-shards.mjs', '--build', '--parent-index-only', '--version', TENRUSL_TEST_VERSION); tenruslAssert.notEqual(tenruslSecond.status, 0); tenruslAssert.match(tenruslSecond.stderr, /compatibility-verified/); const tenruslPublish = tenruslRun(tenruslRoot, 'generate-json-shards.mjs', '--stage', tenruslStage, '--publish', '--compatibility-verified', '--allow-local-checksum'); tenruslAssert.equal(tenruslPublish.status, 0, tenruslPublish.stderr); const tenruslPublished = join(tenruslRoot, 'public', 'data', TENRUSL_TEST_VERSION); const tenruslOriginal = await readFile(join(tenruslPublished, 'checksum.json')); const tenruslOverwrite = tenruslRun(tenruslRoot, 'generate-json-shards.mjs', '--build', '--parent-index-only', '--compatibility-verified', '--allow-local-checksum', '--version', TENRUSL_TEST_VERSION); tenruslAssert.notEqual(tenruslOverwrite.status, 0); tenruslAssert.match(tenruslOverwrite.stderr, /immutable version/); tenruslAssert.deepEqual(await readFile(join(tenruslPublished, 'checksum.json')), tenruslOriginal);
  });
});
test('TenRusl release validation rejects foreign files, payload tampering and checksum tampering', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, async () => { await tenruslWithProject(async (tenruslRoot) => { const { tenruslStage, tenruslRelease } = await tenruslBuildStage(tenruslRoot); const tenruslValidate = () => tenruslRun(tenruslRoot, 'validate-json-shards.mjs', '--stage', tenruslStage); const tenruslForeign = join(tenruslRelease, 'foreign.json'); await writeFile(tenruslForeign, '{}'); tenruslAssert.notEqual(tenruslValidate().status, 0); await rm(tenruslForeign); const tenruslPayload = join(tenruslRelease, 'provinsi/index.json'); const tenruslOriginal = await readFile(tenruslPayload); await writeFile(tenruslPayload, '[]'); tenruslAssert.notEqual(tenruslValidate().status, 0); await writeFile(tenruslPayload, tenruslOriginal); const tenruslChecksum = join(tenruslRelease, 'checksum.json'); const tenruslOriginalChecksum = await readFile(tenruslChecksum); await writeFile(tenruslChecksum, '{}'); tenruslAssert.notEqual(tenruslValidate().status, 0); await writeFile(tenruslChecksum, tenruslOriginalChecksum); const tenruslManifestPath = join(tenruslRelease, 'manifest.json'); const tenruslManifest = await tenruslJson(tenruslManifestPath); tenruslManifest.files.push('../outside.json'); await writeFile(tenruslManifestPath, JSON.stringify(tenruslManifest)); tenruslAssert.notEqual(tenruslValidate().status, 0); }); });
test('TenRusl canonical source tampering and missing shard are rejected', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, async () => {
  await tenruslWithProject(async root => {
    const path = join(root, 'data/kabupaten/6201.json');
    const original = await readFile(path);
    await writeFile(path, '[]');
    const run = () => tenruslRun(root, 'generate-json-shards.mjs', '--build', '--stage-only', '--version', TENRUSL_TEST_VERSION);
    tenruslAssert.notEqual(run().status, 0);
    await writeFile(path, original);
    await rm(path);
    tenruslAssert.notEqual(run().status, 0);
    await tenruslAssert.rejects(() => readdir(join(root, 'public')));
  });
});
// This is the real published dataset gate; fixture success is never evidence of a release PASS.
const tenruslReleaseTest = process.env.TENRUSL_RELEASE_TEST === '1' ? test : test.skip;
tenruslReleaseTest('TenRusl published release: real source, all indexes, exact inventory and checksums', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, () => {
  const tenruslRoot = new URL('../../', import.meta.url);
  const tenruslNodeArgs = Number(process.versions.node.split('.')[0]) < 24 ? ['--experimental-strip-types'] : [];
  const tenruslResult = spawnSync(process.execPath, [...tenruslNodeArgs, 'scripts/validate-json-shards.mjs', '--version', process.env.TENRUSL_DATA_VERSION ?? TENRUSL_DATA_VERSION], { cwd: tenruslRoot, env: process.env, encoding: 'utf8', timeout: 240000, maxBuffer: 1024 * 1024 });
  if (tenruslResult.error)
    throw tenruslResult.error;
  tenruslAssert.equal(tenruslResult.status, 0, tenruslResult.stderr || tenruslResult.stdout);
});

test('TenRusl official comparison requires exact observed administrative parity', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, () => {
  const tenruslProgram = `
import assert from 'node:assert/strict';
import {tenruslDiffDatasets,tenruslComparisonMatches} from './scripts/compare-official-data.mjs';
const levels=['provinsi','kabupaten','kecamatan','kelurahan'];
const base=Object.fromEntries(levels.map(level=>[level,[]]));
base.provinsi=[{id:'6201',kode_kemendagri:'11',nama:'Aceh',jenis:'provinsi'}];
assert.equal(tenruslComparisonMatches(tenruslDiffDatasets(base,structuredClone(base))),true);
for(const mode of ['missing','extra','different']){
  const reference=structuredClone(base);
  if(mode==='missing')reference.provinsi=[];
  if(mode==='extra')reference.provinsi.push({kode_kemendagri:'12',nama:'Uji'});
  if(mode==='different')reference.provinsi[0].nama='Nama berbeda';
  const result=tenruslDiffDatasets(base,reference);
  assert.equal(result.provinsi[mode].length,1);
  assert.equal(tenruslComparisonMatches(result),false);
}
assert.equal(tenruslComparisonMatches({}),false);
const comparison=tenruslDiffDatasets(base,structuredClone(base));
assert.equal(comparison.provinsi.coverage.nama.compared,1);
assert.equal(comparison.provinsi.coverage.kode_bps.unavailable,1);
assert.throws(()=>tenruslDiffDatasets(base,{...base,provinsi:[...base.provinsi,...base.provinsi]}),/duplicate administrative code/);
`;
  const tenruslResult = spawnSync(process.execPath, [...(Number(process.versions.node.split('.')[0]) < 24 ? ['--experimental-strip-types'] : []), '--input-type=module', '-e', tenruslProgram], { cwd: new URL('../../', import.meta.url), encoding: 'utf8', timeout: TENRUSL_FIXTURE_COMMAND_TIMEOUT });
  tenruslAssert.equal(tenruslResult.status, 0, tenruslResult.stderr);
});

test('Independent candidate builds yield identical checksum catalogs and reject wrong pin', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, async () => {
  await tenruslWithProject(async root => {
    const first = await tenruslBuildStage(root); const catalog = await readFile(join(first.tenruslRelease, 'checksum.json')); const pin = createHash('sha256').update(catalog).digest('hex');
    tenruslAssert.equal(tenruslRun(root, 'validate-json-shards.mjs', '--stage', first.tenruslStage, '--sha256', pin).status, 0);
    tenruslAssert.notEqual(tenruslRun(root, 'validate-json-shards.mjs', '--stage', first.tenruslStage, '--sha256', '0'.repeat(64)).status, 0);
    await rm(first.tenruslStage, { recursive: true }); const second = await tenruslBuildStage(root);
    tenruslAssert.deepEqual(await readFile(join(second.tenruslRelease, 'checksum.json')), catalog);
  });
});

test('Publication wrapper regression suite runs against isolated temporary fixture projects', { timeout: TENRUSL_SHARD_TEST_TIMEOUT }, () => {
  const res = spawnSync(process.execPath, [...(Number(process.versions.node.split('.')[0]) < 24 ? ['--experimental-strip-types'] : []), '--test', 'scripts/publish-release-safe.selftest.mjs'], { cwd: new URL('../../', import.meta.url), env: process.env, encoding: 'utf8', timeout: 240000, maxBuffer: 4 * 1024 * 1024 });
  tenruslAssert.equal(res.status, 0, res.stderr + '\n' + res.stdout);
});
