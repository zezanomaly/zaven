/**
 * Pruebas unitarias de estado editorial, protecciones legales (#retracto / #cuidados),
 * concurrencia 409, recuperación de sesión por operador, barra guiada y Modo Demostración
 * para /admin/pages (034-storefront-pages-cms · US1..US6).
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  applySavedServerPage,
  getGlobalEditorialStatus,
  getPageEditorialStatus,
  getPagesState,
  getWorkingDraft,
  purgeSessionRecovery,
  resetPagesState,
  restoreSessionRecoveryForOperator,
  saveSessionRecovery,
  setActivePage,
  setServerPagesResponse,
  updateWorkingDraft,
} from './state';
import { renderStructuredDraftPreview } from './preview';
import { insertMarkdownLinkIntoTextarea, wrapTextareaSelection } from './rich-text-toolbar';
import { renderAllPageEditors, renderCharacterCounterHtml } from './render';
import { initPagesModule } from './init';
import { buildInitialStorefrontPagesSettings } from '../../lib/pages-seeds';
import { DemoStorage } from '../../lib/demo-storage';
import { SessionManager } from '../../lib/session';

describe('admin/pages — Máquina de 3 estados, #retracto, #cuidados, 409, sesión y Demo Mode', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    sessionStorage.clear();
    localStorage.clear();
    resetPagesState();
    vi.restoreAllMocks();
  });

  it('US1: máquina de 3 estados (Publicado -> Cambios locales -> Borrador pendiente -> Publicado)', () => {
    const initial = buildInitialStorefrontPagesSettings();
    setServerPagesResponse(initial);

    expect(getPageEditorialStatus('nosotros')).toBe('published');
    expect(getGlobalEditorialStatus()).toBe('published');

    updateWorkingDraft('nosotros', (d) => {
      d.hero.title = 'Nuevo Título Editorial';
    });
    expect(getPageEditorialStatus('nosotros')).toBe('local_unsaved');
    expect(getGlobalEditorialStatus()).toBe('local_unsaved');

    const saved = DemoStorage.saveStorefrontPageDraft(
      'nosotros',
      getWorkingDraft('nosotros')!,
      initial.pages.nosotros.revision_id
    );
    applySavedServerPage(saved);
    expect(getPageEditorialStatus('nosotros')).toBe('pending_draft');

    // Al restaurar el valor idéntico al publicado y guardar, retorna a Publicado automáticamente
    updateWorkingDraft('nosotros', (d) => {
      d.hero.title = initial.pages.nosotros.published_payload.hero.title;
    });
    const backToPublished = DemoStorage.saveStorefrontPageDraft(
      'nosotros',
      getWorkingDraft('nosotros')!,
      saved.revision_id
    );
    applySavedServerPage(backToPublished);
    expect(getPageEditorialStatus('nosotros')).toBe('published');
  });

  it('US1: alerta preventiva de contador de caracteres al superar 90% y vista previa Claro/Oscuro', () => {
    const counterLow = renderCharacterCounterHtml(50, 100);
    expect(counterLow).not.toContain('counter-warning');
    const counter90 = renderCharacterCounterHtml(92, 100);
    expect(counter90).toContain('counter-warning');
    expect(counter90).toContain('92 / 100');

    const initial = buildInitialStorefrontPagesSettings();
    const container = document.createElement('div');
    renderStructuredDraftPreview(container, 'nosotros', initial.pages.nosotros.draft_payload, 'light');
    expect(container.getAttribute('data-preview-theme')).toBe('light');
    expect(container.querySelector('.pv-pillar-num')?.textContent).toBe('01');

    renderStructuredDraftPreview(container, 'nosotros', initial.pages.nosotros.draft_payload, 'dark');
    expect(container.getAttribute('data-preview-theme')).toBe('dark');
  });

  it('US4: renderiza Términos y Condiciones bloqueando borrado y edición de ancla en #retracto', () => {
    document.body.innerHTML = `
      <div id="editor-nosotros"></div>
      <div id="editor-contacto"></div>
      <div id="editor-preguntas_frecuentes"></div>
      <div id="editor-politica_de_privacidad"></div>
      <div id="editor-terminos_y_condiciones"></div>
    `;
    const initial = buildInitialStorefrontPagesSettings();
    setServerPagesResponse(initial);
    setActivePage('terminos_y_condiciones', true);
    renderAllPageEditors();

    const retractoCard = document.querySelector('[data-retracto-card="true"]');
    expect(retractoCard).not.toBeNull();
    const anchorInput = retractoCard?.querySelector<HTMLInputElement>('input[data-legal-anchor]');
    expect(anchorInput?.value).toBe('retracto');
    expect(anchorInput?.readOnly).toBe(true);
    expect(retractoCard?.querySelector('[data-action="legal-delete-section"]')).toBeNull();
  });

  it('US5: barra guiada inserta negrita, código y enlace validado rechazando javascript:', () => {
    const ta = document.createElement('textarea');
    ta.value = 'Texto base';
    ta.selectionStart = 0;
    ta.selectionEnd = 5;
    wrapTextareaSelection(ta, '**', '**', 'destacado');
    expect(ta.value).toBe('**Texto** base');

    const bad = insertMarkdownLinkIntoTextarea(ta, 'Malo', 'javascript:alert(1)');
    expect(bad).toBeNull();

    const ok = insertMarkdownLinkIntoTextarea(ta, 'Privacidad', 'mailto:privacidad@zaven.co');
    expect(ok).toContain('[Privacidad](mailto:privacidad@zaven.co)');
  });

  it('US6: recuperación temporal de sesión por operador restaura mismo usuario y purga cuenta distinta/logout', () => {
    const initial = buildInitialStorefrontPagesSettings();
    setServerPagesResponse(initial);
    updateWorkingDraft('nosotros', (d) => {
      d.hero.title = 'Cambio antes de caducar sesión';
    });

    expect(saveSessionRecovery('admin1@zaven.co')).toBe(true);

    // Simular recarga limpia e inicio de sesión con OTRO administrador -> purga inmediata
    resetPagesState();
    setServerPagesResponse(initial);
    const restoredOther = restoreSessionRecoveryForOperator('admin2@zaven.co');
    expect(restoredOther).toEqual([]);
    expect(getWorkingDraft('nosotros')?.hero.title).toBe(
      initial.pages.nosotros.published_payload.hero.title
    );

    // Guardar de nuevo para admin1 y restaurar con el MISMO administrador
    updateWorkingDraft('nosotros', (d) => {
      d.hero.title = 'Cambio recuperable admin1';
    });
    saveSessionRecovery('admin1@zaven.co');
    resetPagesState();
    setServerPagesResponse(initial);
    const restoredSame = restoreSessionRecoveryForOperator('admin1@zaven.co');
    expect(restoredSame).toEqual(['nosotros']);
    expect(getWorkingDraft('nosotros')?.hero.title).toBe('Cambio recuperable admin1');
    expect(getPagesState().dirtyPages.has('nosotros')).toBe(true);

    // Purga explícita al cerrar sesión
    saveSessionRecovery('admin1@zaven.co');
    purgeSessionRecovery(null);
    expect(restoreSessionRecoveryForOperator('admin1@zaven.co')).toEqual([]);
  });

  it('US6: Modo Demostración aplica concurrencia optimista 409, protección #retracto y auditoría sin red', () => {
    SessionManager.setDemoSession();
    DemoStorage.initialize(true);
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const pages = DemoStorage.getStorefrontPages();
    // 1. Conflicto 409 con revision_id obsoleto
    expect(() =>
      DemoStorage.saveStorefrontPageDraft(
        'nosotros',
        pages.pages.nosotros.draft_payload,
        '00000000-0000-4000-8000-999999999999'
      )
    ).toThrow();

    // 2. Protección #retracto en DemoStorage
    const badTerms = JSON.parse(JSON.stringify(pages.pages.terminos_y_condiciones.draft_payload));
    badTerms.sections = badTerms.sections.filter((s: any) => s.anchor_id !== 'retracto');
    expect(() =>
      DemoStorage.saveStorefrontPageDraft(
        'terminos_y_condiciones',
        badTerms,
        pages.pages.terminos_y_condiciones.revision_id
      )
    ).toThrow();

    // 3. Guardar, publicar y verificar evento en bitácora storefront_pages
    const draft = JSON.parse(JSON.stringify(pages.pages.nosotros.draft_payload));
    draft.hero.title = 'Editado en Demo';
    const saved = DemoStorage.saveStorefrontPageDraft(
      'nosotros',
      draft,
      pages.pages.nosotros.revision_id
    );
    DemoStorage.publishStorefrontPages({
      page_key: 'nosotros',
      expected_revision_id: saved.revision_id,
    });
    const audit = DemoStorage.getAuditLog({ table: 'storefront_pages' });
    expect(audit.length).toBeGreaterThanOrEqual(2);
    expect(audit[0].table_name).toBe('storefront_pages');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('T056: DemoStorage aplica paridad completa de validaciones para Nosotros, Contacto y documentos legales', () => {
    SessionManager.setDemoSession();
    DemoStorage.initialize(true);
    const pages = DemoStorage.getStorefrontPages();

    // 1. Nosotros: rechaza CTA con protocolo javascript: y colección vacía
    const badAbout = JSON.parse(JSON.stringify(pages.pages.nosotros.draft_payload));
    badAbout.cta.primary_button.destination = 'javascript:alert(1)';
    expect(() =>
      DemoStorage.saveStorefrontPageDraft('nosotros', badAbout, pages.pages.nosotros.revision_id)
    ).toThrow();

    const emptyAbout = JSON.parse(JSON.stringify(pages.pages.nosotros.draft_payload));
    emptyAbout.story.paragraphs = [];
    expect(() =>
      DemoStorage.saveStorefrontPageDraft('nosotros', emptyAbout, pages.pages.nosotros.revision_id)
    ).toThrow();

    // 2. Contacto: rechaza shortcut_destination http:// y tarjeta info visible sin texto
    const badContactLink = JSON.parse(JSON.stringify(pages.pages.contacto.draft_payload));
    badContactLink.secondary_channels[0].shortcut_label = 'Inseguro';
    badContactLink.secondary_channels[0].shortcut_destination = 'http://evil.example.com';
    expect(() =>
      DemoStorage.saveStorefrontPageDraft('contacto', badContactLink, pages.pages.contacto.revision_id)
    ).toThrow();

    const badContactInfo = JSON.parse(JSON.stringify(pages.pages.contacto.draft_payload));
    badContactInfo.info_card = { visible: true, title: '', text: '' };
    expect(() =>
      DemoStorage.saveStorefrontPageDraft('contacto', badContactInfo, pages.pages.contacto.revision_id)
    ).toThrow();

    // 3. Legal: rechaza fecha calendario imposible, cláusula vacía y enlace javascript: en párrafo
    const badDate = JSON.parse(JSON.stringify(pages.pages.politica_de_privacidad.draft_payload));
    badDate.header.last_updated_date = '2026-02-30';
    expect(() =>
      DemoStorage.saveStorefrontPageDraft(
        'politica_de_privacidad',
        badDate,
        pages.pages.politica_de_privacidad.revision_id
      )
    ).toThrow();

    const emptyClause = JSON.parse(JSON.stringify(pages.pages.politica_de_privacidad.draft_payload));
    emptyClause.sections[0].paragraphs = [];
    emptyClause.sections[0].items = [];
    expect(() =>
      DemoStorage.saveStorefrontPageDraft(
        'politica_de_privacidad',
        emptyClause,
        pages.pages.politica_de_privacidad.revision_id
      )
    ).toThrow();

    const badLegalLink = JSON.parse(JSON.stringify(pages.pages.politica_de_privacidad.draft_payload));
    badLegalLink.sections[0].paragraphs = ['Ver [aquí](javascript:alert(1))'];
    expect(() =>
      DemoStorage.saveStorefrontPageDraft(
        'politica_de_privacidad',
        badLegalLink,
        pages.pages.politica_de_privacidad.revision_id
      )
    ).toThrow();
  });

  it('T057: soporta navegación por teclado WAI-ARIA en pestañas e intercepta enlaces laterales con cambios sin guardar', async () => {
    SessionManager.setDemoSession();
    DemoStorage.initialize(true);

    document.body.innerHTML = `
      <aside id="admin-sidebar">
        <a href="/admin/dashboard" class="nav-item" id="nav-dashboard">Panel</a>
      </aside>
      <div class="pages-admin-workspace">
        <ul class="pages-tabs-list" role="tablist">
          <li><button type="button" role="tab" id="tab-page-nosotros" data-page-tab="nosotros" aria-selected="true">Nosotros</button></li>
          <li><button type="button" role="tab" id="tab-page-contacto" data-page-tab="contacto" aria-selected="false">Contacto</button></li>
          <li><button type="button" role="tab" id="tab-page-preguntas_frecuentes" data-page-tab="preguntas_frecuentes" aria-selected="false">FAQ</button></li>
          <li><button type="button" role="tab" id="tab-page-politica_de_privacidad" data-page-tab="politica_de_privacidad" aria-selected="false">Privacidad</button></li>
          <li><button type="button" role="tab" id="tab-page-terminos_y_condiciones" data-page-tab="terminos_y_condiciones" aria-selected="false">Términos</button></li>
        </ul>
        <div id="pages-loading"></div>
        <div id="pages-content" class="hidden">
          <section data-page-panel="nosotros"><div id="editor-nosotros"></div></section>
          <section data-page-panel="contacto" class="hidden"><div id="editor-contacto"></div></section>
          <section data-page-panel="preguntas_frecuentes" class="hidden"><div id="editor-preguntas_frecuentes"></div></section>
          <section data-page-panel="politica_de_privacidad" class="hidden"><div id="editor-politica_de_privacidad"></div></section>
          <section data-page-panel="terminos_y_condiciones" class="hidden"><div id="editor-terminos_y_condiciones"></div></section>
        </div>
      </div>
      <dialog id="modal-pages-unsaved">
        <button id="btn-pages-stay-editing" type="button">Permanecer</button>
        <button id="btn-pages-discard-and-leave" type="button">Descartar y salir</button>
      </dialog>
    `;

    initPagesModule();
    await vi.waitFor(() => {
      expect(getPagesState().loading).toBe(false);
    });

    const tabNosotros = document.getElementById('tab-page-nosotros') as HTMLButtonElement;
    tabNosotros.focus();
    tabNosotros.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(getPagesState().activePage).toBe('contacto');

    const tabContacto = document.getElementById('tab-page-contacto') as HTMLButtonElement;
    tabContacto.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(getPagesState().activePage).toBe('terminos_y_condiciones');

    // Simular cambio local sin guardar y clic en enlace del menú lateral
    updateWorkingDraft('terminos_y_condiciones', (d) => {
      d.header.title = 'Términos editados sin guardar';
    });
    const navLink = document.getElementById('nav-dashboard') as HTMLAnchorElement;
    const clickEv = new MouseEvent('click', { bubbles: true, cancelable: true });
    navLink.dispatchEvent(clickEv);

    expect(clickEv.defaultPrevented).toBe(true);
    const unsavedModal = document.getElementById('modal-pages-unsaved');
    expect(unsavedModal?.hasAttribute('open')).toBe(true);
  });
});
