import { Prisma, prisma } from '@/infrastructure/database/prisma';
import { finDelDia } from '@/lib/utils/fechas';
import { autorizacion, Actor, ContextoUsuario } from '../services/autorizacion.service';
import { PERMISOS, PROPOSITO_ALERTAS } from '@/domain/enums';
import { AutorizacionError, NoEncontradoError } from '@/domain/errors';
import { FiltrosCatalogo } from '@/lib/validations/schemas';
import { evaluarExpediente, requisitosAplicables } from '@/domain/rules/expediente';
import { consentimientoVigente } from '@/domain/rules/alertas';
import { totalPorcentaje, esVigente } from '@/domain/rules/propietarios';
import { inspeccionVigente } from '@/domain/rules/publicacion';
import { contextoExpediente } from './expediente';

export async function contextoSesion(actor: Actor) {
  const ctx = await autorizacion.validarSesion(actor);
  const ids = autorizacion.sucursales(ctx);
  const sucursales = await prisma.sucursal.findMany({ where: { sucursal_id: { in: ids } }, orderBy: { clave: 'asc' } });
  return {
    ctx,
    usuario: { id: ctx.usuarioId, nombre: ctx.nombre, correo: ctx.correo, roles: ctx.roles, permisos: [...ctx.permisos] },
    sucursales: sucursales.map((s) => ({ id: s.sucursal_id, clave: s.clave, nombre: s.nombre, alcance: ctx.alcances.get(s.sucursal_id)!, activa: s.activa })),
    sucursalPrincipalId: ctx.sucursalPrincipalId,
  };
}

const ESTADO_FILTRO: Record<string, Prisma.EnumDisponibilidadFilter | undefined> = {
  Disponibles: { equals: 'Disponible' },
  Todos: undefined,
  Apartado: { equals: 'Apartado' },
  'En revisión': { equals: 'EnRevision' },
  Vendida: { equals: 'Vendida' },
  Rentada: { equals: 'Rentada' },
};

const includeTarjeta = {
  sucursal: true,
  multimedia: { where: { es_principal: true }, take: 1 },
  expediente: { select: { expediente_id: true } },
  operaciones: { where: { estado: { not: "Cancelada" } }, orderBy: { folio: "desc" }, take: 1, select: { operacion_id: true, expediente_id: true } },
  publicaciones: { where: { estado: { in: ['Activa', 'Borrador', 'Retirada'] } }, orderBy: { fecha_inicio: 'desc' }, take: 3 },
} satisfies Prisma.InmuebleInclude;

export type InmuebleTarjeta = Prisma.InmuebleGetPayload<{ include: typeof includeTarjeta }>;

function publicacionVigente(i: InmuebleTarjeta) {
  return i.publicaciones.find((p) => p.estado === 'Activa') ?? i.publicaciones.find((p) => p.estado === 'Borrador') ?? i.publicaciones[0] ?? null;
}

function aplicaPrecioModalidad(i: InmuebleTarjeta, f: FiltrosCatalogo) {
  const p = publicacionVigente(i);
  if (f.modalidad && f.modalidad !== 'Todas' && p?.modalidad !== f.modalidad) return false;
  if (f.precioMax !== undefined && (!p || Number(p.precio) > f.precioMax)) return false;
  return true;
}

function sucursalesConsulta(ctx: ContextoUsuario, sucursalId?: string) {
  const todas = autorizacion.sucursales(ctx, 'consultar');
  if (sucursalId) {
    if (!todas.includes(sucursalId)) throw new AutorizacionError('No tienes acceso a esa sucursal.', 'FUERA_DE_AMBITO');
    return [sucursalId];
  }
  return todas;
}

export async function catalogo(actor: Actor, f: FiltrosCatalogo, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_CONSULTAR);
  const where: Prisma.InmuebleWhereInput = {
    sucursal_id: { in: sucursalesConsulta(ctx, sucursalId) },
    disponibilidad: ESTADO_FILTRO[f.estado ?? 'Disponibles'] ?? (f.estado && f.estado !== 'Todos' ? ESTADO_FILTRO.Disponibles : undefined),
    ...(f.tipo && f.tipo !== 'Todos' ? { tipo: f.tipo as never } : {}),
    ...(f.zona ? { OR: [{ colonia: { contains: f.zona, mode: 'insensitive' } }, { municipio: { contains: f.zona, mode: 'insensitive' } }, { descripcion: { contains: f.zona, mode: 'insensitive' } }, { clave: { contains: f.zona, mode: 'insensitive' } }] } : {}),
  };
  const lista = await prisma.inmueble.findMany({ where, include: includeTarjeta, orderBy: { clave: 'desc' } });
  const resultados = lista.filter((i) => aplicaPrecioModalidad(i, f));
  return resultados.map(aTarjeta);
}

