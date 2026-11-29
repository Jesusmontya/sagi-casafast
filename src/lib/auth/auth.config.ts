import type { NextAuthConfig } from 'next-auth';

/** Configuración compatible con Edge (sin Prisma ni bcrypt): la usa el middleware para proteger rutas. */
export const authConfig = {
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const publica = pathname.startsWith('/login') || pathname.startsWith('/recuperar') || pathname.startsWith('/api/auth') || pathname.startsWith('/api/jobs');
      if (publica) return true;
      return !!auth?.user;
    },
    jwt({ token, user }) {
      if (user?.id) token.usuarioId = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.usuarioId && session.user) session.user.id = token.usuarioId as string;
      return session;
    },
  },
  // En Vercel sin AUTH_SECRET se usa la URL de la base (secreta) como respaldo.
  secret: process.env.AUTH_SECRET ?? process.env.DATABASE_URL,
} satisfies NextAuthConfig;
