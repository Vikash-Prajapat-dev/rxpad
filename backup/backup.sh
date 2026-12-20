#!/bin/sh
# One encrypted database dump a day in /backups, keeping the newest 14.
#   backup.sh        run for ever, backing up once each day
#   backup.sh now    back up once, replacing today's file
set -eu -o pipefail

DIR=/backups
KEEP=14
export GNUPGHOME=/tmp/gnupg
mkdir -p "$GNUPGHOME" && chmod 700 "$GNUPGHOME"

usable_passphrase() {
  if [ "${#BACKUP_PASSPHRASE}" -lt 12 ]; then
    echo "NO BACKUP TAKEN: set BACKUP_PASSPHRASE (12 or more characters) in .env" >&2
    return 1
  fi
}

backup() {
  file="$DIR/rxpad-$(date +%Y-%m-%d).dump.gpg"
  # Written under another name first, so a half file is never mistaken for a backup.
  if pg_dump --format=custom |
    gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
      --symmetric --cipher-algo AES256 --output "$file.partial" 3<<PASSPHRASE
$BACKUP_PASSPHRASE
PASSPHRASE
  then
    mv "$file.partial" "$file"
    echo "Backup written: $file"
    # Counted, not dated: a PC left off for a month keeps its last backups.
    ls -1 "$DIR"/rxpad-*.dump.gpg | sort -r | tail -n +$((KEEP + 1)) | xargs -r rm --
  else
    rm -f "$file.partial"
    echo "BACKUP FAILED" >&2
    return 1
  fi
}

if [ "${1:-}" = "now" ]; then
  usable_passphrase && backup
  exit
fi

while true; do
  if [ ! -f "$DIR/rxpad-$(date +%Y-%m-%d).dump.gpg" ]; then
    if usable_passphrase; then backup || true; fi
  fi
  sleep 3600
done
