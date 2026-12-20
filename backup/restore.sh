#!/bin/sh
# Restores an encrypted backup. The database is named on purpose: what is in it
# is replaced.
#   restore.sh /backups/rxpad-YYYY-MM-DD.dump.gpg rxpad
set -eu -o pipefail
if [ $# -ne 2 ]; then
  echo "Usage: restore.sh <backup file> <database>" >&2
  exit 2
fi
export GNUPGHOME=/tmp/gnupg
mkdir -p "$GNUPGHOME" && chmod 700 "$GNUPGHOME"

gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$1" 3<<PASSPHRASE |
$BACKUP_PASSPHRASE
PASSPHRASE
  pg_restore --clean --if-exists --no-owner --single-transaction --dbname "$2"
echo "Restored $1 into $2"
