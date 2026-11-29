import { Prisma, Tx, prisma } from '@/infrastructure/database/prisma';
import { UnidadDeTrabajo } from '@/infrastructure/database/unidad-de-trabajo';
import { registrarAuditoria } from '@/infrastructure/repositories/auditoria.repository';
import { guardarArchivo } from '@/infrastructure/storage/storage.service';
import { notificaciones } from '@/infrastructure/notifications/notificacion.service';
import { autorizacion, Actor } from '../services/autorizacion.service';
import { PERMISOS, CodigoPermiso } from '@/domain/enums';
import { NoEncontradoError, ReglaNegocioError, ValidacionError } from '@/domain/errors';
import { evaluarExpediente, requisitosAplicables, TipoExpediente, nombreRequisito } from '@/domain/rules/expediente';
import { evaluacionSchema, rechazoSchema, erroresZod } from '@/lib/validations/schemas';

export interface ArchivoEntrada { nombre: string; contenido: Buffer }

/** Determina tipo de expediente, sucursal responsable y contexto (aval / financiamiento). */
export async function contextoExpediente(db: Tx | typeof prisma, expedienteId: string) {
  const exp = await db.expediente.findUnique({
    where: { expediente_id: expedienteId },
    include: {
      inmueble: true,
      seguimiento: { include: { solicitud: { include: { inmueble: true } } } },
      operaciones: { include: { partes: true, venta: true }, orderBy: { folio: 'desc' } },
    },
  });
  if (!exp) throw new NoEncontradoError('Expediente');
  let tipo: TipoExpediente = 'captacion';
  let sucursalId: string;
  if (exp.inmueble) sucursalId = exp.inmueble.sucursal_id;
  else {
    const sol = exp.seguimiento!.solicitud;
    sucursalId = sol.sucursal_id;
    tipo = sol.tipo === 'rentar' || sol.tipo === 'ofrecer_renta' ? 'arrendamiento' : 'venta';
  }
  const op = exp.operaciones.find((o) => o.estado !== 'Cancelada');
  if (op) tipo = op.tipo === 'Venta' ? 'venta' : 'arrendamiento';
  const ctxReq = {
    aval: !!op?.partes.some((p) => p.papel === 'aval'),
    financiamiento: op?.venta?.modalidad_pago === 'financiamiento',
  };
  return { exp, tipo, sucursalId, ctxReq, operacion: op ?? null };
}

export async function recalcularEstadoExpediente(tx: Tx, expedienteId: string) {
  const { exp, tipo, ctxReq } = await contextoExpediente(tx, expedienteId);
  const docs = await tx.documento.findMany({ where: { expediente_id: expedienteId } });
  const ev = evaluarExpediente(tipo, docs, ctxReq);
  const estado = ev.completo ? 'Completo' : docs.length > 0 ? 'EnRevision' : 'Abierto';
  if (estado !== exp.estado) await tx.expediente.update({ where: { expediente_id: expedienteId }, data: { estado } });
  return { ...ev, estado };
}

async function autorizarSobreExpediente(actor: Actor, expedienteId: string, permiso: CodigoPermiso, modo: 'operar' | 'consultar' = 'operar') {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, permiso);
  const info = await contextoExpediente(prisma, expedienteId);
  autorizacion.exigirPermisoYAmbito(ctx, permiso, info.sucursalId, modo);
  return { ctx, empleadoId, ...info };
}

/** Carga un documento como NUEVA versión del requisito; las anteriores se conservan como historial. */
export async function cargarDocumento(actor: Actor, expedienteId: string, tipoDocumento: string, archivo: ArchivoEntrada | null) {
  const { ctx, exp, tipo, ctxReq } = await autorizarSobreExpediente(actor, expedienteId, PERMISOS.DOCUMENTO_CARGAR);
  if (!archivo) throw new ValidacionError('Selecciona el archivo a cargar.');
  const requisitos = requisitosAplicables(tipo, ctxReq).map((r) => r.tipo);
  if (!requisitos.includes(tipoDocumento) && tipoDocumento !== 'otro')
    throw new ValidacionError(`"${tipoDocumento}" no es un requisito de este expediente.`);
  if (exp.operaciones.some((o) => o.estado === 'Cerrada'))
    throw new ReglaNegocioError('EXPEDIENTE_CERRADO', 'El expediente pertenece a una operación cerrada.');
  const ruta = await guardarArchivo('documento', `expedientes/${exp.folio}`, archivo);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const d = await tx.documento.create({ data: { expediente_id: expedienteId, tipo: tipoDocumento, ruta, estado_revision: 'Pendiente' } });
    await recalcularEstadoExpediente(tx, expedienteId);
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'documento.cargar', entidad: 'Documento', registroId: d.documento_id,
      detalle: { expediente: exp.folio, tipo: tipoDocumento, archivo: archivo.nombre },
    });
    return d;
  });
}

