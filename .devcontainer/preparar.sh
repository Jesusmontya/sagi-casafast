#!/usr/bin/env bash
# Se ejecuta una sola vez al crear el Codespace: dependencias, .env, migraciones y datos demo.
set -e
npm ci
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=\"$(openssl rand -base64 32)\"|" .env
fi
until (echo > /dev/tcp/localhost/5432) 2>/dev/null; do sleep 1; done
npx prisma migrate deploy
npx tsx prisma/seed-si-vacia.ts
echo "✔ Listo. La app arranca sola en el puerto 3000."
