export const MAX_DIAS_APARTADO = 30;

export function validarFechasApartado(inicio: Date, vencimiento: Date, ahora = new Date()): string[] {
  const m: string[] = [];
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(vencimiento.getTime())) return ['Fechas inválidas.'];
  if (vencimiento.getTime() <= inicio.getTime()) m.push('El vencimiento debe ser posterior al inicio.');
  if (vencimiento.getTime() <= ahora.getTime()) m.push('El vencimiento debe ser una fecha futura.');
  if (vencimiento.getTime() - inicio.getTime() > MAX_DIAS_APARTADO * 86_400_000)
    m.push(`Un apartado no puede durar más de ${MAX_DIAS_APARTADO} días.`);
  return m;
}
