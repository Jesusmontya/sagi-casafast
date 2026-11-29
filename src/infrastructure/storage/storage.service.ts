import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ValidacionError } from '@/domain/errors';

export const TIPOS_PERMITIDOS = {
  documento: ['application/pdf', 'image/jpeg', 'image/png'],
  foto: ['image/jpeg', 'image/png', 'image/webp'],
  plano: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
} as const;
export const TAMANO_MAXIMO = 10 * 1024 * 1024; // 10 MB

const EXT: Record<string, string> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
};

/** Firmas binarias para no confiar sólo en el content-type declarado por el navegador. */
function detectarMime(buf: Buffer): string | null {
  if (buf.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export interface Almacen {
  guardar(ruta: string, contenido: Buffer, mime: string): Promise<void>;
  leer(ruta: string): Promise<Buffer>;
}

class AlmacenLocal implements Almacen {
  private base = path.resolve(process.env.STORAGE_DIR ?? (process.env.VERCEL ? '/tmp/storage' : path.join(process.cwd(), 'storage')));
  private resolver(ruta: string) {
    const p = path.resolve(this.base, ruta);
    if (!p.startsWith(this.base + path.sep)) throw new ValidacionError('Ruta de archivo inválida.');
    return p;
  }
  async guardar(ruta: string, contenido: Buffer) {
    const p = this.resolver(ruta);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, contenido, { flag: 'wx' }); // nunca sobrescribe
  }
  async leer(ruta: string) {
    return fs.readFile(this.resolver(ruta));
  }
}

class AlmacenSupabase implements Almacen {
  private bucket = process.env.SUPABASE_BUCKET || 'expedientes';
  private async cliente() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('STORAGE_DRIVER=supabase requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.');
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(url, key, { auth: { persistSession: false } });
  }
  async guardar(ruta: string, contenido: Buffer, mime: string) {
    const c = await this.cliente();
    const { error } = await c.storage.from(this.bucket).upload(ruta, contenido, { contentType: mime, upsert: false });
    if (error) throw new Error(`Supabase Storage: ${error.message}`);
  }
  async leer(ruta: string) {
    const c = await this.cliente();
    const { data, error } = await c.storage.from(this.bucket).download(ruta);
    if (error || !data) throw new Error(`Supabase Storage: ${error?.message ?? 'sin datos'}`);
    return Buffer.from(await data.arrayBuffer());
  }
}

export const almacen: Almacen = process.env.STORAGE_DRIVER === 'supabase' ? new AlmacenSupabase() : new AlmacenLocal();

/** Valida tipo/tamaño y guarda con nombre único (las versiones anteriores nunca se sobrescriben). Devuelve la ruta. */
export async function guardarArchivo(
  categoria: keyof typeof TIPOS_PERMITIDOS,
  carpeta: string,
  archivo: { nombre: string; contenido: Buffer },
): Promise<string> {
  if (archivo.contenido.length === 0) throw new ValidacionError('El archivo está vacío.');
  if (archivo.contenido.length > TAMANO_MAXIMO) throw new ValidacionError('El archivo excede el tamaño máximo de 10 MB.');
  const mime = detectarMime(archivo.contenido);
  const permitidos = TIPOS_PERMITIDOS[categoria] as readonly string[];
  if (!mime || !permitidos.includes(mime))
    throw new ValidacionError(`Formato no permitido. Se aceptan: ${permitidos.map((m) => EXT[m].toUpperCase()).join(', ')}.`);
  const seguro = archivo.nombre.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60) || 'archivo';
  const ruta = `${carpeta}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${seguro}.${EXT[mime]}`;
  await almacen.guardar(ruta, archivo.contenido, mime);
  return ruta;
}

export function mimeDeRuta(ruta: string) {
  const ext = ruta.split('.').pop()?.toLowerCase();
  return Object.entries(EXT).find(([, e]) => e === ext)?.[0] ?? 'application/octet-stream';
}
