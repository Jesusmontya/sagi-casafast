import { beforeEach, describe, expect, it } from 'vitest';
import { actor, contarAuditoria, inmueble, operacion, pdf, prisma, rechaza, reiniciarDatos, solicitud } from './helpers';
import { aprobarDocumento, cargarDocumento, rechazarDocumento, registrarEvaluacion } from '@/application/use-cases/expediente';
import { apartarInmueble, crearSolicitud, iniciarOperacion } from '@/application/use-cases/atencion';
import { cerrarOperacion, guardarAvanceArrendamiento, guardarAvanceVenta, verificarCierre } from '@/application/use-cases/operacion';
import { consultaGerencial } from '@/application/services/consulta-gerencial.service';

beforeEach(reiniciarDatos);

const enDias = (n: number) => new Date(Date.now() + n * 86_400_000);

async function completarOP041() {
  const luis = await actor('luis');
  const op = await operacion('OP-041');
  for (const d of await prisma.documento.findMany({ where: { expediente_id: op.expediente_id!, estado_revision: 'Pendiente' } })) await aprobarDocumento(luis, d.documento_id);
  const notario = await prisma.notario.findFirstOrThrow({ where: { numero_notaria: '42' } });
  await guardarAvanceVenta(luis, op.operacion_id, {
    monto: 6_200_000, modalidad_pago: 'financiamiento', notario_id: notario.externo_id, referencia_escritura: 'Escritura 19,027 Vol. 330', fecha_formalizacion: new Date(),
  }, { constancia: pdf('constancia') });
  return op;
}

describe('Expedientes: documentos y evaluaciones (16–19)', () => {
  it('carga como nueva versión conservando el historial; el rechazo exige motivo', async () => {
    const luis = await actor('luis');
    const op = await operacion('OP-041');
    const pendiente = await prisma.documento.findFirstOrThrow({ where: { expediente_id: op.expediente_id!, tipo: 'identificacion_vendedor' } });
    await rechaza(rechazarDocumento(luis, pendiente.documento_id, ''), 'VALIDACION');
    await rechazarDocumento(luis, pendiente.documento_id, 'Identificación vencida');
    const nueva = await cargarDocumento(await actor('ana'), op.expediente_id!, 'identificacion_vendedor', pdf('ine-vigente'));
    const versiones = await prisma.documento.findMany({ where: { expediente_id: op.expediente_id!, tipo: 'identificacion_vendedor' } });
    expect(versiones).toHaveLength(2);
    expect(versiones.find((v) => v.documento_id === pendiente.documento_id)!.estado_revision).toBe('Rechazado');
    await aprobarDocumento(luis, nueva.documento_id);
    await rechaza(aprobarDocumento(luis, nueva.documento_id), 'YA_REVISADO');
    expect(await contarAuditoria('documento.rechazar', pendiente.documento_id)).toBe(1);
  });

  it('registra avalúos y dictámenes validando el tipo de participante', async () => {
    const luis = await actor('luis');
    const op = await operacion('OP-041');
    const valuador = await prisma.valuador.findFirstOrThrow({ where: { especialidad: 'Comercial' } });
    const bbva = await prisma.entidadFinanciera.findFirstOrThrow();
    const av = await registrarEvaluacion(luis, op.expediente_id!, { externo_id: valuador.externo_id, tipo: 'avaluo', referencia: 'AV-2', fecha_solicitud: enDias(-3), fecha_resultado: new Date(), resultado: 'Validado', valor_avaluo: 6_300_000, moneda: 'MXN' }, pdf('av'));
    expect(av.valor_avaluo?.toString()).toBe('6300000');
    await rechaza(registrarEvaluacion(luis, op.expediente_id!, { externo_id: bbva.externo_id, tipo: 'avaluo', referencia: 'X', fecha_solicitud: new Date() }, pdf('x')), 'VALIDACION');
    const cr = await registrarEvaluacion(luis, op.expediente_id!, { externo_id: bbva.externo_id, tipo: 'credito', referencia: 'BBVA-2', fecha_solicitud: enDias(-3), fecha_resultado: new Date(), resultado: 'Aprobado' }, pdf('cr'));
    expect(cr.resultado).toBe('Aprobado');
  });
});

