# RxPad: Legible Prescription Writer Spec

Dec 13, 2026 · @Vikash

RxPad is a free, open-source prescription writer for Indian doctors and clinics: type generic drug names with autocomplete, get dose and interaction prompts, and print a clear prescription in English and Hindi.

## Build it in VS Code with Claude Code

Save this doc as `SPEC.md` in an empty folder, open the folder in VS Code, and paste the master prompt into Claude Code. Then paste the phase prompts one at a time.

### One-time setup (about 20 minutes)

1. Install **Node.js 20 LTS** or newer, **Git**, and **Docker Desktop** (on Windows, turn on WSL 2 when Docker asks).
2. Create an empty folder called `rxpad` and open it in VS Code.
3. Open the Export menu under this doc's title, choose Markdown, move the file into the folder and rename it `SPEC.md`.
4. Open Claude Code in VS Code (Claude icon in the sidebar, or Ctrl+Esc / Cmd+Esc).
5. Paste the **master prompt** and approve file edits and commands after reading them.
6. After each phase run `docker compose up -d`, open http://localhost:3005 and click around before the next phase.
7. Create an empty GitHub repo `rxpad` and ask Claude Code to push to it. You need this for Vercel.

### Master prompt (paste first)

```
You are building RxPad, a free open-source prescription writer for Indian
doctors and clinics. The complete spec is in SPEC.md in this folder. Read
all of SPEC.md before writing code.

Rules for the whole project:
- Use exactly the tech stack in SPEC.md (Next.js 15 App Router + TypeScript,
  Tailwind + shadcn/ui, Prisma + PostgreSQL 16, Auth.js credentials,
  next-intl en/hi, Zod, Vitest, Playwright, Docker Compose). No paid services.
- The app runs on port 3005.
- The drug list is a small bundled generic-name list in a seed CSV that I can
  extend. Never claim clinical correctness: show the disclaimer from SPEC.md
  on dose and interaction hints, and make every hint overridable by the doctor.
- Prescriptions are locked after printing; changes create a new version.
- Work in the phases in SPEC.md "Build phases". Do only Phase 1 now, then
  stop and tell me how to run and check it.
- Commit to git after each phase.
- Every API route checks the user's role on the server.
- Keep DECISIONS.md for unclear points; ask me only if a choice changes what
  the product does.

Start Phase 1 now.
```

### Phase prompts (one at a time)

```
Phase 2: Do Phase 2 from SPEC.md (auth, roles, doctor profile with registration
number, letterhead settings, drug and favourites catalogue with CSV import).
```

```
Phase 3: Do Phase 3 from SPEC.md (patients, prescription editor with generic
autocomplete, dose, frequency, duration, instructions). Write Vitest tests
for the frequency parser and quantity maths first, then make them pass.
```

```
Phase 4: Do Phase 4 from SPEC.md (templates and favourites, allergy and
duplicate checks, interaction hints, repeat last prescription, versioning).
```

```
Phase 5: Do Phase 5 from SPEC.md (print layouts A4 and A5 in English and Hindi,
legibility rules, patient history timeline, reports, CSV, audit log, backups).
```

```
Phase 6: Do Phase 6 from SPEC.md (landing page at /, demo mode for Vercel,
Hindi translations, PWA).
```

```
Phase 7: Do Phase 7 from SPEC.md (Playwright tests, GitHub Actions CI, README,
ADMIN_GUIDE.md, seed data). Run all tests, fix failures, then give me a
checklist to test by hand before showing it to a doctor.
```
Phase 8: Do Phase 8 from SPEC.md (check the latest code is pushed to my public
GitHub repo, deploy the landing page on Vercel and give me a public link, use
neon.tech if the demo needs a database, no email in the landing page footer,
and a humanised, interactive LinkedIn post saved to Notepad). Ask me before
using my accounts. Then tell me what is still pending.

### If something goes wrong

