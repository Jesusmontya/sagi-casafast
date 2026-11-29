import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { Campo, Card, Encabezado, Insignia, fmtFecha } from '@/components/shared/ui';
import { AccionEnModal, BotonAccion } from '@/components/shared/formularios';
import { describirCriterios, CriteriosBusqueda } from '@/domain/rules/alertas';
import { PERMISOS } from '@/domain/enums';
import { alertaAccion, consentimientoAccion, toggleAlertaAccion } from '../../acciones';

export const metadata = { title: 'Alertas de búsqueda' };

export default async function Alertas() {
  const s = await obtenerSesion();
  const clientes = await ConsultaController.alertas(s.actor, s.filtroSucursal);
  const gestiona = s.tiene(PERMISOS.ALERTA_GESTIONAR);
  return (
    <>
      <Encabezado titulo="Alertas de búsqueda y consentimientos" subtitulo="Sólo se crean alertas para clientes con consentimiento vigente del aviso de privacidad." volver={{ href: '/clientes', texto: 'Clientes y seguimientos' }} />
      <div className="grid gap-4 lg:grid-cols-2">
        {clientes.map((c) => (
          <Card key={c.usuario_id} titulo={c.usuario.nombre} subtitulo={c.vigente ? `Consentimiento vigente · aviso ${c.vigente.version_aviso} · ${fmtFecha(c.vigente.fecha)} · ${c.vigente.medio}` : 'Sin consentimiento vigente para alertas'}
            accion={gestiona && <>
              <AccionEnModal boton="Consentimiento" tam="sm" titulo={`Consentimiento de ${c.usuario.nombre}`} action={consentimientoAccion}>
                <input type="hidden" name="cliente_id" value={c.usuario_id} />
                <Campo etiqueta="Decisión"><select name="aceptado" className="campo"><option value="true">Acepta recibir alertas</option><option value="false">Revoca / no acepta</option></select></Campo>
                <Campo etiqueta="Versión del aviso"><input name="version_aviso" defaultValue="AP-2026.1" className="campo" /></Campo>
                <Campo etiqueta="Medio"><select name="medio" className="campo"><option>presencial</option><option>telefono</option><option>correo</option><option>portal</option></select></Campo>
              </AccionEnModal>
              <AccionEnModal boton="+ Alerta" tam="sm" variante="primario" deshabilitado={!c.vigente} titulo="Nueva alerta" action={alertaAccion}>
                <input type="hidden" name="cliente_id" value={c.usuario_id} />
                <div className="grid grid-cols-2 gap-3">
                  <Campo etiqueta="Zona"><input name="colonia" className="campo" /></Campo>
                  <Campo etiqueta="Tipo"><select name="tipo" className="campo"><option value="">Cualquiera</option>{['Casa', 'Departamento', 'Local', 'Terreno'].map((t) => <option key={t}>{t}</option>)}</select></Campo>
                  <Campo etiqueta="Modalidad"><select name="modalidad" className="campo"><option value="">Cualquiera</option><option>Venta</option><option>Renta</option></select></Campo>
                  <Campo etiqueta="Precio máximo"><input name="precioMax" type="number" step="0.01" min={0} className="campo" /></Campo>
                  <Campo etiqueta="Recámaras mín."><input name="recamarasMin" type="number" min={0} className="campo" /></Campo>
                </div>
              </AccionEnModal>
            </>}>
            {c.alertas.length === 0 ? <p className="text-sm text-tenue">Sin alertas.</p> : (
              <ul className="divide-y divide-borde">
                {c.alertas.map((a) => (
                  <li key={a.alerta_id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span>{describirCriterios(a.criterios_json as CriteriosBusqueda)} <span className="text-xs text-tenue">· {fmtFecha(a.fecha)}</span></span>
                    <span className="flex items-center gap-2"><Insignia estado={a.activa ? 'Activa' : 'Retirada'}>{a.activa ? 'Activa' : 'Inactiva'}</Insignia>
                      {gestiona && <BotonAccion action={toggleAlertaAccion} campos={{ alerta_id: a.alerta_id, activa: String(!a.activa) }}>{a.activa ? 'Desactivar' : 'Activar'}</BotonAccion>}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
