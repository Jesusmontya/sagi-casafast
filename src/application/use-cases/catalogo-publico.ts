import { Prisma, prisma } from '@/infrastructure/database/prisma';
import { tituloInmueble, cuerpoDescripcion } from '@/domain/entities/labels';

/**
 * Catálogo público (sin sesión). Sólo inmuebles Disponibles con publicación Activa y sucursal activa.
 * Expone únicamente datos comerciales: nunca propietarios, expedientes, calle/número ni coordenadas.
 */
const visible = {
  disponibilidad: 'Disponible',
  sucursal: { activa: true },
  publicaciones: { some: { estado: 'Activa' } },
} satisfies Prisma.InmuebleWhereInput;

const include = {
  sucursal: { select: { nombre: true, telefono: true, municipio: true } },
  publicaciones: { where: { estado: 'Activa' }, take: 1 },
  multimedia: { where: { tipo: 'foto' }, orderBy: [{ es_principal: 'desc' }, { orden: 'asc' }] },
  caracteristicas: { include: { caracteristica: true } },
} satisfies Prisma.InmuebleInclude;

type Fila = Prisma.InmuebleGetPayload<{ include: typeof include }>;

/** URL pública de una foto: las externas tal cual; las cargadas, por la ruta pública que valida publicación. */
const urlFoto = (m: { multimedia_id: string; ruta: string }) => (m.ruta.startsWith('http') ? m.ruta : `/api/publico/fotos/${m.multimedia_id}`);

function aPublico(i: Fila) {
  const p = i.publicaciones[0];
  return {
    id: i.inmueble_id,
    clave: i.clave,
    tipo: i.tipo,
    titulo: tituloInmueble(i.descripcion),
    descripcion: cuerpoDescripcion(i.descripcion),
    zona: `${i.colonia}, ${i.municipio}`,
    recamaras: i.recamaras,
    banos: i.banos_completos + i.medios_banos * 0.5,
    estacionamientos: i.estacionamientos,
    construccion: Number(i.construccion_m2),
    terreno: Number(i.terreno_m2),
    modalidad: p.modalidad,
    precio: Number(p.precio),
    moneda: p.moneda,
    deposito: p.deposito ? Number(p.deposito) : null,
    mantenimiento: p.mantenimiento ? Number(p.mantenimiento) : null,
    condiciones: p.condiciones,
    fotos: i.multimedia.map(urlFoto),
    caracteristicas: i.caracteristicas.map((c) => c.caracteristica.nombre),
    contacto: { sucursal: i.sucursal.nombre, telefono: i.sucursal.telefono },
  };
}
export type InmueblePublico = ReturnType<typeof aPublico>;

export type FiltroPublico = { tipo?: string; modalidad?: string; zona?: string; precioMax?: number; recamaras?: number };

export async function listarPublicos(f: FiltroPublico = {}) {
  const lista = await prisma.inmueble.findMany({
    where: {
      ...visible,
      ...(f.tipo ? { tipo: f.tipo as never } : {}),
      ...(f.recamaras ? { recamaras: { gte: f.recamaras } } : {}),
      ...(f.zona ? { OR: [{ colonia: { contains: f.zona, mode: 'insensitive' } }, { municipio: { contains: f.zona, mode: 'insensitive' } }] } : {}),
    },
    include,
    orderBy: { clave: 'desc' },
  });
  return lista
    .map(aPublico)
    .filter((i) => (!f.modalidad || i.modalidad === f.modalidad) && (f.precioMax === undefined || i.precio <= f.precioMax));
}

export async function detallePublico(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const i = await prisma.inmueble.findFirst({ where: { inmueble_id: id, ...visible }, include });
  return i ? aPublico(i) : null;
}

/** Ruta de almacenamiento de una foto sólo si pertenece a un inmueble publicado (para servirla sin sesión). */
export async function fotoPublica(multimediaId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(multimediaId)) return null;
  const m = await prisma.multimedia.findFirst({ where: { multimedia_id: multimediaId, tipo: 'foto', inmueble: visible } });
  return m?.ruta ?? null;
}
