// Sustituye las fotos de demostración por fotografías reales de Unsplash.
import type { PrismaClient } from '@prisma/client';

const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&q=70`;
const FOTOS: Record<string, string[]> = {
  Casa: ['1600596542815-ffad4c1539a9', '1600607687939-ce8a6c25118c', '1558036117-15d82a90b9b1', '1568605114967-8130f3a36994', '1512917774080-9991f1c4c750', '1564013799919-ab600027ffc6', '1600585154340-be6161a56a0c', '1600566753190-17f0baa2a6c3'],
  Departamento: ['1502672260266-1c1ef2d93688', '1560448204-e02f11c3d0e2', '1600607687939-ce8a6c25118c'],
  Local: ['1497366216548-37526070297c', '1560448204-e02f11c3d0e2'],
  Terreno: ['1500382017468-9049fed747ef'],
};

export async function ponerFotosDeInternet(prisma: PrismaClient) {
  const fotos = await prisma.multimedia.findMany({ where: { tipo: 'foto', ruta: { startsWith: 'seed/' } }, include: { inmueble: true }, orderBy: [{ inmueble_id: 'asc' }, { orden: 'asc' }] });
  const usados: Record<string, number> = {};
  for (const f of fotos) {
    const lista = FOTOS[f.inmueble.tipo] ?? FOTOS.Casa;
    const n = (usados[f.inmueble.tipo] = (usados[f.inmueble.tipo] ?? -1) + 1);
    await prisma.multimedia.update({ where: { multimedia_id: f.multimedia_id }, data: { ruta: U(lista[n % lista.length]) } });
  }
  return fotos.length;
}
