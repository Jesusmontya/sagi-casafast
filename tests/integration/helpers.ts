import { prisma } from '@/infrastructure/database/prisma';
import { sembrar, CUENTAS_DEMO } from '../../prisma/seed-data';
import { pdfDemo, pngDemo } from '../../prisma/seed-assets';
import { DomainError } from '@/domain/errors';
import { expect } from 'vitest';

export { prisma };

export async function reiniciarDatos() {
  await sembrar(prisma);
}

export async function actor(nombre: keyof typeof CUENTAS_DEMO) {
  const u = await prisma.usuario.findUniqueOrThrow({ where: { correo: CUENTAS_DEMO[nombre] } });
  return { usuarioId: u.usuario_id };
}

export const pdf = (nombre = 'documento') => ({ nombre: `${nombre}.pdf`, contenido: pdfDemo(nombre) });
export const png = (nombre = 'foto') => ({ nombre: `${nombre}.png`, contenido: pngDemo(120, 'fachada', 32, 24) });

export const inmueble = (clave: string) => prisma.inmueble.findUniqueOrThrow({ where: { clave } });
export const solicitud = (folio: string) => prisma.solicitud.findUniqueOrThrow({ where: { folio } });
export const operacion = (folio: string) => prisma.operacion.findUniqueOrThrow({ where: { folio } });

/** Afirma que la promesa falla con un DomainError del código dado y devuelve el error. */
export async function rechaza(p: Promise<unknown>, code?: string): Promise<DomainError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(DomainError);
    if (code) expect((e as DomainError).code).toBe(code);
    return e as DomainError;
  }
  throw new Error(`Se esperaba un rechazo${code ? ` (${code})` : ''} y la acción se completó.`);
}

export const contarAuditoria = (accion: string, registroId?: string) =>
  prisma.auditoria.count({ where: { accion, ...(registroId ? { registro_id: registroId } : {}) } });
