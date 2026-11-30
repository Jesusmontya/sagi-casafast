import Link from 'next/link';
import { listarPublicos } from '@/application/use-cases/catalogo-publico';
import { claseBoton, fmtMoneda } from '@/components/shared/ui';

export const dynamic = 'force-dynamic';

const TIPOS = ['Casa', 'Departamento', 'Local', 'Terreno', 'Oficina', 'Bodega'];
const num = (v?: string) => (v && !Number.isNaN(Number(v)) && Number(v) > 0 ? Number(v) : undefined);

export default async function CatalogoPublico({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const f = {
    tipo: TIPOS.includes(p.tipo ?? '') ? p.tipo : undefined,
    modalidad: p.modalidad === 'Venta' || p.modalidad === 'Renta' ? p.modalidad : undefined,
    zona: p.zona?.trim().slice(0, 60) || undefined,
    precioMax: num(p.precioMax),
    recamaras: num(p.recamaras),
  };
  const lista = await listarPublicos(f);

  return (
    <>
      <h1 className="text-2xl font-semibold text-marino">Encuentra tu próximo hogar</h1>
      <p className="mt-1 text-sm text-tenue">Inmuebles disponibles en venta y renta, revisados y listos para visitar.</p>

      <form className="mt-6 grid gap-3 rounded-lg border border-borde bg-white p-4 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <input name="zona" defaultValue={f.zona} placeholder="Colonia o municipio" className="campo" aria-label="Zona" />
        <select name="modalidad" defaultValue={f.modalidad ?? ''} className="campo" aria-label="Operación"><option value="">Venta o renta</option><option>Venta</option><option>Renta</option></select>
        <select name="tipo" defaultValue={f.tipo ?? ''} className="campo" aria-label="Tipo"><option value="">Cualquier tipo</option>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
        <select name="recamaras" defaultValue={f.recamaras ?? ''} className="campo" aria-label="Recámaras"><option value="">Recámaras</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ rec.</option>)}</select>
        <input name="precioMax" type="number" step="0.01" min={0} defaultValue={f.precioMax} placeholder="Precio máximo" className="campo" aria-label="Precio máximo" />
        <button className={claseBoton()}>Buscar</button>
      </form>

      <p className="mt-5 text-sm text-tenue">{lista.length} {lista.length === 1 ? 'inmueble disponible' : 'inmuebles disponibles'}</p>
      {lista.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-borde bg-white p-10 text-center">
          <p className="font-medium text-texto">No encontramos inmuebles con esos filtros.</p>
          <Link href="/catalogo" className="mt-3 inline-block text-sm text-marino underline">Ver todos</Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((i) => (
            <Link key={i.id} href={`/catalogo/${i.id}`} className="group overflow-hidden rounded-lg border border-borde bg-white transition hover:shadow-md">
              <div className="relative aspect-[16/10] bg-slate-100">
                {i.fotos[0] && <img src={i.fotos[0]} alt={i.titulo} className="h-full w-full object-cover" />}
                <span className="absolute left-3 top-3 rounded bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-marino">{i.modalidad === 'Renta' ? 'En renta' : 'En venta'} · {i.tipo}</span>
              </div>
              <div className="p-4">
                <h2 className="font-semibold text-texto group-hover:text-marino">{i.titulo}</h2>
                <p className="text-xs text-tenue">{i.zona}</p>
                <p className="mt-3 flex flex-wrap gap-x-3 text-xs text-tenue">
                  {i.recamaras > 0 && <span>{i.recamaras} rec.</span>}{i.banos > 0 && <span>{i.banos} baños</span>}{i.estacionamientos > 0 && <span>{i.estacionamientos} est.</span>}
                  <span>{i.construccion > 0 ? i.construccion : i.terreno} m²</span>
                </p>
                <p className="mt-2 text-lg font-semibold text-marino">{fmtMoneda(i.precio, i.moneda)}{i.modalidad === 'Renta' && <span className="text-xs font-normal text-tenue">/mes</span>}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
