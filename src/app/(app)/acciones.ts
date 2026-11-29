'use server';

import { actorActual } from '@/lib/auth';
import { ejecutar, archivoDeForm, formAObjeto, Resultado } from '@/lib/utils/resultado';
import { AtencionController, CaptacionController, ExpedienteController, OperacionController, AdministracionController } from '@/application/controllers';
import { AutorizacionError } from '@/domain/errors';

async function actor() {
  const a = await actorActual();
  if (!a) throw new AutorizacionError('No hay una sesión activa.', 'SIN_SESION');
  return a;
}
const bool = (v: unknown) => v === 'on' || v === 'true';

// ── Inmuebles ──
export async function captarAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => CaptacionController.captar(await actor(), o as never, { modalidad: o.modalidad as never, precio: o.precio, moneda: (o.moneda || 'MXN') as never, condiciones: o.condiciones ?? '', deposito: o.deposito, mantenimiento: o.mantenimiento, plazo_minimo_meses: o.plazo_minimo_meses } as never), (r) => `Inmueble ${r.clave} captado.`);
}
export async function editarAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => {
    const a = await actor();
    await CaptacionController.editar(a, o.inmueble_id, o as never);
    const caracts = fd.getAll('caract_ids').map(String).map((id) => ({ caracteristica_id: id, valor: fd.get(`caract_${id}`) ? (fd.get(`caract_${id}`) as string) : null }));
    await CaptacionController.guardarCaracteristicas(a, o.inmueble_id, caracts.map((c) => ({ ...c, valor: c.valor === 'on' ? true : c.valor })));
    await CaptacionController.guardarCondiciones(a, o.inmueble_id, { modalidad: o.modalidad as never, precio: o.precio, moneda: o.moneda as never, deposito: o.deposito, mantenimiento: o.mantenimiento, plazo_minimo_meses: o.plazo_minimo_meses, condiciones: o.condiciones } as never);
  }, 'Cambios guardados.');
}
export async function publicarAccion(_: Resultado, fd: FormData) {
  return ejecutar(async () => CaptacionController.publicar(await actor(), String(fd.get('inmueble_id'))), 'Inmueble publicado en el catálogo.');
}
export async function propietarioAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  const nuevo = o.cliente_id ? undefined : { nombre: o.nombre, telefono: o.telefono, correo: o.correo, tipo_identificacion: 'INE', referencia_identificacion: o.referencia };
  return ejecutar(async () => CaptacionController.agregarPropietario(await actor(), o.inmueble_id, { cliente_id: o.cliente_id || undefined, nuevo, fecha_inicio: o.fecha_inicio, porcentaje: o.porcentaje, autorizacion_comercializacion: bool(o.autoriza) }, await archivoDeForm(fd, 'evidencia')), 'Propietario agregado.');
}
export async function autorizarPropietarioAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => CaptacionController.actualizarPropietario(await actor(), o.inmueble_id, o.cliente_id, new Date(o.fecha_inicio), { autorizacion_comercializacion: true, porcentaje: o.porcentaje ? Number(o.porcentaje) : undefined }, await archivoDeForm(fd, 'evidencia')), 'Propietario actualizado.');
}
export async function inspeccionAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => CaptacionController.registrarInspeccion(await actor(), o.inmueble_id, { fecha: o.fecha, habitable: bool(o.habitable), observaciones: o.observaciones }, await archivoDeForm(fd, 'evidencia')), 'Inspección registrada.');
}
export async function multimediaAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => {
    const f = await archivoDeForm(fd, 'archivo');
    if (!f) throw new AutorizacionError('Selecciona un archivo.', 'VALIDACION');
    return CaptacionController.cargarMultimedia(await actor(), o.inmueble_id, o.tipo as 'foto' | 'plano', f, bool(o.principal));
  }, 'Archivo cargado.');
}

