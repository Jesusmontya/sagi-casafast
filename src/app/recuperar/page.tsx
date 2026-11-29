'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { solicitarRecuperacion } from '../login/actions';
import { BotonEnviar } from '@/components/shared/formularios';
import { Aviso } from '@/components/shared/ui';

export default function RecuperarPage() {
  const [r, accion] = useActionState(solicitarRecuperacion, null);
  const [tipo, texto] = r ? [r.split(':')[0], r.slice(r.indexOf(':') + 1)] : [null, null];
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-borde bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-marino">Recuperar contraseña</h1>
        <p className="mt-1 text-sm text-tenue">Indica tu correo corporativo. La gerencia validará tu identidad y te asignará una contraseña temporal.</p>
        <form action={accion} className="mt-6 space-y-4">
          {texto && <Aviso tono={tipo === 'ok' ? 'verde' : 'rojo'} titulo={texto} />}
          <label className="block">
            <span className="etiqueta">Correo electrónico</span>
            <input name="correo" type="email" required className="campo h-10" placeholder="nombre@casafast.mx" />
          </label>
          <BotonEnviar className="h-10 w-full" pendiente="Enviando…">Solicitar recuperación</BotonEnviar>
        </form>
        <Link href="/login" className="mt-4 inline-block text-sm font-medium text-marino hover:underline">← Volver a iniciar sesión</Link>
      </div>
    </main>
  );
}
