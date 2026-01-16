# site-changelog

Track website changes over time using Next.js App Router, Prisma, and Postgres. Deployable on Vercel with a cron job for periodic checks.

## Features

- Projects and pages for organizing URLs
- Manual and automatic change entries
- Snapshots with raw HTML and extracted text hashes
- Line-based diff view per entry
- Vercel Cron endpoint for periodic checks

## Requirements

- Node.js 18+
- Postgres database

## Setup

1) Install dependencies

```bash
npm install
```

2) Configure environment

Create a `.env` file:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
CRON_SECRET="change-me"
```

3) Generate Prisma client and run migrations

```bash
npx prisma generate
npx prisma migrate dev --name init
```

4) Run the dev server

```bash
npm run dev
```

## Usage

- Projects: `http://localhost:3000/projects`
- Page detail includes:
  - `Check Now` to fetch a new snapshot
  - `Start Change Entry` to create a manual entry
- Automatic change tracking:
  - When a change is detected, a new entry is created with `kind = auto`

## Cron

Vercel cron config example is in `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/check-pages",
      "schedule": "*/10 * * * *"
    }
  ]
}
```

To secure the endpoint, send an `Authorization` header:

```
Authorization: Bearer $CRON_SECRET
```

## Notes

- Change detection is based on a SHA-256 hash of extracted text.
- HTML extraction is naive: it strips tags and collapses whitespace.

## TODO

- Ignore rules/selectors per page
- Per-page check intervals
- Notifications on change detection
