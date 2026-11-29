export const PERMISOS = {
  INMUEBLE_CONSULTAR: 'inmueble.consultar',
  INMUEBLE_CREAR: 'inmueble.crear',
  INMUEBLE_EDITAR: 'inmueble.editar',
  INMUEBLE_PUBLICAR: 'inmueble.publicar',
  INSPECCION_REGISTRAR: 'inspeccion.registrar',
  SOLICITUD_CONSULTAR: 'solicitud.consultar',
  SOLICITUD_CREAR: 'solicitud.crear',
  SOLICITUD_ATENDER: 'solicitud.atender',
  APARTADO_CREAR: 'apartado.crear',
  APARTADO_CANCELAR: 'apartado.cancelar',
  ALERTA_GESTIONAR: 'alerta.gestionar',
  DOCUMENTO_CONSULTAR: 'documento.consultar',
  DOCUMENTO_CARGAR: 'documento.cargar',
  DOCUMENTO_APROBAR: 'documento.aprobar',
  DOCUMENTO_RECHAZAR: 'documento.rechazar',
  EVALUACION_REGISTRAR: 'evaluacion.registrar',
  OPERACION_CONSULTAR: 'operacion.consultar',
  OPERACION_CREAR: 'operacion.crear',
  OPERACION_EDITAR: 'operacion.editar',
  OPERACION_CERRAR: 'operacion.cerrar',
  GERENCIA_CONSULTAR: 'gerencia.consultar',
  AUDITORIA_CONSULTAR: 'auditoria.consultar',
  PERMISOS_ADMINISTRAR: 'permisos.administrar',
} as const;
export type CodigoPermiso = (typeof PERMISOS)[keyof typeof PERMISOS];

export const DESCRIPCION_PERMISOS: Record<CodigoPermiso, string> = {
  'inmueble.consultar': 'Consultar catálogo y fichas de inmuebles',
  'inmueble.crear': 'Captar nuevos inmuebles',
  'inmueble.editar': 'Editar fichas, propietarios y multimedia',
  'inmueble.publicar': 'Autorizar publicaciones en el catálogo',
  'inspeccion.registrar': 'Registrar inspecciones físicas',
  'solicitud.consultar': 'Consultar solicitudes y seguimientos',
  'solicitud.crear': 'Registrar nuevas solicitudes',
  'solicitud.atender': 'Registrar interacciones y visitas',
  'apartado.crear': 'Apartar inmuebles',
  'apartado.cancelar': 'Cancelar apartados',
  'alerta.gestionar': 'Gestionar alertas de búsqueda y consentimientos',
  'documento.consultar': 'Consultar expedientes documentales',
  'documento.cargar': 'Cargar documentos a expedientes',
  'documento.aprobar': 'Aprobar documentos',
  'documento.rechazar': 'Rechazar documentos',
  'evaluacion.registrar': 'Registrar evaluaciones externas',
  'operacion.consultar': 'Consultar operaciones',
  'operacion.crear': 'Iniciar operaciones',
  'operacion.editar': 'Guardar avance de operaciones',
  'operacion.cerrar': 'Confirmar cierre de operaciones',
  'gerencia.consultar': 'Consultar tablero gerencial',
  'auditoria.consultar': 'Consultar bitácora de auditoría',
  'permisos.administrar': 'Administrar roles y permisos',
};

/** Propósito de consentimiento requerido para alertas de búsqueda. */
export const PROPOSITO_ALERTAS = 'alertas_busqueda';
/** Vigencia de una inspección de habitabilidad para publicar en renta. */
export const DIAS_VIGENCIA_INSPECCION = 180;
export const ESTADOS_FISICOS_COMERCIALIZABLES = ['Excelente', 'Bueno', 'Regular'];
export const ESTADOS_LEGALES_COMERCIALIZABLES = ['Escriturado', 'Regularizado'];
export const ESTADOS_FISICOS = ['Excelente', 'Bueno', 'Regular', 'Requiere reparaciones', 'Inhabitable'];
export const ESTADOS_LEGALES = ['Escriturado', 'Regularizado', 'En sucesión', 'Litigio', 'Sin escrituras'];

export const TIPOS_INTERACCION = [
  'Visita al inmueble',
  'Llamada de calificación',
  'Envío de propuesta',
  'Seguimiento telefónico',
  'Reunión',
  'Otro',
] as const;
