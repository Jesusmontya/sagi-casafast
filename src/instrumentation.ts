/** Proceso programado en el servidor: vence apartados cada 5 minutos (idempotente). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation-node');
  }
}
