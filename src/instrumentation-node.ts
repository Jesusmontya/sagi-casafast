import { vencerApartados } from './application/use-cases/atencion';

if (process.env.NODE_ENV !== 'test') {
  const correr = () => vencerApartados().catch((e) => console.error('[job vencimientos]', e));
  setTimeout(correr, 10_000);
  setInterval(correr, 5 * 60_000);
}
