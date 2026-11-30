import { NextResponse } from 'next/server';
import { fotoPublica } from '@/application/use-cases/catalogo-publico';
import { almacen, mimeDeRuta } from '@/infrastructure/storage/storage.service';

/** Sirve sin sesión únicamente fotos de inmuebles con publicación activa. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ruta = await fotoPublica(id);
  if (!ruta) return new NextResponse('No encontrado', { status: 404 });
  if (ruta.startsWith('http')) return NextResponse.redirect(ruta);
  try {
    const contenido = await almacen.leer(ruta);
    return new NextResponse(new Uint8Array(contenido), { headers: { 'Content-Type': mimeDeRuta(ruta), 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return new NextResponse('No encontrado', { status: 404 });
  }
}
