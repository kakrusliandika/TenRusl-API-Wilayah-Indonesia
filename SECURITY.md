# 🔒 Security Policy — TenRusl API Wilayah Indonesia

## Reporting a Vulnerability

If you discover a security vulnerability within this project, please send an email to **security@tenrusl-api.pages.dev**. All security vulnerabilities will be promptly addressed.

**Do NOT open a public GitHub issue for security vulnerabilities.**

### Response Timeline

| Stage | Timeline |
|-------|----------|
| Acknowledgment | ≤ 24 hours |
| Initial assessment | ≤ 72 hours |
| Fix development | ≤ 7 days |
| Public disclosure | After fix is deployed |

---

## Security Hardening Checklist

Berikut adalah checklist keamanan yang diterapkan pada TenRusl API:

### 1. HTTP Security Headers

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Content-Type-Options` | `nosniff` | Prevent MIME type sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS filter (backward compat) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Disable unused browser features |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | Force HTTPS |
| `Content-Security-Policy` | `default-src 'none'; script-src 'none'; ...` | Prevent XSS/injection |

### 2. Content Security Policy (CSP)

**API endpoints** menggunakan CSP yang sangat ketat:
```
default-src 'none'; script-src 'none'; style-src 'none'; img-src 'none'; connect-src 'none'; font-src 'none'; object-src 'none'; media-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; upgrade-insecure-requests
```

**Documentation pages** menggunakan CSP yang lebih longgar untuk memungkinkan font dan style:
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; upgrade-insecure-requests
```

### 3. Method Whitelist

API **hanya** menerima metode HTTP:
- `GET` — Read data
- `HEAD` — Health check
- `OPTIONS` — CORS preflight

Metode lain (`POST`, `PUT`, `DELETE`, `PATCH`, dll) akan ditolak dengan `405 Method Not Allowed`.

### 4. Path Traversal Protection

Deteksi dan block percobaan path traversal:
- `../` dan variasi encoding (`%2f`, `%5c`, double-encoding)
- Null bytes (`\x00`)
- Hex-encoded dots
- Validasi path tetap dalam direktori yang diizinkan

### 5. Query Validation & Input Limits

| Parameter | Max Length | Sanitization |
|-----------|-----------|--------------|
| URL path | 2,048 chars | Path traversal check |
| Query parameter | 100 chars | HTML/SQL injection filter |
| Search query (`q`) | 100 chars | Special character removal |
| ID parameter | 20 chars | Digits only |
| Accept header | 500 chars | Length check |
| User-Agent | 500 chars | Length check |

### 6. Suspicious Pattern Detection

Request akan ditolak jika mengandung pola berikut:
- `<script>` — XSS
- `javascript:` — Protocol injection
- `on*=` — Event handler injection
- `UNION SELECT`, `DROP TABLE`, `INSERT INTO` — SQL injection
- `EXEC(`, `EVAL(` — Code execution
- `../` — Path traversal
- `/etc/passwd`, `/proc/self` — File system access

### 7. Bot & Scraper Protection

User-Agent yang mengandung pola bot/crawler akan menerima `404 Not Found` untuk API endpoints:
- Search engine crawlers (Googlebot, Bingbot, Baiduspider, Yandexbot)
- AI training bots (GPTBot, ChatGPT-User, CCBot, ClaudeBot, anthropic-ai)
- SEO tools (SemrushBot, AhrefsBot, MJ12bot)
- Archival (ia_archiver / Wayback Machine)

### 8. Dangerous Tool Detection

Request dari tools keamanan/scanner akan ditolak dengan `403 Forbidden`:
- SQLmap, Nikto, Nessus, OpenVAS
- Nmap, Masscan
- DirBuster, Gobuster, ffuf, wfuzz
- Burp Suite, OWASP ZAP
- Acunetix, Netsparker, Havij

### 9. Safe Error Responses

Semua error response **tidak** mengekspos:
- ❌ Stack traces
- ❌ Internal file paths
- ❌ Database connection info
- ❌ Server version information
- ❌ Environment variables

