import { defineConfig } from 'vitest/config';
import path from 'node:path';
import fs from 'node:fs';

function leerEnv() {
  const out: Record<string, string> = {};
  for (const f of ['.env', '.env.test']) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*"?(.*?)"?\s*$/);
      if (m) out[m[1]] = m[2];
    }
  }
  return out;
}
const env = leerEnv();
const testDb = process.env.TEST_DATABASE_URL ?? env.TEST_DATABASE_URL ?? 'postgresql://sagi:sagi_dev@localhost:5432/sagi_test?schema=public';

process.env.DATABASE_URL = testDb;

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    globalSetup: ['tests/integration/global-setup.ts'],
    env: { DATABASE_URL: testDb, NODE_ENV: 'test', STORAGE_DRIVER: 'local' },
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
