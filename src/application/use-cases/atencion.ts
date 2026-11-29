import { Prisma, Tx, prisma } from '@/infrastructure/database/prisma';
import { UnidadDeTrabajo } from '@/infrastructure/database/unidad-de-trabajo';
import { registrarAuditoria } from '@/infrastructure/repositories/auditoria.repository';
import { bloquearInmueble, siguienteFolio } from '@/infrastructure/repositories/bloqueos';
import { notificaciones } from '@/infrastructure/notifications/notificacion.service';
import { autorizacion, Actor } from '../services/autorizacion.service';
import { PERMISOS, PROPOSITO_ALERTAS } from '@/domain/enums';
import { AutorizacionError, NoEncontradoError, ReglaNegocioError, ValidacionError } from '@/domain/errors';
import { validarFechasApartado } from '@/domain/rules/apartado';
import { consentimientoVigente } from '@/domain/rules/alertas';
import { esVigente } from '@/domain/rules/propietarios';
import { DISPONIBILIDAD_LABEL } from '@/domain/entities/labels';
import {
  apartadoSchema, cancelarApartadoSchema, consentimientoSchema, criteriosSchema, erroresZod,
  iniciarOperacionSchema, interaccionSchema, solicitudSchema,
} from '@/lib/validations/schemas';
import { clienteDesdeEntrada } from './captacion';
import { z } from 'zod';

/** Usuario técnico para acciones de procesos automáticos (auditoría requiere usuario). */
export const USUARIO_SISTEMA_ID = '00000000-0000-4000-8000-000000000001';

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new ValidacionError('Revisa los datos capturados.', erroresZod(r.error));
  return r.data;
}

async function solicitudAutorizada(actor: Actor, solicitudId: string, permiso: (typeof PERMISOS)[keyof typeof PERMISOS], modo: 'operar' | 'consultar' = 'operar') {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, permiso);
  const sol = await prisma.solicitud.findUnique({
    where: { solicitud_id: solicitudId },
    include: { seguimiento: true, inmueble: true },
  });
  if (!sol) throw new NoEncontradoError('Solicitud');
  autorizacion.exigirPermisoYAmbito(ctx, permiso, sol.sucursal_id, modo);
  return { ctx, empleadoId, sol };
}

// ───────────── Solicitudes ─────────────

export async function crearSolicitud(actor: Actor, input: unknown) {
  const v = parse(solicitudSchema, input);
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, PERMISOS.SOLICITUD_CREAR);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.SOLICITUD_CREAR, v.sucursal_id, 'operar');
  if (v.inmueble_id) {
    const inm = await prisma.inmueble.findUnique({ where: { inmueble_id: v.inmueble_id } });
    if (!inm) throw new ValidacionError('El inmueble indicado no existe.');
    if (inm.sucursal_id !== v.sucursal_id) throw new ValidacionError('El inmueble pertenece a otra sucursal.');
  }
  if ((v.tipo === 'venta' || v.tipo === 'ofrecer_renta') && !v.inmueble_id)
    throw new ValidacionError('Una solicitud de captación debe vincular el inmueble a comercializar.');
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const clienteId = v.cliente_id ?? (await clienteDesdeEntrada(tx, { ...v.nuevo!, correo: v.nuevo!.correo || undefined, referencia_identificacion: v.nuevo!.referencia_identificacion || 'Pendiente' }));
    if (v.cliente_id && !(await tx.cliente.findUnique({ where: { usuario_id: v.cliente_id } }))) throw new ValidacionError('El cliente no existe.');
    const folio = await siguienteFolio(tx, 'solicitud', 'SOL');
    const sol = await tx.solicitud.create({
      data: {
        folio, cliente_id: clienteId, inmueble_id: v.inmueble_id, sucursal_id: v.sucursal_id, tipo: v.tipo,
        criterios_json: v.criterios as Prisma.InputJsonValue, estado: 'Activa',
        seguimiento: { create: { asesor_id: empleadoId, estado: 'Abierto' } },
      },
    });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'solicitud.crear', entidad: 'Solicitud', registroId: sol.solicitud_id, detalle: { folio, tipo: v.tipo } });
    return sol;
  });
}

