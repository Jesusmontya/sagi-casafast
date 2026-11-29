import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pdfDemo, pngDemo } from './seed-assets';
import { DESCRIPCION_PERMISOS, PERMISOS } from '../src/domain/enums';

export const USUARIO_SISTEMA_ID = '00000000-0000-4000-8000-000000000001';
/** Contraseña inicial de las cuentas demo (sólo desarrollo; se guarda únicamente su hash bcrypt). */
export const PASSWORD_DEMO = 'CasaFast#2026';

export const CUENTAS_DEMO = {
  ana: 'ana.torres@casafast.mx',
  luis: 'luis.vega@casafast.mx',
  laura: 'laura.mendez@casafast.mx',
  mario: 'mario.ruiz@casafast.mx',
};

const D = (n: number | string) => new Prisma.Decimal(n);
const dias = (n: number) => new Date(Date.now() + n * 86_400_000);
const dia = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function archivo(ruta: string, contenido: Buffer) {
  if (process.env.STORAGE_DRIVER === 'supabase') {
    const { createClient } = await import('@supabase/supabase-js');
    const c = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    await c.storage.from(process.env.SUPABASE_BUCKET || 'expedientes').upload(ruta, contenido, { upsert: true, contentType: ruta.endsWith('.pdf') ? 'application/pdf' : 'image/png' });
  } else {
    const p = path.resolve(process.cwd(), 'storage', ruta);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, contenido);
  }
  return ruta;
}
const pdf = (ruta: string, texto: string) => archivo(`seed/${ruta}.pdf`, pdfDemo(texto));

const ROLES: Record<string, { descripcion: string; permisos: string[] }> = {
  Asesor: {
    descripcion: 'Atiende clientes, capta inmuebles, registra seguimientos, aparta e inicia operaciones.',
    permisos: [
      PERMISOS.INMUEBLE_CONSULTAR, PERMISOS.INMUEBLE_CREAR, PERMISOS.INMUEBLE_EDITAR, PERMISOS.INMUEBLE_PUBLICAR, PERMISOS.INSPECCION_REGISTRAR,
      PERMISOS.SOLICITUD_CONSULTAR, PERMISOS.SOLICITUD_CREAR, PERMISOS.SOLICITUD_ATENDER,
      PERMISOS.APARTADO_CREAR, PERMISOS.APARTADO_CANCELAR, PERMISOS.ALERTA_GESTIONAR,
      PERMISOS.DOCUMENTO_CONSULTAR, PERMISOS.DOCUMENTO_CARGAR, PERMISOS.OPERACION_CONSULTAR, PERMISOS.OPERACION_CREAR,
    ],
  },
  Asistente: {
    descripcion: 'Gestión documental, revisión de documentos y registro de evaluaciones externas. No cierra operaciones.',
    permisos: [
      PERMISOS.INMUEBLE_CONSULTAR, PERMISOS.SOLICITUD_CONSULTAR, PERMISOS.SOLICITUD_ATENDER,
      PERMISOS.DOCUMENTO_CONSULTAR, PERMISOS.DOCUMENTO_CARGAR, PERMISOS.DOCUMENTO_APROBAR, PERMISOS.DOCUMENTO_RECHAZAR,
      PERMISOS.EVALUACION_REGISTRAR, PERMISOS.OPERACION_CONSULTAR, PERMISOS.OPERACION_EDITAR,
    ],
  },
  Gerente: {
    descripcion: 'Supervisión multi-sucursal, tablero gerencial, auditoría, cierre de operaciones y administración de permisos.',
    permisos: [
      PERMISOS.INMUEBLE_CONSULTAR, PERMISOS.INMUEBLE_PUBLICAR, PERMISOS.SOLICITUD_CONSULTAR, PERMISOS.APARTADO_CANCELAR,
      PERMISOS.DOCUMENTO_CONSULTAR, PERMISOS.DOCUMENTO_APROBAR, PERMISOS.DOCUMENTO_RECHAZAR,
      PERMISOS.OPERACION_CONSULTAR, PERMISOS.OPERACION_EDITAR, PERMISOS.OPERACION_CERRAR,
      PERMISOS.GERENCIA_CONSULTAR, PERMISOS.AUDITORIA_CONSULTAR, PERMISOS.PERMISOS_ADMINISTRAR,
    ],
  },
};

