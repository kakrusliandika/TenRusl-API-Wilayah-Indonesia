# TenRusl API - VPS Nginx Deployment

Deploy TenRusl API ke VPS menggunakan Nginx sebagai reverse proxy.

## Persyaratan

- VPS dengan OS Linux (Ubuntu/Debian/CentOS)
- Nginx terinstall
- Node.js atau Bun terinstall
- PM2 untuk process manager (opsional)

## Setup

### 1. Install Dependencies

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Bun (opsional)
curl -fsSL https://bun.sh/install | bash

# Install PM2
npm install -g pm2
```

### 2. Clone Repository

```bash
cd /var/www
git clone https://github.com/username/tenrusl-api.git
cd tenrusl-api
npm install
```

### 3. Build

```bash
npm run build
```

### 4. Start Server

```bash
# Menggunakan PM2
pm2 start adapters/node/index.ts --name tenrusl-api

# Atau menggunakan Node langsung
node adapters/node/index.ts

# Atau menggunakan Bun
bun run adapters/bun/index.ts
```

### 5. Configure Nginx

Copy `nginx.conf.example` ke `/etc/nginx/sites-available/tenrusl-api`:

```bash
sudo cp nginx.conf.example /etc/nginx/sites-available/tenrusl-api
sudo ln -s /etc/nginx/sites-available/tenrusl-api /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Data directory |
| `TENRUSL_CACHE_ENABLED` | `true` | Enable cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL in seconds |

## SSL/TLS

### Menggunakan Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d api.example.com

# Auto-renew
sudo certbot renew --dry-run
```

## PM2 Commands

```bash
# Start
pm2 start adapters/node/index.ts --name tenrusl-api

# Stop
pm2 stop tenrusl-api

# Restart
pm2 restart tenrusl-api

# Logs
pm2 logs tenrusl-api

# Monitor
pm2 monit

# Save startup
pm2 save
pm2 startup
```

## Troubleshooting

- Pastikan port 80/443 terbuka di firewall
- Pastikan Nginx config valid
- Cek logs Nginx di `/var/log/nginx/`
- Cek logs aplikasi dengan `pm2 logs tenrusl-api`
