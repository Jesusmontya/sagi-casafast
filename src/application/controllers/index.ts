/**
 * Controladores de casos de uso. Cada uno agrupa los casos de uso de su área y es el único punto de entrada
 * desde la capa de presentación (Server Actions / Route Handlers). No contienen reglas de negocio:
 * validan entrada (Zod, dentro de cada caso de uso), exigen autorización y coordinan dominio + repositorios.
 */
import * as consulta from '../use-cases/consulta';
import * as captacion from '../use-cases/captacion';
import * as atencion from '../use-cases/atencion';
import * as expediente from '../use-cases/expediente';
import * as operacion from '../use-cases/operacion';
import * as permisos from '../use-cases/permisos';
import { consultaGerencial } from '../services/consulta-gerencial.service';

export const ConsultaController = {
  contextoSesion: consulta.contextoSesion,
  catalogo: consulta.catalogo,
  similares: consulta.similares,
  fichaInmueble: consulta.fichaInmueble,
  catalogoCaracteristicas: consulta.catalogoCaracteristicas,
  sucursalesOperables: consulta.sucursalesOperables,
  listarSolicitudes: consulta.listarSolicitudes,
  detalleSolicitud: consulta.detalleSolicitud,
  clientes: consulta.clientesParaSeleccion,
  inmuebles: consulta.inmueblesParaSeleccion,
  alertas: consulta.listarAlertas,
  operaciones: consulta.listarOperaciones,
  expedientesCaptacion: consulta.listarExpedientesCaptacion,
  detalleExpediente: consulta.detalleExpediente,
  detalleOperacion: consulta.detalleOperacion,
  participantesExternos: consulta.participantesExternos,
  notificaciones: consulta.notificacionesUsuario,
  verificarPublicable: captacion.verificarPublicable,
  verificarCierre: operacion.verificarCierre,
  gerencial: consultaGerencial,
  matrizPermisos: permisos.matrizPermisos,
};

export const CaptacionController = {
  captar: captacion.captarInmueble,
  editar: captacion.editarInmueble,
  guardarCaracteristicas: captacion.guardarCaracteristicas,
  crearCaracteristica: captacion.crearCaracteristica,
  guardarCondiciones: captacion.guardarCondiciones,
  agregarPropietario: captacion.agregarPropietario,
  actualizarPropietario: captacion.actualizarPropietario,
  registrarInspeccion: captacion.registrarInspeccion,
  cargarMultimedia: captacion.cargarMultimedia,
  marcarPrincipal: captacion.marcarPrincipal,
  publicar: captacion.publicarInmueble,
  retirarPublicacion: captacion.retirarPublicacion,
};

export const AtencionController = {
  crearSolicitud: atencion.crearSolicitud,
  registrarInteraccion: atencion.registrarInteraccion,
  registrarResultadoVisita: atencion.registrarResultadoVisita,
  apartar: atencion.apartarInmueble,
  cancelarApartado: atencion.cancelarApartado,
  registrarConsentimiento: atencion.registrarConsentimiento,
  crearAlerta: atencion.crearAlerta,
  cambiarEstadoAlerta: atencion.cambiarEstadoAlerta,
};

export const ExpedienteController = {
  cargarDocumento: expediente.cargarDocumento,
  aprobarDocumento: expediente.aprobarDocumento,
  rechazarDocumento: expediente.rechazarDocumento,
  registrarEvaluacion: expediente.registrarEvaluacion,
};

export const OperacionController = {
  iniciar: atencion.iniciarOperacion,
  guardarAvanceVenta: operacion.guardarAvanceVenta,
  guardarAvanceArrendamiento: operacion.guardarAvanceArrendamiento,
  cerrar: operacion.cerrarOperacion,
};

/** Administración de roles y permisos (Gerencia, sólo con permisos.administrar). */
export const AdministracionController = {
  alternarPermisoRol: permisos.alternarPermisoRol,
  asignarContrasenaTemporal: permisos.asignarContrasenaTemporal,
  cambiarEstadoUsuario: permisos.cambiarEstadoUsuario,
};
