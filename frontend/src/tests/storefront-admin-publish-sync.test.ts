// @vitest-environment jsdom
/**
 * Suite TDD para validar la integridad del flujo administrativo de /admin/storefront:
 * - Auto-guardado de cambios no guardados antes de ejecutar preflight y publicación.
 * - Señalización multi-pestaña (localStorage) tras publicar para hidratación instantánea en Storefront.
 * - Reversión real del workingDraft al descartar navegación sin guardar.
 * - Actualización inmediata del badge global al editar campos.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { api } from '../lib/api';
import { DemoStorage } from '../lib/demo-storage';
import { SessionManager } from '../lib/session';
import {
  storefrontStore,
  initialStorefrontState,
  setStorefrontSettings,
  setActiveSection,
  updateWorkingDraft,
  getWorkingDraft,
} from '../scripts/storefront/state';
import { initStorefrontListeners } from '../scripts/storefront/init';
import { STOREFRONT_PUBLISHED_SIGNAL_KEY } from '../lib/storefront-hydrator';
import type { BenefitsSectionPayload, SeoSectionPayload } from '../types/storefront';

function mountAdminStorefrontDom(): void {
  document.body.innerHTML = `
    <span id="storefront-global-badge" class="badge badge-success">Publicado</span>
    <button id="btn-save-draft" type="button">Guardar Borrador</button>
    <button id="btn-discard-draft" type="button">Descartar</button>
    <button id="btn-publish-all" type="button">Publicar Cambios</button>
    <nav>
      <button type="button" data-storefront-tab="branding">Branding</button>
      <button type="button" data-storefront-tab="seo">Metadatos SEO</button>
      <button type="button" data-storefront-tab="benefits">Benefits</button>
      <button type="button" data-storefront-tab="hero">Hero</button>
    </nav>
    <section data-section-panel="branding"><div id="branding-editor-container"></div></section>
    <section data-section-panel="seo"><div id="seo-editor-container"></div></section>
    <section data-section-panel="benefits"><div id="benefits-editor-container"></div></section>
    <section data-section-panel="hero"><div id="hero-editor-container"></div></section>
    <dialog id="modal-confirm-discard">
      <button id="btn-cancel-discard" type="button">Cancelar</button>
      <button id="btn-confirm-discard" type="button">Confirmar</button>
    </dialog>
    <dialog id="modal-unsaved-warning">
      <button id="btn-cancel-navigation" type="button">Permanecer</button>
      <button id="btn-proceed-navigation" type="button">Continuar sin guardar</button>
    </dialog>
    <dialog id="modal-publish-audit">
      <span id="audit-status-badge"></span>
      <span id="audit-progress-counter"></span>
      <div id="audit-error-banner" class="hidden"><span id="audit-error-message"></span></div>
      <ul id="audit-checklist-list"></ul>
      <div id="audit-diffs-container"></div>
      <button id="btn-cancel-publish" type="button">Cancelar</button>
      <button id="btn-confirm-publish" type="button">Confirmar y Publicar</button>
    </dialog>
  `;
}

describe('Admin Storefront Publish & Sync Guarantees', () => {
  beforeEach(() => {
    mountAdminStorefrontDom();
    sessionStorage.clear();
    localStorage.clear();
    SessionManager.setDemoSession('operador@zaven.co');
    DemoStorage.reset();
    storefrontStore.setState(initialStorefrontState);
    setStorefrontSettings(DemoStorage.getStorefrontSettings());
    initStorefrontListeners();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('auto-guarda cambios sucios en memoria antes de ejecutar auditoría preflight al pulsar Publicar Cambios', async () => {
    setActiveSection('benefits');
    updateWorkingDraft<BenefitsSectionPayload>('benefits', (prev) => ({
      ...prev,
      title: 'TÍTULO EDITADO SIN PULSAR GUARDAR BORRADOR',
    }));

    expect(storefrontStore.getState().isDirty.benefits).toBe(true);
    expect(document.getElementById('storefront-global-badge')?.textContent).toBe('Cambios sin publicar');

    const saveSpy = vi.spyOn(api, 'saveStorefrontDraft');
    const preflightSpy = vi.spyOn(api, 'getStorefrontPreflight');

    const btnPublish = document.getElementById('btn-publish-all') as HTMLButtonElement;
    btnPublish.click();

    await vi.waitFor(() => {
      expect(preflightSpy).toHaveBeenCalledTimes(1);
    });

    // Debe haber guardado el borrador sucio ANTES del preflight
    expect(saveSpy).toHaveBeenCalledWith(
      'benefits',
      expect.objectContaining({ title: 'TÍTULO EDITADO SIN PULSAR GUARDAR BORRADOR' }),
      expect.any(String)
    );
    expect(storefrontStore.getState().isDirty.benefits).toBe(false);

    // Y el botón de confirmar publicación debe quedar habilitado (can_publish === true)
    const btnConfirm = document.getElementById('btn-confirm-publish') as HTMLButtonElement;
    expect(btnConfirm.hasAttribute('disabled')).toBe(false);

    // Confirmar publicación debe persistir en published_payload y emitir señal en localStorage
    btnConfirm.click();
    await vi.waitFor(() => {
      expect(localStorage.getItem(STOREFRONT_PUBLISHED_SIGNAL_KEY)).not.toBeNull();
    });

    const publishedLive = DemoStorage.getStorefrontContent();
    expect(publishedLive.benefits.title).toBe('TÍTULO EDITADO SIN PULSAR GUARDAR BORRADOR');
  });

  it('revierte workingDraft al draft guardado cuando el operador confirma "Continuar sin guardar"', () => {
    setActiveSection('benefits');
    const originalTitle = getWorkingDraft<BenefitsSectionPayload>('benefits')?.title;

    updateWorkingDraft<BenefitsSectionPayload>('benefits', (prev) => ({
      ...prev,
      title: 'CAMBIO TEMPORAL DESCARTADO',
    }));
    expect(getWorkingDraft<BenefitsSectionPayload>('benefits')?.title).toBe('CAMBIO TEMPORAL DESCARTADO');

    // Cambiar a la pestaña hero dispara modal de advertencia
    const heroTab = document.querySelector<HTMLButtonElement>('[data-storefront-tab="hero"]')!;
    heroTab.click();

    const btnProceed = document.getElementById('btn-proceed-navigation') as HTMLButtonElement;
    btnProceed.click();

    expect(storefrontStore.getState().isDirty.benefits).toBe(false);
    expect(getWorkingDraft<BenefitsSectionPayload>('benefits')?.title).toBe(originalTitle);
  });

  it('auto-guarda y publica cambios en Metadatos SEO desde la pestaña seo', async () => {
    setActiveSection('seo');
    updateWorkingDraft<SeoSectionPayload>('seo', (prev) => ({
      ...prev,
      title: 'ZAVEN · SEO Actualizado en Admin',
      description: 'Meta descripción actualizada desde el panel de Storefront.',
    }));

    const btnPublish = document.getElementById('btn-publish-all') as HTMLButtonElement;
    btnPublish.click();

    const btnConfirm = document.getElementById('btn-confirm-publish') as HTMLButtonElement;
    await vi.waitFor(() => {
      expect(btnConfirm.hasAttribute('disabled')).toBe(false);
    });

    btnConfirm.click();
    await vi.waitFor(() => {
      expect(DemoStorage.getStorefrontContent().seo.title).toBe('ZAVEN · SEO Actualizado en Admin');
    });
    expect(DemoStorage.getStorefrontContent().seo.description).toBe(
      'Meta descripción actualizada desde el panel de Storefront.'
    );
  });
});