/** Registra una interacción; si es "Visita al inmueble" crea además la Visita vinculada al inmueble. */
export async function registrarInteraccion(actor: Actor, solicitudId: string, input: unknown) {
  const v = parse(interaccionSchema, input);
  const { ctx, empleadoId, sol } = await solicitudAutorizada(actor, solicitudId, PERMISOS.SOLICITUD_ATENDER);
  if (!sol.seguimiento) throw new ReglaNegocioError('SIN_SEGUIMIENTO', 'La solicitud no tiene seguimiento abierto.');
  if (sol.seguimiento.estado !== 'Abierto') throw new ReglaNegocioError('SEGUIMIENTO_CERRADO', 'El seguimiento está cerrado.');
  const esVisita = v.tipo === 'Visita al inmueble';
  const inmuebleVisita = v.inmueble_id ?? sol.inmueble_id;
  if (esVisita && !inmuebleVisita) throw new ValidacionError('Para registrar una visita selecciona el inmueble a visitar.');
  if (esVisita) {
    const inm = await prisma.inmueble.findUnique({ where: { inmueble_id: inmuebleVisita! } });
    if (!inm) throw new ValidacionError('El inmueble de la visita no existe.');
    if (['Vendida', 'Rentada'].includes(inm.disponibilidad)) throw new ReglaNegocioError('INMUEBLE_NO_DISPONIBLE', `El inmueble está ${DISPONIBILIDAD_LABEL[inm.disponibilidad].toLowerCase()}.`);
  }
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const i = await tx.interaccion.create({
      data: {
        seguimiento_id: sol.seguimiento!.seguimiento_id, empleado_id: empleadoId, tipo: v.tipo, fecha: v.fecha,
        descripcion: v.descripcion, proxima_accion: v.proxima_accion, proxima_fecha: v.proxima_fecha,
      },
    });
    let visitaId: string | null = null;
    if (esVisita) {
      const vis = await tx.visita.create({ data: { interaccion_id: i.interaccion_id, inmueble_id: inmuebleVisita!, fecha_programada: v.fecha, estado: 'Programada' } });
      visitaId = vis.visita_id;
    }
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: esVisita ? 'visita.programar' : 'interaccion.registrar',
      entidad: esVisita ? 'Visita' : 'Interaccion', registroId: visitaId ?? i.interaccion_id,
      detalle: { solicitud: sol.folio, tipo: v.tipo, responsable: empleadoId },
    });
    return { interaccion: i, visitaId };
  });
}

export async function registrarResultadoVisita(actor: Actor, visitaId: string, estado: 'Realizada' | 'Cancelada', resultado: string) {
  const vis = await prisma.visita.findUnique({ where: { visita_id: visitaId }, include: { interaccion: { include: { seguimiento: true } } } });
  if (!vis) throw new NoEncontradoError('Visita');
  const { ctx } = await solicitudAutorizada(actor, vis.interaccion.seguimiento.solicitud_id, PERMISOS.SOLICITUD_ATENDER);
  if (vis.estado !== 'Programada') throw new ReglaNegocioError('VISITA_CERRADA', 'La visita ya fue registrada.');
  if (resultado.trim().length < 3) throw new ValidacionError('Describe el resultado de la visita.');
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await tx.visita.update({
      where: { visita_id: visitaId },
      data: { estado, resultado: resultado.trim(), fecha_realizada: estado === 'Realizada' ? new Date() : null },
    });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: `visita.${estado.toLowerCase()}`, entidad: 'Visita', registroId: visitaId, detalle: { resultado } });
  });
}

// ───────────── Apartados (regla 7.3) ─────────────

