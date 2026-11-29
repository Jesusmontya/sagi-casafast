import { Prisma, Tx, prisma } from '@/infrastructure/database/prisma';
import { UnidadDeTrabajo } from '@/infrastructure/database/unidad-de-trabajo';
import { registrarAuditoria } from '@/infrastructure/repositories/auditoria.repository';
import { bloquearInmueble, siguienteClaveInmueble, siguienteFolio } from '@/infrastructure/repositories/bloqueos';
import { guardarArchivo } from '@/infrastructure/storage/storage.service';
import { notificaciones } from '@/infrastructure/notifications/notificacion.service';
import { autorizacion, Actor } from '../services/autorizacion.service';
import { PERMISOS, PROPOSITO_ALERTAS, CodigoPermiso } from "@/domain/enums";
import { NoEncontradoError, ReglaNegocioError, ValidacionError } from '@/domain/errors';
import { motivosNoPublicable } from '@/domain/rules/publicacion';
import { coincide, consentimientoVigente, CriteriosBusqueda } from '@/domain/rules/alertas';
import { tituloInmueble } from '@/domain/entities/labels';
import {
  condicionesSchema, inmuebleSchema, inspeccionSchema, propietarioSchema, erroresZod,
  InmuebleInput, CondicionesInput,
} from '@/lib/validations/schemas';
import { recalcularEstadoExpediente } from './expediente';
import { z } from 'zod';

export interface ArchivoEntrada { nombre: string; contenido: Buffer }

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new ValidacionError('Revisa los datos capturados.', erroresZod(r.error));
  return r.data;
}

function datosInmueble(v: z.output<typeof inmuebleSchema>) {
  return {
    sucursal_id: v.sucursal_id,
    tipo: v.tipo,
    descripcion: v.descripcion ? `${v.titulo}\n${v.descripcion}` : v.titulo,
    calle: v.calle, num_exterior: v.num_exterior, num_interior: v.num_interior ?? null,
    colonia: v.colonia, municipio: v.municipio, estado: v.estado, codigo_postal: v.codigo_postal,
    latitud: v.latitud, longitud: v.longitud,
    terreno_m2: v.terreno_m2, construccion_m2: v.construccion_m2,
    recamaras: v.recamaras, banos_completos: v.banos_completos, medios_banos: v.medios_banos,
    estacionamientos: v.estacionamientos, niveles: v.niveles, antiguedad: v.antiguedad,
    estado_fisico: v.estado_fisico, estado_legal: v.estado_legal,
  };
}

async function inmuebleParaOperar(actor: Actor, inmuebleId: string, permiso: CodigoPermiso = PERMISOS.INMUEBLE_EDITAR) {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, permiso);
  const inm = await prisma.inmueble.findUnique({ where: { inmueble_id: inmuebleId } });
  if (!inm) throw new NoEncontradoError('Inmueble');
  autorizacion.exigirPermisoYAmbito(ctx, permiso, inm.sucursal_id, 'operar');
  return { ctx, empleadoId, inm };
}

/** Captación: crea el inmueble (En revisión), su expediente de captación y, si se indican, las condiciones en Borrador. */
export async function captarInmueble(actor: Actor, input: InmuebleInput, condiciones?: CondicionesInput) {
  const v = parse(inmuebleSchema, input);
  const c = condiciones ? parse(condicionesSchema, condiciones) : null;
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, PERMISOS.INMUEBLE_CREAR);
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_CREAR, v.sucursal_id, 'operar');

  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const clave = await siguienteClaveInmueble(tx);
    const inm = await tx.inmueble.create({
      data: { ...datosInmueble(v), clave, captado_por: empleadoId, disponibilidad: 'EnRevision' },
    });
    const folio = await siguienteFolio(tx, 'expediente', 'EXP');
    await tx.expediente.create({ data: { folio, inmueble_id: inm.inmueble_id, estado: 'Abierto' } });
    if (c) {
      await tx.publicacion.create({
        data: { inmueble_id: inm.inmueble_id, ...c, estado: 'Borrador', autorizada_por: empleadoId },
      });
    }
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'inmueble.captar', entidad: 'Inmueble', registroId: inm.inmueble_id,
      detalle: { clave, expediente: folio },
    });
    return inm;
  });
}

