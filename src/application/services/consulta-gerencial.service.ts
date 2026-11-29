import { deLocalInput } from '@/lib/utils/fechas';
import { prisma } from '@/infrastructure/database/prisma';
import { autorizacion, Actor, ContextoUsuario } from './autorizacion.service';
import { PERMISOS } from '@/domain/enums';
import { AutorizacionError } from '@/domain/errors';
import { tasaConversion } from '@/domain/rules/conversion';
import { aCentesimas } from '@/domain/rules/numeros';
import { USUARIO_SISTEMA_ID } from '../use-cases/atencion';

export interface FiltroGerencial {
  sucursalId?: string;
  desde?: Date;
  hasta?: Date;
}

function rango(f: FiltroGerencial) {
  // Las fechas del filtro son días calendario: se interpretan en hora de Monterrey.
  const dia = (d: Date) => deLocalInput(new Date(d).toISOString().slice(0, 10));
  const desde = f.desde ? dia(f.desde) : new Date('2000-01-01');
  const hasta = f.hasta ? new Date(dia(f.hasta).getTime() + 86_400_000 - 1) : new Date('2100-01-01');
  return { gte: desde, lte: hasta };
}

/** ConsultaGerencial — todos los indicadores se calculan en PostgreSQL y respetan permisos y ámbito. */
export class ConsultaGerencial {
  private async contexto(actor: Actor, f: FiltroGerencial) {
    const ctx = await autorizacion.validarSesion(actor);
    autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.GERENCIA_CONSULTAR);
    const permitidas = autorizacion.sucursales(ctx, 'consultar');
    if (f.sucursalId && !permitidas.includes(f.sucursalId)) throw new AutorizacionError('No tienes acceso a esa sucursal.', 'FUERA_DE_AMBITO');
    return { ctx, sucursales: f.sucursalId ? [f.sucursalId] : permitidas };
  }

  async kpis(actor: Actor, f: FiltroGerencial = {}) {
    const { sucursales } = await this.contexto(actor, f);
    const [activos, solicitudes, cerradas, monto] = await Promise.all([
      prisma.inmueble.count({ where: { sucursal_id: { in: sucursales }, publicaciones: { some: { estado: 'Activa' } } } }),
      prisma.solicitud.count({ where: { sucursal_id: { in: sucursales }, estado: { in: ['Activa', 'EnProceso'] } } }),
      prisma.operacion.count({ where: { sucursal_id: { in: sucursales }, estado: 'Cerrada', fecha_cierre: rango(f) } }),
      prisma.operacion.aggregate({ _sum: { monto: true }, where: { sucursal_id: { in: sucursales }, estado: 'Cerrada', moneda: 'MXN', fecha_cierre: rango(f) } }),
    ]);
    return { inmueblesActivos: activos, solicitudesActivas: solicitudes, operacionesCerradas: cerradas, montoCerrado: aCentesimas(monto._sum.monto ?? 0) / 100 };
  }

  async resumenPorSucursales(actor: Actor, f: FiltroGerencial = {}) {
    const { sucursales } = await this.contexto(actor, f);
    const lista = await prisma.sucursal.findMany({ where: { sucursal_id: { in: sucursales } }, orderBy: { clave: 'asc' } });
    return Promise.all(
      lista.map(async (s) => {
        const [inventario, publicaciones, apartados, cerradas, monto] = await Promise.all([
          prisma.inmueble.count({ where: { sucursal_id: s.sucursal_id } }),
          prisma.publicacion.count({ where: { estado: 'Activa', inmueble: { sucursal_id: s.sucursal_id } } }),
          prisma.apartado.count({ where: { estado: 'Vigente', inmueble: { sucursal_id: s.sucursal_id } } }),
          prisma.operacion.count({ where: { sucursal_id: s.sucursal_id, estado: 'Cerrada', fecha_cierre: rango(f) } }),
          prisma.operacion.aggregate({ _sum: { monto: true }, where: { sucursal_id: s.sucursal_id, estado: 'Cerrada', moneda: 'MXN', fecha_cierre: rango(f) } }),
        ]);
        return { sucursalId: s.sucursal_id, clave: s.clave, nombre: s.nombre, inventario, publicaciones, apartados, cerradas, monto: aCentesimas(monto._sum.monto ?? 0) / 100 };
      }),
    );
  }

  /** Tasa de conversión = cerradas ÷ solicitudes atendidas (seguimientos abiertos en el periodo) × 100. */
  async rendimientoAsesores(actor: Actor, f: FiltroGerencial = {}) {
    const { sucursales } = await this.contexto(actor, f);
    const asesores = await prisma.empleado.findMany({
      where: { sucursal_id: { in: sucursales }, activo: true, usuario: { roles: { some: { rol: { nombre: 'Asesor' } } } } },
      include: { usuario: true, sucursal: true },
    });
    const r = await Promise.all(
      asesores.map(async (a) => {
        const [atendidas, visitas, cerradas] = await Promise.all([
          prisma.seguimiento.count({ where: { asesor_id: a.usuario_id, fecha_apertura: rango(f) } }),
          prisma.visita.count({ where: { estado: 'Realizada', fecha_realizada: rango(f), interaccion: { empleado_id: a.usuario_id } } }),
          prisma.operacion.count({ where: { asesor_id: a.usuario_id, estado: 'Cerrada', fecha_cierre: rango(f) } }),
        ]);
        return { asesorId: a.usuario_id, nombre: a.usuario.nombre, sucursal: a.sucursal.clave, atendidas, visitas, cerradas, tasa: tasaConversion(cerradas, atendidas) };
      }),
    );
    return r.sort((x, y) => y.cerradas - x.cerradas || y.atendidas - x.atendidas);
  }

  /** Bitácora: requiere auditoria.consultar; muestra acciones de empleados de las sucursales en ámbito y del sistema. */
  async auditoria(actor: Actor, f: FiltroGerencial = {}, limite = 50) {
    const ctx: ContextoUsuario = await autorizacion.validarSesion(actor);
    autorizacion.exigirPermisoYAmbito(ctx, PERMISOS.AUDITORIA_CONSULTAR);
    const permitidas = autorizacion.sucursales(ctx, 'consultar');
    if (f.sucursalId && !permitidas.includes(f.sucursalId)) throw new AutorizacionError('No tienes acceso a esa sucursal.', 'FUERA_DE_AMBITO');
    const sucursales = f.sucursalId ? [f.sucursalId] : permitidas;
    return prisma.auditoria.findMany({
      where: {
        fecha: rango(f),
        accion: { not: 'notificacion.enviada' },
        OR: [{ usuario: { empleado: { alcances: { some: { sucursal_id: { in: sucursales } } } } } }, { usuario_id: USUARIO_SISTEMA_ID }],
      },
      include: { usuario: true },
      orderBy: { fecha: 'desc' },
      take: limite,
    });
  }
}

export const consultaGerencial = new ConsultaGerencial();