/** Sugerencias cuando no hay coincidencias: relaja zona y amplía 25 % el precio, conservando tipo y modalidad. */
export async function similares(actor: Actor, f: FiltrosCatalogo, sucursalId?: string) {
  const relajado: FiltrosCatalogo = { tipo: f.tipo, modalidad: f.modalidad, estado: 'Disponibles', precioMax: f.precioMax ? f.precioMax * 1.25 : undefined };
  let r = await catalogo(actor, relajado, sucursalId);
  if (r.length === 0) r = await catalogo(actor, { estado: "Disponibles", modalidad: f.modalidad }, sucursalId);
  return r.slice(0, 3);
}

function aTarjeta(i: InmuebleTarjeta) {
  const p = publicacionVigente(i);
  return {
    id: i.inmueble_id, clave: i.clave, tipo: i.tipo, titulo: i.descripcion.split('\n')[0], colonia: i.colonia, municipio: i.municipio,
    disponibilidad: i.disponibilidad, sucursal: i.sucursal.clave,
    recamaras: i.recamaras, banos: i.banos_completos + i.medios_banos * 0.5, estacionamientos: i.estacionamientos,
    superficie: Number(i.construccion_m2) > 0 ? Number(i.construccion_m2) : Number(i.terreno_m2),
    superficieEsTerreno: Number(i.construccion_m2) === 0,
    imagen: i.multimedia[0]?.ruta ?? null,
    modalidad: p?.modalidad ?? null, precio: p ? Number(p.precio) : null, moneda: p?.moneda ?? 'MXN', publicada: p?.estado === 'Activa',
    operacionId: i.operaciones[0]?.operacion_id ?? null,
    expedienteId: i.operaciones[0]?.expediente_id ?? i.expediente?.expediente_id ?? null,
  };
}
export type Tarjeta = ReturnType<typeof aTarjeta>;

export async function fichaInmueble(actor: Actor, inmuebleId: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_CONSULTAR);
  const inm = await prisma.inmueble.findUnique({
    where: { inmueble_id: inmuebleId },
    include: {
      sucursal: true, captador: { include: { usuario: true } },
      propiedades: { include: { cliente: { include: { usuario: true } } }, orderBy: { fecha_inicio: 'asc' } },
      caracteristicas: { include: { caracteristica: true } },
      multimedia: { orderBy: [{ es_principal: 'desc' }, { orden: 'asc' }] },
      publicaciones: { orderBy: { fecha_inicio: 'desc' }, include: { autorizador: { include: { usuario: true } } } },
      inspecciones: { orderBy: { fecha: 'desc' }, include: { empleado: { include: { usuario: true } } } },
      expediente: { include: { documentos: { orderBy: { fecha: 'desc' }, include: { revisor: { include: { usuario: true } } } } } },
      apartados: { where: { estado: 'Vigente' }, include: { solicitud: true } },
      operaciones: { orderBy: { folio: 'desc' }, take: 5 },
    },
  });
  if (!inm) throw new NoEncontradoError('Inmueble');
  if (!autorizacion.puedeConsultar(ctx, inm.sucursal_id)) throw new AutorizacionError('No tienes acceso a la información de esta sucursal.', 'FUERA_DE_AMBITO');
  const vigentes = inm.propiedades.filter((p) => esVigente(p));
  const doc = inm.expediente ? evaluarExpediente('captacion', inm.expediente.documentos) : null;
  return {
    inm,
    puedeEditar: ctx.permisos.has(PERMISOS.INMUEBLE_EDITAR) && autorizacion.puedeOperar(ctx, inm.sucursal_id),
    puedePublicar: ctx.permisos.has(PERMISOS.INMUEBLE_PUBLICAR) && autorizacion.puedeOperar(ctx, inm.sucursal_id),
    puedeInspeccionar: ctx.permisos.has(PERMISOS.INSPECCION_REGISTRAR) && autorizacion.puedeOperar(ctx, inm.sucursal_id),
    totalPropietarios: totalPorcentaje(vigentes) / 100,
    documental: doc,
    requisitosCaptacion: requisitosAplicables('captacion'),
    inspeccionVigente: inspeccionVigente(inm.inspecciones),
    publicacion: inm.publicaciones.find((p) => p.estado === 'Activa') ?? inm.publicaciones.find((p) => p.estado === 'Borrador') ?? null,
  };
}

