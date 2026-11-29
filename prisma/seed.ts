import { PrismaClient } from '@prisma/client';
import { sembrar, CUENTAS_DEMO, PASSWORD_DEMO } from './seed-data';

const prisma = new PrismaClient();

sembrar(prisma)
  .then(() => {
    console.log('✔ Datos de demostración cargados.');
    console.log(`  Cuentas (contraseña inicial de desarrollo: ${PASSWORD_DEMO}):`);
    for (const [k, v] of Object.entries(CUENTAS_DEMO)) console.log(`   - ${k.padEnd(6)} ${v}`);
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