export async function apartarInmueble(actor: Actor, solicitudId: string, input: unknown) {
  const v = parse(apartadoSchema, input);
  // 1–2. Sesión y permiso con ámbito de la sucursal de la solicitud
  const { ctx, empleadoId, sol } = await solicitudAutorizada(actor, solicitudId, PERMISOS.APARTADO_CREAR);
  // 3. Inmueble concreto vinculado (nunca desde una búsqueda abierta)
  if (!sol.inmueble_id) throw new ReglaNegocioError('SIN_INMUEBLE', 'La solicitud no tiene un inmueble concreto vinculado; no se puede apartar desde una búsqueda.');
  if (sol.tipo !== 'compra' && sol.tipo !== 'rentar') throw new ReglaNegocioError('TIPO_INVALIDO', 'Sólo se aparta desde solicitudes de compra o renta.');
  if (sol.estado === 'Cerrada' || sol.estado === 'Cancelada') throw new ReglaNegocioError('SOLICITUD_CERRADA', 'La solicitud ya no está activa.');
  const motivosFechas = validarFechasApartado(v.inicio, v.vencimiento);
  if (motivosFechas.length) throw new ValidacionError('Fechas de apartado inválidas.', motivosFechas);
  const inmuebleId = sol.inmueble_id;

  const uow = new UnidadDeTrabajo();
  // 4. Transacción
  return uow.iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
    // 5. SELECT … FOR UPDATE
    const inm = await bloquearInmueble(tx, inmuebleId);
    // 6. Disponible
    if (inm.disponibilidad !== 'Disponible')
      throw new ReglaNegocioError('NO_DISPONIBLE', `El inmueble no está disponible (estado: ${DISPONIBILIDAD_LABEL[inm.disponibilidad]}).`);
    const activa = await tx.publicacion.findFirst({ where: { inmueble_id: inmuebleId, estado: 'Activa' } });
    if (!activa) throw new ReglaNegocioError('SIN_PUBLICACION', 'El inmueble no tiene publicación activa.');
    // 7. Sin otro apartado vigente (además del índice único parcial)
    const otro = await tx.apartado.findFirst({ where: { inmueble_id: inmuebleId, estado: 'Vigente' } });
    if (otro) throw new ReglaNegocioError('APARTADO_DUPLICADO', 'El inmueble ya tiene un apartado vigente.');
    // 8–9.
    const folio = await siguienteFolio(tx, 'apartado', 'AP');
    const ap = await tx.apartado.create({
      data: { folio, inmueble_id: inmuebleId, solicitud_id: solicitudId, creado_por: empleadoId, inicio: v.inicio, vencimiento: v.vencimiento, estado: 'Vigente' },
    });
    await tx.inmueble.update({ where: { inmueble_id: inmuebleId }, data: { disponibilidad: 'Apartado' } });
    // 10. Auditoría dentro de la transacción
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'apartado.crear', entidad: 'Apartado', registroId: ap.apartado_id,
      detalle: { folio, solicitud: sol.folio, inmueble: sol.inmueble?.clave, vencimiento: v.vencimiento.toISOString() },
    });
    // 12. Notificación tras el commit (11)
    despuesDelCommit(() =>
      notificaciones.avisarCambio({
        destinatarioUsuarioId: sol.seguimiento?.asesor_id ?? ctx.usuarioId, titulo: 'Inmueble apartado',
        mensaje: `${sol.inmueble?.clave} apartado (${folio}) para ${sol.folio} hasta ${v.vencimiento.toLocaleDateString('es-MX')}`,
        entidad: 'Apartado', registroId: ap.apartado_id, href: `/clientes?s=${sol.solicitud_id}`,
      }),
    );
    return ap;
  });
}

/** Libera el inmueble si sigue "Apartado" y no hay otra restricción (otro apartado vigente u operación cerrada). */
async function liberarSiCorresponde(tx: Tx, inmuebleId: string) {
  const inm = await bloquearInmueble(tx, inmuebleId);
  if (inm.disponibilidad !== 'Apartado') return false;
  const otro = await tx.apartado.count({ where: { inmueble_id: inmuebleId, estado: 'Vigente' } });
  const cerrada = await tx.operacion.count({ where: { inmueble_id: inmuebleId, estado: 'Cerrada' } });
  if (otro > 0 || cerrada > 0) return false;
  await tx.inmueble.update({ where: { inmueble_id: inmuebleId }, data: { disponibilidad: 'Disponible' } });
  return true;
}

