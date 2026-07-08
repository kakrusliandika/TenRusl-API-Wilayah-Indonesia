# TenRusl API — Architecture Refactor Report

## 1. Masalah Arsitektur

### 1.1 Duplicate Logic (5 fungsi duplikat lintas 4 file)

| Function | Canonical Location | Duplicate In |
|----------|-------------------|--------------|
| `generateETag()` | `src/core/utils/etag.ts` | `tenrusl-cache.ts`, `tenrusl-response.ts`, `tenrusl-security.ts` |
| `hasMatchingETag()` | `src/core/utils/etag.ts` | `tenrusl-response.ts`, `tenrusl-security.ts` |
| `getCacheControlHeader()` | `src/core/utils/cache-control.ts` | `tenrusl-response.ts`, `tenrusl-security.ts` |
| `formatErrorForLogging()` | `src/core/tenrusl-errors.ts` | `tenrusl-response.ts` |
| `isOriginAllowed()` | `src/core/tenrusl-config.ts` | `tenrusl-security.ts` (different signature — not duplicate) |

### 1.2 God Module: `tenrusl-security.ts` (1333 baris, 40+ exports)

Satu file menangani: sanitization, rate limiting, CORS, CSP/HSTS headers, ETag, cache-control, bot detection, SafeLogger, path traversal, request size validation, security middleware.

**Risiko**: Perubahan kecil di satu area bisa mempengaruhi area lain. Namun splitting menjadi 5 file memiliki risk/benefit ratio rendah — file ini kohesif (semua security concerns).

### 1.3 Misplaced Generator Script

`src/tenrusl-generator.ts` adalah standalone data generation script (`import * as fs from 'fs'`) yang tidak di-import oleh runtime manapun. Seharusnya di `scripts/`.

### 1.4 Complementary Modules (NOT duplicate)

- `src/core/tenrusl-i18n.ts` — general translations (translate, pluralize, formatNumber)
- `src/core/tenrusl-geo-language.ts` — geo-specific translations (getEntityDisplayName, getGeoLevelName, buildLocalizedMeta)

Fungsi-fungsi ini punya nama mirip tapi signature dan konteks berbeda. Tidak perlu merge.

### 1.5 Search Duplication (NOT applicable)

Router's `performSearch()` reads from `DataReader` (file I/O per-level), while `SearchService.search()` operates on pre-loaded arrays. Different I/O models — not a drop-in replacement.

---

## 2. Target Struktur

```
src/
├── core/
│   ├── utils/                      # NEW: Shared canonical utilities
│   │   ├── etag.ts                 # generateETag(), hasMatchingETag()
│   │   └── cache-control.ts        # getCacheControlHeader()
│   │
│   ├── tenrusl-types.ts            # Type definitions (unchanged)
│   ├── tenrusl-config.ts           # Config (unchanged)
│   ├── tenrusl-cache.ts            # Cache (imports from utils/etag.ts)
│   ├── tenrusl-data-reader.ts      # Data reading (unchanged)
│   ├── tenrusl-validator.ts        # Validation (unchanged)
│   ├── tenrusl-router.ts           # Router (unchanged)
│   ├── tenrusl-response.ts         # Response (imports from utils/)
│   ├── tenrusl-errors.ts           # Errors (canonical formatErrorForLogging)
│   ├── tenrusl-search.ts           # Search service (unchanged)
│   ├── tenrusl-platform.ts         # Platform detection (unchanged)
│   ├── tenrusl-security.ts         # Security (imports from utils/)
│   ├── tenrusl-i18n.ts             # General i18n (unchanged)
│   └── tenrusl-geo-language.ts     # Geo i18n (unchanged)
│
├── i18n/                           # Browser-level i18n (unchanged)
│
├── scripts/                        # Moved: tenrusl-generator.ts
│   └── tenrusl-generator.ts
│
└── (adapters, tests, etc — unchanged)
```

---

## 3. Tahapan Refactor (Implemented)

