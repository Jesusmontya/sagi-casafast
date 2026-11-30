import Link from 'next/link';
import { notFound } from 'next/navigation';
import { detallePublico } from '@/application/use-cases/catalogo-publico';
import { fmtMoneda } from '@/components/shared/ui';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const i = await detallePublico((await params).id);
  return { title: i ? i.titulo : 'Inmueble no disponible' };
}

export default async function DetallePublico({ params }: { params: Promise<{ id: string }> }) {
  const i = await detallePublico((await params).id);
  if (!i) notFound();
  const datos: [string, string | number][] = [
    ['Tipo', i.tipo], ['Recámaras', i.recamaras], ['Baños', i.banos], ['Estacionamientos', i.estacionamientos],
    ['Construcción', i.construccion > 0 ? `${i.construccion} m²` : '—'], ['Terreno', i.terreno > 0 ? `${i.terreno} m²` : '—'],
  ];
  const mensaje = encodeURIComponent(`Hola, me interesa el inmueble ${i.clave} (${i.titulo}).`);
  return (
    <>
      <Link href="/catalogo" className="text-sm text-marino underline">← Volver a los inmuebles</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-2">
          {i.fotos.length === 0 ? <div className="aspect-[16/10] rounded-lg bg-slate-200" /> : (
            <>
              <img src={i.fotos[0]} alt={i.titulo} className="aspect-[16/10] w-full rounded-lg object-cover" />
              {i.fotos.length > 1 && (
                <div className="grid grid-cols-3 gap-2">{i.fotos.slice(1, 7).map((f) => <img key={f} src={f} alt="" className="aspect-square w-full rounded object-cover" />)}</div>
              )}
            </>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-tenue">{i.modalidad === 'Renta' ? 'En renta' : 'En venta'} · {i.clave}</p>
          <h1 className="mt-1 text-2xl font-semibold text-texto">{i.titulo}</h1>
          <p className="text-sm text-tenue">{i.zona}</p>
          <p className="mt-4 text-3xl font-semibold text-marino">{fmtMoneda(i.precio, i.moneda)}{i.modalidad === 'Renta' && <span className="text-sm font-normal text-tenue"> /mes</span>}</p>
          {(i.deposito || i.mantenimiento) && (
            <p className="mt-1 text-sm text-tenue">{i.deposito && `Depósito ${fmtMoneda(i.deposito, i.moneda)}`}{i.deposito && i.mantenimiento && ' · '}{i.mantenimiento && `Mantenimiento ${fmtMoneda(i.mantenimiento, i.moneda)}/mes`}</p>
          )}
          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-borde bg-white p-4 text-sm">
            {datos.map(([k, v]) => <div key={k}><dt className="text-xs text-tenue">{k}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
          {i.descripcion && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-texto">{i.descripcion}</p>}
          {i.caracteristicas.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">{i.caracteristicas.map((c) => <li key={c} className="rounded-full bg-marino-50 px-3 py-1 text-xs text-marino">{c}</li>)}</ul>
          )}
          {i.condiciones && <p className="mt-4 text-xs text-tenue">Condiciones: {i.condiciones}</p>}
          <div className="mt-6 rounded-lg border border-borde bg-white p-4">
            <p className="text-sm font-semibold">¿Te interesa? Agenda una visita</p>
            <p className="text-xs text-tenue">{i.contacto.sucursal} · {i.contacto.telefono}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`tel:${i.contacto.telefono.replace(/\s/g, '')}`} className="rounded-md bg-marino px-4 py-2 text-sm font-medium text-white">Llamar</a>
              <a href={`https://wa.me/52${i.contacto.telefono.replace(/\D/g, '')}?text=${mensaje}`} target="_blank" rel="noopener" className="rounded-md border border-borde px-4 py-2 text-sm font-medium text-marino">WhatsApp</a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
