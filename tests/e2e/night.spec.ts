import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Fixed start for the fake clock (any date works; the game keeps its own shift time). */
const CLOCK_START = Date.UTC(2026, 0, 5, 13, 0, 0);

// `ligero`: 3D a baja resolución y sin posproceso (en CI no hay GPU; ver NightView).
const NIGHT_URL = './?semilla=N1-0042&ligero';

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
  // install() leaves the fake clock running in real time: pause it so only runFor() draws frames.
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 1000);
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

/** Advertencia de contenido → menú principal. */
async function openMenu(page: Page): Promise<void> {
  await page.goto(NIGHT_URL);
  await page.clock.runFor(500);
  await page.locator('#boot').click();
  await expect(page.getByRole('heading', { name: 'Turno de Noche' })).toBeVisible();
}

async function startShift(
  page: Page,
  options: { scares?: boolean; difficulty?: RegExp } = {},
): Promise<void> {
  await openMenu(page);
  // Estas pruebas recorren el turno de práctica; la campaña tiene las suyas (chapters.spec.ts).
  await page.getByRole('button', { name: 'Capítulos' }).click();
  await page.getByRole('radio', { name: 'Turno de práctica · El corte' }).check();
  if (options.scares === false) {
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByLabel('Sustos repentinos').uncheck();
  }
  if (options.difficulty) {
    await page.getByRole('button', { name: 'Dificultad' }).click();
    await page.getByRole('radio', { name: options.difficulty }).check();
  }
  await page.getByRole('button', { name: 'Comenzar turno' }).click();
  await page.getByRole('button', { name: 'Saltar' }).click();
  // Introducción del turno: el reloj espera hasta empezar.
  await page.clock.runFor(300);
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  // La primera tarea abre la entrega de turno de Rosa.
  await page.clock.runFor(1000);
  await expect(page.locator('#dialogue')).toBeVisible();
  await closeDialogues(page);
  await page.clock.runFor(1000);
  await expect(page.locator('#clock')).toHaveText(/^08:0\d$/);
  // Empieza de pie junto al escritorio: se sienta para tener el monitor y las puertas.
  await page.getByRole('button', { name: /Sentarse en el escritorio/ }).click();
  await expect(page.getByRole('button', { name: 'Monitor' })).toBeVisible();
}

