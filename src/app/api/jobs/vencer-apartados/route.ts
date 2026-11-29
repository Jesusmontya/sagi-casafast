import { NextResponse } from 'next/server';
import { vencerApartados } from '@/application/use-cases/atencion';

/** Endpoint para un programador externo (cron). Requiere CRON_SECRET en el encabezado Authorization: Bearer <secreto>. */
export async function POST(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get('authorization') !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const procesados = await vencerApartados();
  return NextResponse.json({ procesados: procesados.length, ids: procesados });
}