export async function cancelarApartado(actor: Actor, apartadoId: string, motivo: string) {
  const m = parse(cancelarApartadoSchema, { motivo });
  const ap0 = await prisma.apartado.findUnique({ where: { apartado_id: apartadoId } });
  if (!ap0) throw new NoEncontradoError('Apartado');
  const { ctx, sol } = await solicitudAutorizada(actor, ap0.solicitud_id, PERMISOS.APARTADO_CANCELAR);
  const uow = new UnidadDeTrabajo();
  return uow.iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
    await bloquearInmueble(tx, ap0.inmueble_id);
    const ap = await tx.apartado.findUniqueOrThrow({ where: { apartado_id: apartadoId } });
    if (ap.estado !== 'Vigente') throw new ReglaNegocioError('APARTADO_NO_VIGENTE', `El apartado está ${ap.estado.toLowerCase()}.`);
    const cerrada = await tx.operacionSolicitud.count({ where: { solicitud_id: ap.solicitud_id, operacion: { estado: 'Cerrada', inmueble_id: ap.inmueble_id } } });
    if (cerrada > 0) throw new ReglaNegocioError('OPERACION_CERRADA', 'No se puede cancelar un apartado asociado a una operación cerrada.');
    await tx.apartado.update({ where: { apartado_id: apartadoId }, data: { estado: 'Cancelado', motivo_cancelacion: m.motivo } });
    const liberado = await liberarSiCorresponde(tx, ap.inmueble_id);
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'apartado.cancelar', entidad: 'Apartado', registroId: apartadoId,
      detalle: { folio: ap.folio, motivo: m.motivo, inmuebleLiberado: liberado },
    });
    despuesDelCommit(() =>
      notificaciones.avisarCambio({
        destinatarioUsuarioId: sol.seguimiento?.asesor_id ?? ctx.usuarioId, titulo: 'Apartado cancelado',
        mensaje: `${ap.folio}: ${m.motivo}`, entidad: 'Apartado', registroId: apartadoId, href: `/clientes?s=${sol.solicitud_id}`,
      }),
    );
  });
}

/**
 * Proceso automático (regla 7.4). Idempotente: sólo toma apartados aún "Vigente" con vencimiento pasado,
 * los bloquea con FOR UPDATE SKIP LOCKED (dos ejecuciones simultáneas no procesan el mismo) y los marca "Vencido".
 */
export async function vencerApartados(ahora = new Date()) {
  const candidatos = await prisma.apartado.findMany({
    where: { estado: 'Vigente', vencimiento: { lte: ahora } },
    select: { apartado_id: true },
  });
  const procesados: string[] = [];
  for (const { apartado_id } of candidatos) {
    try {
      const r = await new UnidadDeTrabajo().iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
        const filas = await tx.$queryRaw<{ apartado_id: string }[]>`
          SELECT apartado_id::text FROM apartado
          WHERE apartado_id = ${apartado_id}::uuid AND estado = 'Vigente' AND vencimiento <= ${ahora}
          FOR UPDATE SKIP LOCKED`;
        if (filas.length === 0) return null; // ya procesado por otra ejecución
        const ap = await tx.apartado.update({
          where: { apartado_id }, data: { estado: 'Vencido' },
          include: { solicitud: { include: { seguimiento: true } }, inmueble: true },
        });
        const liberado = await liberarSiCorresponde(tx, ap.inmueble_id);
        await registrarAuditoria(tx, {
          usuarioId: USUARIO_SISTEMA_ID, accion: 'apartado.vencer', entidad: 'Apartado', registroId: apartado_id,
          detalle: { folio: ap.folio, inmueble: ap.inmueble.clave, inmuebleLiberado: liberado },
        });
        const asesor = ap.solicitud.seguimiento?.asesor_id ?? ap.creado_por;
        despuesDelCommit(() =>
          notificaciones.avisarVencimiento({
            destinatarioUsuarioId: asesor, titulo: 'Apartado vencido',
            mensaje: `${ap.folio} sobre ${ap.inmueble.clave} venció${liberado ? '; el inmueble vuelve a estar disponible' : ''}.`,
            entidad: 'Apartado', registroId: apartado_id,
          }),
        );
        return apartado_id;
      });
      if (r) procesados.push(r);
    } catch (e) {
      console.error('[vencerApartados] error en', apartado_id, e);
    }
  }
  return procesados;
}

// ───────────── Consentimientos y alertas ─────────────

async function autorizarCliente(actor: Actor, clienteId: string) {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, PERMISOS.ALERTA_GESTIONAR);
  const cli = await prisma.cliente.findUnique({ where: { usuario_id: clienteId }, include: { solicitudes: true } });
  if (!cli) throw new NoEncontradoError('Cliente');
  const sucursales = new Set(cli.solicitudes.map((s) => s.sucursal_id));
  if (sucursales.size && ![...sucursales].some((s) => autorizacion.puedeOperar(ctx, s)))
    throw new AutorizacionError('El cliente pertenece a una sucursal fuera de tu alcance.', 'FUERA_DE_AMBITO');
  return { ctx, empleadoId, cli };
}

