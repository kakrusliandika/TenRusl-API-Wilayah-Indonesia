import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { tenruslValidateId, tenruslValidateAndSanitizeId, tenruslValidateParentChild, tenruslValidateKelurahanQuery, tenruslValidateSearchQuery, tenruslParseQuery, tenruslValidateLanguage, tenruslExtractParentId, tenruslValidateCacheParam } from '../../src/core/validator.ts';
test('TenRusl canonical string IDs retain zeroes', () => {
  for (const [tenruslLevel, tenruslId] of [['provinsi', '6201'], ['kabupaten', '62011002'], ['kecamatan', '620110022003'], ['kelurahan', '6201100220033004']] as const)
    tenruslAssert.equal(tenruslValidateId(tenruslId, tenruslLevel).valid, true); tenruslAssert.equal(tenruslExtractParentId('6201100220033004', 'kelurahan'), '620110022003');
});
for (const tenruslId of ['xx01', ' 6201', '6201 ', '0', '001', '0.1', '０１', '6201\n', '../6201', ''])
  test(`TenRusl rejects invalid ID ${JSON.stringify(tenruslId)}`, () => { tenruslAssert.equal(tenruslValidateId(tenruslId, 'provinsi').valid, false); tenruslAssert.equal(tenruslValidateAndSanitizeId(tenruslId, 'provinsi').valid, false); });
test('TenRusl parent prefix and required hierarchy', () => { tenruslAssert.equal(tenruslValidateParentChild('620110022003', 'kecamatan', '62011002', 'kabupaten').valid, true); tenruslAssert.equal(tenruslValidateParentChild('620110022003', 'kecamatan', '62021003', 'kabupaten').valid, false); tenruslAssert.equal(tenruslValidateKelurahanQuery({ provinsi_id: '6201', kabupaten_id: '62011002', kecamatan_id: '620110022003' }).valid, true); tenruslAssert.equal(tenruslValidateKelurahanQuery({ provinsi_id: '6202', kabupaten_id: '62011002', kecamatan_id: '620110022003' }).valid, false); tenruslAssert.equal(tenruslValidateKelurahanQuery({ provinsi_id: '6201' }).valid, false); });
test('TenRusl limit, language and cache input validation', () => {
  for (const tenruslLimit of ['0', '-1', '1.2', '51', 'abc'])
    tenruslAssert.equal(tenruslValidateSearchQuery({ q: 'Uji', limit: tenruslLimit }).valid, false); tenruslAssert.equal(tenruslValidateSearchQuery({ q: 'Uji', limit: '50' }).valid, true); tenruslAssert.equal(tenruslValidateSearchQuery({ q: 'x'.repeat(101) }).valid, false); tenruslAssert.equal(tenruslValidateLanguage('zz').valid, false); tenruslAssert.equal(tenruslValidateCacheParam('maybe').valid, false);
});
test('TenRusl duplicate and prototype query keys are rejected', () => {
  for (const tenruslQuery of ['lang=id&lang=en', 'q=a&q=a', '__proto__=x', 'constructor=x'])
    tenruslAssert.throws(() => tenruslParseQuery(new URLSearchParams(tenruslQuery))); tenruslAssert.equal(tenruslParseQuery(new URLSearchParams('provinsi_id=6201')).provinsi_id, '6201');
});

