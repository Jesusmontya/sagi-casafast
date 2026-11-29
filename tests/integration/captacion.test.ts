import { beforeEach, describe, expect, it } from 'vitest';
import { actor, contarAuditoria, inmueble, pdf, png, prisma, rechaza, reiniciarDatos } from './helpers';
import {
  agregarPropietario, captarInmueble, cargarMultimedia, editarInmueble, guardarCondiciones, publicarInmueble, registrarInspeccion,
  actualizarPropietario, notificarCoincidencias,
} from '@/application/use-cases/captacion';
import { aprobarDocumento, cargarDocumento } from '@/application/use-cases/expediente';
import { crearAlerta, registrarConsentimiento } from '@/application/use-cases/atencion';
import { DomainError } from '@/domain/errors';

beforeEach(reiniciarDatos);

const base = (sucursal_id: string) => ({
  sucursal_id, tipo: 'Casa' as const, titulo: 'Casa en Cumbres Elite', descripcion: 'Casa en esquina', calle: 'Paseo de los Leones', num_exterior: '2200',
  colonia: 'Cumbres Elite', municipio: 'Monterrey', estado: 'Nuevo León', codigo_postal: '64349', latitud: 25.73, longitud: -100.39,
  terreno_m2: 200, construccion_m2: 180, recamaras: 3, banos_completos: 2, medios_banos: 1, estacionamientos: 2, niveles: 2, antiguedad: 5,
  estado_fisico: 'Bueno', estado_legal: 'Escriturado',
});

async function captarCompleto(modalidad: 'Venta' | 'Renta', precio: number) {
  const ana = await actor('ana'); const luis = await actor('luis');
  const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
  const inm = await captarInmueble(ana, base(nte.sucursal_id), { modalidad, precio, moneda: 'MXN', condiciones: 'Ninguna', deposito: modalidad === 'Renta' ? precio : '', mantenimiento: '', plazo_minimo_meses: modalidad === 'Renta' ? 12 : '' });
  const exp = await prisma.expediente.findUniqueOrThrow({ where: { inmueble_id: inm.inmueble_id } });
  for (const t of ['escritura', 'identificacion_propietarios', 'predial', 'autorizacion_comercializacion']) {
    const d = await cargarDocumento(ana, exp.expediente_id, t, pdf(t));
    await aprobarDocumento(luis, d.documento_id);
  }
  return { inm, exp, ana, luis };
}

describe('Captación y edición (4, 5)', () => {
  it('capta un inmueble En revisión con expediente de captación, borrador y auditoría', async () => {
    const ana = await actor('ana');
    const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
    const inm = await captarInmueble(ana, base(nte.sucursal_id), { modalidad: 'Venta', precio: 3_100_000, moneda: 'MXN', condiciones: '' });
    expect(inm.clave).toBe('CF-0143');
    expect(inm.disponibilidad).toBe('EnRevision');
    expect(await prisma.expediente.count({ where: { inmueble_id: inm.inmueble_id } })).toBe(1);
    expect((await prisma.publicacion.findFirstOrThrow({ where: { inmueble_id: inm.inmueble_id } })).estado).toBe('Borrador');
    expect(await contarAuditoria('inmueble.captar', inm.inmueble_id)).toBe(1);
  });

  it('valida superficies, coordenadas y código postal', async () => {
    const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
    const e = await rechaza(captarInmueble(await actor('ana'), { ...base(nte.sucursal_id), terreno_m2: -5, latitud: 120, codigo_postal: '12' }), 'VALIDACION');
    expect(e.motivos.join(' ')).toMatch(/negativo/);
    expect(e.motivos.length).toBeGreaterThanOrEqual(3);
  });

  it('edita la ficha y registra auditoría', async () => {
    const i = await inmueble('CF-0142');
    await editarInmueble(await actor('ana'), i.inmueble_id, { ...base(i.sucursal_id), titulo: 'Casa en Lomas del Valle (remodelada)', recamaras: 4 });
    const r = await inmueble('CF-0142');
    expect(r.recamaras).toBe(4);
    expect(await contarAuditoria('inmueble.editar', i.inmueble_id)).toBe(1);
  });

  it('el asistente no puede captar inmuebles', async () => {
    const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
    await rechaza(captarInmueble(await actor('luis'), base(nte.sucursal_id)), 'SIN_PERMISO');
  });

  it('carga multimedia validando el tipo real del archivo', async () => {
    const i = await inmueble('CF-0142');
    const m = await cargarMultimedia(await actor('ana'), i.inmueble_id, 'foto', png('fachada'));
    expect(m.ruta).toMatch(/\.png$/);
    await rechaza(cargarMultimedia(await actor('ana'), i.inmueble_id, 'foto', { nombre: 'falso.png', contenido: Buffer.from('no soy imagen') }), 'VALIDACION');
  });
});