export async function registrarConsentimiento(actor: Actor, clienteId: string, input: unknown) {
  const v = parse(consentimientoSchema, input);
  const { ctx } = await autorizarCliente(actor, clienteId);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const c = await tx.consentimiento.create({ data: { cliente_id: clienteId, proposito: PROPOSITO_ALERTAS, version_aviso: v.version_aviso, aceptado: v.aceptado, medio: v.medio } });
    // Revocar el consentimiento desactiva las alertas que dependían de él.
    if (!v.aceptado) await tx.alertaBusqueda.updateMany({ where: { cliente_id: clienteId, activa: true }, data: { activa: false } });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: v.aceptado ? 'consentimiento.aceptar' : 'consentimiento.revocar',
      entidad: 'Consentimiento', registroId: c.consentimiento_id, detalle: { version: v.version_aviso, medio: v.medio },
    });
    return c;
  });
}

/** Sólo crea AlertaBusqueda con un consentimiento aceptado, vigente y del propósito "alertas_busqueda". */
export async function crearAlerta(actor: Actor, clienteId: string, criterios: unknown) {
  const c = parse(criteriosSchema, criterios);
  if (!c.colonia && !c.tipo && !c.modalidad && c.precioMax === undefined && !c.recamarasMin)
    throw new ValidacionError('Define al menos un criterio para la alerta.');
  const { ctx, cli } = await autorizarCliente(actor, clienteId);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const consentimientos = await tx.consentimiento.findMany({ where: { cliente_id: cli.usuario_id } });
    const vigente = consentimientoVigente(consentimientos, PROPOSITO_ALERTAS);
    if (!vigente) throw new ReglaNegocioError('SIN_CONSENTIMIENTO', 'El cliente no tiene un consentimiento vigente para recibir alertas de búsqueda.');
    const a = await tx.alertaBusqueda.create({ data: { cliente_id: clienteId, criterios_json: c as Prisma.InputJsonValue, consentimiento_id: vigente.consentimiento_id, activa: true } });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'alerta.crear', entidad: 'AlertaBusqueda', registroId: a.alerta_id, detalle: c as Record<string, unknown> });
    return a;
  });
}

export async function cambiarEstadoAlerta(actor: Actor, alertaId: string, activa: boolean) {
  const a = await prisma.alertaBusqueda.findUnique({ where: { alerta_id: alertaId } });
  if (!a) throw new NoEncontradoError('Alerta');
  const { ctx } = await autorizarCliente(actor, a.cliente_id);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    let consentimiento_id = a.consentimiento_id;
    if (activa) {
      const vigente = consentimientoVigente(await tx.consentimiento.findMany({ where: { cliente_id: a.cliente_id } }), PROPOSITO_ALERTAS);
      if (!vigente) throw new ReglaNegocioError('SIN_CONSENTIMIENTO', 'No se puede activar: el cliente no tiene consentimiento vigente.');
      consentimiento_id = vigente.consentimiento_id;
    }
    await tx.alertaBusqueda.update({ where: { alerta_id: alertaId }, data: { activa, consentimiento_id } });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: activa ? 'alerta.activar' : 'alerta.desactivar', entidad: 'AlertaBusqueda', registroId: alertaId, detalle: '' });
  });
}

// ───────────── Iniciar operación ─────────────