export async function editarInmueble(actor: Actor, inmuebleId: string, input: InmuebleInput) {
  const v = parse(inmuebleSchema, input);
  const { ctx, inm } = await inmuebleParaOperar(actor, inmuebleId);
  if (v.sucursal_id !== inm.sucursal_id) autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_EDITAR, v.sucursal_id, 'operar');
  if (['Vendida', 'Rentada'].includes(inm.disponibilidad))
    throw new ReglaNegocioError('INMUEBLE_CERRADO', 'No se puede editar un inmueble vendido o rentado.');

  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const r = await tx.inmueble.update({ where: { inmueble_id: inmuebleId }, data: datosInmueble(v) });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'inmueble.editar', entidad: 'Inmueble', registroId: inmuebleId, detalle: { clave: inm.clave },
    });
    return r;
  });
}

export async function guardarCaracteristicas(
  actor: Actor, inmuebleId: string,
  valores: { caracteristica_id: string; valor: string | boolean | number | null }[],
) {
  const { ctx } = await inmuebleParaOperar(actor, inmuebleId);
  const catalogo = await prisma.caracteristica.findMany();
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    for (const { caracteristica_id, valor } of valores) {
      const car = catalogo.find((c) => c.caracteristica_id === caracteristica_id);
      if (!car) throw new ValidacionError('Característica inexistente.');
      const vacio = valor === null || valor === '' || valor === false;
      if (vacio) {
        await tx.inmuebleCaracteristica.deleteMany({ where: { inmueble_id: inmuebleId, caracteristica_id } });
        continue;
      }
      const data = { valor_booleano: null as boolean | null, valor_numero: null as number | null, valor_texto: null as string | null };
      if (car.tipo_valor === 'booleano') data.valor_booleano = true;
      else if (car.tipo_valor === 'numero') {
        const n = Number(valor);
        if (!Number.isFinite(n) || n < 0) throw new ValidacionError(`${car.nombre}: valor numérico inválido.`);
        data.valor_numero = n;
      } else data.valor_texto = String(valor).slice(0, 200);
      await tx.inmuebleCaracteristica.upsert({
        where: { inmueble_id_caracteristica_id: { inmueble_id: inmuebleId, caracteristica_id } },
        create: { inmueble_id: inmuebleId, caracteristica_id, ...data },
        update: data,
      });
    }
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'inmueble.caracteristicas', entidad: 'Inmueble', registroId: inmuebleId,
      detalle: { cambios: valores.length },
    });
  });
}

export async function crearCaracteristica(actor: Actor, nombre: string, tipo_valor: 'booleano' | 'numero' | 'texto', unidad?: string) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.INMUEBLE_EDITAR);
  const n = nombre.trim();
  if (n.length < 2) throw new ValidacionError('El nombre de la característica es obligatorio.');
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const c = await tx.caracteristica.create({ data: { nombre: n, tipo_valor, unidad: unidad?.trim() || null } });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'caracteristica.crear', entidad: 'Caracteristica', registroId: c.caracteristica_id, detalle: { nombre: n } });
    return c;
  });
}

