/**
 * Store reactivo, máquina de 3 estados editoriales (`Publicado`,
 * `Cambios locales sin guardar`, `Borrador pendiente de publicar`) y recuperación
 * temporal de sesión por operador para /admin/pages (034-storefront-pages-cms).
 *
 * Cumple FR-010, FR-013 y FR-014.
 */
import type {
  PageEditorialStatus,
  StorefrontPageKey,
  StorefrontPageOut,
  StorefrontPagePayloadMap,
  StorefrontPagesResponse,
} from '../../types/pages';

export const PAGE_KEYS_ORDER: readonly StorefrontPageKey[] = [
  'nosotros',
  'contacto',
  'preguntas_frecuentes',
  'politica_de_privacidad',
  'terminos_y_condiciones',
];

export const PAGE_LABELS: Record<StorefrontPageKey, string> = {
  nosotros: 'Nosotros',
  contacto: 'Contacto',
  preguntas_frecuentes: 'Preguntas Frecuentes',
  politica_de_privacidad: 'Política de Privacidad',
  terminos_y_condiciones: 'Términos y Condiciones',
};

export const PAGES_PUBLISHED_SIGNAL_KEY = 'zaven:pages:published_at';
const RECOVERY_PREFIX = 'zaven:pages:recovery:';

export interface PagesRecoveryEnvelope {
  operator: string;
  activePage: StorefrontPageKey;
  savedAt: string;
  drafts: Partial<StorefrontPagePayloadMap>;
}

export interface PagesEditorState {
  activePage: StorefrontPageKey;
  loading: boolean;
  error: string | null;
  serverData: StorefrontPagesResponse | null;
  workingDrafts: Partial<StorefrontPagePayloadMap>;
  dirtyPages: Set<StorefrontPageKey>;
  previewTheme: 'dark' | 'light';
  focusRetractoRequested: boolean;
  legalRenumberNoticePages: Set<StorefrontPageKey>;
  contactPhoneChanged: boolean;
}

type StateListener = (state: PagesEditorState) => void;

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createInitialState(): PagesEditorState {
  return {
    activePage: 'nosotros',
    loading: true,
    error: null,
    serverData: null,
    workingDrafts: {},
    dirtyPages: new Set<StorefrontPageKey>(),
    previewTheme: 'dark',
    focusRetractoRequested: false,
    legalRenumberNoticePages: new Set<StorefrontPageKey>(),
    contactPhoneChanged: false,
  };
}

let state: PagesEditorState = createInitialState();
const listeners = new Set<StateListener>();

function emit(): void {
  listeners.forEach((fn) => fn(state));
}