Error response format:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "User-friendly message",
    "hint": "Helpful suggestion"
  }
}
```

### 10. JSON-Only API

API hanya melayani response JSON:
- Content-Type response: `application/json; charset=utf-8`
- Accept header validation untuk request body
- Rejection terhadap request yang eksplisit meminta HTML/XML

### 11. CORS Policy

- Default: All origins allowed (`*`) untuk public API
- Credential mode didukung dengan origin validation
- Preflight cache: 24 jam (`Access-Control-Max-Age: 86400`)
- Headers yang diizinkan: `Content-Type`, `Accept`, `Origin`, `X-Requested-With`

### 12. Cache Security

- `Cache-Control: no-store, no-cache, must-revalidate` untuk API responses
- ETag support untuk conditional requests (304 Not Modified)
- Cache HIT/MISS status di-expose via `X-TenRusl-Cache` header
- Tidak ada sensitive data yang di-cache oleh CDN/proxy

### 13. Rate Limiting Guidance

Untuk production deployment, gunakan platform-level rate limiting:

| Platform | Rate Limit |
|----------|-----------|
| Cloudflare Workers (Free) | 100K requests/day |
| Cloudflare Workers (Paid) | 10M+ requests/month |
| Vercel (Free) | 100K function calls/month |
| Netlify (Free) | 125K requests/month |
| Deno Deploy (Free) | 100K requests/day |

**Rekomendasi:** Gunakan Cloudflare Rate Limiting Rules untuk rate limit granular per IP.

### 14. Custom Response Headers

| Header | Description |
|--------|------------|
| `X-TenRusl-Version` | API version (e.g., `1.0.1`) |
| `X-TenRusl-Data-Version` | Data version (e.g., `v1.0.1`) |
| `X-TenRusl-Cache` | Cache status: `HIT`, `MISS`, or `BYPASS` |
| `X-TenRusl-Request-Id` | Unique request identifier for tracing |

### 15. Safe Logging

Logging utility tidak mengekspos:
- IP addresses (kecuali untuk debugging lokal)
- API keys atau tokens
- Cookie values
- Authorization headers
- Request bodies yang panjang (> 200 chars di-truncate)

---

## Production Security Checklist

Sebelum deploy ke production, pastikan:

### Infrastructure
- [ ] HTTPS aktif dan valid (Let's Encrypt atau Cloudflare SSL)
- [ ] HSTS header aktif dengan `includeSubDomains` dan `preload`
- [ ] DNS records terproteksi dari zone transfer
- [ ] Cloudflare WAF aktif (jika menggunakan Cloudflare)
- [ ] Rate limiting rules terkonfigurasi

### Application
- [ ] Security headers aktif (CSP, HSTS, X-Content-Type-Options, dll)
- [ ] Method whitelist hanya mengizinkan GET/HEAD/OPTIONS
- [ ] Path traversal protection aktif
- [ ] Input validation dan sanitization aktif
- [ ] Bot/scraper protection aktif
- [ ] Safe error responses (tidak expose stack trace)
- [ ] JSON-only responses
- [ ] CORS policy terkonfigurasi dengan benar
- [ ] Cache-Control headers benar untuk API vs static files

### Data
- [ ] Tidak ada hardcoded credentials di source code
- [ ] Tidak ada `.env` file yang di-commit
- [ ] API keys di-rotate secara berkala
- [ ] Data provinsi/kabupaten/kecamatan/kelurahan dari sumber resmi (BPS)
- [ ] Checksum data JSON terverifikasi

### Monitoring
- [ ] Error logging aktif (tanpa sensitive data)
- [ ] Uptime monitoring aktif
- [ ] Alert untuk abnormal traffic patterns
- [ ] Security contact (security.txt) terpublikasi

### Dependencies
- [ ] `npm audit` / `deno audit` tidak ada critical vulnerabilities
- [ ] Dependencies di-update secara berkala
- [ ] Lock file (package-lock.json / deno.lock) di-commit

---

## WAF Configuration Guidance

### Cloudflare WAF Rules

```
# Block known vulnerability scanners
(http.user_agent contains "sqlmap") or
(http.user_agent contains "nikto") or
(http.user_agent contains "nmap") or
(http.user_agent contains "masscan") or
(http.user_agent contains "gobuster") or
(http.user_agent contains "ffuf") or
(http.user_agent contains "dirbuster")
→ Action: Block

# Block AI training bots on API endpoints
(http.request.uri.path startswith "/api/") and
(http.user_agent contains "GPTBot" or
 http.user_agent contains "ChatGPT-User" or
 http.user_agent contains "CCBot" or
 http.user_agent contains "anthropic-ai" or
 http.user_agent contains "ClaudeBot")
→ Action: Block

# Rate limit per IP (100 req/min for API)
(http.request.uri.path startswith "/api/") and
(not http.request.uri.path contains ".json")
→ Action: Rate Limit (100 req/min per IP)
```

### Nginx Rate Limiting (untuk self-hosted)

```nginx
http {
    # Define rate limit zone
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=30r/s;

    server {
        location /api/ {
            limit_req zone=api_limit burst=50 nodelay;
            limit_req_status 429;

            # Proxy to Node.js/Bun server
            proxy_pass http://127.0.0.1:3000;
        }
    }
}
```

---

## Abuse Prevention

### Common Attack Mitigation

| Attack | Mitigation |
|--------|-----------|
| **SQL Injection** | Input sanitization, regex pattern blocking |
| **XSS** | CSP headers, HTML entity escaping, input filtering |
| **Path Traversal** | Pattern detection, path normalization, directory confinement |
| **DDoS** | Platform-level rate limiting (Cloudflare, Vercel) |
| **Scraping** | Bot detection, User-Agent filtering |
| **API Abuse** | Rate limiting, query length limits |
| **Clickjacking** | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| **MIME Sniffing** | `X-Content-Type-Options: nosniff` |
| **Protocol Downgrade** | HSTS with preload |

### Data Validation

Semua data wilayah Indonesia yang di-serve berasal dari:
- **Kementerian Dalam Negeri RI** — Data administrasi resmi
- **BPS (Badan Pusat Statistik)** — Referensi kode wilayah

Data tidak dimodifikasi secara manual. Setiap perubahan melalui script generate yang teraudit.

---

## Acknowledgements

Kami menghargai laporan keamanan dari komunitas. Jika Anda menemukan kerentanan:

1. **JANGAN** publikasikan secara terbuka
2. Email ke: **security@tenrusl-api.pages.dev**
3. Sertakan: deskripsi, langkah replikasi, dampak, saran perbaikan
4. Kami akan merespon dalam 24 jam
5. Setelah perbaikan dikonfirmasi, kami akan memberikan kredit di halaman ini

---

## Changelog

| Date | Change |
|------|--------|
| 2026-07-02 | Initial security policy published |
| 2026-07-02 | Security hardening module implemented |
| 2026-07-02 | CSP, HSTS, and all security headers deployed |
| 2026-07-02 | Bot protection and abuse prevention active |

---

**Last updated:** 2026-07-02
**Maintained by:** TenRusl Team
