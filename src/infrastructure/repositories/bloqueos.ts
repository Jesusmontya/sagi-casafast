import { Tx } from '../database/prisma';
import { NoEncontradoError } from '@/domain/errors';

/** SELECT … FOR UPDATE sobre el inmueble: serializa apartados y cierres concurrentes del mismo inmueble. */
export async function bloquearInmueble(tx: Tx, inmuebleId: string) {
  const filas = await tx.$queryRaw<{ inmueble_id: string; disponibilidad: string; sucursal_id: string }[]>`
    SELECT inmueble_id::text, disponibilidad::text, sucursal_id::text
    FROM inmueble WHERE inmueble_id = ${inmuebleId}::uuid FOR UPDATE`;
  if (filas.length === 0) throw new NoEncontradoError('Inmueble');
  const f = filas[0];
  // El enum en BD usa la etiqueta "En revisión"; se normaliza al nombre del enum de Prisma.
  return { ...f, disponibilidad: f.disponibilidad === 'En revisión' ? 'EnRevision' : f.disponibilidad };
}

export async function bloquearOperacion(tx: Tx, operacionId: string) {
  const filas = await tx.$queryRaw<{ operacion_id: string }[]>`
    SELECT operacion_id::text FROM operacion WHERE operacion_id = ${operacionId}::uuid FOR UPDATE`;
  if (filas.length === 0) throw new NoEncontradoError('Operación');
}

/** Siguiente folio legible (SOL-090, OP-042…). Bloqueo consultivo por prefijo para evitar duplicados. */
export async function siguienteFolio(
  tx: Tx,
  tabla: 'solicitud' | 'operacion' | 'expediente' | 'apartado',
  prefijo: string,
  digitos = 3,
) {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('folio_${tabla}'))`);
  const r = await tx.$queryRawUnsafe<{ max: number | null }[]>(
    `SELECT MAX(NULLIF(regexp_replace(folio, '\\D', '', 'g'), '')::int) AS max FROM ${tabla}`,
  );
  const n = (r[0]?.max ?? 0) + 1;
  return `${prefijo}-${String(n).padStart(digitos, '0')}`;
}

export async function siguienteClaveInmueble(tx: Tx) {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('clave_inmueble'))`);
  const r = await tx.$queryRawUnsafe<{ max: number | null }[]>(
    `SELECT MAX(NULLIF(regexp_replace(clave, '\\D', '', 'g'), '')::int) AS max FROM inmueble`,
  );
  return `CF-${String((r[0]?.max ?? 0) + 1).padStart(4, '0')}`;
}
