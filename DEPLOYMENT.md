# Deployment Guide

This document describes the current production deployment shape for the
Padira ecommerce platform and matches the repository scripts and PM2
configuration checked into this repo.

## Production Topology

```text
Internet
  -> Nginx / TLS
  -> PM2 app/app-2 -> Next.js on 127.0.0.1:3000/3002
  -> MongoDB
```

### PM2 Processes

- `app`
  - public-facing traffic
  - port `3000`
  - `DISABLE_BACKGROUND_JOBS=1`
- `app-2`
  - second public Next.js instance
  - port `3002`

The Padira deployment does not start the standalone sync worker. Background
jobs and the requested marketplace/accounting/SMS integration routes remain
disabled by configuration and middleware.

See [ecosystem.config.js](./ecosystem.config.js).

## Server Baseline

- Ubuntu 22.04 or 24.04
- Node.js 20+ or 22+
- npm 10+
- PM2
- Nginx
- Git
- MongoDB, or a managed MongoDB connection string

## Initial Server Setup

```bash
sudo apt-get update
sudo apt-get install -y curl git nginx build-essential
```

Install Node with `nvm` and PM2 globally:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source "$HOME/.nvm/nvm.sh"
nvm install 22
nvm use 22
npm install -g pm2
```

## Clone And Install

```bash
git clone https://github.com/Admiral-haking/Padira.git /home/Ali/padira
cd /home/Ali/padira
npm ci
```

## Environment

Production secrets should live in `.env.production` on the server.

Minimum core values:

```bash
NODE_ENV=production
APP_BASE_URL=http://62.3.41.87
NEXT_PUBLIC_SITE_URL=http://62.3.41.87
MONGO_URI=mongodb://...
JWT_SECRET=...
SYNC_API_KEY=...
DISABLE_BACKGROUND_JOBS=1
STANDALONE_SYNC_WORKER_ENABLED=false
```

Typical integration values:

```bash
OPENAI_API_KEY=
GHASEDAK_API_KEY=
HOLOO_BASE_URL=
HOLOO_USERNAME=
HOLOO_PASSWORD=
HOLOO_DBNAME=
ZARINPAL_MERCHANT_ID=
TOROBPAY_CLIENT_ID=
TOROBPAY_CLIENT_SECRET=
DIGIPAY_CLIENT_ID=
DIGIPAY_CLIENT_SECRET=
SNAPPPAY_CLIENT_ID=
SNAPPPAY_CLIENT_SECRET=
```

## Build And Start

### Nginx maintenance fallback

Install the static fallback once on the Nginx host, then include the
`deploy/nginx-cdn-lb.conf` rules in the active server block:

```bash
sudo mkdir -p /var/www/padira/maintenance
sudo cp deploy/maintenance/index.html /var/www/padira/maintenance/index.html
sudo cp deploy/maintenance-logo.png /var/www/padira/maintenance-logo.png
sudo nginx -t && sudo systemctl reload nginx
```

The `502`, `503`, and `504` responses are converted to the branded page. It is
served by Nginx directly and therefore remains available while Node.js is
being built or restarted. The page is `no-store` so it disappears immediately
after the upstream becomes healthy.

### One-time PM2 startup

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Routine deploy on the server

```bash
bash scripts/deploy-production.sh
```

The local mode of that script runs:

1. `npm ci`
2. `npm run build`
3. `pm2 restart app app-2 --update-env`
4. readiness checks against ports `3000` and `3002`

### Padira release

From the local workspace, use `npm run deploy:ecosystem` in the Padira
checkout. The script is the canonical path from local changes to GitHub and then
the server. It stops on the first failed push, build, restart, or health check
and does not stage untracked files.

## Remote Deploy From Your Machine

If the server already has the repository and GitHub access configured:

```bash
npm run deploy:server
```

Defaults baked into the deploy script:

- host: `62.3.41.87`
- port: set `DEPLOY_PORT` to the server's SSH port
- user: `Ali`
- path: `/home/Ali/padira`
- branch: `main`

Override any of them inline:

```bash
DEPLOY_HOST=62.3.41.87 \
DEPLOY_PORT=22 \
DEPLOY_USER=Ali \
DEPLOY_PATH=/home/Ali/padira \
DEPLOY_BRANCH=main \
npm run deploy:server
```

Remote mode performs:

1. SSH into the target server
2. `git fetch --all --prune`
3. `git checkout <branch>`
4. `git pull --ff-only origin <branch>`
5. `bash scripts/deploy-production.sh local`

## Nginx Notes

- Proxy public traffic to `127.0.0.1:3000` and `127.0.0.1:3002` as configured.
- Do not deploy or expose a sync worker for Padira.
- Keep TLS termination in Nginx
- Preserve `Host`, `X-Forwarded-For`, and `X-Forwarded-Proto`

## Health And Verification

After restart, verify:

```bash
pm2 status
curl -I http://127.0.0.1:3000
curl -fsS http://127.0.0.1:3000/api/health
```

Expected signals:

- `app` and `app-2` show `online`
- `.next/BUILD_ID` exists after build
- both public apps answer `/api/health`

## Rollback

This repo currently uses a Git-based in-place deploy. The fastest rollback is:

```bash
git log --oneline -n 5
git checkout <previous-commit-or-tag>
bash scripts/deploy-production.sh
```

If you adopt release directories later, convert this to a symlink-based rollback.

## Troubleshooting

- `ssh ... port 8095: Connection refused`
  - wrong host or SSH daemon not listening on `8095`
- `npm ci` fails
  - check registry connectivity and server Node/npm versions
- build passes but PM2 restart fails
  - inspect `pm2 logs app` and `pm2 logs app-2`
- media missing after migration
  - confirm MongoDB dump/restore included GridFS collections

## License

Project metadata currently marks the package as `MIT`.