/** Condiciones comerciales: edita la publicación vigente (Borrador o Activa) o crea un Borrador. */
export async function guardarCondiciones(actor: Actor, inmuebleId: string, input: CondicionesInput) {
  const c = parse(condicionesSchema, input);
  const { ctx, empleadoId } = await inmuebleParaOperar(actor, inmuebleId);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await bloquearInmueble(tx, inmuebleId);
    const actual = await tx.publicacion.findFirst({
      where: { inmueble_id: inmuebleId, estado: { in: ['Borrador', 'Activa'] } },
      orderBy: [{ estado: 'asc' }, { fecha_inicio: 'desc' }],
    });
    let pub;
    if (actual && actual.modalidad === c.modalidad) {
      pub = await tx.publicacion.update({ where: { publicacion_id: actual.publicacion_id }, data: c });
    } else {
      // Cambio de modalidad: el anuncio activo anterior se retira y queda un nuevo Borrador que debe volver a publicarse.
      await tx.publicacion.updateMany({
        where: { inmueble_id: inmuebleId, estado: { in: ['Borrador', 'Activa'] } },
        data: { estado: 'Retirada', fecha_fin: new Date() },
      });
      pub = await tx.publicacion.create({ data: { inmueble_id: inmuebleId, ...c, estado: 'Borrador', autorizada_por: empleadoId } });
    }
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'publicacion.condiciones', entidad: 'Publicacion', registroId: pub.publicacion_id,
      detalle: { modalidad: c.modalidad, precio: c.precio, moneda: c.moneda },
    });
    return pub;
  });
}

async function clienteDesdeEntrada(tx: Tx, nuevo: { nombre: string; telefono: string; correo?: string; tipo_identificacion: string; referencia_identificacion: string }) {
  const u = await tx.usuario.create({
    data: {
      nombre: nuevo.nombre, telefono: nuevo.telefono, correo: nuevo.correo || null,
      acceso_habilitado: false, activo: true,
      cliente: { create: { tipo_identificacion: nuevo.tipo_identificacion, referencia_identificacion: nuevo.referencia_identificacion } },
    },
  });
  return u.usuario_id;
}
export { clienteDesdeEntrada };

export async function agregarPropietario(actor: Actor, inmuebleId: string, input: unknown, evidencia?: ArchivoEntrada | null) {
  const v = parse(propietarioSchema, input);
  const { ctx, inm } = await inmuebleParaOperar(actor, inmuebleId);
  if (v.autorizacion_comercializacion && !evidencia)
    throw new ValidacionError('Adjunta la evidencia de la autorización de comercialización.');
  const ruta = evidencia ? await guardarArchivo('documento', `inmuebles/${inm.clave}/autorizaciones`, evidencia) : null;
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const clienteId = v.cliente_id ?? (await clienteDesdeEntrada(tx, v.nuevo!));
    const p = await tx.propiedad.create({
      data: {
        inmueble_id: inmuebleId, cliente_id: clienteId, fecha_inicio: v.fecha_inicio, fecha_fin: v.fecha_fin,
        porcentaje: new Prisma.Decimal(v.porcentaje.toFixed(2)),
        autorizacion_comercializacion: v.autorizacion_comercializacion,
        fecha_autorizacion: v.autorizacion_comercializacion ? new Date() : null,
        evidencia_autorizacion: ruta,
      },
    });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'propiedad.agregar', entidad: 'Propiedad', registroId: `${inmuebleId}:${clienteId}`,
      detalle: { porcentaje: v.porcentaje, autoriza: v.autorizacion_comercializacion },
    });
    return p;
  });
}

