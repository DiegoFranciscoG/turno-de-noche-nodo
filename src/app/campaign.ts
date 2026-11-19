import { fillTemplate } from './format';

/**
 * Campaña: qué turnos se pueden elegir en el menú y cómo se llaman los nudos del guion que el
 * juego abre en cada momento (docs/guion.md). Puro: sin DOM ni archivos.
 */

export interface ChapterSummary {
  readonly number: number;
  readonly id: string;
  readonly title: string;
}

/** Un turno del menú: un capítulo de la campaña o el turno de práctica. */
export interface CampaignOption {
  readonly id: string;
  readonly label: string;
  /** Si todavía no se puede jugar, se muestra como "próximamente". */
  readonly playable: boolean;
}

/** Los capítulos en orden y, al final, el turno de práctica. */
export function campaignOptions(
  chapters: readonly ChapterSummary[],
  playable: ReadonlySet<string>,
  practice: { readonly id: string; readonly title: string },
  chapterLabel: string,
): CampaignOption[] {
  return [
    ...[...chapters]
      .sort((a, b) => a.number - b.number)
      .map((chapter) => ({
        id: chapter.id,
        label: fillTemplate(chapterLabel, { number: chapter.number, title: chapter.title }),
        playable: playable.has(chapter.id),
      })),
    { id: practice.id, label: practice.title, playable: true },
  ];
}

/** El turno pedido si se puede jugar; si no, el primero que se pueda (nunca queda sin turno). */
export function chosenOption(options: readonly CampaignOption[], wanted: string): CampaignOption {
  const playable = options.filter((option) => option.playable);
  const first = playable[0];
  if (!first) throw new RangeError('No hay ningún turno para jugar');
  return playable.find((option) => option.id === wanted) ?? first;
}

const knotName = (text: string): string => text.replaceAll('-', '_');

/** Nudo que se abre cuando empieza una misión ("zones-map" → "zones_map"). */
export function missionKnot(missionId: string): string {
  return knotName(missionId);
}

/** Nudo opcional al cumplir un paso: "<misión>_<paso>" ("tour", "electrical-room"). */
export function stepKnot(missionId: string, stepId: string): string {
  return knotName(`${missionId}_${stepId}`);
}

/** Nudo opcional al cumplir una misión: "<misión>_done". */
export function doneKnot(missionId: string): string {
  return knotName(`${missionId}_done`);
}
