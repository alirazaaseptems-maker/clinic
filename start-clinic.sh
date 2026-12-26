#!/usr/bin/env bash
# Starts the clinic app on your Mac: MySQL (Docker), the API, the web app and
# the patient mobile app (Expo). It points the mobile app at your Mac's current
# Wi-Fi address every time, so the phone can reach the API.
#   ./start-clinic.sh              start everything (seeds sample data the first time)
#   ./start-clinic.sh --seed       wipe the clinic database and load the sample clinic again
#   ./start-clinic.sh --no-mobile  start without the mobile app
# Stop with Ctrl+C. MySQL keeps running; stop it with: docker compose down
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(pwd)"
mkdir -p .logs

SEED=false
MOBILE=true
for arg in "$@"; do
  case "$arg" in
    --seed) SEED=true ;;
    --mobile) MOBILE=true ;;
    --no-mobile) MOBILE=false ;;
    *) echo "Unknown option: $arg"; exit 1 ;;
  esac
done

# Installs packages the first time, and again whenever the package list has changed.
packages() {
  if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
    echo "    Installing packages in $(basename "$PWD")…"
    npm install --no-fund --no-audit
    touch node_modules/.package-lock.json
  fi
}

# An earlier run that is still going would keep serving the old code.
for port in 4000 3000; do
  if command -v lsof >/dev/null && lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $port is already in use, probably by an earlier start of the clinic."
    echo "Press Ctrl+C in that Terminal window first. To see what is using it: lsof -nP -iTCP:$port -sTCP:LISTEN"
    exit 1
  fi
done

command -v docker >/dev/null || { echo "Docker is needed for MySQL. Install Docker Desktop and open it first."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is installed but not running. Open Docker Desktop and try again."; exit 1; }
command -v node >/dev/null || { echo "Node.js 20 or newer is needed."; exit 1; }

echo "1/4 Starting MySQL (container clinic-mysql, port 3307)…"
docker compose up -d mysql >/dev/null
for i in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' clinic-mysql 2>/dev/null || echo starting)
  [ "$status" = "healthy" ] && break
  sleep 2
done
[ "$status" = "healthy" ] || { echo "MySQL didn't start. See: docker logs clinic-mysql"; exit 1; }

echo "2/4 Getting the API ready…"
cd "$ROOT/backend"
[ -f .env ] || cp .env.example .env
# The sample secret is public on GitHub, so give this computer its own.
if grep -q '^JWT_SECRET=change-me' .env; then
  SECRET="$(node -e 'console.log(require("crypto").randomBytes(48).toString("hex"))')"
  grep -v '^JWT_SECRET=' .env > .env.tmp || true
  echo "JWT_SECRET=$SECRET" >> .env.tmp
  mv .env.tmp .env
fi
# The clinic was called Noor Family Clinic at first; settings made then still say so.
rename_clinic() { if grep -q 'Noor Family Clinic' "$1" 2>/dev/null; then sed 's/Noor Family Clinic/Arisha Clinic/' "$1" > "$1.tmp" && mv "$1.tmp" "$1"; fi; }
for f in "$ROOT/backend/.env" "$ROOT/web/.env.local" "$ROOT/mobile/.env"; do rename_clinic "$f"; done
packages
npm run build >/dev/null
tables=$(docker exec clinic-mysql mysql -uclinic -pclinic -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='clinic'" 2>/dev/null || echo 0)
if [ "$SEED" = true ] || [ "$tables" = "0" ]; then
  echo "    Loading the sample clinic…"
  node dist/seed.js
fi

echo "3/4 Getting the web app ready…"
cd "$ROOT/web"
[ -f .env.local ] || cp .env.example .env.local
packages

cleanup() {
  echo ""
  echo "Stopping the API and web app…"
  kill $(jobs -p) 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "4/4 Starting…"
(cd "$ROOT/backend" && node dist/main.js > "$ROOT/.logs/api.log" 2>&1) &
(cd "$ROOT/web" && npx next dev -p 3000 > "$ROOT/.logs/web.log" 2>&1) &

UP=false
for i in $(seq 1 30); do
  if curl -s http://localhost:4000/api/health >/dev/null 2>&1; then UP=true; break; fi
  sleep 1
done
if [ "$UP" = false ]; then
  echo "The API didn't start. The end of its log:"
  tail -20 "$ROOT/.logs/api.log"
  exit 1
fi

cat <<INFO

Clinic app is running
  Web app:              http://localhost:3000
  Waiting-room screen:  http://localhost:3000/display
  API:      http://localhost:4000/api   (log: .logs/api.log, messages to patients show here)
  MySQL:    localhost:3307, database "clinic"

Sample sign-ins (phone / password)
  Owner        03000000001 / owner123
  Front desk   03000000002 / desk123
  Doctors      03000000011, 03000000012, 03000000013 / doctor123
  Patient      03111111111 / patient123

Press Ctrl+C to stop.
INFO

if [ "$MOBILE" = true ]; then
  cd "$ROOT/mobile"
  [ -f .env ] || cp .env.example .env
  packages

  # The phone reaches the API through the Mac's Wi-Fi address, which can change.
  IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
  [ -n "$IP" ] || IP="$(ipconfig getifaddr en1 2>/dev/null || true)"
  [ -n "$IP" ] || IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  if [ -n "$IP" ]; then
    API="http://$IP:4000/api"
  else
    API="http://localhost:4000/api"
    echo "Couldn't find this Mac's Wi-Fi address, so the phone app will use localhost (works only in a simulator)."
  fi
  grep -v '^EXPO_PUBLIC_API_URL=' .env > .env.tmp || true
  echo "EXPO_PUBLIC_API_URL=$API" >> .env.tmp
  mv .env.tmp .env

  echo ""
  echo "Phone app server: $API"
  echo "If the phone can't connect, open $API/health in the phone's browser. If that fails too, it's the Wi-Fi or the Mac's firewall, not the app."
  echo "Your phone must be on the same Wi-Fi as this Mac. Scan the QR code below with Expo Go (Android) or the Camera app (iPhone)."
  echo ""
  npx expo start -c
else
  wait
fi
