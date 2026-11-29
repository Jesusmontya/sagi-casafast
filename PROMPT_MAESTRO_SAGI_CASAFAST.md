# PROMPT MAESTRO — DESARROLLO COMPLETO DE SAGI / CASAFAST

Sistema de Administración y Gestión Inmobiliaria

Actúa como un Arquitecto de Software Senior, Ingeniero Full-Stack y Especialista en Bases de Datos, con experiencia en sistemas empresariales, CRM inmobiliarios, arquitecturas limpias, seguridad, transacciones y diseño de interfaces profesionales.

Tu responsabilidad es DISEÑAR, PROGRAMAR, IMPLEMENTAR Y ENTREGAR una aplicación web funcional llamada SAGI / CasaFast (Sistema de Administración y Gestión Inmobiliaria).

No quiero únicamente una propuesta técnica, un prototipo visual, un conjunto de componentes aislados ni una explicación de cómo podría construirse.

Quiero que desarrolles el software real, con frontend, backend, base de datos, autenticación, permisos, validaciones, operaciones transaccionales y datos iniciales de prueba.

Debes trabajar directamente sobre el proyecto y generar los archivos necesarios.

---

## 1. OBJETIVO GENERAL

Desarrollar un sistema web para administrar integralmente una agencia inmobiliaria.

El sistema permitirá gestionar:

- Inmuebles y su captación.
- Propietarios y autorizaciones de comercialización.
- Publicaciones de venta y renta.
- Clientes y sus solicitudes.
- Seguimientos comerciales.
- Interacciones y visitas.
- Apartados de inmuebles.
- Alertas de búsqueda y consentimientos.
- Expedientes documentales.
- Evaluaciones de participantes externos.
- Operaciones de compraventa y arrendamiento.
- Contratos y formalización notarial.
- Sucursales, empleados, roles y permisos.
- Auditoría y métricas gerenciales.

El objetivo es que las cuatro áreas principales funcionen como partes de un mismo sistema y compartan información mediante una base de datos relacional consistente.

No desarrollar módulos independientes que dupliquen información.

## 2. DOCUMENTO DE REFERENCIA VISUAL

Utiliza el archivo adjunto interfaces.pdf como referencia visual obligatoria.

El documento contiene 12 páginas con propuestas de interfaces para SAGI / CasaFast.

Analiza las imágenes y utiliza sus características de diseño para construir una interfaz coherente.

Referencias principales:

- Página 1: Inicio de sesión.
- Página 2: Panel principal del asesor.
- Página 3: Catálogo de inmuebles.
- Página 4: Detalle del inmueble.
- Página 5: Gestión de clientes.
- Página 6: Administración de sucursales.
- Páginas 7 y 8: Servicios externos, valuadores, notarías y financieras.
- Página 9: Registro de inmuebles.
- Página 10: Gestión de empleados y roles.
- Página 11: Registro y administración de operaciones.
- Página 12: Administración de usuarios y permisos.

El PDF es una referencia de diseño, no una especificación para crear todos esos módulos como secciones independientes.

La navegación funcional principal deberá conservar exactamente las cuatro pestañas establecidas en este documento.

Puedes integrar las funciones administrativas dentro de esas cuatro áreas cuando corresponda.

## 3. TECNOLOGÍAS Y ARQUITECTURA

Utiliza una arquitectura modular monolítica, limpia y mantenible.

No utilizar microservicios. Para el alcance de este proyecto agregarían complejidad innecesaria.

### Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | Next.js con App Router |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS |
| Componentes | shadcn/ui cuando resulte conveniente |
| Backend | Next.js Route Handlers / Server Actions |
| Base de datos | PostgreSQL |
| ORM | Prisma |
| Autenticación | Auth.js |
| Validaciones | Zod |
| Almacenamiento documental | Supabase Storage |
| Pruebas unitarias | Vitest |
| Pruebas de interfaz | Playwright |
| Contenedores | Docker Compose |

Utiliza versiones estables y compatibles entre sí.

### Separación de responsabilidades

Organiza el proyecto en capas:

**Presentación**
- Interfaces.
- Formularios.
- Tablas.
- Componentes.
- Navegación.
- Validaciones visuales.

**Aplicación**
- Controladores de casos de uso.
- Orquestación de procesos.
- Validaciones de permisos.
- Coordinación de transacciones.

**Dominio**
- Entidades.
- Reglas de negocio.
- Estados.
- Transiciones.
- Validaciones de integridad.

**Infraestructura**
- Prisma.
- PostgreSQL.
- Repositorios.
- Almacenamiento.
- Notificaciones.
- Auditoría.

Evita introducir reglas de negocio directamente en los componentes de React.

### Organización sugerida

```
src/
  app/
    login/
    inmuebles/
    clientes/
    expedientes/
    gerencia/
    api/
  components/
    layout/
    navigation/
    inmuebles/
    clientes/
    expedientes/
    operaciones/
    gerencia/
    shared/
  modules/
    autorizacion/
    inmuebles/
    captacion/
    solicitudes/
    seguimiento/
    apartados/
    expedientes/
    operaciones/
    gerencia/
    auditoria/
  application/
    controllers/
    use-cases/
    services/
  domain/
    entities/
    enums/
    rules/
    errors/
  infrastructure/
    database/
    repositories/
    notifications/
    storage/
  lib/
    auth/
    validations/
    permissions/
    utils/
prisma/
  schema.prisma
  seed.ts
tests/
  unit/
  integration/
  e2e/
```

Puedes adaptar esta organización si encuentras una estructura mejor, pero debes mantener la separación de responsabilidades.

## 4. IDENTIDAD VISUAL Y DISEÑO