export async function catalogoCaracteristicas() {
  return prisma.caracteristica.findMany({ orderBy: { nombre: 'asc' } });
}

export async function sucursalesOperables(actor: Actor) {
  const ctx = await autorizacion.validarSesion(actor);
  return prisma.sucursal.findMany({ where: { sucursal_id: { in: autorizacion.sucursales(ctx, 'operar') }, activa: true }, orderBy: { clave: 'asc' } });
}

// ───────── Clientes y seguimientos ─────────

const includeSolicitud = {
  cliente: { include: { usuario: true } },
  inmueble: { include: { publicaciones: { where: { estado: 'Activa' } } } },
  sucursal: true,
  seguimiento: { include: { asesor: { include: { usuario: true } } } },
} satisfies Prisma.SolicitudInclude;

export async function listarSolicitudes(actor: Actor, q = "", incluirCerradas = false, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.SOLICITUD_CONSULTAR);
  return prisma.solicitud.findMany({
    where: {
      sucursal_id: { in: sucursalesConsulta(ctx, sucursalId) },
      ...(incluirCerradas ? {} : { estado: { in: ['Activa', 'EnProceso'] } }),
      ...(q ? { OR: [{ folio: { contains: q, mode: 'insensitive' } }, { cliente: { usuario: { nombre: { contains: q, mode: 'insensitive' } } } }, { inmueble: { clave: { contains: q, mode: 'insensitive' } } }] } : {}),
    },
    include: includeSolicitud,
    orderBy: { folio: 'desc' },
  });
}

export async function detalleSolicitud(actor: Actor, solicitudId: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.SOLICITUD_CONSULTAR);
  const s = await prisma.solicitud.findUnique({
    where: { solicitud_id: solicitudId },
    include: {
      ...includeSolicitud,
      cliente: { include: { usuario: true, consentimientos: { orderBy: { fecha: 'desc' } }, alertas: true } },
      seguimiento: {
        include: {
          asesor: { include: { usuario: true } },
          interacciones: { orderBy: { fecha: 'desc' }, include: { empleado: { include: { usuario: true } }, visita: { include: { inmueble: true } } } },
          expediente: true,
        },
      },
      apartados: { orderBy: { inicio: 'desc' } },
      operaciones: { include: { operacion: true } },
    },
  });
  if (!s) throw new NoEncontradoError('Solicitud');
  if (!autorizacion.puedeConsultar(ctx, s.sucursal_id)) throw new AutorizacionError('No tienes acceso a esta solicitud.', 'FUERA_DE_AMBITO');
  const operar = autorizacion.puedeOperar(ctx, s.sucursal_id);
  return {
    s,
    consentimiento: consentimientoVigente(s.cliente.consentimientos, PROPOSITO_ALERTAS),
    puede: {
      atender: operar && ctx.permisos.has(PERMISOS.SOLICITUD_ATENDER),
      apartar: operar && ctx.permisos.has(PERMISOS.APARTADO_CREAR),
      cancelarApartado: operar && ctx.permisos.has(PERMISOS.APARTADO_CANCELAR),
      iniciarOperacion: operar && ctx.permisos.has(PERMISOS.OPERACION_CREAR),
      alertas: operar && ctx.permisos.has(PERMISOS.ALERTA_GESTIONAR),
    },
  };
}

export async function clientesParaSeleccion(actor: Actor) {
  await autorizacion.validarSesion(actor);
  return prisma.cliente.findMany({ include: { usuario: true }, orderBy: { usuario: { nombre: 'asc' } } });
}

