# TenRusl API - Koyeb Deployment

Deploy TenRusl API ke Koyeb menggunakan Docker atau Git.

## Deploy via Git

1. Push repository ke GitHub/GitLab
2. Login ke Koyeb dashboard
3. Click "Create App"
4. Select "Git" as source
5. Connect repository
6. Select "Dockerfile" as build method
7. Configure environment variables
8. Click "Deploy"

## Deploy via CLI

```bash
# Install Koyeb CLI
curl -fsSL https://cli.koyeb.com/install.sh | bash

# Login
koyeb auth login

# Create app
koyeb app create tenrusl-api --type docker

# Deploy
koyeb service update tenrusl-api --docker Dockerfile
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Data directory |
| `TENRUSL_CACHE_ENABLED` | `true` | Enable cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL in seconds |

## Custom Domain

1. Go to Koyeb dashboard
2. Select your app
3. Go to "Settings" > "Domains"
4. Add your domain
5. Configure DNS records

## Logs

Logs tersedia di dashboard Koyeb di tab "Logs".

## Troubleshooting

- Pastikan Dockerfile ada di root repository
- Pastikan port sesuai dengan environment variable PORT
- Cek logs jika ada error
