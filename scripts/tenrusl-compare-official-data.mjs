import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OLD_DIR = path.join(__dirname, '../data');
const NORM_DIR = path.join(__dirname, '../data/normalized');
const OUTPUT_DIR = path.join(__dirname, '../data/reports');

// Pastikan folder output ada
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function compareOfficialData() {
  console.log('=== Memulai Perbandingan Data Lama vs Data Resmi ===');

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

  // Hasil perbandingan
  const diff = {
    provinsi: { matched: [], modified: [], missing: [], added: [] },
    kabupaten: { matched: [], modified: [], missing: [], added: [] },
    kecamatan: { matched: [], modified: [], missing: [], added: [] },
    kelurahan: { matched: [], modified: [], missing: [], added: [] }
  };

  const needsReview = [];

  // 1. Bandingkan Provinsi
  console.log('Membandingkan Provinsi...');
  const oldProvMap = new Map(oldProv.map(p => [String(p.code), p]));
  const normProvMap = new Map(normProv.map(p => [p.code, p]));

  normProv.forEach(np => {
    const op = oldProvMap.get(np.code);
    if (op) {
      // Cek apakah ada perbedaan nama
      const opCleanName = op.name.trim().replace(/\s+/g, ' ');
      if (opCleanName !== np.name) {
        diff.provinsi.modified.push({
          code: np.code,
          old: { id: String(op.id), name: op.name, code: String(op.code) },
          new: np,
          reason: 'Perubahan nama wilayah'
        });
        needsReview.push({
          level: 'provinsi',
          code: np.code,
          issue: 'Perubahan nama wilayah',
          old_value: op.name,
          new_value: np.name
        });
      } else {
        diff.provinsi.matched.push(np.code);
      }
    } else {
      diff.provinsi.added.push(np);
      needsReview.push({
        level: 'provinsi',
        code: np.code,
        issue: 'Provinsi baru / Pemekaran',
        old_value: null,
        new_value: np.name
      });
    }
  });

  oldProv.forEach(op => {
    const opCode = String(op.code).padStart(2, '0');
    if (!normProvMap.has(opCode)) {
      diff.provinsi.missing.push({
        id: String(op.id),
        name: op.name,
        code: opCode
      });
      needsReview.push({
        level: 'provinsi',
        code: opCode,
        issue: 'Provinsi dihapus / digabung',
        old_value: op.name,
        new_value: null
      });
    }
  });

  // 2. Bandingkan Kabupaten
  console.log('Membandingkan Kabupaten...');
  const oldKabMap = new Map(oldKab.map(k => [String(k.full_code).padStart(4, '0'), k]));
  const normKabMap = new Map(normKab.map(k => [k.full_code, k]));

  normKab.forEach(nk => {
    const ok = oldKabMap.get(nk.full_code);
    if (ok) {
      const okCleanName = ok.name.trim().replace(/\s+/g, ' ');
      if (okCleanName !== nk.name || ok.type !== nk.type) {
        diff.kabupaten.modified.push({
          code: nk.full_code,
          old: { id: String(ok.id), name: ok.name, code: String(ok.code), full_code: String(ok.full_code), type: ok.type },
          new: nk,
          reason: okCleanName !== nk.name ? 'Perubahan nama wilayah' : 'Perubahan tipe wilayah (Kab/Kota)'
        });
      } else {
        diff.kabupaten.matched.push(nk.full_code);
      }
    } else {
      diff.kabupaten.added.push(nk);
    }
  });

  oldKab.forEach(ok => {
    const okFullCode = String(ok.full_code).padStart(4, '0');
    if (!normKabMap.has(okFullCode)) {
      diff.kabupaten.missing.push({
        id: String(ok.id),
        name: ok.name,
        full_code: okFullCode
      });
    }
  });

  // 3. Bandingkan Kecamatan
  console.log('Membandingkan Kecamatan...');
  const oldKecMap = new Map(oldKec.map(k => [String(k.full_code).padStart(6, '0'), k]));
  const normKecMap = new Map(normKec.map(k => [k.full_code, k]));

  normKec.forEach(nk => {
    const ok = oldKecMap.get(nk.full_code);
    if (ok) {
      const okCleanName = ok.name.trim().replace(/\s+/g, ' ');
      if (okCleanName !== nk.name) {
        diff.kecamatan.modified.push({
          code: nk.full_code,
          old: { id: String(ok.id), name: ok.name, code: String(ok.code), full_code: String(ok.full_code) },
          new: nk,
          reason: 'Perubahan nama wilayah'
        });
      } else {
        diff.kecamatan.matched.push(nk.full_code);
      }
    } else {
      diff.kecamatan.added.push(nk);
    }
  });

  oldKec.forEach(ok => {
    const okFullCode = String(ok.full_code).padStart(6, '0');
    if (!normKecMap.has(okFullCode)) {
      diff.kecamatan.missing.push({
        id: String(ok.id),
        name: ok.name,
        full_code: okFullCode
      });
    }
  });

  // 4. Bandingkan Kelurahan
  console.log('Membandingkan Kelurahan (ini mungkin memakan waktu)...');
  const oldKelMap = new Map(oldKel.map(k => [String(k.full_code).padStart(10, '0'), k]));
  const normKelMap = new Map(normKel.map(k => [k.full_code, k]));

  normKel.forEach(nk => {
    const ok = oldKelMap.get(nk.full_code);
    if (ok) {
      const okCleanName = ok.name.trim().replace(/\s+/g, ' ');
      if (okCleanName !== nk.name || (ok.pos_code && String(ok.pos_code).trim() !== nk.pos_code)) {
        diff.kelurahan.modified.push({
          code: nk.full_code,
          old: { id: String(ok.id), name: ok.name, code: String(ok.code), full_code: String(ok.full_code), pos_code: ok.pos_code },
          new: nk,
          reason: okCleanName !== nk.name ? 'Perubahan nama wilayah' : 'Perubahan kode pos'
        });
      } else {
        diff.kelurahan.matched.push(nk.full_code);
      }
    } else {
      diff.kelurahan.added.push(nk);
    }
  });

  oldKel.forEach(ok => {
    const okFullCode = String(ok.full_code).padStart(10, '0');
    if (!normKelMap.has(okFullCode)) {
      diff.kelurahan.missing.push({
        id: String(ok.id),
        name: ok.name,
        full_code: okFullCode
      });
    }
  });

  // Tulis output JSON
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'tenrusl-data-diff-v1.0.1.json'),
    JSON.stringify(diff, null, 2),
    'utf-8'
  );

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'tenrusl-data-needs-review-v1.0.1.json'),
    JSON.stringify(needsReview, null, 2),
    'utf-8'
  );

  console.log('Hasil perbandingan disimpan di data/reports/tenrusl-data-diff-v1.0.1.json');
  console.log('Data yang perlu review disimpan di data/reports/tenrusl-data-needs-review-v1.0.1.json');
}

compareOfficialData().catch(err => {
  console.error('Gagal membandingkan data:', err);
  process.exit(1);
});
