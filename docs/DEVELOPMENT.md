# Development, tests and quality gates

[README](../README.md) · [Setup](SETUP.md) · [Deployment](DEPLOYMENT.md) · [Security](../SECURITY.md)

## Daily workflow

Work on a clean branch using Node 24.x/npm 11–12 and the exact lockfile. Follow [Setup](SETUP.md) for the candidate. Edit tracked sources, not `public/`, `dist/`, generated inventory or `.staging/`. Frontend edits belong in `frontend/`, shared labels in `src/core/i18n.ts`, endpoint specification in `docs/openapi.yaml`. Data edits require a reviewed registry transaction and evidence. Keep ID strings, canonical names, administrative types and parent relations stable. Test all consumers of a shared change. No automatic release approval from development.

```bash
npm run frontend:build
npm run frontend:check
npm run lint
npm run typecheck
npm run build
npm run validate:canonical
npm run data:report
```

`frontend:build` generates/checks output; `frontend:check` reads only. `build` compiles Node and Worker. `build:node` and `build:worker` are separate targets, each with frontend prerequisites. `npm run dev` watches the Node TypeScript entry; rerun the frontend generator after editing JSON/CSS/JS. `npm run typecheck:all` also needs Bun types, Deno and Wrangler. Dependency versions and install permissions live in package/lockfile; do not add global allow-all script overrides, `--force`, legacy peer or engine bypass. `npm audit` and `npm audit --omit=dev` require current advisory access; review findings, never report an offline scan as clean.

## Regression tiers

Prepare the configured candidate and export its local test pin as described in [Setup](SETUP.md). These commands are real scripts from [package.json](../package.json):

```bash
npm run test:api
npm run test:security
npm run test:headers
npm run test:cache
npm run test:data
npm run test:shards
npm run test:i18n
npm run test
npm run test:release
npm run test:coverage
npm run test:secrets
node --test scripts/publish-release-safe.selftest.mjs
```

`test` executes unit/integration; release-only tests are explicitly activated with `test:release` or `TENRUSL_RELEASE_TEST=1`. The browser suite is separate. Native V8 coverage thresholds in [vitest.config.ts](../vitest.config.ts) apply to `src/core/**/*.ts` in aggregate: lines 90%, branches 90%, statements 70%, functions 55%. Do not lower them or hide files to pass. Coverage is measured, not inferred from assertion counts. Local Node test-runner compatibility results are not native Vitest results.

## Browser and accessibility

```bash
python -m pip install playwright==1.57.0
python -m playwright install chromium firefox webkit
npm run test:browser
```

Linux CI installs browsers with `--with-deps`. Set `TENRUSL_BROWSER_PYTHON` if required. Matrix: 28 routes × 3 locales × 4 light/dark/system schemes × 8 widths (320/375/390/430/768/820/1280/1440) × 3 engines = 8,064 layout cases; 84 sampled screenshots. Test focus, keyboard, Escape, RTL, overflow, navigation, error/cancel, Bogor optgroups, response state, download and real 404. Inspect screenshots and 200% zoom manually as well. This does not certify WCAG compliance. `TENRUSL_BROWSER_ARTIFACTS` defaults to `.staging/browser`; optional `TENRUSL_VISUAL_BASELINE_DIR` compares independently reviewed PNGs (Pillow required). Missing browser/policy errors are BLOCKED or FAIL, never skipped to green. Do not auto-accept visual baselines.

## Benchmark and native verification

Run against a controlled local server with validated candidate. Choose a load profile within configured rate limits; 429 stops the phase, not a reason to disable protection in production.

```bash
npm run test:load -- --origin http://127.0.0.1:3000 --version "$TENRUSL_DATA_VERSION" --requests 8 --concurrency 2 --downloads --report .staging/load.json
npm run verify:native -- --node --docker --bun --deno --version "$TENRUSL_DATA_VERSION"
```

Measure p50/p95/p99, errors, throughput, cold/warm behavior, concurrency and full download SHA-256. Benchmark process RSS is client memory, not server peak; collect server CPU/RSS and provider metrics separately. For remote authorized staging use `--authorize-load` and the explicit origin; never load-test third parties. `verify:native` supports `--load-origin` with `--authorize-load` for bounded HTTPS profiles and `--ci-run` plus `--ci-commit` for a completed hosted run against the exact clean checkout. Local evidence is not a production SLO.

## Source packaging and acceptance