export function subscribePagesState(listener: StateListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPagesState(): PagesEditorState {
  return state;
}

export function resetPagesState(): void {
  state = createInitialState();
  emit();
}

export function setPagesLoading(loading: boolean): void {
  state.loading = loading;
  emit();
}

export function setPagesError(error: string | null): void {
  state.error = error;
  emit();
}

export function setActivePage(pageKey: StorefrontPageKey, focusRetracto = false): void {
  state.activePage = pageKey;
  state.focusRetractoRequested = focusRetracto && pageKey === 'terminos_y_condiciones';
  emit();
}

export function clearFocusRetractoRequest(): void {
  state.focusRetractoRequested = false;
}

export function setPreviewTheme(theme: 'dark' | 'light'): void {
  state.previewTheme = theme;
  emit();
}

export function setServerPagesResponse(
  response: StorefrontPagesResponse,
  preserveDirtyLocal = false
): void {
  state.serverData = deepClone(response);
  state.error = null;

  for (const key of PAGE_KEYS_ORDER) {
    if (preserveDirtyLocal && state.dirtyPages.has(key) && state.workingDrafts[key]) {
      continue;
    }
    const entry = response.pages[key];
    if (entry) {
      (state.workingDrafts as Record<string, unknown>)[key] = deepClone(entry.draft_payload);
      state.dirtyPages.delete(key);
    }
  }
  state.contactPhoneChanged = false;
  emit();
}

export function applySavedServerPage<K extends StorefrontPageKey>(
  pageOut: StorefrontPageOut<K>
): void {
  if (!state.serverData) return;
  (state.serverData.pages as Record<string, StorefrontPageOut>)[pageOut.page_key] = deepClone(pageOut);
  state.serverData.has_any_pending_draft = Object.values(state.serverData.pages).some(
    (p) => p.has_pending_draft
  );
  (state.workingDrafts as Record<string, unknown>)[pageOut.page_key] = deepClone(pageOut.draft_payload);
  state.dirtyPages.delete(pageOut.page_key);
  if (pageOut.page_key === 'contacto') {
    const pubPhone = state.serverData.pages.contacto.published_payload.whatsapp.phone_display;
    const contactDraft = pageOut.draft_payload as StorefrontPagePayloadMap['contacto'];
    state.contactPhoneChanged = contactDraft.whatsapp.phone_display !== pubPhone;
  }
  emit();
}

export function getServerPage<K extends StorefrontPageKey>(
  pageKey: K
): StorefrontPageOut<K> | null {
  return (state.serverData?.pages[pageKey] as StorefrontPageOut<K>) ?? null;
}

export function getWorkingDraft<K extends StorefrontPageKey>(
  pageKey: K
): StorefrontPagePayloadMap[K] | null {
  return (state.workingDrafts[pageKey] as StorefrontPagePayloadMap[K]) ?? null;
}

export function updateWorkingDraft<K extends StorefrontPageKey>(
  pageKey: K,
  updater: (draft: StorefrontPagePayloadMap[K]) => StorefrontPagePayloadMap[K] | void
): void {
  const current = state.workingDrafts[pageKey] as StorefrontPagePayloadMap[K] | undefined;
  if (!current) return;

  const clone = deepClone(current);
  const result = updater(clone);
  const next = (result ?? clone) as StorefrontPagePayloadMap[K];
  (state.workingDrafts as Record<string, unknown>)[pageKey] = next;

  const serverDraft = state.serverData?.pages[pageKey]?.draft_payload;
  const differsFromSavedDraft = JSON.stringify(next) !== JSON.stringify(serverDraft);
  if (differsFromSavedDraft) {
    state.dirtyPages.add(pageKey);
  } else {
    state.dirtyPages.delete(pageKey);
  }

  if (pageKey === 'contacto' && state.serverData) {
    const pubPhone = state.serverData.pages.contacto.published_payload.whatsapp.phone_display;
    const nextContact = next as StorefrontPagePayloadMap['contacto'];
    state.contactPhoneChanged = nextContact.whatsapp.phone_display.trim() !== pubPhone.trim();
  }

  emit();
}

export function markLegalRenumberNotice(pageKey: 'politica_de_privacidad' | 'terminos_y_condiciones'): void {
  state.legalRenumberNoticePages.add(pageKey);
  emit();
}

export function clearLegalRenumberNotice(pageKey: StorefrontPageKey): void {
  state.legalRenumberNoticePages.delete(pageKey);
  emit();
}

export function revertLocalEdits(pageKey: StorefrontPageKey): void {
  const server = state.serverData?.pages[pageKey];
  if (!server) return;
  (state.workingDrafts as Record<string, unknown>)[pageKey] = deepClone(server.draft_payload);
  state.dirtyPages.delete(pageKey);
  state.legalRenumberNoticePages.delete(pageKey);
  if (pageKey === 'contacto') {
    state.contactPhoneChanged = false;
  }
  emit();
}

export function getPageEditorialStatus(pageKey: StorefrontPageKey): PageEditorialStatus {
  if (state.dirtyPages.has(pageKey)) {
    return 'local_unsaved';
  }
  const server = state.serverData?.pages[pageKey];
  if (server?.has_pending_draft) {
    return 'pending_draft';
  }
  return 'published';
}

export function getGlobalEditorialStatus(): PageEditorialStatus {
  if (state.dirtyPages.size > 0) {
    return 'local_unsaved';
  }
  if (state.serverData?.has_any_pending_draft) {
    return 'pending_draft';
  }
  return 'published';
}

export function hasUnsavedChanges(pageKey?: StorefrontPageKey): boolean {
  if (pageKey) return state.dirtyPages.has(pageKey);
  return state.dirtyPages.size > 0;
}

export function getPendingRevisionMap(): Partial<Record<StorefrontPageKey, string>> {
  const map: Partial<Record<StorefrontPageKey, string>> = {};
  if (!state.serverData) return map;
  for (const key of PAGE_KEYS_ORDER) {
    const entry = state.serverData.pages[key];
    if (entry && entry.has_pending_draft) {
      map[key] = entry.revision_id;
    }
  }
  return map;
}

export function notifyPagesPublished(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PAGES_PUBLISHED_SIGNAL_KEY, String(Date.now()));
  } catch {
    // Ignorar restricciones de modo privado/cuota
  }
}