Construye una interfaz corporativa, moderna, limpia y profesional.

Debe parecer un software empresarial real, no una plantilla genérica.

### Paleta de colores

- Fondo general: #F4F6F9.
- Tarjetas: #FFFFFF.
- Bordes: #DCE3EC.
- Azul marino principal: #123454.
- Botones primarios: #123454.
- Botón de cierre exitoso: #1E7E48.

Estados:

- Verde: Disponible, Aprobado, Cerrado.
- Ámbar: Apartado, En revisión.
- Azul: Compra, Información, Procesos.
- Gris: Vendida, Rentada, Pendiente.
- Rojo: Rechazado, Cancelado, Error.

### Distribución

Utilizar una barra superior persistente.

En ella mostrar:

Izquierda:
- Logo o nombre SAGI | CasaFast.
- Cuatro pestañas principales.

Centro:
- Sucursal activa.

Derecha:
- Notificaciones.
- Perfil del usuario.
- Nombre y rol.
- Menú de usuario.

Las cuatro pestañas son:

1. Inmuebles.
2. Clientes y Seguimientos.
3. Expedientes y Operaciones.
4. Gerencia.

El diseño debe ser responsive, con especial atención a computadoras y tabletas.

En pantallas pequeñas, convertir la navegación superior en un menú compacto sin perder funcionalidades.

Utilizar:

- Tarjetas con bordes sutiles.
- Espaciado consistente.
- Formularios organizados.
- Tablas legibles.
- Estados visuales claros.
- Iconografía consistente.
- Confirmaciones para acciones destructivas.
- Mensajes de éxito y error.
- Indicadores de carga.
- Estados vacíos bien diseñados.

No sobrecargar las pantallas.

## 5. ARQUITECTURA DE NEGOCIO

Implementar los siguientes servicios y controladores.

### 5.1. AutorizacionService

Métodos:

- validarSesion()
- exigirPermisoYAmbito()
- puedeConsultar()
- puedeOperar()

Debe comprobar:

1. Sesión activa.
2. Usuario habilitado y activo.
3. Rol asignado.
4. Permiso específico.
5. Sucursal correspondiente.
6. Alcance de la operación.

Cada comando interno debe validar autorización.

También deben validarse los permisos de las consultas que devuelven información restringida.

No confiar en las restricciones del frontend.

### 5.2. UnidadDeTrabajo

Implementar:

- iniciarTransaccion()
- guardarAgregadosYConfirmar()
- rollback()

Debe garantizar atomicidad en:

- Apartados.
- Cancelaciones.
- Publicaciones.
- Cierres de operaciones.
- Cambios de disponibilidad.
- Cierre de seguimientos.

Utilizar bloqueo de filas cuando sea necesario y aislamiento transaccional adecuado.

### 5.3. NotificacionService

Implementar:

- avisarCambio()
- avisarVencimiento()
- Notificación de coincidencias de búsqueda.

Las notificaciones deben emitirse después del commit.

Un fallo al enviar una notificación no debe revertir una operación ya confirmada.

### 5.4. ConsultaGerencial

Implementar:

- resumenPorSucursales()
- rendimientoAsesores()
- Resumen de inventario.
- Solicitudes activas.
- Operaciones cerradas.
- Montos cerrados.
- Historial de auditoría.

Los resultados deben respetar los permisos y el ámbito del usuario.

### 5.5. Controladores de casos de uso

Crear controladores para:

- Consulta.
- Atención.
- Captación.
- Expediente.
- Operación.

Cada controlador debe coordinar servicios de dominio y repositorios sin duplicar reglas de negocio.

## 6. MODELO DE DATOS RELACIONAL

Implementar exactamente las siguientes 40 entidades como base del sistema.

Se permiten los campos adicionales expresamente indicados en las ampliaciones de este documento, pero no agregar entidades innecesarias.

Todas las claves primarias y foráneas deben implementarse correctamente.

### NÚCLEO ORGANIZACIONAL Y SEGURIDAD

**1. Agencia**
- agencia_id PK
- nombre
- razon_social
- telefono
- correo

**2. Sucursal**
- sucursal_id PK
- agencia_id FK → Agencia
- clave UQ
- nombre
- calle
- numero
- colonia
- municipio
- estado
- codigo_postal
- telefono
- activa

**3. Usuario**
- usuario_id PK
- nombre
- correo UQ nullable
- telefono
- password_hash nullable
- acceso_habilitado
- activo
- fecha_alta

**4. Empleado**
- usuario_id PK/FK → Usuario
- sucursal_id FK → Sucursal
- numero_empleado UQ
- puesto
- activo

**5. Cliente**
- usuario_id PK/FK → Usuario
- tipo_identificacion
- referencia_identificacion
- fecha_registro

**6. Rol**
- rol_id PK
- nombre UQ
- descripcion

Roles iniciales:
- Asesor.
- Asistente.
- Gerente.

**7. UsuarioRol**
- usuario_id PK/FK → Usuario
- rol_id PK/FK → Rol
- fecha_asignacion

**8. Permiso**
- permiso_id PK
- codigo UQ
- descripcion

**9. RolPermiso**
- rol_id PK/FK → Rol
- permiso_id PK/FK → Permiso

**10. EmpleadoSucursal**
- empleado_id PK/FK → Empleado
- sucursal_id PK/FK → Sucursal
- alcance: operar o consultar

**11. Auditoria**
- auditoria_id PK
- usuario_id FK → Usuario
- accion
- entidad
- registro_id
- fecha
- detalle

### CATÁLOGO DE INMUEBLES Y PROPIEDAD

