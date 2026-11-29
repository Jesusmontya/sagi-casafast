'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Campo, claseBoton } from './ui';

type Opcion = { id: string; texto: string };

/** Cliente existente o alta de uno nuevo: al elegir uno existente se ocultan y deshabilitan los campos de alta. */
export function CamposCliente({ clientes, conIdentificacion = false }: { clientes: Opcion[]; conIdentificacion?: boolean }) {
  const [clienteId, setClienteId] = useState('');
  const nuevo = clienteId === '';
  return (
    <>
      <Campo etiqueta="Cliente">
        <select name="cliente_id" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="campo">
          <option value="">— Registrar nuevo cliente —</option>
          {clientes.map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
        </select>
      </Campo>
      {nuevo && (
        <fieldset className="grid grid-cols-2 gap-3 rounded-md border border-dashed border-borde p-3">
          <Campo etiqueta="Nombre"><input name="nombre" required className="campo" /></Campo>
          <Campo etiqueta="Teléfono"><input name="telefono" className="campo" /></Campo>
          <Campo etiqueta="Correo"><input name="correo" type="email" className="campo" /></Campo>
          {conIdentificacion && <Campo etiqueta="Identificación"><input name="referencia" className="campo" /></Campo>}
        </fieldset>
      )}
    </>
  );
}

const TIPOS_CAPTACION = ['venta', 'ofrecer_renta'];

/** Tipo de solicitud + inmueble: las captaciones (venta / ofrecer en renta) exigen inmueble. */
export function CamposSolicitud({ tipos, inmuebles, inmuebleInicial, sucursales, sucursalInicial }: { tipos: [string, string][]; inmuebles: Opcion[]; inmuebleInicial?: string; sucursales: Opcion[]; sucursalInicial?: string }) {
  const [tipo, setTipo] = useState(tipos[0]?.[0] ?? '');
  const exige = TIPOS_CAPTACION.includes(tipo);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Tipo"><select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo">{tipos.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        <Campo etiqueta="Sucursal"><select name="sucursal_id" defaultValue={sucursalInicial} className="campo">{sucursales.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}</select></Campo>
      </div>
      <Campo etiqueta={exige ? 'Inmueble (obligatorio para captación)' : 'Inmueble (opcional para búsquedas)'}>
        <select name="inmueble_id" defaultValue={inmuebleInicial ?? ''} required={exige} className="campo">
          <option value="">{exige ? '— Selecciona el inmueble —' : '— Búsqueda abierta —'}</option>
          {inmuebles.map((i) => <option key={i.id} value={i.id}>{i.texto}</option>)}
        </select>
      </Campo>
    </>
  );
}

type Externo = { id: string; nombre: string; tipo: string };
const EXTERNO_POR_EVALUACION: Record<string, string> = { avaluo: 'valuador', credito: 'entidad_financiera', investigacion: 'investigadora' };

/** Tipo de evaluación externa: filtra participantes compatibles y muestra valor/moneda sólo en avalúos. */
export function CamposEvaluacion({ externos }: { externos: Externo[] }) {
  const [tipo, setTipo] = useState('avaluo');
  const compatibles = externos.filter((e) => e.tipo === EXTERNO_POR_EVALUACION[tipo]);
  return (
    <>
      <Campo etiqueta="Tipo"><select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo"><option value="avaluo">Avalúo (valuador)</option><option value="credito">Crédito (entidad financiera)</option><option value="investigacion">Investigación (investigadora)</option></select></Campo>
      <Campo etiqueta="Participante">
        <select key={tipo} name="externo_id" required className="campo">
          {compatibles.length === 0 && <option value="">Sin participantes de este tipo</option>}
          {compatibles.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </Campo>
      {tipo === 'avaluo' && (<>
        <Campo etiqueta="Valor de avalúo"><input name="valor_avaluo" type="number" step="0.01" min={0} className="campo" /></Campo>
        <Campo etiqueta="Moneda"><select name="moneda" className="campo"><option>MXN</option><option>USD</option></select></Campo>
      </>)}
    </>
  );
}

/** Selector de operación / expediente que navega en el cliente (funciona tras navegación con <Link>). */
export function SelectorExpediente({ grupos, actual }: { grupos: { etiqueta: string; opciones: Opcion[] }[]; actual: string }) {
  const router = useRouter();
  const [valor, setValor] = useState(actual);
  const ir = (v: string) => { const [k, id] = v.split(':'); if (k && id) router.push(`/expedientes?${k}=${id}`); };
  return (
    <form className="flex gap-2" action="/expedientes" onSubmit={(e) => { e.preventDefault(); ir(valor); }}>
      <select name="sel" value={valor} onChange={(e) => { setValor(e.target.value); ir(e.target.value); }} className="campo min-w-72" aria-label="Operación o expediente">
        {grupos.map((g) => <optgroup key={g.etiqueta} label={g.etiqueta}>{g.opciones.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}</optgroup>)}
      </select>
      <button className={claseBoton('secundario')}>Abrir</button>
    </form>
  );
}
