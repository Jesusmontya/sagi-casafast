import { vencerApartados } from '../src/application/use-cases/atencion';
vencerApartados().then((r) => { console.log(`Apartados vencidos: ${r.length}`); process.exit(0); });
