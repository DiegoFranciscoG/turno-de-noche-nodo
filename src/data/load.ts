import * as v from 'valibot';
import sfxJson from '../../data/audio/sfx.json';
import missionJson from '../../data/missions/ch01-row-c.json';
import ashraeJson from '../../data/standards/ashrae-tc99-2021.json';
import charactersJson from '../../data/ui/characters.json';
import textsJson from '../../data/ui/texts.es.json';
import paletteJson from '../../data/ui/thermal-palette.json';
import {
  AshraeCatalogSchema,
  CharactersSchema,
  RowMissionSchema,
  SfxSchema,
  ThermalPaletteSchema,
  UiTextsSchema,
  type AshraeCatalogData,
  type CharactersData,
  type RowMissionData,
  type SfxData,
  type ThermalPaletteData,
  type UiTextsData,
} from './schemas';

export interface GameData {
  readonly ashrae: AshraeCatalogData;
  readonly mission: RowMissionData;
  readonly texts: UiTextsData;
  readonly characters: CharactersData;
  readonly palette: ThermalPaletteData;
  readonly sfx: SfxData;
}

/** Valida todos los datos al arrancar: un archivo mal formado detiene el juego con un error claro. */
export function loadGameData(): GameData {
  return {
    ashrae: v.parse(AshraeCatalogSchema, ashraeJson),
    mission: v.parse(RowMissionSchema, missionJson),
    texts: v.parse(UiTextsSchema, textsJson),
    characters: v.parse(CharactersSchema, charactersJson),
    palette: v.parse(ThermalPaletteSchema, paletteJson),
    sfx: v.parse(SfxSchema, sfxJson),
  };
}
