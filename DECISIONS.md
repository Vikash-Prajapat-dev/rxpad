# Decisions

Choices made where SPEC.md is silent or unclear. Change any of them by editing
this file and saying so.

## Stack

- **npm** as package manager. **Prisma 6** (not 7): simpler setup, and
  `prisma migrate deploy` works as the spec describes.
- `bcryptjs` for bcrypt (cost 12): same hashes, no native build on Windows.
- `Spec.md` was renamed to `SPEC.md` to match the references to it.

## Phase 1 scope

- Docker Compose has `db` and `app`. The `backup` service comes with backups in
  Phase 5. Auth.js is added in Phase 2 and Playwright in Phase 7.
- `/api/health` is the one API route without a role check, because Docker must
  call it without logging in. It returns no clinic data.
- The database port is published on this PC only (`127.0.0.1:5441`).

## Data model (additions to section 4)

- `clinic_id` on users, patients and prescriptions, so numbering can be "unique
  per clinic per year".
- A revision keeps the parent's number with a higher `version`; `parent_id`
  links them. Exactly what the `REVISED` status marks is settled in Phase 4.
- `vitals` (JSON) on prescriptions, because section 3 lists optional vitals.
- `consent_at` on patients, for the consent notice in section 8.
- `position` on prescription items, to keep the printed order.
- `kind` on templates (TEMPLATE or FAVOURITE): the spec lists favourites but no
  table for them.

## Clinical content

- The seed drug list, brand names and interaction hints are **unverified
  starter data**. A doctor or pharmacist must review them before real use.
- No default doses are seeded.
- SPEC.md gives no exact disclaimer wording. The text used is in
  `src/messages/*.json` (`home.disclaimer`), based on sections 1 and 8.
- The Hindi text has not been reviewed by a native medical translator.

## Seeding

- Seeding never overwrites existing rows.
- No fixed default password: `SEED_PASSWORD` from `.env`, or a random one that
  is printed once. `SEED_DEMO=false` loads only the drug list and hints.
- Demo patient phone numbers start with `00000` so they cannot be real.

## To settle later

- Phase 2: a clinic PC served over plain `http://` on the local network cannot
  use `Secure` cookies (section 8 asks for them).
