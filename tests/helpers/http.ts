import { mkdtemp, writeFile, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { tenruslCreateNodeServer } from '../../adapters/node/index.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { TENRUSL_FRONTEND_FILES } from '../../src/core/frontend-inventory.ts';
import { tenruslCreateFixture, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
export async function tenruslWithServer(tenruslTest: (tenruslOrigin: string, dataDir: string) => Promise<void>, options: { pinned?: boolean } = {}) {
  const tenruslRoot = await mkdtemp(join(tmpdir(), 'tenrusl-api-')); try {
    const tenruslPublic = join(tenruslRoot, 'public');
    const tenruslData = join(tenruslPublic, 'data', TENRUSL_TEST_VERSION);
    await mkdir(tenruslData, { recursive: true });
    for (const key of TENRUSL_FRONTEND_FILES) { const target = join(tenruslPublic, key); await mkdir(dirname(target), { recursive: true }); await writeFile(target, await readFile(new URL('../../public/' + key, import.meta.url))); }
    const fixture = tenruslCreateFixture();
    for (const [tenruslKey, tenruslValue] of fixture.tenruslFiles) {
      const tenruslPath = join(tenruslData, tenruslKey);
      await mkdir(dirname(tenruslPath), { recursive: true });
      await writeFile(tenruslPath, tenruslValue);
    }
    const tenruslServer = tenruslCreateNodeServer(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, publicDir: tenruslPublic, dataDir: tenruslData, ...(options.pinned ? { releaseChecksumSha256: createHash('sha256').update(fixture.tenruslFiles.get('checksum.json')!).digest('hex') } : {}), rateLimit: { enabled: false } }, {}));
    try {
      tenruslServer.listen(0, '127.0.0.1');
      await once(tenruslServer, 'listening');
      await tenruslTest(`http://127.0.0.1:${(tenruslServer.address() as AddressInfo).port}`, tenruslData);
    }
    finally {
      const closing = new Promise<void>(resolve => tenruslServer.close(() => resolve()));
      tenruslServer.closeAllConnections();
      await closing;
    }
  }
  finally {
    await rm(tenruslRoot, { recursive: true, force: true });
  }
}
