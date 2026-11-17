import { createStateStore } from '../../lib/state-store';
import type { Color } from '../../types/catalog';

export interface ColorsState {
  colorsList: Color[];
  editingColorCode: string | null;
}

export const colorsStore = createStateStore<ColorsState>({
  colorsList: [],
  editingColorCode: null,
});

export function getColorsList(): Color[] {
  return colorsStore.getState().colorsList as Color[];
}

export function setColorsList(list: Color[]): void {
  colorsStore.setState({ colorsList: list });
}

export function getEditingColorCode(): string | null {
  return colorsStore.getState().editingColorCode;
}

export function setEditingColorCode(code: string | null): void {
  colorsStore.setState({ editingColorCode: code });
}