export async function sembrar(prisma: PrismaClient) {
  // Limpieza total (TRUNCATE no dispara los triggers de protección por fila).
  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tablas.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);

  const hash = await bcrypt.hash(PASSWORD_DEMO, 12);

  // ── Organización ──
  const agencia = await prisma.agencia.create({ data: { nombre: 'CasaFast Inmobiliaria', razon_social: 'CasaFast Inmobiliaria S.A. de C.V.', telefono: '81 8000 1200', correo: 'contacto@casafast.mx' } });
  const nte = await prisma.sucursal.create({ data: { agencia_id: agencia.agencia_id, clave: 'SUC-NTE', nombre: 'Sucursal Norte', calle: 'Av. Constitución', numero: '1450', colonia: 'Centro', municipio: 'Monterrey', estado: 'Nuevo León', codigo_postal: '64000', telefono: '81 8000 1201', activa: true } });
  const sur = await prisma.sucursal.create({ data: { agencia_id: agencia.agencia_id, clave: 'SUC-SUR', nombre: 'Sucursal Sur', calle: 'Av. Garza Sada', numero: '3820', colonia: 'Contry', municipio: 'Monterrey', estado: 'Nuevo León', codigo_postal: '64860', telefono: '81 8000 1202', activa: true } });

  const permisos: Record<string, string> = {};
  for (const [codigo, descripcion] of Object.entries(DESCRIPCION_PERMISOS)) {
    const p = await prisma.permiso.create({ data: { codigo, descripcion } });
    permisos[codigo] = p.permiso_id;
  }
  const roles: Record<string, string> = {};
  for (const [nombre, r] of Object.entries(ROLES)) {
    const rol = await prisma.rol.create({ data: { nombre, descripcion: r.descripcion, permisos: { create: r.permisos.map((c) => ({ permiso_id: permisos[c] })) } } });
    roles[nombre] = rol.rol_id;
  }

  await prisma.usuario.create({ data: { usuario_id: USUARIO_SISTEMA_ID, nombre: 'Sistema SAGI (procesos automáticos)', telefono: '-', acceso_habilitado: false, activo: true } });

  async function empleado(nombre: string, correo: string, rol: string, numero: string, puesto: string, sucursal: string, alcances: [string, 'operar' | 'consultar'][]) {
    const u = await prisma.usuario.create({
      data: {
        nombre, correo, telefono: '81 8000 ' + numero.slice(-4), password_hash: hash, acceso_habilitado: true, activo: true,
        roles: { create: { rol_id: roles[rol] } },
        empleado: { create: { sucursal_id: sucursal, numero_empleado: numero, puesto, activo: true } },
      },
    });
    for (const [s, alcance] of alcances) await prisma.empleadoSucursal.create({ data: { empleado_id: u.usuario_id, sucursal_id: s, alcance } });
    return u.usuario_id;
  }
  const ana = await empleado('Ana Torres', CUENTAS_DEMO.ana, 'Asesor', 'EMP-0101', 'Asesora inmobiliaria', nte.sucursal_id, [[nte.sucursal_id, 'operar']]);
  const luis = await empleado('Luis Vega', CUENTAS_DEMO.luis, 'Asistente', 'EMP-0102', 'Asistente administrativo', nte.sucursal_id, [[nte.sucursal_id, 'operar']]);
  const laura = await empleado('Laura Méndez', CUENTAS_DEMO.laura, 'Gerente', 'EMP-0001', 'Gerente general', nte.sucursal_id, [[nte.sucursal_id, 'operar'], [sur.sucursal_id, 'operar']]);
  const mario = await empleado('Mario Ruiz', CUENTAS_DEMO.mario, 'Asesor', 'EMP-0201', 'Asesor inmobiliario', sur.sucursal_id, [[sur.sucursal_id, 'operar']]);

  async function cliente(nombre: string, telefono: string, correo: string | null, ref: string) {
    const u = await prisma.usuario.create({
      data: { nombre, telefono, correo, acceso_habilitado: false, activo: true, cliente: { create: { tipo_identificacion: 'INE', referencia_identificacion: ref, fecha_registro: dias(-60) } } },
    });
    return u.usuario_id;
  }
  const c = {
    roberto: await cliente('Roberto Mendoza Díaz', '81 1234 5501', 'roberto.mendoza@correo.mx', 'MEDR750312HNL'),
    lauraDiaz: await cliente('Laura Díaz Gómez', '81 1234 5502', null, 'DIGL780621MNL'),
    patricia: await cliente('Patricia Morales', '81 1234 5503', 'patricia.morales@correo.mx', 'MOPA690115MNL'),
    carlos: await cliente('Carlos Hernández', '81 2345 6601', 'carlos.hernandez@correo.mx', 'HECA880904HNL'),
    sofia: await cliente('Sofía Ramírez', '81 2345 6602', 'sofia.ramirez@correo.mx', 'RASO920227MNL'),
    fernanda: await cliente('Fernanda López', '81 2345 6603', 'fernanda.lopez@correo.mx', 'LOFE900510MNL'),
    mariana: await cliente('Mariana Garza Treviño', '81 2345 6604', 'mariana.garza@correo.mx', 'GATM860318MNL'),
    miguel: await cliente('Miguel Treviño Salas', '81 3456 7701', 'miguel.trevino@correo.mx', 'TESM700802HNL'),
    reforma: await cliente('Inversiones Reforma del Norte S.A.', '81 3456 7702', 'admin@reformanorte.mx', 'IRN050101AB1'),
    jorgeC: await cliente('Jorge Cantú Elizondo', '81 3456 7703', null, 'CAEJ651120HNL'),
    elena: await cliente('Elena Garza Villarreal', '81 3456 7704', null, 'GAVE720405MNL'),
    andres: await cliente('Andrés Villarreal Sada', '81 3456 7705', 'andres.villarreal@correo.mx', 'VISA830716HNL'),
  };

  // ── Características ──
  const caracts: Record<string, string> = {};
  for (const n of ['Cocina integral', 'Jardín', 'Cisterna', 'Seguridad 24/7', 'Alberca', 'Aire acondicionado', 'Cuarto de servicio']) {
    caracts[n] = (await prisma.caracteristica.create({ data: { nombre: n, tipo_valor: 'booleano' } })).caracteristica_id;
  }
  caracts['Capacidad de cisterna'] = (await prisma.caracteristica.create({ data: { nombre: 'Capacidad de cisterna', tipo_valor: 'numero', unidad: 'L' } })).caracteristica_id;

  // ── Externos ──
  const ext = async (tipo: Prisma.ParticipanteExternoCreateInput['tipo'], nombre: string, tel: string, correo: string, sub: Record<string, unknown>) => {
    const key = { notario: 'notario', entidad_financiera: 'entidadFinanciera', investigadora: 'investigadora', valuador: 'valuador' }[tipo];
    const p = await prisma.participanteExterno.create({ data: { tipo, nombre_razon_social: nombre, telefono: tel, correo, activo: true, [key]: { create: sub } } as Prisma.ParticipanteExternoCreateInput });
    return p.externo_id;
  };
  const salinas = await ext('valuador', 'Arq. Jorge Salinas', '81 8100 4400', 'jsalinas@valuacionesnl.mx', { referencia_acreditacion: 'SHF-VAL-0921', especialidad: 'Residencial' });
  await ext('valuador', 'Ing. Mónica Treviño', '81 8100 4410', 'mtrevino@avaluos.mx', { referencia_acreditacion: 'SHF-VAL-1188', especialidad: 'Comercial' });
  const bbva = await ext('entidad_financiera', 'BBVA México', '55 5226 2663', 'hipotecas@bbva.mx', { tipo_institucion: 'Banco' });
  await ext('entidad_financiera', 'Banorte', '81 8319 7200', 'creditos@banorte.mx', { tipo_institucion: 'Banco' });
  const investiga = await ext('investigadora', 'Investiga Arrendamientos S.C.', '81 8200 3300', 'contacto@investiga.mx', { servicio: 'Investigación de arrendatarios y avales' });
  const gomez = await ext('notario', 'Lic. Ricardo Gómez', '81 8340 4242', 'notaria42@notariosnl.mx', { numero_notaria: '42', entidad_federativa: 'Nuevo León' });
  await ext('notario', 'Lic. Sandra Leal', '81 8340 1818', 'notaria18@notariosnl.mx', { numero_notaria: '18', entidad_federativa: 'Nuevo León' });

  // ── Inmuebles ──
  type Base = Omit<Prisma.InmuebleUncheckedCreateInput, 'inmueble_id'>;
  const inmueble = (d: Partial<Base> & Pick<Base, 'clave' | 'tipo' | 'descripcion' | 'sucursal_id' | 'captado_por' | 'colonia'>) =>
    prisma.inmueble.create({
      data: {
        calle: 'Calle', num_exterior: '100', municipio: 'Monterrey', estado: 'Nuevo León', codigo_postal: '64000',
        terreno_m2: D(0), construccion_m2: D(0), recamaras: 0, banos_completos: 0, medios_banos: 0, estacionamientos: 0, niveles: 1, antiguedad: 0,
        estado_fisico: 'Bueno', estado_legal: 'Escriturado', disponibilidad: 'Disponible', ...d,
      } as Prisma.InmuebleUncheckedCreateInput,
    });

  const i142 = await inmueble({ clave: 'CF-0142', tipo: 'Casa', descripcion: 'Casa en Lomas del Valle\nCasa de dos niveles con jardín amplio, cocina integral y cochera techada para dos autos. A cinco minutos de Calzada del Valle.', sucursal_id: nte.sucursal_id, captado_por: ana, calle: 'Río Guadalquivir', num_exterior: '418', colonia: 'Lomas del Valle', municipio: 'San Pedro Garza García', codigo_postal: '66256', latitud: D('25.656720'), longitud: D('-100.371950'), terreno_m2: D(240), construccion_m2: D(195), recamaras: 3, banos_completos: 2, medios_banos: 1, estacionamientos: 2, niveles: 2, antiguedad: 12, estado_fisico: 'Excelente' });
  const i139 = await inmueble({ clave: 'CF-0139', tipo: 'Departamento', descripcion: 'Departamento Torre Mirador\nDepartamento en piso 14 con vista a la Sierra Madre, amenidades completas y seguridad 24/7.', sucursal_id: nte.sucursal_id, captado_por: ana, calle: 'Av. Lázaro Cárdenas', num_exterior: '2400', num_interior: '1402', colonia: 'Valle Oriente', municipio: 'San Pedro Garza García', codigo_postal: '66269', terreno_m2: D(0), construccion_m2: D(115), recamaras: 2, banos_completos: 2, estacionamientos: 1, niveles: 1, antiguedad: 4, estado_fisico: 'Excelente', estado_legal: 'Regularizado' });
  const i136 = await inmueble({ clave: 'CF-0136', tipo: 'Casa', descripcion: 'Residencia San Ángel\nResidencia de autor con alberca, estudio y cuarto de servicio independiente.', sucursal_id: nte.sucursal_id, captado_por: ana, calle: 'Privada San Ángel', num_exterior: '27', colonia: 'San Ángel', municipio: 'Monterrey', codigo_postal: '64960', terreno_m2: D(360), construccion_m2: D(310), recamaras: 4, banos_completos: 3, medios_banos: 1, estacionamientos: 3, niveles: 2, antiguedad: 8, estado_fisico: 'Excelente', disponibilidad: 'Apartado' });
  const i131 = await inmueble({ clave: 'CF-0131', tipo: 'Local', descripcion: 'Local Comercial Av. Reforma\nLocal en esquina con alto flujo peatonal, frente de 12 m y bodega.', sucursal_id: nte.sucursal_id, captado_por: ana, calle: 'Av. Reforma', num_exterior: '815', colonia: 'Centro', codigo_postal: '64000', terreno_m2: D(180), construccion_m2: D(180), banos_completos: 1, estacionamientos: 4, antiguedad: 20, estado_fisico: 'Regular', disponibilidad: 'EnRevision' });
  const i128 = await inmueble({ clave: 'CF-0128', tipo: 'Terreno', descripcion: 'Terreno Residencial El Bosque\nTerreno plano en fraccionamiento cerrado con servicios a pie de lote.', sucursal_id: sur.sucursal_id, captado_por: mario, calle: 'Paseo del Bosque', num_exterior: 'Lote 14', colonia: 'El Bosque', municipio: 'Monterrey', codigo_postal: '64988', terreno_m2: D(500), niveles: 0, estado_fisico: 'Bueno' });
  const i124 = await inmueble({ clave: 'CF-0124', tipo: 'Casa', descripcion: 'Casa Jardines del Sur\nCasa familiar de un nivel con jardín al frente y patio trasero.', sucursal_id: sur.sucursal_id, captado_por: mario, calle: 'Jardín de las Rosas', num_exterior: '310', colonia: 'Jardines del Sur', municipio: 'Monterrey', codigo_postal: '64980', terreno_m2: D(210), construccion_m2: D(165), recamaras: 3, banos_completos: 2, medios_banos: 1, estacionamientos: 2, niveles: 1, antiguedad: 15, disponibilidad: 'Vendida' });

  // Características
  const conCarac = async (id: string, nombres: string[]) => {
    for (const n of nombres) await prisma.inmuebleCaracteristica.create({ data: { inmueble_id: id, caracteristica_id: caracts[n], valor_booleano: true } });
  };
  await conCarac(i142.inmueble_id, ['Cocina integral', 'Jardín', 'Cisterna', 'Seguridad 24/7']);
  await prisma.inmuebleCaracteristica.create({ data: { inmueble_id: i142.inmueble_id, caracteristica_id: caracts['Capacidad de cisterna'], valor_numero: D(5000) } });
  await conCarac(i139.inmueble_id, ['Cocina integral', 'Seguridad 24/7', 'Aire acondicionado']);
  await conCarac(i136.inmueble_id, ['Cocina integral', 'Jardín', 'Cisterna', 'Seguridad 24/7', 'Alberca', 'Cuarto de servicio']);
  await conCarac(i131.inmueble_id, ['Aire acondicionado']);
  await conCarac(i124.inmueble_id, ['Cocina integral', 'Jardín', 'Cisterna']);

  // Multimedia
  const fotos: [typeof i142, number, string][] = [[i142, 30, ana], [i139, 210, ana], [i136, 15, ana], [i131, 260, ana], [i128, 95, mario], [i124, 340, mario]];
  for (const [inm, hue, por] of fotos) {
    const variantes = inm.tipo === 'Terreno' ? (['jardin', 'plano'] as const) : inm.tipo === 'Departamento' || inm.tipo === 'Local' ? (['sala', 'fachada', 'plano'] as const) : (['fachada', 'sala', 'jardin', 'plano'] as const);
    let orden = 1;
    for (const v of variantes) {
      const ruta = await archivo(`seed/inmuebles/${inm.clave}/${v}.png`, pngDemo(hue, v));
      await prisma.multimedia.create({ data: { inmueble_id: inm.inmueble_id, ruta, tipo: v === 'plano' ? 'plano' : 'foto', orden: orden, es_principal: orden === 1, cargado_por: por } });
      orden++;
    }
  }

  // Propietarios
  const prop = async (inm: string, cli: string, pct: number, autoriza: boolean, clave: string) =>
    prisma.propiedad.create({
      data: {
        inmueble_id: inm, cliente_id: cli, fecha_inicio: dia('2019-03-01'), porcentaje: D(pct.toFixed(2)), autorizacion_comercializacion: autoriza,
        fecha_autorizacion: autoriza ? dias(-45) : null, evidencia_autorizacion: autoriza ? await pdf(`inmuebles/${clave}/autorizacion-${cli.slice(0, 8)}`, `Autorizacion de comercializacion ${clave}`) : null,
      },
    });
  await prop(i142.inmueble_id, c.roberto, 70, true, 'CF-0142');
  await prop(i142.inmueble_id, c.lauraDiaz, 30, true, 'CF-0142');
  await prop(i139.inmueble_id, c.miguel, 100, true, 'CF-0139');
  await prop(i136.inmueble_id, c.patricia, 100, true, 'CF-0136');
  await prop(i131.inmueble_id, c.reforma, 100, false, 'CF-0131');
  await prop(i128.inmueble_id, c.jorgeC, 100, true, 'CF-0128');
  await prop(i124.inmueble_id, c.elena, 100, true, 'CF-0124');

  // Inspecciones
  const insp = async (inm: string, emp: string, d: number, habitable: boolean, obs: string, clave: string) =>
    prisma.inspeccion.create({ data: { inmueble_id: inm, empleado_id: emp, fecha: dias(d), habitable, observaciones: obs, evidencia: await pdf(`inmuebles/${clave}/inspeccion`, `Reporte de inspeccion ${clave}`) } });
  await insp(i142.inmueble_id, ana, -40, true, 'Instalaciones en excelente estado; sin humedades. Aprobada.', 'CF-0142');
  await insp(i139.inmueble_id, ana, -20, true, 'Departamento habitable, equipos de A/A funcionando.', 'CF-0139');
  await insp(i136.inmueble_id, ana, -50, true, 'Residencia habitable; alberca con mantenimiento reciente.', 'CF-0136');
  await insp(i124.inmueble_id, mario, -120, true, 'Habitable.', 'CF-0124');

  // Expedientes de captación
  const REQ_CAPT = ['escritura', 'identificacion_propietarios', 'predial', 'autorizacion_comercializacion'];
  const expCapt = async (folio: string, inm: typeof i142, estados: ('Aprobado' | 'Pendiente')[], revisor: string) => {
    const e = await prisma.expediente.create({ data: { folio, inmueble_id: inm.inmueble_id, estado: estados.every((s) => s === 'Aprobado') ? 'Completo' : 'EnRevision' } });
    for (let k = 0; k < estados.length; k++) {
      await prisma.documento.create({
        data: {
          expediente_id: e.expediente_id, tipo: REQ_CAPT[k], ruta: await pdf(`expedientes/${folio}/${REQ_CAPT[k]}`, `${REQ_CAPT[k]} ${inm.clave}`), fecha: dias(-55 + k),
          estado_revision: estados[k], revisado_por: estados[k] === 'Aprobado' ? revisor : null, fecha_revision: estados[k] === 'Aprobado' ? dias(-50 + k) : null,
        },
      });
    }
    return e;
  };
  const A = 'Aprobado' as const, P = 'Pendiente' as const;
  await expCapt('EXP-071', i142, [A, A, A, A], luis);
  await expCapt('EXP-072', i139, [A, A, A, A], luis);
  await expCapt('EXP-073', i136, [A, A, A, A], luis);
  await expCapt('EXP-075', i131, [A, A, P], luis);
  await expCapt('EXP-076', i128, [A, A, A, A], laura);
  await expCapt('EXP-077', i124, [A, A, A, A], laura);

  // Publicaciones
  await prisma.publicacion.create({ data: { inmueble_id: i142.inmueble_id, modalidad: 'Venta', precio: D(3850000), moneda: 'MXN', condiciones: 'Acepta crédito bancario e INFONAVIT. Escrituración inmediata.', estado: 'Activa', autorizada_por: ana, fecha_inicio: dias(-35) } });
  await prisma.publicacion.create({ data: { inmueble_id: i139.inmueble_id, modalidad: 'Renta', precio: D(18500), moneda: 'MXN', deposito: D(18500), mantenimiento: D(1200), plazo_minimo_meses: 12, condiciones: 'Contrato mínimo 12 meses, póliza jurídica y aval.', estado: 'Activa', autorizada_por: ana, fecha_inicio: dias(-15) } });
  await prisma.publicacion.create({ data: { inmueble_id: i136.inmueble_id, modalidad: 'Venta', precio: D(6200000), moneda: 'MXN', condiciones: 'Precio negociable con crédito preaprobado.', estado: 'Activa', autorizada_por: ana, fecha_inicio: dias(-45) } });
  await prisma.publicacion.create({ data: { inmueble_id: i131.inmueble_id, modalidad: 'Renta', precio: D(32000), moneda: 'MXN', deposito: D(64000), mantenimiento: D(0), plazo_minimo_meses: 24, condiciones: 'Giro comercial a autorizar por el propietario.', estado: 'Borrador', autorizada_por: ana } });
  await prisma.publicacion.create({ data: { inmueble_id: i128.inmueble_id, modalidad: 'Venta', precio: D(2450000), moneda: 'MXN', condiciones: 'Venta de contado o con crédito.', estado: 'Activa', autorizada_por: mario, fecha_inicio: dias(-25) } });
  await prisma.publicacion.create({ data: { inmueble_id: i124.inmueble_id, modalidad: 'Venta', precio: D(4100000), moneda: 'MXN', condiciones: '', estado: 'Retirada', autorizada_por: mario, fecha_inicio: dias(-150), fecha_fin: dias(-44) } });

  // ── Solicitudes y seguimientos ──
  const solicitud = async (folio: string, cliente: string, tipo: 'compra' | 'venta' | 'rentar' | 'ofrecer_renta', inmueble: string | null, sucursal: string, asesor: string, estado: 'Activa' | 'EnProceso' | 'Cerrada', hace: number, criterios: object = {}) =>
    prisma.solicitud.create({
      data: {
        folio, cliente_id: cliente, inmueble_id: inmueble, sucursal_id: sucursal, tipo, estado, fecha: dias(-hace), criterios_json: criterios,
        seguimiento: { create: { asesor_id: asesor, fecha_apertura: dias(-hace), estado: estado === 'Cerrada' ? 'Cerrado' : 'Abierto', fecha_cierre: estado === 'Cerrada' ? dias(-44) : null } },
      },
      include: { seguimiento: true },
    });
  const s080 = await solicitud('SOL-080', c.andres, 'compra', i124.inmueble_id, sur.sucursal_id, mario, 'Cerrada', 110);
  const s085 = await solicitud('SOL-085', c.fernanda, 'compra', null, nte.sucursal_id, ana, 'Activa', 9, { colonia: 'Cumbres', tipo: 'Casa', modalidad: 'Venta', precioMax: 3000000, recamarasMin: 3 });
  const s086 = await solicitud('SOL-086', c.mariana, 'compra', i136.inmueble_id, nte.sucursal_id, ana, 'EnProceso', 30);
  const s087 = await solicitud('SOL-087', c.roberto, 'venta', i142.inmueble_id, nte.sucursal_id, ana, 'Activa', 60);
  const s088 = await solicitud('SOL-088', c.sofia, 'rentar', i139.inmueble_id, nte.sucursal_id, ana, 'Activa', 6);
  const s089 = await solicitud('SOL-089', c.carlos, 'compra', i142.inmueble_id, nte.sucursal_id, ana, 'Activa', 12);

  const interaccion = async (seg: string, emp: string, tipo: string, d: number, desc: string, prox = '', proxD: number | null = null) =>
    prisma.interaccion.create({ data: { seguimiento_id: seg, empleado_id: emp, tipo, fecha: dias(d), descripcion: desc, proxima_accion: prox, proxima_fecha: proxD === null ? null : dias(proxD) } });
  const seg089 = s089.seguimiento!.seguimiento_id;
  await interaccion(seg089, ana, 'Llamada de calificación', -12, 'Cliente busca casa de 3 recámaras en San Pedro, presupuesto hasta $4.0 MDP con crédito BBVA preaprobado.', 'Enviar ficha de CF-0142', -11);
  await interaccion(seg089, ana, 'Envío de propuesta', -11, 'Se envió ficha técnica y fotografías de CF-0142 por correo.', 'Llamar para confirmar interés', -6);
  await interaccion(seg089, ana, 'Seguimiento telefónico', -6, 'Confirma interés; solicita visita con su esposa.', 'Visita al inmueble', 2);
  const iv = await interaccion(seg089, ana, 'Visita al inmueble', 2, 'Visita programada a CF-0142 con el cliente y su esposa.', 'Recabar comentarios de la visita', 3);
  await prisma.visita.create({ data: { interaccion_id: iv.interaccion_id, inmueble_id: i142.inmueble_id, fecha_programada: dias(2), estado: 'Programada' } });

  const seg088 = s088.seguimiento!.seguimiento_id;
  await interaccion(seg088, ana, 'Llamada de calificación', -6, 'Busca departamento de 2 recámaras en Valle Oriente; ingreso comprobable de $65,000.', 'Agendar visita a CF-0139', 1);
  await interaccion(s087.seguimiento!.seguimiento_id, ana, 'Reunión', -58, 'Firma de contrato de autorización de comercialización con ambos copropietarios.');
  await interaccion(s085.seguimiento!.seguimiento_id, ana, 'Llamada de calificación', -9, 'Busca casa en Cumbres hasta $3.0 MDP. No hay inventario; se registró alerta con su consentimiento.', 'Revisar nuevas captaciones', 5);

  const seg086 = s086.seguimiento!.seguimiento_id;
  await interaccion(seg086, ana, 'Llamada de calificación', -30, 'Cliente con crédito hipotecario BBVA preaprobado por $4.8 MDP.');
  const iv2 = await interaccion(seg086, ana, 'Visita al inmueble', -25, 'Visita a CF-0136.', 'Enviar oferta', -24);
  await prisma.visita.create({ data: { interaccion_id: iv2.interaccion_id, inmueble_id: i136.inmueble_id, fecha_programada: dias(-25), fecha_realizada: dias(-25), estado: 'Realizada', resultado: 'Le encantó la residencia; presentará oferta.' } });
  await interaccion(seg086, ana, 'Envío de propuesta', -20, 'Oferta aceptada por la propietaria a precio de lista. Se aparta el inmueble.');
  const ivSur = await interaccion(s080.seguimiento!.seguimiento_id, mario, 'Visita al inmueble', -105, 'Visita a CF-0124.');
  await prisma.visita.create({ data: { interaccion_id: ivSur.interaccion_id, inmueble_id: i124.inmueble_id, fecha_programada: dias(-105), fecha_realizada: dias(-105), estado: 'Realizada', resultado: 'Interesado.' } });

  // Consentimiento + alerta de Fernanda
  const cons = await prisma.consentimiento.create({ data: { cliente_id: c.fernanda, proposito: 'alertas_busqueda', version_aviso: 'AP-2026.1', aceptado: true, fecha: dias(-9), medio: 'presencial' } });
  await prisma.alertaBusqueda.create({ data: { cliente_id: c.fernanda, criterios_json: s085.criterios_json as Prisma.InputJsonValue, consentimiento_id: cons.consentimiento_id, activa: true, fecha: dias(-9) } });
  await prisma.consentimiento.create({ data: { cliente_id: c.carlos, proposito: 'alertas_busqueda', version_aviso: 'AP-2026.1', aceptado: false, fecha: dias(-12), medio: 'telefono' } });

  // ── AP-019 / EXP-074 / OP-041 (Venta CF-0136, en proceso) ──
  await prisma.apartado.create({ data: { folio: 'AP-019', inmueble_id: i136.inmueble_id, solicitud_id: s086.solicitud_id, creado_por: ana, inicio: dias(-20), vencimiento: dias(7), estado: 'Vigente' } });
  const exp074 = await prisma.expediente.create({ data: { folio: 'EXP-074', seguimiento_id: seg086, estado: 'EnRevision' } });
  const docOp: [string, 'Aprobado' | 'Pendiente'][] = [
    ['identificacion_comprador', 'Aprobado'], ['identificacion_vendedor', 'Pendiente'], ['certificado_libertad_gravamen', 'Pendiente'],
    ['constancia_no_adeudo', 'Aprobado'], ['carta_aprobacion_credito', 'Aprobado'],
  ];
  for (const [k, [tipo, est]] of docOp.entries()) {
    await prisma.documento.create({ data: { expediente_id: exp074.expediente_id, tipo, ruta: await pdf(`expedientes/EXP-074/${tipo}`, `${tipo} OP-041`), fecha: dias(-15 + k), estado_revision: est, revisado_por: est === 'Aprobado' ? luis : null, fecha_revision: est === 'Aprobado' ? dias(-12 + k) : null } });
  }
  await prisma.evaluacionExterna.create({ data: { expediente_id: exp074.expediente_id, externo_id: salinas, tipo: 'avaluo', referencia: 'AV-2026-3318', fecha_solicitud: dias(-18), fecha_resultado: dias(-12), resultado: 'Validado', valor_avaluo: D(6250000), moneda: 'MXN', evidencia: await pdf('expedientes/EXP-074/avaluo', 'Avaluo AV-2026-3318 valor 6,250,000 MXN'), registrado_por: luis } });
  await prisma.evaluacionExterna.create({ data: { expediente_id: exp074.expediente_id, externo_id: bbva, tipo: 'credito', referencia: 'BBVA-HIP-88412 · Crédito $4,800,000 MXN', fecha_solicitud: dias(-28), fecha_resultado: dias(-14), resultado: 'Aprobado', evidencia: await pdf('expedientes/EXP-074/dictamen-bbva', 'Dictamen de credito aprobado 4,800,000 MXN'), registrado_por: luis } });
  const op041 = await prisma.operacion.create({ data: { folio: 'OP-041', inmueble_id: i136.inmueble_id, sucursal_id: nte.sucursal_id, asesor_id: ana, tipo: 'Venta', estado: 'EnProceso', monto: D(6200000), moneda: 'MXN', clave_idempotencia: 'seed-op-041-venta-cf0136', expediente_id: exp074.expediente_id } });
  await prisma.operacionSolicitud.create({ data: { operacion_id: op041.operacion_id, solicitud_id: s086.solicitud_id, perspectiva: 'comprador' } });
  await prisma.operacionParte.createMany({ data: [{ operacion_id: op041.operacion_id, cliente_id: c.mariana, papel: 'comprador' }, { operacion_id: op041.operacion_id, cliente_id: c.patricia, papel: 'vendedor' }] });
  await prisma.venta.create({ data: { operacion_id: op041.operacion_id, modalidad_pago: 'financiamiento' } });
  await prisma.formalizacionNotarial.create({ data: { venta_id: op041.operacion_id, notario_id: gomez, referencia_escritura: '', fecha: dias(14), evidencia: '' } });

  // ── OP-038 (Venta CF-0124, cerrada) ──
  const exp070 = await prisma.expediente.create({ data: { folio: 'EXP-070', seguimiento_id: s080.seguimiento!.seguimiento_id, estado: 'Completo' } });
  for (const tipo of ['identificacion_comprador', 'identificacion_vendedor', 'certificado_libertad_gravamen', 'constancia_no_adeudo']) {
    await prisma.documento.create({ data: { expediente_id: exp070.expediente_id, tipo, ruta: await pdf(`expedientes/EXP-070/${tipo}`, `${tipo} OP-038`), fecha: dias(-70), estado_revision: 'Aprobado', revisado_por: laura, fecha_revision: dias(-68) } });
  }
  await prisma.evaluacionExterna.create({ data: { expediente_id: exp070.expediente_id, externo_id: salinas, tipo: 'avaluo', referencia: 'AV-2026-2290', fecha_solicitud: dias(-80), fecha_resultado: dias(-72), resultado: 'Validado', valor_avaluo: D(4150000), moneda: 'MXN', evidencia: await pdf('expedientes/EXP-070/avaluo', 'Avaluo AV-2026-2290'), registrado_por: laura } });
  const op038 = await prisma.operacion.create({ data: { folio: 'OP-038', inmueble_id: i124.inmueble_id, sucursal_id: sur.sucursal_id, asesor_id: mario, tipo: 'Venta', estado: 'EnProceso', monto: D(4100000), moneda: 'MXN', clave_idempotencia: 'seed-op-038-venta-cf0124', expediente_id: exp070.expediente_id } });
  await prisma.operacionSolicitud.create({ data: { operacion_id: op038.operacion_id, solicitud_id: s080.solicitud_id, perspectiva: 'comprador' } });
  await prisma.operacionParte.createMany({ data: [{ operacion_id: op038.operacion_id, cliente_id: c.andres, papel: 'comprador' }, { operacion_id: op038.operacion_id, cliente_id: c.elena, papel: 'vendedor' }] });
  await prisma.venta.create({ data: { operacion_id: op038.operacion_id, modalidad_pago: 'contado', evidencia_pago: await pdf('operaciones/OP-038/pago', 'Transferencia SPEI 4,100,000 MXN') } });
  await prisma.formalizacionNotarial.create({ data: { venta_id: op038.operacion_id, notario_id: gomez, referencia_escritura: 'Escritura 18,452 Vol. 312', fecha: dias(-45), evidencia: await pdf('operaciones/OP-038/constancia', 'Constancia notarial escritura 18452') } });
  await prisma.operacion.update({ where: { operacion_id: op038.operacion_id }, data: { estado: 'Cerrada', fecha_cierre: dias(-44) } });

  // ── Auditoría histórica ──
  const aud = (usuario: string, accion: string, entidad: string, registro: string, d: number, detalle: object) =>
    prisma.auditoria.create({ data: { usuario_id: usuario, accion, entidad, registro_id: registro, fecha: dias(d), detalle: JSON.stringify(detalle) } });
  await aud(mario, 'operacion.cerrar', 'Operacion', op038.operacion_id, -44, { folio: 'OP-038', tipo: 'Venta', monto: '4100000.00' });
  await aud(ana, 'publicacion.activar', 'Inmueble', i142.inmueble_id, -35, { clave: 'CF-0142', modalidad: 'Venta' });
  await aud(ana, 'apartado.crear', 'Apartado', 'AP-019', -20, { folio: 'AP-019', solicitud: 'SOL-086', inmueble: 'CF-0136' });
  await aud(luis, 'documento.aprobar', 'Documento', 'EXP-074', -12, { expediente: 'EXP-074', tipo: 'identificacion_comprador' });
  await aud(luis, 'evaluacion.registrar', 'EvaluacionExterna', 'EXP-074', -12, { expediente: 'EXP-074', tipo: 'avaluo', resultado: 'Validado' });
  await aud(ana, 'solicitud.crear', 'Solicitud', s089.solicitud_id, -12, { folio: 'SOL-089', tipo: 'compra' });

  return { nte: nte.sucursal_id, sur: sur.sucursal_id, ana, luis, laura, mario };
}
