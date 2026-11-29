import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { LoginForm } from './login-form';
import { CUENTAS_DEMO_UI } from './demo';

export const metadata = { title: 'Iniciar sesión' };

export default async function LoginPage() {
  const s = await auth();
  if (s?.user?.id) redirect('/inmuebles');
  // El selector rápido sólo existe en desarrollo y únicamente rellena el formulario: la autenticación es real.
  const demo = process.env.NODE_ENV === 'development' && process.env.DEMO_USER_SWITCHER !== 'false' ? CUENTAS_DEMO_UI : null;
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-marino p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="relative flex items-center gap-3">
          <Logo />
          <span className="text-lg font-semibold tracking-tight">SAGI <span className="font-normal text-white/60">|</span> CasaFast</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">Sistema de Administración y Gestión Inmobiliaria</h1>
          <p className="mt-4 text-white/70">Captación, catálogo, seguimiento comercial, expedientes y cierre de operaciones en una sola plataforma para todas las sucursales.</p>
          <div className="mt-10 grid grid-cols-3 gap-4 text-sm">
            {[['Inmuebles', 'Catálogo y publicación'], ['Clientes', 'Solicitudes y visitas'], ['Operaciones', 'Expediente y cierre']].map(([t, d]) => (
              <div key={t} className="rounded-lg border border-white/15 bg-white/5 p-3">
                <p className="font-semibold">{t}</p>
                <p className="mt-0.5 text-xs text-white/60">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/50">© {new Date().getFullYear()} CasaFast Inmobiliaria S.A. de C.V.</p>
      </section>
      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo oscuro />
            <span className="text-lg font-semibold text-marino">SAGI | CasaFast</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-marino">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-tenue">Ingresa con tu cuenta corporativa.</p>
          <LoginForm demo={demo} />
        </div>
      </section>
    </main>
  );
}

function Logo({ oscuro }: { oscuro?: boolean }) {
  return (
    <span className={`grid h-9 w-9 place-items-center rounded-lg ${oscuro ? 'bg-marino text-white' : 'bg-white text-marino'}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></svg>
    </span>
  );
}
