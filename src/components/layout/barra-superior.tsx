'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cambiarSucursal, cerrarSesion } from '@/app/(app)/actions';
import { cx } from '@/components/shared/ui';

const PESTANAS = [
  { href: '/inmuebles', texto: 'Inmuebles', icono: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10' },
  { href: '/clientes', texto: 'Clientes y Seguimientos', corto: 'Clientes', icono: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3 3 0 0 1 0 5.8' },
  { href: '/expedientes', texto: 'Expedientes y Operaciones', corto: 'Expedientes', icono: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6' },
  { href: '/gerencia', texto: 'Gerencia', icono: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
];

function Icono({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

function useFuera<T extends HTMLElement>(cerrar: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) cerrar(); };
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, [cerrar]);
  return ref;
}

type Aviso = { titulo: string; mensaje: string; fecha: string; tipo: 'aviso' | 'alerta' | 'tarea'; href?: string };

export function BarraSuperior({ usuario, sucursales, activa, avisos }: { usuario: { nombre: string; correo: string; rol: string }; sucursales: { id: string; nombre: string; clave: string; alcance: string }[]; activa: string | null; avisos: Aviso[] }) {
  const ruta = usePathname();
  const [menu, setMenu] = useState<null | 'usuario' | 'avisos' | 'movil'>(null);
  const cerrar = () => setMenu(null);
  const refU = useFuera<HTMLDivElement>(() => menu === 'usuario' && cerrar());
  const refA = useFuera<HTMLDivElement>(() => menu === 'avisos' && cerrar());
  useEffect(cerrar, [ruta]);
  const iniciales = usuario.nombre.split(' ').map((p) => p[0]).slice(0, 2).join('');
  const sucursal = sucursales.find((s) => s.id === activa);

  return (
    <header className="sticky top-0 z-40 border-b border-borde bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button className="rounded-md p-1.5 text-marino hover:bg-slate-100 lg:hidden" onClick={() => setMenu(menu === 'movil' ? null : 'movil')} aria-label="Menú de navegación">
          <Icono d="M4 6h16M4 12h16M4 18h16" className="h-5 w-5" />
        </button>
        <Link href="/inmuebles" className="flex shrink-0 items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-marino text-white"><Icono d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5" /></span>
          <span className="text-[15px] font-semibold tracking-tight text-marino">SAGI <span className="font-normal text-slate-400">|</span> CasaFast</span>
        </Link>
        <nav className="ml-4 hidden items-center gap-0.5 lg:flex" aria-label="Principal">
          {PESTANAS.map((p) => {
            const act = ruta.startsWith(p.href);
            return (
              <Link key={p.href} href={p.href} aria-current={act ? 'page' : undefined}
                className={cx('relative flex h-14 items-center gap-1.5 px-3 text-sm font-medium transition', act ? 'text-marino' : 'text-tenue hover:text-texto')}>
                <Icono d={p.icono} />{"corto" in p ? <><span className="xl:hidden">{p.corto}</span><span className="hidden xl:inline">{p.texto}</span></> : p.texto}
                {act && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-marino" />}
              </Link>
            );
          })}
        </nav>

        <div className="mx-auto hidden md:block">
          {sucursales.length > 1 ? (
            <form action={cambiarSucursal}>
              <label className="flex items-center gap-2 whitespace-nowrap rounded-md border border-borde bg-slate-50 px-2.5 py-1 text-xs text-tenue">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Sucursal activa
                <select name="sucursal" defaultValue={activa ?? ''} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="bg-transparent text-xs font-semibold text-marino outline-none">
                  <option value="todas">Todas las sucursales</option>{sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre} ({s.clave})</option>)}
                </select>
              </label>
            </form>
          ) : sucursal ? (
            <span className="flex items-center gap-2 whitespace-nowrap rounded-md border border-borde bg-slate-50 px-2.5 py-1 text-xs text-tenue">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Sucursal activa <b className="text-marino">{sucursal.nombre}</b>
            </span>
          ) : null}
        </div>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <div className="relative" ref={refA}>
            <button onClick={() => setMenu(menu === 'avisos' ? null : 'avisos')} className="relative rounded-md p-2 text-tenue hover:bg-slate-100 hover:text-marino" aria-label="Notificaciones">
              <Icono d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" className="h-5 w-5" />
              {avisos.length > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{avisos.length}</span>}
            </button>
            {menu === 'avisos' && (
              <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-lg border border-borde bg-white shadow-lg">
                <p className="border-b border-borde px-4 py-2.5 text-xs font-semibold text-texto">Notificaciones</p>
                <ul className="max-h-96 divide-y divide-borde overflow-y-auto">
                  {avisos.length === 0 && <li className="px-4 py-6 text-center text-sm text-tenue">Sin notificaciones pendientes.</li>}
                  {avisos.map((a, i) => (
                    <li key={i}>
                      <Link href={a.href ?? '#'} onClick={(e) => { if (!a.href) e.preventDefault(); cerrar(); }} className={cx('block px-4 py-2.5', a.href ? 'hover:bg-slate-50' : 'cursor-default')}>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-texto">
                        <span className={cx('h-1.5 w-1.5 rounded-full', a.tipo === 'alerta' ? 'bg-amber-500' : a.tipo === 'tarea' ? 'bg-sky-500' : 'bg-slate-400')} />{a.titulo}
                      </p>
                      <p className="mt-0.5 text-xs text-tenue">{a.mensaje}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{new Date(a.fecha).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="relative" ref={refU}>
            <button onClick={() => setMenu(menu === 'usuario' ? null : 'usuario')} className="flex items-center gap-2 rounded-md py-1 pl-1 pr-2 hover:bg-slate-100" aria-label="Menú de usuario">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-marino-50 text-xs font-bold text-marino">{iniciales}</span>
              <span className="hidden whitespace-nowrap text-left leading-tight sm:block lg:hidden xl:block">
                <span className="block text-xs font-semibold text-texto">{usuario.nombre}</span>
                <span className="block text-[11px] text-tenue">{usuario.rol}</span>
              </span>
              <Icono d="m6 9 6 6 6-6" className="hidden h-3.5 w-3.5 text-tenue sm:block" />
            </button>
            {menu === 'usuario' && (
              <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-lg border border-borde bg-white shadow-lg">
                <div className="border-b border-borde px-4 py-3">
                  <p className="text-sm font-semibold text-texto">{usuario.nombre}</p>
                  <p className="truncate text-xs text-tenue">{usuario.correo}</p>
                  <p className="mt-1 text-[11px] font-medium text-marino">{usuario.rol}</p>
                </div>
                <div className="border-b border-borde px-4 py-2 text-[11px] text-tenue">
                  {sucursales.map((s) => <p key={s.id}>{s.clave}: {s.alcance === 'operar' ? 'operar' : 'sólo consulta'}</p>)}
                </div>
                <form action={cerrarSesion}>
                  <button className="w-full px-4 py-2.5 text-left text-sm text-red-700 hover:bg-red-50">Cerrar sesión</button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
      {menu === 'movil' && (
        <nav className="border-t border-borde bg-white px-4 py-2 lg:hidden" aria-label="Principal móvil">
          {PESTANAS.map((p) => (
            <Link key={p.href} href={p.href} className={cx('flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium', ruta.startsWith(p.href) ? 'bg-marino-50 text-marino' : 'text-texto hover:bg-slate-50')}>
              <Icono d={p.icono} />{p.texto}
            </Link>
          ))}
          {sucursales.length > 1 && (
            <form action={cambiarSucursal} className="mt-2 border-t border-borde px-3 pt-3 md:hidden">
              <label className="etiqueta">Sucursal activa</label>
              <select name="sucursal" defaultValue={activa ?? ''} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="campo">
                <option value="todas">Todas las sucursales</option>{sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </form>
          )}
        </nav>
      )}
    </header>
  );
}
