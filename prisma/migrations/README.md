# Migrations notes

This repo does not ship a migration history.

To create one locally:

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
```

For production/Vercel:

```bash
npx prisma migrate deploy
```