export async function inmueblesParaSeleccion(actor: Actor) {
  const ctx = await autorizacion.validarSesion(actor);
  return prisma.inmueble.findMany({
    where: { sucursal_id: { in: autorizacion.sucursales(ctx, 'consultar') } },
    select: { inmueble_id: true, clave: true, descripcion: true, sucursal_id: true, disponibilidad: true },
    orderBy: { clave: 'desc' },
  });
}

export async function listarAlertas(actor: Actor, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.SOLICITUD_CONSULTAR);
  const sucursales = sucursalesConsulta(ctx, sucursalId);
  const clientes = await prisma.cliente.findMany({
    where: { OR: [{ solicitudes: { some: { sucursal_id: { in: sucursales } } } }, { alertas: { some: {} } }] },
    include: { usuario: true, alertas: { orderBy: { fecha: 'desc' }, include: { consentimiento: true } }, consentimientos: { orderBy: { fecha: 'desc' } }, solicitudes: { select: { sucursal_id: true } } },
    orderBy: { usuario: { nombre: 'asc' } },
  });
  return clientes
    .filter((c) => c.solicitudes.length === 0 || c.solicitudes.some((s) => sucursales.includes(s.sucursal_id)))
    .map((c) => ({ ...c, vigente: consentimientoVigente(c.consentimientos, PROPOSITO_ALERTAS) }));
}

// ───────── Expedientes y operaciones ─────────

export async function listarOperaciones(actor: Actor, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.OPERACION_CONSULTAR);
  return prisma.operacion.findMany({
    where: { sucursal_id: { in: sucursalesConsulta(ctx, sucursalId) } },
    include: { inmueble: true, expediente: true },
    orderBy: [{ estado: 'asc' }, { folio: 'desc' }],
  });
}

export async function listarExpedientesCaptacion(actor: Actor, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.DOCUMENTO_CONSULTAR);
  return prisma.expediente.findMany({
    where: { inmueble: { sucursal_id: { in: sucursalesConsulta(ctx, sucursalId) } } },
    include: { inmueble: true },
    orderBy: { folio: 'desc' },
  });
}

export async function detalleExpediente(actor: Actor, expedienteId: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.DOCUMENTO_CONSULTAR);
  const info = await contextoExpediente(prisma, expedienteId);
  if (!autorizacion.puedeConsultar(ctx, info.sucursalId)) throw new AutorizacionError('No tienes acceso a este expediente.', 'FUERA_DE_AMBITO');
  const documentos = await prisma.documento.findMany({
    where: { expediente_id: expedienteId }, orderBy: { fecha: 'desc' }, include: { revisor: { include: { usuario: true } } },
  });
  const evaluaciones = await prisma.evaluacionExterna.findMany({
    where: { expediente_id: expedienteId }, orderBy: { fecha_solicitud: 'desc' },
    include: { externo: true, registrador: { include: { usuario: true } } },
  });
  const operar = autorizacion.puedeOperar(ctx, info.sucursalId);
  return {
    ...info,
    documentos,
    evaluaciones,
    requisitos: requisitosAplicables(info.tipo, info.ctxReq),
    evaluacion: evaluarExpediente(info.tipo, documentos, info.ctxReq),
    puede: {
      cargar: operar && ctx.permisos.has(PERMISOS.DOCUMENTO_CARGAR),
      aprobar: operar && ctx.permisos.has(PERMISOS.DOCUMENTO_APROBAR),
      rechazar: operar && ctx.permisos.has(PERMISOS.DOCUMENTO_RECHAZAR),
      evaluar: operar && ctx.permisos.has(PERMISOS.EVALUACION_REGISTRAR),
    },
  };
}

