#!/usr/bin/env bash
# Usage: supabase/tests/run.sh "postgres://user:pass@host:5432/EMPTY_TEST_DB"  (never your real database)
set -euo pipefail
cd "$(dirname "$0")/.."
for f in tests/supabase_stub.sql migrations/*.sql seed.sql tests/rls.test.sql; do psql "$1" -v ON_ERROR_STOP=1 -q -f "$f"; done
