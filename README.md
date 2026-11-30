# SAGI / CasaFast

Sistema de Administración y Gestión Inmobiliaria. Es un monolito modular hecho con Next.js 15 (App Router), TypeScript, Tailwind 4, PostgreSQL, Prisma 6, Auth.js 5, Zod, Vitest y Playwright.

## Puesta en marcha

```bash
npm install                       # 1. dependencias
cp .env.example .env              # 2. variables (cambia AUTH_SECRET: npx auth secret)
docker compose up -d db           # 3. PostgreSQL  (sin Docker: npm run db:local)
npm run db:migrate                # 4. migraciones
npm run db:seed                   # 5. datos de demostración
npm run dev                       # 6. http://localhost:3000
npm test                          # 7. unitarias + integración (usa la BD sagi_test)
npm run test:e2e                  #    interfaz (Playwright; npx playwright install chromium)
```

`npm run db:local` inicia un PostgreSQL 17 real (binarios de `embedded-postgres`) en el puerto 5432 y crea las bases de datos `sagi` y `sagi_test`. Sirve para trabajar sin Docker.

## Editar en el navegador (GitHub Codespaces)

En GitHub: botón **Code** → **Codespaces** → **Create codespace on main**. La primera vez tarda unos minutos: instala dependencias, levanta PostgreSQL, aplica migraciones, carga los datos demo y arranca la app en el puerto 3000 (se abre sola en una pestaña de vista previa). Los cambios se suben desde **Source Control** → Commit → Sync, y Vercel los publica automáticamente. Detén el Codespace al terminar para no gastar horas gratuitas.

## Catálogo público

`/catalogo` (y la raíz `/` sin sesión) muestra a compradores e inquilinos, sin cuenta, los inmuebles **Disponibles con publicación Activa**. Solo expone datos comerciales (fotos, precio, zona, medidas, características y teléfono de la sucursal); nunca propietarios, expedientes, calle/número ni coordenadas. Las fotos cargadas se sirven por `/api/publico/fotos/:id`, que valida la publicación.

## Cuentas de demostración (solo desarrollo)

La contraseña de todas es `CasaFast#2026`. En la base de datos solo se guarda su hash bcrypt.

| Usuario | Correo | Rol | Ámbito |
|---|---|---|---|
| Ana Torres | ana.torres@casafast.mx | Asesor | Norte (operar) |
| Luis Vega | luis.vega@casafast.mx | Asistente | Norte (operar) |
| Laura Méndez | laura.mendez@casafast.mx | Gerente | Norte y Sur (operar) |
| Mario Ruiz | mario.ruiz@casafast.mx | Asesor | Sur (operar) |

En el login aparece un selector rápido de usuarios cuando `NODE_ENV=development`. El selector solo rellena el formulario: el inicio de sesión se valida siempre en el servidor.

## Arquitectura

```
src/domain/          Reglas puras: publicación (7.1), cierre (7.5–7.7), expediente, propietarios, alertas
src/application/     AutorizacionService, ConsultaGerencial, casos de uso y controladores
src/infrastructure/  Prisma, UnidadDeTrabajo, bloqueos FOR UPDATE, auditoría, notificaciones, almacenamiento
src/app/             4 pestañas + login; las Server Actions solo llaman a los controladores
prisma/              schema (40 entidades), migración con CHECK, índices parciales y triggers, y seed
tests/               unit · integration (PostgreSQL real) · e2e
```

- **Autorización:** cada caso de uso valida, en este orden, sesión, usuario activo, rol, permiso, sucursal y alcance. El frontend solo oculta botones.
- **Transacciones:** la `UnidadDeTrabajo` abre una transacción interactiva. Apartados y cierres bloquean el inmueble con `SELECT … FOR UPDATE`. La auditoría se escribe dentro de la misma transacción y las notificaciones se envían después del commit; si una notificación falla, no se revierte nada.
- **Integridad en la base de datos:** un índice único parcial impide más de un apartado vigente por inmueble. Hay CHECK para importes, porcentajes, coordenadas y fechas. La auditoría es de solo inserción y una operación cerrada no se puede borrar ni reabrir (triggers).
- **Procesos automáticos:** el vencimiento de apartados corre cada 5 minutos desde `src/instrumentation-node.ts` y es idempotente gracias a `FOR UPDATE SKIP LOCKED`. También se puede ejecutar con `npm run jobs:vencimientos` o con `POST /api/jobs/vencer-apartados` (requiere `Authorization: Bearer $CRON_SECRET`). Al publicar un inmueble se notifican las alertas compatibles, solo de clientes con consentimiento vigente.
- **Almacenamiento:** con `STORAGE_DRIVER=local` los archivos se guardan en `./storage`; con `supabase` se usan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_BUCKET`. Se valida el tipo real del archivo por su firma (PDF/JPG/PNG/WEBP) y un tamaño máximo de 10 MB. Nunca se sobrescribe un archivo: cada carga crea una versión nueva. Los archivos se sirven por `/api/archivos/…`, que comprueba sesión, permiso y ámbito.

## Decisiones documentadas

1. **Folios legibles.** Se agregó la columna `folio` (SOL-089, AP-019, EXP-074, OP-041) a Solicitud, Apartado, Expediente y Operación, porque la interfaz los exige. No se crearon entidades nuevas.
2. **Título del inmueble.** Es la primera línea de `Inmueble.descripcion`, porque el modelo no tiene un campo de título.
3. **Notificaciones.** No existe una entidad propia: cada aviso entregado se registra en `Auditoria` con la acción `notificacion.enviada`. La campana de la barra superior combina esos avisos con datos derivados (apartados por vencer, documentos pendientes y próximas acciones).
4. **Vigencias.** Una inspección es vigente durante 180 días. El consentimiento vigente es el registro más reciente con propósito `alertas_busqueda` y `aceptado = true`; un registro posterior no aceptado lo revoca y desactiva las alertas.
5. **Expediente completo.** Se considera completo cuando la versión más reciente de **cada requisito obligatorio** está aprobada; no basta con el número de archivos. Los requisitos dependen del tipo: captación, venta (con carta de crédito si hay financiamiento) o arrendamiento (con identificación del aval si lo hay).
6. **Cierre de operaciones.** Lo hace el Gerente (`operacion.cerrar`). El Asistente guarda avance, pero no cierra.
7. **Recuperación de contraseña.** No hay entidad de tokens, así que la solicitud se registra y se avisa a los gerentes, que asignan una contraseña temporal. La respuesta es la misma exista o no el correo.
8. **Sucursal Sur.** Se agregó un asesor (Mario Ruiz) y dos inmuebles en Sur, uno de ellos con la operación cerrada OP-038, para probar la restricción entre sucursales y tener indicadores reales.
9. **Tasa de conversión.** Operaciones cerradas ÷ seguimientos abiertos en el periodo × 100.

## Pruebas

- **61 pruebas de Vitest:** 16 unitarias y 45 de integración contra PostgreSQL.
- **5 pruebas e2e de Playwright.**

Cubren los 25 puntos y los 9 escenarios críticos, entre ellos el apartado concurrente, el cierre con apartado de otra solicitud, la idempotencia, el vencimiento y el acceso entre sucursales.
