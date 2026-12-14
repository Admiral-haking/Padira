# Padira Ecommerce Platform

Full-stack ecommerce and operations platform for Padira, built on
Next.js App Router with a single codebase that serves the storefront, admin
back office, payments, media, SEO, and internal operations.

## Snapshot

| Area          | Details                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| Product shape | Storefront + admin + WMS + payment adapters                                                                         |
| Framework     | Next.js `15.5.25`, React `19.1.0`, App Router                                                                       |
| Runtime       | Node.js with PM2-managed `app`/`app-2`; background worker disabled                                                  |
| Database      | MongoDB + Mongoose `8.18.3`                                                                                         |
| UI            | shadcn/ui + Tailwind CSS v4 for new surfaces, MUI `7` for legacy admin widgets, Emotion, RTL styling, Motion, Embla |
| Rich content  | Tiptap, React Markdown, Lowlight                                                                                    |
| Validation    | Zod `4`, React Hook Form                                                                                            |
| Media         | GridFS + Sharp                                                                                                      |
| Testing       | Vitest                                                                                                              |
| Deployment    | Nginx + PM2 + SSH-driven remote deploy script                                                                       |

> Monetary rule: all prices, offers, invoices, and payment calculations are
> stored as integer Iranian Toman values.

## Project Health

| Signal        | Status                                                         |
| ------------- | -------------------------------------------------------------- |
| Test suite    | `npm run test` passes                                          |
| Build path    | `next build` is used in production deploy flow                 |
| Process split | Public traffic and background jobs run in separate PM2 apps    |
| Docs status   | Updated to match the current repository layout and deploy flow |

## Technology Stack

### Core

- Next.js App Router
- React 19
- TypeScript
- Node.js
- MongoDB
- Mongoose

### Frontend

- MUI
- Emotion
- Motion
- Embla Carousel
- Tiptap
- React Markdown
- Three.js

### Backend And Domain

- Next.js route handlers
- Service-layer business logic under `src/services`
- Model-access boundary under `src/business/model-access`
- JWT auth with `jose` and `jsonwebtoken`
- Axios-based HTTP clients
- Zod validation

### Content, SEO, AI

- OpenAI SDK
- DeepSeek-compatible config
- Search indexing utilities
- Blog/content and SEO services

### Operations And Integrations

- Digikala, Basalam, Snapp Shop, Holoo, bulk Ghasedak SMS, and sync worker are
  intentionally disabled in the Padira profile.
- Torob
- Shopino

## Main Capabilities

- Public storefront with home, product, category, search, cart, checkout,
  blog, reviews, and customer order pages.
- Admin panel for products, categories, variants, orders, transport, offers,
  payments, users, pages, blog, media, SEO, reviews, health dashboards, and
  marketplace operations.
- Catalog, order, payment, search, SEO, and content management flows.
- Warehouse tooling for locations, balances, workflows, movement history, and
  3D warehouse visualization.
- ERP/payment/marketplace adapters used directly inside operations workflows.

## Repository Map

```text
src/app              Next.js routes, pages, route handlers
src/views            Screen-level storefront and admin UI
src/components       Reusable UI components
src/layout           Shared layout shell and navigation
src/services         Domain services and external integrations
src/business         Access boundary between UI and models
src/models           Mongoose models by domain
src/sync             Background sync orchestration
src/wms              Warehouse management logic
scripts              Development and deployment scripts
tests                Vitest coverage for core business flows
docs                 Architecture notes
orders               Order-domain reference docs
```

## Architecture Notes

- `src/app` and `src/views` should prefer services/business boundaries over
  direct model imports.
- Public web traffic is served by `app` and `app-2` on ports `3000` and `3002`.
- Padira sets `DISABLE_BACKGROUND_JOBS=1` and hard-blocks the requested
  integration routes in middleware. The standalone sync worker is not deployed.
- Media is stored in MongoDB GridFS, so database migration also migrates uploads.
- The app includes Node-only instrumentation for background error reporting
  without leaking Node APIs into Edge runtime bundles.

## Local Development

### Prerequisites

- Node.js `20+` or `22+`
- npm `10+`
- MongoDB, or an SSH tunnel to the production/staging MongoDB host

### Install

```bash
npm install
```

### Run

```bash
npm run dev
```

`npm run dev` now uses `scripts/dev-with-db.sh`. It prefers a reachable local
MongoDB on port `27017`; set `USE_DIRECT_MONGO=0` plus the `DB_TUNNEL_*`
variables when you intentionally want an SSH tunnel to another database.

If you want to bypass that helper and run Next directly:

```bash
npm run dev:next
```

### Temporary login while SMS is disconnected

