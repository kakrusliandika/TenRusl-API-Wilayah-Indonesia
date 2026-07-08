# TenRusl API - Render Deployment

Deploy TenRusl API ke Render menggunakan Docker atau Node.js.

## Deploy via Git

1. Push repository ke GitHub/GitLab
2. Login ke Render dashboard
3. Click "New" > "Web Service"
4. Connect repository
5. Select "Docker" as runtime
6. Configure environment variables
7. Click "Create Web Service"

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `TENRUSL_DATA_DIR` | `./public/data/v1.0.1` | Data directory |
| `TENRUSL_CACHE_ENABLED` | `true` | Enable cache |
| `TENRUSL_CACHE_TTL` | `3600` | Cache TTL in seconds |

## Free Tier

Render free tier akan sleep setelah 15 menit tidak ada request. Untuk production, gunakan paid plan.

## Custom Domain

1. Go to Render dashboard
2. Select your web service
3. Go to "Settings" > "Custom Domains"
4. Add your domain
5. Configure DNS records

## Logs

Logs tersedia di dashboard Render di tab "Logs".

## Troubleshooting

- Pastikan Dockerfile ada di root repository
- Pastikan port sesuai dengan environment variable PORT
- Free tier mungkin lambat karena cold start
