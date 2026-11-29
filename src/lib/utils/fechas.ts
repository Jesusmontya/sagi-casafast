/** Zona horaria de negocio: todas las fechas "del día" se calculan en Monterrey, no en la del servidor. */
export const ZONA_NEGOCIO = 'America/Monterrey';

/** Desfase (ms) de la zona de negocio respecto a UTC en el instante dado. */
function desfase(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONA_NEGOCIO, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(d.getTime() / 1000) * 1000;
}

/** Valor para <input type="datetime-local"> expresado en hora de Monterrey. */
export function aLocalInput(d: Date) {
  return new Date(d.getTime() + desfase(d)).toISOString().slice(0, 16);
}

/** Interpreta "YYYY-MM-DDTHH:mm" (o "YYYY-MM-DD") como hora de Monterrey. */
export function deLocalInput(v: string) {
  const s = v.length === 10 ? `${v}T00:00` : v.slice(0, 16);
  const comoUtc = new Date(`${s}:00Z`);
  return new Date(comoUtc.getTime() - desfase(comoUtc));
}

/** Último milisegundo del día (en Monterrey) que contiene a `d`. */
export function finDelDia(d: Date = new Date()) {
  const dia = aLocalInput(d).slice(0, 10);
  return new Date(deLocalInput(`${dia}T00:00`).getTime() + 86_400_000 - 1);
}
