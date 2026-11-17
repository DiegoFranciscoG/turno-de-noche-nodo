import { expect, test, type Page } from '@playwright/test';
import { finishDialogue, startShift } from './support';

const MAX_INITIAL_BYTES = 15 * 1024 * 1024;
/** Meta de T-11 en un celular de gama media; se confirma en dispositivos reales (D20). */
const TARGET_FPS = 50;
/** Piso de regresión: la medición en este equipo varía ±7 FPS entre corridas. */
const REGRESSION_FLOOR_FPS = 35;
const CPU_SLOWDOWN = 4;
const SAMPLES = 3;

/**
 * Mide FPS con la CPU 4 veces más lenta (aproximación a un celular de gama media).
 * Toma la mediana de varias ventanas de 2 s para reducir el ruido del equipo de pruebas.
 */
async function measure(
  page: Page,
  prepare: () => Promise<void>,
): Promise<{ fps: number; samples: number[]; bytes: number }> {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  let bytes = 0;
  page.on('response', (response) => {
    void response
      .body()
      .then((body) => {
        bytes += body.length;
      })
      .catch(() => undefined);
  });
  await prepare();
  const samples: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    samples.push(
      await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let frames = 0;
            const start = performance.now();
            const tick = (now: number): void => {
              frames += 1;
              if (now - start < 2000) requestAnimationFrame(tick);
              else resolve((frames * 1000) / (now - start));
            };
            requestAnimationFrame(tick);
          }),
      ),
    );
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return { fps: sorted[Math.floor(sorted.length / 2)] ?? 0, samples, bytes };
}

function report(label: string, result: { fps: number; samples: number[]; bytes: number }): void {
  const detail = result.samples.map((value) => value.toFixed(1)).join(' / ');
  const verdict = result.fps >= TARGET_FPS ? 'cumple la meta' : 'bajo la meta de 50';
  console.log(
    `${label} · mediana ${result.fps.toFixed(1)} FPS (${detail}) con CPU ${CPU_SLOWDOWN}x más lenta · ${verdict} · ${result.bytes} bytes`,
  );
}

test('misión térmica 2D: FPS y peso con CPU de gama media (T-11)', async ({ page }) => {
  const result = await measure(page, async () => {
    await startShift(page);
    await finishDialogue(page);
  });
  report('2D', result);
  expect(result.bytes).toBeLessThan(MAX_INITIAL_BYTES);
  expect(result.fps).toBeGreaterThanOrEqual(REGRESSION_FLOOR_FPS);
});

test('noche 3D: FPS y peso con CPU de gama media (T-11)', async ({ page }) => {
  const result = await measure(page, async () => {
    await page.goto('./?semilla=N1-0042');
    await page.getByRole('button', { name: 'Empezar turno' }).click();
    await page.getByRole('button', { name: 'Monitor' }).click();
  });
  report('3D', result);
  expect(result.bytes).toBeLessThan(MAX_INITIAL_BYTES);
  expect(result.fps).toBeGreaterThanOrEqual(REGRESSION_FLOOR_FPS);
});
