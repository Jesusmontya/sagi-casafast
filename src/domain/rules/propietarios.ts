import { Decimalish, aCentesimas } from './numeros';

export interface PropietarioVigente {
  nombre: string;
  porcentaje: Decimalish;
  autorizacion_comercializacion: boolean;
  evidencia_autorizacion: string | null;
  fecha_fin: Date | null;
}

export function esVigente(p: { fecha_fin: Date | null }, hoy = new Date()) {
  return p.fecha_fin === null || p.fecha_fin.getTime() >= startOfDay(hoy).getTime();
}

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

/** Suma de porcentajes en centésimas (entero) para evitar errores de coma flotante. */
export function totalPorcentaje(props: { porcentaje: Decimalish }[]): number {
  return props.reduce((acc, p) => acc + aCentesimas(p.porcentaje), 0);
}

export function validarPropietarios(props: PropietarioVigente[], hoy = new Date()): string[] {
  const vigentes = props.filter((p) => esVigente(p, hoy));
  const motivos: string[] = [];
  if (vigentes.length === 0) {
    motivos.push('El inmueble no tiene propietarios vigentes registrados.');
    return motivos;
  }
  const total = totalPorcentaje(vigentes);
  if (total !== 10000) {
    motivos.push(`Los propietarios vigentes suman ${(total / 100).toFixed(2)}%; deben sumar exactamente 100%.`);
  }
  for (const p of vigentes) {
    if (!p.autorizacion_comercializacion) motivos.push(`${p.nombre} no ha autorizado la comercialización.`);
    else if (!p.evidencia_autorizacion) motivos.push(`Falta evidencia de la autorización de ${p.nombre}.`);
  }
  return motivos;
}
