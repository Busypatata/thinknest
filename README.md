# ThinkNest

Collaborative idea development with an immutable version history. React + TypeScript frontend, Node/Express API, PostgreSQL with Prisma, Socket.IO for live updates.

## Quick start

Requirements: Node 20+, PostgreSQL 14+.

```bash
npm install
cp .env.example server/.env        # then edit DATABASE_URL and the two JWT secrets
createdb thinknest                 # or create the database your DATABASE_URL points to
npm run build -w shared
npm run db:migrate
npm run db:seed                    # optional demo data
npm run dev                        # API on :5000, app on :5173
```

Demo logins after seeding (password `Demo!Pass123`): `meera`, `kabir`, `tara`.

Generate secrets with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

## Configuration

| Where | Variable | Notes |
|---|---|---|
| server/.env | `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL` | Required. `CLIENT_URL` is the exact frontend origin (CORS and cookies). |
| server/.env | `SMTP_*` | Optional. Without it, emails (reset, verification, invites) are printed to the server console. |
| server/.env | `CLOUDINARY_*` | Optional. Without it, uploads are stored in `server/uploads`. |
| client/.env | `VITE_API_URL` | Defaults to `http://localhost:5000/api/v1`. |

See `.env.example` for the full list.

## Scripts

`npm run dev` · `npm run build` · `npm start` · `npm run typecheck` · `npm run lint` · `npm test` (API tests, needs `TEST_DATABASE_URL`) · `npm run test:e2e` (needs the dev stack running and seeded; set `E2E_CHROMIUM` to use a specific Chromium).

## Notes

- Versions are immutable: a database trigger rejects updates to `idea_versions`.
- Terms and Privacy pages are starter text and need legal review before launch.
- In production, serve the client build (`client/dist`) over HTTPS and set `NODE_ENV=production` so the refresh cookie is `Secure`.
