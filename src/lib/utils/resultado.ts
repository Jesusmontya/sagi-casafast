import { DomainError } from '@/domain/errors';

export type Resultado<T = unknown> =
  | { ok: true; mensaje: string; datos?: T; ts: number }
  | { ok: false; error: string; motivos: string[]; ts: number }
  | null;

/** Ejecuta un caso de uso y traduce errores de negocio a un resultado serializable para el cliente. */
export async function ejecutar<T>(fn: () => Promise<T>, mensaje: string | ((r: T) => string)): Promise<Resultado<T>> {
  try {
    const r = await fn();
    return { ok: true, mensaje: typeof mensaje === 'function' ? mensaje(r) : mensaje, datos: serializable(r), ts: Date.now() };
  } catch (e) {
    if (e instanceof DomainError) return { ok: false, error: e.message, motivos: e.motivos, ts: Date.now() };
    console.error('[acción] error no controlado:', e);
    return { ok: false, error: 'Ocurrió un error inesperado. Intenta de nuevo.', motivos: [], ts: Date.now() };
  }
}

function serializable<T>(v: T): T | undefined {
  try {
    return JSON.parse(JSON.stringify(v ?? null)) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function archivoDeForm(fd: FormData, campo: string) {
  const f = fd.get(campo);
  if (!f || typeof f === 'string' || f.size === 0) return null;
  return { nombre: f.name, contenido: Buffer.from(await f.arrayBuffer()) };
}

export function formAObjeto(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === 'string') o[k] = v;
  return o;
}
