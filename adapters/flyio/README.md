# TenRusl API - Fly.io Deployment

Deploy TenRusl API ke Fly.io menggunakan Docker.

## Deploy via CLI

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh

# Login
fly auth login

# Launch app
fly launch

# Set secrets
fly secrets set PORT=3000

# Deploy
fly deploy
```

## Deploy via Dashboard

1. Login ke Fly.io dashboard
2. Click "New App"
3. Select "Dockerfile" as source
4. Configure app name and region
5. Click "Deploy"

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Data directory |
| `TENRUSL_CACHE_ENABLED` | `true` | Enable cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL in seconds |

## fly.toml

Konfigurasi sudah disediakan di `fly.toml` di root repository.

## Custom Domain

```bash
# Add custom domain
fly certs add example.com

# Check certificate status
fly certs list
```

## Logs

```bash
fly logs
```

## Scaling

```bash
# Scale to 2 instances
fly scale count 2

# Scale memory
fly scale memory 256
```

## Troubleshooting

- Pastikan Dockerfile ada di root repository
- Pastikan fly.toml sudah dikonfigurasi dengan benar
- Cek logs jika ada error
