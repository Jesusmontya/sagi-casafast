import { describe, expect, it } from 'vitest';
import { validarPropietarios, totalPorcentaje } from '@/domain/rules/propietarios';
import { motivosNoPublicable, SnapshotPublicacion } from '@/domain/rules/publicacion';
import { evaluarExpediente, versionesVigentes } from '@/domain/rules/expediente';
import { motivosNoCerrable, SnapshotCierre } from '@/domain/rules/cierre';
import { coincide, consentimientoVigente } from '@/domain/rules/alertas';
import { validarFechasApartado } from '@/domain/rules/apartado';
import { tasaConversion } from '@/domain/rules/conversion';
import { aCentesimas } from '@/domain/rules/numeros';

const hace = (d: number) => new Date(Date.now() - d * 86_400_000);
const prop = (nombre: string, porcentaje: string, aut = true) => ({ nombre, porcentaje, autorizacion_comercializacion: aut, evidencia_autorizacion: aut ? 'x.pdf' : null, fecha_fin: null });
const docsCaptacion = ['escritura', 'identificacion_propietarios', 'predial', 'autorizacion_comercializacion'].map((tipo) => ({ tipo, fecha: hace(5), estado_revision: 'Aprobado' as const }));

describe('numeros', () => {
  it('suma en centésimas sin errores de coma flotante', () => {
    expect(aCentesimas('33.33') + aCentesimas('33.33') + aCentesimas('33.34')).toBe(10000);
    expect(aCentesimas(0.1) + aCentesimas(0.2)).toBe(30);
    expect(aCentesimas('-12.5')).toBe(-1250);
  });
});

describe('propietarios', () => {
  it('exige 100 % exacto y autorización con evidencia de todos', () => {
    expect(validarPropietarios([prop('A', '70.00'), prop('B', '30.00')])).toEqual([]);
    expect(validarPropietarios([prop('A', '70.00'), prop('B', '29.99')])[0]).toMatch(/99.99%/);
    expect(validarPropietarios([prop('A', '50'), prop('B', '50', false)])).toEqual(['B no ha autorizado la comercialización.']);
    expect(validarPropietarios([])).toHaveLength(1);
  });
  it('ignora propietarios cuya vigencia terminó', () => {
    const viejo = { ...prop('Viejo', '100'), fecha_fin: hace(30) };
    expect(totalPorcentaje([prop('A', '100')])).toBe(10000);
    expect(validarPropietarios([viejo, prop('Nuevo', '100')])).toEqual([]);
  });
});

describe('publicarSiCumple', () => {
  const base: SnapshotPublicacion = {
    modalidad: 'Venta', precio: 1000, disponibilidad: 'EnRevision', estado_fisico: 'Bueno', estado_legal: 'Escriturado',
    sucursalActiva: true, sucursalOperable: true, documentosCaptacion: docsCaptacion, propietarios: [prop('A', '100')], inspecciones: [],
  };
  it('venta completa sin inspección es publicable', () => expect(motivosNoPublicable(base)).toEqual([]));
  it('renta requiere inspección habitable vigente (≤180 días)', () => {
    expect(motivosNoPublicable({ ...base, modalidad: 'Renta' }).join()).toMatch(/inspección/);
    expect(motivosNoPublicable({ ...base, modalidad: 'Renta', inspecciones: [{ fecha: hace(200), habitable: true }] }).join()).toMatch(/inspección/);
    expect(motivosNoPublicable({ ...base, modalidad: 'Renta', inspecciones: [{ fecha: hace(10), habitable: false }] }).join()).toMatch(/no es habitable/);
    expect(motivosNoPublicable({ ...base, modalidad: 'Renta', inspecciones: [{ fecha: hace(10), habitable: true }] })).toEqual([]);
  });
  it('estado legal/físico, sucursal y expediente', () => {
    const m = motivosNoPublicable({ ...base, estado_legal: 'Litigio', estado_fisico: 'Inhabitable', sucursalOperable: false, documentosCaptacion: null });
    expect(m).toHaveLength(4);
  });
});

describe('expediente', () => {
  it('usa la versión más reciente de cada requisito; no cuenta archivos', () => {
    const docs = [
      ...docsCaptacion,
      { tipo: 'predial', fecha: new Date(), estado_revision: 'Rechazado' as const },
      { tipo: 'otro', fecha: new Date(), estado_revision: 'Aprobado' as const },
      { tipo: 'otro2', fecha: new Date(), estado_revision: 'Aprobado' as const },
    ];
    expect(versionesVigentes(docs).get('predial')!.estado_revision).toBe('Rechazado');
    const ev = evaluarExpediente('captacion', docs);
    expect(ev.completo).toBe(false);
    expect(ev.aprobados).toBe(3);
    expect(ev.faltantes[0]).toMatch(/rechazado/);
  });
  it('requisitos condicionales: aval y financiamiento', () => {
    expect(evaluarExpediente('venta', [], { financiamiento: true }).total).toBe(5);
    expect(evaluarExpediente('venta', []).total).toBe(4);
    expect(evaluarExpediente('arrendamiento', [], { aval: true }).total).toBe(4);
  });
});

