import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/infrastructure/database/prisma';

const loginSchema = z.object({ correo: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) });

// Hash ficticio para igualar el tiempo de respuesta cuando el usuario no existe.
const HASH_FICTICIO = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO7k1y8rZkRk1n2A0wq1Yw8m3eQxj7D1e';

/** Verifica correo/contraseña contra PostgreSQL (bcrypt). Devuelve el usuario o null; nunca revela cuál falló. */
export async function verificarCredenciales(entrada: unknown) {
  const r = loginSchema.safeParse(entrada);
  if (!r.success) return null;
  const u = await prisma.usuario.findUnique({ where: { correo: r.data.correo }, include: { roles: true, empleado: true } });
  const ok = await bcrypt.compare(r.data.password, u?.password_hash ?? HASH_FICTICIO);
  if (!u || !ok) return null;
  if (!u.activo || !u.acceso_habilitado || u.roles.length === 0) return null;
  if (u.empleado && !u.empleado.activo) return null;
  return { id: u.usuario_id, name: u.nombre, email: u.correo };
}
