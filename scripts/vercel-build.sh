#!/bin/sh
set -e
# Neon expone una URL directa (sin pooler) para migraciones.
export DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
npx prisma migrate deploy
npx tsx prisma/seed-si-vacia.ts