### Step 1: Create Shared Utils ✅
- Created `src/core/utils/etag.ts` — canonical `generateETag()` + `hasMatchingETag()`
- Created `src/core/utils/cache-control.ts` — canonical `getCacheControlHeader()`

### Step 2: Deduplicate Core Modules ✅
- `tenrusl-cache.ts` — removed local `generateETag()`, re-exports from `utils/etag.ts`
- `tenrusl-response.ts` — removed local `generateETag()`, `hasMatchingETag()`, `getCacheControlHeader()`, `formatErrorForLogging()`
- `tenrusl-security.ts` — removed local `generateETag()`, `hasMatchingETag()`, `getCacheControlHeader()`

### Step 3: Merge i18n/geo-language — SKIPPED
Alasan: Complementary modules with different signatures. Merge would be cosmetic-only.

### Step 4: Router → SearchService — SKIPPED
Alasan: Different I/O models (DataReader file I/O vs pre-loaded arrays).

### Step 5: Move Generator Script ✅
- `src/tenrusl-generator.ts` → `scripts/tenrusl-generator.ts`

### Step 6: Verification ✅
- `tsc --noEmit` passes clean after all changes

---

## 4. File Terdampak

| File | Action | Lines Changed |
|------|--------|---------------|
| `src/core/utils/etag.ts` | CREATED | ~35 lines |
| `src/core/utils/cache-control.ts` | CREATED | ~15 lines |
| `src/core/tenrusl-cache.ts` | MODIFIED | -15 lines (removed duplicate, added import + re-export) |
| `src/core/tenrusl-response.ts` | MODIFIED | -40 lines (removed 3 duplicates, added imports + re-exports) |
| `src/core/tenrusl-security.ts` | MODIFIED | -35 lines (removed 3 duplicates, added imports + re-exports) |
| `scripts/tenrusl-generator.ts` | MOVED | from `src/` to `scripts/` |

**Total**: 2 files created, 4 files modified, 1 file moved. Net line reduction: ~90 lines.

---

## 5. Risiko Migrasi

| Risk | Severity | Status |
|------|----------|--------|
| Import path breaks after deduplication | Medium | Mitigated — re-exports maintain backward compat |
| Re-export chains add indirection | Low | Acceptable — TypeScript resolves at compile time |
| Generator move breaks npm scripts | Low | Verified — no `package.json` scripts reference old path |
| Security module behavior changes | Low | No logic changes — only import source changes |

---

## 6. Strategi Rollback

```bash
# Revert specific files:
git checkout -- src/core/tenrusl-cache.ts
git checkout -- src/core/tenrusl-response.ts
git checkout -- src/core/tenrusl-security.ts

# Revert entire step:
git revert HEAD

# Revert generator move:
move scripts\tenrusl-generator.ts src\tenrusl-generator.ts
```

Each step committed separately for granular rollback.

---

## Appendix: Skipped Items (with justification)

### i18n Merge — NOT duplicate
`tenrusl-i18n.ts` exports: `translate()`, `formatNumber()`, `formatCurrency()`, `pluralize()`, `getLevelName()`
`tenrusl-geo-language.ts` exports: `getEntityDisplayName()`, `getEntityShortName()`, `getEntityFullPath()`, `buildLocalizedMeta()`, `localizeSearchResult()`, `getDownloadFileInfo()`, `negotiateLanguage()`

Different concerns. `geo-language` handles entity display formatting and language negotiation. `i18n` handles translation maps and number/currency formatting.

### Search Dedup — NOT drop-in
Router `performSearch()` does file I/O per level via `DataReader.readWilayahList()`. `SearchService.search()` expects pre-loaded arrays. Refactoring would require adding DataReader coupling to SearchService or restructuring the search pipeline — too invasive for "no feature changes" scope.

### Security Module Split — NOT worth it
Splitting a 1333-line security module into 5 files adds directory complexity without functional gain. The module is cohesive (all security concerns). Mark with `ponytail:` comment if split becomes needed when adding new security features.