/**
 * Tasa de conversión de asesor (fórmula documentada en README):
 *   tasa = operaciones cerradas en el periodo ÷ solicitudes atendidas en el periodo × 100
 * "Solicitudes atendidas" = seguimientos asignados al asesor con apertura dentro del periodo.
 * Sin solicitudes atendidas la tasa es 0. Se redondea a un decimal.
 */
export function tasaConversion(cerradas: number, atendidas: number): number {
  if (atendidas <= 0) return 0;
  return Math.round((cerradas / atendidas) * 1000) / 10;
}
