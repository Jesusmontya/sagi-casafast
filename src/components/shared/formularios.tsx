'use client';

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import type { Resultado } from '@/lib/utils/resultado';
import { Aviso, Boton, cx } from './ui';

type Accion = (prev: Resultado, fd: FormData) => Promise<Resultado>;

export function BotonEnviar({ children, variante = 'primario', tam = 'md', className, pendiente = 'Guardando…', disabled }: { children: ReactNode; variante?: 'primario' | 'secundario' | 'exito' | 'peligro'; tam?: 'sm' | 'md'; className?: string; pendiente?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Boton type="submit" variante={variante} tam={tam} disabled={pending || disabled} className={className} aria-busy={pending}>
      {pending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {pending ? pendiente : children}
    </Boton>
  );
}

export function ResultadoAviso({ r }: { r: Resultado }) {
  if (!r) return null;
  if (r.ok) return <Aviso tono="verde" titulo={r.mensaje} />;
  return (
    <Aviso tono="rojo" titulo={r.error}>
      {r.motivos.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-[13px]">
          {r.motivos.map((m, i) => <li key={i}>{m}</li>)}
        </ul>
      )}
    </Aviso>
  );
}

/** Formulario conectado a una Server Action; muestra éxito/errores exactos y refresca datos del servidor. */
export function FormAccion({ id, action, children, className, alExito, resetear = false, redirigir, avisoArriba = false }: { id?: string; action: Accion; children: ReactNode; className?: string; alExito?: (r: Extract<Resultado, { ok: true }>) => void; resetear?: boolean; redirigir?: string; avisoArriba?: boolean }) {
  const [estado, despachar] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (estado?.ok) {
      if (resetear) ref.current?.reset();
      alExito?.(estado);
      // Plantilla serializable desde el servidor: "/clientes?s={solicitud_id}" toma el campo de r.datos.
      const datos = (estado.datos ?? {}) as Record<string, unknown>;
      const destino = redirigir?.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(datos[k] ?? "")));
      if (destino) router.push(destino);
      else router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado?.ts]);
  return (
    <form id={id} ref={ref} action={despachar} className={className}>
      {avisoArriba && <div className="mb-3"><ResultadoAviso r={estado} /></div>}
      {children}
      {!avisoArriba && estado && <div className="mt-3"><ResultadoAviso r={estado} /></div>}
    </form>
  );
}

export function Modal({ abierto, alCerrar, titulo, children, ancho = 'max-w-lg' }: { abierto: boolean; alCerrar: () => void; titulo: ReactNode; children: ReactNode; ancho?: string }) {
  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [abierto, alCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4" onMouseDown={alCerrar} role="dialog" aria-modal="true">
      <div className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl', ancho)} onMouseDown={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center justify-between border-b border-borde bg-white px-5 py-3.5">
          <h3 className="text-sm font-semibold text-texto">{titulo}</h3>
          <button type="button" onClick={alCerrar} className="rounded p-1 text-tenue hover:bg-slate-100" aria-label="Cerrar">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/** Botón que abre un modal con un formulario de acción; se cierra al tener éxito. */
export function AccionEnModal({ boton, titulo, action, children, variante = 'secundario', tam = 'md', ancho, deshabilitado, botonEnviar = "Guardar", varianteEnviar = "primario", redirigir, abiertoInicial = false }: { abiertoInicial?: boolean; boton: ReactNode; titulo: ReactNode; action: Accion; children: ReactNode; variante?: 'primario' | 'secundario' | 'exito' | 'peligro' | 'fantasma'; tam?: 'sm' | 'md'; ancho?: string; deshabilitado?: boolean; botonEnviar?: ReactNode; varianteEnviar?: 'primario' | 'exito' | 'peligro'; redirigir?: string }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  // Si se abrió desde la URL (?nueva=1), al cerrarlo se limpia para que no reaparezca al recargar.
  const cerrar = () => {
    setAbierto(false);
    if (abiertoInicial) {
      const u = new URL(window.location.href);
      u.searchParams.delete("nueva"); u.searchParams.delete("inmueble");
      window.history.replaceState(null, "", u.pathname + u.search);
    }
  };
  return (
    <>
      <Boton type="button" variante={variante} tam={tam} onClick={() => setAbierto(true)} disabled={deshabilitado}>{boton}</Boton>
      <Modal abierto={abierto} alCerrar={cerrar} titulo={titulo} ancho={ancho}>
        <FormAccion action={action} alExito={cerrar} redirigir={redirigir} avisoArriba>
          <div className="space-y-4">{children}</div>
          <div className="mt-5 flex justify-end gap-2 border-t border-borde pt-4">
            <Boton type="button" variante="secundario" onClick={cerrar}>Cancelar</Boton>
            <BotonEnviar variante={varianteEnviar}>{botonEnviar}</BotonEnviar>
          </div>
        </FormAccion>
      </Modal>
    </>
  );
}

/** Acción de un solo clic (con confirmación opcional) que muestra el resultado en línea. */
export function BotonAccion({ action, campos, children, variante = 'secundario', tam = 'sm', confirmar, className }: { action: Accion; campos: Record<string, string>; children: ReactNode; variante?: 'primario' | 'secundario' | 'exito' | 'peligro'; tam?: 'sm' | 'md'; confirmar?: string; className?: string }) {
  const [estado, despachar] = useActionState(action, null);
  const router = useRouter();
  useEffect(() => { if (estado?.ok) router.refresh(); }, [estado?.ts]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form action={despachar} className={className} onSubmit={(e) => { if (confirmar && !window.confirm(confirmar)) e.preventDefault(); }}>
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <BotonEnviar variante={variante} tam={tam} pendiente="…">{children}</BotonEnviar>
      {estado && !estado.ok && <div className="mt-2"><ResultadoAviso r={estado} /></div>}
    </form>
  );
}

export function InputArchivo({ name, aceptar = '.pdf,.jpg,.jpeg,.png', requerido, etiqueta = 'Archivo' }: { name: string; aceptar?: string; requerido?: boolean; etiqueta?: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <label className="block">
      <span className="etiqueta">{etiqueta}</span>
      <input
        type="file" name={name} accept={aceptar} required={requerido}
        className="block w-full text-sm text-tenue file:mr-3 file:rounded-md file:border file:border-borde file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-marino hover:file:bg-slate-50"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const ext = f?.name.split('.').pop()?.toLowerCase() ?? '';
          const permitidas = aceptar.split(',').map((s) => s.replace('.', '').trim());
          if (f && f.size > 10 * 1024 * 1024) { setError('El archivo excede 10 MB.'); e.target.value = ''; }
          else if (f && !permitidas.includes(ext)) { setError(`Formato no permitido. Usa: ${permitidas.join(', ').toUpperCase()}`); e.target.value = ''; }
          else setError(null);
        }}
      />
      <span className="mt-1 block text-[11px] text-tenue">{error ? <span className="text-red-600">{error}</span> : `Formatos: ${aceptar.replaceAll('.', '').toUpperCase()} · máx. 10 MB`}</span>
    </label>
  );
}
