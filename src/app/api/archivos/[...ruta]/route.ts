import { NextResponse } from 'next/server';
import { actorActual } from '@/lib/auth';
import { autorizacion } from '@/application/services/autorizacion.service';
import { almacen, mimeDeRuta } from '@/infrastructure/storage/storage.service';
import { prisma } from '@/infrastructure/database/prisma';
import { PERMISOS } from '@/domain/enums';
import { AutorizacionError } from '@/domain/errors';
import { pdfDemo, pngDemo } from '../../../../../prisma/seed-assets';

/**
 * Sirve archivos del almacenamiento documental sólo a empleados autenticados.
 * Expedientes y evidencias de operaciones requieren además "documento.consultar" y ámbito sobre la sucursal.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ ruta: string[] }> }) {
  const { ruta } = await params;
  const path = ruta.map(decodeURIComponent).join('/');
  try {
    const ctx = await autorizacion.validarSesion(await actorActual());
    if (!ctx.esEmpleado) return new NextResponse('No autorizado', { status: 403 });
    const restringido = /(^|\/)(expedientes|operaciones|autorizaciones|inspecciones)\//.test(path);
    if (restringido) {
      if (!ctx.permisos.has(PERMISOS.DOCUMENTO_CONSULTAR)) return new NextResponse('Sin permiso', { status: 403 });
      const sucursal = await sucursalDeArchivo(path);
      if (sucursal && !autorizacion.puedeConsultar(ctx, sucursal)) return new NextResponse('Fuera de ámbito', { status: 403 });
    }
    const contenido = await almacen.leer(path).catch((e) => {
      // En Vercel el almacenamiento local es efímero: los documentos de demostración se regeneran al vuelo.
      if (!path.startsWith('seed/')) throw e;
      const nombre = path.split('/').pop()!.replace(/\.\w+$/, '').replaceAll('_', ' ');
      return path.endsWith('.png') ? pngDemo(210, 'plano') : pdfDemo(`Documento de demostración: ${nombre}`);
    });
    return new NextResponse(new Uint8Array(contenido), {
      headers: { 'Content-Type': mimeDeRuta(path), 'Cache-Control': 'private, max-age=300', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (e) {
    if (e instanceof AutorizacionError) return new NextResponse(e.message, { status: ['SIN_SESION', 'USUARIO_INACTIVO'].includes(e.code) ? 401 : 403 });
    return new NextResponse('No encontrado', { status: 404 });
  }
}

async function sucursalDeArchivo(ruta: string): Promise<string | null> {
  const doc = await prisma.documento.findFirst({ where: { ruta }, include: { expediente: { include: { inmueble: true, seguimiento: { include: { solicitud: true } } } } } });
  if (doc) return doc.expediente.inmueble?.sucursal_id ?? doc.expediente.seguimiento?.solicitud.sucursal_id ?? null;
  const ev = await prisma.evaluacionExterna.findFirst({ where: { evidencia: ruta }, include: { expediente: { include: { seguimiento: { include: { solicitud: true } } } } } });
  if (ev) return ev.expediente.seguimiento?.solicitud.sucursal_id ?? null;
  const m = ruta.match(/inmuebles\/(CF-\d+)\//);
  if (m) return (await prisma.inmueble.findUnique({ where: { clave: m[1] } }))?.sucursal_id ?? null;
  const o = ruta.match(/operaciones\/(OP-\d+)/);
  if (o) return (await prisma.operacion.findUnique({ where: { folio: o[1] } }))?.sucursal_id ?? null;
  return null;
}