/** "Ir a": el operador camina solo hasta el lugar. */
async function walkTo(page: Page, place: string, millis = 12_000): Promise<void> {
  const stand = page.getByRole('button', { name: 'Levantarse' });
  if (await stand.isVisible()) await stand.click();
  await page.getByRole('button', { name: place, exact: true }).click();
  await page.clock.runFor(millis);
  await closeDialogues(page);
  await expect(page.locator('#location')).toHaveText(place);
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
  // La carga del tablero se recalcula en cada paso de la simulación: con el reloj en pausa,
  // se avanza un poco después de cada cambio.
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.clock.runFor(200);
  await expect(page.locator('#load-text')).toHaveText('Carga 5,85 kW');
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('button', { name: 'Puerta izq.' }).click();
  await expect(page.getByRole('button', { name: 'Puerta izq.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.clock.runFor(200);
  await expect(page.locator('#load-text')).toHaveText('Carga 6,2 kW');
  await page.getByRole('button', { name: 'Luz der.' }).click();
  await page.clock.runFor(200);
  await expect(page.locator('#load-text')).toHaveText('Carga 6,35 kW');
  // Con la red eléctrica disponible la batería no se descarga: no hay autonomía que contar.
  await expect(page.locator('#power-source')).toHaveText('Red eléctrica');
  await expect(page.locator('#autonomy-text')).toHaveText('Autonomía —');
});

test('los atajos de teclado del escritorio controlan puertas, monitor y cámaras', async ({
  page,
}) => {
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

test('se levanta, cambia de cámara y vuelve solo al escritorio', async ({ page }) => {
  await startShift(page);
  await page.getByRole('button', { name: 'Levantarse' }).click();
  await expect(page.locator('#controls-noc')).toBeHidden();
  const camera = page.locator('#camera-toggle');
  await expect(camera).toHaveText('Cámara: tercera persona');
  await camera.click();
  await expect(camera).toHaveText('Cámara: primera persona');
  await page.getByRole('button', { name: 'NOC', exact: true }).click();
  await page.clock.runFor(2000);
  await expect(page.getByRole('button', { name: 'Monitor' })).toBeVisible();
});

test('la dificultad elegida se guarda en el dispositivo', async ({ page }) => {
  await startShift(page, { difficulty: /^Aprendiz/ });
  await openMenu(page);
  await page.getByRole('button', { name: 'Dificultad' }).click();
  await expect(page.getByRole('radio', { name: /^Aprendiz/ })).toBeChecked();
});

test('la advertencia, el menú y el HUD no tienen violaciones graves de accesibilidad (T-10)', async ({
  page,
}) => {
  // Cinco análisis de axe con el reloj real mientras el 3D se dibuja por software.
  test.setTimeout(120_000);
  await page.goto(NIGHT_URL);
  // axe usa temporizadores: esta prueba corre con el reloj real.
  await page.clock.resume();
  const scan = (): Promise<string[]> =>
    new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .exclude('#viewport')
      .analyze()
      .then((result) =>
        result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          // El selector de cada elemento dice cuál falla, no solo qué regla.
          .map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(' ')).join(', ')}`),
      );
  await expect(page.locator('#boot-continue')).toBeVisible();
  expect(await scan()).toEqual([]);
  await page.locator('#boot').click();
  await page.getByRole('button', { name: 'Ajustes' }).click();
  expect(await scan()).toEqual([]);

  await page.getByRole('button', { name: 'Comenzar turno' }).click();
  await page.getByRole('button', { name: 'Saltar' }).click();
  await expect(page.locator('#briefing')).toBeVisible();
  expect(await scan()).toEqual([]);
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await expect(page.locator('#dialogue')).toBeVisible();
  expect(await scan()).toEqual([]);
  // Empieza de pie: HUD caminando (objetivo, guía, barras) y luego sentado con el monitor.
  await closeDialogues(page);
  expect(await scan()).toEqual([]);
  await page.getByRole('button', { name: /Sentarse en el escritorio/ }).click();
  await page.getByRole('button', { name: 'Monitor' }).click();
  expect(await scan()).toEqual([]);
});

test('el turno termina con su informe y ofrece repetir la misma semilla', async ({
  page,
}, testInfo) => {
  // Cientos de segundos de juego dibujados por software en CI: una sola vez y en pantalla chica.
  test.skip(testInfo.project.name === 'movil', 'basta con correrla en un proyecto');
  test.setTimeout(360_000);
  await page.setViewportSize({ width: 480, height: 270 });
  await startShift(page, { scares: false });
  const ending = page.locator('#ending');
  for (let step = 0; step < 60 && !(await ending.isVisible()); step++) {
    await page.clock.runFor(15_000);
    await closeDialogues(page);
  }
  await expect(ending).toBeVisible();
  await expect(page.locator('#ending-title')).toHaveText(
    /16:00 · Terminó tu turno|Fin del turno|Cayó la noche/,
  );
  await expect(page.locator('#report-list li')).toHaveCount(5);
  await expect(page.locator('#report-score')).toHaveText(/^Puntaje del turno: \d+ \/ 100$/);
  await expect(page.locator('#ending-seed')).toHaveText('Semilla: N1-0042');
  await page.getByRole('button', { name: 'Repetir esta semilla' }).click();
  await expect(ending).toBeHidden();
  await expect(page.locator('#clock')).toHaveText(/^08:0\d$/);
});

test('caminando al pasillo frío se mide la fila C con la cámara térmica', async ({ page }) => {
  await startShift(page);
  await walkTo(page, 'Pasillo frío · fila C');
  await expect(page.locator('#controls-noc')).toBeHidden();
  await expect(page.locator('#rack-grid .rack-column')).toHaveCount(5);
  await page.getByRole('button', { name: 'Medir con la cámara térmica' }).click();
  await expect(page.locator('#thermal-status')).toHaveText(/^Fuera de rango: \d+$/);
  await expect(
    page.getByRole('button', { name: /C7, nivel \d+: Panel a \d/ }).first(),
  ).toBeVisible();
});

test('en la sala eléctrica se bajan cargas, el ATS cambia y lo crítico no se toca', async ({
  page,
}) => {
  await startShift(page);
  await walkTo(page, 'Sala eléctrica', 15_000);
  const lights = page.getByRole('button', { name: /^Iluminación de oficinas/ });
  await expect(lights).toHaveAttribute('aria-pressed', 'true');
  await lights.click();
  await expect(lights).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#load-text')).toHaveText('Carga 5,1 kW');
  await page.getByRole('button', { name: 'AUTO' }).click();
  await expect(page.getByRole('button', { name: 'AUTO' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Racks filas C y D/ }).click();
  await expect(page.locator('#toasts')).toContainText('Esa carga es crítica');
});

test('el monitor tiene consolas de respaldo, accesos y tickets', async ({ page }) => {
  await startShift(page);
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('tab', { name: 'Respaldos' }).click();
  await expect(page.locator('#backup-rule')).toContainText('No cumple la regla 3-2-1');
  // La copia en la nube no se reintenta sin red: antes hay que reconectar el cable en el rack D3.
  const retries = page.getByRole('button', { name: 'Reintentar' });
  await retries.last().click();
  await expect(page.locator('#toasts')).toContainText('reconecta su cable en el rack D3');
  await retries.first().click();
  await expect(page.locator('#backup-jobs')).toContainText('Reintentando');
  await page.getByRole('tab', { name: 'Accesos' }).click();
  // Rosa sale a las 08:04: la bitácora solo muestra lo que ya pasó.
  await page.clock.runFor(5000);
  await expect(page.locator('#access-list')).toContainText('08:04');
  await page.getByRole('tab', { name: 'Ticket' }).click();
  await expect(page.locator('#ticket-matrix td')).toHaveCount(9);
  await page.getByRole('button', { name: 'Registrar ticket' }).click();
  await expect(page.locator('#ticket-list')).toContainText('INC-0001');
});
