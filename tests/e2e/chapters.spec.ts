import { expect, test, type Page } from '@playwright/test';

/** Fixed start for the fake clock (any date works; the game keeps its own shift time). */
const CLOCK_START = Date.UTC(2026, 0, 5, 13, 0, 0);

// `ligero`: 3D a baja resolución y sin posproceso (en CI no hay GPU; ver NightView).
const URL = './?semilla=N1-0042&ligero';

/** Reloj controlado: solo se dibujan los cuadros que la prueba pide (3D por software en CI). */
test.beforeEach(async ({ page }) => {
  // install() leaves the fake clock running in real time: pause it so only runFor() draws frames.
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 1000);
});

/** Cierra los diálogos abiertos; una opción equivocada vuelve a la pregunta y desaparece. */
async function closeDialogues(page: Page): Promise<void> {
  const dialogue = page.locator('#dialogue');
  for (let i = 0; i < 40 && (await dialogue.isVisible()); i++) {
    await page.locator('#dialogue-actions button').first().click();
  }
}

/** Advertencia → menú → capítulo elegido → introducción → entrega de turno de Rosa. */
async function startChapter(page: Page, chapter: string): Promise<void> {
  await page.goto(URL);
  await page.clock.runFor(500);
  await page.locator('#boot').click();
  await page.getByRole('button', { name: 'Capítulos' }).click();
  await page.getByRole('radio', { name: chapter }).check();
  await expect(page.locator('#intro-subtitle')).toHaveText(chapter);
  await page.getByRole('button', { name: 'Comenzar turno' }).click();
  await page.getByRole('button', { name: 'Saltar' }).click();
  await page.clock.runFor(300);
  await expect(page.locator('#briefing-kicker')).toHaveText(chapter);
  await page.getByRole('button', { name: 'Empezar el turno' }).click();
  await page.clock.runFor(1000);
  await expect(page.locator('#dialogue')).toBeVisible();
  await closeDialogues(page);
}

/** "Ir a": el operador camina solo hasta el lugar y se cierran los diálogos que abra al llegar. */
async function walkTo(page: Page, place: string, millis: number): Promise<void> {
  await page.getByRole('button', { name: place, exact: true }).click();
  await page.clock.runFor(millis);
  await closeDialogues(page);
  await expect(page.locator('#location')).toHaveText(place);
}

test('el menú muestra la campaña completa y el turno de práctica', async ({ page }) => {
  await page.goto(URL);
  await page.clock.runFor(500);
  await page.locator('#boot').click();
  await page.getByRole('button', { name: 'Capítulos' }).click();
  await expect(page.getByRole('radio', { name: 'Capítulo 0 · Primer turno' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Capítulo 1 · Calor en la fila C' })).toBeEnabled();
  await expect(page.getByRole('radio', { name: 'Capítulo 8 · El informe' })).toBeEnabled();
  await expect(page.getByRole('radio', { name: 'Turno de práctica · El corte' })).toBeEnabled();
});

test('capítulo 0: se firma el libro de la garita y la pista queda en el expediente', async ({
  page,
}) => {
  await startChapter(page, 'Capítulo 0 · Primer turno');
  await expect(page.locator('#clock')).toHaveText(/^08:0\d$/);
  // 08:10 · Carmen llama por radio desde la garita.
  await page.clock.runFor(4000);
  await closeDialogues(page);
  await walkTo(page, 'Recepción', 16_000);
  await page.getByRole('button', { name: 'Firmar el libro de ingreso' }).click();
  await page.clock.runFor(500);
  // La pista va en la segunda línea de Carmen: se anota cuando el diálogo llega a ella.
  await closeDialogues(page);
  await expect(page.locator('#toasts')).toContainText('Anotado en el expediente');
  await expect(page.locator('#logbook-status')).toContainText('Firmado');
});

test('capítulo 0: el plano del monitor marca cada letra y explica los errores', async ({
  page,
}) => {
  await startChapter(page, 'Capítulo 0 · Primer turno');
  await page.getByRole('button', { name: /Sentarse en el escritorio/ }).click();
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('tab', { name: 'Plano' }).click();
  await expect(page.locator('#plan-map svg rect')).toHaveCount(5);
  // Se prueba cada zona para la letra A: las equivocadas explican por qué y no quedan marcadas.
  const letterA = page.getByRole('combobox', { name: 'Zona A' });
  const zones = await letterA.locator('option').allTextContents();
  for (const zone of zones.slice(1)) {
    if (await letterA.isDisabled()) break;
    await letterA.selectOption({ label: zone });
  }
  await expect(letterA).toBeDisabled();
  await expect(page.locator('#plan-progress')).toHaveText('Zonas marcadas: 1 de 5');
});

test('capítulo 1: se mide la fila C con la cámara térmica', async ({ page }) => {
  await startChapter(page, 'Capítulo 1 · Calor en la fila C');
  // 08:20 · Rosa pide medir la fila C.
  await page.clock.runFor(4000);
  await closeDialogues(page);
  await walkTo(page, 'Pasillo frío · fila C', 14_000);
  await page.getByRole('button', { name: 'Medir con la cámara térmica' }).click();
  await expect(page.locator('#thermal-status')).toHaveText(/^Fuera de rango: \d+$/);
});

test('capítulo 2: una tarea del monitor explica el error y acepta la respuesta', async ({
  page,
}) => {
  await startChapter(page, 'Capítulo 2 · El corte');
  await page.getByRole('button', { name: /Sentarse en el escritorio/ }).click();
  await page.getByRole('button', { name: 'Monitor' }).click();
  await page.getByRole('tab', { name: 'Tareas' }).click();
  // La pestaña Tareas se llena en la siguiente actualización del juego: se avanza el reloj.
  await page.clock.runFor(200);
  const task = page.locator('[data-exercise="pdu-anomaly"]');
  await task.getByRole('button', { name: 'C7-A' }).click();
  await expect(page.locator('#toasts')).toContainText('Compara lo que dice el inventario');
  await task.getByRole('button', { name: 'C7-B' }).click();
  await expect(task).toHaveAttribute('data-solved', 'true');
  await expect(task).toContainText('el medidor marca 2,4 kW');
});