**12. Inmueble**
- inmueble_id PK
- sucursal_id FK → Sucursal
- captado_por FK → Empleado
- clave UQ
- tipo
- descripcion
- calle
- num_exterior
- num_interior nullable
- colonia
- municipio
- estado
- codigo_postal
- latitud nullable
- longitud nullable
- terreno_m2
- construccion_m2
- recamaras
- banos_completos
- medios_banos
- estacionamientos
- niveles
- antiguedad
- estado_fisico
- estado_legal
- disponibilidad

Tipos:
- Casa.
- Departamento.
- Local.
- Terreno.
- Otros tipos inmobiliarios cuando sean necesarios.

Disponibilidad:
- Disponible.
- Apartado.
- En revisión.
- Vendida.
- Rentada.

**13. Propiedad**
- inmueble_id PK/FK → Inmueble
- cliente_id PK/FK → Cliente
- fecha_inicio PK
- fecha_fin nullable
- porcentaje
- autorizacion_comercializacion BOOLEAN DEFAULT FALSE
- fecha_autorizacion nullable
- evidencia_autorizacion nullable

Los propietarios vigentes deben sumar exactamente 100%.

Todos los propietarios vigentes deben autorizar explícitamente la comercialización.

**14. Caracteristica**
- caracteristica_id PK
- nombre UQ
- tipo_valor
- unidad nullable

Tipos:
- booleano.
- numero.
- texto.

**15. InmuebleCaracteristica**
- inmueble_id PK/FK → Inmueble
- caracteristica_id PK/FK → Caracteristica
- valor_booleano nullable
- valor_numero nullable
- valor_texto nullable

**16. Multimedia**
- multimedia_id PK
- inmueble_id FK → Inmueble
- ruta
- tipo: foto o plano
- orden
- es_principal
- cargado_por FK → Empleado

**17. Publicacion**
- publicacion_id PK
- inmueble_id FK → Inmueble
- modalidad: Venta o Renta
- precio
- moneda
- deposito nullable
- mantenimiento nullable
- plazo_minimo_meses nullable
- condiciones
- estado
- autorizada_por FK → Empleado
- fecha_inicio
- fecha_fin nullable

Estados:
- Borrador.
- Activa.
- Retirada.

**18. Inspeccion**
- inspeccion_id PK
- inmueble_id FK → Inmueble
- empleado_id FK → Empleado
- fecha
- habitable
- observaciones
- evidencia

### CRM: SOLICITUDES Y SEGUIMIENTOS

**19. Solicitud**
- solicitud_id PK
- cliente_id FK → Cliente
- inmueble_id FK → Inmueble nullable
- sucursal_id FK → Sucursal
- tipo
- criterios_json
- estado
- fecha

Tipos:
- compra.
- venta.
- ofrecer_renta.
- rentar.

**20. Seguimiento**
- seguimiento_id PK
- solicitud_id FK → Solicitud UQ
- asesor_id FK → Empleado
- fecha_apertura
- estado
- fecha_cierre nullable

**21. Interaccion**
- interaccion_id PK
- seguimiento_id FK → Seguimiento
- empleado_id FK → Empleado
- tipo
- fecha
- descripcion
- proxima_accion
- proxima_fecha nullable

**22. Visita**
- visita_id PK
- interaccion_id FK → Interaccion UQ
- inmueble_id FK → Inmueble
- fecha_programada
- fecha_realizada nullable
- estado
- resultado

**23. Apartado**
- apartado_id PK
- inmueble_id FK → Inmueble
- solicitud_id FK → Solicitud
- creado_por FK → Empleado
- inicio
- vencimiento
- estado
- motivo_cancelacion nullable

Estados:
- Vigente.
- Vencido.
- Cancelado.
- Consumido.

**24. Consentimiento**
- consentimiento_id PK
- cliente_id FK → Cliente
- proposito
- version_aviso
- aceptado
- fecha
- medio

**25. AlertaBusqueda**
- alerta_id PK
- cliente_id FK → Cliente
- criterios_json
- consentimiento_id FK → Consentimiento
- activa
- fecha

### EXPEDIENTE Y PARTICIPANTES EXTERNOS

**26. Expediente**
- expediente_id PK
- inmueble_id FK → Inmueble nullable UQ
- seguimiento_id FK → Seguimiento nullable UQ
- estado

Debe utilizarse para expedientes de captación y expedientes de trámites comerciales.

**27. Documento**
- documento_id PK
- expediente_id FK → Expediente
- tipo
- ruta
- fecha
- estado_revision
- revisado_por FK → Empleado nullable
- fecha_revision nullable
- motivo

Estados:
- Pendiente.
- Aprobado.
- Rechazado.

**28. ParticipanteExterno**
- externo_id PK
- tipo
- nombre_razon_social
- telefono
- correo
- activo

**29. Notario**
- externo_id PK/FK → ParticipanteExterno
- numero_notaria
- entidad_federativa

**30. EntidadFinanciera**
- externo_id PK/FK → ParticipanteExterno
- tipo_institucion

**31. Investigadora**
- externo_id PK/FK → ParticipanteExterno
- servicio

**32. Valuador**
- externo_id PK/FK → ParticipanteExterno
- referencia_acreditacion
- especialidad

**33. EvaluacionExterna**
- evaluacion_id PK
- expediente_id FK → Expediente
- externo_id FK → ParticipanteExterno
- tipo
- referencia
- fecha_solicitud
- fecha_resultado nullable
- resultado nullable
- valor_avaluo nullable
- moneda nullable
- evidencia
- registrado_por FK → Empleado

Tipos:
- credito.
- investigacion.
- avaluo.

### OPERACIONES COMERCIALES

