-- CreateEnum
CREATE TYPE "TipoInmueble" AS ENUM ('Casa', 'Departamento', 'Local', 'Terreno', 'Oficina', 'Bodega');

-- CreateEnum
CREATE TYPE "Disponibilidad" AS ENUM ('Disponible', 'Apartado', 'En revisión', 'Vendida', 'Rentada');

-- CreateEnum
CREATE TYPE "Modalidad" AS ENUM ('Venta', 'Renta');

-- CreateEnum
CREATE TYPE "EstadoPublicacion" AS ENUM ('Borrador', 'Activa', 'Retirada');

-- CreateEnum
CREATE TYPE "TipoValor" AS ENUM ('booleano', 'numero', 'texto');

-- CreateEnum
CREATE TYPE "TipoMultimedia" AS ENUM ('foto', 'plano');

-- CreateEnum
CREATE TYPE "AlcanceSucursal" AS ENUM ('operar', 'consultar');

-- CreateEnum
CREATE TYPE "TipoSolicitud" AS ENUM ('compra', 'venta', 'ofrecer_renta', 'rentar');

-- CreateEnum
CREATE TYPE "EstadoSolicitud" AS ENUM ('Activa', 'En proceso', 'Cerrada', 'Cancelada');

-- CreateEnum
CREATE TYPE "EstadoSeguimiento" AS ENUM ('Abierto', 'Cerrado', 'Cancelado');

-- CreateEnum
CREATE TYPE "EstadoVisita" AS ENUM ('Programada', 'Realizada', 'Cancelada');

-- CreateEnum
CREATE TYPE "EstadoApartado" AS ENUM ('Vigente', 'Vencido', 'Cancelado', 'Consumido');

-- CreateEnum
CREATE TYPE "EstadoExpediente" AS ENUM ('Abierto', 'En revisión', 'Completo');

-- CreateEnum
CREATE TYPE "EstadoRevision" AS ENUM ('Pendiente', 'Aprobado', 'Rechazado');

-- CreateEnum
CREATE TYPE "TipoExterno" AS ENUM ('notario', 'entidad_financiera', 'investigadora', 'valuador');

-- CreateEnum
CREATE TYPE "TipoEvaluacion" AS ENUM ('credito', 'investigacion', 'avaluo');

-- CreateEnum
CREATE TYPE "ResultadoEvaluacion" AS ENUM ('Aprobado', 'Rechazado', 'Validado', 'Condicionado');

-- CreateEnum
CREATE TYPE "TipoOperacion" AS ENUM ('Venta', 'Arrendamiento');

-- CreateEnum
CREATE TYPE "EstadoOperacion" AS ENUM ('En proceso', 'Cerrada', 'Cancelada');

-- CreateEnum
CREATE TYPE "PapelParte" AS ENUM ('comprador', 'vendedor', 'arrendador', 'arrendatario', 'aval');

-- CreateEnum
CREATE TYPE "ModalidadPago" AS ENUM ('contado', 'financiamiento');

-- CreateEnum
CREATE TYPE "EstadoContrato" AS ENUM ('Borrador', 'Firmado', 'Cancelado');

-- CreateTable
CREATE TABLE "agencia" (
    "agencia_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nombre" VARCHAR(150) NOT NULL,
    "razon_social" VARCHAR(200) NOT NULL,
    "telefono" VARCHAR(30) NOT NULL,
    "correo" VARCHAR(150) NOT NULL,

    CONSTRAINT "agencia_pkey" PRIMARY KEY ("agencia_id")
);

