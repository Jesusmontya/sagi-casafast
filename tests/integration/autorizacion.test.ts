import { beforeAll, describe, expect, it } from 'vitest';
import { actor, inmueble, prisma, rechaza, reiniciarDatos, pdf } from './helpers';
import { autorizacion } from '@/application/services/autorizacion.service';
import { verificarCredenciales } from '@/lib/auth/credenciales';
import { catalogo, fichaInmueble } from '@/application/use-cases/consulta';
import { editarInmueble } from '@/application/use-cases/captacion';
import { aprobarDocumento, cargarDocumento } from '@/application/use-cases/expediente';
import { consultaGerencial } from '@/application/services/consulta-gerencial.service';
import { PASSWORD_DEMO, CUENTAS_DEMO } from '../../prisma/seed-data';

beforeAll(reiniciarDatos);

describe('Autenticación (1)', () => {
  it('acepta credenciales válidas y rechaza contraseñas incorrectas', async () => {
    const ok = await verificarCredenciales({ correo: CUENTAS_DEMO.ana, password: PASSWORD_DEMO });
    expect(ok?.name).toBe('Ana Torres');
    expect(await verificarCredenciales({ correo: CUENTAS_DEMO.ana, password: 'incorrecta' })).toBeNull();
    expect(await verificarCredenciales({ correo: 'nadie@casafast.mx', password: PASSWORD_DEMO })).toBeNull();
  });

  it('las contraseñas se guardan como hash bcrypt, nunca en texto plano', async () => {
    const u = await prisma.usuario.findUniqueOrThrow({ where: { correo: CUENTAS_DEMO.luis } });
    expect(u.password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(u.password_hash).not.toContain(PASSWORD_DEMO);
  });

  it('rechaza usuarios inactivos o sin acceso aunque la contraseña sea correcta', async () => {
    await prisma.usuario.update({ where: { correo: CUENTAS_DEMO.mario }, data: { activo: false } });
    expect(await verificarCredenciales({ correo: CUENTAS_DEMO.mario, password: PASSWORD_DEMO })).toBeNull();
    await rechaza(autorizacion.validarSesion(await actor('mario')), 'USUARIO_INACTIVO');
    await prisma.usuario.update({ where: { correo: CUENTAS_DEMO.mario }, data: { activo: true } });
  });

  it('sin sesión no se ejecuta ningún caso de uso', async () => {
    await rechaza(catalogo(null as never, {}), 'SIN_SESION');
  });
});

describe('Acceso diferenciado por rol (2)', () => {
  it('el asesor no puede consultar el tablero gerencial; la gerente sí', async () => {
    await rechaza(consultaGerencial.kpis(await actor('ana')), 'SIN_PERMISO');
    const k = await consultaGerencial.kpis(await actor('laura'));
    expect(k.operacionesCerradas).toBeGreaterThanOrEqual(1);
  });

  it('Escenario 8: un usuario sin permiso no puede aprobar un documento (backend)', async () => {
    const doc = await prisma.documento.findFirstOrThrow({ where: { estado_revision: 'Pendiente', expediente: { folio: 'EXP-074' } } });
    await rechaza(aprobarDocumento(await actor('ana'), doc.documento_id), 'SIN_PERMISO');
    const sin = await prisma.documento.findUniqueOrThrow({ where: { documento_id: doc.documento_id } });
    expect(sin.estado_revision).toBe('Pendiente');
  });

  it('el asistente puede cargar documentos pero no cerrar operaciones', async () => {
    const ctx = await autorizacion.validarSesion(await actor('luis'));
    expect(ctx.permisos.has('documento.aprobar')).toBe(true);
    expect(ctx.permisos.has('operacion.cerrar')).toBe(false);
  });
});

describe('Restricción de sucursales (3)', () => {
  it('el catálogo del asesor Norte no incluye inmuebles de la Sucursal Sur', async () => {
    const r = await catalogo(await actor('ana'), { estado: 'Todos' });
    const claves = r.map((t) => t.clave);
    expect(claves).toContain('CF-0142');
    expect(claves).not.toContain('CF-0128');
    const g = await catalogo(await actor('laura'), { estado: 'Todos' });
    expect(g.map((t) => t.clave)).toContain('CF-0128');
  });

  it('Escenario 9: un usuario de otra sucursal no puede modificar ni consultar el inmueble', async () => {
    const i = await inmueble('CF-0128');
    const datos = {
      sucursal_id: i.sucursal_id, tipo: 'Terreno' as const, titulo: 'Intento', calle: 'X', num_exterior: '1', colonia: 'X', municipio: 'X',
      estado: 'NL', codigo_postal: '64000', terreno_m2: 1, construccion_m2: 0, recamaras: 0, banos_completos: 0, medios_banos: 0,
      estacionamientos: 0, niveles: 0, antiguedad: 0, estado_fisico: 'Bueno', estado_legal: 'Escriturado',
    };
    await rechaza(editarInmueble(await actor('ana'), i.inmueble_id, datos), 'FUERA_DE_AMBITO');
    await rechaza(fichaInmueble(await actor('ana'), i.inmueble_id), 'FUERA_DE_AMBITO');
    const exp = await prisma.expediente.findUniqueOrThrow({ where: { inmueble_id: i.inmueble_id } });
    await rechaza(cargarDocumento(await actor('luis'), exp.expediente_id, 'predial', pdf()), 'FUERA_DE_AMBITO');
    const sinCambio = await inmueble('CF-0128');
    expect(sinCambio.descripcion).toBe(i.descripcion);
  });
});
