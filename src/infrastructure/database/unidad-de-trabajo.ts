import { prisma, Prisma, Tx } from './prisma';
import { DomainError, ReglaNegocioError } from '@/domain/errors';

type Posterior = () => Promise<void> | void;

export interface ContextoTransaccion {
  tx: Tx;
  /** Registra un efecto a ejecutar SÓLO si la transacción confirma (p.ej. notificaciones). */
  despuesDelCommit(fn: Posterior): void;
  /** Aborta la transacción: todo lo escrito se revierte. */
  rollback(error: Error): never;
}

/**
 * Unidad de trabajo sobre transacciones interactivas de Prisma/PostgreSQL.
 * - iniciarTransaccion(): abre la transacción (aislamiento READ COMMITTED + bloqueos de fila explícitos
 *   con SELECT … FOR UPDATE en los agregados críticos).
 * - guardarAgregadosYConfirmar(): ocurre al terminar el trabajo sin errores (COMMIT) y luego
 *   ejecuta los efectos posteriores; un fallo en ellos no revierte lo confirmado.
 * - rollback(): cualquier excepción dentro del trabajo revierte todos los cambios.
 */
export class UnidadDeTrabajo {
  private posteriores: Posterior[] = [];

  async iniciarTransaccion<T>(
    trabajo: (ctx: ContextoTransaccion) => Promise<T>,
    opciones: { isolationLevel?: Prisma.TransactionIsolationLevel; timeout?: number } = {},
  ): Promise<T> {
    this.posteriores = [];
    let resultado: T;
    try {
      resultado = await prisma.$transaction(
        async (tx) =>
          trabajo({
            tx,
            despuesDelCommit: (fn) => this.posteriores.push(fn),
            rollback: (e) => this.rollback(e),
          }),
        {
          isolationLevel: opciones.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: opciones.timeout ?? 15_000,
          maxWait: 10_000,
        },
      );
    } catch (e) {
      this.posteriores = [];
      throw traducirErrorBD(e);
    }
    await this.guardarAgregadosYConfirmar();
    return resultado;
  }

  /** Se invoca tras el COMMIT: ejecuta efectos posteriores aislando sus fallos. */
  private async guardarAgregadosYConfirmar() {
    const pendientes = this.posteriores;
    this.posteriores = [];
    for (const fn of pendientes) {
      try {
        await fn();
      } catch (err) {
        console.error('[UnidadDeTrabajo] efecto posterior al commit falló (no se revierte):', err);
      }
    }
  }

  rollback(error: Error): never {
    throw error;
  }
}

/** Convierte violaciones de restricciones de PostgreSQL en errores de negocio legibles. */
export function traducirErrorBD(e: unknown): unknown {
  if (e instanceof DomainError) return e;
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    const target = String((e.meta as { target?: unknown })?.target ?? '');
    if (e.code === 'P2002') {
      if (target.includes('apartado_un_vigente_por_inmueble') || target.includes('inmueble_id'))
        return new ReglaNegocioError('APARTADO_DUPLICADO', 'El inmueble ya tiene un apartado vigente.');
      return new ReglaNegocioError('DUPLICADO', `Ya existe un registro con ese valor único (${target}).`);
    }
    if (e.code === 'P2003') return new ReglaNegocioError('RELACION_INVALIDA', 'La referencia indicada no existe.');
    if (e.code === 'P2034') return new ReglaNegocioError('CONFLICTO_CONCURRENCIA', 'Conflicto de concurrencia; intenta de nuevo.');
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('apartado_un_vigente_por_inmueble'))
    return new ReglaNegocioError('APARTADO_DUPLICADO', 'El inmueble ya tiene un apartado vigente.');
  const chk = msg.match(/violates check constraint "([^"]+)"/);
  if (chk) return new ReglaNegocioError('RESTRICCION', `Dato inválido: restricción ${chk[1]}.`);
  return e;
}
