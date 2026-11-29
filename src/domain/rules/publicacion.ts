import {
  DIAS_VIGENCIA_INSPECCION,
  ESTADOS_FISICOS_COMERCIALIZABLES,
  ESTADOS_LEGALES_COMERCIALIZABLES,
} from '../enums';
import { evaluarExpediente, DocumentoVersion } from './expediente';
import { PropietarioVigente, validarPropietarios } from './propietarios';

export interface SnapshotPublicacion {
  modalidad: 'Venta' | 'Renta';
  precio: number;
  disponibilidad: string;
  estado_fisico: string;
  estado_legal: string;
  sucursalActiva: boolean;
  sucursalOperable: boolean; // el empleado que publica tiene alcance "operar" en la sucursal
  documentosCaptacion: DocumentoVersion[] | null; // null = no existe expediente
  propietarios: PropietarioVigente[];
  inspecciones: { fecha: Date; habitable: boolean }[];
}

export function inspeccionVigente(insp: { fecha: Date; habitable: boolean }[], hoy = new Date()) {
  const limite = hoy.getTime() - DIAS_VIGENCIA_INSPECCION * 86_400_000;
  const ultima = [...insp].sort((a, b) => b.fecha.getTime() - a.fecha.getTime())[0];
  return ultima && ultima.fecha.getTime() >= limite ? ultima : null;
}

/** Regla 7.1 — Inmueble.publicarSiCumple(): devuelve los motivos que impiden publicar (vacío = puede publicarse). */
export function motivosNoPublicable(s: SnapshotPublicacion, hoy = new Date()): string[] {
  const m: string[] = [];
  if (s.documentosCaptacion === null) {
    m.push('El inmueble no tiene expediente de captación.');
  } else {
    const ev = evaluarExpediente('captacion', s.documentosCaptacion);
    if (!ev.completo) m.push(...ev.faltantes.map((f) => `Expediente de captación — ${f}`));
  }
  m.push(...validarPropietarios(s.propietarios, hoy));
  if (s.modalidad === 'Renta') {
    const insp = inspeccionVigente(s.inspecciones, hoy);
    if (!insp) m.push(`Para renta se requiere una inspección física con menos de ${DIAS_VIGENCIA_INSPECCION} días.`);
    else if (!insp.habitable) m.push('La inspección vigente determinó que el inmueble no es habitable.');
  }
  if (!ESTADOS_FISICOS_COMERCIALIZABLES.includes(s.estado_fisico))
    m.push(`El estado físico "${s.estado_fisico}" no permite comercializar.`);
  if (!ESTADOS_LEGALES_COMERCIALIZABLES.includes(s.estado_legal))
    m.push(`El estado legal "${s.estado_legal}" no permite comercializar.`);
  if (!s.sucursalActiva) m.push('La sucursal del inmueble no está activa.');
  if (!s.sucursalOperable) m.push('No tienes alcance para operar en la sucursal del inmueble.');
  if (['Vendida', 'Rentada'].includes(s.disponibilidad)) m.push(`El inmueble ya está ${s.disponibilidad.toLowerCase()}.`);
  if (!(s.precio >= 0)) m.push('El precio debe ser un valor no negativo.');
  return m;
}
