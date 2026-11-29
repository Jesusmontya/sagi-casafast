import { Prisma, Tx, prisma } from '@/infrastructure/database/prisma';
import { UnidadDeTrabajo } from '@/infrastructure/database/unidad-de-trabajo';
import { registrarAuditoria } from '@/infrastructure/repositories/auditoria.repository';
import { bloquearInmueble, bloquearOperacion } from '@/infrastructure/repositories/bloqueos';
import { guardarArchivo } from '@/infrastructure/storage/storage.service';
import { notificaciones } from '@/infrastructure/notifications/notificacion.service';
import { autorizacion, Actor } from '../services/autorizacion.service';
import { PERMISOS } from '@/domain/enums';
import { NoEncontradoError, ReglaNegocioError, ValidacionError } from '@/domain/errors';
import { motivosNoCerrable, SnapshotCierre } from '@/domain/rules/cierre';
import { DISPONIBILIDAD_LABEL } from '@/domain/entities/labels';
import { avanceArrendamientoSchema, avanceVentaSchema, erroresZod } from '@/lib/validations/schemas';
import { recalcularEstadoExpediente } from './expediente';

export interface ArchivoEntrada { nombre: string; contenido: Buffer }

async function operacionAutorizada(actor: Actor, operacionId: string, permiso: (typeof PERMISOS)[keyof typeof PERMISOS]) {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, permiso);
  const op = await prisma.operacion.findUnique({ where: { operacion_id: operacionId }, include: { partes: true } });
  if (!op) throw new NoEncontradoError('Operación');
  autorizacion.exigirPermisoYAmbito(ctx, permiso, op.sucursal_id, 'operar');
  if (op.estado !== 'EnProceso') throw new ReglaNegocioError('OPERACION_NO_EDITABLE', `La operación está ${op.estado === 'Cerrada' ? 'cerrada' : 'cancelada'}.`);
  return { ctx, empleadoId, op };
}

async function asegurarParte(tx: Tx, operacionId: string, clienteId: string | null, papel: 'vendedor' | 'arrendador' | 'aval') {
  if (!clienteId) {
    if (papel === 'aval') await tx.operacionParte.deleteMany({ where: { operacion_id: operacionId, papel: 'aval' } });
    return;
  }
  if (!(await tx.cliente.findUnique({ where: { usuario_id: clienteId } }))) throw new ValidacionError(`El ${papel} indicado no es un cliente registrado.`);
  if (papel === 'aval') await tx.operacionParte.deleteMany({ where: { operacion_id: operacionId, papel: 'aval' } });
  await tx.operacionParte.upsert({
    where: { operacion_id_cliente_id_papel: { operacion_id: operacionId, cliente_id: clienteId, papel } },
    create: { operacion_id: operacionId, cliente_id: clienteId, papel }, update: {},
  });
}

/** Guardar avance de una venta: modalidad de pago, notario, escritura y evidencias (sin cerrar). */
export async function guardarAvanceVenta(
  actor: Actor, operacionId: string, input: unknown,
  archivos: { evidenciaPago?: ArchivoEntrada | null; constancia?: ArchivoEntrada | null } = {},
) {
  const r = avanceVentaSchema.safeParse(input);
  if (!r.success) throw new ValidacionError('Revisa los datos de la venta.', erroresZod(r.error));
  const v = r.data;
  const { ctx, op } = await operacionAutorizada(actor, operacionId, PERMISOS.OPERACION_EDITAR);
  if (op.tipo !== 'Venta') throw new ValidacionError('La operación no es una venta.');
  if (v.notario_id) {
    const n = await prisma.notario.findUnique({ where: { externo_id: v.notario_id }, include: { participante: true } });
    if (!n || !n.participante.activo) throw new ValidacionError('El notario no existe o está inactivo.');
  }
  const evidenciaPago = archivos.evidenciaPago ? await guardarArchivo('documento', `operaciones/${op.folio}`, archivos.evidenciaPago) : undefined;
  const constancia = archivos.constancia ? await guardarArchivo('documento', `operaciones/${op.folio}/notarial`, archivos.constancia) : undefined;

  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await bloquearOperacion(tx, operacionId);
    await tx.operacion.update({ where: { operacion_id: operacionId }, data: { monto: new Prisma.Decimal(v.monto.toFixed(2)) } });
    await asegurarParte(tx, operacionId, v.vendedor_id, 'vendedor');
    await tx.venta.upsert({
      where: { operacion_id: operacionId },
      create: { operacion_id: operacionId, modalidad_pago: v.modalidad_pago, evidencia_pago: evidenciaPago ?? '' },
      update: { modalidad_pago: v.modalidad_pago, ...(evidenciaPago ? { evidencia_pago: evidenciaPago } : {}) },
    });
    const prev = await tx.formalizacionNotarial.findUnique({ where: { venta_id: operacionId } });
    if (v.notario_id && v.fecha_formalizacion) {
      const data = { notario_id: v.notario_id, referencia_escritura: v.referencia_escritura, fecha: v.fecha_formalizacion, evidencia: constancia ?? prev?.evidencia ?? '' };
      await tx.formalizacionNotarial.upsert({ where: { venta_id: operacionId }, create: { venta_id: operacionId, ...data }, update: data });
    } else if (constancia || v.notario_id || v.referencia_escritura) {
      if (!prev) throw new ValidacionError('Para registrar la formalización indica notario y fecha de firma.');
      await tx.formalizacionNotarial.update({
        where: { venta_id: operacionId },
        data: { ...(v.notario_id ? { notario_id: v.notario_id } : {}), referencia_escritura: v.referencia_escritura || prev.referencia_escritura, ...(constancia ? { evidencia: constancia } : {}) },
      });
    }
    if (op.expediente_id) await recalcularEstadoExpediente(tx, op.expediente_id);
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'operacion.avance', entidad: 'Operacion', registroId: operacionId,
      detalle: { folio: op.folio, modalidad_pago: v.modalidad_pago, notario: v.notario_id, escritura: v.referencia_escritura || undefined },
    });
  });
}

