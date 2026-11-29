'use client';

import { useActionState, useRef, useState } from 'react';
import Link from 'next/link';
import { iniciarSesion } from './actions';
import { BotonEnviar } from '@/components/shared/formularios';
import { Aviso } from '@/components/shared/ui';
import { PASSWORD_DEMO_UI } from './demo';

export function LoginForm({ demo }: { demo: { nombre: string; rol: string; correo: string }[] | null }) {
  const [error, accion] = useActionState(iniciarSesion, null);
  const [ver, setVer] = useState(false);
  const correo = useRef<HTMLInputElement>(null);
  const pass = useRef<HTMLInputElement>(null);
  return (
    <>
      <form action={accion} className="mt-8 space-y-4">
        {error && <Aviso tono="rojo" titulo={error} />}
        <label className="block">
          <span className="etiqueta">Correo electrónico</span>
          <input ref={correo} name="correo" type="email" required autoComplete="username" placeholder="nombre@casafast.mx" className="campo h-10" />
        </label>
        <label className="block">
          <span className="etiqueta flex items-center justify-between">Contraseña <Link href="/recuperar" className="font-medium text-marino hover:underline">¿Olvidaste tu contraseña?</Link></span>
          <div className="relative">
            <input ref={pass} name="password" type={ver ? 'text' : 'password'} required autoComplete="current-password" className="campo h-10 pr-20" />
            <button type="button" onClick={() => setVer((v) => !v)} className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-tenue hover:text-marino" aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              {ver ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </label>
        <BotonEnviar className="h-10 w-full" pendiente="Verificando…">Iniciar sesión</BotonEnviar>
      </form>
      {demo && (
        <div className="mt-8 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Entorno de desarrollo · cuentas demo</p>
          <p className="mt-0.5 text-[11px] text-amber-800/80">Rellena el formulario; el inicio de sesión sigue validándose en el servidor.</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {demo.map((d) => (
              <button key={d.correo} type="button" className="rounded-md border border-amber-200 bg-white px-2 py-1.5 text-left hover:border-amber-400"
                onClick={() => { if (correo.current && pass.current) { correo.current.value = d.correo; pass.current.value = PASSWORD_DEMO_UI; } }}>
                <span className="block text-xs font-semibold text-texto">{d.nombre}</span>
                <span className="block text-[11px] text-tenue">{d.rol}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
