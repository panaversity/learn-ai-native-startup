#!/usr/bin/env bash
# Runs the wall tests on a throwaway local Postgres: no Neon account, no key.
# Usage: test/run-local.sh            run the tests
#        test/run-local.sh --no-force remove FORCE first, to see them fail
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${PG_BIN:-$(pg_config --bindir)}"
PORT="${PG_PORT:-54329}"
DIR="$(mktemp -d)"
AS=()
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(setpriv --reuid=postgres --regid=postgres --clear-groups); fi
stop() { (cd / && "${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1) || true; echo "Local Postgres stopped. Its files are in $DIR"; }
trap stop EXIT
(cd / && "${AS[@]}" "$BIN/initdb" -D "$DIR/data" -U admin -A trust >/dev/null)
(cd / && "${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -w -l "$DIR/log" -o "-p $PORT -k $DIR -c listen_addresses=127.0.0.1" start >/dev/null)
ADMIN="postgresql://admin@127.0.0.1:$PORT/postgres"
export TEST_DATABASE_URL="postgresql://owner@127.0.0.1:$PORT/toolkit"
export TEST_WORKER_URL="postgresql://app_worker@127.0.0.1:$PORT/toolkit"
psql -qv ON_ERROR_STOP=1 "$ADMIN" -c "CREATE ROLE owner LOGIN CREATEROLE" -c "CREATE DATABASE toolkit OWNER owner"
psql -qv ON_ERROR_STOP=1 "$TEST_DATABASE_URL" -f migrations/001_notes.sql -f migrations/002_made_up_rows.sql >/dev/null
if [ "${1:-}" = "--no-force" ]; then psql -q "$TEST_DATABASE_URL" -c "ALTER TABLE notes NO FORCE ROW LEVEL SECURITY"; fi
if [ "${1:-}" = "--serve" ]; then
  # A local Worker, for calling the three routes by hand.
  npx wrangler dev --port "${WORKER_PORT:-8799}" --var "DATABASE_URL:$TEST_WORKER_URL"
else
  npx vitest run
fi