async function revisar(actor: Actor, documentoId: string, decision: 'Aprobado' | 'Rechazado', motivo: string) {
  const permiso = decision === 'Aprobado' ? PERMISOS.DOCUMENTO_APROBAR : PERMISOS.DOCUMENTO_RECHAZAR;
  const doc = await prisma.documento.findUnique({ where: { documento_id: documentoId } });
  if (!doc) throw new NoEncontradoError('Documento');
  const { ctx, empleadoId, exp } = await autorizarSobreExpediente(actor, doc.expediente_id, permiso);
  if (decision === 'Rechazado') {
    const r = rechazoSchema.safeParse({ motivo });
    if (!r.success) throw new ValidacionError('El rechazo requiere motivo.', erroresZod(r.error));
  }
  const uow = new UnidadDeTrabajo();
  return uow.iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
    // Bloqueo de la fila del documento: dos revisores no pueden decidir a la vez.
    const filas = await tx.$queryRaw<{ estado_revision: string }[]>`
      SELECT estado_revision::text FROM documento WHERE documento_id = ${documentoId}::uuid FOR UPDATE`;
    if (filas[0]?.estado_revision !== 'Pendiente')
      throw new ReglaNegocioError('YA_REVISADO', `El documento ya fue ${filas[0]?.estado_revision.toLowerCase()}.`);
    const d = await tx.documento.update({
      where: { documento_id: documentoId },
      data: { estado_revision: decision, revisado_por: empleadoId, fecha_revision: new Date(), motivo: decision === 'Rechazado' ? motivo.trim() : motivo?.trim() ?? '' },
    });
    const estado = await recalcularEstadoExpediente(tx, doc.expediente_id);
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: decision === 'Aprobado' ? 'documento.aprobar' : 'documento.rechazar',
      entidad: 'Documento', registroId: documentoId,
      detalle: { expediente: exp.folio, tipo: doc.tipo, motivo: motivo || undefined, expedienteEstado: estado.estado },
    });
    const op = exp.operaciones[0];
    if (op) {
      despuesDelCommit(() =>
        notificaciones.avisarCambio({
          destinatarioUsuarioId: op.asesor_id,
          titulo: `Documento ${decision.toLowerCase()}`,
          mensaje: `${nombreRequisito(doc.tipo)} en ${exp.folio}${decision === 'Rechazado' ? `: ${motivo}` : ''}`,
          entidad: 'Documento', registroId: documentoId,
        }),
      );
    }
    return d;
  });
}

export const aprobarDocumento = (actor: Actor, documentoId: string) => revisar(actor, documentoId, 'Aprobado', '');
export const rechazarDocumento = (actor: Actor, documentoId: string, motivo: string) => revisar(actor, documentoId, 'Rechazado', motivo);

const TIPO_EXTERNO_POR_EVALUACION = { avaluo: 'valuador', credito: 'entidad_financiera', investigacion: 'investigadora' } as const;

export async function registrarEvaluacion(actor: Actor, expedienteId: string, input: unknown, evidencia: ArchivoEntrada | null) {
  const r = evaluacionSchema.safeParse(input);
  if (!r.success) throw new ValidacionError('Revisa la evaluación.', erroresZod(r.error));
  const v = r.data;
  const { ctx, empleadoId, exp } = await autorizarSobreExpediente(actor, expedienteId, PERMISOS.EVALUACION_REGISTRAR);
  if (!exp.seguimiento_id) throw new ValidacionError('Las evaluaciones externas se registran en expedientes de trámite comercial.');
  const externo = await prisma.participanteExterno.findUnique({ where: { externo_id: v.externo_id } });
  if (!externo || !externo.activo) throw new ValidacionError('El participante externo no existe o está inactivo.');
  if (externo.tipo !== TIPO_EXTERNO_POR_EVALUACION[v.tipo])
    throw new ValidacionError(`Una evaluación de tipo "${v.tipo}" debe registrarla un participante de tipo ${TIPO_EXTERNO_POR_EVALUACION[v.tipo].replace('_', ' ')}.`);
  if (!evidencia) throw new ValidacionError('Adjunta la evidencia de la evaluación.');
  const ruta = await guardarArchivo('documento', `expedientes/${exp.folio}/evaluaciones`, evidencia);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const e = await tx.evaluacionExterna.create({
      data: {
        expediente_id: expedienteId, externo_id: v.externo_id, tipo: v.tipo, referencia: v.referencia,
        fecha_solicitud: v.fecha_solicitud, fecha_resultado: v.fecha_resultado, resultado: v.resultado,
        valor_avaluo: v.valor_avaluo !== null ? new Prisma.Decimal(v.valor_avaluo.toFixed(2)) : null,
        moneda: v.valor_avaluo !== null ? v.moneda : null, evidencia: ruta, registrado_por: empleadoId,
      },
    });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'evaluacion.registrar', entidad: 'EvaluacionExterna', registroId: e.evaluacion_id,
      detalle: { expediente: exp.folio, tipo: v.tipo, externo: externo.nombre_razon_social, resultado: v.resultado },
    });
    return e;
  });
}