export async function detalleOperacion(actor: Actor, operacionId: string) {
  const ctx = await autorizacion.validarSesion(actor);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.OPERACION_CONSULTAR);
  const op = await prisma.operacion.findUnique({
    where: { operacion_id: operacionId },
    include: {
      inmueble: { include: { publicaciones: { where: { estado: 'Activa' } }, apartados: { where: { estado: { in: ['Vigente', 'Consumido'] } }, orderBy: { inicio: 'desc' }, include: { solicitud: true } } } },
      sucursal: true, asesor: { include: { usuario: true } },
      partes: { include: { cliente: { include: { usuario: true } } } },
      solicitudes: { include: { solicitud: true } },
      venta: { include: { formalizacion: { include: { notario: { include: { participante: true } } } } } },
      arrendamiento: true, contrato: true, expediente: true,
    },
  });
  if (!op) throw new NoEncontradoError('Operación');
  if (!autorizacion.puedeConsultar(ctx, op.sucursal_id)) throw new AutorizacionError('No tienes acceso a esta operación.', 'FUERA_DE_AMBITO');
  const operar = autorizacion.puedeOperar(ctx, op.sucursal_id);
  const idsSol = op.solicitudes.map((s) => s.solicitud_id);
  const apartado = op.inmueble.apartados.find((a) => idsSol.includes(a.solicitud_id)) ?? op.inmueble.apartados.find((a) => a.estado === 'Vigente') ?? null;
  return {
    op, apartado,
    puede: { editar: operar && ctx.permisos.has(PERMISOS.OPERACION_EDITAR), cerrar: operar && ctx.permisos.has(PERMISOS.OPERACION_CERRAR) },
  };
}

export async function participantesExternos() {
  return prisma.participanteExterno.findMany({
    where: { activo: true },
    include: { notario: true, valuador: true, entidadFinanciera: true, investigadora: true },
    orderBy: { nombre_razon_social: 'asc' },
  });
}

// ───────── Notificaciones de la barra superior ─────────

export async function notificacionesUsuario(actor: Actor, sucursalId?: string) {
  const ctx = await autorizacion.validarSesion(actor);
  const todas = autorizacion.sucursales(ctx);
  const sucursales = sucursalId && todas.includes(sucursalId) ? [sucursalId] : todas;
  const enviadas = await prisma.auditoria.findMany({
    where: { usuario_id: ctx.usuarioId, accion: 'notificacion.enviada' }, orderBy: { fecha: 'desc' }, take: 8,
  });
  const limite = new Date(Date.now() + 48 * 3600_000);
  const porVencer = await prisma.apartado.findMany({
    where: { estado: 'Vigente', vencimiento: { lte: limite }, inmueble: { sucursal_id: { in: sucursales } } },
    include: { inmueble: true }, take: 5,
  });
  const pendientes = ctx.permisos.has(PERMISOS.DOCUMENTO_APROBAR)
    ? await prisma.documento.count({
        where: { estado_revision: 'Pendiente', expediente: { OR: [{ inmueble: { sucursal_id: { in: sucursales } } }, { seguimiento: { solicitud: { sucursal_id: { in: sucursales } } } }] } },
      })
    : 0;
  const hoy = finDelDia();
  const acciones = ctx.empleadoId
    ? await prisma.interaccion.findMany({
        where: { proxima_fecha: { lte: hoy }, seguimiento: { asesor_id: ctx.empleadoId, estado: 'Abierto' } },
        include: { seguimiento: { include: { solicitud: true } } }, orderBy: { proxima_fecha: 'asc' }, take: 5,
      })
    : [];
  const items: { titulo: string; mensaje: string; fecha: Date; tipo: "aviso" | "alerta" | "tarea"; href?: string }[] = [];
  for (const a of porVencer) items.push({ titulo: 'Apartado por vencer', mensaje: `${a.folio} · ${a.inmueble.clave} vence ${a.vencimiento.toLocaleString('es-MX')}`, fecha: a.vencimiento, tipo: "alerta", href: `/clientes?s=${a.solicitud_id}` });
  if (pendientes) items.push({ titulo: 'Documentos por revisar', mensaje: `${pendientes} documento(s) pendientes de revisión`, fecha: new Date(), tipo: 'tarea', href: "/expedientes" });
  for (const i of acciones) if (i.proxima_accion) items.push({ titulo: `Próxima acción · ${i.seguimiento.solicitud.folio}`, mensaje: i.proxima_accion, fecha: i.proxima_fecha!, tipo: 'tarea', href: `/clientes?s=${i.seguimiento.solicitud.solicitud_id}` });
  for (const n of enviadas) {
    try { const d = JSON.parse(n.detalle); items.push({ titulo: d.titulo, mensaje: d.mensaje, fecha: n.fecha, tipo: "aviso", href: d.href ?? (d.inmueble_id ? `/inmuebles/${d.inmueble_id}` : undefined) }); } catch { /* ignora */ }
  }
  return items.slice(0, 12);
}
