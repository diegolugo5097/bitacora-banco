import type { ParentTask, QuarterId } from './task.types';

export type { QuarterId } from './task.types';

export interface Quarter {
  id: QuarterId;
  label: string;
}

/** Pestañas de trimestre, en el orden en que se muestran. */
export const QUARTERS: Quarter[] = [
  { id: 'anterior', label: 'Q - Anterior' },
  { id: 'actual', label: 'Q - Actual' },
];

/** Las tareas registradas antes de existir las pestañas pertenecen a "Q - Anterior". */
export const LEGACY_QUARTER: QuarterId = 'anterior';

export const isQuarterId = (value: unknown): value is QuarterId => QUARTERS.some((quarter) => quarter.id === value);

/** Trimestre de una tarea padre; sus hijas siempre van con ella. */
export function quarterOf(parent: Pick<ParentTask, 'quarter'>): QuarterId {
  return parent.quarter ?? LEGACY_QUARTER;
}
