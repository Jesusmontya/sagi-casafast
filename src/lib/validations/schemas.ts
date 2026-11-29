import { z } from 'zod';
import { deLocalInput, finDelDia } from '@/lib/utils/fechas';
import { ESTADOS_FISICOS, ESTADOS_LEGALES, TIPOS_INTERACCION } from '@/domain/enums';

const uuid = z.string().uuid('Identificador inválido');
const noNeg = (campo: string) => z.coerce.number({ invalid_type_error: `${campo} debe ser numérico` }).min(0, `${campo} no puede ser negativo`);
const entero = (campo: string) => noNeg(campo).int(`${campo} debe ser entero`);
const fecha = (campo: string) => z.coerce.date({ invalid_type_error: `${campo} inválida` });
/** Fecha de un input sin zona (datetime-local): se interpreta en hora de Monterrey. */
const fechaLocal = (campo: string) =>
  z.preprocess((v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(v) ? deLocalInput(v) : v), fecha(campo));
const textoOpcional = z.string().trim().optional().transform((v) => (v ? v : undefined));
const numeroOpcional = (campo: string) =>
  z.union([z.literal(''), z.null(), z.undefined(), noNeg(campo)]).transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)));

export const TIPOS_INMUEBLE = ['Casa', 'Departamento', 'Local', 'Terreno', 'Oficina', 'Bodega'] as const;

export const inmuebleSchema = z
  .object({
    sucursal_id: uuid,
    tipo: z.enum(TIPOS_INMUEBLE),
    titulo: z.string().trim().min(3, 'El título es obligatorio').max(120),
    descripcion: z.string().trim().max(2000).default(''),
    calle: z.string().trim().min(1, 'La calle es obligatoria'),
    num_exterior: z.string().trim().min(1, 'El número exterior es obligatorio'),
    num_interior: textoOpcional,
    colonia: z.string().trim().min(1, 'La colonia es obligatoria'),
    municipio: z.string().trim().min(1, 'El municipio es obligatorio'),
    estado: z.string().trim().min(1, 'El estado es obligatorio'),
    codigo_postal: z.string().trim().regex(/^\d{5}$/, 'El código postal debe tener 5 dígitos'),
    latitud: z.union([z.literal(''), z.null(), z.undefined(), z.coerce.number().min(-90).max(90)]).transform((v) => (v === '' || v == null ? null : Number(v))),
    longitud: z.union([z.literal(''), z.null(), z.undefined(), z.coerce.number().min(-180).max(180)]).transform((v) => (v === '' || v == null ? null : Number(v))),
    terreno_m2: noNeg('Terreno'),
    construccion_m2: noNeg('Construcción'),
    recamaras: entero('Recámaras'),
    banos_completos: entero('Baños completos'),
    medios_banos: entero('Medios baños'),
    estacionamientos: entero('Estacionamientos'),
    niveles: entero('Niveles'),
    antiguedad: entero('Antigüedad'),
    estado_fisico: z.enum(ESTADOS_FISICOS as [string, ...string[]]),
    estado_legal: z.enum(ESTADOS_LEGALES as [string, ...string[]]),
  })
  .refine((v) => (v.latitud === null) === (v.longitud === null), { message: 'Indica latitud y longitud juntas', path: ['longitud'] });
export type InmuebleInput = z.input<typeof inmuebleSchema>;

export const condicionesSchema = z
  .object({
    modalidad: z.enum(['Venta', 'Renta']),
    precio: noNeg('Precio'),
    moneda: z.enum(['MXN', 'USD']).default('MXN'),
    deposito: numeroOpcional('Depósito'),
    mantenimiento: numeroOpcional('Mantenimiento'),
    plazo_minimo_meses: z
      .union([z.literal(''), z.null(), z.undefined(), z.coerce.number().int().positive('El plazo debe ser mayor a 0')])
      .transform((v) => (v === '' || v == null ? null : Number(v))),
    condiciones: z.string().trim().max(1000).default(''),
  })
  .transform((v) => (v.modalidad === 'Venta' ? { ...v, deposito: null, plazo_minimo_meses: null } : v));
export type CondicionesInput = z.input<typeof condicionesSchema>;