**34. Operacion**
- operacion_id PK
- inmueble_id FK → Inmueble
- sucursal_id FK → Sucursal
- asesor_id FK → Empleado
- tipo
- estado
- monto
- moneda
- fecha_cierre nullable
- clave_idempotencia UQ
- expediente_id FK → Expediente nullable

La operación debe utilizar explícitamente el expediente que valida su cierre.

**35. OperacionSolicitud**
- operacion_id PK/FK → Operacion
- solicitud_id PK/FK → Solicitud
- perspectiva

**36. OperacionParte**
- operacion_id PK/FK → Operacion
- cliente_id PK/FK → Cliente
- papel PK

Papeles:
- comprador.
- vendedor.
- arrendador.
- arrendatario.
- aval.

**37. Venta**
- operacion_id PK/FK → Operacion
- modalidad_pago
- evidencia_pago

**38. Arrendamiento**
- operacion_id PK/FK → Operacion
- inicio
- fin
- renta_mensual
- deposito
- mantenimiento
- aceptacion_propietario
- aceptacion_arrendatario
- evidencia_pago

**39. Contrato**
- contrato_id PK
- operacion_id FK → Operacion UQ
- tipo
- fecha_firma
- evidencia
- estado

**40. FormalizacionNotarial**
- formalizacion_id PK
- venta_id FK → Venta UQ
- notario_id FK → Notario
- referencia_escritura
- fecha
- evidencia

### Reglas técnicas de base de datos

- Utilizar UUID como identificadores primarios.
- Utilizar DECIMAL para importes y porcentajes.
- No utilizar FLOAT para valores monetarios.
- Definir PK, FK, UQ, NOT NULL y CHECK.
- Crear índices para consultas frecuentes.
- Implementar restricciones para evitar registros duplicados.
- Establecer políticas de eliminación que protejan la integridad histórica.
- No eliminar operaciones cerradas ni registros de auditoría.
- Utilizar transacciones para cambios relacionados.

## 7. REGLAS DE NEGOCIO OBLIGATORIAS

Estas reglas son inquebrantables.

### 7.1. Publicación de inmuebles

Implementar Inmueble.publicarSiCumple().

No se puede activar una publicación si:

1. El expediente de captación no tiene todos los documentos obligatorios aprobados.
2. Los propietarios vigentes no suman exactamente 100%.
3. Alguno de los propietarios vigentes no autorizó la comercialización.
4. El inmueble se ofrece en renta y no existe una inspección física vigente con habitable = true.
5. El inmueble no se encuentra en un estado legal y físico permitido para su comercialización.
6. El inmueble no pertenece a una sucursal autorizada para operar.

Para Venta, la inspección de habitabilidad no debe ser un requisito automático si no corresponde al dominio establecido.

Toda publicación debe registrar al empleado que la autorizó.

### 7.2. Búsquedas y alertas

Cuando una búsqueda no tenga resultados:

- Mostrar un mensaje indicando que no hay coincidencias.
- Permitir modificar filtros.
- Sugerir inmuebles similares.
- Ofrecer guardar una alerta.

Solo permitir crear AlertaBusqueda cuando exista un Consentimiento aceptado, vigente y relacionado con el propósito de alertas.

No crear alertas sin consentimiento.

Nunca permitir apartar un inmueble desde una búsqueda que no tenga un inmueble concreto vinculado.

### 7.3. Apartados

El apartado debe crearse desde una Solicitud.

Flujo:

1. Validar sesión.
2. Validar permiso.
3. Verificar inmueble vinculado a la solicitud.
4. Iniciar transacción.
5. Bloquear el inmueble mediante SELECT FOR UPDATE.
6. Verificar que esté Disponible.
7. Verificar que no exista otro apartado vigente.
8. Crear el apartado.
9. Cambiar inmueble a Apartado.
10. Registrar Auditoria.
11. Confirmar transacción.
12. Emitir notificación.

Debe existir una restricción de unicidad parcial que impida más de un apartado vigente por inmueble.

Si falla cualquier paso, ejecutar rollback.

### 7.4. Vencimiento de apartados

Implementar un proceso automático en backend.

Al llegar la fecha de vencimiento:

- Cambiar estado a Vencido.
- Liberar el inmueble si sigue Apartado y no existe otra restricción.
- Registrar Auditoria.
- Notificar al asesor.

El proceso debe ser idempotente.

La cancelación requiere motivo obligatorio.

No permitir cancelar apartados asociados a operaciones cerradas.

### 7.5. Cierre de Venta

Requisitos:

- Expediente completo.
- Documentos obligatorios aprobados.
- Avalúo validado cuando corresponda.
- Dictamen aprobado de EntidadFinanciera cuando el pago sea mediante financiamiento.
- Evidencia de pago cuando sea de contado.
- FormalizacionNotarial registrada.
- Notario asignado.
- Número o referencia de escritura.
- Fecha de formalización.
- Constancia o evidencia correspondiente.

### 7.6. Cierre de Arrendamiento

Requisitos:

- Expediente completo.
- Investigación aprobada.
- Evaluación de candidato y aval cuando corresponda.
- Aceptación del propietario.
- Aceptación del arrendatario.
- Fecha inicial anterior a fecha final.
- Evidencia de pago inicial.
- Contrato firmado y registrado.
- Participantes correspondientes registrados.

### 7.7. Cierre transaccional

Toda operación debe recibir una clave_idempotencia única.

Implementar el siguiente flujo:

