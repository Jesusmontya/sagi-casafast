import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { verificarCredenciales } from './credenciales';
import { prisma } from '@/infrastructure/database/prisma';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { correo: { label: 'Correo' }, password: { label: 'Contraseña', type: 'password' } },
      authorize: async (c) => verificarCredenciales(c),
    }),
  ],
  events: {
    async signIn({ user }) {
      if (user.id) await prisma.auditoria.create({ data: { usuario_id: user.id, accion: 'sesion.iniciar', entidad: 'Usuario', registro_id: user.id, detalle: '' } }).catch(() => {});
    },
    async signOut(msg) {
      const id = 'token' in msg ? (msg.token?.usuarioId as string | undefined) : undefined;
      if (id) await prisma.auditoria.create({ data: { usuario_id: id, accion: 'sesion.cerrar', entidad: 'Usuario', registro_id: id, detalle: '' } }).catch(() => {});
    },
  },
});

/** Actor autenticado para los casos de uso. Siempre proviene de la sesión firmada, nunca del cliente. */
export async function actorActual() {
  const s = await auth();
  return s?.user?.id ? { usuarioId: s.user.id } : null;
}