// ── Clientes ──
export async function solicitudAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  const nuevo = o.cliente_id ? undefined : { nombre: o.nombre, telefono: o.telefono, correo: o.correo, tipo_identificacion: 'INE', referencia_identificacion: '' };
  return ejecutar(async () => AtencionController.crearSolicitud(await actor(), { cliente_id: o.cliente_id || undefined, nuevo, sucursal_id: o.sucursal_id, tipo: o.tipo, inmueble_id: o.inmueble_id, criterios: { colonia: o.colonia, tipo: o.c_tipo, modalidad: o.c_modalidad, precioMax: o.precioMax } }), (r) => `Solicitud ${r.folio} registrada.`);
}
export async function interaccionAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.registrarInteraccion(await actor(), o.solicitud_id, o), (r) => (r.visitaId ? 'Visita programada.' : 'Interacción registrada.'));
}
export async function visitaAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.registrarResultadoVisita(await actor(), o.visita_id, o.estado as never, o.resultado), 'Visita actualizada.');
}
export async function apartarAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.apartar(await actor(), o.solicitud_id, { inicio: o.inicio, vencimiento: o.vencimiento }), (r) => `Apartado ${r.folio} creado.`);
}
export async function cancelarApartadoAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.cancelarApartado(await actor(), o.apartado_id, o.motivo), 'Apartado cancelado.');
}
export async function iniciarOperacionAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => OperacionController.iniciar(await actor(), o), (r) => `Operación ${r.folio} iniciada.`);
}
export async function consentimientoAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.registrarConsentimiento(await actor(), o.cliente_id, { aceptado: bool(o.aceptado), version_aviso: o.version_aviso, medio: o.medio }), 'Consentimiento registrado.');
}
export async function alertaAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.crearAlerta(await actor(), o.cliente_id, { colonia: o.colonia, tipo: o.tipo, modalidad: o.modalidad, precioMax: o.precioMax, recamarasMin: o.recamarasMin }), 'Alerta creada.');
}
export async function toggleAlertaAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AtencionController.cambiarEstadoAlerta(await actor(), o.alerta_id, o.activa === 'true'), 'Alerta actualizada.');
}

// ── Expedientes y operaciones ──
export async function documentoAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => ExpedienteController.cargarDocumento(await actor(), o.expediente_id, o.tipo, await archivoDeForm(fd, 'archivo')), 'Documento cargado (pendiente de revisión).');
}
export async function revisarAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => (o.decision === 'aprobar' ? ExpedienteController.aprobarDocumento(await actor(), o.documento_id) : ExpedienteController.rechazarDocumento(await actor(), o.documento_id, o.motivo ?? '')), o.decision === 'aprobar' ? 'Documento aprobado.' : 'Documento rechazado.');
}
export async function evaluacionAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => ExpedienteController.registrarEvaluacion(await actor(), o.expediente_id, o, await archivoDeForm(fd, 'evidencia')), 'Evaluación registrada.');
}
export async function avanceAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => {
    const a = await actor();
    if (o.tipo === 'Venta') return OperacionController.guardarAvanceVenta(a, o.operacion_id, o, { evidenciaPago: await archivoDeForm(fd, 'evidencia_pago'), constancia: await archivoDeForm(fd, 'constancia') });
    return OperacionController.guardarAvanceArrendamiento(a, o.operacion_id, { ...o, aceptacion_propietario: bool(o.aceptacion_propietario), aceptacion_arrendatario: bool(o.aceptacion_arrendatario) }, { evidenciaPago: await archivoDeForm(fd, 'evidencia_pago'), contrato: await archivoDeForm(fd, 'contrato') });
  }, 'Avance guardado.');
}
export async function cerrarAccion(_: Resultado, fd: FormData) {
  return ejecutar(async () => OperacionController.cerrar(await actor(), String(fd.get('clave'))), (r) => (r.repetido ? `${r.folio} ya estaba cerrada (sin duplicar).` : `Operación ${r.folio} cerrada correctamente.`));
}

// ── Gerencia ──
export async function permisoAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AdministracionController.alternarPermisoRol(await actor(), o.rol_id, o.permiso_id, o.otorgar === 'true'), 'Permisos actualizados.');
}

// ── Publicación y multimedia ──
export async function retirarPublicacionAccion(_: Resultado, fd: FormData) {
  return ejecutar(async () => CaptacionController.retirarPublicacion(await actor(), String(fd.get('inmueble_id'))), 'Publicación retirada del catálogo.');
}
export async function principalAccion(_: Resultado, fd: FormData) {
  return ejecutar(async () => CaptacionController.marcarPrincipal(await actor(), String(fd.get('multimedia_id'))), 'Imagen principal actualizada.');
}

// ── Usuarios (Gerencia) ──
export async function contrasenaTemporalAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AdministracionController.asignarContrasenaTemporal(await actor(), o.usuario_id, o.password), 'Contraseña temporal asignada.');
}
export async function estadoUsuarioAccion(_: Resultado, fd: FormData) {
  const o = formAObjeto(fd);
  return ejecutar(async () => AdministracionController.cambiarEstadoUsuario(await actor(), o.usuario_id, { activo: o.activo === undefined ? undefined : o.activo === 'true', acceso: o.acceso === undefined ? undefined : o.acceso === 'true' }), 'Usuario actualizado.');
}
