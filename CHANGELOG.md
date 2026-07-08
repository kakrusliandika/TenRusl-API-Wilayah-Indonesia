# Changelog - TenRusl Wilayah Indonesia Edge API

Semua perubahan signifikan pada proyek ini akan didokumentasikan dalam file ini.

Format ini berdasarkan pada [Keep a Changelog](https://keepachangelog.com/id-ID/1.0.0/),
dan proyek ini adheres to [Semantic Versioning](https://semver.org/lang/id/).

## [1.0.1] - 2026-07-02

### Added
- **Quality Gate System**: Sistem quality gate otomatis untuk memastikan kualitas kode
  - `npm run quality-gate` - Menjalankan semua pemeriksaan kualitas
  - `npm run check:secrets` - Deteksi credential/sensitve data dalam kode
  - `npm run check:filesize` - Validasi ukuran file untuk edge runtime
- **Comprehensive Test Suite**: Suite tes lengkap dengan Vitest
  - 5 unit tests: validator, router, response, i18n, security
  - 5 integration tests: API, cache, headers, data, shards
- **Security Hardening**: Peningkatan keamanan menyeluruh
  - Content Security Policy (CSP) yang ketat
  - HTTP Strict Transport Security (HSTS)
  - Path traversal protection
  - Bot detection (27 pola)
  - Dangerous tool detection (16 pola)
  - Safe error responses (tanpa stack trace)
- **SEO Optimization**: Optimasi SEO lengkap
  - Open Graph untuk 10 bahasa
  - Twitter Card
  - JSON-LD structured data (SoftwareApplication, TechArticle, FAQPage, BreadcrumbList)
  - hreflang untuk 10 bahasa + x-default
  - robots.txt dengan AI bot blocking
  - sitemap.xml dengan prioritas dan changefreq
- **Documentation Landing Page**: Halaman dokumentasi interaktif
  - Multi-language support (10 bahasa)
  - Dark/Light mode
  - Search functionality
  - Endpoint documentation
  - Code examples (JavaScript, cURL)
- **Multi-Platform Deployment**: Dukungan deployment ke 10+ platform
  - Cloudflare Workers
  - Cloudflare Pages
  - Vercel
  - Netlify
  - Deno Deploy
  - Bun
  - Node.js
  - Docker
  - Railway
  - Render
  - Fly.io
  - Koyeb
  - VPS dengan Nginx

### Changed
- **Data Structure**: Optimasi struktur data dengan JSON sharding
  - Sharding berdasarkan provinsi untuk kelurahan
  - Index files untuk navigasi cepat
  - Manifest dan tree metadata
- **Cache Strategy**: Peningkatan strategi caching
  - LRU Cache dengan TTL
  - ETag generation dan validation
  - Cache-first architecture
- **i18n System**: Sistem internasionalisasi yang lebih robust
  - 10 bahasa lengkap
  - Accept-Language header parsing
  - URL-based language override

### Fixed
- Type consistency di semua core modules
- ID format consistency (2-digit provinsi, 4-digit kabupaten, 6-digit kecamatan, 10-digit kelurahan)
- Parent-child relationship validation
- Search scoring algorithm

### Security
- JSON-only API enforcement
- Input sanitization untuk XSS prevention
- Rate limiting headers
- Security headers compliance
- No sensitive data exposure in errors

---

## [1.0.0] - 2024-01-15

### Added
- Initial release
- Basic API endpoints untuk wilayah Indonesia
- Provinsi, Kabupaten, Kecamatan, Kelurahan endpoints
- Search functionality
- Multi-language support (Indonesian, English)
- Basic caching
- Docker support
- Cloudflare Workers adapter
- Vercel adapter
- Node.js adapter

[1.0.1]: https://github.com/username/tenrusl-api-wilayah-indonesia/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/username/tenrusl-api-wilayah-indonesia/releases/tag/v1.0.0