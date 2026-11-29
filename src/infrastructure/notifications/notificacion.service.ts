import { prisma } from '../database/prisma';

export interface Aviso {
  destinatarioUsuarioId: string;
  titulo: string;
  mensaje: string;
  entidad: string;
  registroId: string;
}

/** Canal de entrega intercambiable (correo, SMS, push…). Por defecto registra en consola. */
export interface CanalNotificacion {
  enviar(aviso: Aviso): Promise<void>;
}

export const canalConsola: CanalNotificacion = {
  async enviar(a) {
    if (process.env.NODE_ENV !== 'test') console.info(`[notificación] → ${a.destinatarioUsuarioId}: ${a.titulo} — ${a.mensaje}`);
  },
};

/**
 * NotificacionService — siempre se invoca DESPUÉS del commit (vía UnidadDeTrabajo.despuesDelCommit).
 * Cada aviso entregado queda en la bitácora (Auditoria, acción "notificacion.enviada") con una escritura
 * independiente; si el canal o esa escritura fallan, el error se registra y la operación original permanece.
 */
export class NotificacionService {
  constructor(private canal: CanalNotificacion = canalConsola) {}

  private async emitir(a: Aviso) {
    try {
      await this.canal.enviar(a);
      await prisma.auditoria.create({
        data: {
          usuario_id: a.destinatarioUsuarioId,
          accion: 'notificacion.enviada',
          entidad: a.entidad,
          registro_id: a.registroId,
          detalle: JSON.stringify({ titulo: a.titulo, mensaje: a.mensaje }),
        },
      });
    } catch (err) {
      console.error('[NotificacionService] fallo al notificar (la operación ya está confirmada):', err);
    }
  }

  avisarCambio(a: Aviso) {
    return this.emitir(a);
  }

  avisarVencimiento(a: Aviso) {
    return this.emitir({ ...a, titulo: a.titulo || 'Apartado vencido' });
  }

  /** Coincidencias de búsqueda: el destinatario es el cliente de la alerta (sólo con consentimiento vigente). */
  avisarCoincidencia(a: Aviso) {
    return this.emitir(a);
  }
}

export const notificaciones = new NotificacionService();
