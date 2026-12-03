import { shuffledOptions, type ExerciseDef } from '../sim/exercises';
import { create } from './dom';

/**
 * Dibuja un ejercicio de la hoja de turno: las tablas que hay que leer, la pregunta y una opción
 * por botón (en un orden que depende de la semilla). Resuelto, muestra qué se confirmó.
 * Sin reglas del juego: la respuesta la juzga la sesión.
 */
export function renderExercise(
  exercise: ExerciseDef,
  seed: number,
  solved: boolean,
  onAnswer: (optionId: string) => void,
): HTMLElement {
  const card = create('article', {
    className: 'exercise',
    attrs: { 'data-exercise': exercise.id, 'data-solved': String(solved) },
  });
  card.append(create('h3', { className: 'exercise-title', text: exercise.title }));
  for (const table of exercise.tables) {
    const element = create('table', { className: 'exercise-table' });
    element.append(create('caption', { text: table.caption }));
    const head = create('tr');
    for (const column of table.columns) {
      head.append(create('th', { text: column, attrs: { scope: 'col' } }));
    }
    const body = create('tbody');
    for (const row of table.rows) {
      const line = create('tr');
      for (const value of row) line.append(create('td', { text: value }));
      body.append(line);
    }
    const thead = create('thead');
    thead.append(head);
    element.append(thead, body);
    card.append(element);
  }
  card.append(create('p', { className: 'exercise-prompt', text: exercise.prompt }));
  if (solved) {
    card.append(create('p', { className: 'exercise-done', text: exercise.done }));
    return card;
  }
  const group = create('div', {
    className: 'exercise-options',
    attrs: { role: 'group', 'aria-label': exercise.prompt },
  });
  for (const option of shuffledOptions(exercise, seed)) {
    const button = create('button', {
      className: 'exercise-option',
      text: option.label,
      attrs: { type: 'button' },
    });
    button.addEventListener('click', () => onAnswer(option.id));
    group.append(button);
  }
  card.append(group);
  return card;
}
