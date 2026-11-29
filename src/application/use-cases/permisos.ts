import { prisma } from '@/infrastructure/database/prisma';
import { UnidadDeTrabajo } from '@/infrastructure/database/unidad-de-trabajo';
import { registrarAuditoria } from '@/infrastructure/repositories/auditoria.repository';
import { autorizacion, Actor } from '../services/autorizacion.service';
import { PERMISOS } from '@/domain/enums';
import { NoEncontradoError, ReglaNegocioError, ValidacionError } from '@/domain/errors';
import { passwordTemporalSchema } from '@/lib/validations/schemas';
import bcrypt from 'bcryptjs';

export async function matrizPermisos(actor: Actor) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.GERENCIA_CONSULTAR);
  const [roles, permisos, usuarios] = await Promise.all([
    prisma.rol.findMany({ include: { permisos: true }, orderBy: { nombre: 'asc' } }),
    prisma.permiso.findMany({ orderBy: { codigo: 'asc' } }),
    prisma.empleado.findMany({
      include: { usuario: { include: { roles: { include: { rol: true } } } }, sucursal: true, alcances: { include: { sucursal: true } } },
      orderBy: { numero_empleado: 'asc' },
    }),
  ]);
  return { roles, permisos, usuarios, puedeAdministrar: ctx.permisos.has(PERMISOS.PERMISOS_ADMINISTRAR) };
}

export async function alternarPermisoRol(actor: Actor, rolId: string, permisoId: string, otorgar: boolean) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.PERMISOS_ADMINISTRAR);
  const [rol, permiso] = await Promise.all([prisma.rol.findUnique({ where: { rol_id: rolId } }), prisma.permiso.findUnique({ where: { permiso_id: permisoId } })]);
  if (!rol || !permiso) throw new NoEncontradoError('Rol o permiso');
  if (!otorgar && permiso.codigo === PERMISOS.PERMISOS_ADMINISTRAR && ctx.roles.includes(rol.nombre))
    throw new ReglaNegocioError('AUTOBLOQUEO', 'No puedes retirarte a ti mismo el permiso de administrar permisos.');
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    if (otorgar) await tx.rolPermiso.upsert({ where: { rol_id_permiso_id: { rol_id: rolId, permiso_id: permisoId } }, create: { rol_id: rolId, permiso_id: permisoId }, update: {} });
    else await tx.rolPermiso.deleteMany({ where: { rol_id: rolId, permiso_id: permisoId } });
    await registrarAuditoria(tx, {
      usuarioId: ctx.usuarioId, accion: otorgar ? 'permiso.otorgar' : 'permiso.revocar', entidad: 'RolPermiso',
      registroId: `${rol.nombre}:${permiso.codigo}`, detalle: { rol: rol.nombre, permiso: permiso.codigo },
    });
  });
}

/** Asigna una contraseña temporal (p. ej. tras una solicitud de recuperación). Auditado; nunca se guarda en claro. */
export async function asignarContrasenaTemporal(actor: Actor, usuarioId: string, password: string) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.PERMISOS_ADMINISTRAR);
  const r = passwordTemporalSchema.safeParse(password);
  if (!r.success) throw new ValidacionError('La contraseña no cumple la política mínima.', r.error.issues.map((i) => i.message));
  const u = await prisma.usuario.findUnique({ where: { usuario_id: usuarioId }, include: { empleado: true } });
  if (!u?.empleado) throw new NoEncontradoError('Empleado');
  const hash = await bcrypt.hash(r.data, 12);
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await tx.usuario.update({ where: { usuario_id: usuarioId }, data: { password_hash: hash, acceso_habilitado: true } });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'usuario.password_temporal', entidad: 'Usuario', registroId: usuarioId, detalle: { correo: u.correo } });
  });
}

/** Activa / desactiva la cuenta o el acceso de un empleado. No permite bloquearse a uno mismo. */
export async function cambiarEstadoUsuario(actor: Actor, usuarioId: string, cambios: { activo?: boolean; acceso?: boolean }) {
  const { ctx } = await autorizacion.autorizar(actor, PERMISOS.PERMISOS_ADMINISTRAR);
  if (usuarioId === ctx.usuarioId && (cambios.activo === false || cambios.acceso === false))
    throw new ReglaNegocioError('AUTOBLOQUEO', 'No puedes desactivar tu propia cuenta.');
  const u = await prisma.usuario.findUnique({ where: { usuario_id: usuarioId }, include: { empleado: true } });
  if (!u?.empleado) throw new NoEncontradoError('Empleado');
  const data = { ...(cambios.activo !== undefined ? { activo: cambios.activo } : {}), ...(cambios.acceso !== undefined ? { acceso_habilitado: cambios.acceso } : {}) };
  return new UnidadDeTrabajo().iniciarTransaccion(async ({ tx }) => {
    await tx.usuario.update({ where: { usuario_id: usuarioId }, data });
    await registrarAuditoria(tx, { usuarioId: ctx.usuarioId, accion: 'usuario.estado', entidad: 'Usuario', registroId: usuarioId, detalle: { correo: u.correo, ...data } });
  });
}