describe('Cierre de venta (20, 21, 23)', () => {
  it('Escenario 4: rechaza cerrar OP-041 con documentos pendientes e indica exactamente qué falta', async () => {
    const op = await operacion('OP-041');
    const e = await rechaza(cerrarOperacion(await actor('laura'), op.clave_idempotencia), 'CIERRE_RECHAZADO');
    expect(e.motivos).toContain('Documento — Identificación oficial del vendedor: pendiente de revisión');
    expect(e.motivos).toContain('Documento — Certificado de libertad de gravamen: pendiente de revisión');
    expect(e.motivos).toContain('Falta el número o referencia de escritura.');
    expect(e.motivos).toContain('Falta la constancia notarial.');
    const sin = await operacion('OP-041');
    expect(sin.estado).toBe('EnProceso');
    expect((await inmueble('CF-0136')).disponibilidad).toBe('Apartado');
  });

  it('el asistente no puede cerrar operaciones', async () => {
    const op = await completarOP041();
    await rechaza(cerrarOperacion(await actor('luis'), op.clave_idempotencia), 'SIN_PERMISO');
  });

  it('cierra la venta completa de forma atómica y Escenario 6: la misma clave no duplica el cierre', async () => {
    const op = await completarOP041();
    expect(await verificarCierre(await actor('laura'), op.operacion_id)).toEqual([]);
    const laura = await actor('laura');
    const [r1, r2] = await Promise.all([cerrarOperacion(laura, op.clave_idempotencia), cerrarOperacion(laura, op.clave_idempotencia)]);
    expect([r1.repetido, r2.repetido].sort()).toEqual([false, true]);
    const r3 = await cerrarOperacion(laura, op.clave_idempotencia);
    expect(r3.repetido).toBe(true);
    expect(r3.fecha_cierre.getTime()).toBe(r1.repetido ? r2.fecha_cierre.getTime() : r1.fecha_cierre.getTime());

    const final = await operacion('OP-041');
    expect(final.estado).toBe('Cerrada');
    expect((await inmueble('CF-0136')).disponibilidad).toBe('Vendida');
    expect(await prisma.publicacion.count({ where: { inmueble_id: final.inmueble_id, estado: 'Activa' } })).toBe(0);
    expect((await prisma.apartado.findUniqueOrThrow({ where: { folio: 'AP-019' } })).estado).toBe('Consumido');
    const s = await solicitud('SOL-086');
    expect(s.estado).toBe('Cerrada');
    expect((await prisma.seguimiento.findUniqueOrThrow({ where: { solicitud_id: s.solicitud_id } })).estado).toBe('Cerrado');
    expect(await contarAuditoria('operacion.cerrar', final.operacion_id)).toBe(1);
    expect(await contarAuditoria('notificacion.enviada', final.operacion_id)).toBe(1);
    // La BD protege la operación cerrada
    await expect(prisma.operacion.delete({ where: { operacion_id: final.operacion_id } })).rejects.toThrow();
  });

  it('Escenario 5: rechaza cerrar con un apartado perteneciente a otra solicitud', async () => {
    const ana = await actor('ana');
    const i = await inmueble('CF-0142');
    const fer = await prisma.usuario.findFirstOrThrow({ where: { nombre: 'Fernanda López' } });
    const otra = await crearSolicitud(ana, { cliente_id: fer.usuario_id, sucursal_id: i.sucursal_id, tipo: 'compra', inmueble_id: i.inmueble_id, criterios: {} });
    await apartarInmueble(ana, otra.solicitud_id, { inicio: new Date(), vencimiento: enDias(5) });
    const op = await iniciarOperacion(ana, { solicitud_id: (await solicitud('SOL-089')).solicitud_id, clave_idempotencia: 'test-esc5-cf0142-sol089' });
    const e = await rechaza(cerrarOperacion(await actor('laura'), op.clave_idempotencia), 'CIERRE_RECHAZADO');
    expect(e.motivos).toContain('El inmueble tiene un apartado vigente perteneciente a otra solicitud.');
  });

  it('iniciar operación es idempotente por clave', async () => {
    const ana = await actor('ana');
    const s = await solicitud('SOL-089');
    const a = await iniciarOperacion(ana, { solicitud_id: s.solicitud_id, clave_idempotencia: 'test-idem-iniciar-0001' });
    const b = await iniciarOperacion(ana, { solicitud_id: s.solicitud_id, clave_idempotencia: 'test-idem-iniciar-0001' });
    expect(b.operacion_id).toBe(a.operacion_id);
    expect(await prisma.operacion.count({ where: { inmueble_id: s.inmueble_id! } })).toBe(1);
  });
});

