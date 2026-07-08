import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');
const OLD_DIR = path.join(__dirname, '../data');
const REPORTS_DIR = path.join(__dirname, '../data/reports');
const OFFICIAL_DIR = path.join(__dirname, '../data/official');

async function generateDataReport() {
  console.log('=== Memulai Pembuatan Laporan Audit ===');

  // Load data lama
  const oldProv = JSON.parse(fs.readFileSync(path.join(OLD_DIR, 'provinsi.json'), 'utf-8'));
  const oldKab = JSON.parse(fs.readFileSync(path.join(OLD_DIR, 'kabupaten.json'), 'utf-8'));
  const oldKec = JSON.parse(fs.readFileSync(path.join(OLD_DIR, 'kecamatan.json'), 'utf-8'));
  const oldKel = JSON.parse(fs.readFileSync(path.join(OLD_DIR, 'kelurahan.json'), 'utf-8'));

  // Load data resmi ternormalisasi
  const normProv = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8'));
  const normKab = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8'));
  const normKec = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8'));
  const normKel = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8'));

  // Load diff & needs review
  const diff = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'tenrusl-data-diff-v1.0.1.json'), 'utf-8'));
  const needsReview = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'tenrusl-data-needs-review-v1.0.1.json'), 'utf-8'));
  const relationsValidation = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'tenrusl-data-relations-validation.json'), 'utf-8'));
  const fetchStatus = JSON.parse(fs.readFileSync(path.join(OFFICIAL_DIR, 'fetch-status.json'), 'utf-8'));

  // 1. Buat tenrusl-data-summary-v1.0.1.json
  const summary = {
    audit_date: new Date().toISOString(),
    status_2026: fetchStatus.status,
    sumber_data: fetchStatus.source,
    total_data_lama: {
      provinsi: oldProv.length,
      kabupaten: oldKab.length,
      kecamatan: oldKec.length,
      kelurahan: oldKel.length,
      total: oldProv.length + oldKab.length + oldKec.length + oldKel.length
    },
    total_data_normalisasi: {
      provinsi: normProv.length,
      kabupaten: normKab.length,
      kecamatan: normKec.length,
      kelurahan: normKel.length,
      total: normProv.length + normKab.length + normKec.length + normKel.length
    },
    perbandingan: {
      cocok: {
        provinsi: diff.provinsi.matched.length,
        kabupaten: diff.kabupaten.matched.length,
        kecamatan: diff.kecamatan.matched.length,
        kelurahan: diff.kelurahan.matched.length
      },
      berbeda: {
        provinsi: diff.provinsi.modified.length,
        kabupaten: diff.kabupaten.modified.length,
        kecamatan: diff.kecamatan.modified.length,
        kelurahan: diff.kelurahan.modified.length
      },
      hilang: {
        provinsi: diff.provinsi.missing.length,
        kabupaten: diff.kabupaten.missing.length,
        kecamatan: diff.kecamatan.missing.length,
        kelurahan: diff.kelurahan.missing.length
      },
      tambahan: {
        provinsi: diff.provinsi.added.length,
        kabupaten: diff.kabupaten.added.length,
        kecamatan: diff.kecamatan.added.length,
        kelurahan: diff.kelurahan.added.length
      }
    },
    validasi_relasi: {
      kabupaten_orphans: relationsValidation.kabupaten_orphans.length,
      kecamatan_orphans: relationsValidation.kecamatan_orphans.length,
      kelurahan_orphans: relationsValidation.kelurahan_orphans.length,
      invalid_codes: relationsValidation.invalid_codes.length
    }
  };

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'tenrusl-data-summary-v1.0.1.json'),
    JSON.stringify(summary, null, 2),
    'utf-8'
  );

  // 2. Buat tenrusl-data-audit-v1.0.1.md
  const mdAuditContent = `# Laporan Audit Data Wilayah Indonesia v1.0.1

## Informasi Audit
- **Tanggal Audit**: ${summary.audit_date}
- **Sumber Data Pembanding**: ${summary.sumber_data}
- **Status Validasi Tahun 2026**: \`${summary.status_2026}\`

## Ringkasan Data

| Tingkat Wilayah | Total Data Lama | Total Data Normalisasi | Cocok | Berbeda | Hilang | Tambahan |
| --- | --- | --- | --- | --- | --- | --- |
| Provinsi | ${summary.total_data_lama.provinsi} | ${summary.total_data_normalisasi.provinsi} | ${summary.perbandingan.cocok.provinsi} | ${summary.perbandingan.berbeda.provinsi} | ${summary.perbandingan.hilang.provinsi} | ${summary.perbandingan.tambahan.provinsi} |
| Kabupaten/Kota | ${summary.total_data_lama.kabupaten} | ${summary.total_data_normalisasi.kabupaten} | ${summary.perbandingan.cocok.kabupaten} | ${summary.perbandingan.berbeda.kabupaten} | ${summary.perbandingan.hilang.kabupaten} | ${summary.perbandingan.tambahan.kabupaten} |
| Kecamatan | ${summary.total_data_lama.kecamatan} | ${summary.total_data_normalisasi.kecamatan} | ${summary.perbandingan.cocok.kecamatan} | ${summary.perbandingan.berbeda.kecamatan} | ${summary.perbandingan.hilang.kecamatan} | ${summary.perbandingan.tambahan.kecamatan} |
| Kelurahan/Desa | ${summary.total_data_lama.kelurahan} | ${summary.total_data_normalisasi.kelurahan} | ${summary.perbandingan.cocok.kelurahan} | ${summary.perbandingan.berbeda.kelurahan} | ${summary.perbandingan.hilang.kelurahan} | ${summary.perbandingan.tambahan.kelurahan} |
| **Total** | **${summary.total_data_lama.total}** | **${summary.total_data_normalisasi.total}** | **-** | **-** | **-** | **-** |

## Validasi Relasi & Integritas Data
- **Kabupaten Yatim (Orphan)**: ${summary.validasi_relasi.kabupaten_orphans}
- **Kecamatan Yatim (Orphan)**: ${summary.validasi_relasi.kecamatan_orphans}
- **Kelurahan Yatim (Orphan)**: ${summary.validasi_relasi.kelurahan_orphans}
- **Kode Tidak Sinkron**: ${summary.validasi_relasi.invalid_codes}

## Rekomendasi Update Dataset
1. **Normalisasi Kode Wilayah**: Pastikan semua kode wilayah bertipe string dan angka nol di depan tidak hilang.
2. **Pembaruan Provinsi Baru**: Tambahkan provinsi hasil pemekaran di Papua (Papua Selatan, Papua Tengah, Papua Pegunungan, Papua Barat Daya) dengan kode standar Kemendagri.
3. **Perbaikan Relasi Yatim**: Segera perbaiki data kelurahan/desa yang tidak memiliki parent kecamatan yang valid.
`;

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'tenrusl-data-audit-v1.0.1.md'),
    mdAuditContent,
    'utf-8'
  );

  // 3. Buat tenrusl-data-2026-check-v1.0.1.md
  const md2026CheckContent = `# Laporan Validasi Kondisi Wilayah Indonesia Tahun 2026

## Status Validasi 2026
- **Status**: \`${summary.status_2026}\`
- **Keterangan**: ${fetchStatus.message}

## Detail Temuan Perubahan Wilayah (Simulasi/Estimasi 2026)
Berikut adalah daftar wilayah yang memerlukan review manual atau mengalami perubahan kode/nama berdasarkan data pembanding resmi terbaru:

### Perubahan Provinsi
${diff.provinsi.modified.length === 0 ? 'Tidak ada perubahan nama/kode provinsi.' : diff.provinsi.modified.map(m => `- **Kode ${m.code}**: Mengalami perubahan nama dari \`${m.old.name}\` menjadi \`${m.new.name}\` (Alasan: ${m.reason})`).join('\n')}

