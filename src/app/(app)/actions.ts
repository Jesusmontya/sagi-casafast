'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { signOut } from '@/lib/auth';
import { obtenerSesion } from '@/lib/auth/sesion';

export async function cerrarSesion() {
  await signOut({ redirectTo: '/login' });
}

/** Cambia la sucursal activa (preferencia de presentación). Sólo acepta sucursales del ámbito del usuario. */
export async function cambiarSucursal(fd: FormData) {
  const s = await obtenerSesion();
  const id = String(fd.get('sucursal') ?? '');
  if (id !== 'todas' && !s.sucursales.some((x) => x.id === id)) return;
  (await cookies()).set('sucursal_activa', id, { httpOnly: true, sameSite: 'lax', path: '/' });
  revalidatePath('/', 'layout');
}
