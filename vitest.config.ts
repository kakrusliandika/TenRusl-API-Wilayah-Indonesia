/** TenRusl native Vitest regression configuration and independent fixtures. */
import { defineConfig, type ViteUserConfig } from 'vitest/config';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import type { TenRuslStorageProvider } from './src/core/types.ts';
import type { TenRuslStoredRegion } from './src/core/data-reader.ts';
export const TENRUSL_TEST_LEVELS = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'] as const;
export const TENRUSL_TEST_VERSION = 'v0.0.0-fixture.1';
/** Synthetic fixture independent of the production dataset and generator. */
export function tenruslRowsFixture(): Record<typeof TENRUSL_TEST_LEVELS[number], TenRuslStoredRegion[]> {
  const base = (id: string, nama: string, kode_kemendagri: string, kode_bps: string | null = null) => ({ id, nama, nama_singkat_lain: [] as string[], kode_lokal: id.slice(id.length === 4 ? -2 : -4), kode_kemendagri, kode_bps, provinsi_id: id.slice(0, 4), luas_wilayah_m2: null, ibu_kota: null, logo: null, tahun_berdiri: null, tahun_resmi: null, dasar_hukum: null });
  const kab = (id: string, nama: string, code: string, jenis: 'kota' | 'kabupaten_administrasi') => ({ ...base(id, nama, code), level: 'kabupaten' as const, jenis, kabupaten_id: id });
  const kec = (id: string, nama: string, code: string, jenis: 'kapanewon' | 'distrik') => ({ ...base(id, nama, code), level: 'kecamatan' as const, jenis, kabupaten_id: id.slice(0, 8), kecamatan_id: id });
  const desa = (id: string, nama: string, code: string, jenis: 'gampong' | 'kalurahan' | 'kampung', kode_pos: string[] | null, kode_bps: string | null = null, nama_singkat_lain: string[] = []) => ({ ...base(id, nama, code, kode_bps), nama_singkat_lain, level: 'kelurahan' as const, jenis, kabupaten_id: id.slice(0, 8), kecamatan_id: id.slice(0, 12), kelurahan_id: id, kode_pos, rukun_warga: null });
  return {
    provinsi: [{ ...base('6201', 'UJI', '01', '01'), level: 'provinsi' }, { ...base('6202', 'UJI BARAT', '02', '02'), level: 'provinsi' }],
    kabupaten: [kab('62011002', 'UJI KOTA', '01.02', 'kota'), kab('62021003', 'UJI BARAT', '02.03', 'kabupaten_administrasi')],
    kecamatan: [kec('620110022003', 'UJI KECAMATAN', '01.02.03', 'kapanewon'), kec('620210032004', 'UJI BARAT', '02.03.04', 'distrik')],
    kelurahan: [desa('6201100220033004', 'UJI DESA', '01.02.03.2004', 'gampong', ['00123', '00124'], '0102032004', ['ALIAS UJI']), desa('6201100220033005', 'CAFÉ UJI', '01.02.03.1005', 'kalurahan', null), desa('6202100320043001', 'UJI BARAT', '02.03.04.2001', 'kampung', [])],
  };
}
/** Canonical input rows; Phase 13 migrates the legacy flat-dataset integration consumers. */
export function tenruslRawFixture() { return tenruslRowsFixture(); }
export function tenruslCreateFixture() {
  const tenruslRows = tenruslRowsFixture();
  const tenruslFiles = new Map<string, string>();
  const tenruslCalls: string[] = [];
  const tenruslCounts = { provinsi: 2, kabupaten: 2, kecamatan: 2, kelurahan: 3, total: 9 };
  const tenruslPut = (key: string, value: unknown) => { tenruslFiles.set(key, JSON.stringify(value) + '\n'); };
  const bytes = (key: string) => Buffer.byteLength(tenruslFiles.get(key)!);
  tenruslPut('provinsi/index.json', tenruslRows.provinsi);
  for (const parent of tenruslRows.provinsi) tenruslPut(`kabupaten/${parent.id}/index.json`, tenruslRows.kabupaten.filter(row => row.provinsi_id === parent.id));
  for (const parent of tenruslRows.kabupaten) tenruslPut(`kecamatan/${parent.provinsi_id}/${parent.id}/index.json`, tenruslRows.kecamatan.filter(row => 'kabupaten_id' in row && row.kabupaten_id === parent.id));
  for (const parent of tenruslRows.kecamatan) { if (!('kabupaten_id' in parent)) throw Error('fixture hierarchy'); tenruslPut(`kelurahan/${parent.provinsi_id}/${parent.kabupaten_id}/${parent.id}/index.json`, tenruslRows.kelurahan.filter(row => 'kecamatan_id' in row && row.kecamatan_id === parent.id)); }
  const catalog: { path: string; rows: number; signature: string }[] = [];
  const shards: { path: string; bytes: number }[] = [];
  // Independent conservative all-bits-set signature: no false negatives; tests of the
  // real signature builder separately verify selective shard skipping.
  const signature = Buffer.alloc(4096, 255).toString('base64');
  for (const level of TENRUSL_TEST_LEVELS) for (const province of tenruslRows.provinsi) { const rows = tenruslRows[level].filter(row => row.provinsi_id === province.id); if (!rows.length) continue; const key = `search/${province.id}/${level}-0.json`; tenruslPut(key, rows); catalog.push({ path: key, rows: rows.length, signature }); shards.push({ path: key, bytes: bytes(key) }); }
  tenruslPut('search/catalog.json', { schema_version: 2, filter: 'trigram-fnv1a-32768', entries: catalog });
  tenruslPut('download/all.min.json', tenruslRows);
  tenruslFiles.set('download/all.ndjson', Object.values(tenruslRows).flat().map(row => JSON.stringify(row)).join('\n') + '\n');
  // Independent fixture of the published CSV contract used by browser Excel export.
  const csvFields = 'id,nama,nama_singkat_lain,level,kode_lokal,kode_kemendagri,kode_bps,provinsi_id,luas_wilayah_m2,ibu_kota,logo,tahun_berdiri,tahun_resmi,dasar_hukum,jenis,kabupaten_id,kecamatan_id,kelurahan_id,kode_pos,rukun_warga'.split(',');
  const csvCell = (value: unknown) => { const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value); return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text; };
  tenruslFiles.set('download/all.csv', csvFields.join(',') + '\n' + Object.values(tenruslRows).flat().map(row => csvFields.map(key => csvCell((row as unknown as Record<string, unknown>)[key])).join(',')).join('\n') + '\n');
  tenruslPut('meta.json', { version: TENRUSL_TEST_VERSION, stats: tenruslCounts, layout: 'parent-index', schema_version: 2, search_shards: shards, search_catalog: { path: 'search/catalog.json', bytes: bytes('search/catalog.json') }, distribution: ['download/all.min.json', 'download/all.ndjson', 'download/all.csv'].map(path => ({ path, bytes: bytes(path), storage: 'distribution-origin' })) });
  tenruslPut('manifest.json', { version: TENRUSL_TEST_VERSION, layout: 'parent-index', schema_version: 2, stats: tenruslCounts, files: [...tenruslFiles.keys()].sort() });
  tenruslPut('checksum.json', Object.fromEntries([...tenruslFiles].map(([key, value]) => [key, createHash('sha256').update(value).digest('hex')])));
  const tenruslCounters = { cancels: 0 };
  const tenruslStorage: TenRuslStorageProvider = {
    async read(tenruslKey, tenruslSignal) { tenruslSignal?.throwIfAborted(); tenruslCalls.push(tenruslKey); const tenruslText = tenruslFiles.get(tenruslKey); return tenruslText === undefined ? null : { bytes: new TextEncoder().encode(tenruslText) }; },
    async exists(tenruslKey, tenruslSignal) { tenruslSignal?.throwIfAborted(); return tenruslFiles.has(tenruslKey); },
    async open(tenruslKey, tenruslSignal) {
      tenruslSignal?.throwIfAborted(); tenruslCalls.push(tenruslKey); const tenruslText = tenruslFiles.get(tenruslKey); if (tenruslText === undefined)
        return null; const tenruslBytes = new TextEncoder().encode(tenruslText); let tenruslOffset = 0; return new ReadableStream<Uint8Array>({
          pull(tenruslController) {
            tenruslSignal?.throwIfAborted(); if (tenruslOffset >= tenruslBytes.length) {
              tenruslController.close();
              return;
            } tenruslController.enqueue(tenruslBytes.slice(tenruslOffset, tenruslOffset + 37)); tenruslOffset += 37;
          }, cancel() { tenruslCounters.cancels++; }
        }, { highWaterMark: 0 });
    },
  };
  return { tenruslRows, tenruslFiles, tenruslCalls, tenruslStorage, tenruslCounts, tenruslCounters };
}
export default defineConfig((): ViteUserConfig => {
  const suite = process.env.TENRUSL_TEST_SUITE ?? 'regression';
  if (!['regression', 'browser'].includes(suite)) throw new Error('Invalid TENRUSL_TEST_SUITE; expected regression or browser');
  if (process.env.TENRUSL_RELEASE_TEST !== undefined && !['0', '1'].includes(process.env.TENRUSL_RELEASE_TEST)) throw new Error('Invalid TENRUSL_RELEASE_TEST; expected 0 or 1');
  // Direct Vitest invocation must also work from a clean checkout. Run once in
  // the config process, never at module import in each fixture worker.
  execFileSync(process.execPath, [fileURLToPath(new URL('./scripts/build-frontend.mjs', import.meta.url))], { cwd: fileURLToPath(new URL('./', import.meta.url)), stdio: 'inherit' });
  return {
    test: {
      globals: false, environment: 'node', isolate: true, passWithNoTests: false,
      include: suite === 'browser' ? ['tests/browser/*.test.ts'] : ['tests/unit/*.test.ts', 'tests/integration/*.test.ts', 'tests/contract/**/*.test.ts', 'tests/adapter/**/*.test.ts'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/archive/**', '**/.staging/**', '**/coverage/**', '**/tests/**/tenrusl-*.test.ts'],
      pool: 'forks', maxWorkers: process.env.TENRUSL_RELEASE_TEST === '1' ? 1 : 2, testTimeout: process.env.TENRUSL_RELEASE_TEST === '1' ? 300000 : 120000, hookTimeout: 30000,
      sequence: { concurrent: false },
      coverage: {
        provider: 'v8', include: ['src/core/**/*.ts', 'adapters/**/*.ts'], exclude: ['src/core/types.ts', '**/tenrusl-*.ts', 'adapters/docker/**'], reporter: ['text', 'json', 'html'], reportsDirectory: 'coverage', reportOnFailure: true,
        // Core thresholds are minimum acceptance floors; do not lower them to force a pass.
        // Native V8 remapping and every threshold must pass before release.
        thresholds: { 'src/core/**/*.ts': { lines: 90, statements: 70, branches: 90, functions: 55 } },
      },
    },
  };
});
