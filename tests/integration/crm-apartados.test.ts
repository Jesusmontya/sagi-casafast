import { beforeEach, describe, expect, it } from 'vitest';
import { actor, contarAuditoria, inmueble, prisma, rechaza, reiniciarDatos, solicitud } from './helpers';
import {
  apartarInmueble, cancelarApartado, crearAlerta, crearSolicitud, registrarConsentimiento, registrarInteraccion,
  registrarResultadoVisita, vencerApartados, cambiarEstadoAlerta,
} from '@/application/use-cases/atencion';

beforeEach(reiniciarDatos);

const enDias = (n: number) => new Date(Date.now() + n * 86_400_000);

async function segundaSolicitudCF0142() {
  const i = await inmueble('CF-0142');
  const fer = await prisma.usuario.findFirstOrThrow({ where: { nombre: 'Fernanda López' } });
  return crearSolicitud(await actor('ana'), { cliente_id: fer.usuario_id, sucursal_id: i.sucursal_id, tipo: 'compra', inmueble_id: i.inmueble_id, criterios: {} });
}

describe('Solicitudes, interacciones y visitas (9, 10, 11)', () => {
  it('registra una solicitud con cliente nuevo, seguimiento asignado y folio consecutivo', async () => {
    const i = await inmueble('CF-0139');
    const s = await crearSolicitud(await actor('ana'), {
      nuevo: { nombre: 'Pedro Salinas', telefono: '8112223344', correo: 'pedro@correo.mx', tipo_identificacion: 'INE', referencia_identificacion: 'SAPE01' },
      sucursal_id: i.sucursal_id, tipo: 'rentar', inmueble_id: i.inmueble_id, criterios: {},
    });
    expect(s.folio).toBe('SOL-090');
    const seg = await prisma.seguimiento.findUniqueOrThrow({ where: { solicitud_id: s.solicitud_id } });
    expect(seg.asesor_id).toBe((await actor('ana')).usuarioId);
    expect(await contarAuditoria('solicitud.crear', s.solicitud_id)).toBe(1);
  });

  it('registra una interacción y, si es visita, crea la Visita vinculada al inmueble', async () => {
    const s = await solicitud('SOL-088');
    const r1 = await registrarInteraccion(await actor('ana'), s.solicitud_id, { tipo: 'Seguimiento telefónico', fecha: new Date(), descripcion: 'Confirma visita', proxima_accion: 'Visita', proxima_fecha: enDias(1) });
    expect(r1.visitaId).toBeNull();
    const r2 = await registrarInteraccion(await actor('ana'), s.solicitud_id, { tipo: 'Visita al inmueble', fecha: enDias(1), descripcion: 'Visita a CF-0139', proxima_accion: '' });
    const v = await prisma.visita.findUniqueOrThrow({ where: { visita_id: r2.visitaId! } });
    expect(v.inmueble_id).toBe(s.inmueble_id);
    expect(v.estado).toBe('Programada');
    await registrarResultadoVisita(await actor('ana'), v.visita_id, 'Realizada', 'Le gustó; pide contrato');
    expect((await prisma.visita.findUniqueOrThrow({ where: { visita_id: v.visita_id } })).fecha_realizada).not.toBeNull();
  });

  it('una visita desde una búsqueda sin inmueble exige seleccionar el inmueble', async () => {
    const s = await solicitud('SOL-085');
    await rechaza(registrarInteraccion(await actor('ana'), s.solicitud_id, { tipo: 'Visita al inmueble', fecha: new Date(), descripcion: 'Visita' }), 'VALIDACION');
  });
});

describe('Alertas y consentimientos (12)', () => {
  it('no crea alertas sin consentimiento vigente; sí con él; revocar desactiva', async () => {
    const ana = await actor('ana');
    const carlos = await prisma.usuario.findFirstOrThrow({ where: { nombre: 'Carlos Hernández' } });
    await rechaza(crearAlerta(ana, carlos.usuario_id, { tipo: 'Casa', modalidad: 'Venta' }), 'SIN_CONSENTIMIENTO');
    expect(await prisma.alertaBusqueda.count({ where: { cliente_id: carlos.usuario_id } })).toBe(0);

    await registrarConsentimiento(ana, carlos.usuario_id, { aceptado: true, version_aviso: 'AP-2026.1', medio: 'presencial' });
    const a = await crearAlerta(ana, carlos.usuario_id, { tipo: 'Casa', modalidad: 'Venta', precioMax: 4_000_000 });
    expect(a.activa).toBe(true);

    await registrarConsentimiento(ana, carlos.usuario_id, { aceptado: false, version_aviso: 'AP-2026.1', medio: 'telefono' });
    expect((await prisma.alertaBusqueda.findUniqueOrThrow({ where: { alerta_id: a.alerta_id } })).activa).toBe(false);
    await rechaza(cambiarEstadoAlerta(ana, a.alerta_id, true), 'SIN_CONSENTIMIENTO');
  });
});

