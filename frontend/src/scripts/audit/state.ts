import { createStateStore } from '../../lib/state-store';
import { TableController } from '../../lib/table-controller';
import type { ChangeLogEntry } from '../../types/api';

export interface AuditState {
  allEntries: ChangeLogEntry[];
}

export const auditStore = createStateStore<AuditState>({
  allEntries: [],
});

let auditControllerInstance: TableController<ChangeLogEntry> | null = null;

export function getAuditController(): TableController<ChangeLogEntry> | null {
  return auditControllerInstance;
}

export function setAuditController(ctrl: TableController<ChangeLogEntry> | null): void {
  auditControllerInstance = ctrl;
}

export function getAllEntries(): ChangeLogEntry[] {
  return auditStore.getState().allEntries as ChangeLogEntry[];
}

export function setAllEntries(entries: ChangeLogEntry[]): void {
  auditStore.setState({ allEntries: entries });
}
