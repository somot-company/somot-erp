#!/usr/bin/env bash
# Root-owned /usr/local/sbin/somot-backup; DB + filestore while writers stopped.
set -euo pipefail
umask 077
[[ "${EUID}" -eq 0 ]] || { echo "Run as root" >&2; exit 1; }
environment="${1:-}"
database="${2:-}"
[[ "$environment" == production || "$environment" == staging ]] || exit 2
[[ "$database" =~ ^[a-z][a-z0-9_]{0,62}$ ]] || exit 2
# Resolve the exact configured PostgreSQL cluster before stopping any writers.
db_port="$(python3 - "$environment" "$database" <<'PYCFG'
import configparser,sys
cfg=configparser.ConfigParser(interpolation=None)
assert cfg.read('/etc/somot/'+sys.argv[1]+'.conf')
c=cfg['options']
assert c['db_name']==sys.argv[2]
assert c['db_user']=='somot-'+sys.argv[1]
port=c.get('db_port','5432')
port=5432 if port.lower() in ('false','none','') else int(port)
assert 1024<=port<=65535
print(port)
PYCFG
)"
version_num="$(runuser -u postgres -- psql -p "$db_port" -d postgres -Atqc 'SHOW server_version_num')"
[[ "$version_num" =~ ^[0-9]+$ ]] || exit 2
pg_bin="/usr/lib/postgresql/$((version_num / 10000))/bin"
[[ -x "$pg_bin/pg_dump" && -x "$pg_bin/pg_restore" ]] || exit 2
user="somot-$environment"
base="/var/backups/somot/$environment"
mkdir -p "$base"
exec 9>"/run/lock/somot-$environment-backup.lock"
flock -n 9 || { echo "Backup already running" >&2; exit 1; }
folder="$(mktemp -d "$base/$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")"
resume=()
cleanup() {
    rc=$?
    trap - EXIT
    for unit in "${resume[@]}"; do systemctl start "$unit" || rc=1; done
    if [[ "$rc" -eq 0 ]]; then echo "Backup complete: $folder"; else echo "Backup incomplete: $folder" >&2; fi
    exit "$rc"
}
trap cleanup EXIT
# Register every active writer before stopping, so failed stops also restore state.
for unit in "$user.service" "$user-proof.service"; do
    if systemctl is-active --quiet "$unit"; then resume+=("$unit"); fi
done
systemctl stop "$user-proof.service" "$user.service"
runuser -u postgres -- "$pg_bin/pg_dump" --port "$db_port" --format=custom --dbname="$database" > "$folder/database.dump"
filestore="/var/lib/$user/filestore/$database"
if [[ -d "$filestore" ]]; then
    tar -C "/var/lib/$user/filestore" -czf "$folder/filestore.tar.gz" "$database"
else
    # Fail if DB claims disk attachments but their directory is absent.
    disk_count="$(runuser -u postgres -- "$pg_bin/psql" -p "$db_port" -d "$database" -Atqc "SELECT count(*) FROM ir_attachment WHERE store_fname IS NOT NULL")"
    [[ "$disk_count" == 0 ]] || { echo "Missing attachment filestore" >&2; exit 1; }
    tar -czf "$folder/filestore.tar.gz" --files-from /dev/null
fi
"$pg_bin/pg_restore" --list "$folder/database.dump" > "$folder/database.contents"
tar -tzf "$folder/filestore.tar.gz" > "$folder/filestore.contents"
printf 'environment=%s\ndatabase=%s\nutc=%s\n' "$environment" "$database" "$(date -u +%FT%TZ)" > "$folder/manifest.txt"
printf 'postgres_port=%s\npostgres_version_num=%s\n' "$db_port" "$version_num" >> "$folder/manifest.txt"
git -c safe.directory="/srv/somot/$environment/app" -C "/srv/somot/$environment/app" rev-parse HEAD >> "$folder/manifest.txt"
(cd "$folder" && sha256sum database.dump filestore.tar.gz manifest.txt > SHA256SUMS)
# No automatic deletion. Configure encrypted offsite copy and reviewed retention separately.