/** Modifica porcentaje, vigencia o autorización de un propietario existente (clave compuesta). */
export async function actualizarPropietario(
  actor: Actor, inmuebleId: string, clienteId: string, fechaInicio: Date,
  cambios: { porcentaje?: number; fecha_fin?: Date | null; autorizacion_comercializacion?: boolean },
  evidencia?: ArchivoEntrada | null,
) {
  const { ctx, inm } = await inmuebleParaOperar(actor, inmuebleId);
  if (cambios.porcentaje !== undefined && !(cambios.porcentaje > 0 && cambios.porcentaje <= 100))
    throw new ValidacionError('El porcentaje debe estar entre 0 y 100.');
  const key = { inmueble_id_cliente_id_fecha_inicio: { inmueble_id: inmuebleId, cliente_id: clienteId, fecha_inicio: fechaInicio } };
  const actual = await prisma.propiedad.findUnique({ where: key });
  if (!actual) throw new NoEncontradoError('Propietario');
  if (cambios.fecha_fin && cambios.fecha_fin < actual.fecha_inicio) throw new ValidacionError('La vigencia final debe ser posterior al inicio.');
  const ruta = evidencia ? await guardarArchivo('documento', `inmuebles/${inm.clave}/autorizaciones`, evidencia) : undefined;
  const autoriza = cambios.autorizacion_comercializacion ?? actual.autorizacion_comercializacion;
  if (autoriza && !(ruta ?? actual.evidencia_autorizacion))
    throw new ValidacionError('Adjunta la evidencia de la autorización de comercialización.');
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const p = await tx.propiedad.update({
      where: key,
      data: {
        porcentaje: cambios.porcentaje !== undefined ? new Prisma.Decimal(cambios.porcentaje.toFixed(2)) : undefined,
        fecha_fin: cambios.fecha_fin !== undefined ? cambios.fecha_fin : undefined,
        autorizacion_comercializacion: autoriza,
        fecha_autorizacion: autoriza ? actual.fecha_autorizacion ?? new Date() : null,
        evidencia_autorizacion: ruta ?? actual.evidencia_autorizacion,
      },
    });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'propiedad.actualizar', entidad: 'Propiedad', registroId: `${inmuebleId}:${clienteId}`,
      detalle: cambios as Record<string, unknown>,
    });
    return p;
  });
}

export async function registrarInspeccion(actor: Actor, inmuebleId: string, input: unknown, evidencia: ArchivoEntrada | null) {
  const v = parse(inspeccionSchema, input);
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, PERMISOS.INSPECCION_REGISTRAR);
  const inm = await prisma.inmueble.findUnique({ where: { inmueble_id: inmuebleId } });
  if (!inm) throw new NoEncontradoError('Inmueble');
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INSPECCION_REGISTRAR, inm.sucursal_id, 'operar');
  if (!evidencia) throw new ValidacionError('Adjunta la evidencia de la inspección (fotografía o reporte).');
  const ruta = await guardarArchivo('documento', `inmuebles/${inm.clave}/inspecciones`, evidencia);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const i = await tx.inspeccion.create({
      data: { inmueble_id: inmuebleId, empleado_id: empleadoId, fecha: v.fecha, habitable: v.habitable, observaciones: v.observaciones, evidencia: ruta },
    });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'inspeccion.registrar', entidad: 'Inspeccion', registroId: i.inspeccion_id,
      detalle: { clave: inm.clave, habitable: v.habitable },
    });
    return i;
  });
}

export async function cargarMultimedia(actor: Actor, inmuebleId: string, tipo: 'foto' | 'plano', archivo: ArchivoEntrada, principal = false) {
  const { ctx, empleadoId, inm } = await inmuebleParaOperar(actor, inmuebleId);
  const ruta = await guardarArchivo(tipo, `inmuebles/${inm.clave}/multimedia`, archivo);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    const total = await tx.multimedia.count({ where: { inmueble_id: inmuebleId } });
    const esPrincipal = tipo === 'foto' && (principal || (await tx.multimedia.count({ where: { inmueble_id: inmuebleId, es_principal: true } })) === 0);
    if (esPrincipal) await tx.multimedia.updateMany({ where: { inmueble_id: inmuebleId }, data: { es_principal: false } });
    const m = await tx.multimedia.create({
      data: { inmueble_id: inmuebleId, ruta, tipo, orden: total + 1, es_principal: esPrincipal, cargado_por: empleadoId },
    });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'multimedia.cargar', entidad: 'Multimedia', registroId: m.multimedia_id, detalle: { tipo, nombre: archivo.nombre } });
    return m;
  });
}