describe('Cierre de arrendamiento (22) e indicadores (24, 25)', () => {
  it('cierra un arrendamiento completo: CF-0139 queda Rentada y los KPIs lo reflejan', async () => {
    const ana = await actor('ana'); const luis = await actor('luis'); const laura = await actor('laura');
    const antes = await consultaGerencial.kpis(laura);
    const s = await solicitud('SOL-088');
    const op = await iniciarOperacion(ana, { solicitud_id: s.solicitud_id, clave_idempotencia: 'test-arr-cf0139-sol088' });
    expect(op.tipo).toBe('Arrendamiento');

    let motivos = await verificarCierre(laura, op.operacion_id);
    expect(motivos).toContain('Falta una investigación del arrendatario aprobada.');
    expect(motivos).toContain('Falta el contrato firmado y registrado.');

    for (const t of ['identificacion_arrendatario', 'comprobante_ingresos', 'identificacion_arrendador']) {
      const d = await cargarDocumento(ana, op.expediente_id!, t, pdf(t));
      await aprobarDocumento(luis, d.documento_id);
    }
    const inv = await prisma.investigadora.findFirstOrThrow();
    await registrarEvaluacion(luis, op.expediente_id!, { externo_id: inv.externo_id, tipo: 'investigacion', referencia: 'INV-551', fecha_solicitud: enDias(-2), fecha_resultado: new Date(), resultado: 'Aprobado' }, pdf('inv'));

    // Fechas incoherentes se rechazan en validación
    await rechaza(guardarAvanceArrendamiento(luis, op.operacion_id, { monto: 18500, inicio: enDias(30), fin: enDias(1), renta_mensual: 18500, deposito: 18500, mantenimiento: 1200, aceptacion_propietario: true, aceptacion_arrendatario: true }), 'VALIDACION');

    await guardarAvanceArrendamiento(luis, op.operacion_id, {
      monto: 18500, inicio: enDias(1), fin: enDias(366), renta_mensual: 18500, deposito: 18500, mantenimiento: 1200,
      aceptacion_propietario: true, aceptacion_arrendatario: true, fecha_firma_contrato: new Date(),
    }, { evidenciaPago: pdf('pago'), contrato: pdf('contrato') });

    motivos = await verificarCierre(laura, op.operacion_id);
    expect(motivos).toEqual([]);
    const r = await cerrarOperacion(laura, op.clave_idempotencia);
    expect(r.repetido).toBe(false);
    expect((await inmueble('CF-0139')).disponibilidad).toBe('Rentada');
    expect((await prisma.contrato.findUniqueOrThrow({ where: { operacion_id: op.operacion_id } })).estado).toBe('Firmado');

    const despues = await consultaGerencial.kpis(laura);
    expect(despues.operacionesCerradas).toBe(antes.operacionesCerradas + 1);
    expect(despues.montoCerrado).toBe(antes.montoCerrado + 18500);
    expect(despues.inmueblesActivos).toBe(antes.inmueblesActivos - 1);

    const resumen = await consultaGerencial.resumenPorSucursales(laura);
    expect(resumen.find((x) => x.clave === 'SUC-NTE')!.cerradas).toBe(1);
    const asesores = await consultaGerencial.rendimientoAsesores(laura);
    const anaR = asesores.find((a) => a.nombre === 'Ana Torres')!;
    expect(anaR.cerradas).toBe(1);
    expect(anaR.tasa).toBeCloseTo((1 / anaR.atendidas) * 100, 0);

    const aud = await consultaGerencial.auditoria(laura);
    expect(aud.some((a) => a.accion === 'operacion.cerrar' && a.registro_id === op.operacion_id)).toBe(true);
    await rechaza(consultaGerencial.auditoria(ana), 'SIN_PERMISO');
  });

  it('el gerente no puede filtrar una sucursal fuera de su ámbito', async () => {
    const otra = await prisma.sucursal.create({ data: { agencia_id: (await prisma.agencia.findFirstOrThrow()).agencia_id, clave: 'SUC-OTE', nombre: 'Oriente', calle: 'X', numero: '1', colonia: 'X', municipio: 'Guadalupe', estado: 'NL', codigo_postal: '67100', telefono: '1' } });
    await rechaza(consultaGerencial.kpis(await actor('laura'), { sucursalId: otra.sucursal_id }), 'FUERA_DE_AMBITO');
  });
});