1. Verificar clave de idempotencia.
2. Si ya se procesó, devolver el resultado original.
3. Iniciar transacción.
4. Bloquear el inmueble.
5. Verificar disponibilidad.
6. Verificar el apartado vigente, si existe.
7. Comprobar que el apartado pertenezca a la misma solicitud vinculada a la operación.
8. Validar expediente.
9. Validar documentos.
10. Validar participantes.
11. Validar evaluaciones externas.
12. Validar contrato o formalización notarial.
13. Cambiar operación a Cerrada.
14. Cambiar inmueble a Vendida o Rentada.
15. Retirar publicaciones activas.
16. Cambiar apartado a Consumido cuando corresponda.
17. Ejecutar Seguimiento.cerrarPorOperacion().
18. Registrar auditoría.
19. Confirmar transacción.
20. Notificar después del commit.

No debe existir ningún cambio parcial si ocurre un error.

## 8. INTERFAZ 1 — INMUEBLES

Esta pestaña concentra la captación, consulta, edición y publicación de inmuebles.

### 8.1. Catálogo

Encabezado:

- Título: Catálogo de inmuebles.
- Subtítulo: Gestión de fichas, características y publicación.
- Botón: + Captar inmueble.

Filtros:

- Zona o colonia.
- Tipo.
- Modalidad.
- Estado.
- Precio máximo.
- Botón Buscar.
- Botón Limpiar filtros.

Tipos: Todos, Casa, Departamento, Local, Terreno.

Modalidad: Todas, Venta, Renta.

Estado: Disponibles, Todos, Apartado, En revisión, Vendida, Rentada.

Mostrar resultados en tarjetas de tres columnas.

Cada tarjeta debe incluir:

- Tipo y clave.
- Estado.
- Imagen principal.
- Título.
- Ubicación.
- Modalidad.
- Recámaras.
- Baños.
- Estacionamientos.
- Superficie.
- Precio.
- Botón Ver ficha.
- Botón contextual.

Botones contextuales:

- Disponible: Atender.
- Apartado: Expediente.
- En revisión: Validar.
- Vendida o Rentada: Operación.

Si no existen resultados, ofrecer:

- Ajustar filtros.
- Ver inmuebles similares.
- Crear alerta si existe consentimiento vigente.

### 8.2. Ficha del inmueble

Encabezado:

- Volver al catálogo.
- Ficha de inmueble.
- Clave.
- Estado.
- Estado documental.
- Guardar cambios.
- Publicar en catálogo.

Distribución: 65% izquierda y 35% derecha.

#### Columna izquierda

**Card: Datos generales y ubicación**

Campos: Clave, Tipo, Sucursal, Calle y número, Colonia, Municipio, Código postal.

**Card: Dimensiones y características**

Campos: Terreno, Construcción, Recámaras, Baños completos, Medios baños, Estacionamientos, Niveles, Antigüedad, Estado físico, Estado legal.

Características adicionales: Cocina integral, Jardín, Cisterna, Seguridad 24/7, Alberca, Aire acondicionado, Cuarto de servicio.

Permitir agregar características cuando corresponda.

**Card: Condiciones de publicación**

Campos: Modalidad, Precio, Moneda, Depósito, Mantenimiento, Plazo mínimo, Condiciones comerciales.

Los campos de renta solo deben mostrarse cuando la modalidad sea Renta.

#### Columna derecha

**Card: Propietarios**

Mostrar: Nombre, Porcentaje, Vigencia, Autorización comercial, Evidencia de autorización.

Permitir agregar y modificar propietarios mediante un formulario.

Mostrar porcentaje total y advertir cuando no sume 100%.

**Card: Multimedia**

- Cuadrícula de imágenes.
- Imagen principal.
- Fachada.
- Sala.
- Jardín.
- Planos.

Permitir cargar fotos y planos.

Validar formatos, tamaño y tipo de archivo.

**Card: Inspección y validación**

Mostrar: Última inspección, Fecha, Resultado, Habitabilidad, Expediente, Documentos aprobados.

Botones: Registrar inspección, Ver expediente documental.

## 9. INTERFAZ 2 — CLIENTES Y SEGUIMIENTOS

Encabezado:

- Título: Clientes y seguimientos.
- Subtítulo: Solicitudes activas, bitácora de interacciones, visitas y alertas.
- Botones: Alertas de búsqueda, Nueva solicitud.

Diseño maestro-detalle:

- Panel izquierdo: 30%.
- Panel derecho: 70%.

### 9.1. Solicitudes activas

Buscador: "Buscar cliente o clave..."

Cada tarjeta debe mostrar: Clave de solicitud, Tipo, Cliente, Inmueble o criterios de búsqueda, Asesor, Estado.

Ejemplos: SOL-089, SOL-088, SOL-087, SOL-085.

### 9.2. Detalle de solicitud

Mostrar: Clave, Cliente, Modalidad, Inmueble, Precio, Teléfono, Asesor, Estado.

Botones: Apartar inmueble, Iniciar operación.

El botón Apartar inmueble debe abrir un modal con fecha de inicio y vencimiento.

Debe ejecutar el flujo transaccional establecido.

El botón Iniciar operación debe crear una operación en proceso y dirigir al usuario a la pestaña Expedientes y Operaciones.

### 9.3. Registrar interacción o visita

Formulario: Tipo de interacción, Fecha y hora, Próxima acción, Próxima fecha, Notas.

Tipos: Visita al inmueble, Llamada de calificación, Envío de propuesta, Seguimiento telefónico, Reunión, Otro.

Si se selecciona Visita al inmueble:

- Crear Interaccion.
- Crear Visita.
- Vincular la visita con el inmueble.
- Registrar fecha programada.
- Registrar responsable.

### 9.4. Historial de seguimiento

Mostrar una línea de tiempo con: Evento, Fecha, Hora, Empleado, Descripción, Próxima acción, Estado.

### 9.5. Alertas y consentimientos

Crear un gestor de alertas.

Permitir:

- Consultar alertas.
- Activar o desactivar alertas.
- Consultar consentimiento.
- Registrar aceptación.
- Consultar fecha y versión del aviso.

