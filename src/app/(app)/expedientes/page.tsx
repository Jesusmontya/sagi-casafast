import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { Aviso, Campo, Card, Dato, Encabezado, Insignia, Vacio, claseBoton, fmtFecha, fmtMoneda, urlArchivo, SinPermiso } from '@/components/shared/ui';
import { AccionEnModal, BotonAccion, BotonEnviar, FormAccion, InputArchivo } from '@/components/shared/formularios';
import { ESTADO_EXPEDIENTE_LABEL, ESTADO_OPERACION_LABEL, tituloInmueble } from '@/domain/entities/labels';
import { nombreRequisito } from '@/domain/rules/expediente';
import { PERMISOS } from '@/domain/enums';
import { avanceAccion, cerrarAccion, documentoAccion, evaluacionAccion, revisarAccion } from '../acciones';

export const metadata = { title: 'Expedientes y operaciones' };
const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default async function Expedientes({ searchParams }: { searchParams: Promise<{ op?: string; exp?: string }> }) {
  const s = await obtenerSesion();
  if (!s.tiene(PERMISOS.OPERACION_CONSULTAR) && !s.tiene(PERMISOS.DOCUMENTO_CONSULTAR)) return <SinPermiso />;
  const p = await searchParams;
  const [ops, capt] = await Promise.all([
    s.tiene(PERMISOS.OPERACION_CONSULTAR) ? ConsultaController.operaciones(s.actor) : [],
    s.tiene(PERMISOS.DOCUMENTO_CONSULTAR) ? ConsultaController.expedientesCaptacion(s.actor) : [],
  ]);
  const opId = p.exp ? null : p.op ?? ops[0]?.operacion_id;
  const det = opId ? await ConsultaController.detalleOperacion(s.actor, opId) : null;
  const expId = p.exp ?? det?.op.expediente_id;
  const exp = expId && s.tiene(PERMISOS.DOCUMENTO_CONSULTAR) ? await ConsultaController.detalleExpediente(s.actor, expId) : null;
  const faltantes = det && det.op.estado === 'EnProceso' ? await ConsultaController.verificarCierre(s.actor, det.op.operacion_id) : [];
  const externos = await ConsultaController.participantesExternos();
  const actual = p.exp ? `exp:${p.exp}` : opId ? `op:${opId}` : '';

  return (
    <>
      <Encabezado titulo="Expedientes y cierre de operación" subtitulo="Revisión documental, evaluaciones externas y formalización."
        acciones={
          <form className="flex gap-2" action="/expedientes">
            <select name="sel" defaultValue={actual} className="campo min-w-72" id="sel-exp">
              <optgroup label="Operaciones">{ops.map((o) => <option key={o.operacion_id} value={`op:${o.operacion_id}`}>{o.folio} · {o.tipo} {o.inmueble.clave} · {ESTADO_OPERACION_LABEL[o.estado]}</option>)}</optgroup>
              <optgroup label="Expedientes de captación">{capt.map((e) => <option key={e.expediente_id} value={`exp:${e.expediente_id}`}>{e.folio} · Captación {e.inmueble?.clave}</option>)}</optgroup>
            </select>
            <SelectorScript />
            <button className={claseBoton('secundario')}>Abrir</button>
          </form>
        } />
      {!exp && !det ? <Vacio titulo="No hay operaciones ni expedientes en tu ámbito" texto="Inicia una operación desde Clientes y seguimientos." /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            {exp ? <Documentos exp={exp} /> : <Card titulo="Documentos"><p className="text-sm text-tenue">Sin permiso para consultar documentos.</p></Card>}
            {exp && exp.exp.seguimiento_id && <Evaluaciones exp={exp} externos={externos} />}
          </div>
          <div className="space-y-5">{det ? <Operacion det={det} faltantes={faltantes} externos={externos} /> : <Card titulo="Expediente de captación"><p className="text-sm text-tenue">Este expediente valida la publicación de {exp?.exp.inmueble?.clave}. Las operaciones se gestionan al seleccionar una operación.</p></Card>}</div>
        </div>
      )}
    </>
  );
}

/** Convierte la opción elegida en ?op= o ?exp= (navegación por GET, sin estado local). */
function SelectorScript() {
  return <script dangerouslySetInnerHTML={{ __html: `document.getElementById('sel-exp')?.form?.addEventListener('submit',function(e){e.preventDefault();var v=this.sel.value.split(':');location.href='/expedientes?'+v[0]+'='+v[1];});` }} />;
}