describe('Propietarios y publicación (6, 7, 8)', () => {
  it('rechaza publicar si los propietarios no suman 100 %', async () => {
    const { inm, ana } = await captarCompleto('Venta', 2_900_000);
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Héctor Garza', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'GAHE001' }, fecha_inicio: '2020-01-01', porcentaje: 60, autorizacion_comercializacion: true }, pdf('aut'));
    const e = await rechaza(publicarInmueble(ana, inm.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos.some((m) => m.includes('60.00%'))).toBe(true);
  });

  it('Escenario 2: rechaza publicar sin autorización de todos los propietarios', async () => {
    const { inm, ana } = await captarCompleto('Venta', 2_900_000);
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Héctor Garza', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'GAHE001' }, fecha_inicio: '2020-01-01', porcentaje: 50, autorizacion_comercializacion: true }, pdf('aut'));
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Rosa Garza', telefono: '8111111112', tipo_identificacion: 'INE', referencia_identificacion: 'GARO002' }, fecha_inicio: '2020-01-01', porcentaje: 50, autorizacion_comercializacion: false });
    const e = await rechaza(publicarInmueble(ana, inm.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos).toContain('Rosa Garza no ha autorizado la comercialización.');
    expect((await inmueble(inm.clave)).disponibilidad).toBe('EnRevision');
    expect(await prisma.publicacion.count({ where: { inmueble_id: inm.inmueble_id, estado: 'Activa' } })).toBe(0);
  });

  it('exige evidencia al registrar una autorización', async () => {
    const { inm, ana } = await captarCompleto('Venta', 2_900_000);
    await rechaza(agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Sin Evidencia', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'X1' }, fecha_inicio: '2020-01-01', porcentaje: 100, autorizacion_comercializacion: true }), 'VALIDACION');
  });

  it('Escenario 3: rechaza publicar en renta sin inspección habitable vigente; acepta con ella', async () => {
    const { inm, ana } = await captarCompleto('Renta', 15_000);
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Dueño Único', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'DU1' }, fecha_inicio: '2020-01-01', porcentaje: 100, autorizacion_comercializacion: true }, pdf('aut'));
    let e = await rechaza(publicarInmueble(ana, inm.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos.join(' ')).toMatch(/inspección física/);

    await registrarInspeccion(ana, inm.inmueble_id, { fecha: new Date(), habitable: false, observaciones: 'Humedad severa' }, pdf('insp'));
    e = await rechaza(publicarInmueble(ana, inm.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos.join(' ')).toMatch(/no es habitable/);

    await registrarInspeccion(ana, inm.inmueble_id, { fecha: new Date(), habitable: true, observaciones: 'Reparado' }, pdf('insp2'));
    const pub = await publicarInmueble(ana, inm.inmueble_id);
    expect(pub.estado).toBe('Activa');
    expect(pub.autorizada_por).toBe(ana.usuarioId);
    expect((await inmueble(inm.clave)).disponibilidad).toBe('Disponible');
    expect(await contarAuditoria('publicacion.activar', pub.publicacion_id)).toBe(1);
  });

  it('la venta no exige inspección; documentos pendientes sí bloquean', async () => {
    const ana = await actor('ana');
    const nte = await prisma.sucursal.findUniqueOrThrow({ where: { clave: 'SUC-NTE' } });
    const inm = await captarInmueble(ana, base(nte.sucursal_id), { modalidad: 'Venta', precio: 1_000_000, moneda: 'MXN', condiciones: '' });
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Dueño Único', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'DU1' }, fecha_inicio: '2020-01-01', porcentaje: 100, autorizacion_comercializacion: true }, pdf('aut'));
    const e = await rechaza(publicarInmueble(ana, inm.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos.filter((m) => m.startsWith('Expediente de captación')).length).toBe(4);
    expect(e.motivos.join(' ')).not.toMatch(/inspección/);
  });

  it('CF-0131 (local en revisión) no puede publicarse: propietario sin autorizar, documento pendiente y sin inspección', async () => {
    const i = await inmueble('CF-0131');
    const e = await rechaza(publicarInmueble(await actor('ana'), i.inmueble_id), 'PUBLICACION_RECHAZADA');
    expect(e.motivos.join('\n')).toMatch(/no ha autorizado/);
    expect(e.motivos.join('\n')).toMatch(/pendiente de revisión/);
    expect(e.motivos.join('\n')).toMatch(/inspección/);
  });

  it('al autorizar al propietario actualiza el registro', async () => {
    const i = await inmueble('CF-0131');
    const p = await prisma.propiedad.findFirstOrThrow({ where: { inmueble_id: i.inmueble_id } });
    await actualizarPropietario(await actor('ana'), i.inmueble_id, p.cliente_id, p.fecha_inicio, { autorizacion_comercializacion: true }, pdf('aut'));
    const r = await prisma.propiedad.findFirstOrThrow({ where: { inmueble_id: i.inmueble_id } });
    expect(r.autorizacion_comercializacion).toBe(true);
    expect(r.fecha_autorizacion).not.toBeNull();
  });

  it('al publicar notifica a las alertas compatibles con consentimiento vigente', async () => {
    const { inm, ana } = await captarCompleto('Venta', 2_900_000);
    await agregarPropietario(ana, inm.inmueble_id, { nuevo: { nombre: 'Dueño Único', telefono: '8111111111', tipo_identificacion: 'INE', referencia_identificacion: 'DU1' }, fecha_inicio: '2020-01-01', porcentaje: 100, autorizacion_comercializacion: true }, pdf('aut'));
    // Carlos tiene consentimiento NO aceptado: su alerta no puede existir ni notificarse.
    const carlos = await prisma.usuario.findFirstOrThrow({ where: { nombre: 'Carlos Hernández' } });
    await rechaza(crearAlerta(ana, carlos.usuario_id, { colonia: 'Cumbres' }), 'SIN_CONSENTIMIENTO');
    await publicarInmueble(ana, inm.inmueble_id);
    const notificados = await notificarCoincidencias(inm.inmueble_id);
    const fernanda = await prisma.alertaBusqueda.findFirstOrThrow({ where: { cliente: { usuario: { nombre: 'Fernanda López' } } } });
    expect(notificados).toEqual([fernanda.alerta_id]);
    expect(await prisma.auditoria.count({ where: { accion: 'notificacion.enviada', registro_id: fernanda.alerta_id } })).toBeGreaterThanOrEqual(1);
    // Revocar el consentimiento detiene las notificaciones.
    await registrarConsentimiento(ana, fernanda.cliente_id, { aceptado: false, version_aviso: 'AP-2026.1', medio: 'telefono' });
    expect(await notificarCoincidencias(inm.inmueble_id)).toEqual([]);
  });

  it('cambiar condiciones de modalidad retira la publicación activa', async () => {
    const i = await inmueble('CF-0142');
    await guardarCondiciones(await actor('ana'), i.inmueble_id, { modalidad: 'Renta', precio: 25_000, moneda: 'MXN', condiciones: '' });
    expect(await prisma.publicacion.count({ where: { inmueble_id: i.inmueble_id, estado: 'Activa' } })).toBe(0);
  });

  it('las reglas de BD impiden porcentajes fuera de rango aunque se salte el backend', async () => {
    const i = await inmueble('CF-0142');
    const cli = await prisma.cliente.findFirstOrThrow();
    await expect(prisma.propiedad.create({ data: { inmueble_id: i.inmueble_id, cliente_id: cli.usuario_id, fecha_inicio: new Date('2024-01-01'), porcentaje: 150 } })).rejects.toThrow(/propiedad_porcentaje_chk/);
    expect(DomainError).toBeDefined();
  });
});