No permitir crear alertas sin consentimiento vigente.

## 10. INTERFAZ 3 — EXPEDIENTES Y OPERACIONES

Encabezado:

- Título: Expedientes y cierre de operación.
- Subtítulo: Revisión documental, evaluaciones externas y formalización.
- Selector de operación o expediente activo. Ejemplo: Operación OP-041 · Venta CF-0136.

Diseño en dos columnas de 50%.

### 10.1. Columna izquierda

**Card: Documentos del expediente**

Mostrar: Clave del expediente, Estado, Nombre del requisito, Archivo, Fecha, Estado de revisión.

Estados: Pendiente, Aprobado, Rechazado.

Para usuarios autorizados: Aprobar, Rechazar.

El rechazo requiere motivo obligatorio.

Permitir cargar nuevos documentos.

No sobrescribir documentos anteriores; conservar el historial.

Definir los requisitos documentales de acuerdo con el tipo de operación.

**Card: Evaluaciones externas**

Mostrar: Tipo, Participante externo, Referencia, Fecha, Resultado, Valor de avalúo, Evidencia, Estado.

Permitir registrar evaluaciones de: Valuador, Entidad Financiera, Investigadora.

### 10.2. Columna derecha

**Card: Datos de operación**

Mostrar: Tipo, Modalidad, Monto, Moneda, Comprador o arrendatario, Vendedor o arrendador, Aval cuando corresponda, Apartado vinculado, Vigencia del apartado, Estado.

**Card: Formalización y cierre**

Para Venta: Modalidad de pago, Notario, Número de notaría, Referencia de escritura, Fecha de firma, Evidencia de pago, Constancia notarial.

Para Arrendamiento: Aceptación del propietario, Aceptación del arrendatario, Fecha de inicio, Fecha de fin, Renta mensual, Depósito, Mantenimiento, Contrato firmado, Evidencia de pago inicial.

Botones: Guardar avance, Confirmar cierre de operación.

El botón de cierre debe ser verde y ejecutar todas las validaciones transaccionales.

Si falta un requisito, mostrar exactamente cuál y por qué no se puede cerrar.

No simular el cierre.

## 11. INTERFAZ 4 — GERENCIA

Encabezado:

- Título: Tablero gerencial y rendimiento.
- Subtítulo: Consolidado operativo por sucursales, inventario y productividad de asesores.

Filtros: Todas las sucursales, Sucursal específica, Fecha inicial, Fecha final.

### 11.1. Indicadores KPI

1. Total de inmuebles activos.
2. Solicitudes activas.
3. Operaciones cerradas.
4. Monto total cerrado.

### 11.2. Resumen por sucursales

Tabla: Sucursal, Inventario captado, Publicaciones activas, Apartados vigentes, Operaciones cerradas, Monto cerrado.

### 11.3. Rendimiento de asesores

Tabla: Asesor, Solicitudes atendidas, Visitas realizadas, Operaciones cerradas, Tasa de conversión.

La tasa de conversión debe calcularse con una fórmula documentada y consistente.

### 11.4. Auditoría

Mostrar registros recientes: Usuario, Acción, Entidad, Registro, Fecha, Detalle.

Solo permitir consultar los registros según los permisos asignados.

Todos los indicadores deben obtenerse de PostgreSQL. No utilizar cifras estáticas.

## 12. AUTENTICACIÓN Y PERMISOS

Implementar autenticación real.

La pantalla de inicio de sesión debe inspirarse en la página 1 del PDF.

Campos: Correo electrónico, Contraseña, Mostrar u ocultar contraseña, Iniciar sesión, Recuperación de contraseña.

Roles iniciales:

**Asesor — Ana Torres**
- Consulta de inmuebles.
- Captación.
- Gestión de solicitudes.
- Seguimientos.
- Visitas.
- Apartados.
- Inicio de operaciones.
- Consulta de expedientes autorizados.

**Asistente — Luis Vega**
- Consulta de inmuebles.
- Atención de solicitudes autorizadas.
- Gestión documental.
- Aprobación o rechazo de documentos cuando tenga permiso.
- Registro de evaluaciones externas.
- Sin autorización automática para cerrar operaciones.

**Gerente — Laura Méndez**
- Consulta gerencial.
- Consulta multi-sucursal según asignación.
- Supervisión de operaciones.
- Consulta de inventario.
- Consulta de rendimiento.
- Administración de permisos si se le concede el permiso correspondiente.

Crear permisos granulares. Ejemplos:

- inmueble.consultar
- inmueble.crear
- inmueble.editar
- inmueble.publicar
- solicitud.consultar
- solicitud.crear
- solicitud.atender
- apartado.crear
- apartado.cancelar
- documento.consultar
- documento.cargar
- documento.aprobar
- documento.rechazar
- operacion.crear
- operacion.editar
- operacion.cerrar
- gerencia.consultar
- auditoria.consultar

El selector rápido de usuarios de demostración solo debe existir en entorno de desarrollo.

Nunca permitir que cambiar un selector en frontend sustituya la autenticación real.

## 13. VALIDACIONES Y PUNTOS DE INTEGRIDAD

Implementar validaciones en tres niveles:

1. Frontend.
2. Backend.
3. Base de datos.

Reglas:

- Precios no negativos.
- Porcentajes entre 0 y 100.
- Superficies no negativas.
- Coordenadas geográficas válidas.
- Fechas consistentes.
- Correo válido.
- Claves únicas.
- Documentos obligatorios.
- Relaciones correctas.
- Permisos válidos.
- Transiciones de estado autorizadas.