export async function marcarPrincipal(actor: Actor, multimediaId: string) {
  const m = await prisma.multimedia.findUnique({ where: { multimedia_id: multimediaId } });
  if (!m) throw new NoEncontradoError('Imagen');
  if (m.tipo !== 'foto') throw new ValidacionError('Sólo una fotografía puede ser la imagen principal.');
  const { ctx } = await inmuebleParaOperar(actor, m.inmueble_id);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await tx.multimedia.updateMany({ where: { inmueble_id: m.inmueble_id }, data: { es_principal: false } });
    await tx.multimedia.update({ where: { multimedia_id: multimediaId }, data: { es_principal: true } });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'multimedia.principal', entidad: 'Multimedia', registroId: multimediaId, detalle: '' });
  });
}

/** Snapshot de todo lo que la regla 7.1 necesita, leído dentro de la transacción tras bloquear el inmueble. */
async function snapshotPublicacion(tx: Tx, inmuebleId: string, modalidad: 'Venta' | 'Renta', precio: number, sucursalOperable: boolean, disponibilidad: string) {
  const inm = await tx.inmueble.findUniqueOrThrow({
    where: { inmueble_id: inmuebleId },
    include: {
      sucursal: true,
      expediente: { include: { documentos: true } },
      propiedades: { include: { cliente: { include: { usuario: true } } } },
      inspecciones: true,
    },
  });
  return motivosNoPublicable({
    modalidad, precio, disponibilidad,
    estado_fisico: inm.estado_fisico, estado_legal: inm.estado_legal,
    sucursalActiva: inm.sucursal.activa, sucursalOperable,
    documentosCaptacion: inm.expediente ? inm.expediente.documentos : null,
    propietarios: inm.propiedades.map((p) => ({
      nombre: p.cliente.usuario.nombre, porcentaje: p.porcentaje,
      autorizacion_comercializacion: p.autorizacion_comercializacion,
      evidencia_autorizacion: p.evidencia_autorizacion, fecha_fin: p.fecha_fin,
    })),
    inspecciones: inm.inspecciones,
  });
}

/** Verificación previa (sin escribir) para mostrar en la ficha qué falta para publicar. */
export async function verificarPublicable(actor: Actor, inmuebleId: string) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.INMUEBLE_CONSULTAR);
  const inm = await prisma.inmueble.findUnique({ where: { inmueble_id: inmuebleId } });
  if (!inm) throw new NoEncontradoError('Inmueble');
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_CONSULTAR, inm.sucursal_id, 'consultar');
  const pub = await prisma.publicacion.findFirst({ where: { inmueble_id: inmuebleId, estado: { in: ['Borrador', 'Activa'] } }, orderBy: { fecha_inicio: 'desc' } });
  if (!pub) return ['Define las condiciones de publicación (modalidad y precio).'];
  return snapshotPublicacion(prisma as unknown as Tx, inmuebleId, pub.modalidad, Number(pub.precio), autorizacion.puedeOperar(ctx, inm.sucursal_id), inm.disponibilidad);
}

/**
 * Inmueble.publicarSiCumple() — regla 7.1, transaccional:
 * bloquea el inmueble, re-evalúa todas las condiciones, activa la publicación registrando al empleado que autoriza,
 * pasa el inmueble de "En revisión" a "Disponible", audita y, tras el commit, busca alertas compatibles.
 */
