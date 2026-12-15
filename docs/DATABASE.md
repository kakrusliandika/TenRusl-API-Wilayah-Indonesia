# Database contract

[README](../README.md) · [Data quality](DATA-QUALITY.md) · [API](API-REFERENCE.md)

The canonical source is JSON, schema version 2. The API exposes four administrative levels. Internal ID is a string independent from Kemendagri or BPS codes. Preserve leading zeros; do not derive an official identifier from an internal one. The source snapshot contains 38 provinces, 514 regencies/cities, 7,285 districts and 83,763 villages/local equivalents (91,600 total). These are structural counts, not proof of official current coverage.

| Level | Canonical path | Internal ID length | Parent |
|---|---|---:|---|
| Province | `data/provinsi.json` | 4 | none |
| Regency/city | `data/kabupaten/<province-id>.json` | 8 | province |
| District | `data/kecamatan/<regency-id>.json` | 12 | regency |
| Village | `data/kelurahan/<district-id>.json` | 16 | district |

Canonical fields and exact accepted types: [types.ts](../src/core/types.ts), [validator.ts](../src/core/validator.ts). `kode_kemendagri` is a dotted official code, `kode_bps` is a nullable string, `kode_pos` is a nullable array of unique five-digit strings. Official names, local kinds and aliases are preserved. `rukun_warga` is nullable, or an array of typed local units with `id`, `kelurahan_id`, string `nomor`, `jenis` (`rw`/`equivalent`), nullable `nama`, `source_id`, and nullable `rukun_tetangga`. RT has `id`, `rw_id`, `nomor`, `jenis` (`rt`/`equivalent`), `nama`, `source_id`. IDs are `<village-id>:rw:<nomor>` and `<rw-id>:rt:<nomor>`. Reject duplicate numbers under the same parent, numeric coercion, unknown fields, broken relationships and untrusted provenance. RT/RW are local units, not new Kemendagri levels.

`null` means unknown/unavailable in the absence of an attestation; a reviewed not-applicable attestation is distinct. Empty array is an observed empty collection, not fabricated coverage. `data/registry/ids.json` owns stable identity; `sources.json` owns file digests and reviewed evidence; `migrations.json` records approved identity changes only. Do not create migration events for simple metadata enrichment.

Immutable releases are built from canonical files under private `.staging/`. Each contains `meta.json`, `manifest.json`, `checksum.json`, hierarchical indexes, search shards/catalog, distribution objects (JSON/CSV/NDJSON), and lookup extensions when present. Runtime verification uses the separately approved SHA-256 of `checksum.json`; individual objects and downloads are verified. Do not edit `public/data/<version>/` or generated `dist` by hand.

Run `npm run validate:canonical`, `npm run data:report`, build a new candidate via `npm run build:data -- --stage-only --version <fresh-version>`, and validate via `npm run data:validate-shards -- --stage <actual-stage>`. Enrichment uses `scripts/enrich-canonical-data.mjs` with dry-run by default; inspect its documented CLI and reviewed evidence before applying. Back up canonical files and registry, use maintenance mode and record transaction/approval. Rollback uses the approved backup and restores matching application, version, origin and checksum pin. Never reassign existing ID to fill a missing field.

## Administrative types and display

| `jenis` at kabupaten level | Count in canonical input | Presentation label |
|---|---:|---|
| `kabupaten` | 415 | Kabupaten |
| `kota` | 93 | Kota |
| `kabupaten_administrasi` | 1 | Kabupaten Administrasi |
| `kota_administrasi` | 5 | Kota Administrasi |

Bogor is represented by `62131001` (kabupaten) and `62131019` (kota) under `6213` (Jawa Barat). Both retain `nama: "Bogor"`; name equality is not a duplicate ID. Use `jenis` to format the label and `id` as select value. The UI groups options by administrative type and preserves IDs across locales. `level: kabupaten` covers both regencies and cities. Kecamatan includes distrik, kapanewon and kemantren; local village terms are also preserved. See [types](../src/core/types.ts) for enums.

Current local candidate: `v1.0.1-canonical.5`. It is not an approved release. Preserve older immutable artifacts externally for rollback. The 7,838 canonical region JSON files plus 3 registry files remain source inputs; generated representations are intentionally different from the canonical source. Do not use SQL migration scripts or treat `dist/` as a database. See [current coverage](DATA-QUALITY.md) for measured non-null fields and the unresolved official baseline discrepancy.
