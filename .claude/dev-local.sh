#!/usr/bin/env bash
# Local sandbox launcher: worktree node_modules symlink + local single-node
# replica set on 27018 (matches .env.development) + Next dev via webpack.
set -u

WT=/home/alikheiri/ecommerce-z1
MAIN=/home/alikheiri/ecommerce-z1
DBPATH="$HOME/.ecommerce-z1-mongo"
# Captured before PORT is reused for mongod below: the launcher passes the web
# port in PORT, and 3000 is often taken by another local project.
WEB_PORT="${PORT:-3000}"
PORT=27018
SEED="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/seed.js"

echo "[dev-local] worktree: $WT"

# 1) node_modules: reuse the main checkout's install via symlink.
if [ ! -e "$WT/node_modules" ]; then
  ln -s "$MAIN/node_modules" "$WT/node_modules"
  echo "[dev-local] symlinked node_modules from main checkout"
fi

port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; }

# 2) local mongod as single-node replica set (production topology is rs0 too).
if ! port_open; then
  mkdir -p "$DBPATH"
  echo "[dev-local] starting mongod on :$PORT (dbpath $DBPATH)"
  mongod --dbpath "$DBPATH" --port "$PORT" --replSet rs0 --bind_ip 127.0.0.1 \
    --fork --logpath "$DBPATH/mongod.log" --logappend
  for _ in $(seq 1 120); do port_open && break; sleep 0.5; done
fi

if ! port_open; then
  echo "[dev-local] ERROR: mongod did not come up on :$PORT" >&2
  tail -n 40 "$DBPATH/mongod.log" >&2 || true
  exit 1
fi

# 3) initiate replica set if needed, then wait for PRIMARY.
mongosh --port "$PORT" --quiet --eval '
try { rs.status(); print("RS_ALREADY_INITIATED"); }
catch (e) { printjson(rs.initiate({_id: "rs0", members: [{_id: 0, host: "127.0.0.1:27018"}]})); }
' || true

for _ in $(seq 1 60); do
  PRIMARY=$(mongosh --port "$PORT" --quiet --eval 'try { print(db.hello().isWritablePrimary) } catch (e) { print("false") }')
  [ "$PRIMARY" = "true" ] && break
  sleep 0.5
done
echo "[dev-local] mongod primary: ${PRIMARY:-unknown}"

# 4) seed minimal storefront data (site_info + categories) when empty,
#    plus an admin user + catalog variants for the admin UI.
mongosh --port "$PORT" --quiet "$SEED" || true
mongosh --port "$PORT" --quiet "$(dirname "$SEED")/seed-admin-catalog.js" || true

# 5) Next dev server. Webpack + polling: turbopack exhausts inotify watches here.
cd "$WT"
export WATCHPACK_POLLING=true
# .env.development points APP_BASE_URL at the production domain, which makes the
# public-write guard reject every browser-originated POST on localhost.
export APP_BASE_URL="http://localhost:$WEB_PORT"
export NEXT_PUBLIC_SITE_URL="http://localhost:$WEB_PORT"
exec npx next dev -p "$WEB_PORT"