### Provinsi Baru / Pemekaran
${diff.provinsi.added.length === 0 ? 'Tidak ada provinsi baru.' : diff.provinsi.added.map(a => `- **Kode ${a.code}**: \`${a.name}\` (Provinsi Baru)`).join('\n')}

### Kabupaten/Kota Baru atau Berubah
- Total Kabupaten/Kota Baru: ${diff.kabupaten.added.length}
- Total Kabupaten/Kota Berubah: ${diff.kabupaten.modified.length}

### Kecamatan Baru atau Berubah
- Total Kecamatan Baru: ${diff.kecamatan.added.length}
- Total Kecamatan Berubah: ${diff.kecamatan.modified.length}

### Kelurahan/Desa Baru atau Berubah
- Total Kelurahan/Desa Baru: ${diff.kelurahan.added.length}
- Total Kelurahan/Desa Berubah: ${diff.kelurahan.modified.length}

## Kesimpulan & Langkah Selanjutnya
Diperlukan review manual menggunakan Kepmen Kemendagri terbaru tahun 2026 untuk memastikan seluruh kode wilayah 100% akurat sebelum dirilis ke production.
`;

  fs.writeFileSync(
    path.join(REPORTS_DIR, 'tenrusl-data-2026-check-v1.0.1.md'),
    md2026CheckContent,
    'utf-8'
  );

  console.log('Semua file laporan berhasil dibuat di data/reports/');
}

generateDataReport().catch(err => {
  console.error('Gagal membuat laporan:', err);
  process.exit(1);
});
