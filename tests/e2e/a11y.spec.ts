import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { finishDialogue, startShift } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function seriousViolations(page: Page): Promise<string[]> {
  // El canvas es decorativo (aria-hidden): su información está duplicada en el panel accesible.
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude('#game').analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id} (${violation.nodes.length})`);
}

test('la interfaz cumple WCAG 2.2 AA en lo que axe puede verificar (T-10)', async ({ page }) => {
  await page.goto('./fila-c.html?semilla=C1-7Q4K');
  await expect(page.getByText('Llegó la alerta de temperatura de la fila C')).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);

  await startShift(page);
  await finishDialogue(page);
  expect(await seriousViolations(page)).toEqual([]);
});

test('se puede jugar solo con teclado', async ({ page }) => {
  await page.goto('./fila-c.html?semilla=C1-7Q4K');
  const choice = page.getByRole('button', { name: 'Tomar la cámara térmica' });
  await expect(choice).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeFocused();
});
