import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { actorActual } from './index';
import { ConsultaController } from '@/application/controllers';
import { AutorizacionError } from '@/domain/errors';

/** Sesión para páginas del servidor: valida en BD (usuario activo, rol…) y redirige a /login si no procede. */
export const obtenerSesion = cache(async () => {
  const actor = await actorActual();
  if (!actor) redirect('/login');
  try {
    const s = await ConsultaController.contextoSesion(actor);
    const elegida = (await cookies()).get('sucursal_activa')?.value;
    const principal = s.sucursales.find((x) => x.id === s.sucursalPrincipalId) ?? s.sucursales[0] ?? null;
    // Con varias sucursales y sin elección (o con "todas") se muestra la vista consolidada.
    const elegidaValida = s.sucursales.find((x) => x.id === elegida) ?? null;
    const consolidada = s.sucursales.length > 1 && !elegidaValida;
    const activa = elegidaValida ?? principal;
    return { actor, ...s, sucursalActiva: activa, filtroSucursal: consolidada ? undefined : activa?.id, vistaConsolidada: consolidada, tiene: (p: string) => s.usuario.permisos.includes(p) };
  } catch (e) {
    if (e instanceof AutorizacionError) redirect('/login?error=sesion');
    throw e;
  }
});
