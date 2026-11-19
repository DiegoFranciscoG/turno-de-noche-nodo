import * as v from 'valibot';
import type { BackupParams } from '../sim/backup';
import type { FloorPlanParams } from '../sim/floorplan';
import type { ItsmParams } from '../sim/itsm';
import type { PowerParams } from '../sim/power';

const text = v.pipe(v.string(), v.minLength(1), v.maxLength(300));
const id = v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/));
const positive = v.pipe(v.number(), v.minValue(0.001));
const priority = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5));
const row = v.object({ alto: priority, medio: priority, bajo: priority });

/** Instalación del Nodo: circuitos eléctricos, tareas de respaldo y escenarios de incidentes. */
export const FacilitySchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    name: text,
    description: text,
    power: v.object({
      usableEnergyKWh: positive,
      generatorStartMinutes: v.pipe(v.number(), v.minValue(0)),
      rechargeKwPerHour: v.pipe(v.number(), v.minValue(0)),
      initialAtsMode: v.picklist(['auto', 'manual', 'off']),
      circuits: v.pipe(
        v.array(v.object({ id, label: text, kw: positive, critical: v.boolean() })),
        v.minLength(1),
      ),
    }),
    backup: v.object({
      jobs: v.pipe(
        v.array(
          v.object({
            id,
            label: text,
            media: v.picklist(['disco', 'cinta', 'nube']),
            offsite: v.boolean(),
            okTonight: v.boolean(),
            rerunMinutes: positive,
            failure: v.nullable(text),
            needsLink: v.optional(v.boolean()),
          }),
        ),
        v.minLength(1),
      ),
    }),
    itsm: v.object({
      matrix: v.object({ alto: row, medio: row, bajo: row }),
      categories: v.pipe(v.array(id), v.minLength(1)),
      scenarios: v.array(
        v.object({
          id,
          category: id,
          facts: v.object({
            servicesDown: v.pipe(v.number(), v.integer(), v.minValue(0)),
            securityBreach: v.boolean(),
            canWorsen: v.boolean(),
            evidenceAtRisk: v.boolean(),
          }),
        }),
      ),
      accessLog: v.array(
        v.object({
          time: v.pipe(v.string(), v.regex(/^\d{2}:\d{2}$/)),
          badge: v.pipe(v.string(), v.regex(/^\d{4}$/)),
          holder: text,
          zone: text,
          workOrder: v.nullable(text),
        }),
      ),
    }),
    /** Plano del capítulo 0: zonas con su rectángulo en un viewBox de 100 × 64. */
    floorPlan: v.object({
      description: text,
      zones: v.pipe(
        v.array(
          v.object({
            id,
            label: text,
            x: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
            y: v.pipe(v.number(), v.minValue(0), v.maxValue(64)),
            width: positive,
            height: positive,
          }),
        ),
        v.minLength(2),
        v.maxLength(8),
      ),
    }),
  }),
  v.check(
    (facility) =>
      new Set(facility.power.circuits.map((circuit) => circuit.id)).size ===
      facility.power.circuits.length,
    'hay circuitos repetidos',
  ),
  v.check(
    (facility) =>
      facility.itsm.scenarios.every((scenario) =>
        facility.itsm.categories.includes(scenario.category),
      ),
    'un incidente usa una categoría inexistente',
  ),
  v.check(
    (facility) =>
      new Set(facility.floorPlan.zones.map((zone) => zone.id)).size ===
      facility.floorPlan.zones.length,
    'hay zonas repetidas en el plano',
  ),
);

export type FacilityData = v.InferOutput<typeof FacilitySchema>;

/** Los datos validados encajan en los parámetros puros de cada simulación. */
export function facilityParams(data: FacilityData): {
  power: PowerParams;
  backup: BackupParams;
  itsm: ItsmParams;
  floorPlan: FloorPlanParams;
} {
  return { power: data.power, backup: data.backup, itsm: data.itsm, floorPlan: data.floorPlan };
}