describe('cierre', () => {
  const venta: SnapshotCierre = {
    tipo: 'Venta', estadoOperacion: 'EnProceso', disponibilidad: 'Apartado', solicitudesOperacion: ['s1'],
    apartadoVigente: { solicitud_id: 's1', vencimiento: new Date(Date.now() + 86_400_000) },
    expediente: { pertenece: true, documentos: ['identificacion_comprador', 'identificacion_vendedor', 'certificado_libertad_gravamen', 'constancia_no_adeudo'].map((tipo) => ({ tipo, fecha: new Date(), estado_revision: 'Aprobado' as const })) },
    partes: [{ papel: 'comprador' }, { papel: 'vendedor' }],
    evaluaciones: [{ tipo: 'avaluo', resultado: 'Validado', valor_avaluo: 100, externoActivo: true }],
    venta: { modalidad_pago: 'contado', evidencia_pago: 'p.pdf', formalizacion: { notario: true, referencia_escritura: 'E-1', fecha: new Date(), evidencia: 'c.pdf' } },
  };
  it('venta de contado completa es cerrable', () => expect(motivosNoCerrable(venta)).toEqual([]));
  it('financiamiento exige dictamen aprobado y carta de crédito', () => {
    const m = motivosNoCerrable({ ...venta, venta: { ...venta.venta!, modalidad_pago: 'financiamiento' } });
    expect(m.join('\n')).toMatch(/dictamen de crédito/);
    expect(m.join('\n')).toMatch(/Carta de aprobación de crédito/);
  });
  it('apartado de otra solicitud, expediente ajeno y operación ya cerrada', () => {
    expect(motivosNoCerrable({ ...venta, apartadoVigente: { solicitud_id: 'otra', vencimiento: new Date(Date.now() + 1e6) } })).toContain('El inmueble tiene un apartado vigente perteneciente a otra solicitud.');
    expect(motivosNoCerrable({ ...venta, expediente: { pertenece: false, documentos: [] } }).join()).toMatch(/no corresponde/);
    expect(motivosNoCerrable({ ...venta, estadoOperacion: 'Cerrada', disponibilidad: 'Vendida' })).toHaveLength(2);
  });
  it('arrendamiento con aval exige dos investigaciones y contrato firmado', () => {
    const arr: SnapshotCierre = {
      tipo: 'Arrendamiento', estadoOperacion: 'EnProceso', disponibilidad: 'Disponible', solicitudesOperacion: ['s'], apartadoVigente: null,
      expediente: { pertenece: true, documentos: ['identificacion_arrendatario', 'comprobante_ingresos', 'identificacion_arrendador', 'identificacion_aval'].map((tipo) => ({ tipo, fecha: new Date(), estado_revision: 'Aprobado' as const })) },
      partes: [{ papel: 'arrendador' }, { papel: 'arrendatario' }, { papel: 'aval' }],
      evaluaciones: [{ tipo: 'investigacion', resultado: 'Aprobado', valor_avaluo: null, externoActivo: true }],
      arrendamiento: { inicio: new Date(), fin: new Date(Date.now() - 1), aceptacion_propietario: true, aceptacion_arrendatario: false, evidencia_pago: '' },
      contrato: { estado: 'Borrador', fecha_firma: null, evidencia: '' },
    };
    const m = motivosNoCerrable(arr);
    expect(m).toEqual(expect.arrayContaining([
      'Hay aval registrado: se requiere investigación aprobada del candidato y del aval.',
      'Falta la aceptación del arrendatario.', 'La fecha de inicio debe ser anterior a la fecha de fin.',
      'Falta la evidencia de pago inicial.', 'Falta el contrato firmado y registrado.',
    ]));
  });
});

describe('alertas', () => {
  const inm = { colonia: 'Cumbres Elite', municipio: 'Monterrey', tipo: 'Casa', recamaras: 3, modalidad: 'Venta' as const, precio: 2_900_000 };
  it('coincide ignorando acentos y mayúsculas', () => {
    expect(coincide({ colonia: 'cumbres', tipo: 'Casa', precioMax: 3_000_000, recamarasMin: 3 }, inm)).toBe(true);
    expect(coincide({ colonia: 'MONTERREY' }, inm)).toBe(true);
    expect(coincide({ precioMax: 2_000_000 }, inm)).toBe(false);
    expect(coincide({ modalidad: 'Renta' }, inm)).toBe(false);
  });
  it('el consentimiento vigente es el más reciente y aceptado', () => {
    const c = [{ proposito: 'alertas_busqueda', aceptado: true, fecha: hace(10) }, { proposito: 'alertas_busqueda', aceptado: false, fecha: hace(1) }];
    expect(consentimientoVigente(c, 'alertas_busqueda')).toBeNull();
    expect(consentimientoVigente(c.slice(0, 1), 'alertas_busqueda')).not.toBeNull();
    expect(consentimientoVigente([{ proposito: 'marketing', aceptado: true, fecha: hace(1) }], 'alertas_busqueda')).toBeNull();
  });
});

describe('apartado y conversión', () => {
  it('fechas de apartado', () => {
    expect(validarFechasApartado(new Date(), new Date(Date.now() + 86_400_000))).toEqual([]);
    expect(validarFechasApartado(new Date(), new Date(Date.now() - 1000))).toHaveLength(2);
    expect(validarFechasApartado(new Date(), new Date(Date.now() + 40 * 86_400_000))[0]).toMatch(/30 días/);
  });
  it('tasa de conversión documentada', () => {
    expect(tasaConversion(1, 4)).toBe(25);
    expect(tasaConversion(2, 3)).toBe(66.7);
    expect(tasaConversion(0, 0)).toBe(0);
  });
});