For the Padira rollout, the normal OTP flow remains the default. If the SMS
provider is not connected yet, an operator may enable the temporary server-only
fallback for `09354395264` by setting `PADIRA_DEV_LOGIN_FALLBACK=true`, keeping
`PADIRA_DEV_LOGIN_PHONE=09354395264`, and supplying a four-digit
`PADIRA_DEV_LOGIN_CODE` in the runtime secret store. The code is never returned
by the API or stored in plaintext. Remove the flag and code as soon as SMS is
available; all other phone numbers continue through the normal SMS flow.

When using `npm run dev`, the development helper enables this fallback only for
the same phone by default; set `PADIRA_DEV_LOGIN_FALLBACK=false` to turn it off.
It generates a temporary four-digit code in the terminal only while the fallback
is enabled and `PADIRA_DEV_LOGIN_CODE` was not supplied. This development
convenience is not enabled by `npm run start` or a production deployment.

### Useful Commands

```bash
npm run test
npm run build
npm run lint
npm run check
npm run search:rebuild
```

## Production Deployment

### Canonical Release Order

Use the orchestrator from this checkout when releasing both stores:

```bash
cd /home/alikheiri/padira
npm run deploy:ecosystem -- "release: short description"
```

It refuses untracked files, commits tracked local changes, pushes `main` to
`Admiral-haking/Padira`, deploys Padira, and verifies
`http://62.3.41.87/api/health`. Environment files and database data are never
part of this source release.

### PM2 Topology

The repository ships with `ecosystem.config.js` for the public processes:

- `app`: public-facing Next.js process on `127.0.0.1:3000`
- `app-2`: second public instance on `127.0.0.1:3002`

The standalone worker is intentionally not deployed by Padira.

### Local Server Build And Restart

On the server itself:

```bash
bash scripts/deploy-production.sh
```

This does the following in order:

1. `npm ci`
2. `npm run build`
3. `pm2 restart app app-2 --update-env`
4. health checks on both public PM2 processes

### Remote Deploy From Your Machine

If the server already has GitHub access and the repo cloned, run:

```bash
npm run deploy:server
```

This command synchronizes `main` and starts the install/build/restart phase in a
detached server process. It returns the remote PID and log path immediately;
the build uses all detected CPUs by default and keeps the existing atomic build
swap/readiness rollback checks. To run synchronously instead, use
`npm run deploy:server:wait`. To inspect the detached run, use
`npm run deploy:server:status` with the same target variables.

Default remote deploy target:

- host: `62.3.41.87`
- port: set `DEPLOY_PORT` to the server's SSH port
- user: `Ali`
- path: `/home/Ali/padira`
- branch: `main`

The remote mode will:

1. SSH into the server
2. `git fetch --all --prune`
3. `git checkout <branch>`
4. `git pull --ff-only origin <branch>`
5. run `bash scripts/deploy-production.sh local` in the background (or in the
   foreground when `deploy:server:wait` is selected)

You can override the target without editing the script:

```bash
DEPLOY_HOST=62.3.41.87 DEPLOY_PORT=22 DEPLOY_USER=Ali \
DEPLOY_PATH=/home/Ali/padira DEPLOY_BRANCH=main npm run deploy:server
```

## Environment Notes

Commonly important variables:

```bash
MONGO_URI=
APP_BASE_URL=
NEXT_PUBLIC_SITE_URL=
JWT_SECRET=
SYNC_API_KEY=
OPENAI_API_KEY=
GHASEDAK_API_KEY=
HOLOO_BASE_URL=
```

Keep `.env.production` and `.env.development` out of Git. Production secrets
should exist only on the server.

When using the repository's local `npm run dev` helper, a missing `JWT_SECRET`
is replaced with an ephemeral secret for that development process, so a fresh
checkout can start without an authentication crash. For stable sessions—or
when running `npm run dev:next` directly—create it once in the untracked local
env file:

```bash
umask 077
printf 'JWT_SECRET=%s\n' "$(openssl rand -hex 32)" > .env.local
```

## Existing Domain Docs

- [Deployment Guide](./DEPLOYMENT.md)
- [Orders Backend Notes](./orders/README.md)
- [WMS Architecture Roadmap](./docs/wms/architecture-roadmap.md)

## License

This repository is marked as `MIT` in `package.json`.

If you want legal distribution clarity outside the repo itself, add a dedicated
`LICENSE` file in a later change.

# اتصال تاپین

اتصال لجستیک تاپین از مسیرهای مدیریتی `/api/admin/tapin/*` در دسترس است. پیش از
استفاده، متغیرهای `TAPIN_WEBSERVICE_TOKEN` و `TAPIN_SHOP_ID` را روی سرور تنظیم
کنید. برای محیط آزمایشی می‌توان نشانی API را با `TAPIN_API_BASE_URL` تغییر داد.
