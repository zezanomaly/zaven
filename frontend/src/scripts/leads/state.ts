import { createStateStore } from '../../lib/state-store';
import { TableController } from '../../lib/table-controller';
import type { LaunchListRow, LeadStatusFilter } from '../../types/leads';
import type { Collection } from '../../types/catalog';

export interface LeadsState {
  currentCollections: Collection[];
  currentLeads: LaunchListRow[];
  selectedLeadToAnon: LaunchListRow | null;
  currentSlug: string;
  currentStatus: LeadStatusFilter;
}

export const leadsStore = createStateStore<LeadsState>({
  currentCollections: [],
  currentLeads: [],
  selectedLeadToAnon: null,
  currentSlug: '',
  currentStatus: 'active',
});

let tableControllerInstance: TableController<LaunchListRow> | null = null;

export function getTableController(): TableController<LaunchListRow> | null {
  return tableControllerInstance;
}

export function setTableController(ctrl: TableController<LaunchListRow> | null): void {
  tableControllerInstance = ctrl;
}

export function getCurrentCollections(): Collection[] {
  return leadsStore.getState().currentCollections as Collection[];
}

export function setCurrentCollections(cols: Collection[]): void {
  leadsStore.setState({ currentCollections: cols });
}

export function getCurrentLeads(): LaunchListRow[] {
  return leadsStore.getState().currentLeads as LaunchListRow[];
}

export function setCurrentLeads(leads: LaunchListRow[]): void {
  leadsStore.setState({ currentLeads: leads });
}

export function getSelectedLeadToAnon(): LaunchListRow | null {
  return leadsStore.getState().selectedLeadToAnon;
}

export function setSelectedLeadToAnon(lead: LaunchListRow | null): void {
  leadsStore.setState({ selectedLeadToAnon: lead });
}

export function getCurrentSlug(): string {
  return leadsStore.getState().currentSlug;
}

export function setCurrentSlug(slug: string): void {
  leadsStore.setState({ currentSlug: slug });
}

export function getCurrentStatus(): LeadStatusFilter {
  return leadsStore.getState().currentStatus;
}

export function setCurrentStatus(status: LeadStatusFilter): void {
  leadsStore.setState({ currentStatus: status });
}
