import { test, expect, Page } from '@playwright/test';

const PASS = 'CasaFast#2026';
async function login(page: Page, correo: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.locator('input[name="password"]').fill(PASS);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForURL('**/inmuebles');
}

test('rechaza credenciales inválidas', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('ana.torres@casafast.mx');
  await page.locator('input[name="password"]').fill('mala');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByText('Correo o contraseña incorrectos')).toBeVisible();
});

test('rutas protegidas redirigen a login', async ({ page }) => {
  await page.goto('/gerencia');
  await expect(page).toHaveURL(/\/login/);
});

test('asesora: cuatro pestañas, catálogo y gerencia restringida; cierre de sesión', async ({ page }) => {
  await login(page, 'ana.torres@casafast.mx');
  for (const t of ['Inmuebles', 'Clientes y Seguimientos', 'Expedientes y Operaciones', 'Gerencia']) await expect(page.getByRole('link', { name: t }).first()).toBeVisible();
  await expect(page.getByText('Casa en Lomas del Valle')).toBeVisible();
  await expect(page.getByText('Terreno Residencial El Bosque')).toHaveCount(0); // otra sucursal
  await page.goto('/gerencia');
  await expect(page.getByText('Acceso restringido')).toBeVisible();
  await page.getByRole('button', { name: 'Menú de usuario' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('búsqueda sin resultados ofrece alternativas', async ({ page }) => {
  await login(page, 'ana.torres@casafast.mx');
  await page.goto('/inmuebles?zona=Cumbres&tipo=Casa');
  await expect(page.getByText('No hay inmuebles que coincidan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Crear alerta de búsqueda' })).toBeVisible();
});

test('gerente: KPIs desde BD y cierre de OP-041 rechazado con motivos', async ({ page }) => {
  await login(page, 'laura.mendez@casafast.mx');
  await page.goto('/gerencia');
  await expect(page.getByText('Operaciones cerradas').first()).toBeVisible();
  await expect(page.getByText('Auditoría reciente')).toBeVisible();
  await page.goto('/expedientes');
  await expect(page.getByText('Operación OP-041')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar cierre de operación' }).click();
  await expect(page.getByText('No se puede cerrar OP-041').first()).toBeVisible();
  await expect(page.getByText('Identificación oficial del vendedor: pendiente de revisión').first()).toBeVisible();
});

test('asesora: "Atender" abre la nueva solicitud con el inmueble preseleccionado', async ({ page }) => {
  await login(page, 'ana.torres@casafast.mx');
  await page.getByRole('link', { name: 'Atender' }).first().click();
  await expect(page.getByRole('heading', { name: 'Nueva solicitud' })).toBeVisible();
  await expect(page.getByRole('dialog').locator('select[name="inmueble_id"]')).not.toHaveValue('');
});

test('catálogo público: sin cuenta, solo inmuebles publicados y sin datos privados', async ({ page }) => {
  await page.goto('/');
  await page.waitForURL('**/catalogo');
  await expect(page.getByRole('heading', { name: 'Encuentra tu próximo hogar' })).toBeVisible();
  await expect(page.getByText('Casa en Lomas del Valle')).toBeVisible();
  await page.getByText('Casa en Lomas del Valle').click();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  const html = await page.content();
  for (const privado of ['Roberto Mendoza', 'Laura Díaz', 'EXP-', 'propietario']) expect(html).not.toContain(privado);
  await page.goto('/inmuebles');
  await page.waitForURL('**/login**');
});