export const propietarioSchema = z.object({
  cliente_id: uuid.optional(),
  nuevo: z
    .object({
      nombre: z.string().trim().min(3, 'Nombre del propietario obligatorio'),
      telefono: z.string().trim().min(7, 'Teléfono obligatorio'),
      correo: z.union([z.literal(''), z.string().email('Correo inválido')]).optional(),
      tipo_identificacion: z.string().trim().min(2),
      referencia_identificacion: z.string().trim().min(3),
    })
    .optional(),
  fecha_inicio: fecha('Fecha de inicio'),
  fecha_fin: z.union([z.literal(''), z.null(), z.undefined(), fecha('Fecha de fin')]).transform((v) => (v ? (v as Date) : null)),
  porcentaje: z.coerce.number().gt(0, 'El porcentaje debe ser mayor a 0').max(100, 'El porcentaje no puede exceder 100'),
  autorizacion_comercializacion: z.coerce.boolean().default(false),
}).refine((v) => v.cliente_id || v.nuevo, { message: 'Selecciona o registra un propietario' })
  .refine((v) => !v.fecha_fin || v.fecha_fin >= v.fecha_inicio, { message: 'La vigencia final debe ser posterior al inicio', path: ['fecha_fin'] });

export const inspeccionSchema = z.object({
  fecha: fechaLocal('Fecha'),
  habitable: z.coerce.boolean(),
  observaciones: z.string().trim().min(3, 'Describe el resultado de la inspección'),
}).refine((v) => v.fecha.getTime() <= finDelDia().getTime(), { message: 'La inspección no puede tener fecha futura', path: ['fecha'] });

export const criteriosSchema = z.object({
  colonia: textoOpcional,
  tipo: z.union([z.enum(TIPOS_INMUEBLE), z.literal(''), z.undefined()]).transform((v) => v || undefined),
  modalidad: z.union([z.enum(['Venta', 'Renta']), z.literal(''), z.undefined()]).transform((v) => v || undefined),
  precioMax: z.union([z.literal(''), z.undefined(), z.null(), z.coerce.number().min(0)]).transform((v) => (v === '' || v == null ? undefined : Number(v))),
  recamarasMin: z.union([z.literal(''), z.undefined(), z.null(), z.coerce.number().int().min(0)]).transform((v) => (v === '' || v == null ? undefined : Number(v))),
});

export const solicitudSchema = z.object({
  cliente_id: uuid.optional(),
  nuevo: z
    .object({
      nombre: z.string().trim().min(3, 'Nombre del cliente obligatorio'),
      telefono: z.string().trim().min(7, 'Teléfono obligatorio'),
      correo: z.union([z.literal(''), z.string().email('Correo inválido')]).optional(),
      tipo_identificacion: z.string().trim().default('INE'),
      referencia_identificacion: z.string().trim().default(''),
    })
    .optional(),
  sucursal_id: uuid,
  tipo: z.enum(['compra', 'venta', 'ofrecer_renta', 'rentar']),
  inmueble_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
  criterios: criteriosSchema.default({}),
}).refine((v) => v.cliente_id || v.nuevo, { message: 'Selecciona o registra un cliente' });

export const interaccionSchema = z.object({
  tipo: z.enum(TIPOS_INTERACCION),
  fecha: fechaLocal('Fecha y hora'),
  descripcion: z.string().trim().min(3, 'Las notas son obligatorias'),
  proxima_accion: z.string().trim().max(250).default(''),
  proxima_fecha: z.union([z.literal(''), z.null(), z.undefined(), fechaLocal('Próxima fecha')]).transform((v) => (v ? (v as Date) : null)),
  inmueble_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
}).refine((v) => !v.proxima_fecha || v.proxima_fecha >= v.fecha, { message: 'La próxima fecha debe ser posterior', path: ['proxima_fecha'] });

export const apartadoSchema = z.object({
  inicio: fechaLocal('Inicio'),
  vencimiento: fechaLocal('Vencimiento'),
});

export const cancelarApartadoSchema = z.object({ motivo: z.string().trim().min(5, 'El motivo de cancelación es obligatorio') });
export const rechazoSchema = z.object({ motivo: z.string().trim().min(5, 'El motivo de rechazo es obligatorio') });