// ============================================================================
// Recuperación temporal de sesión por operador con purga cruzada (FR-014)
// ============================================================================

function normalizeOperatorKey(operatorEmail: string): string {
  return operatorEmail.trim().toLowerCase();
}

export function saveSessionRecovery(operatorEmail: string | null): boolean {
  if (!operatorEmail || typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    return false;
  }
  if (state.dirtyPages.size === 0) return false;

  const drafts: Partial<StorefrontPagePayloadMap> = {};
  state.dirtyPages.forEach((key) => {
    const draft = state.workingDrafts[key];
    if (draft) {
      (drafts as Record<string, unknown>)[key] = deepClone(draft);
    }
  });

  const normalized = normalizeOperatorKey(operatorEmail);
  const envelope: PagesRecoveryEnvelope = {
    operator: normalized,
    activePage: state.activePage,
    savedAt: new Date().toISOString(),
    drafts,
  };
  try {
    sessionStorage.setItem(`${RECOVERY_PREFIX}${normalized}`, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

/**
 * Purga cualquier respaldo de recuperación que no pertenezca al operador actual
 * (o todos los respaldos si `keepOperatorEmail` es null, p. ej. al cerrar sesión).
 */
export function purgeSessionRecovery(keepOperatorEmail: string | null = null): void {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return;
  const keepKey = keepOperatorEmail
    ? `${RECOVERY_PREFIX}${normalizeOperatorKey(keepOperatorEmail)}`
    : null;

  const toRemove: string[] = [];
  for (let i = 0; i < sessionStorage.length; i += 1) {
    const k = sessionStorage.key(i);
    if (k && k.startsWith(RECOVERY_PREFIX) && k !== keepKey) {
      toRemove.push(k);
    }
  }
  toRemove.forEach((k) => sessionStorage.removeItem(k));
}

/**
 * Restaura cambios temporales solo si coinciden exactamente con el operador autenticado.
 * Cualquier respaldo perteneciente a una cuenta distinta se purga inmediatamente (FR-014).
 */
export function restoreSessionRecoveryForOperator(
  operatorEmail: string | null
): StorefrontPageKey[] {
  if (!operatorEmail || typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    purgeSessionRecovery(null);
    return [];
  }

  const normalized = normalizeOperatorKey(operatorEmail);
  // Purgar inmediatamente datos temporales de cualquier otra cuenta
  purgeSessionRecovery(normalized);

  const storageKey = `${RECOVERY_PREFIX}${normalized}`;
  const raw = sessionStorage.getItem(storageKey);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as PagesRecoveryEnvelope;
    if (!parsed || parsed.operator !== normalized || !parsed.drafts) {
      sessionStorage.removeItem(storageKey);
      return [];
    }

    const restoredKeys: StorefrontPageKey[] = [];
    for (const key of PAGE_KEYS_ORDER) {
      const recovered = parsed.drafts[key];
      if (recovered) {
        (state.workingDrafts as Record<string, unknown>)[key] = deepClone(recovered);
        state.dirtyPages.add(key);
        restoredKeys.push(key);
      }
    }
    if (parsed.activePage && PAGE_KEYS_ORDER.includes(parsed.activePage)) {
      state.activePage = parsed.activePage;
    }

    sessionStorage.removeItem(storageKey);
    if (restoredKeys.length > 0) {
      emit();
    }
    return restoredKeys;
  } catch {
    sessionStorage.removeItem(storageKey);
    return [];
  }
}
