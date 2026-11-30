import Link from 'next/link';
import { clsx } from 'clsx';
import type { ReactNode, ButtonHTMLAttributes } from 'react';

export function cx(...a: Parameters<typeof clsx>) {
  return clsx(...a);
}

export function Card({ titulo, accion, children, className, padding = true, subtitulo }: { titulo?: ReactNode; subtitulo?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string; padding?: boolean }) {
  return (
    <section className={cx('rounded-lg border border-borde bg-tarjeta shadow-[0_1px_2px_rgba(16,24,40,0.04)]', className)}>
      {(titulo || accion) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-5 py-3.5">
          <div className="min-w-0">
            {titulo && <h2 className="truncate text-sm font-semibold text-texto">{titulo}</h2>}
            {subtitulo && <p className="mt-0.5 text-xs text-tenue">{subtitulo}</p>}
          </div>
          {accion && <div className="flex flex-wrap items-center gap-2">{accion}</div>}
        </header>
      )}
      <div className={padding ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Encabezado({ titulo, subtitulo, acciones, volver }: { titulo: ReactNode; subtitulo?: ReactNode; acciones?: ReactNode; volver?: { href: string; texto: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {volver && (
          <Link href={volver.href} className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-tenue hover:text-marino">
            ← {volver.texto}
          </Link>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-marino sm:text-2xl">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-tenue">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

type Variante = 'primario' | 'secundario' | 'exito' | 'peligro' | 'fantasma';
const VARIANTES: Record<Variante, string> = {
  primario: 'bg-marino text-white hover:bg-marino-700 border-marino',
  secundario: 'bg-white text-marino border-borde hover:bg-slate-50',
  exito: 'bg-exito text-white hover:bg-exito-700 border-exito',
  peligro: 'bg-white text-red-700 border-red-200 hover:bg-red-50',
  fantasma: 'bg-transparent text-tenue border-transparent hover:bg-slate-100 hover:text-texto',
};
export const claseBoton = (v: Variante = 'primario', tam: 'sm' | 'md' = 'md') =>
  cx(
    'inline-flex items-center justify-center gap-1.5 rounded-md border font-medium transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marino/30',
    tam === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-4 text-sm',
    VARIANTES[v],
  );

export function Boton({ variante = 'primario', tam = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tam?: 'sm' | 'md' }) {
  return <button {...p} className={cx(claseBoton(variante, tam), className)} />;
}

export function BotonLink({ href, variante = 'primario', tam = 'md', children, className }: { href: string; variante?: Variante; tam?: 'sm' | 'md'; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cx(claseBoton(variante, tam), className)}>
      {children}
    </Link>
  );
}

const TONOS = {
  verde: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  ambar: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  azul: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  gris: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  rojo: 'bg-red-50 text-red-700 ring-red-600/20',
} as const;
export type Tono = keyof typeof TONOS;

const TONO_POR_ESTADO: Record<string, Tono> = {
  Disponible: 'verde', Aprobado: 'verde', Cerrada: 'verde', Cerrado: 'verde', Validado: 'verde', Activa: 'verde', Vigente: 'verde', Completo: 'verde', Realizada: 'verde', Firmado: 'verde',
  Apartado: 'ambar', EnRevision: 'ambar', 'En revisión': 'ambar', Condicionado: 'ambar', Programada: 'ambar',
  Compra: 'azul', compra: 'azul', Venta: 'azul', Renta: 'azul', rentar: 'azul', EnProceso: 'azul', 'En proceso': 'azul', Abierto: 'azul', Arrendamiento: 'azul',
  Vendida: 'gris', Rentada: 'gris', Pendiente: 'gris', Borrador: 'gris', Retirada: 'gris', Consumido: 'gris', Vencido: 'gris', venta: 'gris', ofrecer_renta: 'gris',
  Rechazado: 'rojo', Cancelado: 'rojo', Cancelada: 'rojo', Error: 'rojo',
};

export function Insignia({ children, tono, estado, className }: { children?: ReactNode; tono?: Tono; estado?: string; className?: string }) {
  const t = tono ?? (estado ? TONO_POR_ESTADO[estado] : undefined) ?? 'gris';
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset', TONOS[t], className)}>
      {children ?? estado}
    </span>
  );
}

export function Vacio({ titulo, texto, children, icono }: { titulo: string; texto?: ReactNode; children?: ReactNode; icono?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-borde bg-white px-6 py-12 text-center">
      {icono && <div className="mb-3 text-slate-400">{icono}</div>}
      <p className="text-sm font-semibold text-texto">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-sm text-tenue">{texto}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-tenue">{etiqueta}</dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-texto">{children ?? '—'}</dd>
    </div>
  );
}

export function Campo({ etiqueta, children, ayuda, className }: { etiqueta: string; children: ReactNode; ayuda?: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1 block text-[11px] text-tenue">{ayuda}</span>}
    </label>
  );
}

export function Aviso({ tono = 'azul', titulo, children }: { tono?: Tono; titulo?: ReactNode; children?: ReactNode }) {
  const c = { verde: 'border-emerald-200 bg-emerald-50 text-emerald-900', ambar: 'border-amber-200 bg-amber-50 text-amber-900', azul: 'border-sky-200 bg-sky-50 text-sky-900', gris: 'border-slate-200 bg-slate-50 text-slate-700', rojo: 'border-red-200 bg-red-50 text-red-900' }[tono];
  return (
    <div className={cx('rounded-md border px-3.5 py-2.5 text-sm', c)}>
      {titulo && <p className="font-semibold">{titulo}</p>}
      {children && <div className={titulo ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}

export function SinPermiso({ texto = 'Tu rol no tiene permiso para consultar esta sección.' }: { texto?: string }) {
  return <Vacio titulo="Acceso restringido" texto={texto} icono={<span className="text-3xl">🔒</span>} />;
}

export const fmtFecha = (d: Date | string | null | undefined, conHora = false) =>
  d ? new Date(d).toLocaleString('es-MX', conHora ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : '—';

export const fmtMoneda = (v: number | string | { toString(): string } | null | undefined, moneda = 'MXN') =>
  v === null || v === undefined || v === '' ? '—' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, maximumFractionDigits: 0 }).format(Number(v.toString()));

export const urlArchivo = (ruta: string | null | undefined) => (ruta?.startsWith("http") ? ruta : ruta ? `/api/archivos/${ruta.split('/').map(encodeURIComponent).join('/')}` : null);