type Exp = NonNullable<Awaited<ReturnType<typeof ConsultaController.detalleExpediente>>>;
function Documentos({ exp }: { exp: Exp }) {
  const vigentes = new Map<string, Exp['documentos'][number]>();
  for (const d of exp.documentos) if (!vigentes.has(d.tipo)) vigentes.set(d.tipo, d);
  const historial = exp.documentos.filter((d) => vigentes.get(d.tipo) !== d);
  return (
    <Card titulo={<span className="flex items-center gap-2">Documentos del expediente {exp.exp.folio} <Insignia estado={exp.exp.estado}>{ESTADO_EXPEDIENTE_LABEL[exp.exp.estado]}</Insignia></span>} subtitulo={`${exp.evaluacion.aprobados} de ${exp.evaluacion.total} requisitos obligatorios aprobados`} padding={false}
      accion={exp.puede.cargar && (
        <AccionEnModal boton="+ Cargar documento" tam="sm" titulo="Cargar documento" action={documentoAccion}>
          <input type="hidden" name="expediente_id" value={exp.exp.expediente_id} />
          <Campo etiqueta="Requisito"><select name="tipo" className="campo">{exp.requisitos.map((r) => <option key={r.tipo} value={r.tipo}>{r.nombre}</option>)}</select></Campo>
          <InputArchivo name="archivo" requerido />
          <p className="text-xs text-tenue">Si ya existe una versión, se conserva en el historial.</p>
        </AccionEnModal>
      )}>
      <table className="tabla">
        <thead><tr><th>Requisito</th><th>Archivo</th><th>Estado</th><th /></tr></thead>
        <tbody>
          {exp.requisitos.map((r) => {
            const d = vigentes.get(r.tipo);
            return (
              <tr key={r.tipo}>
                <td><p className="font-medium">{r.nombre}</p>{d?.motivo && <p className="text-xs text-red-700">{d.motivo}</p>}</td>
                <td className="text-xs">{d ? <a className="text-marino underline" target="_blank" href={urlArchivo(d.ruta)!}>Ver · {fmtFecha(d.fecha)}</a> : '—'}</td>
                <td><Insignia estado={d?.estado_revision ?? 'Pendiente'}>{d?.estado_revision ?? 'Sin cargar'}</Insignia></td>
                <td className="whitespace-nowrap text-right">
                  {d?.estado_revision === 'Pendiente' && (
                    <span className="inline-flex gap-1">
                      {exp.puede.aprobar && <BotonAccion action={revisarAccion} campos={{ documento_id: d.documento_id, decision: 'aprobar' }} variante="exito">Aprobar</BotonAccion>}
                      {exp.puede.rechazar && (
                        <AccionEnModal boton="Rechazar" tam="sm" variante="peligro" titulo={`Rechazar: ${r.nombre}`} action={revisarAccion} botonEnviar="Rechazar" varianteEnviar="peligro">
                          <input type="hidden" name="documento_id" value={d.documento_id} /><input type="hidden" name="decision" value="rechazar" />
                          <Campo etiqueta="Motivo (obligatorio)"><textarea name="motivo" required minLength={5} className="campo" /></Campo>
                        </AccionEnModal>
                      )}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {historial.length > 0 && (
        <details className="border-t border-borde px-5 py-3 text-xs text-tenue">
          <summary className="cursor-pointer font-medium">Historial de versiones ({historial.length})</summary>
          <ul className="mt-2 space-y-1">{historial.map((d) => <li key={d.documento_id}>{nombreRequisito(d.tipo)} · {fmtFecha(d.fecha)} · {d.estado_revision}{d.motivo && ` — ${d.motivo}`} {d.revisor && `(${d.revisor.usuario.nombre})`}</li>)}</ul>
        </details>
      )}
    </Card>
  );
}

type Externos = Awaited<ReturnType<typeof ConsultaController.participantesExternos>>;
function Evaluaciones({ exp, externos }: { exp: Exp; externos: Externos }) {
  return (
    <Card titulo="Evaluaciones externas" padding={false} accion={exp.puede.evaluar && (
      <AccionEnModal boton="+ Registrar" tam="sm" titulo="Registrar evaluación externa" action={evaluacionAccion}>
        <input type="hidden" name="expediente_id" value={exp.exp.expediente_id} />
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Tipo"><select name="tipo" className="campo"><option value="avaluo">Avalúo (valuador)</option><option value="credito">Crédito (entidad financiera)</option><option value="investigacion">Investigación (investigadora)</option></select></Campo>
          <Campo etiqueta="Participante"><select name="externo_id" className="campo">{externos.filter((e) => e.tipo !== 'notario').map((e) => <option key={e.externo_id} value={e.externo_id}>{e.nombre_razon_social} · {e.tipo.replace('_', ' ')}</option>)}</select></Campo>
          <Campo etiqueta="Referencia"><input name="referencia" required className="campo" /></Campo>
          <Campo etiqueta="Resultado"><select name="resultado" className="campo"><option value="">Pendiente</option><option>Aprobado</option><option>Validado</option><option>Condicionado</option><option>Rechazado</option></select></Campo>
          <Campo etiqueta="Fecha solicitud"><input name="fecha_solicitud" type="date" required className="campo" /></Campo>
          <Campo etiqueta="Fecha resultado"><input name="fecha_resultado" type="date" className="campo" /></Campo>
          <Campo etiqueta="Valor de avalúo"><input name="valor_avaluo" type="number" min={0} className="campo" /></Campo>
        </div>
        <InputArchivo name="evidencia" etiqueta="Evidencia" requerido />
      </AccionEnModal>
    )}>
      {exp.evaluaciones.length === 0 ? <p className="p-5 text-sm text-tenue">Sin evaluaciones registradas.</p> : (
        <table className="tabla">
          <thead><tr><th>Tipo</th><th>Participante</th><th>Referencia</th><th>Resultado</th></tr></thead>
          <tbody>{exp.evaluaciones.map((e) => (
            <tr key={e.evaluacion_id}>
              <td className="capitalize">{e.tipo === 'avaluo' ? 'Avalúo' : e.tipo}<p className="text-xs text-tenue">{fmtFecha(e.fecha_resultado ?? e.fecha_solicitud)}</p></td>
              <td>{e.externo.nombre_razon_social}</td>
              <td className="text-xs">{e.referencia}{e.valor_avaluo && <p className="font-semibold">{fmtMoneda(e.valor_avaluo, e.moneda ?? 'MXN')}</p>}<a href={urlArchivo(e.evidencia)!} target="_blank" className="text-marino underline">evidencia</a></td>
              <td><Insignia estado={e.resultado ?? 'Pendiente'}>{e.resultado ?? 'Pendiente'}</Insignia></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </Card>
  );
}

type Det = NonNullable<Awaited<ReturnType<typeof ConsultaController.detalleOperacion>>>;
function Operacion({ det, faltantes, externos }: { det: Det; faltantes: string[]; externos: Externos }) {
  const { op, apartado, puede } = det;
  const parte = (papel: string) => op.partes.filter((x) => x.papel === papel).map((x) => x.cliente.usuario.nombre).join(', ') || '—';
  const editable = puede.editar && op.estado === 'EnProceso';
  const v = op.venta, f = v?.formalizacion, a = op.arrendamiento;
  const notarios = externos.filter((e) => e.notario);
  return (
    <>
      <Card titulo={<span className="flex items-center gap-2">Operación {op.folio} · {op.tipo} {op.inmueble.clave} <Insignia estado={op.estado}>{ESTADO_OPERACION_LABEL[op.estado]}</Insignia></span>} subtitulo={tituloInmueble(op.inmueble.descripcion)}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Dato etiqueta="Tipo">{op.tipo}</Dato>
          <Dato etiqueta="Monto">{fmtMoneda(op.monto, op.moneda)}</Dato>
          <Dato etiqueta="Moneda">{op.moneda}</Dato>
          <Dato etiqueta={op.tipo === 'Venta' ? 'Comprador' : 'Arrendatario'}>{parte(op.tipo === 'Venta' ? 'comprador' : 'arrendatario')}</Dato>
          <Dato etiqueta={op.tipo === 'Venta' ? 'Vendedor' : 'Arrendador'}>{parte(op.tipo === 'Venta' ? 'vendedor' : 'arrendador')}</Dato>
          {op.tipo === 'Arrendamiento' && <Dato etiqueta="Aval">{parte('aval')}</Dato>}
          <Dato etiqueta="Apartado vinculado">{apartado ? `${apartado.folio} (${apartado.estado})` : '—'}</Dato>
          <Dato etiqueta="Vigencia del apartado">{apartado ? `${fmtFecha(apartado.inicio)} – ${fmtFecha(apartado.vencimiento)}` : '—'}</Dato>
          <Dato etiqueta="Asesor">{op.asesor.usuario.nombre}</Dato>
          {op.fecha_cierre && <Dato etiqueta="Fecha de cierre">{fmtFecha(op.fecha_cierre, true)}</Dato>}
        </dl>
      </Card>

      <Card titulo="Formalización y cierre">
        <FormAccion action={avanceAccion} className="space-y-3">
          <input type="hidden" name="operacion_id" value={op.operacion_id} /><input type="hidden" name="tipo" value={op.tipo} />
          <fieldset disabled={!editable} className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Monto"><input name="monto" type="number" min={0} defaultValue={op.monto.toString()} className="campo" /></Campo>
            {op.tipo === 'Venta' ? (<>
              <Campo etiqueta="Modalidad de pago"><select name="modalidad_pago" defaultValue={v?.modalidad_pago} className="campo"><option value="contado">Contado</option><option value="financiamiento">Financiamiento</option></select></Campo>
              <Campo etiqueta="Notario"><select name="notario_id" defaultValue={f?.notario_id ?? ''} className="campo"><option value="">—</option>{notarios.map((n) => <option key={n.externo_id} value={n.externo_id}>{n.nombre_razon_social} · Notaría {n.notario!.numero_notaria}</option>)}</select></Campo>
              <Campo etiqueta="Referencia de escritura"><input name="referencia_escritura" defaultValue={f?.referencia_escritura} className="campo" /></Campo>
              <Campo etiqueta="Fecha de firma"><input name="fecha_formalizacion" type="date" defaultValue={iso(f?.fecha)} className="campo" /></Campo>
              <div />
              <InputArchivo name="evidencia_pago" etiqueta={`Evidencia de pago${v?.evidencia_pago ? ' (cargada ✓)' : ''}`} />
              <InputArchivo name="constancia" etiqueta={`Constancia notarial${f?.evidencia ? ' (cargada ✓)' : ''}`} />
            </>) : (<>
              <Campo etiqueta="Renta mensual"><input name="renta_mensual" type="number" min={0} defaultValue={a?.renta_mensual.toString()} className="campo" /></Campo>
              <Campo etiqueta="Fecha de inicio"><input name="inicio" type="date" defaultValue={iso(a?.inicio)} className="campo" /></Campo>
              <Campo etiqueta="Fecha de fin"><input name="fin" type="date" defaultValue={iso(a?.fin)} className="campo" /></Campo>
              <Campo etiqueta="Depósito"><input name="deposito" type="number" min={0} defaultValue={a?.deposito.toString()} className="campo" /></Campo>
              <Campo etiqueta="Mantenimiento"><input name="mantenimiento" type="number" min={0} defaultValue={a?.mantenimiento.toString()} className="campo" /></Campo>
              <Campo etiqueta="Fecha de firma del contrato"><input name="fecha_firma_contrato" type="date" defaultValue={iso(op.contrato?.fecha_firma)} className="campo" /></Campo>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aceptacion_propietario" defaultChecked={a?.aceptacion_propietario} /> Aceptación del propietario</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aceptacion_arrendatario" defaultChecked={a?.aceptacion_arrendatario} /> Aceptación del arrendatario</label>
              <InputArchivo name="contrato" etiqueta={`Contrato firmado${op.contrato?.evidencia ? ' (cargado ✓)' : ''}`} />
              <InputArchivo name="evidencia_pago" etiqueta={`Evidencia de pago inicial${a?.evidencia_pago ? ' (cargada ✓)' : ''}`} />
            </>)}
          </fieldset>
          {editable && <div className="flex justify-end"><BotonEnviar variante="secundario">Guardar avance</BotonEnviar></div>}
        </FormAccion>

        {op.estado === 'EnProceso' && (
          <div className="mt-5 border-t border-borde pt-4">
            {faltantes.length > 0
              ? <Aviso tono="ambar" titulo={`No se puede cerrar: faltan ${faltantes.length} requisito(s)`}><ul className="list-disc pl-4">{faltantes.map((m) => <li key={m}>{m}</li>)}</ul></Aviso>
              : <Aviso tono="verde" titulo="Todos los requisitos se cumplen. La operación puede cerrarse." />}
            {puede.cerrar ? (
              <FormAccion action={cerrarAccion} className="mt-3 flex flex-col items-end">
                <input type="hidden" name="clave" value={op.clave_idempotencia} />
                <BotonEnviar variante="exito" pendiente="Validando y cerrando…">Confirmar cierre de operación</BotonEnviar>
              </FormAccion>
            ) : <p className="mt-3 text-right text-xs text-tenue">Tu rol no tiene permiso para cerrar operaciones.</p>}
          </div>
        )}
        {op.estado === 'Cerrada' && <div className="mt-4"><Aviso tono="verde" titulo={`Operación cerrada el ${fmtFecha(op.fecha_cierre, true)}`} /></div>}
      </Card>
    </>
  );
}