```bash
npm run check:secrets
npm run check:dependencies
npm run check:filesize -- --version "$TENRUSL_DATA_VERSION"
npm run package:source
npm run check:deployment -- --live-origin http://127.0.0.1:3000
npm run quality-gate -- --ci-candidate --native-docker --native-runtimes
```

Source ZIP uses the shared exact allowlist and scans extracted bytes. Run gates without local `.env` in the source tree; export values instead. Generated `public/`, `dist/`, `src/core/frontend-inventory.ts`, coverage and staging must not be tracked; foreign source and symlinks are rejected. Archive legacy audit reports outside the active checkout. Keep canonical `data/` and `frontend/` in Git. `.gitignore` does not untrack old files. See [README cleanup](../README.md#struktur-dan-kebijakan-repository).

Deployment validation also checks platform artifacts and origin; missing staging artifacts/credentials can block it. `quality-gate` exit 0 PASS, 1 FAIL, 2 BLOCKED. Candidate mode only excludes explicitly listed release-only blockers from its exit calculation; mandatory BLOCKED and all FAIL still fail. Full gate (without candidate flag) retains official reference, native, live and hosted evidence requirements. [CI workflow](../.github/workflows/ci.yml) builds a private candidate and collects evidence; edge verification is a separate protected manual job, no deployment. Review report details, not merely exit code.

## Acceptance evidence and contribution

Use `PASS` only for executed successful checks, `FAIL` for defects, `BLOCKED` for missing prerequisites/evidence. Prior local regression was run through Node 22 compatibility harness, not native Node 24/Vitest; native browser, coverage, hosted CI, provider, official data and approval remain outstanding. Keep reproducible logs with commit, version, pin, tool versions and authorized test profile. Never put credentials or private source evidence in reports. Submit focused changes, exact paths, tests, migration/rollback notes, and update Markdown and portal content when the contract changes. Update [CHANGELOG](../CHANGELOG.md) under Unreleased until actual publication is independently approved.

### Acceptance evidence

After applying the cumulative data patches use a new immutable development version (`v1.0.1-canonical.5`); never replace `.4`. Use the local candidate checksum only for tests. The quality gate writes `.staging/ci-evidence/gate-results.json` with exact version, checksum, available commit, toolchain versions, mode, individual results and exit code. It runs Vitest regression and V8 threshold checks independently. The hosted candidate job checks report identity against the current GitHub commit, dataset version and checksum, and requires every mandatory native gate to pass before accepting the report. A candidate exit 0 is not an independent publication approval. Native browser failure or a missing runtime remains a blocker. The disposable loopback Docker smoke uses a 200-unit rate-limit budget with enforcement enabled (six download HEAD/GET checks alone cost 120 units); the production default remains 100. Real staging must respect its configured ingress quota.

## Recover a clean local candidate and Git inventory

On a fresh source checkout, `public/data/` is intentionally absent. Run `npm run data:prepare-candidate` before `npm run data:validate-shards`; the preparation command is also a prerequisite of `npm run test:release`. It generates only the configured current default local candidate if missing, or validates an existing immutable snapshot against the canonical source. A missing externally pinned artifact must be restored exactly; an obsolete version must not be rebuilt with new canonical data. A candidate checksum is not production approval. Explicit local `quality-gate -- --ci-candidate` can prepare the local candidate and use its digest internally if no external pin or remote origin is configured. Full release and remote gates still require independently reviewed inputs.

For `tracked-file-missing` findings, review `git status --short`, `git ls-files --deleted` and `git diff --name-status --diff-filter=D`. Restore unintended deletions or stage intended changes after review. Remove generated outputs from the Git index (not from the working tree) with `git rm -r --cached --ignore-unmatch -- public dist src/core/frontend-inventory.ts worker-configuration.d.ts`. Stage only reviewed changes, never private environment files. The scanner distinguishes missing tracked paths from other findings; both remain failing conditions until resolved.

Run `npm run typecheck` and `npm run lint` directly for full compiler diagnostics. `npm run test:coverage` retains reports even on threshold failure; inspect `coverage/coverage-final.json` and the HTML report, and add actual behavioral assertions for uncovered paths. Thresholds are unchanged. For a Python interpreter mismatch on Windows, set `TENRUSL_BROWSER_PYTHON` to the exact executable selected for installation, install `playwright==1.57.0` using that executable's `-m pip` and run its `-m playwright install chromium firefox webkit` before `npm run test:browser`. A missing browser or runtime is BLOCKED, not a pass. Install/start the requested native tools before enabling their gates.