export async function publicarInmueble(actor: Actor, inmuebleId: string) {
  const { ctx, empleadoId } = await autorizacion.autorizar(actor, PERMISOS.INMUEBLE_PUBLICAR);
  const inm0 = await prisma.inmueble.findUnique({ where: { inmueble_id: inmuebleId } });
  if (!inm0) throw new NoEncontradoError('Inmueble');
  autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.INMUEBLE_PUBLICAR, inm0.sucursal_id, 'operar');

  const uow = new UnidadDeTrabajo();
  return uow.iniciarTransaccion(async ({ tx, despuesDelCommit }) => {
    const bloqueado = await bloquearInmueble(tx, inmuebleId);
    const pub = await tx.publicacion.findFirst({
      where: { inmueble_id: inmuebleId, estado: { in: ['Borrador', 'Activa'] } },
      orderBy: [{ estado: 'asc' }, { fecha_inicio: 'desc' }],
    });
    if (!pub) throw new ReglaNegocioError('SIN_CONDICIONES', 'No se puede publicar.', ['Define las condiciones de publicación (modalidad y precio).']);
    if (pub.estado === 'Activa') throw new ReglaNegocioError('YA_PUBLICADO', 'El inmueble ya tiene una publicación activa.');

    const motivos = await snapshotPublicacion(tx, inmuebleId, pub.modalidad, Number(pub.precio), true, bloqueado.disponibilidad);
    if (motivos.length) throw new ReglaNegocioError('PUBLICACION_RECHAZADA', 'La publicación no cumple los requisitos.', motivos);

    const activa = await tx.publicacion.update({
      where: { publicacion_id: pub.publicacion_id },
      data: { estado: 'Activa', autorizada_por: empleadoId, fecha_inicio: new Date(), fecha_fin: null },
    });
    if (bloqueado.disponibilidad === 'EnRevision')
      await tx.inmueble.update({ where: { inmueble_id: inmuebleId }, data: { disponibilidad: 'Disponible' } });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: 'publicacion.activar', entidad: 'Publicacion', registroId: activa.publicacion_id,
      detalle: { clave: inm0.clave, modalidad: pub.modalidad, precio: pub.precio.toString(), autorizada_por: empleadoId },
    });

    despuesDelCommit(async () => { await notificarCoincidencias(inmuebleId); });
    return activa;
  });
}

export async function retirarPublicacion(actor: Actor, inmuebleId: string) {
  const { ctx } = await inmuebleParaOperar(actor, inmuebleId, PERMISOS.INMUEBLE_PUBLICAR);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await bloquearInmueble(tx, inmuebleId);
    const r = await tx.publicacion.updateMany({ where: { inmueble_id: inmuebleId, estado: 'Activa' }, data: { estado: 'Retirada', fecha_fin: new Date() } });
    if (r.count === 0) throw new ReglaNegocioError('SIN_PUBLICACION', 'El inmueble no tiene publicación activa.');
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'publicacion.retirar', entidad: 'Inmueble', registroId: inmuebleId, detalle: '' });
  });
}

/** Proceso automático: al publicar, notifica a clientes con alerta activa compatible y consentimiento vigente. */
export async function notificarCoincidencias(inmuebleId: string): Promise<string[]> {
  const inm = await prisma.inmueble.findUnique({
    where: { inmueble_id: inmuebleId },
    include: { publicaciones: { where: { estado: 'Activa' } } },
  });
  const pub = inm?.publicaciones[0];
  if (!inm || !pub) return [];
  const alertas = await prisma.alertaBusqueda.findMany({
    where: { activa: true },
    include: { cliente: { include: { consentimientos: true, usuario: true } } },
  });
  const notificados: string[] = [];
  for (const a of alertas) {
    if (!consentimientoVigente(a.cliente.consentimientos, PROPOSITO_ALERTAS)) continue;
    const ok = coincide(a.criterios_json as CriteriosBusqueda, {
      colonia: inm.colonia, municipio: inm.municipio, tipo: inm.tipo, recamaras: inm.recamaras,
      modalidad: pub.modalidad, precio: Number(pub.precio),
    });
    if (!ok) continue;
    await notificaciones.avisarCoincidencia({
      destinatarioUsuarioId: a.cliente_id,
      titulo: 'Nuevo inmueble que coincide con tu búsqueda',
      mensaje: `${tituloInmueble(inm.descripcion)} (${inm.clave}) — ${pub.modalidad}`,
      entidad: 'AlertaBusqueda', registroId: a.alerta_id,
    });
    notificados.push(a.alerta_id);
  }
  return notificados;
}

export { recalcularEstadoExpediente };
