import { prisma } from '@/infrastructure/database/prisma';
import { AutorizacionError } from '@/domain/errors';
import type { CodigoPermiso } from '@/domain/enums';

/** Identidad mínima que llega desde la sesión de Auth.js (nunca desde un selector del frontend). */
export interface Actor {
  usuarioId: string;
}

export interface ContextoUsuario {
  usuarioId: string;
  nombre: string;
  correo: string | null;
  roles: string[];
  permisos: Set<string>;
  esEmpleado: boolean;
  empleadoId: string | null;
  sucursalPrincipalId: string | null;
  /** sucursal_id → alcance ('operar' implica también consultar) */
  alcances: Map<string, 'operar' | 'consultar'>;
}

export type Modo = 'consultar' | 'operar';

/**
 * AutorizacionService — valida en backend, en este orden:
 * 1) sesión activa, 2) usuario habilitado y activo, 3) rol asignado, 4) permiso específico,
 * 5) sucursal correspondiente y 6) alcance (operar / consultar).
 */
export class AutorizacionService {
  async validarSesion(actor: Actor | null | undefined): Promise<ContextoUsuario> {
    if (!actor?.usuarioId) throw new AutorizacionError('No hay una sesión activa.', 'SIN_SESION');
    const u = await prisma.usuario.findUnique({
      where: { usuario_id: actor.usuarioId },
      include: {
        roles: { include: { rol: { include: { permisos: { include: { permiso: true } } } } } },
        empleado: { include: { alcances: true } },
      },
    });
    if (!u) throw new AutorizacionError('La sesión no corresponde a un usuario existente.', 'SIN_SESION');
    if (!u.activo || !u.acceso_habilitado) throw new AutorizacionError('El usuario está inactivo o sin acceso habilitado.', 'USUARIO_INACTIVO');
    if (u.roles.length === 0) throw new AutorizacionError('El usuario no tiene un rol asignado.', 'SIN_ROL');
    if (u.empleado && !u.empleado.activo) throw new AutorizacionError('El empleado está dado de baja.', 'USUARIO_INACTIVO');

    const permisos = new Set<string>();
    for (const ur of u.roles) for (const rp of ur.rol.permisos) permisos.add(rp.permiso.codigo);
    const alcances = new Map<string, 'operar' | 'consultar'>();
    for (const a of u.empleado?.alcances ?? []) alcances.set(a.sucursal_id, a.alcance);

    return {
      usuarioId: u.usuario_id,
      nombre: u.nombre,
      correo: u.correo,
      roles: u.roles.map((r) => r.rol.nombre),
      permisos,
      esEmpleado: !!u.empleado,
      empleadoId: u.empleado?.usuario_id ?? null,
      sucursalPrincipalId: u.empleado?.sucursal_id ?? null,
      alcances,
    };
  }

  tienePermiso(ctx: ContextoUsuario, permiso: CodigoPermiso) {
    return ctx.permisos.has(permiso);
  }

  puedeConsultar(ctx: ContextoUsuario, sucursalId: string) {
    return ctx.alcances.has(sucursalId);
  }

  puedeOperar(ctx: ContextoUsuario, sucursalId: string) {
    return ctx.alcances.get(sucursalId) === 'operar';
  }

  /** Sucursales visibles para el usuario según su modo. */
  sucursales(ctx: ContextoUsuario, modo: Modo = 'consultar'): string[] {
    return [...ctx.alcances.entries()].filter(([, a]) => modo === 'consultar' || a === 'operar').map(([s]) => s);
  }

  /** Exige permiso y, si se indica sucursal, el alcance correspondiente. Lanza AutorizacionError. */
  exigirPermisoYAmbito(ctx: ContextoUsuario, permiso: CodigoPermiso, sucursalId?: string | null, modo: Modo = 'operar') {
    if (!ctx.esEmpleado || !ctx.empleadoId) throw new AutorizacionError('Sólo personal de la agencia puede realizar esta acción.');
    if (!ctx.permisos.has(permiso)) throw new AutorizacionError(`No tienes el permiso "${permiso}".`, 'SIN_PERMISO');
    if (sucursalId) {
      const ok = modo === 'operar' ? this.puedeOperar(ctx, sucursalId) : this.puedeConsultar(ctx, sucursalId);
      if (!ok)
        throw new AutorizacionError(
          modo === 'operar' ? 'No tienes alcance para operar en esta sucursal.' : 'No tienes acceso a la información de esta sucursal.',
          'FUERA_DE_AMBITO',
        );
    }
    return ctx.empleadoId;
  }

  /** Atajo: valida sesión + permiso + ámbito y devuelve contexto y empleadoId. */
  async autorizar(actor: Actor, permiso: CodigoPermiso, sucursalId?: string | null, modo: Modo = 'operar') {
    const ctx = await this.validarSesion(actor);
    const empleadoId = this.exigirPermisoYAmbito(ctx, permiso, sucursalId, modo);
    return { ctx, empleadoId };
  }
}

export const autorizacion = new AutorizacionService();
