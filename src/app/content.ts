import * as v from 'valibot';
import { facilityParams, FacilitySchema } from '../data/facility-schemas';
import { AshraeCatalogSchema, NightMissionSchema, RowMissionSchema } from '../data/schemas';
import { DifficultiesSchema, ShiftSchema, toShiftDef } from '../data/shift-schemas';
import { effectiveInletRangeC } from '../sim/ashrae';
import type { GameContent } from './session';

export interface RawContent {
  readonly shift: unknown;
  readonly difficulties: unknown;
  readonly night: unknown;
  readonly facility: unknown;
  readonly ashrae: unknown;
  readonly rowMission: unknown;
}

/**
 * Valida todos los archivos de datos y arma el contenido del juego. Si un archivo está mal,
 * falla aquí con un mensaje claro, antes de empezar el turno.
 */
export function buildContent(raw: RawContent): GameContent {
  const shift = toShiftDef(v.parse(ShiftSchema, raw.shift));
  const difficulties = v.parse(DifficultiesSchema, raw.difficulties).difficulties;
  const night = v.parse(NightMissionSchema, raw.night).night;
  const facility = facilityParams(v.parse(FacilitySchema, raw.facility));
  const ashrae = v.parse(AshraeCatalogSchema, raw.ashrae);
  const rowMission = v.parse(RowMissionSchema, raw.rowMission);
  const range = effectiveInletRangeC(
    ashrae,
    rowMission.objective.thermalClass,
    rowMission.site.altitudeM,
  );
  return {
    shift,
    night,
    ...facility,
    thermal: { spec: rowMission.row, range },
    difficulties,
  };
}