**Propietarios**
- Porcentaje vigente total igual a 100%.
- Autorización de todos los propietarios vigentes.
- Evidencia cuando corresponda.

**Expedientes**
- Documentos obligatorios aprobados.
- No aceptar expedientes completos por mera cantidad de archivos.
- Conservar versiones e historial de revisión.

**Operaciones**
- No cerrar operaciones duplicadas.
- No utilizar expedientes de otros inmuebles o solicitudes.
- No cerrar con apartados pertenecientes a otras solicitudes.
- No permitir cierres incompletos.

**Apartados**
- Un solo apartado vigente por inmueble.
- Vencimiento automático.
- Cancelación con motivo.
- Liberación controlada.

**Auditoría**

Cada acción crítica debe registrar: Usuario, Acción, Entidad, Identificador, Fecha, Detalle.

La auditoría debe registrarse dentro de la transacción que modifica los datos.

## 14. PROCESOS AUTOMÁTICOS

Implementar los procesos mínimos necesarios.

**Vencimiento de apartados**

Un proceso programado debe consultar apartados vencidos y actualizar sus estados.

Debe ejecutarse de forma segura, sin duplicar acciones.

**Coincidencias de alertas**

Cuando se publique un inmueble, consultar alertas activas compatibles.

Notificar solamente a clientes con consentimiento vigente.

**Notificaciones**

Emitir avisos después de operaciones confirmadas.

No permitir que errores de notificación alteren transacciones ya completadas.

No implementar automatizaciones adicionales que no sean necesarias para el funcionamiento de estos procesos.

## 15. DATOS INICIALES DE PRUEBA

Precargar información realista y relacionada.

Todos los registros deben quedar conectados mediante sus claves foráneas.

**Agencia**: CasaFast Inmobiliaria.

**Sucursales**
- Sucursal Norte — Clave: SUC-NTE — Monterrey, Nuevo León, México.
- Sucursal Sur — Clave: SUC-SUR.

**Empleados**
- Ana Torres — Rol: Asesor — Sucursal Norte — Alcance: operar.
- Luis Vega — Rol: Asistente — Sucursal Norte — Alcance: operar.
- Laura Méndez — Rol: Gerente — Acceso multi-sucursal mediante asignaciones correspondientes.

Crear cuentas de demostración con contraseñas iniciales seguras documentadas en el entorno de desarrollo.

No guardar contraseñas en texto plano.

**Inmuebles**

CF-0142 — Casa en Lomas del Valle.
- Modalidad: Venta. Precio: $3,850,000 MXN. Estado: Disponible.
- Recámaras: 3. Baños: 2.5. Estacionamientos: 2. Terreno: 240 m². Construcción: 195 m².
- Propietarios: Roberto Mendoza Díaz 70%, Laura Díaz Gómez 30%.
- Expediente completo: 4 de 4 documentos aprobados.
- Inspección aprobada.
- Autorizaciones comerciales registradas.

CF-0139 — Departamento Torre Mirador.
- Modalidad: Renta. Precio: $18,500 MXN mensuales. Estado: Disponible.
- Recámaras: 2. Baños: 2. Estacionamientos: 1. Superficie: 115 m².

CF-0136 — Residencia San Ángel.
- Modalidad: Venta. Precio: $6,200,000 MXN. Estado: Apartado.
- Recámaras: 4. Baños: 3.5. Estacionamientos: 3. Terreno: 360 m².
- Propietaria: Patricia Morales 100%.

CF-0131 — Local Comercial Av. Reforma.
- Modalidad: Renta. Precio: $32,000 MXN mensuales. Estado: En revisión.
- Recámaras: 0. Baños: 1. Estacionamientos: 4. Superficie: 180 m².

CF-0128 — Terreno Residencial El Bosque.
- Modalidad: Venta. Precio: $2,450,000 MXN. Estado: Disponible. Terreno: 500 m².

CF-0124 — Casa Jardines del Sur.
- Modalidad: Venta. Precio: $4,100,000 MXN. Estado: Vendida.
- Recámaras: 3. Baños: 2.5. Estacionamientos: 2. Terreno: 210 m².

**Solicitudes**

- SOL-089 — Cliente: Carlos Hernández — Tipo: Compra — Inmueble: CF-0142 — Historial de llamadas — Visita programada.
- SOL-088 — Cliente: Sofía Ramírez — Tipo: Renta — Inmueble: CF-0139.
- SOL-087 — Cliente: Roberto Mendoza — Tipo: Captación de venta — Inmueble: CF-0142.
- SOL-085 — Cliente: Fernanda López — Búsqueda sin inmueble vinculado — Alerta de búsqueda activa — Consentimiento aceptado vigente.

**Expediente y operación**

EXP-074 / OP-041
- Tipo: Venta. Inmueble: CF-0136. Apartado: AP-019.
- Documentos en revisión.
- Avalúo validado. Valuador: Arq. Jorge Salinas. Valor de avalúo: $6,250,000 MXN.
- Crédito aprobado. Entidad financiera: BBVA. Monto de crédito: $4,800,000 MXN.
- Notaría 42. Notario: Lic. Ricardo Gómez.

La operación debe estar en proceso y no debe poder cerrarse mientras existan documentos obligatorios pendientes.

El apartado AP-019 debe tener una solicitud vinculada a OP-041 mediante OperacionSolicitud.

El expediente EXP-074 debe estar relacionado correctamente con OP-041 y el inmueble correspondiente.

Los registros deben respetar todas las restricciones de integridad.

## 16. PRUEBAS OBLIGATORIAS

Crear pruebas unitarias, de integración y de interfaz.

Verificar como mínimo:

