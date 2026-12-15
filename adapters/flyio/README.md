# TenRusl — Fly.io deployment

[README](../../README.md) · [Deployment](../../docs/DEPLOYMENT.md) · [Security](../../SECURITY.md)

## Deployment contract

[fly.toml](../../fly.toml) selects Dockerfile, internal port 3000, health check, rolling strategy and initial 512 MiB memory. Review app name, region, auto-stop and resource settings; these are configuration defaults, not measured capacity. Use an existing authorized app/staging project. Inject build arguments via the selected image build mechanism and runtime values via provider settings; a runtime-only secret does not satisfy the build.

## Required build and runtime inputs

Set `TENRUSL_DATA_VERSION` and `TENRUSL_RELEASE_CHECKSUM_SHA256` to independently approved version and checksum in both Docker build arguments and runtime environment. Configure `NODE_ENV=production`, `TENRUSL_RATE_LIMIT_ENABLED=true`, and the actual runtime port (container default 3000). Do not use local-only checksum opt-in. Supply credentials through provider secret management, not Docker build args or repository files. The pin is a digest, not a credential. If the provider cannot inject build args, build the image in an authorized CI environment and use an independently verified image artifact if supported; do not weaken the Dockerfile validation. Review the actual provider plan, limits and deployment interface before provisioning.

## Staging acceptance and rollback

The [Dockerfile](../../Dockerfile) rebuilds from source and validates exact immutable snapshot bytes; the runtime image does not need a remote data origin for its local snapshot. Health path `/api/v1/health` must return HTTP 200; check `/api/v1/meta` for version, test static routes, JSON 404, headers and download digests. Health is sampled readiness, not full integrity. Configure TLS, trusted ingress, traffic and resource protection; per-instance rate limit is not global. Run native Docker verification and authorized staging checks per [Development](../../docs/DEVELOPMENT.md) and [Deployment](../../docs/DEPLOYMENT.md). No live deploy or native provider acceptance is asserted. Roll back to matching previously approved image/version/pin, never edit snapshot bytes.