export const consentimientoSchema = z.object({
  aceptado: z.coerce.boolean(),
  version_aviso: z.string().trim().min(1),
  medio: z.enum(['presencial', 'telefono', 'correo', 'portal']),
});

export const evaluacionSchema = z.object({
  externo_id: uuid,
  tipo: z.enum(['credito', 'investigacion', 'avaluo']),
  referencia: z.string().trim().min(2, 'La referencia es obligatoria'),
  fecha_solicitud: fecha('Fecha de solicitud'),
  fecha_resultado: z.union([z.literal(''), z.null(), z.undefined(), fecha('Fecha de resultado')]).transform((v) => (v ? (v as Date) : null)),
  resultado: z.union([z.enum(['Aprobado', 'Rechazado', 'Validado', 'Condicionado']), z.literal(''), z.undefined()]).transform((v) => v || null),
  valor_avaluo: numeroOpcional('Valor de avalúo'),
  moneda: z.enum(['MXN', 'USD']).default('MXN'),
})
  .refine((v) => !v.fecha_resultado || v.fecha_resultado >= v.fecha_solicitud, { message: 'El resultado no puede ser anterior a la solicitud', path: ['fecha_resultado'] })
  .refine((v) => v.tipo !== 'avaluo' || !v.resultado || v.valor_avaluo !== null, { message: 'Un avalúo con resultado requiere el valor', path: ['valor_avaluo'] })
  .refine((v) => !v.resultado || v.fecha_resultado, { message: 'Indica la fecha del resultado', path: ['fecha_resultado'] });

export const iniciarOperacionSchema = z.object({
  solicitud_id: uuid,
  clave_idempotencia: z.string().trim().min(8).max(80),
});

export const avanceVentaSchema = z.object({
  monto: noNeg('Monto'),
  modalidad_pago: z.enum(['contado', 'financiamiento']),
  vendedor_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
  notario_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
  referencia_escritura: z.string().trim().max(60).default(''),
  fecha_formalizacion: z.union([z.literal(''), z.null(), z.undefined(), fecha('Fecha de firma')]).transform((v) => (v ? (v as Date) : null)),
});

export const avanceArrendamientoSchema = z.object({
  monto: noNeg('Monto'),
  arrendador_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
  aval_id: z.union([uuid, z.literal(''), z.undefined()]).transform((v) => v || null),
  inicio: fecha('Fecha de inicio'),
  fin: fecha('Fecha de fin'),
  renta_mensual: noNeg('Renta mensual'),
  deposito: noNeg('Depósito'),
  mantenimiento: noNeg('Mantenimiento').default(0),
  aceptacion_propietario: z.coerce.boolean(),
  aceptacion_arrendatario: z.coerce.boolean(),
  fecha_firma_contrato: z.union([z.literal(''), z.null(), z.undefined(), fecha('Fecha de firma')]).transform((v) => (v ? (v as Date) : null)),
}).refine((v) => v.inicio < v.fin, { message: 'La fecha de inicio debe ser anterior a la de fin', path: ['fin'] });

export const filtrosCatalogoSchema = z.object({
  zona: z.string().trim().optional(),
  tipo: z.string().optional(),
  modalidad: z.string().optional(),
  estado: z.string().optional(),
  precioMax: z.union([z.literal(''), z.undefined(), z.coerce.number().min(0)]).transform((v) => (v === '' || v === undefined ? undefined : Number(v))),
});
export type FiltrosCatalogo = z.infer<typeof filtrosCatalogoSchema>;

export function erroresZod(e: z.ZodError): string[] {
  return e.issues.map((i) => i.message);
}

/** Política mínima para contraseñas temporales asignadas por gerencia. */
export const passwordTemporalSchema = z
  .string()
  .min(10, 'La contraseña debe tener al menos 10 caracteres')
  .max(72, 'La contraseña no puede exceder 72 caracteres')
  .regex(/[a-z]/, 'Debe incluir una letra minúscula')
  .regex(/[A-Z]/, 'Debe incluir una letra mayúscula')
  .regex(/\d/, 'Debe incluir un número')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir un símbolo');
