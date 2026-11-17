import * as v from 'valibot';

const finite = v.pipe(v.number(), v.finite());
const nonNegative = v.pipe(finite, v.minValue(0));
const positive = v.pipe(finite, v.minValue(0.01));
const nonNegativeInt = v.pipe(v.number(), v.integer(), v.minValue(0));
const positiveInt = v.pipe(v.number(), v.integer(), v.minValue(1));

const RangeCSchema = v.pipe(
  v.object({ min: finite, max: finite }),
  v.check((range) => range.min < range.max, 'min debe ser menor que max'),
);

const CountRangeSchema = v.pipe(
  v.object({ min: nonNegativeInt, max: nonNegativeInt }),
  v.check((range) => range.min <= range.max, 'min no puede ser mayor que max'),
);

export const ThermalClassIdSchema = v.picklist(['A1', 'A2', 'A3', 'A4', 'H1']);

const AshraeClassSchema = v.pipe(
  v.object({
    recommendedC: RangeCSchema,
    allowableC: RangeCSchema,
    deratingMetersPerC: v.pipe(finite, v.minValue(1)),
  }),
  v.check(
    (cls) =>
      cls.allowableC.min <= cls.recommendedC.min && cls.recommendedC.max <= cls.allowableC.max,
    'el rango permitido debe contener al recomendado',
  ),
);

/** Catálogo térmico de ASHRAE TC 9.9 (F27). */
export const AshraeCatalogSchema = v.object({
  schemaVersion: v.literal(1),
  source: v.pipe(v.string(), v.minLength(10)),
  general: v.object({
    deratingStartM: nonNegative,
    deratedPrecedenceAboveM: nonNegative,
    maxAltitudeM: positive,
    maxChangeC: v.object({ perHour: positive, per15Min: positive }),
  }),
  humidity: v.object({
    dewPointMinC: finite,
    dewPointMaxC: finite,
    rhMaxLowPollutionPct: v.pipe(finite, v.minValue(0), v.maxValue(100)),
    rhMaxHighPollutionPct: v.pipe(finite, v.minValue(0), v.maxValue(100)),
    lowPollutionCorrosionAPerMonth: v.object({ silver: positive, copper: positive }),
  }),
  classes: v.object({
    A1: AshraeClassSchema,
    A2: AshraeClassSchema,
    A3: AshraeClassSchema,
    A4: AshraeClassSchema,
    H1: AshraeClassSchema,
  }),
});

const ThermalParamsSchema = v.object({
  supplyAirC: finite,
  stratificationCPerLevel: nonNegative,
  aboveThrowCPerLevel: nonNegative,
  spillThrowLevels: nonNegativeInt,
  tileCapacityKw: positive,
  leakCPerKw: nonNegative,
  leakRiseLevels: nonNegativeInt,
  surfaceSelfHeatingCPerKw: nonNegative,
  sensorResolutionC: positive,
});

const FixedRackSchema = v.object({
  servers: v.array(v.object({ level: nonNegativeInt, powerKw: positive })),
  hidden: v.array(
    v.object({ levels: v.pipe(v.array(nonNegativeInt), v.minLength(1)), powerKw: positive }),
  ),
});

const GenerationSchema = v.object({
  serversPerRack: CountRangeSchema,
  serverPowerKw: v.pipe(
    v.object({ min: positive, max: positive, step: positive }),
    v.check((power) => power.min <= power.max, 'min no puede ser mayor que max'),
  ),
  tallRacks: CountRangeSchema,
  tallFromLevel: positiveInt,
  initiallyBlankedProbability: v.pipe(finite, v.minValue(0), v.maxValue(1)),
  minInitialViolations: positiveInt,
  maxAttempts: positiveInt,
});

const HintSchema = v.object({
  level: v.picklist([1, 2, 3]),
  text: v.pipe(v.string(), v.minLength(1), v.maxLength(280)),
});

function fixedLevelsAreValid(
  levels: number,
  racks: Record<string, v.InferOutput<typeof FixedRackSchema>>,
): boolean {
  return Object.values(racks).every((rack) => {
    const used = [
      ...rack.servers.map((server) => server.level),
      ...rack.hidden.flatMap((device) => device.levels),
    ];
    return used.every((level) => level < levels) && new Set(used).size === used.length;
  });
}

/** Misión de una fila de racks (capítulo 1 en el prototipo). */
export const RowMissionSchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    id: v.pipe(v.string(), v.regex(/^ch\d{2}-[a-z0-9-]+$/)),
    chapter: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8)),
    title: v.pipe(v.string(), v.minLength(1)),
    seedPrefix: v.pipe(v.string(), v.regex(/^C\d$/)),
    site: v.object({
      name: v.pipe(v.string(), v.minLength(1)),
      altitudeM: v.pipe(finite, v.minValue(0), v.maxValue(3050)),
    }),
    objective: v.object({
      kind: v.literal('allRegisteredInletsInRange'),
      thermalClass: ThermalClassIdSchema,
      mandatory: v.boolean(),
    }),
    row: v.object({
      rackIds: v.pipe(v.array(v.pipe(v.string(), v.regex(/^[A-D]\d{1,2}$/))), v.minLength(2)),
      levels: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(42)),
      perforatedTiles: positiveInt,
      fixedRacks: v.record(v.string(), FixedRackSchema),
      generation: GenerationSchema,
      thermal: ThermalParamsSchema,
    }),
    hints: v.pipe(v.array(HintSchema), v.length(3)),
  }),
  v.check(
    (mission) => mission.row.perforatedTiles <= mission.row.rackIds.length,
    'hay más baldosas perforadas que racks',
  ),
  v.check(
    (mission) =>
      Object.keys(mission.row.fixedRacks).every((id) => mission.row.rackIds.includes(id)),
    'un rack fijo no existe en la fila',
  ),
  v.check(
    (mission) => fixedLevelsAreValid(mission.row.levels, mission.row.fixedRacks),
    'los niveles de un rack fijo se salen del rack o se repiten',
  ),
  v.check(
    (mission) => mission.row.generation.tallFromLevel < mission.row.levels,
    'tallFromLevel debe estar dentro del rack',
  ),
);

export type AshraeCatalogData = v.InferOutput<typeof AshraeCatalogSchema>;
export type RowMissionData = v.InferOutput<typeof RowMissionSchema>;