- Paste the exact error into Claude Code and say "fix this".
- If Docker will not start on Windows, ask: "set up the project to run without Docker using a local PostgreSQL install".
- If a session gets slow, start a new one: "Read SPEC.md and DECISIONS.md, check git log, and continue from the next unfinished phase".

## Publish the landing page on Vercel

The landing page lives at `/` in the same Next.js project. Vercel hosts it free. Real patient data never goes to Vercel: the public site runs in demo mode with invented data.

1. Push the code to GitHub (setup step 7).
2. On vercel.com sign in with GitHub, click **Add New > Project**, import the `rxpad` repo.
3. Framework preset: Next.js (auto-detected). Keep default build settings.
4. Add environment variables `DEMO_MODE=true`, `AUTH_SECRET` (random 32 characters) and `DATABASE_URL` from a free Neon or Supabase Postgres. Run `npx prisma migrate deploy` and the seed once from your PC against that database.
5. Click **Deploy**. In about two minutes you get `rxpad.vercel.app`.
6. Put the link in the GitHub repo description, README, resume and LinkedIn.
7. Every push to main redeploys automatically.

Demo mode rules: banner "Demo with sample data, do not enter real patient details"; nightly database reset; invented patient names only.

## Principles and tech stack

- **Free and self-hosted:** MIT licence, one `docker compose up -d`, runs on a 2 GB RAM PC.
- **Works without internet** once installed.
- **Legible by design:** generic names in capital letters, large type, English and Hindi instructions.
- **The doctor decides:** every hint can be overridden and nothing is blocked except a missing patient name.
- **Privacy by design:** minimum data, role-based access, audit log, encrypted backups.

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 15 (App Router) + TypeScript (strict) + Tailwind CSS + shadcn/ui |
| Backend | Route handlers and server actions; Zod validation |
| Database | PostgreSQL 16 via Prisma |
| Auth | Auth.js credentials (phone + password, bcrypt), roles on User |
| Search | PostgreSQL `pg_trgm` for drug autocomplete |
| Printing | Browser print CSS for A4 and A5 |
| i18n | next-intl (en, hi) |
| Tests | Vitest, Playwright |
| Packaging | Dockerfile + docker-compose.yml: app, postgres, backup |
| Landing + demo | Vercel + Neon free Postgres |

| Env variable | Example | Purpose |
| --- | --- | --- |
| DATABASE\_URL | postgresql://rxpad:change-me@db:5432/rxpad | Database |
| AUTH\_SECRET | (random 32 bytes) | Session signing |
| APP\_URL | http://192.168.1.10:3005 | Links and QR codes |
| DEMO\_MODE | false | true on Vercel |
| RETENTION\_DAYS | 365 | Days before patient name and phone are anonymised |
| BACKUP\_PASSPHRASE | (strong passphrase) | Encrypts nightly backups |

## Product spec

### 1. Problem and evidence

