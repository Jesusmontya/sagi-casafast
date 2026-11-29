import { execSync } from 'node:child_process';

/** Aplica las migraciones a la base de pruebas (sagi_test) antes de la suite. */
export default function setup() {
  const url = process.env.DATABASE_URL!;
  if (!url.includes('test')) throw new Error(`Las pruebas de integración requieren una base de datos de pruebas; DATABASE_URL=${url}`);
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}
