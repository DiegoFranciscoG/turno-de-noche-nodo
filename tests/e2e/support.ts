import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import * as v from 'valibot';
import { AshraeCatalogSchema, RowMissionSchema } from '../../src/data/schemas';
import { effectiveInletRangeC } from '../../src/sim/ashrae';
import { findTileSolution, generateScenario } from '../../src/sim/scenario';
import { decodeSeed } from '../../src/sim/seed';
import type { Row } from '../../src/sim/types';

export const SEED_CODE = 'C1-7Q4K';

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const ashrae = v.parse(AshraeCatalogSchema, readJson('data/standards/ashrae-tc99-2021.json'));
export const mission = v.parse(RowMissionSchema, readJson('data/missions/ch01-row-c.json'));
const range = effectiveInletRangeC(ashrae, mission.objective.thermalClass, mission.site.altitudeM);

/** El mismo escenario que verá el navegador con la semilla fija (determinismo, T-01). */
export function scenarioForSeed(code: string): { row: Row; solution: number[] } {
  const seed = decodeSeed(code, mission.seedPrefix);
  if (seed === null) throw new Error(`Semilla inválida: ${code}`);
  const { row } = generateScenario(seed, mission.row, range);
  const solution = findTileSolution(row, mission.row, range);
  if (!solution) throw new Error('El escenario de prueba no tiene solución');
  return { row, solution };
}

export async function startShift(page: Page): Promise<void> {
  await page.goto(`./fila-c.html?semilla=${SEED_CODE}`);
  await expect(page.getByText('Llegó la alerta de temperatura de la fila C')).toBeVisible();
  await page.getByRole('button', { name: 'Tomar la cámara térmica' }).click();
  await expect(page.getByRole('button', { name: /Cámara térmica: encendida/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
}

export async function finishDialogue(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Continuar' });
  while (await next.isVisible()) await next.click();
}

export async function selectRack(page: Page, rackId: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${rackId}( !)?$`) }).click();
  await expect(page.getByRole('heading', { name: `Rack ${rackId}` })).toBeVisible();
}
