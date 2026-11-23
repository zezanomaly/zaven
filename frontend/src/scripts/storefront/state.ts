import { createStateStore } from '../../lib/state-store';
import type {
  StorefrontSectionKey,
  StorefrontSectionSettings,
  StorefrontSettingsResponse
} from '../../types/storefront';

export interface StorefrontState {
  activeSection: StorefrontSectionKey;
  settings: Record<StorefrontSectionKey, StorefrontSectionSettings> | null;
  workingDrafts: Partial<Record<StorefrontSectionKey, any>>;
  isDirty: Partial<Record<StorefrontSectionKey, boolean>>;
  hasAnyPendingDraft: boolean;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  isPublishing: boolean;
}

export const initialStorefrontState: StorefrontState = {
  activeSection: 'branding',
  settings: null,
  workingDrafts: {},
  isDirty: {},
  hasAnyPendingDraft: false,
  hasUnsavedChanges: false,
  isSaving: false,
  isPublishing: false,
};

export const storefrontStore = createStateStore<StorefrontState>(initialStorefrontState);

export function getActiveSection(): StorefrontSectionKey {
  return storefrontStore.getState().activeSection;
}

export function setActiveSection(section: StorefrontSectionKey): void {
  storefrontStore.setState({ activeSection: section });
}

export function setStorefrontSettings(response: StorefrontSettingsResponse): void {
  const workingDrafts: Partial<Record<StorefrontSectionKey, any>> = {};
  const isDirty: Partial<Record<StorefrontSectionKey, boolean>> = {};

  for (const [key, section] of Object.entries(response.sections)) {
    const k = key as StorefrontSectionKey;
    workingDrafts[k] = structuredClone(section.draft_payload);
    isDirty[k] = false;
  }

  storefrontStore.setState({
    settings: response.sections,
    workingDrafts,
    isDirty,
    hasAnyPendingDraft: response.has_any_pending_draft,
    hasUnsavedChanges: false,
  });
}

export function getSectionSettings(key: StorefrontSectionKey): StorefrontSectionSettings | null {
  const s = storefrontStore.getState().settings;
  return s ? s[key] || null : null;
}

export function getWorkingDraft<T = any>(key: StorefrontSectionKey): T | null {
  const drafts = storefrontStore.getState().workingDrafts;
  return (drafts[key] as T) || null;
}

export function updateWorkingDraft<T = any>(key: StorefrontSectionKey, updater: (prev: T) => T): void {
  const state = storefrontStore.getState();
  const current = (state.workingDrafts[key] || {}) as T;
  const updated = updater(structuredClone(current));

  const newWorkingDrafts = {
    ...state.workingDrafts,
    [key]: updated,
  };

  const newIsDirty = {
    ...state.isDirty,
    [key]: true,
  };

  const anyDirty = Object.values(newIsDirty).some(Boolean);

  storefrontStore.setState({
    workingDrafts: newWorkingDrafts,
    isDirty: newIsDirty,
    hasUnsavedChanges: anyDirty,
  });
}

export function clearSectionDirty(key: StorefrontSectionKey): void {
  const state = storefrontStore.getState();
  const newIsDirty = {
    ...state.isDirty,
    [key]: false,
  };
  const anyDirty = Object.values(newIsDirty).some(Boolean);

  storefrontStore.setState({
    isDirty: newIsDirty,
    hasUnsavedChanges: anyDirty,
  });
}

export function revertWorkingDraft(key: StorefrontSectionKey): void {
  const state = storefrontStore.getState();
  const persisted = state.settings?.[key]?.draft_payload;
  const newWorkingDrafts = {
    ...state.workingDrafts,
    ...(persisted !== undefined ? { [key]: structuredClone(persisted) } : {}),
  };
  const newIsDirty = {
    ...state.isDirty,
    [key]: false,
  };
  const anyDirty = Object.values(newIsDirty).some(Boolean);

  storefrontStore.setState({
    workingDrafts: newWorkingDrafts,
    isDirty: newIsDirty,
    hasUnsavedChanges: anyDirty,
  });
}

export function getDirtySectionKeys(): StorefrontSectionKey[] {
  const dirty = storefrontStore.getState().isDirty;
  return (Object.entries(dirty) as Array<[StorefrontSectionKey, boolean | undefined]>)
    .filter(([, isDirty]) => Boolean(isDirty))
    .map(([key]) => key);
}
