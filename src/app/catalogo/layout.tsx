import Link from 'next/link';

export const metadata = { title: { default: 'Casas disponibles', template: '%s · CasaFast' } };

/** Sitio público para compradores e inquilinos (sin cuenta). */
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-borde bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/catalogo" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-marino text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5" /></svg>
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-marino">CasaFast</span>
          </Link>
          <a href="tel:8180001200" className="text-sm font-medium text-marino">81 8000 1200</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      <footer className="border-t border-borde bg-white py-6 text-center text-xs text-tenue">
        CasaFast Inmobiliaria S.A. de C.V. · contacto@casafast.mx · <Link href="/login" className="underline">Acceso para empleados</Link>
      </footer>
    </div>
  );
}
