import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { AshraeCatalogSchema, RowMissionSchema } from '../../src/data/schemas';
import { readJson } from './fixtures';

const ashraeJson = readJson('data/standards/ashrae-tc99-2021.json') as Record<string, unknown>;
const missionJson = readJson('data/missions/ch01-row-c.json') as { row: Record<string, unknown> };

describe('archivos de datos versionados', () => {
  it('el catálogo ASHRAE cumple su esquema', () => {
    expect(v.safeParse(AshraeCatalogSchema, ashraeJson).success).toBe(true);
  });

  it('la misión de la fila C cumple su esquema', () => {
    expect(v.safeParse(RowMissionSchema, missionJson).success).toBe(true);
  });

  it('rechaza una clase cuyo rango permitido no contiene al recomendado', () => {
    const classes = ashraeJson.classes as Record<string, unknown>;
    const broken = {
      ...ashraeJson,
      classes: {
        ...classes,
        A1: {
          recommendedC: { min: 18, max: 27 },
          allowableC: { min: 20, max: 32 },
          deratingMetersPerC: 300,
        },
      },
    };
    expect(v.safeParse(AshraeCatalogSchema, broken).success).toBe(false);
  });

  it('rechaza más baldosas perforadas que racks', () => {
    const broken = { ...missionJson, row: { ...missionJson.row, perforatedTiles: 9 } };
    expect(v.safeParse(RowMissionSchema, broken).success).toBe(false);
  });

  it('rechaza un rack fijo con niveles repetidos', () => {
    const broken = {
      ...missionJson,
      row: {
        ...missionJson.row,
        fixedRacks: {
          C7: { servers: [{ level: 5, powerKw: 0.4 }], hidden: [{ levels: [5], powerKw: 1 }] },
        },
      },
    };
    expect(v.safeParse(RowMissionSchema, broken).success).toBe(false);
  });
});