describe('Apartados (13, 14, 15)', () => {
  it('aparta desde la solicitud: inmueble Apartado, auditoría y notificación tras el commit', async () => {
    const s = await solicitud('SOL-089');
    const ap = await apartarInmueble(await actor('ana'), s.solicitud_id, { inicio: new Date(), vencimiento: enDias(5) });
    expect(ap.folio).toBe('AP-020');
    expect((await inmueble('CF-0142')).disponibilidad).toBe('Apartado');
    expect(await contarAuditoria('apartado.crear', ap.apartado_id)).toBe(1);
    expect(await contarAuditoria('notificacion.enviada', ap.apartado_id)).toBe(1);
  });

  it('nunca aparta desde una búsqueda sin inmueble concreto', async () => {
    const s = await solicitud('SOL-085');
    await rechaza(apartarInmueble(await actor('ana'), s.solicitud_id, { inicio: new Date(), vencimiento: enDias(5) }), 'SIN_INMUEBLE');
  });

  it('rechaza apartar un inmueble ya apartado y fechas inválidas', async () => {
    const otro = await prisma.solicitud.create({ data: { folio: 'SOL-099', cliente_id: (await solicitud('SOL-089')).cliente_id, inmueble_id: (await inmueble('CF-0136')).inmueble_id, sucursal_id: (await inmueble('CF-0136')).sucursal_id, tipo: 'compra', seguimiento: { create: { asesor_id: (await actor('ana')).usuarioId } } } });
    await rechaza(apartarInmueble(await actor('ana'), otro.solicitud_id, { inicio: new Date(), vencimiento: enDias(3) }), 'NO_DISPONIBLE');
    await rechaza(apartarInmueble(await actor('ana'), (await solicitud('SOL-089')).solicitud_id, { inicio: new Date(), vencimiento: enDias(-1) }), 'VALIDACION');
  });

  it('Escenario 1: dos asesores apartan simultáneamente el mismo inmueble y sólo uno lo obtiene', async () => {
    const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
    const mario = await actor('mario');
    await prisma.empleadoSucursal.create({ data: { empleado_id: mario.usuarioId, sucursal_id: nte.sucursal_id, alcance: 'operar' } });
    const s1 = await solicitud('SOL-089');
    const s2 = await segundaSolicitudCF0142();
    const resultados = await Promise.allSettled([
      apartarInmueble(await actor('ana'), s1.solicitud_id, { inicio: new Date(), vencimiento: enDias(5) }),
      apartarInmueble(mario, s2.solicitud_id, { inicio: new Date(), vencimiento: enDias(5) }),
    ]);
    const ok = resultados.filter((r) => r.status === 'fulfilled');
    const ko = resultados.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    expect(ok).toHaveLength(1);
    expect(ko).toHaveLength(1);
    expect(['NO_DISPONIBLE', 'APARTADO_DUPLICADO']).toContain(ko[0].reason.code);
    const i = await inmueble('CF-0142');
    expect(await prisma.apartado.count({ where: { inmueble_id: i.inmueble_id, estado: 'Vigente' } })).toBe(1);
  });

  it('la BD impide un segundo apartado vigente aunque se salte el backend (índice único parcial)', async () => {
    const ap = await prisma.apartado.findUniqueOrThrow({ where: { folio: 'AP-019' } });
    await expect(prisma.apartado.create({ data: { folio: 'AP-900', inmueble_id: ap.inmueble_id, solicitud_id: ap.solicitud_id, creado_por: ap.creado_por, inicio: new Date(), vencimiento: enDias(2) } })).rejects.toThrow();
  });

  it('cancela con motivo obligatorio y libera el inmueble', async () => {
    const ap = await prisma.apartado.findUniqueOrThrow({ where: { folio: 'AP-019' } });
    await rechaza(cancelarApartado(await actor('ana'), ap.apartado_id, ''), 'VALIDACION');
    await cancelarApartado(await actor('ana'), ap.apartado_id, 'El comprador desistió de la compra');
    const r = await prisma.apartado.findUniqueOrThrow({ where: { folio: 'AP-019' } });
    expect(r.estado).toBe('Cancelado');
    expect(r.motivo_cancelacion).toBe('El comprador desistió de la compra');
    expect((await inmueble('CF-0136')).disponibilidad).toBe('Disponible');
    expect(await contarAuditoria('apartado.cancelar', ap.apartado_id)).toBe(1);
  });

  it('no permite cancelar un apartado asociado a una operación cerrada', async () => {
    const s080 = await solicitud('SOL-080');
    const ap = await prisma.apartado.create({ data: { folio: 'AP-018', inmueble_id: s080.inmueble_id!, solicitud_id: s080.solicitud_id, creado_por: (await actor('mario')).usuarioId, inicio: enDias(-1), vencimiento: enDias(3) } });
    await rechaza(cancelarApartado(await actor('laura'), ap.apartado_id, 'Intento de cancelación'), 'OPERACION_CERRADA');
  });

  it('Escenario 7: el apartado vence, el inmueble vuelve a Disponible y el proceso es idempotente', async () => {
    await prisma.apartado.update({ where: { folio: 'AP-019' }, data: { inicio: enDias(-10), vencimiento: enDias(-1) } });
    const [a, b] = await Promise.all([vencerApartados(), vencerApartados()]);
    expect(a.length + b.length).toBe(1);
    expect(await vencerApartados()).toEqual([]);
    const ap = await prisma.apartado.findUniqueOrThrow({ where: { folio: 'AP-019' } });
    expect(ap.estado).toBe('Vencido');
    expect((await inmueble('CF-0136')).disponibilidad).toBe('Disponible');
    expect(await contarAuditoria('apartado.vencer', ap.apartado_id)).toBe(1);
    expect(await contarAuditoria('notificacion.enviada', ap.apartado_id)).toBe(1);
  });
});
