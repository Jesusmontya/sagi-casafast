import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { BarraSuperior } from '@/components/layout/barra-superior';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await obtenerSesion();
  const avisos = await ConsultaController.notificaciones(s.actor, s.filtroSucursal);
  return (
    <div className="min-h-screen">
      <BarraSuperior
        usuario={{ nombre: s.usuario.nombre, correo: s.usuario.correo ?? '', rol: s.usuario.roles.join(', ') }}
        sucursales={s.sucursales.map((x) => ({ id: x.id, nombre: x.nombre, clave: x.clave, alcance: x.alcance }))}
        activa={s.vistaConsolidada ? 'todas' : s.sucursalActiva?.id ?? null}
        avisos={avisos.map((a) => ({ ...a, fecha: a.fecha.toISOString() }))}
      />
      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