/** Guardar avance de arrendamiento: aceptaciones, fechas, importes, aval, contrato y evidencia de pago inicial. */
export async function guardarAvanceArrendamiento(
  actor: Actor, operacionId: string, input: unknown,
  archivos: { evidenciaPago?: ArchivoEntrada | null; contrato?: ArchivoEntrada | null } = {},
) {
  const r = avanceArrendamientoSchema.safeParse(input);
  if (!r.success) throw new ValidacionError('Revisa los datos del arrendamiento.', erroresZod(r.error));
  const v = r.data;
  const { ctx, op } = await operacionAutorizada(actor, operacionId, PERMISOS.OPERACION_EDITAR);
  if (op.tipo !== 'Arrendamiento') throw new ValidacionError('La operación no es un arrendamiento.');
  if (v.aval_id && op.partes.some((p) => p.cliente_id === v.aval_id && p.papel !== 'aval'))
    throw new ValidacionError('El aval no puede ser otra parte de la operación.');
  const evidenciaPago = archivos.evidenciaPago ? await guardarArchivo('documento', `operaciones/${op.folio}`, archivos.evidenciaPago) : undefined;
  const contratoRuta = archivos.contrato ? await guardarArchivo('documento', `operaciones/${op.folio}/contrato`, archivos.contrato) : undefined;

  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await bloquearOperacion(tx, operacionId);
    await tx.operacion.update({ where: { operacion_id: operacionId }, data: { monto: new Prisma.Decimal(v.monto.toFixed(2)) } });
    await asegurarParte(tx, operacionId, v.arrendador_id, 'arrendador');
    await asegurarParte(tx, operacionId, v.aval_id, 'aval');
    const data = {
      inicio: v.inicio, fin: v.fin,
      renta_mensual: new Prisma.Decimal(v.renta_mensual.toFixed(2)), deposito: new Prisma.Decimal(v.deposito.toFixed(2)),
      mantenimiento: new Prisma.Decimal(v.mantenimiento.toFixed(2)),
      aceptacion_propietario: v.aceptacion_propietario, aceptacion_arrendatario: v.aceptacion_arrendatario,
      ...(evidenciaPago ? { evidencia_pago: evidenciaPago } : {}),
    };
    await tx.arrendamiento.upsert({ where: { operacion_id: operacionId }, create: { operacion_id: operacionId, ...data }, update: data });
    const prev = await tx.contrato.findUnique({ where: { operacion_id: operacionId } });
    const evidencia = contratoRuta ?? prev?.evidencia ?? '';
    const firmado = !!v.fecha_firma_contrato && !!evidencia;
    const cdata = { tipo: 'Arrendamiento', fecha_firma: v.fecha_firma_contrato, evidencia, estado: firmado ? ('Firmado' as const) : ('Borrador' as const) };
    await tx.contrato.upsert({ where: { operacion_id: operacionId }, create: { operacion_id: operacionId, ...cdata }, update: cdata });
    if (op.expediente_id) await recalcularEstadoExpediente(tx, op.expediente_id);
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'operacion.avance', entidad: 'Operacion', registroId: operacionId,
      detalle: { folio: op.folio, contrato: cdata.estado, aval: !!v.aval_id },
    });
  });
}

