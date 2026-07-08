# TenRusl API - Static CDN Mode

Mode statis untuk deployment di CDN tanpa server-side rendering.

## Fitur

- Landing page statis
- File JSON tersedia langsung
- Tidak ada API endpoints (hanya data)
- Cocok untuk GitHub Pages, Netlify, Vercel (static), Cloudflare Pages (static)

## File Structure

```
public/
├── index.html          # Landing page
├── data/
│   └── v1.0.1/
│       ├── manifest.json
│       ├── meta.json
│       ├── tree.json
│       ├── provinsi/
│       │   └── index.json
│       ├── kabupaten/
│       │   └── {provinsi_id}/
│       │       └── index.json
│       ├── kecamatan/
│       │   └── {provinsi_id}/
│       │       └── {kabupaten_id}/
│       │           └── index.json
│       └── kelurahan/
│           └── {provinsi_id}/
│               └── {kabupaten_id}/
│                   └── {kecamatan_id}/
│                       └── index.json
```

## Deploy ke GitHub Pages

### 1. Enable GitHub Pages

1. Go to repository Settings > Pages
2. Select source branch (main)
3. Select folder `/public`
4. Click Save

### 2. Custom Domain (opsional)

1. Add CNAME file di `public/CNAME`
2. Isi dengan domain anda
3. Konfigurasi DNS di domain provider

### 3. Automatic Deploy

GitHub Pages akan otomatis deploy setiap push ke branch main.

## Deploy ke Netlify (Static)

### 1. Connect Repository

1. Login ke Netlify
2. Click "New site from Git"
3. Select repository
4. Set build command: (kosong)
5. Set publish directory: `public`
6. Click "Deploy site"

### 2. Custom Domain

1. Go to Site settings > Domain management
2. Add custom domain
3. Configure DNS

## Deploy ke Vercel (Static)

### 1. Connect Repository

1. Login ke Vercel
2. Click "New Project"
3. Import repository
4. Framework Preset: Other
5. Build Command: (kosong)
6. Output Directory: `public`
7. Click "Deploy"

### 2. Custom Domain

1. Go to Project settings > Domains
2. Add domain
3. Configure DNS

## Deploy ke Cloudflare Pages (Static)

### 1. Connect Repository

1. Login ke Cloudflare dashboard
2. Go to Pages
3. Click "Create a project"
4. Connect to Git
5. Set build command: (kosong)
6. Set output directory: `public`
7. Click "Save and Deploy"

### 2. Custom Domain

1. Go to Pages project > Custom domains
2. Add domain
3. Configure DNS

## API Endpoints (Static Mode)

Dalam mode statis, API endpoints tidak tersedia. Data hanya bisa diakses langsung melalui URL:

```
https://your-domain.com/data/v1.0.1/meta.json
https://your-domain.com/data/v1.0.1/provinsi/index.json
https://your-domain.com/data/v1.0.1/kabupaten/{provinsi_id}/index.json
```

## Limitations

- Tidak ada search functionality
- Tidak ada caching headers yang bisa dikonfigurasi
- Tidak ada rate limiting
- Tidak ada input validation
- Data harus diakses langsung melalui URL

## Kelebihan

- Gratis untuk sebagian besar platform
- Tidak perlu server
- Deploy otomatis
- CDN global
- High availability
