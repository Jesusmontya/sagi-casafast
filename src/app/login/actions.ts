'use server';

import { AuthError } from 'next-auth';
import { signIn } from '@/lib/auth';
import { prisma } from '@/infrastructure/database/prisma';
import { notificaciones } from '@/infrastructure/notifications/notificacion.service';
import { z } from 'zod';

export async function iniciarSesion(_prev: string | null, fd: FormData): Promise<string | null> {
  try {
    await signIn('credentials', { correo: fd.get('correo'), password: fd.get('password'), redirectTo: '/inmuebles' });
    return null;
  } catch (e) {
    if (e instanceof AuthError) return 'Correo o contraseña incorrectos, o el usuario no tiene acceso habilitado.';
    throw e; // la redirección de éxito de Next se propaga como excepción
  }
}

/**
 * Recuperación de contraseña: registra la solicitud y avisa a los gerentes con "permisos.administrar",
 * quienes asignan una contraseña temporal desde Gerencia › Usuarios. La respuesta es idéntica exista o no el correo.
 */
export async function solicitarRecuperacion(_prev: string | null, fd: FormData): Promise<string | null> {
  const r = z.string().trim().toLowerCase().email().safeParse(fd.get('correo'));
  if (!r.success) return 'error:Escribe un correo electrónico válido.';
  const u = await prisma.usuario.findUnique({ where: { correo: r.data } });
  if (u && u.acceso_habilitado) {
    await prisma.auditoria.create({ data: { usuario_id: u.usuario_id, accion: 'password.recuperacion_solicitada', entidad: 'Usuario', registro_id: u.usuario_id, detalle: '' } });
    const admins = await prisma.usuario.findMany({ where: { activo: true, roles: { some: { rol: { permisos: { some: { permiso: { codigo: 'permisos.administrar' } } } } } } } });
    for (const a of admins) {
      await notificaciones.avisarCambio({ destinatarioUsuarioId: a.usuario_id, titulo: 'Solicitud de recuperación de contraseña', mensaje: `${u.nombre} (${u.correo}) solicitó restablecer su contraseña.`, entidad: 'Usuario', registroId: u.usuario_id });
    }
  }
  return 'ok:Si el correo está registrado, la gerencia recibirá tu solicitud y te asignará una contraseña temporal.';
}
