import { createStateStore } from '../../lib/state-store';
import { TableController } from '../../lib/table-controller';
import type { InventoryLevel, InventoryMovement } from '../../types/inventory';

export interface InventoryState {
  allLevels: InventoryLevel[];
  allMovements: InventoryMovement[];
  activeLevel: InventoryLevel | null;
}

export const inventoryStore = createStateStore<InventoryState>({
  allLevels: [],
  allMovements: [],
  activeLevel: null,
});

let levelsControllerInstance: TableController<InventoryLevel> | null = null;
let movementsControllerInstance: TableController<InventoryMovement> | null = null;

export function getLevelsController(): TableController<InventoryLevel> | null {
  return levelsControllerInstance;
}

export function setLevelsController(ctrl: TableController<InventoryLevel> | null): void {
  levelsControllerInstance = ctrl;
}

export function getMovementsController(): TableController<InventoryMovement> | null {
  return movementsControllerInstance;
}

export function setMovementsController(ctrl: TableController<InventoryMovement> | null): void {
  movementsControllerInstance = ctrl;
}

export function getAllLevels(): InventoryLevel[] {
  return inventoryStore.getState().allLevels as InventoryLevel[];
}

export function setAllLevels(levels: InventoryLevel[]): void {
  inventoryStore.setState({ allLevels: levels });
}

export function getAllMovements(): InventoryMovement[] {
  return inventoryStore.getState().allMovements as InventoryMovement[];
}

export function setAllMovements(movements: InventoryMovement[]): void {
  inventoryStore.setState({ allMovements: movements });
}

export function getActiveLevel(): InventoryLevel | null {
  return inventoryStore.getState().activeLevel;
}

export function setActiveLevel(level: InventoryLevel | null): void {
  inventoryStore.setState({ activeLevel: level });
}
