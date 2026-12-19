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

## Sign-in and roles (Phase 2)

- Auth.js v5 (`next-auth@5.0.0-beta.32`, pinned): the line built for the App
  Router is still labelled beta.
- The user is re-read from the database on every request, so deactivating an
  account or changing a password ends its sessions at once. Sessions last 12 h.
- Five wrong passwords block that phone number for 15 minutes. This also lets
  someone on the clinic network lock a colleague out; an admin password reset
  unblocks them. The count resets when the app restarts.
- Cookies are `Secure` when the app is reached over `https://`. A clinic PC on
  plain `http://` gets httpOnly, SameSite=Lax cookies without `Secure`, which
  means passwords cross the local network unencrypted. Put HTTPS in front if
  the network is shared with people you do not trust.
- One role per user, as in section 2. A doctor who also manages the clinic needs
  a second (admin) account with another phone number.
- An admin cannot deactivate their own account, so one admin always remains.
  Roles cannot be changed; deactivate and add a new user.
- With `SEED_DEMO=false`, seeding creates the first admin from `ADMIN_PHONE`.

## Catalogue (Phase 2)

- A favourite is a `templates` row of kind FAVOURITE, one per drug per doctor.
- CSV import adds or updates by generic name, strength and form. Empty cells keep
  the old value. One bad row rejects the whole file.
- The drug list is shared by the whole installation, not per clinic.
- Letterhead and signature images (PNG or JPEG, up to 300 KB) are stored in the
  database, so backups include them.
- Interaction hint management (`/api/hints`) comes with the hints in Phase 4.
- Audit logging comes in Phase 5, as in section 12.