export interface ResultadoCierre {
  operacionId: string;
  folio: string;
  estado: 'Cerrada';
  fecha_cierre: Date;
  repetido: boolean;
}

/** Carga, dentro de la transacción y tras los bloqueos, todo lo necesario para validar el cierre. */
async function snapshotCierre(tx: Tx, operacionId: string, disponibilidad: string): Promise<SnapshotCierre> {
  const op = await tx.operacion.findUniqueOrThrow({
    where: { operacion_id: operacionId },
    include: {
      solicitudes: true, partes: true, contrato: true, arrendamiento: true,
      venta: { include: { formalizacion: true } },
      expediente: {
        include: {
          documentos: true,
          evaluaciones: { include: { externo: true } },
          seguimiento: { include: { solicitud: true } },
        },
      },
    },
  });
  const solicitudes = op.solicitudes.map((s) => s.solicitud_id);
  const apartado = await tx.apartado.findFirst({ where: { inmueble_id: op.inmueble_id, estado: 'Vigente' } });
  const exp = op.expediente;
  const pertenece = !!exp?.seguimiento &&
    solicitudes.includes(exp.seguimiento.solicitud_id) &&
    exp.seguimiento.solicitud.inmueble_id === op.inmueble_id;
  return {
    tipo: op.tipo,
    estadoOperacion: op.estado,
    disponibilidad,
    solicitudesOperacion: solicitudes,
    apartadoVigente: apartado ? { solicitud_id: apartado.solicitud_id, vencimiento: apartado.vencimiento } : null,
    expediente: exp ? { pertenece, documentos: exp.documentos } : null,
    partes: op.partes,
    evaluaciones: (exp?.evaluaciones ?? []).map((e) => ({
      tipo: e.tipo, resultado: e.resultado, valor_avaluo: e.valor_avaluo ? Number(e.valor_avaluo) : null, externoActivo: e.externo.activo,
    })),
    venta: op.venta ? {
      modalidad_pago: op.venta.modalidad_pago, evidencia_pago: op.venta.evidencia_pago,
      formalizacion: op.venta.formalizacion ? {
        notario: !!op.venta.formalizacion.notario_id, referencia_escritura: op.venta.formalizacion.referencia_escritura,
        fecha: op.venta.formalizacion.fecha, evidencia: op.venta.formalizacion.evidencia,
      } : null,
    } : null,
    arrendamiento: op.arrendamiento ? {
      inicio: op.arrendamiento.inicio, fin: op.arrendamiento.fin,
      aceptacion_propietario: op.arrendamiento.aceptacion_propietario, aceptacion_arrendatario: op.arrendamiento.aceptacion_arrendatario,
      evidencia_pago: op.arrendamiento.evidencia_pago,
    } : null,
    contrato: op.contrato ? { estado: op.contrato.estado, fecha_firma: op.contrato.fecha_firma, evidencia: op.contrato.evidencia } : null,
  };
}

/** Verificación sin escritura para mostrar en pantalla qué falta (no sustituye a la validación del cierre). */
export async function verificarCierre(actor: Actor, operacionId: string) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.OPERACION_CONSULTAR);
  const op = await prisma.operacion.findUnique({ where: { operacion_id: operacionId }, include: { inmueble: true } });
  if (!op) throw new NoEncontradoError('Operación');
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.OPERACION_CONSULTAR, op.sucursal_id, 'consultar');
  if (op.estado === 'Cerrada') return [];
  return motivosNoCerrable(await snapshotCierre(prisma as unknown as Tx, operacionId, op.inmueble.disponibilidad));
}

/** Seguimiento.cerrarPorOperacion(): cierra solicitudes y seguimientos vinculados a la operación. */
async function cerrarSeguimientosPorOperacion(tx: Tx, operacionId: string, fecha: Date) {
  const vinculadas = await tx.operacionSolicitud.findMany({ where: { operacion_id: operacionId } });
  const ids = vinculadas.map((v) => v.solicitud_id);
  await tx.solicitud.updateMany({ where: { solicitud_id: { in: ids } }, data: { estado: 'Cerrada' } });
  await tx.seguimiento.updateMany({ where: { solicitud_id: { in: ids }, estado: 'Abierto' }, data: { estado: 'Cerrado', fecha_cierre: fecha } });
  return ids.length;
}

