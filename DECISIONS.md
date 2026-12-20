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

## Patients and prescriptions (Phase 3)

- Frequency: OD, BD, TDS, QID, HS, SOS or a 3 or 4 part pattern (halves and
  quarters allowed). Case and dots are ignored. Anything else is refused.
- In a pattern such as `2-0-2` the numbers are the tablets at each time, so the
  dose must be 1 for an automatic quantity. Any other dose is not multiplied; the
  doctor types the quantity.
- Quantity is worked out for tablets and capsules only, rounded up over the whole
  course. Liquids, injections, ointments, SOS rows and doses that are not a count
  (such as "500 mg") are typed by the doctor. A typed quantity always wins.
- Every medicine row needs a strength, dose, frequency and 1 to 365 days, SOS
  included, so that a printed line is never half filled.
- A medicine not in the list can be added as typed. It is saved without a link to
  the drug list.
- Age is whole years; for infants record the weight as well.
- Registering a patient needs the consent box ticked (section 8).
- Admins can register and edit patients but cannot see their prescriptions.
- An assistant's draft names a doctor. A doctor editing a draft does not move it
  to their own name.
- If two people edit one draft, the second save is refused and asks for a reload.
- Prescription numbers are given when the draft is first saved, per clinic and
  calendar year in India time. First drafts cannot be deleted, so numbers have no gaps.
- Only drafts can be saved; printed and revised prescriptions are refused (409).

## Checks, templates and versions (Phase 4)

- Warnings never block. The only extra step is that locking lists them and asks
  to "lock despite these warnings". Nothing records that a warning was overridden
  until the audit log (Phase 5).
- Allergy matching compares whole words of generic and brand names, plus a short,
  incomplete list of families (penicillin, cephalosporin, sulfa, NSAID,
  quinolone, macrolide) in `src/lib/checks.ts`. It does not know about
  cross-reactions, spelling mistakes or other families.
- Duplicates are found by ingredient, including inside combinations and behind
  brand names. Interaction hints are matched on generic names.
- Hint messages show as the admin typed them; they are not translated.
- Templates and favourites are private to each doctor. No condition templates are
  seeded, because RxPad should not suggest a treatment.
- "Repeat last prescription" copies medicines and advice from the latest locked
  prescription (or the latest draft if none is locked). Complaints, diagnosis,
  vitals and follow-up date are not copied.
- "Lock as printed" is what `POST /api/prescriptions/:id/print` does. The paper
  layouts come in Phase 5.
- Only a doctor can lock, and it is issued in that doctor's name even if the
  draft named another.
- Locking keeps a copy of the patient, doctor and clinic details, so later edits
  do not change what was issued. Phase 5 anonymisation must cover this copy.
- A revision keeps the number and adds a version. The old version stays valid
  until the revision is locked, then shows as "Replaced". An unlocked revision
  can be discarded.

## Printing, reports, audit and backups (Phase 5)

- Only locked prescriptions print. Headings follow the chosen language; each
  medicine's directions print in both English and Hindi. What the doctor typed
  (instructions, advice, diagnosis) is not translated.
- Legibility: generic names in capitals, large black type, no short codes such as
  BD, a leading zero before a decimal, no trailing zero, "mcg" instead of the
  micro sign. A medicine is never split across two pages.
- The QR code holds only the prescription's address at `APP_URL`, which needs a
  sign-in. No patient data is in it.
- Letterhead and signature images are the current ones, not copies taken at
  locking. All text is from the locked copy.
- Reports and CSV count locked prescriptions, latest version only. A doctor sees
  their own; an admin sees the clinic's, including diagnoses and medicines, as
  section 7 allows. The CSV has no phone numbers.
- The audit log records sign-ins, views and changes of patient data, exports and
  setting changes, without names or medical text. The address comes from the
  request and can be faked by someone on the network; behind Docker Desktop it
  may show only Docker's own address. Nobody can edit the log from the app.
- Anonymising runs in the app every six hours and removes name, phone and
  allergies (also from locked copies) after `RETENTION_DAYS` with nothing new.
  Values under 30 turn it off. Free text such as diagnosis is kept.
- Admins can erase a patient, which removes their prescriptions too. Doctors and
  admins can download a patient's copy (JSON).
- Backups are GnuPG (AES-256) `pg_dump` files, one per day the PC is on, newest
  14 kept. Restore:
  `docker compose exec backup restore.sh /backups/<file> rxpad`


## Landing page, demo, Hindi and PWA (Phase 6)

- `/` is the landing page on every installation, clinic PCs included. "Try the
  live demo" shows only in demo mode or when `DEMO_URL` is set.
- The repository link comes from `REPO_URL`, or from Vercel's own variables. Until
  one is known it is a placeholder. Contact is "open an issue on GitHub"; there
  is no email address. The admin guide it links to is written in Phase 7.
- Sources on the landing page: the Careers360 article from the spec refuses
  automated reading, so both claims were checked against search results from
  Business Standard and Bar & Bench, which are linked too. The court's
  capital-letter direction is stated for Punjab, Haryana and Chandigarh only.
- Demo mode: the demo password is public and fixed (`src/lib/demo.ts`), sign-in
  is one click, and demo phone numbers are never locked for wrong passwords.
- Demo mode switches off changes to users, passwords, profiles, the clinic, the
  drug list and hints, and stores no visitor addresses. Visitors can still
  register patients and write prescriptions; the banner asks for no real data.
- The nightly reset (`vercel.json`, midnight India time) deletes everything. It
  is the one data route without a user role: it needs `DEMO_MODE=true` and
  `CRON_SECRET`, and refuses a database holding any other clinic. Never set
  those two on a clinic's own installation.
- To fill a new demo database, from your PC with `DATABASE_URL` pointing at it:
  `npx prisma migrate deploy`, then `DEMO_MODE=true npx prisma db seed`.
- Hindi covers the screens, errors and audit actions. Left in English: what
  people typed (names, hint messages, advice), CSV import error details, record
  codes in the audit log, and the API's error messages. The offline page shows
  both languages. None of the Hindi has been reviewed by a native reader.
- The app can be installed (PWA). The service worker stores build files, icons
  and an offline page, never a page or an API answer. Browsers allow this only
  on `https://` or `localhost`, so other devices reaching a clinic PC over plain
  `http://` get the normal website.

## Public demo (Phase 8)

- https://rxpad-alpha.vercel.app, redeployed on every push to `main`.
- The database is Neon on its free plan, added through Vercel (region `sin1`,
  like the app). It runs Neon's default PostgreSQL version; clinic installs use 16.
- `DEMO_MODE`, `AUTH_SECRET` and `CRON_SECRET` are set in the Vercel project.
  Run the reset by hand with `vercel crons run /api/cron/demo-reset`.
