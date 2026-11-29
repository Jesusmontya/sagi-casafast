import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { Card, Encabezado, SinPermiso, claseBoton, fmtFecha, fmtMoneda } from '@/components/shared/ui';
import { BotonAccion } from '@/components/shared/formularios';
import { PERMISOS } from '@/domain/enums';
import { permisoAccion } from '../acciones';

export const metadata = { title: 'Tablero gerencial' };

export default async function Gerencia({ searchParams }: { searchParams: Promise<{ sucursal?: string; desde?: string; hasta?: string }> }) {
  const s = await obtenerSesion();
  if (!s.tiene(PERMISOS.GERENCIA_CONSULTAR)) return <><Encabezado titulo="Tablero gerencial y rendimiento" /><SinPermiso texto="El tablero gerencial está disponible para el rol Gerente." /></>;
  const p = await searchParams;
  const filtro = { sucursalId: p.sucursal || undefined, desde: p.desde ? new Date(p.desde) : undefined, hasta: p.hasta ? new Date(p.hasta) : undefined };
  const g = ConsultaController.gerencial;
  const [k, suc, ase, aud, matriz] = await Promise.all([
    g.kpis(s.actor, filtro), g.resumenPorSucursales(s.actor, filtro), g.rendimientoAsesores(s.actor, filtro),
    s.tiene(PERMISOS.AUDITORIA_CONSULTAR) ? g.auditoria(s.actor, filtro, 30) : Promise.resolve(null),
    ConsultaController.matrizPermisos(s.actor),
  ]);
  return (
    <>
      <Encabezado titulo="Tablero gerencial y rendimiento" subtitulo="Consolidado operativo por sucursales, inventario y productividad de asesores." />
      <form className="mb-6 grid gap-3 rounded-lg border border-borde bg-white p-4 sm:grid-cols-4">
        <select name="sucursal" defaultValue={p.sucursal ?? ''} className="campo"><option value="">Todas las sucursales</option>{s.sucursales.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        <input type="date" name="desde" defaultValue={p.desde} className="campo" aria-label="Fecha inicial" />
        <input type="date" name="hasta" defaultValue={p.hasta} className="campo" aria-label="Fecha final" />
        <button className={claseBoton()}>Aplicar</button>
      </form>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[['Inmuebles activos', k.inmueblesActivos], ['Solicitudes activas', k.solicitudesActivas], ['Operaciones cerradas', k.operacionesCerradas], ['Monto total cerrado', fmtMoneda(k.montoCerrado)]].map(([t, v]) => (
          <div key={t as string} className="rounded-lg border border-borde bg-white p-5"><p className="text-xs font-medium text-tenue">{t}</p><p className="mt-1 text-2xl font-semibold text-marino">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card titulo="Resumen por sucursales" padding={false}>
          <div className="overflow-x-auto"><table className="tabla"><thead><tr><th>Sucursal</th><th>Inventario</th><th>Publicaciones</th><th>Apartados</th><th>Cerradas</th><th>Monto</th></tr></thead>
            <tbody>{suc.map((x) => <tr key={x.sucursalId}><td className="font-medium">{x.nombre}</td><td>{x.inventario}</td><td>{x.publicaciones}</td><td>{x.apartados}</td><td>{x.cerradas}</td><td>{fmtMoneda(x.monto)}</td></tr>)}</tbody></table></div>
        </Card>
        <Card titulo="Rendimiento de asesores" subtitulo="Conversión = operaciones cerradas ÷ solicitudes atendidas (seguimientos abiertos en el periodo) × 100" padding={false}>
          <div className="overflow-x-auto"><table className="tabla"><thead><tr><th>Asesor</th><th>Atendidas</th><th>Visitas</th><th>Cerradas</th><th>Conversión</th></tr></thead>
            <tbody>{ase.map((x) => <tr key={x.asesorId}><td className="font-medium">{x.nombre} <span className="text-xs text-tenue">{x.sucursal}</span></td><td>{x.atendidas}</td><td>{x.visitas}</td><td>{x.cerradas}</td><td>{x.tasa}%</td></tr>)}</tbody></table></div>
        </Card>
      </div>
      {aud && (
        <Card titulo="Auditoría reciente" className="mt-5" padding={false}>
          <div className="overflow-x-auto"><table className="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Registro</th><th>Detalle</th></tr></thead>
            <tbody>{aud.map((a) => <tr key={a.auditoria_id}><td className="whitespace-nowrap text-xs">{fmtFecha(a.fecha, true)}</td><td>{a.usuario.nombre}</td><td className="font-mono text-xs">{a.accion}</td><td>{a.entidad}</td><td className="max-w-32 truncate font-mono text-[11px]">{a.registro_id}</td><td className="max-w-md truncate text-xs text-tenue">{a.detalle}</td></tr>)}</tbody></table></div>
        </Card>
      )}
      <Card titulo="Roles y permisos" subtitulo={matriz.puedeAdministrar ? 'Activa o retira permisos por rol. Cada cambio queda auditado.' : 'Consulta (requiere permisos.administrar para modificar).'} className="mt-5" padding={false}>
        <div className="overflow-x-auto"><table className="tabla"><thead><tr><th>Permiso</th>{matriz.roles.map((r) => <th key={r.rol_id}>{r.nombre}</th>)}</tr></thead>
          <tbody>{matriz.permisos.map((pm) => (
            <tr key={pm.permiso_id}><td><span className="font-mono text-xs">{pm.codigo}</span><p className="text-[11px] text-tenue">{pm.descripcion}</p></td>
              {matriz.roles.map((r) => {
                const tiene = r.permisos.some((x) => x.permiso_id === pm.permiso_id);
                return <td key={r.rol_id}>{matriz.puedeAdministrar
                  ? <BotonAccion action={permisoAccion} campos={{ rol_id: r.rol_id, permiso_id: pm.permiso_id, otorgar: String(!tiene) }} variante={tiene ? 'exito' : 'secundario'}>{tiene ? '✓ Sí' : 'No'}</BotonAccion>
                  : tiene ? '✓' : '—'}</td>;
              })}</tr>
          ))}</tbody></table></div>
      </Card>
    </>
  );
}
