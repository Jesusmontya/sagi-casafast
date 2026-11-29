// Usado en el build de Vercel: siembra solo si la base está vacía.
import { PrismaClient } from '@prisma/client';
import { sembrar } from './seed-data';
import { ponerFotosDeInternet } from './fotos-internet';

const prisma = new PrismaClient();
prisma.usuario
  .count()
  .then(async (n) => {
    if (n === 0) await sembrar(prisma);
    console.log('Fotos actualizadas:', await ponerFotosDeInternet(prisma));
    console.log('✔ Datos de demostración cargados.');
  })
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
