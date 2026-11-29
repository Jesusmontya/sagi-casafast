export const DISPONIBILIDAD_LABEL: Record<string, string> = {
  Disponible: 'Disponible',
  Apartado: 'Apartado',
  EnRevision: 'En revisión',
  Vendida: 'Vendida',
  Rentada: 'Rentada',
};
export const ESTADO_OPERACION_LABEL: Record<string, string> = {
  EnProceso: 'En proceso',
  Cerrada: 'Cerrada',
  Cancelada: 'Cancelada',
};
export const ESTADO_SOLICITUD_LABEL: Record<string, string> = {
  Activa: 'Activa',
  EnProceso: 'En proceso',
  Cerrada: 'Cerrada',
  Cancelada: 'Cancelada',
};
export const TIPO_SOLICITUD_LABEL: Record<string, string> = {
  compra: 'Compra',
  venta: 'Captación de venta',
  ofrecer_renta: 'Ofrecer en renta',
  rentar: 'Renta',
};
export const ESTADO_EXPEDIENTE_LABEL: Record<string, string> = {
  Abierto: 'Abierto',
  EnRevision: 'En revisión',
  Completo: 'Completo',
};

/** La primera línea de `descripcion` es el título comercial (ver README §Decisiones). */
export function tituloInmueble(descripcion: string) {
  return descripcion.split('\n')[0].trim();
}
export function cuerpoDescripcion(descripcion: string) {
  return descripcion.split('\n').slice(1).join('\n').trim();
}
