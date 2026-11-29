/** Requisitos documentales por tipo de expediente. Un expediente NO es completo por cantidad de archivos:
 *  cada requisito obligatorio debe tener su versión más reciente Aprobada. */
export type TipoExpediente = 'captacion' | 'venta' | 'arrendamiento';

export interface Requisito { tipo: string; nombre: string; obligatorio: boolean; soloSi?: 'aval' | 'financiamiento' }

export const REQUISITOS: Record<TipoExpediente, Requisito[]> = {
  captacion: [
    { tipo: 'escritura', nombre: 'Escritura pública', obligatorio: true },
    { tipo: 'identificacion_propietarios', nombre: 'Identificación de propietarios', obligatorio: true },
    { tipo: 'predial', nombre: 'Boleta predial al corriente', obligatorio: true },
    { tipo: 'autorizacion_comercializacion', nombre: 'Contrato de autorización de comercialización', obligatorio: true },
  ],
  venta: [
    { tipo: 'identificacion_comprador', nombre: 'Identificación oficial del comprador', obligatorio: true },
    { tipo: 'identificacion_vendedor', nombre: 'Identificación oficial del vendedor', obligatorio: true },
    { tipo: 'certificado_libertad_gravamen', nombre: 'Certificado de libertad de gravamen', obligatorio: true },
    { tipo: 'constancia_no_adeudo', nombre: 'Constancia de no adeudo (predial y agua)', obligatorio: true },
    { tipo: 'carta_aprobacion_credito', nombre: 'Carta de aprobación de crédito', obligatorio: true, soloSi: 'financiamiento' },
  ],
  arrendamiento: [
    { tipo: 'identificacion_arrendatario', nombre: 'Identificación del arrendatario', obligatorio: true },
    { tipo: 'comprobante_ingresos', nombre: 'Comprobante de ingresos del arrendatario', obligatorio: true },
    { tipo: 'identificacion_arrendador', nombre: 'Identificación del arrendador', obligatorio: true },
    { tipo: 'identificacion_aval', nombre: 'Identificación del aval', obligatorio: true, soloSi: 'aval' },
  ],
};

export interface DocumentoVersion {
  tipo: string;
  fecha: Date;
  estado_revision: 'Pendiente' | 'Aprobado' | 'Rechazado';
}

export function requisitosAplicables(tipo: TipoExpediente, ctx: { aval?: boolean; financiamiento?: boolean } = {}) {
  return REQUISITOS[tipo].filter((r) => !r.soloSi || (r.soloSi === 'aval' ? ctx.aval : ctx.financiamiento));
}

/** Devuelve la versión vigente (más reciente) de cada tipo documental; el historial se conserva aparte. */
export function versionesVigentes<T extends DocumentoVersion>(docs: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const d of docs) {
    const prev = m.get(d.tipo);
    if (!prev || d.fecha.getTime() > prev.fecha.getTime()) m.set(d.tipo, d);
  }
  return m;
}

export interface EvaluacionDocumental {
  completo: boolean;
  aprobados: number;
  total: number;
  faltantes: string[];
}

export function evaluarExpediente(
  tipo: TipoExpediente,
  docs: DocumentoVersion[],
  ctx: { aval?: boolean; financiamiento?: boolean } = {},
): EvaluacionDocumental {
  const reqs = requisitosAplicables(tipo, ctx).filter((r) => r.obligatorio);
  const vigentes = versionesVigentes(docs);
  const faltantes: string[] = [];
  let aprobados = 0;
  for (const r of reqs) {
    const d = vigentes.get(r.tipo);
    if (!d) faltantes.push(`${r.nombre}: no se ha cargado`);
    else if (d.estado_revision === 'Pendiente') faltantes.push(`${r.nombre}: pendiente de revisión`);
    else if (d.estado_revision === 'Rechazado') faltantes.push(`${r.nombre}: rechazado, se requiere una nueva versión`);
    else aprobados++;
  }
  return { completo: faltantes.length === 0, aprobados, total: reqs.length, faltantes };
}

export function nombreRequisito(tipo: string): string {
  for (const lista of Object.values(REQUISITOS)) {
    const r = lista.find((x) => x.tipo === tipo);
    if (r) return r.nombre;
  }
  return tipo;
}