- The National Medical Commission told medical colleges and institutions to set up a sub-committee under their drugs and therapeutics committee to monitor prescriptions, and reminded physicians to prescribe by generic name, write legibly and preferably in capital letters ([Careers360, 15 Dec 2025](https://news.careers360.com/nmc-medical-colleges-directive-sub-committee-dtc-monitor-prescription-legible-handwriting-generic-drugs-right-to-health)).
- The same report cites a Punjab and Haryana High Court order of 27 Aug 2025 (Yogesh vs State of Haryana) that treated legible prescriptions as part of the right to health under Article 21.
- In the lab audit cited in the LabSlip spec, illegible handwriting on requisitions was already a measurable error ([Westgard QC](https://westgard.com/blog/error-rates-in-an-indian-clinical-laboratory.html)); the same problem applies to prescriptions.
- **The gap:** big hospital systems have e-prescribing, but individual doctors and small clinics still write by hand or use paid software. They need a free tool that makes the compliant (generic, legible, complete) prescription the easiest one to write.

### 2. Users

| Role | What they do |
| --- | --- |
| Doctor (DOCTOR) | Writes, prints and repeats prescriptions; manages favourites and templates |
| Assistant (ASSISTANT) | Registers patients, prepares a draft, prints; cannot sign |
| Admin (ADMIN) | Letterhead, doctors, users, drug list |

### 3. Features

**MVP**

- Drug list: generic name, strength, form (tablet, capsule, syrup, injection, drops, ointment), common brand names (searchable, but the print shows generic first), CSV import.
- Prescription editor: patient, complaints and diagnosis (free text), vitals (optional), then medicine rows: generic name autocomplete, strength, dose, frequency (OD, BD, TDS, QID, HS, SOS or `1-0-1`), duration in days, timing (before or after food), special instructions.
- Auto quantity per row from dose x frequency x days, shown for the pharmacist.
- Allergy list per patient; warning if a prescribed drug matches. Duplicate generic in the same prescription is flagged.
- A small bundled interaction hint list (clearly labelled as hints, editable by admin) with a mandatory disclaimer.
- Templates for common conditions and per-doctor favourites; "repeat last prescription".
- Print: A4 or A5 letterhead with doctor name, qualification, registration number, clinic address, patient details, Rx numbered list in capital-letter generic names, instructions in English and Hindi, advice, follow-up date, signature space and QR code.
- Patient history timeline with previous prescriptions.
- Prescriptions lock on print; edits create version 2 marked "Revised".
- Reports: prescriptions per day, top drugs, generic vs brand-only entries (from the doctor's own use), CSV export.

**Later (v2+, do not build now)**

- ABDM health record push, e-signature, pharmacy sharing link, drug database licensed from a national list.

### 4. Data model

| Table | Fields |
| --- | --- |
| Clinic | id, name, address, phone, letterhead\_url, footer, settings JSON |
| User | id, name, phone (unique), password\_hash, role (ADMIN, DOCTOR, ASSISTANT), qualification?, registration\_no?, signature\_url?, active |
| Patient | id, name, phone, age, sex, weight\_kg?, allergies (text array), anonymised, created\_at |
| Drug | id, generic\_name, strength, form, brands (text array), default\_dose?, notes?, active |
| InteractionHint | id, drug\_a\_generic, drug\_b\_generic, message, severity (INFO, CAUTION) |
| Template | id, owner\_id?, name, items JSON |
| Prescription | id, number (unique per clinic per year), patient\_id, doctor\_id, version, status (DRAFT, PRINTED, REVISED), complaints, diagnosis, advice, follow\_up\_date?, created\_at, printed\_at? |
| PrescriptionItem | id, prescription\_id, drug\_id?, generic\_name, strength, form, dose, frequency, duration\_days, timing, instructions, quantity |
| AuditLog | id, actor\_user\_id, action, entity, entity\_id, at, ip, meta JSON |

Rules:

- Frequency strings are parsed in `src/lib/frequency.ts` into doses per day; unparseable input is refused with a clear message.
- Quantity = doses per day x dose count x days, rounded up for tablets; for liquids the doctor enters volume.
- Printed prescriptions are immutable; a revision links to its parent.

### 5. Architecture

One Next.js app. Pure functions in `src/lib/frequency.ts`, `src/lib/quantity.ts` and `src/lib/checks.ts` (allergy, duplicate and interaction hints). Autocomplete uses `pg_trgm` and returns in under 100 ms. A nightly job anonymises old patient data and takes an encrypted `pg_dump`.

### 6. Screens

1. Login with language toggle.
2. Patient search and quick register.
3. Prescription editor with keyboard-first medicine rows and live preview.
4. Templates and favourites manager.
5. Print preview (A4, A5, English or Hindi).
6. Patient history timeline.
7. Reports and CSV export; audit log.
8. Admin: clinic, doctors, users, drug list import, interaction hints.

### 7. APIs (JSON, Zod-validated)

| Method and path | Purpose | Who |
| --- | --- | --- |
| POST /api/auth/\[...nextauth\] | Log in / out | public |
| GET /api/drugs?q | Autocomplete | logged in |
| POST, PATCH /api/drugs, /api/hints | Manage lists | ADMIN |
| GET, POST /api/patients | Search and create | DOCTOR, ASSISTANT, ADMIN |
| POST /api/prescriptions | Create draft | DOCTOR, ASSISTANT |
| PATCH /api/prescriptions/:id | Edit draft | DOCTOR, ASSISTANT |
| POST /api/prescriptions/:id/print | Lock and mark printed | DOCTOR |
| POST /api/prescriptions/:id/revise | New version | DOCTOR |
| GET, POST /api/templates | Templates and favourites | DOCTOR |
| GET /api/reports/summary?from&to, /api/export/prescriptions.csv | Reports | ADMIN, DOCTOR |

Errors return `{ error: { code, message } }` with HTTP 400, 401, 403, 404, 409 or 429.

### 8. Security and privacy

- Personal data: name, phone, age, sex, weight, allergies, diagnosis text. This is sensitive health data, so access is limited to the clinic's users and every view is audit logged.
- Under India's Digital Personal Data Protection Act 2023 the clinic is the data fiduciary. RxPad supports it with a consent notice at registration, minimum data, auto-anonymisation after RETENTION\_DAYS, per-patient export and delete, and an audit log.
- RxPad is a writing aid, not a clinical decision system: every dose and interaction hint shows a disclaimer and the doctor remains responsible.
- bcrypt cost 12, httpOnly secure cookies, server-side role checks, security headers.
- Nightly encrypted backup kept 14 days.

### 9. Deployment

- **Clinic PC:** Docker Desktop or Ubuntu, 2 GB RAM. `git clone`, `cp .env.example .env`, `docker compose up -d`, `docker compose exec app npx prisma db seed`. Open `http://<server-ip>:3005`.
- **Landing page and demo:** Vercel with `DEMO_MODE=true`.
- **Seed:** demo clinic, 150 common generic drugs, 20 interaction hints, 3 doctors, 1 assistant, 30 invented patients.

### 10. Testing and acceptance

- Unit: frequency parsing (`BD`, `1-0-1`, `SOS`), quantity maths, allergy and duplicate checks, version locking.
- API: every route for each role.
- End to end (Playwright): write a 4-drug prescription in under 2 minutes, print in Hindi, revise a printed prescription.
- **Done means:** all tests pass in CI, clean `docker compose up -d`, printed output uses generic names in capital letters, screens work in Hindi, Lighthouse 90+ on the landing page.

### 11. Landing page (at `/`)

- **Hero:** "Write prescriptions anyone can read." Sub: "Free prescription writer with generic-name autocomplete, English and Hindi print." Buttons: Try the live demo, Install free. Visual: a clean printed prescription.
- **The problem:** the NMC directive and High Court order, with source links from section 1.
- **How it works:** search patient, pick generic drugs, print.
- **Features grid:** generic autocomplete, allergy and duplicate checks, templates, repeat last Rx, Hindi instructions, version history.
- **For whom:** individual doctors, small clinics, nursing homes, medical students learning to prescribe.
- **Privacy:** "Runs on your own computer."
- **Install:** 3 commands and a link to ADMIN\_GUIDE.md.
- **FAQ:** Is it free? Is it a clinical decision tool? Does it meet NMC rules? Can I add my own drugs?
- **Footer:** GitHub link, MIT licence, contact placeholder.
- **Design:** teal `#0F766E` and white, Inter / Noto Sans Devanagari, mobile-first.

### 12. Build phases

1. Scaffold, Prisma schema from section 4, Docker Compose, seed, health check.
2. Auth, roles, doctor profile, letterhead, drug list import.
3. Patients, prescription editor, frequency and quantity maths with unit tests.
4. Templates, favourites, allergy, duplicate and interaction checks, versioning.
5. Print layouts, history, reports, CSV, audit log, backups, retention.
6. Landing page, demo mode, Hindi translations, PWA.
7. Playwright tests, CI, README, ADMIN\_GUIDE.md, polish.