import { tenruslIsCanonicalEntity, tenruslValidateCanonicalRelation, tenruslValidateKemendagriCode, tenruslValidateBpsCode, tenruslCanonicalShardPath, tenruslValidateRukunWarga, tenruslValidatePostalCodes } from '../../src/core/validator.ts';
import { TENRUSL_JENIS_BY_LEVEL } from '../../src/core/types.ts';
import { tenruslRowsFixture } from '../../vitest.config.ts';
test('Canonical ID rejects legacy, number coercion and invalid segment markers', () => {
  for (const [level, id] of [['provinsi', '01'], ['kabupaten', '0102'], ['kecamatan', '010203'], ['kelurahan', '0102032004'], ['provinsi', '6301'], ['provinsi', '6200'], ['kabupaten', '62012001'], ['kabupaten', '62011000'], ['kecamatan', '620110023001'], ['kelurahan', '6201100220032001']] as const) tenruslAssert.equal(tenruslValidateId(id, level).valid, false);
  tenruslAssert.equal(tenruslValidateId(6201 as unknown as string, 'provinsi').valid, false);
  tenruslAssert.equal(tenruslCanonicalShardPath('kelurahan', '6201100220033004'), 'kelurahan/620110022003.json');
});
test('All kinds, nullable metadata, self ID, official formats and parent relations', () => {
  const rows = tenruslRowsFixture();
  for (const row of Object.values(rows).flat()) tenruslAssert.ok(tenruslIsCanonicalEntity(row));
  for (const level of ['kabupaten', 'kecamatan', 'kelurahan'] as const) {
    for (const jenis of TENRUSL_JENIS_BY_LEVEL[level]) tenruslAssert.ok(tenruslIsCanonicalEntity({ ...rows[level][0], jenis }));
  }
  const village = rows.kelurahan[0];
  for (const patch of [{ kelurahan_id: '6201100220033005' }, { kode_lokal: '3000' }, { kode_pos: '00123' }, { kode_pos: ['123', '123'] }, { kode_pos: ['00123', '00123'] }, { kode_bps: 123 }, { jenis: 'provinsi' }, { extra: true }, { luas_wilayah_m2: -1 }]) tenruslAssert.equal(tenruslIsCanonicalEntity({ ...village, ...patch }), false);
  tenruslAssert.ok(tenruslValidateCanonicalRelation(village, rows.kecamatan[0]));
  tenruslAssert.equal(tenruslValidateCanonicalRelation(village, rows.kecamatan[1]), false);
  tenruslAssert.equal(tenruslValidateCanonicalRelation({ ...village, kode_kemendagri: '02.03.04.2004' }, rows.kecamatan[0]), false);
  tenruslAssert.ok(tenruslValidateKemendagriCode('01.02.03.2004', 'kelurahan')); tenruslAssert.equal(tenruslValidateKemendagriCode('0102032004', 'kelurahan'), false);
  tenruslAssert.ok(tenruslValidateBpsCode(null, 'kelurahan')); tenruslAssert.ok(tenruslValidateBpsCode('0102032004', 'kelurahan')); tenruslAssert.equal(tenruslValidateBpsCode('123', 'kelurahan'), false);
});

import { tenruslSearchNeedsWideScan, tenruslNormalizeSearchText } from '../../src/core/validator.ts';
test('Short and Unicode search compatibility with strict scopes and bounded query parser', () => {
  for (const q of ['a', 'an', 'ＣＡＦÉ', '01.02.03.2004', '00123']) tenruslAssert.ok(tenruslValidateSearchQuery({ q }).valid, q);
  tenruslAssert.equal(tenruslNormalizeSearchText(' ＣＡＦÉ  UJI '), 'café uji');
  tenruslAssert.ok(tenruslSearchNeedsWideScan('an')); tenruslAssert.ok(!tenruslSearchNeedsWideScan('an Aceh'));
  tenruslAssert.ok(tenruslValidateSearchQuery({ q: 'an', provinsi_id: '6201' }).valid);
  tenruslAssert.ok(!tenruslValidateSearchQuery({ q: 'an', provinsi_id: '6202', kabupaten_id: '62011002' }).valid);
  tenruslAssert.throws(() => tenruslParseQuery(new URLSearchParams(Array.from({ length: 65 }, (_, i) => ['p' + i, '1']))));
});

test('Local unit exact keys, unknown versus empty and source identifiers', () => {
  const village = '6201100220033004'; const rw = { id: village + ':rw:001', kelurahan_id: village, nomor: '001', jenis: 'equivalent', nama: null, source_id: 'fixture.source', rukun_tetangga: null };
  for (const value of [null, [], [rw], [{ ...rw, rukun_tetangga: [] }]]) tenruslAssert.ok(tenruslValidateRukunWarga(value, village));
  for (const value of [[{ ...rw, source_id: '../bad' }], [{ ...rw, nomor: 1 }], [{ ...rw, extra: true }], [rw, rw]]) tenruslAssert.equal(tenruslValidateRukunWarga(value, village), false);
  tenruslAssert.ok(tenruslValidatePostalCodes(['00124', '00125'])); tenruslAssert.equal(tenruslValidatePostalCodes(['00124', '00124']), false);
});

