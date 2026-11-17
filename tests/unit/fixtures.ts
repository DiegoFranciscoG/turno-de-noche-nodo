import { readFileSync } from 'node:fs';
import * as v from 'valibot';
import { AshraeCatalogSchema, RowMissionSchema } from '../../src/data/schemas';
import { effectiveInletRangeC } from '../../src/sim/ashrae';

export function readJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf8'));
}

export const ashrae = v.parse(
  AshraeCatalogSchema,
  readJson('data/standards/ashrae-tc99-2021.json'),
);
export const mission = v.parse(RowMissionSchema, readJson('data/missions/ch01-row-c.json'));
export const missionRange = effectiveInletRangeC(
  ashrae,
  mission.objective.thermalClass,
  mission.site.altitudeM,
);
