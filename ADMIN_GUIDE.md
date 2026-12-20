# RxPad admin guide

For the person who installs and looks after RxPad at a clinic. Commands are
typed in PowerShell (Windows) or a terminal (Linux), inside the `rxpad` folder.

## Before real patients

1. Have a doctor or pharmacist review `prisma/seed-data/drugs.csv` and
   `interaction-hints.csv`. They are unverified starter data.
2. Check what medical record-keeping rules require of you, then set how long
   patient names are kept (`RETENTION_DAYS`, below).
3. Print a test prescription on your own printer and read it, in both languages.
4. Decide where the backup copies and the backup passphrase will be kept.

## Install

1. Install Git and Docker Desktop (Windows: turn on WSL 2 when asked), or Docker
   Engine with the Compose plugin on Ubuntu. The PC needs 2 GB of RAM.
2. In Docker Desktop, turn on **Start Docker Desktop when you sign in**, so
   RxPad comes back after a restart.
3. Get RxPad and make your settings file:

   ```sh
   git clone https://github.com/Vikash-Prajapat-dev/rxpad.git
   cd rxpad
   cp .env.example .env
   ```

4. Edit `.env` (table below). Do this **before** the first start.
5. Start it, then load the drug list and create the first admin:

   ```sh
   docker compose up -d
   docker compose exec app npx prisma db seed
   ```

6. Open http://localhost:3005 and sign in.

### Settings in `.env`

| Setting | What to put |
| --- | --- |
| `POSTGRES_PASSWORD` | A long password, letters and digits only. Changing it after the first start breaks the database connection |
| `AUTH_SECRET` | 32 random bytes, see below |
| `BACKUP_PASSPHRASE` | 12 or more characters. **Without it the backups cannot be opened.** Keep a copy away from this PC |
| `SEED_DEMO` | `false` for a real clinic. `true` adds invented doctors and patients |
| `ADMIN_PHONE` | With `SEED_DEMO=false`: the first admin's 10 digit phone number |
| `SEED_PASSWORD` | The first password, 8+ characters. Empty prints a random one, once |
| `APP_URL` | The address people type, used in the QR code |
| `RETENTION_DAYS` | Days without activity before a patient's name, phone and allergies are removed. Default 365; a value under 30 turns this off |

Leave `DEMO_MODE=false` and never set `CRON_SECRET`: those are for the public
demo, which **deletes all data every night**.

To make `AUTH_SECRET`:

```sh
docker run --rm node:24-bookworm-slim node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

After any change to `.env`, run `docker compose up -d` again.

## Set up the clinic

Sign in as the admin.

- **Clinic:** name, address, phone, footer line, paper size (A4 or A5), print
  language, and an optional letterhead image (PNG or JPEG, up to 300 KB).
- **Users:** add each doctor (qualification and registration number are printed
  on prescriptions) and assistant. Give each person their own account.
- Each doctor uploads a signature image under **My profile**, or signs the paper.
- **Medicines:** add or correct medicines one at a time, or import a CSV.
- **Interaction hints:** add, change or delete them.

A doctor who also manages the clinic needs a second, admin, account with a
different phone number. A user's role cannot be changed: deactivate the account
and add a new one.

### Drug list CSV

```csv
generic_name,strength,form,brands,default_dose,notes
paracetamol,500 mg,tablet,Crocin;Calpol,,
```

`form` is `tablet`, `capsule`, `syrup`, `injection`, `drops` or `ointment`.
Separate brand names with `;`. A row with the same name, strength and form
updates the old one; an empty cell keeps the old value. One bad row rejects the
whole file.

## Printing

Only locked prescriptions print. In the browser's print box choose the same
paper size as on screen, scale 100%, and turn **headers and footers** off.

## Other devices on the clinic network

1. Find the PC's address (`ipconfig` on Windows, `ip a` on Linux) and ask your
   router to keep it fixed.
2. Set `APP_URL=http://192.168.1.10:3005` (your address) and run
   `docker compose up -d`.
3. Allow port 3005 through the PC's firewall, for private networks only.

Over plain `http://`, passwords and patient details cross the network
unencrypted. Use it only on a network you trust, never open port 3005 to the
internet, and put HTTPS in front if others share the network. "Install app" in
the browser works only over HTTPS or on the clinic PC itself.

## Backups

The `backup` container writes one encrypted file a day to the `backups` folder,
while the PC is on, and keeps the newest 14.

- Back up now: `docker compose exec backup backup.sh now`
- Check that today's file is there: `docker compose logs backup`
- **Copy the files to a USB drive or another computer regularly.** A backup on
  the same disk is lost with the disk.

### Restore

This **replaces** what is in RxPad with what is in the file.

```sh
docker compose stop app
docker compose exec backup restore.sh /backups/rxpad-YYYY-MM-DD.dump.gpg rxpad
docker compose start app
```

To move to a new PC: install as above with the **same** `BACKUP_PASSPHRASE`,
run `docker compose up -d`, copy the backup file into `backups`, then restore.
Try a restore on a spare PC now and then, so you know it works.

## Update

```sh
docker compose exec backup backup.sh now
git pull
docker compose up -d --build
```

Database changes are applied when the app starts.

## Passwords

- An admin sets a new password for anyone under **Users**.
- Five wrong passwords block that phone number for 15 minutes.
- If no admin can sign in, run this on the clinic PC with the admin's phone
  number. It prints a new password:

  ```sh
  docker compose exec app npx tsx prisma/reset-password.ts 9876543210
  ```

## Patient privacy

- Tell each patient why their details are kept, and tick the consent box.
- A doctor or admin can download a patient's copy from the patient's page.
- An admin can delete a patient. This also erases their prescriptions, including
  printed ones, and cannot be undone. Backups made earlier still contain them.
- The **Audit log** shows who viewed or changed what.
- Under the Digital Personal Data Protection Act 2023 the clinic is responsible
  for this data. RxPad helps; it does not make you compliant on its own.

## If something is wrong

| Problem | What to do |
| --- | --- |
| Page does not open | Is Docker running? `docker compose ps` should show `app` healthy. See `docker compose logs app` |
| "Set POSTGRES_PASSWORD" or "Set AUTH_SECRET" | `.env` is missing or that line is empty |
| `NO BACKUP TAKEN` in the logs | Set `BACKUP_PASSPHRASE`, then `docker compose up -d` |
| Port 3005 is in use | Another program has it. Close that program |
| No users after install | Run the seed command from step 5 |

`docker compose down` stops RxPad and keeps the data.
`docker compose down -v` **deletes the database**. Do not use `-v` unless you
mean to start again from nothing.