import * as validators from '../../src/core/validator.ts';
test('RW and RT canonical identities reject duplicate numbers, foreign parents and invalid source IDs', () => {
  const village = '6201100220033004', rwId = village + ':rw:001', rtId = rwId + ':rt:001';
  const rt = { id: rtId, rw_id: rwId, nomor: '001', jenis: 'rt', nama: null, source_id: 'fixture' };
  const rw = { id: rwId, kelurahan_id: village, nomor: '001', jenis: 'rw', nama: null, source_id: 'fixture', rukun_tetangga: [rt] };
  tenruslAssert.equal(tenruslValidateRukunWarga([rw], village), true);
  tenruslAssert.equal(tenruslValidateRukunWarga([{ ...rw, nama: 'RW UJI', rukun_tetangga: null }], village), true);
  for (const value of [[rw, rw], [{ ...rw, nomor: '!' }], [{ ...rw, jenis: 'wrong' }], [{ ...rw, id: 'foreign' }], [{ ...rw, kelurahan_id: 'foreign' }], [{ ...rw, source_id: 'invalid source' }], [{ ...rw, nama: ' leading' }], [{ ...rw, rukun_tetangga: [rt, rt] }], [{ ...rw, rukun_tetangga: [{ ...rt, id: 'foreign' }] }], [{ ...rw, rukun_tetangga: [{ ...rt, rw_id: 'foreign' }] }], [{ ...rw, rukun_tetangga: [{ ...rt, jenis: 'rw' }] }], [{ ...rw, rukun_tetangga: 'unknown' }], {}]) tenruslAssert.equal(tenruslValidateRukunWarga(value, village), false);
  tenruslAssert.equal(tenruslValidateRukunWarga([rw], 'bad'), false);
  tenruslAssert.equal(validators.tenruslValidatePostalQuery({ kode_pos: '00123' }).valid, true); tenruslAssert.equal(validators.tenruslValidatePostalQuery({ kode_pos: '00123', lang: 'xx' }).valid, false); tenruslAssert.equal(validators.tenruslValidatePostalQuery({ kode_pos: '00123', foreign: 'x' }).valid, false);
  tenruslAssert.equal(validators.tenruslValidateRwQuery({ kelurahan_id: village }).valid, true); tenruslAssert.equal(validators.tenruslValidateRwQuery({ kelurahan_id: village, cache: 'x' }).valid, false); tenruslAssert.equal(validators.tenruslValidateRtQuery({ rw_id: rwId }).valid, true); tenruslAssert.equal(validators.tenruslValidateRtQuery({ rw_id: 'bad' }).valid, false); tenruslAssert.equal(validators.tenruslValidateRtQuery({ rw_id: rwId, lang: 'xx' }).valid, false);
});
test('Canonical parent paths and administrative schema reject missing and foreign identity fields', () => {
  const rows = tenruslRowsFixture(), p = rows.provinsi[0], k = rows.kabupaten[0], d = rows.kecamatan[0], v = rows.kelurahan[0];
  tenruslAssert.equal(validators.tenruslIsKabupatenInProvinsi(k.id, p.id), true); tenruslAssert.equal(validators.tenruslIsKecamatanInKabupaten(d.id, k.id), true); tenruslAssert.equal(validators.tenruslIsKelurahanInKecamatan(v.id, d.id), true); tenruslAssert.equal(validators.tenruslIsKelurahanInKecamatan(v.id, rows.kecamatan[1].id), false);
  tenruslAssert.equal(validators.tenruslCanonicalListPath('provinsi'), 'provinsi.json'); tenruslAssert.equal(validators.tenruslCanonicalListPath('provinsi', p.id), null); tenruslAssert.equal(validators.tenruslCanonicalListPath('kecamatan', k.id), `kecamatan/${k.id}.json`); tenruslAssert.equal(validators.tenruslCanonicalListPath('kecamatan', 'bad'), null);
  tenruslAssert.equal(validators.tenruslValidateDownloadQuery({}).valid, false); tenruslAssert.equal(validators.tenruslValidateDownloadQuery({ format: 'csv' }).valid, true); tenruslAssert.equal(validators.tenruslValidateDownloadQuery({ format: 'exe' }).valid, false);
  tenruslAssert.equal(validators.tenruslBuildValidationError({ valid: true }), null); tenruslAssert.equal(validators.tenruslBuildValidationError({ valid: false })?.code, 'VALIDATION_ERROR');
  for (const value of [null, [], {}, { ...p, extra: true }, { ...p, id: 'bad' }, { ...p, kode_lokal: 'wrong' }, { ...p, nama: ' ' }, { ...p, nama_singkat_lain: [null] }, { ...p, luas_wilayah_m2: -1 }, { ...p, tahun_berdiri: 0 }, { ...p, tahun_resmi: 10000 }, { ...p, ibu_kota: '' }, { ...p, logo: '\n' }, { ...k, jenis: 'desa' }, { ...v, kode_pos: ['12345', '12345'] }, { ...v, kecamatan_id: '620210032004' }]) tenruslAssert.equal(tenruslIsCanonicalEntity(value), false);
  tenruslAssert.equal(tenruslIsCanonicalEntity({ ...p, luas_wilayah_m2: 100, tahun_berdiri: 2000, tahun_resmi: 2001, ibu_kota: 'UJI', dasar_hukum: 'UJI' }), true);
});
