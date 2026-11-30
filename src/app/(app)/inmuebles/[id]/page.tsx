import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { Aviso, BotonLink, Campo, Card, Dato, Encabezado, Insignia, fmtFecha, urlArchivo } from '@/components/shared/ui';
import { AccionEnModal, BotonAccion, BotonEnviar, FormAccion, InputArchivo } from '@/components/shared/formularios';
import { CamposCliente } from '@/components/shared/formularios-dinamicos';
import { CamposCondiciones, CamposDimensiones, CamposGenerales } from '@/components/inmuebles/campos-inmueble';
import { DISPONIBILIDAD_LABEL, cuerpoDescripcion, tituloInmueble } from '@/domain/entities/labels';
import { nombreRequisito } from '@/domain/rules/expediente';
import { esVigente } from '@/domain/rules/propietarios';
import { autorizarPropietarioAccion, editarAccion, inspeccionAccion, multimediaAccion, principalAccion, propietarioAccion, publicarAccion, retirarPublicacionAccion } from '../../acciones';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Pasa por el caso de uso para respetar permisos y sucursal (no revela datos fuera de ámbito).
  const s = await obtenerSesion();
  const i = await ConsultaController.fichaInmueble(s.actor, id).then((f) => f.inm).catch(() => null);
  return { title: i ? `${i.clave} · ${tituloInmueble(i.descripcion)}` : "Ficha de inmueble" };
}

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await obtenerSesion();
  const f = await ConsultaController.fichaInmueble(s.actor, id);
  const { inm, publicacion: pub } = f;
  const [caracts, faltantes, sucursales, clientes] = await Promise.all([
    ConsultaController.catalogoCaracteristicas(),
    pub?.estado === 'Activa' ? Promise.resolve([]) : ConsultaController.verificarPublicable(s.actor, id),
    ConsultaController.sucursalesOperables(s.actor),
    ConsultaController.clientes(s.actor),
  ]);
  const sucs = sucursales.map((x) => ({ id: x.sucursal_id, nombre: x.nombre }));
  if (!sucs.some((x) => x.id === inm.sucursal_id)) sucs.unshift({ id: inm.sucursal_id, nombre: inm.sucursal.nombre });
  // Sólo datos planos hacia componentes cliente (Decimal y relaciones no son serializables).
  const plano = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
  const { propiedades: _p, caracteristicas: _c, publicaciones: _pu, inspecciones: _i, expediente: _e, apartados: _a, operaciones: _o, multimedia: _m, captador: _ca, sucursal: _s, ...base } = inm;
  const valores = plano({ ...base, titulo: tituloInmueble(inm.descripcion), descripcion: cuerpoDescripcion(inm.descripcion), latitud: inm.latitud?.toString(), longitud: inm.longitud?.toString(), terreno_m2: Number(inm.terreno_m2), construccion_m2: Number(inm.construccion_m2) }) as never;
  const condiciones = pub ? plano({ ...pub, autorizador: undefined, precio: pub.precio.toString(), deposito: pub.deposito?.toString(), mantenimiento: pub.mantenimiento?.toString() }) as never : undefined;
  const valorCar = (cid: string) => inm.caracteristicas.find((c) => c.caracteristica_id === cid);
  const ultima = inm.inspecciones[0];
  const exp = inm.expediente;

  return (
    <>
      <Encabezado volver={{ href: '/inmuebles', texto: 'Volver al catálogo' }}
        titulo={<span className="flex flex-wrap items-center gap-2">Ficha de inmueble · {inm.clave} <Insignia estado={inm.disponibilidad}>{DISPONIBILIDAD_LABEL[inm.disponibilidad]}</Insignia>{f.documental && <Insignia estado={f.documental.completo ? 'Aprobado' : 'Pendiente'}>Docs {f.documental.aprobados}/{f.documental.total}</Insignia>}{pub && <Insignia estado={pub.estado}>Publicación {pub.estado.toLowerCase()}</Insignia>}</span>}
        subtitulo={tituloInmueble(inm.descripcion)}
        acciones={<>
          {f.puedeEditar && <button form="ficha" type="submit" className="h-9 rounded-md border border-borde bg-white px-4 text-sm font-medium text-marino hover:bg-slate-50">Guardar cambios</button>}
          {f.puedePublicar && pub?.estado === "Activa" && <BotonAccion action={retirarPublicacionAccion} campos={{ inmueble_id: id }} variante="peligro" tam="md" confirmar="¿Retirar la publicación del catálogo?">Retirar publicación</BotonAccion>}
          {f.puedePublicar && pub?.estado !== 'Activa' && (
            <FormAccion action={publicarAccion}><input type="hidden" name="inmueble_id" value={id} /><BotonEnviar variante="exito" pendiente="Validando…">Publicar en catálogo</BotonEnviar></FormAccion>
          )}
        </>} />
      {faltantes.length > 0 && <div className="mb-5"><Aviso tono="ambar" titulo="Requisitos pendientes para publicar"><ul className="list-disc pl-4">{faltantes.map((m) => <li key={m}>{m}</li>)}</ul></Aviso></div>}

      <div className="grid gap-5 lg:grid-cols-[65fr_35fr]">
        <FormAccion id="ficha" action={editarAccion} className="space-y-5" avisoArriba>
          <input type="hidden" name="inmueble_id" value={id} />
          <fieldset disabled={!f.puedeEditar} className="space-y-5">
            <Card titulo="Datos generales y ubicación"><CamposGenerales v={valores} sucursales={sucs} /></Card>
            <Card titulo="Dimensiones y características">
              <CamposDimensiones v={valores} />
              <p className="etiqueta mt-4">Características adicionales</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {caracts.map((c) => (
                  <label key={c.caracteristica_id} className="flex items-center gap-2 text-sm">
                    <input type="hidden" name="caract_ids" value={c.caracteristica_id} />
                    {c.tipo_valor === 'booleano'
                      ? <><input type="checkbox" name={`caract_${c.caracteristica_id}`} defaultChecked={!!valorCar(c.caracteristica_id)} />{c.nombre}</>
                      : <><span className="w-36 text-xs text-tenue">{c.nombre}{c.unidad ? ` (${c.unidad})` : ''}</span><input name={`caract_${c.caracteristica_id}`} type={c.tipo_valor === 'numero' ? 'number' : 'text'} min={0} defaultValue={valorCar(c.caracteristica_id)?.valor_numero?.toString() ?? valorCar(c.caracteristica_id)?.valor_texto ?? ''} className="campo h-8" /></>}
                  </label>
                ))}
              </div>
            </Card>
            <Card titulo="Condiciones de publicación"><CamposCondiciones v={condiciones} /></Card>
          </fieldset>
          {f.puedeEditar && <div className="flex justify-end"><BotonEnviar>Guardar cambios</BotonEnviar></div>}
        </FormAccion>

        <div className="space-y-5">
          <Card titulo="Propietarios" accion={f.puedeEditar && (
            <AccionEnModal boton="+ Agregar" tam="sm" titulo="Agregar propietario" action={propietarioAccion}>
              <input type="hidden" name="inmueble_id" value={id} />
              <CamposCliente conIdentificacion clientes={clientes.map((c) => ({ id: c.usuario_id, texto: c.usuario.nombre }))} />
              <div className="grid grid-cols-2 gap-3"><Campo etiqueta="Porcentaje"><input name="porcentaje" type="number" step="0.01" min={0.01} max={100} required className="campo" /></Campo><Campo etiqueta="Vigente desde"><input name="fecha_inicio" type="date" required className="campo" /></Campo></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoriza" /> Autoriza la comercialización</label>
              <InputArchivo name="evidencia" etiqueta="Evidencia de autorización" />
            </AccionEnModal>
          )}>
            <ul className="divide-y divide-borde text-sm">
              {inm.propiedades.map((p) => (
                <li key={p.cliente_id + p.fecha_inicio.toISOString()} className="py-2.5">
                  <div className="flex justify-between gap-2"><span className="font-medium">{p.cliente.usuario.nombre}</span><span className="font-semibold text-marino">{p.porcentaje.toString()}%</span></div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-tenue">
                    <span>{fmtFecha(p.fecha_inicio)} – {p.fecha_fin ? fmtFecha(p.fecha_fin) : 'vigente'}</span>
                    {!esVigente(p) ? <Insignia tono="gris">Histórico</Insignia> : p.autorizacion_comercializacion ? <Insignia tono="verde">Autorizó</Insignia> : <Insignia tono="rojo">Sin autorización</Insignia>}
                    {p.evidencia_autorizacion && <a href={urlArchivo(p.evidencia_autorizacion)!} target="_blank" className="text-marino underline">evidencia</a>}
                    {f.puedeEditar && esVigente(p) && !p.autorizacion_comercializacion && (
                      <AccionEnModal boton="Registrar autorización" tam="sm" variante="fantasma" titulo={`Autorización de ${p.cliente.usuario.nombre}`} action={autorizarPropietarioAccion}>
                        <input type="hidden" name="inmueble_id" value={id} /><input type="hidden" name="cliente_id" value={p.cliente_id} /><input type="hidden" name="fecha_inicio" value={p.fecha_inicio.toISOString()} />
                        <InputArchivo name="evidencia" etiqueta="Evidencia firmada" requerido />
                      </AccionEnModal>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className={`mt-3 text-sm font-semibold ${f.totalPropietarios === 100 ? 'text-exito' : 'text-red-700'}`}>Total vigente: {f.totalPropietarios.toFixed(2)}% {f.totalPropietarios !== 100 && '— debe sumar 100 %'}</p>
          </Card>

          <Card titulo="Multimedia" accion={f.puedeEditar && (
            <AccionEnModal boton="+ Cargar" tam="sm" titulo="Cargar foto o plano" action={multimediaAccion}>
              <input type="hidden" name="inmueble_id" value={id} />
              <Campo etiqueta="Tipo"><select name="tipo" className="campo"><option value="foto">Foto</option><option value="plano">Plano</option></select></Campo>
              <InputArchivo name="archivo" aceptar=".jpg,.jpeg,.png,.webp,.pdf" requerido />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="principal" /> Imagen principal</label>
            </AccionEnModal>
          )}>
            {inm.multimedia.length === 0 ? <p className="text-sm text-tenue">Sin fotos ni planos.</p> : (
              <div className="grid grid-cols-3 gap-2">
                {inm.multimedia.map((m) => (
                  <div key={m.multimedia_id} className={`relative aspect-square overflow-hidden rounded border ${m.es_principal ? 'col-span-3 aspect-[16/9] border-marino' : 'border-borde'}`}>
                    <a href={urlArchivo(m.ruta)!} target="_blank" className="block h-full w-full">
                    {m.ruta.endsWith('.pdf') ? <span className="grid h-full place-items-center text-xs text-tenue">Plano PDF</span> : <img src={urlArchivo(m.ruta)!} alt={m.tipo} className="h-full w-full object-cover" />}
                    <span className="absolute bottom-1 left-1 rounded bg-white/90 px-1.5 text-[10px] font-medium">{m.es_principal ? 'Principal' : m.tipo}</span>
                    </a>
                    {f.puedeEditar && !m.es_principal && m.tipo === "foto" && <BotonAccion action={principalAccion} campos={{ multimedia_id: m.multimedia_id }} className="absolute right-1 top-1">Hacer principal</BotonAccion>}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card titulo="Inspección y validación" accion={f.puedeInspeccionar && (
            <AccionEnModal boton="Registrar inspección" tam="sm" titulo="Registrar inspección física" action={inspeccionAccion}>
              <input type="hidden" name="inmueble_id" value={id} />
              <Campo etiqueta="Fecha"><input name="fecha" type="datetime-local" required className="campo" /></Campo>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="habitable" /> El inmueble es habitable</label>
              <Campo etiqueta="Observaciones"><textarea name="observaciones" required className="campo" /></Campo>
              <InputArchivo name="evidencia" etiqueta="Evidencia" requerido />
            </AccionEnModal>
          )}>
            <dl className="grid grid-cols-2 gap-3">
              <Dato etiqueta="Última inspección">{ultima ? fmtFecha(ultima.fecha) : 'Sin registro'}</Dato>
              <Dato etiqueta="Habitabilidad">{ultima ? (ultima.habitable ? 'Habitable' : 'No habitable') : '—'}</Dato>
              <Dato etiqueta="Vigente para renta">{f.inspeccionVigente?.habitable ? 'Sí' : 'No'}</Dato>
              <Dato etiqueta="Expediente">{exp?.folio}</Dato>
            </dl>
            {ultima && <p className="mt-2 text-xs text-tenue">{ultima.observaciones} — {ultima.empleado.usuario.nombre}</p>}
          </Card>

          {exp && (
            <Card titulo={`Expediente documental ${exp.folio}`} accion={<BotonLink href={`/expedientes?exp=${exp.expediente_id}`} tam="sm" variante="secundario">Ver expediente</BotonLink>}>
              <ul className="space-y-1.5 text-sm">
                {f.requisitosCaptacion.map((r) => {
                  const d = exp.documentos.find((x) => x.tipo === r.tipo);
                  return <li key={r.tipo} className="flex items-center justify-between gap-2"><span>{r.nombre}</span><Insignia estado={d?.estado_revision ?? 'Pendiente'}>{d?.estado_revision ?? 'Sin cargar'}</Insignia></li>;
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
