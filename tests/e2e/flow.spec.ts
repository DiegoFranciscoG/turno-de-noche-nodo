import { expect, test } from '@playwright/test';
import { finishDialogue, scenarioForSeed, SEED_CODE, selectRack, startShift } from './support';

test('misión térmica completa con semilla fija, solo con controles accesibles', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await startShift(page);
  await expect(page.getByText(/temperatura a la ENTRADA del servidor/)).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  // El límite viene de los datos de ASHRAE y la altitud, no está escrito en el guion.
  await expect(page.getByText(/el límite baja a 26,5 °C/)).toBeVisible();
  await finishDialogue(page);
  await expect(page.getByText(/Entradas fuera de rango: [1-9]\d* de \d+/)).toBeVisible();

  const { row, solution } = scenarioForSeed(SEED_CODE);
  const wanted = new Set(solution);
  // Primero se retiran las baldosas que sobran (solo hay tres) y luego se colocan las que faltan.
  for (const [index, rack] of row.racks.entries()) {
    if (row.tiles[index] === 'perforated' && !wanted.has(index)) {
      await selectRack(page, rack.id);
      await page.getByRole('button', { name: 'Quitar baldosa perforada' }).click();
    }
  }
  for (const [index, rack] of row.racks.entries()) {
    if (row.tiles[index] === 'solid' && wanted.has(index)) {
      await selectRack(page, rack.id);
      await page.getByRole('button', { name: 'Poner baldosa perforada' }).click();
    }
  }
  const completed = page.getByText('Misión cumplida: todas las entradas están en rango.');
  for (const rack of row.racks) {
    if (await completed.isVisible()) break;
    await selectRack(page, rack.id);
    const close = page.getByRole('button', { name: /^Cerrar \d+ huecos/ });
    if (await close.isEnabled()) await close.click();
  }

  await expect(completed).toBeVisible();
  await expect(
    page.getByText('Bien. Todas las entradas en rango y sin enfriar la sala entera.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText(/Pero mira el C7/)).toBeVisible();
  await page.getByRole('button', { name: 'Anotar la pista en la bitácora' }).click();
  await expect(page.getByText(/Pista anotada: el rack C7 se calienta/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('el C7 declara poca carga pero la cámara delata calor detrás de sus paneles', async ({
  page,
}) => {
  await startShift(page);
  await finishDialogue(page);
  await selectRack(page, 'C7');
  await expect(page.getByText('Inventario registrado: 2 servidores · 0,8 kW')).toBeVisible();
  const readings = page.locator('#rack-readings li');
  await expect(readings).toHaveCount(8);
  // Niveles 7 y 6: lo que parece un panel ciego está más caliente que cualquier servidor declarado.
  await expect(readings.nth(1)).toContainText('Nivel 7: Panel ciego');
  await expect(readings.nth(2)).toContainText('Nivel 6: Panel ciego');
});

test('una nueva semilla cambia el escenario y mantiene la mecánica activa', async ({ page }) => {
  await startShift(page);
  await finishDialogue(page);
  await page.getByRole('button', { name: 'Nueva semilla' }).click();
  await expect(page.locator('#seed-code')).not.toHaveText(SEED_CODE);
  await expect(page.getByRole('button', { name: /Cámara térmica: encendida/ })).toBeEnabled();
});
