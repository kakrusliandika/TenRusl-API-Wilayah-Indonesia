# Data quality and official provenance

[Database](DATABASE.md) · [API](API-REFERENCE.md) · [README](../README.md)

## Current canonical inventory

Measured from the cumulative source with `scripts/generate-data-report.mjs` on 2026-12-13. Structural validation: **PASS**; official verification: **PENDING**. This is a repository snapshot, not a statement of today's official national counts.

| Level | Records |
|---|---:|
| Provinsi | 38 |
| Kabupaten/kota | 514 |
| Kecamatan/distrik | 7,285 |
| Desa/kelurahan | 83,763 |
| Total | 91,600 |

Registry baseline note: external village count differs by one and remains unresolved. `v1.0.1-canonical.5` is a development candidate, not official publication. Includes the cumulative BPS, area and RW patches through RW Batch 04; this acceptance patch changes no canonical records.

## Field coverage

| Level | Field | Total | Filled | Empty array | Null | Verified attestation |
|---|---|---:|---:|---:|---:|---:|
| provinsi | `kode_bps` | 38 | 38 | 0 | 0 | 0 |
| provinsi | `luas_wilayah_m2` | 38 | 38 | 0 | 0 | 0 |
| kabupaten | `kode_bps` | 514 | 514 | 0 | 0 | 0 |
| kabupaten | `luas_wilayah_m2` | 514 | 514 | 0 | 0 | 0 |
| kecamatan | `kode_bps` | 7,285 | 1,211 | 0 | 6,074 | 0 |
| kecamatan | `luas_wilayah_m2` | 7,285 | 1,755 | 0 | 5,530 | 0 |
| kecamatan | `ibu_kota` | 7,285 | 67 | 0 | 7,218 | 0 |
| kelurahan | `kode_bps` | 83,763 | 522 | 0 | 83,241 | 0 |
| kelurahan | `kode_pos` | 83,763 | 83,763 | 0 | 0 | 0 |
| kelurahan | `rukun_warga` | 83,763 | 429 | 0 | 83,334 | 0 |
| kelurahan | `rukun_tetangga` | 83,763 | 0 | 0 | 83,763 | 0 |
| kelurahan | `luas_wilayah_m2` | 83,763 | 906 | 0 | 82,857 | 0 |

All 91,600 `logo` fields are null. Filled does not mean verified. In particular, all canonical village postcode arrays are populated, but none has verified attestation in this report; the pinned postal lookup can therefore return zero matches. RW and nested RT coverage depend on evidence, not population count. `null` denotes unknown/unavailable unless an attestation says not applicable; `[]` denotes observed empty collection only when its scope is established. `verified`, `unverified`, `not_available`, `not_applicable` are distinct. Registry review attests evidence integrity; it is not independent authentication of government authorship.

## Source policy

| Domain | Reference for reconciliation (not a claim of completed review) |
|---|---|
| Administrative hierarchy | [Kemendagri JDIH](https://jdih.kemendagri.go.id/), [JDIH BPK](https://peraturan.bpk.go.id/) |
| Statistical codes | [BPS](https://www.bps.go.id/) |
| Postal mapping | [Pos Indonesia](https://kodepos.posindonesia.co.id/), [Satu Data](https://data.go.id/) |
| Local units | Relevant official regional portals and reviewed records |

Collect original evidence, source URL, revision/effective date, scope, license/permission, SHA-256 and independent reviewer. Keep raw evidence private; do not ingest household/personal identifiers. Match by official code and hierarchy, not name alone. Record missing, extra, field conflict and unavailable scope separately. A matching total does not prove record parity; reconcile pemekaran and identity migration explicitly. Never fill unknown values by inference.

## Reconciliation and enrichment

```bash
npm run validate:canonical
npm run data:report
```

The report writes `report.json` and `missing-records.json` under its printed private audit stage, and summarizes field, province, kind and source coverage. After human review of the reference manifest, replace the placeholders in the following commands with real reviewed inputs:

```bash
npm run data:fetch-reference -- --manifest "$REFERENCE_MANIFEST" --sha256 "$REFERENCE_SHA256" --approve-provenance
npm run data:compare-reference -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256" --require-match
npm run data:enrich -- --reference "$REFERENCE_STAGE" --sha256 "$REFERENCE_SHA256"
```

`REFERENCE_STAGE` is the actual printed intake stage. `--require-match` requires national scope and no observed discrepancies; an observed-field match is still not proof of all fields. Enrichment is dry-run by default. Inspect plan, minimal field diff, evidence and backups; only apply with `--apply --approve-plan` (reviewed plan SHA-256) and `--maintenance`. Preserve ID, kind and parents. See [intake](../scripts/fetch-official-reference.mjs), [comparison](../scripts/compare-official-data.mjs), [enrichment](../scripts/enrich-canonical-data.mjs) for exact implementation and rollback. No mass overwrite is required.

## Runtime data quality

`GET /api/v1/meta` reports active dataset metadata. `GET /api/v1/data-quality` and `/api/v1/versions` require pinned supported artifacts; 503 means unavailable, not verified or empty. The portal shows actual version, provenance and coverage, and rejects mixed-version responses. Runtime checksum pin proves bytes against a trusted input, not approval. Full official reconciliation and independent authorization remain release blockers.
