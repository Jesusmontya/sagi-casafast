/** Valores numéricos que pueden venir como Prisma.Decimal, string o number. */
export type Decimalish = { toString(): string } | string | number;

/** Convierte a centésimas enteras (porcentajes y montos) sin aritmética de coma flotante. */
export function aCentesimas(v: Decimalish): number {
  const s = (typeof v === 'number' ? v.toFixed(2) : v.toString()).trim();
  const neg = s.startsWith('-');
  const [ent, dec = ''] = (neg ? s.slice(1) : s).split('.');
  const n = Number(ent) * 100 + Number((dec + '00').slice(0, 2));
  return neg ? -n : n;
}

export function aNumero(v: Decimalish | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  return Number(v.toString());
}

export function formatoMoneda(v: Decimalish | null | undefined, moneda = 'MXN') {
  if (v === null || v === undefined) return '—';
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, maximumFractionDigits: 0 }).format(
    Number(v.toString()),
  );
}