/** Crea la operación "En proceso" desde una solicitud de compra/renta. Idempotente por clave. */
export async function iniciarOperacion(actor: Actor, input: unknown) {
  const v = parse(iniciarOperacionSchema, input);
  const previa = await prisma.operacion.findUnique({ where: { clave_idempotencia: v.clave_idempotencia } });
  if (previa) return previa;
  const { ctx, empleadoId, sol } = await solicitudAutorizada(actor, v.solicitud_id, PERMISOS.OPERACION_CREAR);
  if (!sol.inmueble_id) throw new ReglaNegocioError('SIN_INMUEBLE', 'La solicitud no tiene inmueble vinculado.');
  if (sol.tipo !== 'compra' && sol.tipo !== 'rentar') throw new ReglaNegocioError('TIPO_INVALIDO', 'Las operaciones se inician desde solicitudes de compra o renta.');
  if (!sol.seguimiento) throw new ReglaNegocioError('SIN_SEGUIMIENTO', 'La solicitud no tiene seguimiento.');
  const inmuebleId = sol.inmueble_id;
  const tipo = sol.tipo === 'compra' ? 'Venta' : 'Arrendamiento';

  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const inm = await bloquearInmueble(tx, inmuebleId);
    if (!['Disponible', 'Apartado'].includes(inm.disponibilidad))
      throw new ReglaNegocioError('NO_DISPONIBLE', `El inmueble está ${DISPONIBILIDAD_LABEL[inm.disponibilidad]}.`);
    const enCurso = await tx.operacionSolicitud.findFirst({ where: { solicitud_id: sol.solicitud_id, operacion: { estado: 'EnProceso' } }, include: { operacion: true } });
    if (enCurso) throw new ReglaNegocioError('OPERACION_EXISTENTE', `La solicitud ya tiene la operación ${enCurso.operacion.folio} en proceso.`);
    const pub = await tx.publicacion.findFirst({ where: { inmueble_id: inmuebleId, estado: 'Activa', modalidad: tipo === 'Venta' ? 'Venta' : 'Renta' } });
    if (!pub) throw new ReglaNegocioError('SIN_PUBLICACION', `El inmueble no tiene publicación activa en ${tipo === 'Venta' ? 'venta' : 'renta'}.`);
    const propietarios = (await tx.propiedad.findMany({ where: { inmueble_id: inmuebleId } })).filter((p) => esVigente(p));

    let expediente = await tx.expediente.findUnique({ where: { seguimiento_id: sol.seguimiento!.seguimiento_id } });
    if (!expediente) {
      expediente = await tx.expediente.create({ data: { folio: await siguienteFolio(tx, 'expediente', 'EXP'), seguimiento_id: sol.seguimiento!.seguimiento_id, estado: 'Abierto' } });
    }
    const folio = await siguienteFolio(tx, 'operacion', 'OP');
    const op = await tx.operacion.create({
      data: {
        folio, inmueble_id: inmuebleId, sucursal_id: sol.sucursal_id, asesor_id: sol.seguimiento!.asesor_id ?? empleadoId,
        tipo, estado: 'EnProceso', monto: pub.precio, moneda: pub.moneda, clave_idempotencia: v.clave_idempotencia,
        expediente_id: expediente.expediente_id,
      },
    });
    await tx.operacionSolicitud.create({ data: { operacion_id: op.operacion_id, solicitud_id: sol.solicitud_id, perspectiva: tipo === 'Venta' ? 'comprador' : 'arrendatario' } });
    // Solicitud de captación del mismo inmueble (perspectiva del propietario), si existe.
    const captacion = await tx.solicitud.findFirst({ where: { inmueble_id: inmuebleId, tipo: tipo === 'Venta' ? 'venta' : 'ofrecer_renta', estado: { in: ['Activa', 'EnProceso'] } } });
    if (captacion) await tx.operacionSolicitud.create({ data: { operacion_id: op.operacion_id, solicitud_id: captacion.solicitud_id, perspectiva: tipo === 'Venta' ? 'vendedor' : 'arrendador' } });

    await tx.operacionParte.create({ data: { operacion_id: op.operacion_id, cliente_id: sol.cliente_id, papel: tipo === 'Venta' ? 'comprador' : 'arrendatario' } });
    for (const p of propietarios) {
      await tx.operacionParte.create({ data: { operacion_id: op.operacion_id, cliente_id: p.cliente_id, papel: tipo === 'Venta' ? 'vendedor' : 'arrendador' } });
    }
    if (tipo === 'Venta') {
      await tx.venta.create({ data: { operacion_id: op.operacion_id, modalidad_pago: 'contado' } });
    } else {
      const inicio = new Date(); inicio.setHours(0, 0, 0, 0);
      const fin = new Date(inicio); fin.setMonth(fin.getMonth() + (pub.plazo_minimo_meses ?? 12));
      await tx.arrendamiento.create({
        data: { operacion_id: op.operacion_id, inicio, fin, renta_mensual: pub.precio, deposito: pub.deposito ?? pub.precio, mantenimiento: pub.mantenimiento ?? 0 },
      });
      await tx.contrato.create({ data: { operacion_id: op.operacion_id, tipo: 'Arrendamiento', estado: 'Borrador' } });
    }
    await tx.solicitud.update({ where: { solicitud_id: sol.solicitud_id }, data: { estado: 'EnProceso' } });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'operacion.crear', entidad: 'Operacion', registroId: op.operacion_id,
      detalle: { folio, tipo, solicitud: sol.folio, expediente: expediente.folio },
    });
    return op;
  });
}