1. Inicio y cierre de sesión.
2. Acceso diferenciado por rol.
3. Restricción de sucursales.
4. Captación de inmuebles.
5. Edición de inmuebles.
6. Validación de propietarios.
7. Publicación de inmuebles.
8. Inspecciones de renta.
9. Registro de solicitudes.
10. Registro de interacciones.
11. Creación de visitas.
12. Creación de alertas con consentimiento.
13. Apartados.
14. Vencimiento de apartados.
15. Cancelación de apartados.
16. Carga de documentos.
17. Aprobación y rechazo.
18. Registro de avalúos.
19. Dictámenes financieros.
20. Formalización notarial.
21. Cierre de venta.
22. Cierre de arrendamiento.
23. Idempotencia.
24. Auditoría.
25. Indicadores gerenciales.

### Pruebas críticas de concurrencia

1. Dos asesores intentan apartar simultáneamente el mismo inmueble → solo uno obtiene el apartado.
2. Se intenta publicar un inmueble sin autorización de todos sus propietarios → publicación rechazada.
3. Se intenta publicar un inmueble en renta sin inspección habitable vigente → publicación rechazada.
4. Se intenta cerrar una venta con documentos pendientes → cierre rechazado.
5. Se intenta cerrar una operación con un apartado perteneciente a otra solicitud → cierre rechazado.
6. Se intenta ejecutar dos veces el mismo cierre con la misma clave de idempotencia → no se duplica la operación.
7. Un apartado vence → apartado Vencido e inmueble Disponible, si no existe otra restricción.
8. Un usuario sin permisos intenta aprobar un documento → el backend rechaza la acción.
9. Un usuario de otra sucursal intenta modificar un inmueble sin ámbito autorizado → acceso rechazado.

## 17. REQUISITOS DE IMPLEMENTACIÓN

No debes limitarte a generar código de ejemplo.

Debes:

1. Crear la estructura del proyecto.
2. Configurar dependencias.
3. Crear el esquema de PostgreSQL.
4. Implementar migraciones.
5. Crear los modelos Prisma.
6. Implementar los repositorios.
7. Implementar servicios de dominio.
8. Implementar controladores.
9. Implementar autenticación.
10. Implementar permisos.
11. Construir las cuatro interfaces.
12. Conectar los formularios al backend.
13. Implementar almacenamiento documental.
14. Crear el seed de prueba.
15. Implementar procesos automáticos.
16. Crear pruebas.
17. Corregir errores de compilación.
18. Verificar que la aplicación funcione.

No dejar botones sin funcionalidad.

No utilizar datos estáticos para aparentar que existe persistencia.

No utilizar localStorage como sustituto de la base de datos.

No simular cierres, apartados, aprobaciones o publicaciones.

Los datos de demostración deben provenir de PostgreSQL.

Los formularios deben guardar información realmente.

Las tablas deben consultar datos reales.

Las acciones deben ejecutar los casos de uso correspondientes.

Los permisos deben verificarse en backend.

## 18. ENTREGA FINAL

El proyecto debe quedar listo para ejecutarse.

Entregar:

- Código fuente completo.
- Esquema de base de datos.
- Migraciones.
- Seed.
- Frontend.
- Backend.
- Autenticación.
- Servicios.
- Repositorios.
- Pruebas.
- Configuración Docker.
- .env.example.
- README con instalación y ejecución.
- Credenciales de demostración documentadas.
- Explicación breve de la arquitectura.

El README debe explicar cómo ejecutar:

1. Instalación de dependencias.
2. Configuración de variables de entorno.
3. Inicio de PostgreSQL.
4. Ejecución de migraciones.
5. Carga de datos iniciales.
6. Inicio de la aplicación.
7. Ejecución de pruebas.

## 19. INSTRUCCIONES DE TRABAJO

Trabaja de forma autónoma.

No te detengas después de presentar un plan.

No me entregues únicamente ejemplos de código.

No omitas funcionalidades porque parezcan complejas.

No inventes funcionalidades adicionales que no estén justificadas por los requisitos.

Si detectas una inconsistencia técnica, resuélvela con la alternativa más sencilla que preserve las reglas de negocio y documenta la decisión.

Si el proyecto ya contiene archivos, inspecciónalos antes de modificarlos. No sobrescribas trabajo existente sin necesidad.

Si una herramienta, dependencia o servicio requiere credenciales externas, prepara la integración y documenta exactamente qué configuración necesita. No inventes credenciales.

Prioriza que las funcionalidades críticas trabajen correctamente antes de añadir detalles visuales secundarios.

Si el desarrollo excede una sola respuesta, trabaja por etapas sobre los archivos del proyecto y conserva todo el avance. No declares el sistema terminado mientras existan funcionalidades principales sin implementar.

Al finalizar, ejecuta las pruebas disponibles y corrige los errores encontrados.

No afirmes que algo funciona si no lo has probado.

## CRITERIO FINAL DE ACEPTACIÓN

Consideraré terminado SAGI / CasaFast cuando pueda:

- Iniciar sesión como Ana, Luis o Laura.
- Ver las cuatro pestañas.
- Consultar y administrar inmuebles.
- Captar y publicar inmuebles con validaciones.
- Gestionar clientes y solicitudes.
- Registrar seguimientos y visitas.
- Crear y cancelar apartados.
- Gestionar expedientes.
- Aprobar y rechazar documentos.
- Registrar evaluaciones externas.
- Crear operaciones.
- Cerrar correctamente ventas y arrendamientos.
- Consultar indicadores gerenciales.
- Consultar auditoría.
- Comprobar que los permisos y las reglas de negocio realmente impiden acciones inválidas.

Construye SAGI / CasaFast como un sistema empresarial funcional, consistente, seguro y visualmente fiel a las referencias proporcionadas.
