import { obtenerSesion } from '@/lib/auth/sesion';
import { ConsultaController } from '@/application/controllers';
import { Card, Encabezado, SinPermiso } from '@/components/shared/ui';
import { BotonEnviar, FormAccion } from '@/components/shared/formularios';
import { CamposCondiciones, CamposDimensiones, CamposGenerales } from '@/components/inmuebles/campos-inmueble';
import { captarAccion } from '../../acciones';
import { PERMISOS } from '@/domain/enums';

export const metadata = { title: 'Captar inmueble' };

export default async function Nuevo() {
  const s = await obtenerSesion();
  if (!s.tiene(PERMISOS.INMUEBLE_CREAR)) return <SinPermiso />;
  const sucursales = (await ConsultaController.sucursalesOperables(s.actor)).map((x) => ({ id: x.sucursal_id, nombre: x.nombre }));
  return (
    <>
      <Encabezado titulo="Captar inmueble" subtitulo="El inmueble queda En revisión con su expediente de captación hasta cumplir los requisitos de publicación." volver={{ href: '/inmuebles', texto: 'Volver al catálogo' }} />
      <FormAccion action={captarAccion} className="space-y-5" redirigir={(r) => `/inmuebles/${(r.datos as { inmueble_id: string }).inmueble_id}`}>
        <Card titulo="Datos generales y ubicación"><CamposGenerales sucursales={sucursales} v={{ sucursal_id: s.sucursalActiva?.id, estado: 'Nuevo León', municipio: 'Monterrey' }} /></Card>
        <Card titulo="Dimensiones y características"><CamposDimensiones /></Card>
        <Card titulo="Condiciones de publicación"><CamposCondiciones /></Card>
        <div className="flex justify-end"><BotonEnviar>Captar inmueble</BotonEnviar></div>
      </FormAccion>
    </>
  );
}
