# Static CDN — immutable dataset distribution

[README](../../README.md) · [Deployment](../../docs/DEPLOYMENT.md) · [Database](../../docs/DATABASE.md)

This is a distribution-only adapter guide, not an API server. Only approved immutable snapshot bytes may be exposed. Supply explicit `TENRUSL_DATA_VERSION` and independently approved `TENRUSL_RELEASE_CHECKSUM_SHA256` in the shell, and ensure matching local validated snapshot exists (or enable reviewed private rebuild). From project root:

```bash
npm run data:validate-shards -- --version "$TENRUSL_DATA_VERSION" --sha256 "$TENRUSL_RELEASE_CHECKSUM_SHA256"
node scripts/build-deployment.mjs origin
```

Output `.staging/distribution-origin/` contains `data/<version>/...`. Publish that directory only after approval, maintaining paths and exact SHA-256 bytes; no redirects or transformations. Serve JSON as application/json, CSV as text/csv, NDJSON as application/x-ndjson. Versioned objects can use immutable caching; version selection lives outside immutable content. Configure TLS, traffic quotas and bandwidth/concurrency limits independently. Never expose repository source, raw reference evidence, `.env`, or staging internals. The origin may contain runtime indexes and controls intentionally required by distribution; review their provenance and permissions before publication.

Layout includes `provinsi/index.json`, `kabupaten/<province-id>/index.json`, `kecamatan/<province-id>/<regency-id>/index.json`, `kelurahan/<province-id>/<regency-id>/<district-id>/index.json`, search shards/catalog, meta/manifest/checksum, tree and `download/all.min.json`, `download/all.csv`, `download/all.ndjson`. Detail lookups use parent list, not per-ID file. Application host denies `/data/`; configure the separate origin as `TENRUSL_ASSET_ORIGIN` and validate with deployment packaging and `check:deployment`. Static hosting does not implement API envelope, ranking, locale, quota or health. Preserve prior approved origin/release for rollback. Never claim hosted acceptance from a local checksum match.
