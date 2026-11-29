export interface CriteriosBusqueda {
  colonia?: string;
  tipo?: string;
  modalidad?: 'Venta' | 'Renta';
  precioMax?: number;
  recamarasMin?: number;
}

export interface InmueblePublicado {
  colonia: string;
  municipio: string;
  tipo: string;
  recamaras: number;
  modalidad: 'Venta' | 'Renta';
  precio: number;
}

export function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function coincide(c: CriteriosBusqueda, i: InmueblePublicado): boolean {
  if (c.colonia && !normalizar(`${i.colonia} ${i.municipio}`).includes(normalizar(c.colonia))) return false;
  if (c.tipo && c.tipo !== i.tipo) return false;
  if (c.modalidad && c.modalidad !== i.modalidad) return false;
  if (c.precioMax !== undefined && c.precioMax !== null && i.precio > c.precioMax) return false;
  if (c.recamarasMin && i.recamaras < c.recamarasMin) return false;
  return true;
}

export function describirCriterios(c: CriteriosBusqueda): string {
  const p: string[] = [];
  if (c.tipo) p.push(c.tipo);
  if (c.modalidad) p.push(c.modalidad === 'Renta' ? 'en renta' : 'en venta');
  if (c.colonia) p.push(`en ${c.colonia}`);
  if (c.recamarasMin) p.push(`${c.recamarasMin}+ rec.`);
  if (c.precioMax) p.push(`hasta $${c.precioMax.toLocaleString('es-MX')}`);
  return p.length ? p.join(' · ') : 'Sin criterios';
}

/** Consentimiento vigente = el registro más reciente para el propósito está aceptado (uno posterior no aceptado lo revoca). */
export function consentimientoVigente<T extends { aceptado: boolean; fecha: Date; proposito: string }>(
  lista: T[],
  proposito: string,
): T | null {
  const ultimo = lista
    .filter((c) => c.proposito === proposito)
    .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())[0];
  return ultimo && ultimo.aceptado ? ultimo : null;
}
