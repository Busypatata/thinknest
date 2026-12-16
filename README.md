# ThinkNest

A place to turn rough ideas into proper proposals with other people. Every published version of an idea is saved permanently, so you can always see how it changed and who shaped it.

Built with React, Node/Express, PostgreSQL (Prisma) and Socket.IO.

## Running it locally

You need Node 20+ and PostgreSQL.

1. Create an empty PostgreSQL database called `thinknest`.
2. Copy `.env.example` to `server/.env` and fill in your `DATABASE_URL` and two JWT secrets.
3. Then run:

```
npm install
npm run build -w shared
npx prisma generate --schema server/prisma/schema.prisma
npm run db:migrate
npm run dev
```

The app opens at http://localhost:5173 and the API runs on port 5000. Use `localhost`, not `127.0.0.1`, so cookies work.

## Settings

All server settings live in `server/.env` (see `.env.example`). Email and Cloudinary are optional. Without email settings, emails are printed in the server terminal. Without Cloudinary, uploads are saved to `server/uploads`.

## Useful commands

- `npm run dev` starts the app
- `npm run build` builds everything for production
- `npm run lint` and `npm run typecheck` check the code
- `npm test` runs the API tests (needs `TEST_DATABASE_URL`)
