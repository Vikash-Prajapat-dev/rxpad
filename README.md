# RxPad

Write prescriptions anyone can read. RxPad is a free, open-source prescription
writer for Indian doctors and clinics: generic-name autocomplete, clear print in
English and Hindi, and patient records that stay on your own computer.

**[Try the live demo](https://rxpad-alpha.vercel.app)** (invented data, reset every night).

> **RxPad is a writing aid, not a clinical decision system.** Dose and
> interaction hints may be incomplete or wrong. The doctor remains responsible
> for every prescription. The bundled drug list and hints are unverified starter
> data: have a doctor or pharmacist review them before real use.

![A printed prescription with directions in Hindi and English, made from invented data](docs/print-sample.png)

## What it does

- Search by generic or brand name; the print shows generic names in capitals.
- Frequencies such as OD, BD, TDS or `1-0-1`, with the total quantity worked out.
- Warnings for recorded allergies, repeated medicines and a short list of
  interactions. Warnings never block; the doctor decides.
- Templates, favourites and "repeat last prescription".
- A4 or A5 print with directions in English and Hindi, in words.
- A printed prescription cannot be edited; a change makes a new version.
- Roles for doctor, assistant and admin, an audit log, reports with CSV export,
  daily encrypted backups.
- Works without internet once installed. Screens in English and Hindi.

## Install

You need [Git](https://git-scm.com),
[Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker on
Linux) and a PC with 2 GB of RAM.

```sh
git clone https://github.com/Vikash-Prajapat-dev/rxpad.git
cd rxpad
cp .env.example .env
# Open .env and set the passwords and secret, then:
docker compose up -d
docker compose exec app npx prisma db seed
```

Open http://localhost:3005.

With the settings as copied, the seed creates **invented demo data**: phones
`9000000001` (admin), `9000000002` (doctor), `9000000005` (assistant), with a
password printed once by the seed. For real patients, follow the
[admin guide](ADMIN_GUIDE.md) first.

## Development

```sh
npm ci
cp .env.example .env          # set AUTH_SECRET
docker compose up -d db
npm run db:migrate
npm run db:seed
npm run dev                   # http://localhost:3005
```

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit and API role tests (Vitest) |
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests (Playwright), after a build |

The browser tests use a database whose name ends in `_e2e`, next to the one in
Docker Compose, and **empty it** each run. Install the browser once with
`npx playwright install chromium`, or set `PW_CHANNEL=msedge` or `chrome`.
Port 3015 must be free.

Stack: Next.js 15, TypeScript, Tailwind CSS, Prisma, PostgreSQL 16, Auth.js,
next-intl, Zod.

```
src/app/        pages and API routes
src/lib/        frequency, quantity and safety-check rules, data access
src/messages/   English and Hindi text
prisma/         schema, migrations, seed data (CSV)
backup/         the nightly backup container
tests/  e2e/    unit and browser tests
```

[SPEC.md](SPEC.md) is the product specification and
[DECISIONS.md](DECISIONS.md) records the choices made where it was silent.

## Licence

[MIT](LICENSE). No warranty.
