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

/** Cierra los diálogos abiertos (cada tarea abre el suyo y detiene el reloj mientras se lee). */
async function closeDialogues(page: Page): Promise<void> {
  const dialogue = page.locator('#dialogue');
  for (let i = 0; i < 25 && (await dialogue.isVisible()); i++) {
    const receive = page.getByRole('button', { name: 'Recibo el turno' });
    if (await receive.isVisible()) await receive.click();
    else await page.locator('#dialogue-actions button').first().click();
  }
}

async function startShift(
  page: Page,
  options: { scares?: boolean; difficulty?: RegExp } = {},
): Promise<void> {
  await page.goto(NIGHT_URL);
  await page.clock.runFor(500);
  await expect(page.getByRole('heading', { name: 'Turno de Noche' })).toBeVisible();
  if (options.scares === false) await page.getByLabel('Sustos repentinos').uncheck();
  if (options.difficulty) await page.getByRole('radio', { name: options.difficulty }).check();
  await page.getByRole('button', { name: 'Empezar turno' }).click();
  await page.getByRole('button', { name: 'Saltar' }).click();
  // La primera tarea abre la entrega de turno de Rosa.
  await page.clock.runFor(1000);
  await expect(page.locator('#dialogue')).toBeVisible();
  await closeDialogues(page);
  await page.clock.runFor(1000);
  await expect(page.locator('#clock')).toHaveText(/^22:0\d$/);
}

test('el turno arranca sin errores, sin red externa, sin cookies ni violaciones de CSP', async ({
  page,
  context,
  baseURL,
}) => {
  const { requests, errors } = await watchSecurity(page);
  await startShift(page);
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

test('la entrega y las cinco cámaras cumplen la primera tarea de la hoja de turno', async ({
  page,
}) => {
  await startShift(page);
  const card = page.locator('[data-mission="handover"]');
  await expect(card.locator('.steps li').first()).toHaveAttribute('data-done', 'true');
  await expect(card.locator('.countdown')).toHaveText(/^Quedan \d+ min$/);
  await page.getByRole('button', { name: 'Monitor' }).click();
  for (const camera of ['CAM 1', 'CAM 2', 'CAM 3', 'CAM 4', 'CAM 5']) {
    await page.getByRole('button', { name: camera }).click();
  }
  await page.clock.runFor(500);
  await expect(page.locator('#toasts')).toContainText('Tarea cumplida · Recibir el turno');
  await expect(card).toHaveCount(0);
});

test('cada sistema del NOC suma a la carga del tablero (5,6 kW de base)', async ({ page }) => {
  await startShift(page);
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
  await expect(page.locator('#power-source')).toHaveText('Red eléctrica');
  await expect(page.locator('#autonomy-text')).toHaveText('Autonomía —');
});

test('los atajos de teclado controlan puertas, monitor y cámaras', async ({ page }) => {
  await startShift(page);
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

test('la dificultad elegida se guarda en el dispositivo', async ({ page }) => {
  await startShift(page, { difficulty: /^Aprendiz/ });
  await page.reload();
  await page.clock.runFor(500);
  await expect(page.getByRole('radio', { name: /^Aprendiz/ })).toBeChecked();
});

test('la pantalla inicial y el HUD no tienen violaciones graves de accesibilidad (T-10)', async ({
  page,
}) => {
  await page.goto(NIGHT_URL);
  // axe usa temporizadores: esta prueba corre con el reloj real.
  await page.clock.resume();
  await expect(page.getByRole('button', { name: 'Empezar turno' })).toBeVisible();
  const scan = (): Promise<string[]> =>
    new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .exclude('#viewport')
      .analyze()
      .then((result) =>
        result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => v.id),
      );
  expect(await scan()).toEqual([]);

  await page.getByRole('button', { name: 'Empezar turno' }).click();
  await page.getByRole('button', { name: 'Saltar' }).click();
  await expect(page.locator('#dialogue')).toBeVisible();
  expect(await scan()).toEqual([]);
  await page.getByRole('button', { name: 'Monitor' }).click();
  expect(await scan()).toEqual([]);
});

test('el turno termina con su informe y ofrece repetir la misma semilla', async ({ page }) => {
  test.slow();
  await startShift(page, { scares: false });
  const ending = page.locator('#ending');
  for (let step = 0; step < 60 && !(await ending.isVisible()); step++) {
    await page.clock.runFor(15_000);
    await closeDialogues(page);
  }
  await expect(ending).toBeVisible();
  await expect(page.locator('#ending-title')).toHaveText(/06:00 · Terminó tu turno|Fin del turno/);
  await expect(page.locator('#report-list li')).toHaveCount(5);
  await expect(page.locator('#report-score')).toHaveText(/^Puntaje del turno: \d+ \/ 100$/);
  await expect(page.locator('#ending-seed')).toHaveText('Semilla: N1-0042');
  await page.getByRole('button', { name: 'Repetir esta semilla' }).click();
  await expect(ending).toBeHidden();
  await expect(page.locator('#clock')).toHaveText(/^22:0\d$/);
});
