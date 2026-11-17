import { createStateStore } from '../../lib/state-store';
import { TableController } from '../../lib/table-controller';
import type { Collection } from '../../types/catalog';

export interface CollectionsState {
  currentCollections: Collection[];
}

export const collectionsStore = createStateStore<CollectionsState>({
  currentCollections: [],
});

let tableControllerInstance: TableController<Collection> | null = null;

export function getTableController(): TableController<Collection> | null {
  return tableControllerInstance;
}

export function setTableController(ctrl: TableController<Collection> | null): void {
  tableControllerInstance = ctrl;
}

export function getCurrentCollections(): Collection[] {
  return collectionsStore.getState().currentCollections as Collection[];
}

export function setCurrentCollections(cols: Collection[]): void {
  collectionsStore.setState({ currentCollections: cols });
}
