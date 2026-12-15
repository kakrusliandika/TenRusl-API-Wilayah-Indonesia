# Changelog

## Unreleased — cumulative refactoring categories 01–15 (2026-12-13)

Application 1.0.1 · REST API v1 · canonical schema 2 · local dataset candidate `v1.0.1-canonical.5`. No production publication or independent official approval is asserted. Date describes this remediation documentation, not a release date.

### Changed

- Move manually maintained frontend assets and favicon to `frontend/`; generate `public/`, `dist/` and inventory from source; exact source-only packaging and Git ignore policy. Keep canonical data and registry tracked. Clean checkout regenerates output.
- Introduce local SVG logo/favicon and consistent sprite, preserve flag bytes; separate landing from Playground; refine all 28 routes, shared navigation, ID/EN/AR, RTL and theme controls.
- Fix bounded metadata reads/generation and filesize validation for expanded provenance (256 KiB shared maximum); separate native regression and V8 threshold evidence, and use a bounded loopback Docker smoke profile.
- Candidate `.5` separates the subsequent BPS, area and RW enrichment from immutable `.4`; no official approval or publication asserted.
- Align local candidate version, release checksums, immutable publication, explicit runtime trust, field-level provenance report and dry-run enrichment. OpenAPI change required candidate `.4`; previous snapshots remain immutable. No mass canonical rewrite or fabricated metadata.
- Harden cache cancellation, canonical search reuse across languages, data reader, security and adapters. Preserve API envelope, English aliases and read-only behavior; explicit remote origin and pin for edge/serverless.
- Separate Playground explorer/request/search, preserve locale selection and response identity, distinguish Bogor regency/city by kind and ID, keep raw error response. Download HEAD uses Repr-Digest; version mismatch and metadata error disable stale links. HTML 404 and JSON API 404 stay distinct.
- Add source/secret and regression gates, native browser matrix, bounded benchmark, strict CI candidate packaging, native/edge verification and evidence upload. Update technical guides, provider guides, security policy and README.

### Compatibility and operator actions

- Move/backup manual source assets before untracking `public/`; generated output, local secrets and stale deployment artifacts must not enter source package. Archive old audit reports outside active repository. Rebuild frontend after changelog update and rebuild deploy output; do not manually edit generated inventory.
- Keep schema 2 ID strings (4/8/12/16 digits) and canonical names; use `jenis` for labels. Old identifiers need reviewed mapping, not prefix/pad conversion.
- Application host rejects raw `/data/`; static consumers use separate approved immutable origin. Production/edge require explicit version and independently reviewed pin. Local candidate pin is not approval.
- Rollback restores matching approved app artifact, dataset version, checksum and origin; retain previous immutable release. No native/live rollback certification.

### Verification status

Local implementation and structural data report available; native Node 24, Vitest coverage, full browser matrix, hosted CI, provider/staging checks, official reconciliation and production approval remain outstanding. See [development](docs/DEVELOPMENT.md) and [deployment](docs/DEPLOYMENT.md). Target scores are acceptance goals, not measured certification.

## Historical candidate notes

The entries below describe earlier work, not current deployment status.

## Unreleased — canonical migration candidate

Application `1.0.1` · API path `v1` · schema `2` · dataset candidate `v1.0.1-canonical.1`.

### Breaking

- ID canonical string 4/8/12/16 digit menggantikan ID lama 2/4/6/10. Official codes terpisah; consumer wajib migrasi melalui mapping terverifikasi.
- Record menggunakan canonical fields, termasuk `kode_kemendagri`, `kode_bps`, `kode_lokal`, `nama_singkat_lain`, `kode_pos`; jenis administratif diperluas. Unknown metadata boleh null.
- Immutable parent-index menggantikan flat source dan per-record detail artifacts. Tidak ada kompatibilitas otomatis dengan ID lama.

### Changed

- Phase 01–03: lengkapi 78 shard DIY (438 record), koreksi parent Papua Barat Daya, canonical validator. Nasional 91.600 record, bukan verifikasi resmi terbaru.
- Phase 04–06: provenance/ID registry, immutable build, search Bloom candidate shards, verified data reader dan API.
- Phase 07–09: weighted rate limiting, CSP, frontend contract snapshot, ID/EN dan theme, packaging JSON-only.
- Phase 10–12: shared deployment builder, distribution origin, Node/Docker/Nginx, canonical fixture/unit tests.
- Phase 13–15: integration tests, real dataset measurement, quality gate migration, CI candidate workflow dan documentation.

### Release status

Not released. Native Node 24/npm clean install, Vitest coverage, Chromium, Docker/Wrangler, hosted CI, official reconciliation dan live production gates pending. Legacy file cleanup is an operator action. See [development gates](docs/DEVELOPMENT.md) and [migration contract](docs/API-REFERENCE.md).

## Historical snapshots

Previous audit reports (`audit-report.md`, `audit-laporan.md`, `refactor-report.md`) are historical evidence to archive outside the active source checkout; their older scores, commands and data totals are not the current contract.

### Post-Phase 15 corrective candidate (2026-12-11)

- Correct synthetic credential fixture and compiled Worker package import closure.
- Add deny-by-default Docker context and use it in CI.
- Pin npm lifecycle script policy to locked versions; native installation and audit remain pending.
- Require zero observed discrepancies for the official reference release gate.
- Permit isolated provider build staging and clean temporary generated releases.
- Local evidence does not authorize production deployment.

### Earlier remediation — phases 01–09 (unreleased)

- Source ZIP uses an exact allowlist and extracted secret scan; local `.env` is excluded, not deleted.
- Provenance review records unresolved official evidence and the one-village discrepancy without changing canonical IDs or data.
- Trusted checksum catalog pin is required for production/edge; version and content are checked independently of the storage response. Download preflight and per-block streaming integrity reject corruption; digest headers support consumer verification.
- Application host no longer serves raw `/data/`; use versioned immutable distribution origin. This is a compatibility change for direct asset consumers, not an API v1 route removal.
- Normalize search/cache, preserve short-query compatibility with scoped budgets and higher wide-search cost; improve frontend contract and security headers.
- Extend unit/integration regression, update provider fixtures, require candidate pin consistency in CI/Docker and separate application/origin smoke. Keep native browser and real-dataset gates explicit; no coverage threshold or dependency changes.
- No production publication, official data approval, native CI or provider acceptance is asserted by this package.
