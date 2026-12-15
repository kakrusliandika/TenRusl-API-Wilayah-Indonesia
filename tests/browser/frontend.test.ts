import { test } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readFile, mkdir, rm, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import assert from 'node:assert/strict';
import { tenruslWithServer } from '../helpers/http.ts';
import { TENRUSL_DATA_VERSION, tenruslCreateConfig } from '../../src/core/config.ts';
import { tenruslCreateNodeServer } from '../../adapters/node/index.ts';
import { TENRUSL_FRONTEND_ROUTES } from '../../src/core/frontend-inventory.ts';

const engines = ['chromium', 'firefox', 'webkit'];
const levels = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'];
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

test('TenRusl native frontend browser matrix (Chromium, Firefox, WebKit)', { timeout: 2700000 }, async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const version = process.env.TENRUSL_DATA_VERSION ?? TENRUSL_DATA_VERSION;
  assert.ok(version.length <= 80); assert.match(version, /^v\d+\.\d+\.\d+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/);
  const publicDir = join(root, 'public'), dataDir = join(publicDir, 'data', version);
  const artifacts = resolve(process.env.TENRUSL_BROWSER_ARTIFACTS ?? join(root, '.staging/browser'));
  await mkdir(artifacts, { recursive: true });
  await rm(join(artifacts, 'matrix.json'), { force: true });
  for (const engine of engines) for (let i = 0; i < 28; i++)await rm(join(artifacts, `${engine}-${String(i).padStart(2, '0')}.png`), { force: true });
  let checksum: Buffer;
  try { checksum = await readFile(join(dataDir, 'checksum.json')); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new Error('TENRUSL_BROWSER_BLOCKED: national candidate unavailable; run npm run data:prepare-candidate'); throw error; }
  const pin = sha(checksum), catalog = JSON.parse(checksum.toString('utf8'));
  if (process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) assert.equal(pin, process.env.TENRUSL_RELEASE_CHECKSUM_SHA256, 'national release pin mismatch');
  assert.equal(sha(await readFile(join(dataDir, 'download/all.csv'))), catalog['download/all.csv']);
  const meta = JSON.parse(await readFile(join(dataDir, 'meta.json'), 'utf8'));
  assert.equal(meta.version, version);
  const server = tenruslCreateNodeServer(tenruslCreateConfig({ environment: 'test', dataVersion: version, publicDir, dataDir, releaseChecksumSha256: pin, rateLimit: { enabled: false } }, {}));
  try {
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    const nationalOrigin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await tenruslWithServer(async origin => {
      try {
        const result = await promisify(execFile)(process.env.TENRUSL_BROWSER_PYTHON ?? 'python', ['-X', 'utf8', fileURLToPath(new URL('./frontend.py', import.meta.url)), origin, nationalOrigin, version, pin], { timeout: 2640000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, env: { ...process.env, TENRUSL_BROWSER_ARTIFACTS: artifacts } });
        console.log(result.stdout);
      } catch (error) {
        const failure = error as { code?: number | string; stderr?: string; killed?: boolean; signal?: string };
        if (failure.code === 2 && failure.stderr?.includes('TENRUSL_BROWSER_BLOCKED:')) throw new Error(failure.stderr.trim() + '; install playwright==1.57.0 and all three engines using the same Python interpreter');
        if (failure.code === 'ENOENT') throw new Error('TENRUSL_BROWSER_BLOCKED: Python executable unavailable; configure TENRUSL_BROWSER_PYTHON');
        if (failure.killed || failure.signal) throw new Error('Browser matrix interrupted or timed out; acceptance incomplete');
        throw error;
      }
    });
    const report = JSON.parse(await readFile(join(artifacts, 'matrix.json'), 'utf8'));
    assert.equal(report.schema, 2); assert.equal(report.version, version); assert.equal(report.checksum_sha256, pin); assert.equal(report.csv_sha256, catalog['download/all.csv']);
    assert.deepEqual([...report.routes].sort(), Object.keys(TENRUSL_FRONTEND_ROUTES).sort());
    assert.equal(report.count, 8064); assert.equal(report.engines.length, 3);
    for (const engine of engines) {
      const e = report.engines.find((row: { engine: string }) => row.engine === engine);
      assert.ok(e?.version); assert.equal(e.interactions, 'PASS'); assert.equal(e.count, 2688); assert.equal(new Set(e.cases).size, 2688);
      assert.equal(e.screenshots.length, 28);
      for (let i = 0; i < 28; i++) { const name = `${engine}-${String(i).padStart(2, '0')}.png`; assert.equal(e.screenshots[i], name); assert.ok((await stat(join(artifacts, name))).size > 0); }
      assert.equal(e.excel.cases.length, 25); assert.equal(new Set(e.excel.cases.map((c: { depth: number; level: string }) => `${c.depth}/${c.level}`)).size, 25);
      const national = e.excel.cases.find((c: { depth: number; level: string }) => c.depth === 0 && c.level === 'all');
      assert.equal(national?.status, 'PASS'); for (const level of levels) assert.equal(national.counts[level], meta.stats[level]);
      assert.deepEqual(e.excel.negative, ['http-503', 'transfer-cancel', 'export-cancel', 'stale-release-reload']);
    }
  } finally {
    const closing = new Promise<void>(resolve => server.close(() => resolve())); server.closeAllConnections(); await closing;
  }
});
