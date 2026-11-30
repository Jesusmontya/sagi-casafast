import Link from 'next/link';
import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { filtrosCatalogoSchema } from '@/lib/validations/schemas';
import type { Tarjeta } from '@/application/use-cases/consulta';
import { BotonLink, Encabezado, Insignia, Vacio, fmtMoneda, urlArchivo, claseBoton } from '@/components/shared/ui';
import { DISPONIBILIDAD_LABEL } from '@/domain/entities/labels';
import { PERMISOS } from '@/domain/enums';

export const metadata = { title: 'Catálogo de inmuebles' };

const CONTEXTUAL: Record<string, [string, (t: Tarjeta) => string]> = {
  Disponible: ['Atender', (t) => `/clientes?nueva=1&inmueble=${t.id}`],
  Apartado: ['Expediente', (t) => (t.operacionId ? `/expedientes?op=${t.operacionId}` : t.expedienteId ? `/expedientes?exp=${t.expedienteId}` : `/inmuebles/${t.id}`)],
  EnRevision: ['Validar', (t) => `/inmuebles/${t.id}`],
  Vendida: ['Operación', (t) => (t.operacionId ? `/expedientes?op=${t.operacionId}` : `/inmuebles/${t.id}`)],
  Rentada: ['Operación', (t) => (t.operacionId ? `/expedientes?op=${t.operacionId}` : `/inmuebles/${t.id}`)],
};

export default async function Catalogo({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await obtenerSesion();
  const f = filtrosCatalogoSchema.parse(await searchParams);
  const lista = await ConsultaController.catalogo(s.actor, f, s.filtroSucursal);
  const similares = lista.length === 0 ? await ConsultaController.similares(s.actor, f, s.filtroSucursal) : [];
  const sel = (n: string, opts: string[], def: string) => (
    <select name={n} defaultValue={(f as Record<string, unknown>)[n] as string ?? def} className="campo">{opts.map((o) => <option key={o}>{o}</option>)}</select>
  );
  return (
    <>
      <Encabezado titulo="Catálogo de inmuebles" subtitulo="Gestión de fichas, características y publicación."
        acciones={s.tiene(PERMISOS.INMUEBLE_CREAR) && <BotonLink href="/inmuebles/nuevo">+ Captar inmueble</BotonLink>} />
      <form className="mb-6 grid gap-3 rounded-lg border border-borde bg-white p-4 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto_auto]">
        <input name="zona" defaultValue={f.zona} placeholder="Zona, colonia o clave" className="campo" />
        {sel('tipo', ['Todos', 'Casa', 'Departamento', 'Local', 'Terreno'], 'Todos')}
        {sel('modalidad', ['Todas', 'Venta', 'Renta'], 'Todas')}
        {sel('estado', ['Disponibles', 'Todos', 'Apartado', 'En revisión', 'Vendida', 'Rentada'], 'Disponibles')}
        <input name="precioMax" type="number" step="0.01" min={0} defaultValue={f.precioMax} placeholder="Precio máximo" className="campo" />
        <button className={claseBoton()}>Buscar</button>
        <Link href="/inmuebles" className={claseBoton('secundario')}>Limpiar filtros</Link>
      </form>
      {lista.length === 0 ? (
        <Vacio titulo="No hay inmuebles que coincidan con la búsqueda" texto="Ajusta los filtros, revisa inmuebles similares o guarda una alerta para el cliente (requiere consentimiento vigente).">
          <BotonLink href="/inmuebles" variante="secundario">Ajustar filtros</BotonLink>
          <BotonLink href="/clientes/alertas">Crear alerta de búsqueda</BotonLink>
        </Vacio>
      ) : (
        <Cuadricula lista={lista} puedeAtender={s.tiene(PERMISOS.SOLICITUD_CREAR)} />
      )}
      {similares.length > 0 && (<><h2 className="mb-3 mt-8 text-sm font-semibold text-texto">Inmuebles similares</h2><Cuadricula lista={similares} puedeAtender={s.tiene(PERMISOS.SOLICITUD_CREAR)} /></>)}
    </>
  );
}

function Cuadricula({ lista, puedeAtender }: { lista: Tarjeta[]; puedeAtender: boolean }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {lista.map((t) => {
        const [txt, href] = CONTEXTUAL[t.disponibilidad];
        return (
          <article key={t.id} className="overflow-hidden rounded-lg border border-borde bg-white">
            <div className="relative aspect-[16/10] bg-slate-100">
              {t.imagen && <img src={urlArchivo(t.imagen)!} alt="" className="h-full w-full object-cover" />}
              <span className="absolute left-3 top-3 rounded bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-marino">{t.tipo} · {t.clave}</span>
              <span className="absolute right-3 top-3"><Insignia estado={t.disponibilidad}>{DISPONIBILIDAD_LABEL[t.disponibilidad]}</Insignia></span>
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-texto">{t.titulo}</h3>
              <p className="text-xs text-tenue">{t.colonia}, {t.municipio} · {t.sucursal}</p>
              <p className="mt-3 flex flex-wrap gap-x-3 text-xs text-tenue">
                <span>{t.recamaras} rec.</span><span>{t.banos} baños</span><span>{t.estacionamientos} est.</span><span>{t.superficie} m²{t.superficieEsTerreno ? ' terreno' : ''}</span>
              </p>
              <div className="mt-3 flex items-end justify-between">
                <div>{t.modalidad && <Insignia estado={t.modalidad} />}<p className="mt-1 text-lg font-semibold text-marino">{fmtMoneda(t.precio, t.moneda)}{t.modalidad === 'Renta' && <span className="text-xs font-normal text-tenue">/mes</span>}</p></div>
                <div className="flex gap-2"><BotonLink href={`/inmuebles/${t.id}`} variante="secundario" tam="sm">Ver ficha</BotonLink>{(t.disponibilidad !== "Disponible" || puedeAtender) && <BotonLink href={href(t)} tam="sm">{txt}</BotonLink>}</div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