/**
 * Cierre transaccional (regla 7.7). Recibe la clave de idempotencia de la operación:
 * si ya fue cerrada devuelve el resultado original sin repetir efectos.
 */
export async function cerrarOperacion(actor: Actor, claveIdempotencia: string): Promise<ResultadoCierre> {
  if (!claveIdempotencia || claveIdempotencia.length < 8) throw new ValidacionError('Clave de idempotencia inválida.');
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.OPERACION_CERRAR);

  // 1–2. Verificar clave; si ya se procesó, devolver el resultado original.
  const op0 = await prisma.operacion.findUnique({ where: { clave_idempotencia: claveIdempotencia } });
  if (!op0) throw new NoEncontradoError('Operación');
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.OPERACION_CERRAR, op0.sucursal_id, 'operar');
  if (op0.estado === 'Cerrada')
    return { operacionId: op0.operacion_id, folio: op0.folio, estado: 'Cerrada', fecha_cierre: op0.fecha_cierre!, repetido: true };

  const uow = new UnidadDeTrabajo();
  // 3. Transacción
  return uow.iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
    // 4. Bloquear inmueble (y la operación, para serializar cierres repetidos concurrentes)
    const inm = await bloquearInmueble(tx, op0.inmueble_id);
    await bloquearOperacion(tx, op0.operacion_id);
    const op = await tx.operacion.findUniqueOrThrow({ where: { operacion_id: op0.operacion_id } });
    if (op.estado === 'Cerrada') // otra petición con la misma clave cerró mientras esperábamos el bloqueo
      return { operacionId: op.operacion_id, folio: op.folio, estado: 'Cerrada' as const, fecha_cierre: op.fecha_cierre!, repetido: true };

    // 5–12. Disponibilidad, apartado, expediente, documentos, participantes, evaluaciones, contrato/formalización
    const motivos = motivosNoCerrable(await snapshotCierre(tx, op.operacion_id, inm.disponibilidad));
    if (motivos.length)
      throw new ReglaNegocioError('CIERRE_RECHAZADO', `No se puede cerrar ${op.folio}: faltan ${motivos.length} requisito(s).`, motivos);

    const ahora = new Date();
    // 13. Operación cerrada
    await tx.operacion.update({ where: { operacion_id: op.operacion_id }, data: { estado: 'Cerrada', fecha_cierre: ahora } });
    // 14. Inmueble vendido / rentado
    const final = op.tipo === 'Venta' ? 'Vendida' : 'Rentada';
    await tx.inmueble.update({ where: { inmueble_id: op.inmueble_id }, data: { disponibilidad: final } });
    // 15. Retirar publicaciones activas
    const retiradas = await tx.publicacion.updateMany({ where: { inmueble_id: op.inmueble_id, estado: 'Activa' }, data: { estado: 'Retirada', fecha_fin: ahora } });
    // 16. Apartado consumido
    const consumido = await tx.apartado.updateMany({ where: { inmueble_id: op.inmueble_id, estado: 'Vigente' }, data: { estado: 'Consumido' } });
    // 17. Seguimiento.cerrarPorOperacion()
    const cerrados = await cerrarSeguimientosPorOperacion(tx, op.operacion_id, ahora);
    if (op.expediente_id) await tx.expediente.update({ where: { expediente_id: op.expediente_id }, data: { estado: 'Completo' } });
    // 18. Auditoría
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'operacion.cerrar', entidad: 'Operacion', registroId: op.operacion_id,
      detalle: {
        folio: op.folio, tipo: op.tipo, monto: op.monto.toString(), moneda: op.moneda,
        inmueble: `${DISPONIBILIDAD_LABEL[inm.disponibilidad]} → ${final}`,
        publicacionesRetiradas: retiradas.count, apartadoConsumido: consumido.count > 0, seguimientosCerrados: cerrados,
      },
    });
    // 20. Notificar después del commit (19)
    despuesDelCommit(() =>
      notificaciones.avisarCambio({
        destinatarioUsuarioId: op.asesor_id, titulo: 'Operación cerrada',
        mensaje: `${op.folio} (${op.tipo}) se cerró correctamente.`, entidad: 'Operacion', registroId: op.operacion_id,
      }),
    );
    return { operacionId: op.operacion_id, folio: op.folio, estado: 'Cerrada' as const, fecha_cierre: ahora, repetido: false };
  });
}
