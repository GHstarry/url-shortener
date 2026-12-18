# URL Shortener

Express + PostgreSQL + Redis link shortener with a built-in web UI and click analytics.

## Run locally

```bash
cp .env.example .env
docker compose up -d     # Postgres on 5432, Redis on 6379
npm install
npm run migrate
npm run dev              # http://localhost:3000
```

Redis is optional at runtime: if it's down, redirects fall back to PostgreSQL.

## API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/urls` | Create a link. Body: `{ url, customCode?, expiresInDays? }` |
| `GET` | `/api/urls/:code` | Link details plus 30-day click stats, referrers, devices and browsers |
| `DELETE` | `/api/urls/:code` | Deactivate a link |
| `GET` | `/:code` | Redirect (302), records a click |

## Tests

```bash
npm test
```