-- CreateTable
CREATE TABLE "sucursal" (
    "sucursal_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agencia_id" UUID NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "calle" VARCHAR(150) NOT NULL,
    "numero" VARCHAR(20) NOT NULL,
    "colonia" VARCHAR(120) NOT NULL,
    "municipio" VARCHAR(120) NOT NULL,
    "estado" VARCHAR(80) NOT NULL,
    "codigo_postal" VARCHAR(5) NOT NULL,
    "telefono" VARCHAR(30) NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sucursal_pkey" PRIMARY KEY ("sucursal_id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "usuario_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nombre" VARCHAR(150) NOT NULL,
    "correo" VARCHAR(150),
    "telefono" VARCHAR(30) NOT NULL,
    "password_hash" VARCHAR(200),
    "acceso_habilitado" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_alta" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "empleado" (
    "usuario_id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "numero_empleado" VARCHAR(20) NOT NULL,
    "puesto" VARCHAR(80) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "empleado_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "cliente" (
    "usuario_id" UUID NOT NULL,
    "tipo_identificacion" VARCHAR(40) NOT NULL,
    "referencia_identificacion" VARCHAR(60) NOT NULL,
    "fecha_registro" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "rol" (
    "rol_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" VARCHAR(250) NOT NULL,

    CONSTRAINT "rol_pkey" PRIMARY KEY ("rol_id")
);

-- CreateTable
CREATE TABLE "usuario_rol" (
    "usuario_id" UUID NOT NULL,
    "rol_id" UUID NOT NULL,
    "fecha_asignacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_rol_pkey" PRIMARY KEY ("usuario_id","rol_id")
);

-- CreateTable
CREATE TABLE "permiso" (
    "permiso_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "codigo" VARCHAR(60) NOT NULL,
    "descripcion" VARCHAR(250) NOT NULL,

    CONSTRAINT "permiso_pkey" PRIMARY KEY ("permiso_id")
);

-- CreateTable
CREATE TABLE "rol_permiso" (
    "rol_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,

    CONSTRAINT "rol_permiso_pkey" PRIMARY KEY ("rol_id","permiso_id")
);

-- CreateTable
CREATE TABLE "empleado_sucursal" (
    "empleado_id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "alcance" "AlcanceSucursal" NOT NULL,

    CONSTRAINT "empleado_sucursal_pkey" PRIMARY KEY ("empleado_id","sucursal_id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "auditoria_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "accion" VARCHAR(80) NOT NULL,
    "entidad" VARCHAR(60) NOT NULL,
    "registro_id" VARCHAR(80) NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detalle" TEXT NOT NULL,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("auditoria_id")
);

-- CreateTable
CREATE TABLE "inmueble" (
    "inmueble_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sucursal_id" UUID NOT NULL,
    "captado_por" UUID NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "tipo" "TipoInmueble" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "calle" VARCHAR(150) NOT NULL,
    "num_exterior" VARCHAR(20) NOT NULL,
    "num_interior" VARCHAR(20),
    "colonia" VARCHAR(120) NOT NULL,
    "municipio" VARCHAR(120) NOT NULL,
    "estado" VARCHAR(80) NOT NULL,
    "codigo_postal" VARCHAR(5) NOT NULL,
    "latitud" DECIMAL(9,6),
    "longitud" DECIMAL(9,6),
    "terreno_m2" DECIMAL(10,2) NOT NULL,
    "construccion_m2" DECIMAL(10,2) NOT NULL,
    "recamaras" SMALLINT NOT NULL,
    "banos_completos" SMALLINT NOT NULL,
    "medios_banos" SMALLINT NOT NULL,
    "estacionamientos" SMALLINT NOT NULL,
    "niveles" SMALLINT NOT NULL,
    "antiguedad" SMALLINT NOT NULL,
    "estado_fisico" VARCHAR(40) NOT NULL,
    "estado_legal" VARCHAR(40) NOT NULL,
    "disponibilidad" "Disponibilidad" NOT NULL DEFAULT 'En revisión',

    CONSTRAINT "inmueble_pkey" PRIMARY KEY ("inmueble_id")
);

-- CreateTable
CREATE TABLE "propiedad" (
    "inmueble_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE,
    "porcentaje" DECIMAL(5,2) NOT NULL,
    "autorizacion_comercializacion" BOOLEAN NOT NULL DEFAULT false,
    "fecha_autorizacion" TIMESTAMPTZ(6),
    "evidencia_autorizacion" VARCHAR(400),

    CONSTRAINT "propiedad_pkey" PRIMARY KEY ("inmueble_id","cliente_id","fecha_inicio")
);

-- CreateTable
CREATE TABLE "caracteristica" (
    "caracteristica_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nombre" VARCHAR(80) NOT NULL,
    "tipo_valor" "TipoValor" NOT NULL,
    "unidad" VARCHAR(20),

    CONSTRAINT "caracteristica_pkey" PRIMARY KEY ("caracteristica_id")
);

-- CreateTable
CREATE TABLE "inmueble_caracteristica" (
    "inmueble_id" UUID NOT NULL,
    "caracteristica_id" UUID NOT NULL,
    "valor_booleano" BOOLEAN,
    "valor_numero" DECIMAL(12,2),
    "valor_texto" VARCHAR(200),

    CONSTRAINT "inmueble_caracteristica_pkey" PRIMARY KEY ("inmueble_id","caracteristica_id")
);

-- CreateTable
CREATE TABLE "multimedia" (
    "multimedia_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inmueble_id" UUID NOT NULL,
    "ruta" VARCHAR(400) NOT NULL,
    "tipo" "TipoMultimedia" NOT NULL,
    "orden" SMALLINT NOT NULL,
    "es_principal" BOOLEAN NOT NULL DEFAULT false,
    "cargado_por" UUID NOT NULL,

    CONSTRAINT "multimedia_pkey" PRIMARY KEY ("multimedia_id")
);

-- CreateTable
CREATE TABLE "publicacion" (
    "publicacion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inmueble_id" UUID NOT NULL,
    "modalidad" "Modalidad" NOT NULL,
    "precio" DECIMAL(14,2) NOT NULL,
    "moneda" CHAR(3) NOT NULL DEFAULT 'MXN',
    "deposito" DECIMAL(14,2),
    "mantenimiento" DECIMAL(14,2),
    "plazo_minimo_meses" SMALLINT,
    "condiciones" TEXT NOT NULL DEFAULT '',
    "estado" "EstadoPublicacion" NOT NULL DEFAULT 'Borrador',
    "autorizada_por" UUID NOT NULL,
    "fecha_inicio" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_fin" TIMESTAMPTZ(6),

    CONSTRAINT "publicacion_pkey" PRIMARY KEY ("publicacion_id")
);

-- CreateTable
CREATE TABLE "inspeccion" (
    "inspeccion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inmueble_id" UUID NOT NULL,
    "empleado_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL,
    "habitable" BOOLEAN NOT NULL,
    "observaciones" TEXT NOT NULL,
    "evidencia" VARCHAR(400) NOT NULL,

    CONSTRAINT "inspeccion_pkey" PRIMARY KEY ("inspeccion_id")
);

-- CreateTable
CREATE TABLE "solicitud" (
    "solicitud_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "folio" VARCHAR(20) NOT NULL,
    "cliente_id" UUID NOT NULL,
    "inmueble_id" UUID,
    "sucursal_id" UUID NOT NULL,
    "tipo" "TipoSolicitud" NOT NULL,
    "criterios_json" JSONB NOT NULL DEFAULT '{}',
    "estado" "EstadoSolicitud" NOT NULL DEFAULT 'Activa',
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitud_pkey" PRIMARY KEY ("solicitud_id")
);

-- CreateTable
CREATE TABLE "seguimiento" (
    "seguimiento_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "solicitud_id" UUID NOT NULL,
    "asesor_id" UUID NOT NULL,
    "fecha_apertura" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoSeguimiento" NOT NULL DEFAULT 'Abierto',
    "fecha_cierre" TIMESTAMPTZ(6),

    CONSTRAINT "seguimiento_pkey" PRIMARY KEY ("seguimiento_id")
);

-- CreateTable
CREATE TABLE "interaccion" (
    "interaccion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "seguimiento_id" UUID NOT NULL,
    "empleado_id" UUID NOT NULL,
    "tipo" VARCHAR(40) NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "proxima_accion" VARCHAR(250) NOT NULL DEFAULT '',
    "proxima_fecha" TIMESTAMPTZ(6),

    CONSTRAINT "interaccion_pkey" PRIMARY KEY ("interaccion_id")
);

-- CreateTable
CREATE TABLE "visita" (
    "visita_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "interaccion_id" UUID NOT NULL,
    "inmueble_id" UUID NOT NULL,
    "fecha_programada" TIMESTAMPTZ(6) NOT NULL,
    "fecha_realizada" TIMESTAMPTZ(6),
    "estado" "EstadoVisita" NOT NULL DEFAULT 'Programada',
    "resultado" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "visita_pkey" PRIMARY KEY ("visita_id")
);

-- CreateTable
CREATE TABLE "apartado" (
    "apartado_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "folio" VARCHAR(20) NOT NULL,
    "inmueble_id" UUID NOT NULL,
    "solicitud_id" UUID NOT NULL,
    "creado_por" UUID NOT NULL,
    "inicio" TIMESTAMPTZ(6) NOT NULL,
    "vencimiento" TIMESTAMPTZ(6) NOT NULL,
    "estado" "EstadoApartado" NOT NULL DEFAULT 'Vigente',
    "motivo_cancelacion" TEXT,

    CONSTRAINT "apartado_pkey" PRIMARY KEY ("apartado_id")
);

-- CreateTable
CREATE TABLE "consentimiento" (
    "consentimiento_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cliente_id" UUID NOT NULL,
    "proposito" VARCHAR(60) NOT NULL,
    "version_aviso" VARCHAR(20) NOT NULL,
    "aceptado" BOOLEAN NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "medio" VARCHAR(40) NOT NULL,

    CONSTRAINT "consentimiento_pkey" PRIMARY KEY ("consentimiento_id")
);

-- CreateTable
CREATE TABLE "alerta_busqueda" (
    "alerta_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cliente_id" UUID NOT NULL,
    "criterios_json" JSONB NOT NULL,
    "consentimiento_id" UUID NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerta_busqueda_pkey" PRIMARY KEY ("alerta_id")
);

-- CreateTable
CREATE TABLE "expediente" (
    "expediente_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "folio" VARCHAR(20) NOT NULL,
    "inmueble_id" UUID,
    "seguimiento_id" UUID,
    "estado" "EstadoExpediente" NOT NULL DEFAULT 'Abierto',

    CONSTRAINT "expediente_pkey" PRIMARY KEY ("expediente_id")
);

-- CreateTable
CREATE TABLE "documento" (
    "documento_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "expediente_id" UUID NOT NULL,
    "tipo" VARCHAR(60) NOT NULL,
    "ruta" VARCHAR(400) NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado_revision" "EstadoRevision" NOT NULL DEFAULT 'Pendiente',
    "revisado_por" UUID,
    "fecha_revision" TIMESTAMPTZ(6),
    "motivo" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "documento_pkey" PRIMARY KEY ("documento_id")
);

-- CreateTable
CREATE TABLE "participante_externo" (
    "externo_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tipo" "TipoExterno" NOT NULL,
    "nombre_razon_social" VARCHAR(200) NOT NULL,
    "telefono" VARCHAR(30) NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "participante_externo_pkey" PRIMARY KEY ("externo_id")
);

-- CreateTable
CREATE TABLE "notario" (
    "externo_id" UUID NOT NULL,
    "numero_notaria" VARCHAR(10) NOT NULL,
    "entidad_federativa" VARCHAR(80) NOT NULL,

    CONSTRAINT "notario_pkey" PRIMARY KEY ("externo_id")
);

-- CreateTable
CREATE TABLE "entidad_financiera" (
    "externo_id" UUID NOT NULL,
    "tipo_institucion" VARCHAR(60) NOT NULL,

    CONSTRAINT "entidad_financiera_pkey" PRIMARY KEY ("externo_id")
);

-- CreateTable
CREATE TABLE "investigadora" (
    "externo_id" UUID NOT NULL,
    "servicio" VARCHAR(120) NOT NULL,

    CONSTRAINT "investigadora_pkey" PRIMARY KEY ("externo_id")
);

-- CreateTable
CREATE TABLE "valuador" (
    "externo_id" UUID NOT NULL,
    "referencia_acreditacion" VARCHAR(60) NOT NULL,
    "especialidad" VARCHAR(80) NOT NULL,

    CONSTRAINT "valuador_pkey" PRIMARY KEY ("externo_id")
);

-- CreateTable
CREATE TABLE "evaluacion_externa" (
    "evaluacion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "expediente_id" UUID NOT NULL,
    "externo_id" UUID NOT NULL,
    "tipo" "TipoEvaluacion" NOT NULL,
    "referencia" VARCHAR(80) NOT NULL,
    "fecha_solicitud" TIMESTAMPTZ(6) NOT NULL,
    "fecha_resultado" TIMESTAMPTZ(6),
    "resultado" "ResultadoEvaluacion",
    "valor_avaluo" DECIMAL(14,2),
    "moneda" CHAR(3),
    "evidencia" VARCHAR(400) NOT NULL,
    "registrado_por" UUID NOT NULL,

    CONSTRAINT "evaluacion_externa_pkey" PRIMARY KEY ("evaluacion_id")
);

-- CreateTable
CREATE TABLE "operacion" (
    "operacion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "folio" VARCHAR(20) NOT NULL,
    "inmueble_id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "asesor_id" UUID NOT NULL,
    "tipo" "TipoOperacion" NOT NULL,
    "estado" "EstadoOperacion" NOT NULL DEFAULT 'En proceso',
    "monto" DECIMAL(14,2) NOT NULL,
    "moneda" CHAR(3) NOT NULL DEFAULT 'MXN',
    "fecha_cierre" TIMESTAMPTZ(6),
    "clave_idempotencia" VARCHAR(80) NOT NULL,
    "expediente_id" UUID,

    CONSTRAINT "operacion_pkey" PRIMARY KEY ("operacion_id")
);

-- CreateTable
CREATE TABLE "operacion_solicitud" (
    "operacion_id" UUID NOT NULL,
    "solicitud_id" UUID NOT NULL,
    "perspectiva" VARCHAR(30) NOT NULL,

    CONSTRAINT "operacion_solicitud_pkey" PRIMARY KEY ("operacion_id","solicitud_id")
);

-- CreateTable
CREATE TABLE "operacion_parte" (
    "operacion_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "papel" "PapelParte" NOT NULL,

    CONSTRAINT "operacion_parte_pkey" PRIMARY KEY ("operacion_id","cliente_id","papel")
);

-- CreateTable
CREATE TABLE "venta" (
    "operacion_id" UUID NOT NULL,
    "modalidad_pago" "ModalidadPago" NOT NULL,
    "evidencia_pago" VARCHAR(400) NOT NULL DEFAULT '',

    CONSTRAINT "venta_pkey" PRIMARY KEY ("operacion_id")
);

-- CreateTable
CREATE TABLE "arrendamiento" (
    "operacion_id" UUID NOT NULL,
    "inicio" DATE NOT NULL,
    "fin" DATE NOT NULL,
    "renta_mensual" DECIMAL(14,2) NOT NULL,
    "deposito" DECIMAL(14,2) NOT NULL,
    "mantenimiento" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "aceptacion_propietario" BOOLEAN NOT NULL DEFAULT false,
    "aceptacion_arrendatario" BOOLEAN NOT NULL DEFAULT false,
    "evidencia_pago" VARCHAR(400) NOT NULL DEFAULT '',

    CONSTRAINT "arrendamiento_pkey" PRIMARY KEY ("operacion_id")
);

-- CreateTable
CREATE TABLE "contrato" (
    "contrato_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "operacion_id" UUID NOT NULL,
    "tipo" VARCHAR(40) NOT NULL,
    "fecha_firma" DATE,
    "evidencia" VARCHAR(400) NOT NULL DEFAULT '',
    "estado" "EstadoContrato" NOT NULL DEFAULT 'Borrador',

    CONSTRAINT "contrato_pkey" PRIMARY KEY ("contrato_id")
);

-- CreateTable
CREATE TABLE "formalizacion_notarial" (
    "formalizacion_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "venta_id" UUID NOT NULL,
    "notario_id" UUID NOT NULL,
    "referencia_escritura" VARCHAR(60) NOT NULL,
    "fecha" DATE NOT NULL,
    "evidencia" VARCHAR(400) NOT NULL,

    CONSTRAINT "formalizacion_notarial_pkey" PRIMARY KEY ("formalizacion_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sucursal_clave_key" ON "sucursal"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "empleado_numero_empleado_key" ON "empleado"("numero_empleado");

-- CreateIndex
CREATE INDEX "empleado_sucursal_id_idx" ON "empleado"("sucursal_id");

-- CreateIndex
CREATE UNIQUE INDEX "rol_nombre_key" ON "rol"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_codigo_key" ON "permiso"("codigo");

-- CreateIndex
CREATE INDEX "auditoria_fecha_idx" ON "auditoria"("fecha" DESC);

-- CreateIndex
CREATE INDEX "auditoria_entidad_registro_id_idx" ON "auditoria"("entidad", "registro_id");

-- CreateIndex
CREATE UNIQUE INDEX "inmueble_clave_key" ON "inmueble"("clave");

-- CreateIndex
CREATE INDEX "inmueble_sucursal_id_disponibilidad_idx" ON "inmueble"("sucursal_id", "disponibilidad");

-- CreateIndex
CREATE INDEX "inmueble_colonia_idx" ON "inmueble"("colonia");

-- CreateIndex
CREATE UNIQUE INDEX "caracteristica_nombre_key" ON "caracteristica"("nombre");

-- CreateIndex
CREATE INDEX "multimedia_inmueble_id_orden_idx" ON "multimedia"("inmueble_id", "orden");

-- CreateIndex
CREATE INDEX "publicacion_inmueble_id_estado_idx" ON "publicacion"("inmueble_id", "estado");

-- CreateIndex
CREATE INDEX "inspeccion_inmueble_id_fecha_idx" ON "inspeccion"("inmueble_id", "fecha" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "solicitud_folio_key" ON "solicitud"("folio");

-- CreateIndex
CREATE INDEX "solicitud_sucursal_id_estado_idx" ON "solicitud"("sucursal_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "seguimiento_solicitud_id_key" ON "seguimiento"("solicitud_id");

-- CreateIndex
CREATE INDEX "seguimiento_asesor_id_idx" ON "seguimiento"("asesor_id");

-- CreateIndex
CREATE INDEX "interaccion_seguimiento_id_fecha_idx" ON "interaccion"("seguimiento_id", "fecha" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "visita_interaccion_id_key" ON "visita"("interaccion_id");

-- CreateIndex
CREATE UNIQUE INDEX "apartado_folio_key" ON "apartado"("folio");

-- CreateIndex
CREATE INDEX "apartado_estado_vencimiento_idx" ON "apartado"("estado", "vencimiento");

-- CreateIndex
CREATE INDEX "consentimiento_cliente_id_proposito_fecha_idx" ON "consentimiento"("cliente_id", "proposito", "fecha" DESC);

-- CreateIndex
CREATE INDEX "alerta_busqueda_activa_idx" ON "alerta_busqueda"("activa");

-- CreateIndex
CREATE UNIQUE INDEX "expediente_folio_key" ON "expediente"("folio");

-- CreateIndex
CREATE UNIQUE INDEX "expediente_inmueble_id_key" ON "expediente"("inmueble_id");

-- CreateIndex
CREATE UNIQUE INDEX "expediente_seguimiento_id_key" ON "expediente"("seguimiento_id");

-- CreateIndex
CREATE INDEX "documento_expediente_id_tipo_fecha_idx" ON "documento"("expediente_id", "tipo", "fecha" DESC);

-- CreateIndex
CREATE INDEX "evaluacion_externa_expediente_id_tipo_idx" ON "evaluacion_externa"("expediente_id", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "operacion_folio_key" ON "operacion"("folio");

-- CreateIndex
CREATE UNIQUE INDEX "operacion_clave_idempotencia_key" ON "operacion"("clave_idempotencia");

-- CreateIndex
CREATE INDEX "operacion_sucursal_id_estado_idx" ON "operacion"("sucursal_id", "estado");

-- CreateIndex
CREATE INDEX "operacion_asesor_id_estado_idx" ON "operacion"("asesor_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "contrato_operacion_id_key" ON "contrato"("operacion_id");

-- CreateIndex
CREATE UNIQUE INDEX "formalizacion_notarial_venta_id_key" ON "formalizacion_notarial"("venta_id");

-- AddForeignKey
ALTER TABLE "sucursal" ADD CONSTRAINT "sucursal_agencia_id_fkey" FOREIGN KEY ("agencia_id") REFERENCES "agencia"("agencia_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleado" ADD CONSTRAINT "empleado_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleado" ADD CONSTRAINT "empleado_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("sucursal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("rol_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rol_permiso" ADD CONSTRAINT "rol_permiso_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("rol_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rol_permiso" ADD CONSTRAINT "rol_permiso_permiso_id_fkey" FOREIGN KEY ("permiso_id") REFERENCES "permiso"("permiso_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleado_sucursal" ADD CONSTRAINT "empleado_sucursal_empleado_id_fkey" FOREIGN KEY ("empleado_id") REFERENCES "empleado"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleado_sucursal" ADD CONSTRAINT "empleado_sucursal_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("sucursal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("sucursal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_captado_por_fkey" FOREIGN KEY ("captado_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedad" ADD CONSTRAINT "propiedad_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedad" ADD CONSTRAINT "propiedad_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inmueble_caracteristica" ADD CONSTRAINT "inmueble_caracteristica_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inmueble_caracteristica" ADD CONSTRAINT "inmueble_caracteristica_caracteristica_id_fkey" FOREIGN KEY ("caracteristica_id") REFERENCES "caracteristica"("caracteristica_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "multimedia" ADD CONSTRAINT "multimedia_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "multimedia" ADD CONSTRAINT "multimedia_cargado_por_fkey" FOREIGN KEY ("cargado_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicacion" ADD CONSTRAINT "publicacion_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicacion" ADD CONSTRAINT "publicacion_autorizada_por_fkey" FOREIGN KEY ("autorizada_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspeccion" ADD CONSTRAINT "inspeccion_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspeccion" ADD CONSTRAINT "inspeccion_empleado_id_fkey" FOREIGN KEY ("empleado_id") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("sucursal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seguimiento" ADD CONSTRAINT "seguimiento_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("solicitud_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seguimiento" ADD CONSTRAINT "seguimiento_asesor_id_fkey" FOREIGN KEY ("asesor_id") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interaccion" ADD CONSTRAINT "interaccion_seguimiento_id_fkey" FOREIGN KEY ("seguimiento_id") REFERENCES "seguimiento"("seguimiento_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interaccion" ADD CONSTRAINT "interaccion_empleado_id_fkey" FOREIGN KEY ("empleado_id") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visita" ADD CONSTRAINT "visita_interaccion_id_fkey" FOREIGN KEY ("interaccion_id") REFERENCES "interaccion"("interaccion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visita" ADD CONSTRAINT "visita_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apartado" ADD CONSTRAINT "apartado_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apartado" ADD CONSTRAINT "apartado_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("solicitud_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apartado" ADD CONSTRAINT "apartado_creado_por_fkey" FOREIGN KEY ("creado_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consentimiento" ADD CONSTRAINT "consentimiento_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerta_busqueda" ADD CONSTRAINT "alerta_busqueda_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerta_busqueda" ADD CONSTRAINT "alerta_busqueda_consentimiento_id_fkey" FOREIGN KEY ("consentimiento_id") REFERENCES "consentimiento"("consentimiento_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expediente" ADD CONSTRAINT "expediente_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expediente" ADD CONSTRAINT "expediente_seguimiento_id_fkey" FOREIGN KEY ("seguimiento_id") REFERENCES "seguimiento"("seguimiento_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento" ADD CONSTRAINT "documento_expediente_id_fkey" FOREIGN KEY ("expediente_id") REFERENCES "expediente"("expediente_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento" ADD CONSTRAINT "documento_revisado_por_fkey" FOREIGN KEY ("revisado_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notario" ADD CONSTRAINT "notario_externo_id_fkey" FOREIGN KEY ("externo_id") REFERENCES "participante_externo"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entidad_financiera" ADD CONSTRAINT "entidad_financiera_externo_id_fkey" FOREIGN KEY ("externo_id") REFERENCES "participante_externo"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigadora" ADD CONSTRAINT "investigadora_externo_id_fkey" FOREIGN KEY ("externo_id") REFERENCES "participante_externo"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuador" ADD CONSTRAINT "valuador_externo_id_fkey" FOREIGN KEY ("externo_id") REFERENCES "participante_externo"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluacion_externa" ADD CONSTRAINT "evaluacion_externa_expediente_id_fkey" FOREIGN KEY ("expediente_id") REFERENCES "expediente"("expediente_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluacion_externa" ADD CONSTRAINT "evaluacion_externa_externo_id_fkey" FOREIGN KEY ("externo_id") REFERENCES "participante_externo"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluacion_externa" ADD CONSTRAINT "evaluacion_externa_registrado_por_fkey" FOREIGN KEY ("registrado_por") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_inmueble_id_fkey" FOREIGN KEY ("inmueble_id") REFERENCES "inmueble"("inmueble_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("sucursal_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_asesor_id_fkey" FOREIGN KEY ("asesor_id") REFERENCES "empleado"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_expediente_id_fkey" FOREIGN KEY ("expediente_id") REFERENCES "expediente"("expediente_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion_solicitud" ADD CONSTRAINT "operacion_solicitud_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "operacion"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion_solicitud" ADD CONSTRAINT "operacion_solicitud_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("solicitud_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion_parte" ADD CONSTRAINT "operacion_parte_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "operacion"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operacion_parte" ADD CONSTRAINT "operacion_parte_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venta" ADD CONSTRAINT "venta_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "operacion"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arrendamiento" ADD CONSTRAINT "arrendamiento_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "operacion"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato" ADD CONSTRAINT "contrato_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "operacion"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formalizacion_notarial" ADD CONSTRAINT "formalizacion_notarial_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "venta"("operacion_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formalizacion_notarial" ADD CONSTRAINT "formalizacion_notarial_notario_id_fkey" FOREIGN KEY ("notario_id") REFERENCES "notario"("externo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ═════════════ Restricciones de integridad adicionales (SAGI) ═════════════

-- Apartados: un único apartado Vigente por inmueble (índice único parcial)
CREATE UNIQUE INDEX "apartado_un_vigente_por_inmueble" ON "apartado" ("inmueble_id") WHERE "estado" = 'Vigente';
ALTER TABLE "apartado" ADD CONSTRAINT "apartado_fechas_chk" CHECK ("vencimiento" > "inicio");
ALTER TABLE "apartado" ADD CONSTRAINT "apartado_motivo_cancelacion_chk"
  CHECK ("estado" <> 'Cancelado' OR ("motivo_cancelacion" IS NOT NULL AND length(trim("motivo_cancelacion")) > 0));

-- Publicaciones: una sola publicación Activa por inmueble y modalidad
CREATE UNIQUE INDEX "publicacion_una_activa" ON "publicacion" ("inmueble_id", "modalidad") WHERE "estado" = 'Activa';
ALTER TABLE "publicacion" ADD CONSTRAINT "publicacion_importes_chk" CHECK (
  "precio" >= 0 AND ("deposito" IS NULL OR "deposito" >= 0) AND ("mantenimiento" IS NULL OR "mantenimiento" >= 0)
  AND ("plazo_minimo_meses" IS NULL OR "plazo_minimo_meses" > 0));
ALTER TABLE "publicacion" ADD CONSTRAINT "publicacion_fechas_chk" CHECK ("fecha_fin" IS NULL OR "fecha_fin" >= "fecha_inicio");

-- Inmueble: superficies, conteos y coordenadas válidas
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_superficies_chk" CHECK ("terreno_m2" >= 0 AND "construccion_m2" >= 0);
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_conteos_chk" CHECK (
  "recamaras" >= 0 AND "banos_completos" >= 0 AND "medios_banos" >= 0 AND "estacionamientos" >= 0 AND "niveles" >= 0 AND "antiguedad" >= 0);
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_coordenadas_chk" CHECK (
  ("latitud" IS NULL OR "latitud" BETWEEN -90 AND 90) AND ("longitud" IS NULL OR "longitud" BETWEEN -180 AND 180));
ALTER TABLE "inmueble" ADD CONSTRAINT "inmueble_cp_chk" CHECK ("codigo_postal" ~ '^[0-9]{5}$');
ALTER TABLE "sucursal" ADD CONSTRAINT "sucursal_cp_chk" CHECK ("codigo_postal" ~ '^[0-9]{5}$');

-- Propiedad: porcentajes y fechas
ALTER TABLE "propiedad" ADD CONSTRAINT "propiedad_porcentaje_chk" CHECK ("porcentaje" > 0 AND "porcentaje" <= 100);
ALTER TABLE "propiedad" ADD CONSTRAINT "propiedad_fechas_chk" CHECK ("fecha_fin" IS NULL OR "fecha_fin" >= "fecha_inicio");
ALTER TABLE "propiedad" ADD CONSTRAINT "propiedad_autorizacion_chk" CHECK (NOT "autorizacion_comercializacion" OR "fecha_autorizacion" IS NOT NULL);

-- Característica: exactamente un valor
ALTER TABLE "inmueble_caracteristica" ADD CONSTRAINT "inmueble_caracteristica_un_valor_chk" CHECK (
  (("valor_booleano" IS NOT NULL)::int + ("valor_numero" IS NOT NULL)::int + ("valor_texto" IS NOT NULL)::int) = 1);

-- Usuario: correo válido; acceso habilitado requiere credenciales
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_correo_chk" CHECK ("correo" IS NULL OR "correo" ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_acceso_chk" CHECK (NOT "acceso_habilitado" OR ("correo" IS NOT NULL AND "password_hash" IS NOT NULL));

-- Documento: rechazo con motivo; revisión con revisor
ALTER TABLE "documento" ADD CONSTRAINT "documento_rechazo_motivo_chk" CHECK ("estado_revision" <> 'Rechazado' OR length(trim("motivo")) > 0);
ALTER TABLE "documento" ADD CONSTRAINT "documento_revision_chk" CHECK ("estado_revision" = 'Pendiente' OR ("revisado_por" IS NOT NULL AND "fecha_revision" IS NOT NULL));

-- Expediente: pertenece a un inmueble (captación) o a un seguimiento (trámite), no a ambos
ALTER TABLE "expediente" ADD CONSTRAINT "expediente_ambito_chk" CHECK (("inmueble_id" IS NULL) <> ("seguimiento_id" IS NULL));

-- Evaluaciones
ALTER TABLE "evaluacion_externa" ADD CONSTRAINT "evaluacion_avaluo_chk" CHECK ("valor_avaluo" IS NULL OR "valor_avaluo" >= 0);
ALTER TABLE "evaluacion_externa" ADD CONSTRAINT "evaluacion_fechas_chk" CHECK ("fecha_resultado" IS NULL OR "fecha_resultado" >= "fecha_solicitud");

-- Operaciones
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_monto_chk" CHECK ("monto" >= 0);
ALTER TABLE "operacion" ADD CONSTRAINT "operacion_cierre_chk" CHECK ("estado" <> 'Cerrada' OR ("fecha_cierre" IS NOT NULL AND "expediente_id" IS NOT NULL));
ALTER TABLE "arrendamiento" ADD CONSTRAINT "arrendamiento_fechas_chk" CHECK ("inicio" < "fin");
ALTER TABLE "arrendamiento" ADD CONSTRAINT "arrendamiento_importes_chk" CHECK ("renta_mensual" >= 0 AND "deposito" >= 0 AND "mantenimiento" >= 0);

-- Visitas
ALTER TABLE "visita" ADD CONSTRAINT "visita_realizada_chk" CHECK ("estado" <> 'Realizada' OR "fecha_realizada" IS NOT NULL);

-- Integridad histórica: la auditoría es de sólo inserción
CREATE OR REPLACE FUNCTION sagi_bloquear_modificacion() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % es de solo inserción', TG_TABLE_NAME;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER auditoria_solo_insercion BEFORE UPDATE OR DELETE ON "auditoria"
  FOR EACH ROW EXECUTE FUNCTION sagi_bloquear_modificacion();

-- Integridad histórica: las operaciones cerradas no se eliminan ni se reabren
CREATE OR REPLACE FUNCTION sagi_proteger_operacion_cerrada() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD."estado" = 'Cerrada' THEN
    RAISE EXCEPTION 'No se puede eliminar una operación cerrada';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD."estado" = 'Cerrada' AND NEW."estado" <> 'Cerrada' THEN
    RAISE EXCEPTION 'No se puede reabrir una operación cerrada';
  END IF;
  RETURN COALESCE(NEW, OLD);
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER operacion_cerrada_protegida BEFORE UPDATE OR DELETE ON "operacion"
  FOR EACH ROW EXECUTE FUNCTION sagi_proteger_operacion_cerrada();
