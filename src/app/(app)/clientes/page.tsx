import Link from 'next/link';
import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { BotonLink, Campo, Card, Dato, Encabezado, Insignia, Vacio, cx, fmtFecha, fmtMoneda, SinPermiso } from '@/components/shared/ui';
import { AccionEnModal, FormAccion, BotonEnviar } from '@/components/shared/formularios';
import { ESTADO_SOLICITUD_LABEL, TIPO_SOLICITUD_LABEL, tituloInmueble } from '@/domain/entities/labels';
import { describirCriterios, CriteriosBusqueda } from '@/domain/rules/alertas';
import { PERMISOS, TIPOS_INTERACCION } from '@/domain/enums';
import { apartarAccion, cancelarApartadoAccion, iniciarOperacionAccion, interaccionAccion, solicitudAccion, visitaAccion } from '../acciones';
import crypto from 'node:crypto';

export const metadata = { title: 'Clientes y seguimientos' };
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; s?: string; nueva?: string }> }) {
  const s = await obtenerSesion();
  if (!s.tiene(PERMISOS.SOLICITUD_CONSULTAR)) return <SinPermiso />;
  const { q = '', s: sel } = await searchParams;
  const lista = await ConsultaController.listarSolicitudes(s.actor, q);
  const actualId = sel ?? lista[0]?.solicitud_id;
  const det = actualId ? await ConsultaController.detalleSolicitud(s.actor, actualId) : null;
  const [clientes, inmuebles, sucursales] = await Promise.all([ConsultaController.clientes(s.actor), ConsultaController.inmuebles(s.actor), ConsultaController.sucursalesOperables(s.actor)]);

  return (
    <>
      <Encabezado titulo="Clientes y seguimientos" subtitulo="Solicitudes activas, bitácora de interacciones, visitas y alertas."
        acciones={<>
          <BotonLink href="/clientes/alertas" variante="secundario">Alertas de búsqueda</BotonLink>
          {s.tiene(PERMISOS.SOLICITUD_CREAR) && (
            <AccionEnModal boton="Nueva solicitud" variante="primario" titulo="Nueva solicitud" action={solicitudAccion} redirigir={(r) => `/clientes?s=${(r.datos as { solicitud_id: string }).solicitud_id}`}>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Tipo"><select name="tipo" className="campo">{Object.entries(TIPO_SOLICITUD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
                <Campo etiqueta="Sucursal"><select name="sucursal_id" defaultValue={s.sucursalActiva?.id} className="campo">{sucursales.map((x) => <option key={x.sucursal_id} value={x.sucursal_id}>{x.nombre}</option>)}</select></Campo>
              </div>
              <Campo etiqueta="Cliente existente"><select name="cliente_id" className="campo"><option value="">— Registrar nuevo —</option>{clientes.map((c) => <option key={c.usuario_id} value={c.usuario_id}>{c.usuario.nombre}</option>)}</select></Campo>
              <div className="grid grid-cols-3 gap-3"><Campo etiqueta="Nombre (nuevo)"><input name="nombre" className="campo" /></Campo><Campo etiqueta="Teléfono"><input name="telefono" className="campo" /></Campo><Campo etiqueta="Correo"><input name="correo" type="email" className="campo" /></Campo></div>
              <Campo etiqueta="Inmueble (opcional para búsquedas)"><select name="inmueble_id" className="campo"><option value="">— Búsqueda abierta —</option>{inmuebles.map((i) => <option key={i.inmueble_id} value={i.inmueble_id}>{i.clave} · {tituloInmueble(i.descripcion)}</option>)}</select></Campo>
              <p className="etiqueta">Criterios de búsqueda</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <input name="colonia" placeholder="Zona" className="campo" />
                <select name="c_tipo" className="campo"><option value="">Tipo</option>{['Casa', 'Departamento', 'Local', 'Terreno'].map((t) => <option key={t}>{t}</option>)}</select>
                <select name="c_modalidad" className="campo"><option value="">Modalidad</option><option>Venta</option><option>Renta</option></select>
                <input name="precioMax" type="number" min={0} placeholder="Precio máx." className="campo" />
              </div>
            </AccionEnModal>
          )}
        </>} />

      <div className="grid gap-5 lg:grid-cols-[30fr_70fr]">
        <Card titulo="Solicitudes activas" padding={false}>
          <form className="border-b border-borde p-3"><input name="q" defaultValue={q} placeholder="Buscar cliente o clave..." className="campo" /></form>
          <ul className="max-h-[70vh] divide-y divide-borde overflow-y-auto">
            {lista.length === 0 && <li className="p-6 text-center text-sm text-tenue">Sin solicitudes.</li>}
            {lista.map((x) => (
              <li key={x.solicitud_id}>
                <Link href={`/clientes?s=${x.solicitud_id}${q ? `&q=${q}` : ''}`} className={cx('block px-4 py-3 hover:bg-slate-50', x.solicitud_id === actualId && 'bg-marino-50 border-l-2 border-marino')}>
                  <div className="flex items-center justify-between"><span className="text-sm font-semibold text-marino">{x.folio}</span><Insignia estado={x.estado}>{ESTADO_SOLICITUD_LABEL[x.estado]}</Insignia></div>
                  <p className="text-sm font-medium">{x.cliente.usuario.nombre}</p>
                  <p className="text-xs text-tenue"><Insignia estado={x.tipo}>{TIPO_SOLICITUD_LABEL[x.tipo]}</Insignia> {x.inmueble ? `${x.inmueble.clave} · ${tituloInmueble(x.inmueble.descripcion)}` : describirCriterios(x.criterios_json as CriteriosBusqueda)}</p>
                  <p className="mt-0.5 text-[11px] text-tenue">Asesor: {x.seguimiento?.asesor.usuario.nombre}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {!det ? <Vacio titulo="Selecciona una solicitud" /> : <Detalle det={det} inmuebles={inmuebles} />}
      </div>
    </>
  );
}

async function Detalle({ det, inmuebles }: { det: Awaited<ReturnType<typeof ConsultaController.detalleSolicitud>>; inmuebles: { inmueble_id: string; clave: string; descripcion: string }[] }) {
  const { s: sol, puede } = det;
  const pub = sol.inmueble?.publicaciones[0];
  const vigente = sol.apartados.find((a) => a.estado === 'Vigente');
  const opActiva = sol.operaciones.find((o) => o.operacion.estado !== 'Cancelada');
  const hoy = new Date();
  const conInmueble = !!sol.inmueble_id && (sol.tipo === 'compra' || sol.tipo === 'rentar');
  return (
    <div className="space-y-5">
      <Card titulo={`${sol.folio} · ${sol.cliente.usuario.nombre}`} accion={<>
        {puede.apartar && conInmueble && !vigente && (
          <AccionEnModal boton="Apartar inmueble" tam="sm" titulo={`Apartar ${sol.inmueble?.clave}`} action={apartarAccion} botonEnviar="Confirmar apartado">
            <input type="hidden" name="solicitud_id" value={sol.solicitud_id} />
            <Campo etiqueta="Inicio"><input name="inicio" type="datetime-local" defaultValue={local(hoy)} required className="campo" /></Campo>
            <Campo etiqueta="Vencimiento" ayuda="Máximo 30 días."><input name="vencimiento" type="datetime-local" defaultValue={local(new Date(hoy.getTime() + 7 * 864e5))} required className="campo" /></Campo>
          </AccionEnModal>
        )}
        {puede.cancelarApartado && vigente && !opActiva?.operacion.estado.includes('Cerrada') && (
          <AccionEnModal boton="Cancelar apartado" tam="sm" variante="peligro" titulo={`Cancelar ${vigente.folio}`} action={cancelarApartadoAccion} botonEnviar="Cancelar apartado" varianteEnviar="peligro">
            <input type="hidden" name="apartado_id" value={vigente.apartado_id} />
            <Campo etiqueta="Motivo (obligatorio)"><textarea name="motivo" required minLength={5} className="campo" /></Campo>
          </AccionEnModal>
        )}
        {puede.iniciarOperacion && conInmueble && !opActiva && (
          <AccionEnModal boton="Iniciar operación" tam="sm" variante="primario" titulo="Iniciar operación" action={iniciarOperacionAccion} botonEnviar="Iniciar" redirigir={(r) => `/expedientes?op=${(r.datos as { operacion_id: string }).operacion_id}`}>
            <input type="hidden" name="solicitud_id" value={sol.solicitud_id} />
            <input type="hidden" name="clave_idempotencia" value={crypto.randomUUID()} />
            <p className="text-sm">Se creará una operación de {sol.tipo === 'compra' ? 'venta' : 'arrendamiento'} en proceso sobre {sol.inmueble?.clave}, con su expediente comercial.</p>
          </AccionEnModal>
        )}
        {opActiva && <BotonLink href={`/expedientes?op=${opActiva.operacion_id}`} tam="sm" variante="secundario">{opActiva.operacion.folio}</BotonLink>}
      </>}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Dato etiqueta="Modalidad">{TIPO_SOLICITUD_LABEL[sol.tipo]}</Dato>
          <Dato etiqueta="Inmueble">{sol.inmueble ? `${sol.inmueble.clave}` : describirCriterios(sol.criterios_json as CriteriosBusqueda)}</Dato>
          <Dato etiqueta="Precio">{pub ? fmtMoneda(pub.precio, pub.moneda) : '—'}</Dato>
          <Dato etiqueta="Teléfono">{sol.cliente.usuario.telefono}</Dato>
          <Dato etiqueta="Asesor">{sol.seguimiento?.asesor.usuario.nombre}</Dato>
          <Dato etiqueta="Estado"><Insignia estado={sol.estado}>{ESTADO_SOLICITUD_LABEL[sol.estado]}</Insignia></Dato>
          <Dato etiqueta="Apartado">{vigente ? `${vigente.folio} · vence ${fmtFecha(vigente.vencimiento)}` : '—'}</Dato>
          <Dato etiqueta="Alertas">{det.consentimiento ? 'Consentimiento vigente' : 'Sin consentimiento'}</Dato>
        </dl>
        {!sol.inmueble_id && <p className="mt-3 text-xs text-tenue">Búsqueda sin inmueble vinculado: no se puede apartar. Usa alertas de búsqueda.</p>}
      </Card>

      {puede.atender && sol.seguimiento?.estado === 'Abierto' && (
        <Card titulo="Registrar interacción o visita">
          <AccionInteraccion solicitudId={sol.solicitud_id} inmuebles={inmuebles} inmuebleId={sol.inmueble_id} />
        </Card>
      )}

      <Card titulo="Historial de seguimiento">
        {!sol.seguimiento?.interacciones.length ? <p className="text-sm text-tenue">Sin interacciones.</p> : (
          <ol className="relative space-y-4 border-l border-borde pl-5">
            {sol.seguimiento.interacciones.map((i) => (
              <li key={i.interaccion_id} className="relative">
                <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-marino" />
                <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">{i.tipo}</span>{i.visita && <Insignia estado={i.visita.estado} />}<span className="text-xs text-tenue">{fmtFecha(i.fecha, true)} · {i.empleado.usuario.nombre}</span></div>
                <p className="text-sm text-texto">{i.descripcion}</p>
                {i.proxima_accion && <p className="text-xs text-tenue">Próxima acción: {i.proxima_accion}{i.proxima_fecha && ` · ${fmtFecha(i.proxima_fecha)}`}</p>}
                {i.visita?.resultado && <p className="text-xs text-tenue">Resultado: {i.visita.resultado}</p>}
                {i.visita?.estado === 'Programada' && puede.atender && (
                  <AccionEnModal boton="Registrar resultado" tam="sm" variante="fantasma" titulo="Resultado de la visita" action={visitaAccion}>
                    <input type="hidden" name="visita_id" value={i.visita.visita_id} />
                    <Campo etiqueta="Estado"><select name="estado" className="campo"><option>Realizada</option><option>Cancelada</option></select></Campo>
                    <Campo etiqueta="Resultado"><textarea name="resultado" required className="campo" /></Campo>
                  </AccionEnModal>
                )}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}

function AccionInteraccion({ solicitudId, inmuebles, inmuebleId }: { solicitudId: string; inmuebles: { inmueble_id: string; clave: string }[]; inmuebleId: string | null }) {
  return (
    <FormAccion action={interaccionAccion} resetear className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <input type="hidden" name="solicitud_id" value={solicitudId} />
      <Campo etiqueta="Tipo de interacción"><select name="tipo" className="campo">{TIPOS_INTERACCION.map((t) => <option key={t}>{t}</option>)}</select></Campo>
      <Campo etiqueta="Fecha y hora"><input name="fecha" type="datetime-local" required className="campo" /></Campo>
      <Campo etiqueta="Inmueble (visitas)"><select name="inmueble_id" defaultValue={inmuebleId ?? ''} className="campo"><option value="">—</option>{inmuebles.map((i) => <option key={i.inmueble_id} value={i.inmueble_id}>{i.clave}</option>)}</select></Campo>
      <Campo etiqueta="Próxima acción"><input name="proxima_accion" className="campo" /></Campo>
      <Campo etiqueta="Próxima fecha"><input name="proxima_fecha" type="datetime-local" className="campo" /></Campo>
      <Campo etiqueta="Notas" className="sm:col-span-2 lg:col-span-3"><textarea name="descripcion" required rows={2} className="campo" /></Campo>
      <div className="sm:col-span-2 lg:col-span-3 flex justify-end"><BotonEnviar>Registrar</BotonEnviar></div>
    </FormAccion>
  );
}
