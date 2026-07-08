# TenRusl API - Railway Deployment

Deploy TenRusl API ke Railway menggunakan Docker atau Node.js.

## Deploy via Git

1. Push repository ke GitHub/GitLab
2. Login ke Railway dashboard
3. Click "New Project" > "Deploy from GitHub repo"
4. Select repository ini
5. Railway akan otomatis detect Dockerfile

## Deploy via CLI

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Init project
railway init

# Set environment variables
railway variables set PORT=3000

# Deploy
railway up
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Data directory |
| `TENRUSL_CACHE_ENABLED` | `true` | Enable cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL in seconds |

## Custom Domain

1. Go to Railway dashboard
2. Select your project
3. Go to "Settings" > "Networking"
4. Click "Custom Domain"
5. Add your domain and configure DNS

## Logs

```bash
railway logs
```

## Troubleshooting

- Pastikan Dockerfile ada di root repository
- Pastikan port sesuai dengan environment variable PORT
- Cek logs jika ada error
