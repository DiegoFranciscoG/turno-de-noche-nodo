import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const NIGHT_URL = './?semilla=N1-0042';

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

async function watchSecurity(page: Page): Promise<{ requests: string[]; errors: string[] }> {
  const requests: string[] = [];
  const errors: string[] = [];
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations?.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return { requests, errors };
}

/**
 * En CI no hay GPU: el 3D se dibuja por software. Con el reloj controlado, solo se dibujan
 * los cuadros que la prueba pide (runFor) y la página sigue respondiendo.
 */
test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

async function startNight(page: Page, options: { scares?: boolean } = {}): Promise<void> {
  await page.goto(NIGHT_URL);
  await page.clock.runFor(500);
  await expect(page.getByRole('heading', { name: 'Turno de Noche' })).toBeVisible();
  if (options.scares === false) await page.getByLabel('Sustos repentinos').uncheck();
  await page.getByRole('button', { name: 'Empezar turno' }).click();
  // Dos segundos de juego: la escena 3D se dibuja de verdad (shaders, texturas, cámaras).
  await page.clock.runFor(2000);
  await expect(page.locator('#clock')).toHaveText(/^2[2-3]:\d\d$/);
}

test('la noche 3D arranca sin errores, sin red externa, sin cookies ni violaciones de CSP', async ({
  page,
  context,
  baseURL,
}) => {
  const { requests, errors } = await watchSecurity(page);
  await startNight(page);
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('button', { name: 'CAM 4' }).click();
  await expect(page.locator('#cctv-label')).toContainText('CAM 4 · Recepción');

  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const external = requests.filter(
    (url) => !url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:'),
  );
  expect(external).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(errors).toEqual([]);
});

test('cada sistema del NOC suma a la carga del tablero (5,6 kW de base)', async ({ page }) => {
  await startNight(page);
  await expect(page.locator('#load-text')).toHaveText('Carga 5,6 kW');
  await page.getByRole('button', { name: 'Monitor' }).click();
  await expect(page.locator('#load-text')).toHaveText('Carga 5,85 kW');
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('button', { name: 'Puerta izq.' }).click();
  await expect(page.getByRole('button', { name: 'Puerta izq.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('#load-text')).toHaveText('Carga 6,2 kW');
  await page.getByRole('button', { name: 'Luz der.' }).click();
  await expect(page.locator('#load-text')).toHaveText('Carga 6,35 kW');
  // Con la red eléctrica disponible la batería no se descarga: no hay autonomía que contar.
  await expect(page.locator('#autonomy-text')).toHaveText('Autonomía — h');
});

test('los atajos de teclado controlan puertas, monitor y cámaras', async ({ page }) => {
  await startNight(page);
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: 'Puerta der.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.keyboard.press('Space');
  await expect(page.locator('#cctv')).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.locator('#cctv-label')).toContainText('CAM 3 · Sala eléctrica');
});

test('la pantalla inicial y el HUD no tienen violaciones graves de accesibilidad (T-10)', async ({
  page,
}) => {
  await page.goto(NIGHT_URL);
  // axe usa temporizadores: esta prueba corre con el reloj real.
  await page.clock.resume();
  await expect(page.getByRole('button', { name: 'Empezar turno' })).toBeVisible();
  const intro = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .exclude('#viewport')
    .analyze();
  const serious = (list: typeof intro.violations): string[] =>
    list.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  expect(serious(intro.violations)).toEqual([]);

  await page.getByRole('button', { name: 'Empezar turno' }).click();
  await page.getByRole('button', { name: 'Monitor' }).click();
  const hud = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .exclude('#viewport')
    .analyze();
  expect(serious(hud.violations)).toEqual([]);
});

test('la noche termina y ofrece repetir la misma semilla', async ({ page }) => {
  test.slow();
  await startNight(page, { scares: false });
  const ending = page.locator('#ending');
  for (let minute = 0; minute < 8 && !(await ending.isVisible()); minute++) {
    await page.clock.runFor(60_000);
  }
  await expect(ending).toBeVisible();
  await expect(page.locator('#ending-title')).toHaveText(/Sobreviviste|Fin del turno/);
  await expect(page.locator('#ending-seed')).toHaveText('Semilla: N1-0042');
  await page.getByRole('button', { name: 'Repetir esta semilla' }).click();
  await expect(ending).toBeHidden();
  await expect(page.locator('#clock')).toHaveText(/^22:0\d$/);
});
