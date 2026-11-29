import { Tx } from '../database/prisma';

export interface EntradaAuditoria {
  usuarioId: string;
  accion: string;
  entidad: string;
  registroId: string;
  detalle: string | Record<string, unknown>;
}

/** Se invoca SIEMPRE con el cliente de la transacción que modifica los datos. */
export async function registrarAuditoria(tx: Tx, e: EntradaAuditoria) {
  await tx.auditoria.create({
    data: {
      usuario_id: e.usuarioId,
      accion: e.accion,
      entidad: e.entidad,
      registro_id: e.registroId,
      detalle: typeof e.detalle === 'string' ? e.detalle : JSON.stringify(e.detalle),
    },
  });
}
