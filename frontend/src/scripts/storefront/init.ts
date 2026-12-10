import {
  getActiveSection,
  setActiveSection,
  setStorefrontSettings,
  getWorkingDraft,
  getSectionSettings,
  updateWorkingDraft,
  clearSectionDirty,
  revertWorkingDraft,
  getDirtySectionKeys,
  storefrontStore,
} from './state';
import { renderStorefrontModule, updateSeoFieldCounter, updateStatusBadges } from './render';
import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import { notifyStorefrontPublished } from '../../lib/storefront-hydrator';
import type {
  StorefrontSectionKey,
  BrandingSectionPayload,
  SeoSectionPayload,
  HeroSectionPayload,
  TaglineSectionPayload,
  BenefitsSectionPayload,
  HowItWorksSectionPayload,
  DropGallerySectionPayload,
  SocialProofSectionPayload,
  FaqSectionPayload,
  FinalCtaSectionPayload,
} from '../../types/storefront';

export async function loadStorefrontSettings(): Promise<void> {
  const loadingEl = document.getElementById('storefront-loading');
  const contentEl = document.getElementById('storefront-content');

  if (loadingEl) loadingEl.classList.remove('hidden');
  if (contentEl) contentEl.classList.add('hidden');

  try {
    const data = await api.getStorefrontSettings();
    setStorefrontSettings(data);
    renderStorefrontModule();
    if (contentEl) contentEl.classList.remove('hidden');
  } catch (err: unknown) {
    console.error('Error al cargar configuración de Storefront:', err);
    showToast('No fue posible cargar el contenido de inicio.', true);
  } finally {
    if (loadingEl) loadingEl.classList.add('hidden');
  }
}

export function attachBrandingUploadListeners(): void {
  const slots: Array<{
    inputId: string;
    resetId: string;
    altId: string;
    key: keyof BrandingSectionPayload;
    defaultUrl: string;
  }> = [
    { inputId: 'upload-header-dark', resetId: 'btn-reset-header-dark', altId: 'alt-header-dark', key: 'header_logo_dark', defaultUrl: '/assets/isologo-negativo.svg' },
    { inputId: 'upload-header-light', resetId: 'btn-reset-header-light', altId: 'alt-header-light', key: 'header_logo_light', defaultUrl: '/assets/isologo-positivo.svg' },
    { inputId: 'upload-floating-dark', resetId: 'btn-reset-floating-dark', altId: 'alt-floating-dark', key: 'floating_logo_dark', defaultUrl: '/assets/isologo-negativo.svg' },
    { inputId: 'upload-floating-light', resetId: 'btn-reset-floating-light', altId: 'alt-floating-light', key: 'floating_logo_light', defaultUrl: '/assets/isologo-positivo.svg' },
    { inputId: 'upload-footer-dark', resetId: 'btn-reset-footer-dark', altId: 'alt-footer-dark', key: 'footer_logo_dark', defaultUrl: '/assets/isologo-negativo.svg' },
    { inputId: 'upload-footer-light', resetId: 'btn-reset-footer-light', altId: 'alt-footer-light', key: 'footer_logo_light', defaultUrl: '/assets/isologo-positivo.svg' },
  ];

  for (const slot of slots) {
    const fileInput = document.getElementById(slot.inputId) as HTMLInputElement | null;
    const resetBtn = document.getElementById(slot.resetId);
    const altInput = document.getElementById(slot.altId) as HTMLInputElement | null;

    if (fileInput) {
      fileInput.onchange = async () => {
        const file = fileInput.files?.[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
          showToast('El archivo supera el límite máximo permitido de 10 MB.', true);
          return;
        }

        try {
          showToast('Subiendo archivo multimedia...', false);
          const uploaded = await api.uploadMedia(file, altInput?.value || 'ZAVEN');
          updateWorkingDraft<BrandingSectionPayload>('branding', prev => {
            if (!prev[slot.key]) {
              prev[slot.key] = { url: uploaded.public_url, public_url: uploaded.public_url, media_asset_id: uploaded.id, alt_text: altInput?.value || 'ZAVEN', is_decorative: true };
            } else {
              prev[slot.key].url = uploaded.public_url;
              prev[slot.key].public_url = uploaded.public_url;
              prev[slot.key].media_asset_id = uploaded.id;
            }
            return prev;
          });
          renderStorefrontModule();
          attachBrandingUploadListeners();
          showToast('Logotipo actualizado en borrador.', false);
        } catch (err) {
          console.error('Error al subir imagen:', err);
          showToast('Error al cargar la imagen. Verifica que sea un formato válido.', true);
        }
      };
    }

    if (resetBtn) {
      resetBtn.onclick = () => {
        updateWorkingDraft<BrandingSectionPayload>('branding', prev => {
          if (!prev[slot.key]) {
            (prev as any)[slot.key] = { url: slot.defaultUrl, public_url: slot.defaultUrl, alt_text: altInput?.value || 'ZAVEN', media_asset_id: null };
          } else {
            (prev[slot.key] as any).url = slot.defaultUrl;
            prev[slot.key].public_url = slot.defaultUrl;
            prev[slot.key].media_asset_id = null;
          }
          return prev;
        });
        renderStorefrontModule();
        attachBrandingUploadListeners();
        showToast('Logotipo restablecido al valor institucional.', false);
      };
    }

    if (altInput) {
      altInput.oninput = () => {
        updateWorkingDraft<BrandingSectionPayload>('branding', prev => {
          if (!prev[slot.key]) {
            (prev as any)[slot.key] = { url: slot.defaultUrl, public_url: slot.defaultUrl, alt_text: altInput.value };
          } else {
            prev[slot.key].alt_text = altInput.value;
          }
          return prev;
        });
      };
    }
  }
}

export function attachSeoListeners(): void {
  const titleInput = document.getElementById('storefront-seo-title') as HTMLInputElement | null;
  const descInput = document.getElementById('storefront-seo-desc') as HTMLInputElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<SeoSectionPayload>('seo', prev => {
        prev.title = titleInput.value;
        return prev;
      });
      updateSeoFieldCounter(titleInput);
    };
  }

  if (descInput) {
    descInput.oninput = () => {
      updateWorkingDraft<SeoSectionPayload>('seo', prev => {
        prev.description = descInput.value;
        return prev;
      });
      updateSeoFieldCounter(descInput);
    };
  }
}

export function attachHeroListeners(): void {
  const badgeInput = document.getElementById('hero-badge') as HTMLInputElement | null;
  const titleInput = document.getElementById('hero-title') as HTMLInputElement | null;
  const leadInput = document.getElementById('hero-lead') as HTMLTextAreaElement | null;
  const ctaInput = document.getElementById('hero-cta-text') as HTMLInputElement | null;
  const proofInput = document.getElementById('hero-proof-strip') as HTMLInputElement | null;
  const altInput = document.getElementById('hero-cover-alt') as HTMLInputElement | null;
  const fileInput = document.getElementById('upload-hero-cover') as HTMLInputElement | null;

  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.badge = badgeInput.value; return prev; });
    };
  }
  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (leadInput) {
    leadInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.lead = leadInput.value; return prev; });
    };
  }
  if (ctaInput) {
    ctaInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.cta_text = ctaInput.value; return prev; });
    };
  }
  if (proofInput) {
    proofInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.proof_strip_text = proofInput.value; return prev; });
    };
  }
  if (altInput) {
    altInput.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => { prev.cover_image.alt_text = altInput.value; return prev; });
    };
  }
  if (fileInput) {
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La portada supera los 10 MB permitidos.', true);
        return;
      }
      try {
        showToast('Subiendo imagen de portada...', false);
        const uploaded = await api.uploadMedia(file, altInput?.value || 'ZAVEN Hero');
        updateWorkingDraft<HeroSectionPayload>('hero', prev => {
          prev.cover_image.url = uploaded.public_url;
          prev.cover_image.public_url = uploaded.public_url;
          prev.cover_image.media_asset_id = uploaded.id;
          return prev;
        });
        renderStorefrontModule();
        attachHeroListeners();
        showToast('Portada actualizada en borrador.', false);
      } catch (err) {
        console.error('Error al subir portada:', err);
        showToast('Error al subir la imagen de portada.', true);
      }
    };
  }

  // --- Portada Bitemática (Light Mode) ---
  const coverLightFile = document.getElementById('upload-hero-cover-light') as HTMLInputElement | null;
  const coverLightUrl = document.getElementById('hero-cover-light-url') as HTMLInputElement | null;
  const coverLightAlt = document.getElementById('hero-cover-light-alt') as HTMLInputElement | null;
  const btnClearCoverLight = document.getElementById('btn-clear-hero-cover-light') as HTMLButtonElement | null;

  if (coverLightUrl) {
    coverLightUrl.oninput = () => {
      const val = coverLightUrl.value.trim();
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.cover_image_light = val ? { url: val, public_url: val, alt_text: coverLightAlt?.value || 'Hero Portada Light', aspect_ratio: '4/5', is_decorative: false } : null;
        return prev;
      });
      const preview = document.getElementById('hero-cover-light-preview') as HTMLImageElement | null;
      if (preview) {
        const fallback = getWorkingDraft<HeroSectionPayload>('hero')?.cover_image?.public_url || '/assets/prototipo_zaven.jpeg';
        preview.src = val || fallback;
      }
    };
    coverLightUrl.onchange = () => {
      renderStorefrontModule();
      attachHeroListeners();
    };
  }

  if (coverLightAlt) {
    coverLightAlt.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        if (typeof prev.cover_image_light === 'object' && prev.cover_image_light !== null) {
          prev.cover_image_light.alt_text = coverLightAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearCoverLight) {
    btnClearCoverLight.onclick = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.cover_image_light = null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
      showToast('Portada clara restablecida al fallback canónico.', false);
    };
  }

  if (coverLightFile) {
    coverLightFile.onchange = async () => {
      const file = coverLightFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La portada clara supera los 10 MB permitidos.', true);
        return;
      }
      try {
        showToast('Subiendo portada para modo claro...', false);
        const uploaded = await api.uploadMedia(file, coverLightAlt?.value || 'ZAVEN Hero Light');
        updateWorkingDraft<HeroSectionPayload>('hero', prev => {
          prev.cover_image_light = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: coverLightAlt?.value || 'ZAVEN Hero Light',
            aspect_ratio: '4/5',
            is_decorative: false,
          };
          if (!prev.cover_image) {
            prev.cover_image = { ...prev.cover_image_light };
          }
          return prev;
        });
        renderStorefrontModule();
        attachHeroListeners();
        showToast('Portada para modo claro actualizada en borrador.', false);
      } catch (err) {
        console.error('Error al subir portada clara:', err);
        showToast('Error al subir la imagen de portada clara.', true);
      }
    };
  }

  // --- Portada Bitemática (Dark Mode) ---
  const coverDarkFile = document.getElementById('upload-hero-cover-dark') as HTMLInputElement | null;
  const coverDarkUrl = document.getElementById('hero-cover-dark-url') as HTMLInputElement | null;
  const coverDarkAlt = document.getElementById('hero-cover-dark-alt') as HTMLInputElement | null;
  const btnClearCoverDark = document.getElementById('btn-clear-hero-cover-dark') as HTMLButtonElement | null;

  if (coverDarkUrl) {
    coverDarkUrl.oninput = () => {
      const val = coverDarkUrl.value.trim();
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.cover_image_dark = val ? { url: val, public_url: val, alt_text: coverDarkAlt?.value || 'Hero Portada Dark', aspect_ratio: '4/5', is_decorative: false } : null;
        if (val) {
          prev.cover_image = { url: val, public_url: val, alt_text: coverDarkAlt?.value || 'Hero Portada', aspect_ratio: '4/5', is_decorative: false };
        }
        return prev;
      });
      const preview = document.getElementById('hero-cover-dark-preview') as HTMLImageElement | null;
      if (preview) {
        const fallback = getWorkingDraft<HeroSectionPayload>('hero')?.cover_image?.public_url || '/assets/prototipo_zaven.jpeg';
        preview.src = val || fallback;
      }
    };
    coverDarkUrl.onchange = () => {
      renderStorefrontModule();
      attachHeroListeners();
    };
  }

  if (coverDarkAlt) {
    coverDarkAlt.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        if (typeof prev.cover_image_dark === 'object' && prev.cover_image_dark !== null) {
          prev.cover_image_dark.alt_text = coverDarkAlt.value;
        }
        if (prev.cover_image) {
          prev.cover_image.alt_text = coverDarkAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearCoverDark) {
    btnClearCoverDark.onclick = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.cover_image_dark = null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
      showToast('Portada oscura restablecida al fallback canónico.', false);
    };
  }

  if (coverDarkFile) {
    coverDarkFile.onchange = async () => {
      const file = coverDarkFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La portada oscura supera los 10 MB permitidos.', true);
        return;
      }
      try {
        showToast('Subiendo portada para modo oscuro...', false);
        const uploaded = await api.uploadMedia(file, coverDarkAlt?.value || 'ZAVEN Hero Dark');
        updateWorkingDraft<HeroSectionPayload>('hero', prev => {
          prev.cover_image_dark = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: coverDarkAlt?.value || 'ZAVEN Hero Dark',
            aspect_ratio: '4/5',
            is_decorative: false,
          };
          // Mantener cover_image sincronizado como fallback canónico
          prev.cover_image = { ...prev.cover_image_dark };
          return prev;
        });
        renderStorefrontModule();
        attachHeroListeners();
        showToast('Portada para modo oscuro actualizada en borrador.', false);
      } catch (err) {
        console.error('Error al subir portada oscura:', err);
        showToast('Error al subir la imagen de portada oscura.', true);
      }
    };
  }

  // Fondo Modo Claro (Light)
  const bgLightFile = document.getElementById('upload-hero-bg-light') as HTMLInputElement | null;
  const bgLightUrl = document.getElementById('hero-bg-light-url') as HTMLInputElement | null;
  const bgLightAlt = document.getElementById('hero-bg-light-alt') as HTMLInputElement | null;
  const btnClearBgLight = document.getElementById('btn-clear-hero-bg-light') as HTMLButtonElement | null;

  if (bgLightUrl) {
    bgLightUrl.oninput = () => {
      const val = bgLightUrl.value.trim();
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.background_image_light = val ? { url: val, public_url: val, alt_text: bgLightAlt?.value || 'Fondo modo claro', is_decorative: true } : null;
        return prev;
      });
    };
    bgLightUrl.onchange = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        const val = bgLightUrl.value.trim();
        prev.background_image_light = val ? { url: val, public_url: val, alt_text: bgLightAlt?.value || 'Fondo modo claro', is_decorative: true } : null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
    };
  }

  if (bgLightAlt) {
    bgLightAlt.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        if (typeof prev.background_image_light === 'object' && prev.background_image_light !== null) {
          prev.background_image_light.alt_text = bgLightAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearBgLight) {
    btnClearBgLight.onclick = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.background_image_light = null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
      showToast('Fondo claro restablecido al por defecto del sistema.', false);
    };
  }

  if (bgLightFile) {
    bgLightFile.onchange = async () => {
      const file = bgLightFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La imagen de fondo supera los 10 MB permitidos (ADR-0007).', true);
        return;
      }
      try {
        showToast('Subiendo fondo para modo claro...', false);
        const uploaded = await api.uploadMedia(file, bgLightAlt?.value || 'Fondo Hero Light');
        updateWorkingDraft<HeroSectionPayload>('hero', prev => {
          prev.background_image_light = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: bgLightAlt?.value || 'Fondo Hero Light',
            is_decorative: true,
          };
          return prev;
        });
        renderStorefrontModule();
        attachHeroListeners();
        showToast('Fondo claro actualizado en borrador.', false);
      } catch (err) {
        console.error('Error al subir fondo claro:', err);
        showToast('Error al subir la imagen de fondo claro.', true);
      }
    };
  }

  // Fondo Modo Oscuro (Dark)
  const bgDarkFile = document.getElementById('upload-hero-bg-dark') as HTMLInputElement | null;
  const bgDarkUrl = document.getElementById('hero-bg-dark-url') as HTMLInputElement | null;
  const bgDarkAlt = document.getElementById('hero-bg-dark-alt') as HTMLInputElement | null;
  const btnClearBgDark = document.getElementById('btn-clear-hero-bg-dark') as HTMLButtonElement | null;

  if (bgDarkUrl) {
    bgDarkUrl.oninput = () => {
      const val = bgDarkUrl.value.trim();
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.background_image_dark = val ? { url: val, public_url: val, alt_text: bgDarkAlt?.value || 'Fondo modo oscuro', is_decorative: true } : null;
        return prev;
      });
    };
    bgDarkUrl.onchange = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        const val = bgDarkUrl.value.trim();
        prev.background_image_dark = val ? { url: val, public_url: val, alt_text: bgDarkAlt?.value || 'Fondo modo oscuro', is_decorative: true } : null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
    };
  }

  if (bgDarkAlt) {
    bgDarkAlt.oninput = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        if (typeof prev.background_image_dark === 'object' && prev.background_image_dark !== null) {
          prev.background_image_dark.alt_text = bgDarkAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearBgDark) {
    btnClearBgDark.onclick = () => {
      updateWorkingDraft<HeroSectionPayload>('hero', prev => {
        prev.background_image_dark = null;
        return prev;
      });
      renderStorefrontModule();
      attachHeroListeners();
      showToast('Fondo oscuro restablecido al por defecto del sistema.', false);
    };
  }

  if (bgDarkFile) {
    bgDarkFile.onchange = async () => {
      const file = bgDarkFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La imagen de fondo supera los 10 MB permitidos (ADR-0007).', true);
        return;
      }
      try {
        showToast('Subiendo fondo para modo oscuro...', false);
        const uploaded = await api.uploadMedia(file, bgDarkAlt?.value || 'Fondo Hero Dark');
        updateWorkingDraft<HeroSectionPayload>('hero', prev => {
          prev.background_image_dark = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: bgDarkAlt?.value || 'Fondo Hero Dark',
            is_decorative: true,
          };
          return prev;
        });
        renderStorefrontModule();
        attachHeroListeners();
        showToast('Fondo oscuro actualizado en borrador.', false);
      } catch (err) {
        console.error('Error al subir fondo oscuro:', err);
        showToast('Error al subir la imagen de fondo oscuro.', true);
      }
    };
  }
}

// ============================================================================
// Vinculación Modular de Eventos para Fondos por Tema (US1)
// ============================================================================

export function bindThemeBackgroundEvents(
  sectionKey: StorefrontSectionKey,
  onUpdate?: () => void
): void {
  const bgLightFile = document.getElementById(`upload-${sectionKey}-bg-light`) as HTMLInputElement | null;
  const bgLightUrl = document.getElementById(`${sectionKey}-bg-light-url`) as HTMLInputElement | null;
  const bgLightAlt = document.getElementById(`${sectionKey}-bg-light-alt`) as HTMLInputElement | null;
  const btnClearBgLight = document.getElementById(`btn-clear-${sectionKey}-bg-light`) as HTMLButtonElement | null;

  const bgDarkFile = document.getElementById(`upload-${sectionKey}-bg-dark`) as HTMLInputElement | null;
  const bgDarkUrl = document.getElementById(`${sectionKey}-bg-dark-url`) as HTMLInputElement | null;
  const bgDarkAlt = document.getElementById(`${sectionKey}-bg-dark-alt`) as HTMLInputElement | null;
  const btnClearBgDark = document.getElementById(`btn-clear-${sectionKey}-bg-dark`) as HTMLButtonElement | null;

  const refreshUI = () => {
    if (onUpdate) {
      onUpdate();
    } else {
      renderStorefrontModule();
      attachActiveSectionListeners(sectionKey);
    }
  };

  // Fondo Modo Claro (Light)
  if (bgLightUrl) {
    bgLightUrl.oninput = () => {
      const val = bgLightUrl.value.trim();
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_light = val
          ? { url: val, public_url: val, alt_text: bgLightAlt?.value || `Fondo ${sectionKey} modo claro`, is_decorative: true }
          : null;
        return prev;
      });
      const preview = document.getElementById(`${sectionKey}-bg-light-preview`);
      if (preview) {
        preview.style.backgroundImage = val ? `url('${val}')` : '';
      }
    };
    bgLightUrl.onchange = () => {
      const val = bgLightUrl.value.trim();
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_light = val
          ? { url: val, public_url: val, alt_text: bgLightAlt?.value || `Fondo ${sectionKey} modo claro`, is_decorative: true }
          : null;
        return prev;
      });
      refreshUI();
    };
  }

  if (bgLightAlt) {
    bgLightAlt.oninput = () => {
      updateWorkingDraft<any>(sectionKey, prev => {
        if (typeof prev.background_image_light === 'object' && prev.background_image_light !== null) {
          prev.background_image_light.alt_text = bgLightAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearBgLight) {
    btnClearBgLight.onclick = () => {
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_light = null;
        return prev;
      });
      refreshUI();
      showToast(`Fondo claro de ${sectionKey} restablecido.`, false);
    };
  }

  if (bgLightFile) {
    bgLightFile.onchange = async () => {
      const file = bgLightFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La imagen de fondo supera los 10 MB permitidos (ADR-0007).', true);
        return;
      }
      try {
        showToast('Subiendo fondo para modo claro...', false);
        const uploaded = await api.uploadMedia(file, bgLightAlt?.value || `Fondo ${sectionKey} Light`);
        updateWorkingDraft<any>(sectionKey, prev => {
          prev.background_image_light = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: bgLightAlt?.value || `Fondo ${sectionKey} Light`,
            is_decorative: true,
          };
          return prev;
        });
        refreshUI();
        showToast('Fondo claro actualizado en borrador.', false);
      } catch (err) {
        console.error(`Error al subir fondo claro de ${sectionKey}:`, err);
        showToast('Error al subir la imagen de fondo claro.', true);
      }
    };
  }

  // Fondo Modo Oscuro (Dark)
  if (bgDarkUrl) {
    bgDarkUrl.oninput = () => {
      const val = bgDarkUrl.value.trim();
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_dark = val
          ? { url: val, public_url: val, alt_text: bgDarkAlt?.value || `Fondo ${sectionKey} modo oscuro`, is_decorative: true }
          : null;
        return prev;
      });
      const preview = document.getElementById(`${sectionKey}-bg-dark-preview`);
      if (preview) {
        preview.style.backgroundImage = val ? `url('${val}')` : '';
      }
    };
    bgDarkUrl.onchange = () => {
      const val = bgDarkUrl.value.trim();
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_dark = val
          ? { url: val, public_url: val, alt_text: bgDarkAlt?.value || `Fondo ${sectionKey} modo oscuro`, is_decorative: true }
          : null;
        return prev;
      });
      refreshUI();
    };
  }

  if (bgDarkAlt) {
    bgDarkAlt.oninput = () => {
      updateWorkingDraft<any>(sectionKey, prev => {
        if (typeof prev.background_image_dark === 'object' && prev.background_image_dark !== null) {
          prev.background_image_dark.alt_text = bgDarkAlt.value;
        }
        return prev;
      });
    };
  }

  if (btnClearBgDark) {
    btnClearBgDark.onclick = () => {
      updateWorkingDraft<any>(sectionKey, prev => {
        prev.background_image_dark = null;
        return prev;
      });
      refreshUI();
      showToast(`Fondo oscuro de ${sectionKey} restablecido.`, false);
    };
  }

  if (bgDarkFile) {
    bgDarkFile.onchange = async () => {
      const file = bgDarkFile.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La imagen de fondo supera los 10 MB permitidos (ADR-0007).', true);
        return;
      }
      try {
        showToast('Subiendo fondo para modo oscuro...', false);
        const uploaded = await api.uploadMedia(file, bgDarkAlt?.value || `Fondo ${sectionKey} Dark`);
        updateWorkingDraft<any>(sectionKey, prev => {
          prev.background_image_dark = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            media_asset_id: uploaded.id,
            alt_text: bgDarkAlt?.value || `Fondo ${sectionKey} Dark`,
            is_decorative: true,
          };
          return prev;
        });
        refreshUI();
        showToast('Fondo oscuro actualizado en borrador.', false);
      } catch (err) {
        console.error(`Error al subir fondo oscuro de ${sectionKey}:`, err);
        showToast('Error al subir la imagen de fondo oscuro.', true);
      }
    };
  }
}

export function attachTaglineListeners(): void {
  const labelInput = document.getElementById('tagline-label') as HTMLInputElement | null;
  const quoteInput = document.getElementById('tagline-quote') as HTMLTextAreaElement | null;

  if (labelInput) {
    labelInput.oninput = () => {
      updateWorkingDraft<TaglineSectionPayload>('tagline', prev => { prev.label = labelInput.value; return prev; });
    };
  }
  if (quoteInput) {
    quoteInput.oninput = () => {
      updateWorkingDraft<TaglineSectionPayload>('tagline', prev => { prev.quote = quoteInput.value; return prev; });
    };
  }

  bindThemeBackgroundEvents('tagline');
}

export function attachBenefitsListeners(): void {
  const titleInput = document.getElementById('benefits-title') as HTMLInputElement | null;
  const badgeInput = document.getElementById('benefits-badge') as HTMLInputElement | null;
  const subtitleInput = document.getElementById('benefits-subtitle') as HTMLTextAreaElement | null;
  const btnAdd = document.getElementById('btn-add-benefit') as HTMLButtonElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => { prev.badge = badgeInput.value || null; return prev; });
    };
  }
  if (subtitleInput) {
    subtitleInput.oninput = () => {
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => { prev.subtitle = subtitleInput.value || null; return prev; });
    };
  }

  // Tarjetas individuales
  document.querySelectorAll<HTMLInputElement>('.benefit-input-title').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => {
        if (prev.items[idx]) prev.items[idx].title = input.value;
        return prev;
      });
    };
  });

  document.querySelectorAll<HTMLTextAreaElement>('.benefit-input-desc').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => {
        if (prev.items[idx]) prev.items[idx].description = input.value;
        return prev;
      });
    };
  });

  document.querySelectorAll<HTMLInputElement>('.benefit-input-icon').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => {
        if (prev.items[idx]) prev.items[idx].icon_svg = input.value || null;
        return prev;
      });
    };
  });

  if (btnAdd) {
    btnAdd.onclick = () => {
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => {
        if (prev.items.length < 4) {
          prev.items.push({
            id: `benefit-${Date.now()}`,
            title: 'Nuevo Beneficio',
            description: 'Descripción del beneficio de autor.',
            icon_svg: null,
          });
        }
        return prev;
      });
      renderStorefrontModule();
      attachBenefitsListeners();
    };
  }

  document.querySelectorAll<HTMLButtonElement>('.btn-delete-benefit').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<BenefitsSectionPayload>('benefits', prev => {
        if (prev.items.length > 1) {
          prev.items.splice(idx, 1);
        }
        return prev;
      });
      renderStorefrontModule();
      attachBenefitsListeners();
    };
  });

  bindThemeBackgroundEvents('benefits');
}

export function attachHowItWorksListeners(): void {
  const titleInput = document.getElementById('how-title') as HTMLInputElement | null;
  const badgeInput = document.getElementById('how-badge') as HTMLInputElement | null;
  const subtitleInput = document.getElementById('how-subtitle') as HTMLTextAreaElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<HowItWorksSectionPayload>('how_it_works', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<HowItWorksSectionPayload>('how_it_works', prev => { prev.badge = badgeInput.value || null; return prev; });
    };
  }
  if (subtitleInput) {
    subtitleInput.oninput = () => {
      updateWorkingDraft<HowItWorksSectionPayload>('how_it_works', prev => { prev.subtitle = subtitleInput.value || null; return prev; });
    };
  }

  document.querySelectorAll<HTMLInputElement>('.how-step-title').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<HowItWorksSectionPayload>('how_it_works', prev => {
        if (prev.steps[idx]) prev.steps[idx].title = input.value;
        return prev;
      });
    };
  });

  document.querySelectorAll<HTMLTextAreaElement>('.how-step-desc').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<HowItWorksSectionPayload>('how_it_works', prev => {
        if (prev.steps[idx]) prev.steps[idx].description = input.value;
        return prev;
      });
    };
  });

  bindThemeBackgroundEvents('how_it_works');
}

export function attachDropGalleryListeners(): void {
  const eyebrowInput = document.getElementById('gallery-eyebrow') as HTMLInputElement | null;
  const titleInput = document.getElementById('gallery-title') as HTMLInputElement | null;
  const mouseInput = document.getElementById('gallery-mouse') as HTMLInputElement | null;
  const touchInput = document.getElementById('gallery-touch') as HTMLInputElement | null;
  const tagInput = document.getElementById('gallery-tag') as HTMLInputElement | null;

  const radioText = document.getElementById('gallery-end-wall-mode-text') as HTMLInputElement | null;
  const radioImage = document.getElementById('gallery-end-wall-mode-image') as HTMLInputElement | null;
  const endWallTitleInput = document.getElementById('gallery-end-wall-title') as HTMLInputElement | null;
  const endWallSubtitleInput = document.getElementById('gallery-end-wall-subtitle') as HTMLInputElement | null;
  const endWallUrlInput = document.getElementById('gallery-end-wall-image-url') as HTMLInputElement | null;
  const endWallAltInput = document.getElementById('gallery-end-wall-image-alt') as HTMLInputElement | null;
  const endWallFileInput = document.getElementById('upload-gallery-end-wall-image') as HTMLInputElement | null;
  const btnUploadEndWall = document.getElementById('btn-upload-gallery-end-wall-image') as HTMLButtonElement | null;
  const btnClearEndWall = document.getElementById('btn-clear-gallery-end-wall-image') as HTMLButtonElement | null;

  if (eyebrowInput) {
    eyebrowInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => { prev.eyebrow = eyebrowInput.value || null; return prev; });
    };
  }
  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (mouseInput) {
    mouseInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => { prev.mouse_hint = mouseInput.value; return prev; });
    };
  }
  if (touchInput) {
    touchInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => { prev.touch_hint = touchInput.value; return prev; });
    };
  }
  if (tagInput) {
    tagInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => { prev.tag_action_text = tagInput.value; return prev; });
    };
  }

  const syncModeOpacity = (mode: 'text' | 'image') => {
    const textFields = document.getElementById('gallery-end-wall-text-fields');
    if (textFields) textFields.style.opacity = mode === 'image' ? '0.75' : '1';
  };

  if (radioText) {
    radioText.onchange = () => {
      if (!radioText.checked) return;
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_mode = 'text';
        return prev;
      });
      syncModeOpacity('text');
    };
  }
  if (radioImage) {
    radioImage.onchange = () => {
      if (!radioImage.checked) return;
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_mode = 'image';
        return prev;
      });
      syncModeOpacity('image');
    };
  }
  if (endWallTitleInput) {
    endWallTitleInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_title = endWallTitleInput.value;
        return prev;
      });
    };
  }
  if (endWallSubtitleInput) {
    endWallSubtitleInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_subtitle = endWallSubtitleInput.value;
        return prev;
      });
    };
  }
  if (endWallUrlInput) {
    endWallUrlInput.oninput = () => {
      const val = endWallUrlInput.value.trim();
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_image = val
          ? {
              url: val,
              public_url: val,
              alt_text: endWallAltInput?.value || 'Mural final del pasillo 3D',
              is_decorative: false,
            }
          : null;
        return prev;
      });
    };
  }
  if (endWallAltInput) {
    endWallAltInput.oninput = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        if (prev.end_wall_image && typeof prev.end_wall_image === 'object') {
          prev.end_wall_image.alt_text = endWallAltInput.value;
        }
        return prev;
      });
    };
  }
  if (btnUploadEndWall && endWallFileInput) {
    btnUploadEndWall.onclick = () => {
      endWallFileInput.click();
    };
  }
  if (endWallFileInput) {
    endWallFileInput.onchange = async () => {
      const file = endWallFileInput.files?.[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('La imagen del mural supera los 10 MB permitidos.', true);
        return;
      }
      try {
        showToast('Subiendo imagen para el final del pasillo 3D...', false);
        const uploaded = await api.uploadMedia(file, endWallAltInput?.value || 'Mural final del pasillo 3D');
        updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
          prev.end_wall_mode = 'image';
          prev.end_wall_image = {
            url: uploaded.public_url,
            public_url: uploaded.public_url,
            alt_text: endWallAltInput?.value || 'Mural final del pasillo 3D',
            media_asset_id: uploaded.id,
            is_decorative: false,
          };
          return prev;
        });
        renderStorefrontModule();
        attachDropGalleryListeners();
        showToast('Imagen del mural cargada en borrador.', false);
      } catch (err) {
        console.error('Error al subir imagen del mural:', err);
        showToast('Error al subir la imagen del mural.', true);
      }
    };
  }
  if (btnClearEndWall) {
    btnClearEndWall.onclick = () => {
      updateWorkingDraft<DropGallerySectionPayload>('drop_gallery', prev => {
        prev.end_wall_image = null;
        prev.end_wall_mode = 'text';
        return prev;
      });
      renderStorefrontModule();
      attachDropGalleryListeners();
      showToast('Imagen del mural eliminada. Se usará el modo texto.', false);
    };
  }
}

export function attachSocialProofListeners(): void {
  const titleInput = document.getElementById('social-title') as HTMLInputElement | null;
  const badgeInput = document.getElementById('social-badge') as HTMLInputElement | null;
  const subtitleInput = document.getElementById('social-subtitle') as HTMLTextAreaElement | null;
  const btnAddStat = document.getElementById('btn-add-stat') as HTMLButtonElement | null;
  const btnAddTest = document.getElementById('btn-add-testimonial') as HTMLButtonElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => { prev.badge = badgeInput.value || null; return prev; });
    };
  }
  if (subtitleInput) {
    subtitleInput.oninput = () => {
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => { prev.subtitle = subtitleInput.value || null; return prev; });
    };
  }

  // Métricas
  document.querySelectorAll<HTMLInputElement>('.sp-stat-val').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.stats[idx]) prev.stats[idx].value = input.value;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLInputElement>('.sp-stat-lbl').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.stats[idx]) prev.stats[idx].label = input.value;
        return prev;
      });
    };
  });
  if (btnAddStat) {
    btnAddStat.onclick = () => {
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.stats.length < 4) prev.stats.push({ value: '100%', label: 'Nueva Métrica' });
        return prev;
      });
      renderStorefrontModule();
      attachSocialProofListeners();
    };
  }
  document.querySelectorAll<HTMLButtonElement>('.btn-del-stat').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.stats.length > 1) prev.stats.splice(idx, 1);
        return prev;
      });
      renderStorefrontModule();
      attachSocialProofListeners();
    };
  });

  // Testimonios
  document.querySelectorAll<HTMLTextAreaElement>('.test-input-quote').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials[idx]) prev.testimonials[idx].quote = input.value;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLInputElement>('.test-input-author').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials[idx]) prev.testimonials[idx].author = input.value;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLInputElement>('.test-input-role').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials[idx]) prev.testimonials[idx].role = input.value || null;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLInputElement>('.test-input-city').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials[idx]) prev.testimonials[idx].city = input.value || null;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLInputElement>('.test-input-item').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials[idx]) prev.testimonials[idx].item = input.value || null;
        return prev;
      });
    };
  });

  // Reordenar testimonios
  document.querySelectorAll<HTMLButtonElement>('.btn-up-test').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      if (idx > 0) {
        updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
          const item = prev.testimonials.splice(idx, 1)[0];
          prev.testimonials.splice(idx - 1, 0, item);
          prev.testimonials.forEach((t, i) => { t.position = i + 1; });
          return prev;
        });
        renderStorefrontModule();
        attachSocialProofListeners();
      }
    };
  });
  document.querySelectorAll<HTMLButtonElement>('.btn-down-test').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (idx < prev.testimonials.length - 1) {
          const item = prev.testimonials.splice(idx, 1)[0];
          prev.testimonials.splice(idx + 1, 0, item);
          prev.testimonials.forEach((t, i) => { t.position = i + 1; });
        }
        return prev;
      });
      renderStorefrontModule();
      attachSocialProofListeners();
    };
  });
  document.querySelectorAll<HTMLButtonElement>('.btn-del-test').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        if (prev.testimonials.length > 1) {
          prev.testimonials.splice(idx, 1);
          prev.testimonials.forEach((t, i) => { t.position = i + 1; });
        }
        return prev;
      });
      renderStorefrontModule();
      attachSocialProofListeners();
    };
  });
  if (btnAddTest) {
    btnAddTest.onclick = () => {
      updateWorkingDraft<SocialProofSectionPayload>('social_proof', prev => {
        prev.testimonials.push({
          id: `t-${Date.now()}`,
          position: prev.testimonials.length + 1,
          quote: 'Opinión sobre la calidad y el diseño.',
          author: 'Nuevo Autor',
          role: 'Cliente',
          city: 'Colombia',
          item: null,
        });
        return prev;
      });
      renderStorefrontModule();
      attachSocialProofListeners();
    };
  }

  bindThemeBackgroundEvents('social_proof');
}

export function attachFaqListeners(): void {
  const titleInput = document.getElementById('faq-title') as HTMLInputElement | null;
  const badgeInput = document.getElementById('faq-badge') as HTMLInputElement | null;
  const subtitleInput = document.getElementById('faq-subtitle') as HTMLTextAreaElement | null;
  const btnAddFaq = document.getElementById('btn-add-faq') as HTMLButtonElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<FaqSectionPayload>('faq', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<FaqSectionPayload>('faq', prev => { prev.badge = badgeInput.value || null; return prev; });
    };
  }
  if (subtitleInput) {
    subtitleInput.oninput = () => {
      updateWorkingDraft<FaqSectionPayload>('faq', prev => { prev.subtitle = subtitleInput.value || null; return prev; });
    };
  }

  document.querySelectorAll<HTMLInputElement>('.faq-input-q').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<FaqSectionPayload>('faq', prev => {
        if (prev.items[idx]) prev.items[idx].question = input.value;
        return prev;
      });
    };
  });
  document.querySelectorAll<HTMLTextAreaElement>('.faq-input-a').forEach(input => {
    input.oninput = () => {
      const idx = Number(input.getAttribute('data-index'));
      updateWorkingDraft<FaqSectionPayload>('faq', prev => {
        if (prev.items[idx]) prev.items[idx].answer = input.value;
        return prev;
      });
    };
  });

  // Reordenar preguntas
  document.querySelectorAll<HTMLButtonElement>('.btn-up-faq').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      if (idx > 0) {
        updateWorkingDraft<FaqSectionPayload>('faq', prev => {
          const item = prev.items.splice(idx, 1)[0];
          prev.items.splice(idx - 1, 0, item);
          prev.items.forEach((q, i) => { q.position = i + 1; });
          return prev;
        });
        renderStorefrontModule();
        attachFaqListeners();
      }
    };
  });
  document.querySelectorAll<HTMLButtonElement>('.btn-down-faq').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<FaqSectionPayload>('faq', prev => {
        if (idx < prev.items.length - 1) {
          const item = prev.items.splice(idx, 1)[0];
          prev.items.splice(idx + 1, 0, item);
          prev.items.forEach((q, i) => { q.position = i + 1; });
        }
        return prev;
      });
      renderStorefrontModule();
      attachFaqListeners();
    };
  });
  document.querySelectorAll<HTMLButtonElement>('.btn-del-faq').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-index'));
      updateWorkingDraft<FaqSectionPayload>('faq', prev => {
        if (prev.items.length > 1) {
          prev.items.splice(idx, 1);
          prev.items.forEach((q, i) => { q.position = i + 1; });
        }
        return prev;
      });
      renderStorefrontModule();
      attachFaqListeners();
    };
  });
  if (btnAddFaq) {
    btnAddFaq.onclick = () => {
      updateWorkingDraft<FaqSectionPayload>('faq', prev => {
        prev.items.push({
          id: `faq-${Date.now()}`,
          position: prev.items.length + 1,
          question: '¿Nueva pregunta frecuente?',
          answer: 'Respuesta detallada para la nueva pregunta frecuente.',
        });
        return prev;
      });
      renderStorefrontModule();
      attachFaqListeners();
    };
  }

  bindThemeBackgroundEvents('faq');
}

export function attachFinalCtaListeners(): void {
  const titleInput = document.getElementById('cta-title') as HTMLInputElement | null;
  const badgeInput = document.getElementById('cta-badge') as HTMLInputElement | null;
  const descInput = document.getElementById('cta-desc') as HTMLTextAreaElement | null;
  const btnTextInput = document.getElementById('cta-btn-text') as HTMLInputElement | null;
  const destInput = document.getElementById('cta-dest') as HTMLInputElement | null;
  const dividerInput = document.getElementById('cta-divider') as HTMLInputElement | null;
  const leadTitleInput = document.getElementById('lead-title') as HTMLInputElement | null;
  const leadDescInput = document.getElementById('lead-desc') as HTMLInputElement | null;
  const leadBtnTextInput = document.getElementById('lead-btn-text') as HTMLInputElement | null;

  if (titleInput) {
    titleInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.title = titleInput.value; return prev; });
    };
  }
  if (badgeInput) {
    badgeInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.badge = badgeInput.value || null; return prev; });
    };
  }
  if (descInput) {
    descInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.description = descInput.value; return prev; });
    };
  }
  if (btnTextInput) {
    btnTextInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.cta_text = btnTextInput.value; return prev; });
    };
  }
  if (destInput) {
    destInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.cta_destination = destInput.value; return prev; });
    };
  }
  if (dividerInput) {
    dividerInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => { prev.divider_text = dividerInput.value || null; return prev; });
    };
  }
  if (leadTitleInput) {
    leadTitleInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => {
        if (!prev.lead_form) prev.lead_form = { title: '', description: '' };
        prev.lead_form.title = leadTitleInput.value;
        return prev;
      });
    };
  }
  if (leadDescInput) {
    leadDescInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => {
        if (!prev.lead_form) prev.lead_form = { title: '', description: '' };
        prev.lead_form.description = leadDescInput.value;
        return prev;
      });
    };
  }
  if (leadBtnTextInput) {
    leadBtnTextInput.oninput = () => {
      updateWorkingDraft<FinalCtaSectionPayload>('final_cta', prev => {
        if (!prev.lead_form) prev.lead_form = { title: '', description: '' };
        prev.lead_form.button_text = leadBtnTextInput.value.trim() || null;
        return prev;
      });
    };
  }

  bindThemeBackgroundEvents('final_cta');
}

export function attachActiveSectionListeners(key: StorefrontSectionKey): void {
  switch (key) {
    case 'branding':
      attachBrandingUploadListeners();
      break;
    case 'seo':
      attachSeoListeners();
      break;
    case 'hero':
      attachHeroListeners();
      break;
    case 'tagline':
      attachTaglineListeners();
      break;
    case 'benefits':
      attachBenefitsListeners();
      break;
    case 'how_it_works':
      attachHowItWorksListeners();
      break;
    case 'drop_gallery':
      attachDropGalleryListeners();
      break;
    case 'social_proof':
      attachSocialProofListeners();
      break;
    case 'faq':
      attachFaqListeners();
      break;
    case 'final_cta':
      attachFinalCtaListeners();
      break;
  }
}

let pendingTargetTab: StorefrontSectionKey | null = null;

function openModal(dialog: HTMLElement | null): void {
  if (!dialog) return;
  if ('showModal' in dialog && typeof (dialog as HTMLDialogElement).showModal === 'function') {
    try {
      (dialog as HTMLDialogElement).showModal();
    } catch {
      dialog.setAttribute('open', '');
    }
  } else {
    dialog.setAttribute('open', '');
    dialog.classList.remove('hidden');
  }
}

function closeModal(dialog: HTMLElement | null): void {
  if (!dialog) return;
  if ('close' in dialog && typeof (dialog as HTMLDialogElement).close === 'function') {
    try {
      (dialog as HTMLDialogElement).close();
    } catch {
      dialog.removeAttribute('open');
    }
  } else {
    dialog.removeAttribute('open');
    dialog.classList.add('hidden');
  }
}

let unsubscribeBadgeSync: (() => void) | null = null;

export function initStorefrontListeners(): void {
  // Sincronización reactiva del badge global en tiempo real ante cualquier edición
  if (unsubscribeBadgeSync) {
    unsubscribeBadgeSync();
  }
  unsubscribeBadgeSync = storefrontStore.subscribe(() => {
    updateStatusBadges();
  });

  // Manejo de advertencia ante cambios sin guardar
  const modalUnsaved = document.getElementById('modal-unsaved-warning');
  const btnCancelNav = document.getElementById('btn-cancel-navigation');
  const btnProceedNav = document.getElementById('btn-proceed-navigation');

  if (btnCancelNav && modalUnsaved) {
    btnCancelNav.onclick = () => {
      closeModal(modalUnsaved);
      pendingTargetTab = null;
    };
  }

  if (btnProceedNav && modalUnsaved) {
    btnProceedNav.onclick = () => {
      closeModal(modalUnsaved);
      if (pendingTargetTab) {
        const currentSec = getActiveSection();
        revertWorkingDraft(currentSec);
        setActiveSection(pendingTargetTab);
        renderStorefrontModule();
        attachActiveSectionListeners(pendingTargetTab);
        pendingTargetTab = null;
      }
    };
  }

  // Intercepción beforeunload del navegador
  window.addEventListener('beforeunload', (e) => {
    if (storefrontStore.getState().hasUnsavedChanges) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Manejo de tabs de navegación entre secciones
  const tabs = document.querySelectorAll<HTMLButtonElement>('[data-storefront-tab]');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetKey = tab.getAttribute('data-storefront-tab') as StorefrontSectionKey;
      if (!targetKey) return;

      const currentKey = getActiveSection();
      if (targetKey === currentKey) return;

      // Si la sección actual tiene cambios no guardados en memoria, advertir con modal
      const isCurrentDirty = storefrontStore.getState().isDirty[currentKey];
      if (isCurrentDirty && modalUnsaved) {
        pendingTargetTab = targetKey;
        openModal(modalUnsaved);
        return;
      }

      setActiveSection(targetKey);
      renderStorefrontModule();
      attachActiveSectionListeners(targetKey);
    });
  });

  // Botón Guardar Borrador
  const btnSave = document.getElementById('btn-save-draft');
  if (btnSave) {
    btnSave.addEventListener('click', async () => {
      const activeSection = getActiveSection();
      const draft = getWorkingDraft(activeSection);
      if (!draft) return;

      const secSettings = getSectionSettings(activeSection);
      try {
        btnSave.setAttribute('disabled', 'true');
        showToast('Guardando borrador...', false);
        await api.saveStorefrontDraft(activeSection, draft, secSettings?.revision_id);
        clearSectionDirty(activeSection);
        // Refrescar configuración completa
        const refreshed = await api.getStorefrontSettings();
        setStorefrontSettings(refreshed);
        renderStorefrontModule();
        attachActiveSectionListeners(activeSection);
        showToast(`Borrador de '${activeSection}' guardado correctamente.`, false);
      } catch (err: any) {
        console.error('Error al guardar borrador:', err);
        const msg = err?.error?.message || 'Error al guardar el borrador.';
        showToast(msg, true);
      } finally {
        btnSave.removeAttribute('disabled');
      }
    });
  }

  // Modal de Auditoría Previa de Publicación
  const btnPublish = document.getElementById('btn-publish-all');
  const modalAudit = document.getElementById('modal-publish-audit');
  const btnCancelPublish = document.getElementById('btn-cancel-publish');
  const btnConfirmPublish = document.getElementById('btn-confirm-publish');
  const auditCounter = document.getElementById('audit-progress-counter');
  const auditBadge = document.getElementById('audit-status-badge');
  const auditErrorBanner = document.getElementById('audit-error-banner');
  const auditChecklistList = document.getElementById('audit-checklist-list');
  const auditDiffsContainer = document.getElementById('audit-diffs-container');

  if (btnPublish && modalAudit) {
    btnPublish.addEventListener('click', async () => {
      try {
        btnPublish.setAttribute('disabled', 'true');

        // Auto-guardar borradores modificados en memoria antes de ejecutar la auditoría preflight
        const dirtyKeys = getDirtySectionKeys();
        if (dirtyKeys.length > 0) {
          showToast('Guardando cambios pendientes antes de auditar...', false);
          for (const secKey of dirtyKeys) {
            const workingDraft = getWorkingDraft(secKey);
            if (!workingDraft) continue;
            const secSettings = getSectionSettings(secKey);
            await api.saveStorefrontDraft(secKey, workingDraft, secSettings?.revision_id);
            clearSectionDirty(secKey);
          }
          const synced = await api.getStorefrontSettings();
          setStorefrontSettings(synced);
          renderStorefrontModule();
          attachActiveSectionListeners(getActiveSection());
        }

        showToast('Ejecutando auditoría previa de publicación...', false);

        const audit = await api.getStorefrontPreflight(null);

        // Actualizar contador y estado
        if (auditCounter) {
          auditCounter.textContent = `${audit.passed_requirements} / ${audit.total_requirements} Requisitos Cumplidos`;
        }
        if (auditBadge) {
          if (audit.can_publish) {
            auditBadge.textContent = 'Listo para Publicar';
            auditBadge.className = 'badge badge-success';
            auditBadge.style.backgroundColor = 'rgba(34, 197, 94, 0.2)';
            auditBadge.style.color = '#4ade80';
          } else {
            auditBadge.textContent = audit.sections_with_changes.length === 0 ? 'Sin Cambios Pendientes' : 'Bloqueado por Requisitos';
            auditBadge.className = 'badge badge-danger';
            auditBadge.style.backgroundColor = 'rgba(239, 68, 68, 0.2)';
            auditBadge.style.color = '#f87171';
          }
        }

        // Banner de error si hay bloqueo
        if (auditErrorBanner) {
          if (audit.can_publish) {
            auditErrorBanner.classList.add('hidden');
          } else {
            auditErrorBanner.classList.remove('hidden');
            const errorMsg = document.getElementById('audit-error-message');
            if (errorMsg) {
              errorMsg.textContent = audit.sections_with_changes.length === 0
                ? 'No existen modificaciones en borrador pendientes por publicar.'
                : 'Se detectaron requisitos editoriales o técnicos incompletos que impiden la publicación.';
            }
          }
        }

        // Renderizar checklist
        if (auditChecklistList) {
          auditChecklistList.innerHTML = audit.checklist.map(item => `
            <li class="audit-check-item ${item.passed ? 'passed' : 'failed'}">
              <div class="audit-check-icon">${item.passed ? '✓' : '⚠️'}</div>
              <div class="audit-check-content">
                <h4 class="audit-check-title">${item.title}</h4>
                <p class="audit-check-desc">${item.description}</p>
                ${item.error_message ? `<p class="audit-check-err">${item.error_message}</p>` : ''}
              </div>
            </li>
          `).join('');
        }

        // Renderizar diffs
        if (auditDiffsContainer) {
          if (audit.sections_with_changes.length === 0) {
            auditDiffsContainer.innerHTML = '<p style="color: #a3a3a3; font-size: 0.8125rem; margin: 0;">No hay modificaciones pendientes en borrador respecto a la versión actualmente publicada.</p>';
          } else {
            auditDiffsContainer.innerHTML = audit.diffs.filter(d => d.has_changes).map(d => `
              <div class="audit-diff-item">
                <strong style="color: #F1ECE4;">${d.section_key.toUpperCase()}</strong>
                <span class="audit-diff-badge" style="background: rgba(234, 179, 8, 0.2); color: #facc15;">${d.changed_fields.length} campos modificados</span>
                <div style="color: #a3a3a3; font-size: 0.75rem; margin-top: 0.25rem;">
                  Campos alterados: ${d.changed_fields.join(', ')}
                </div>
              </div>
            `).join('');
          }
        }

        // Habilitar/Deshabilitar botón de confirmación
        if (btnConfirmPublish) {
          if (audit.can_publish) {
            btnConfirmPublish.removeAttribute('disabled');
          } else {
            btnConfirmPublish.setAttribute('disabled', 'true');
          }
        }

        // Mostrar el modal
        openModal(modalAudit);
      } catch (err: any) {
        console.error('Error al ejecutar auditoría previa:', err);
        const msg = err?.error?.message || 'Error al ejecutar la auditoría previa de publicación.';
        showToast(msg, true);
      } finally {
        btnPublish.removeAttribute('disabled');
      }
    });
  }

  // Cancelar publicación en modal
  if (btnCancelPublish && modalAudit) {
    btnCancelPublish.addEventListener('click', () => {
      closeModal(modalAudit);
    });
  }

  // Confirmar publicación en modal
  if (btnConfirmPublish && modalAudit) {
    btnConfirmPublish.addEventListener('click', async () => {
      try {
        btnConfirmPublish.setAttribute('disabled', 'true');
        showToast('Publicando cambios en producción...', false);
        const published = await api.publishStorefront(null);
        setStorefrontSettings(published);
        renderStorefrontModule();
        attachActiveSectionListeners(getActiveSection());
        notifyStorefrontPublished();
        closeModal(modalAudit);
        showToast('¡Contenido publicado y en vivo en el Storefront!', false);
      } catch (err: any) {
        console.error('Error al confirmar publicación:', err);
        const msg = err?.error?.message || 'Error al publicar los cambios.';
        showToast(msg, true);
      } finally {
        btnConfirmPublish.removeAttribute('disabled');
      }
    });
  }

  // Botón Descartar Borrador (abre modal)
  const btnDiscard = document.getElementById('btn-discard-draft');
  const modalDiscard = document.getElementById('modal-confirm-discard');
  const btnConfirmDiscard = document.getElementById('btn-confirm-discard');
  const btnCancelDiscard = document.getElementById('btn-cancel-discard');

  if (btnDiscard && modalDiscard) {
    btnDiscard.addEventListener('click', () => {
      openModal(modalDiscard);
    });
  }

  if (btnCancelDiscard && modalDiscard) {
    btnCancelDiscard.addEventListener('click', () => {
      closeModal(modalDiscard);
    });
  }

  if (btnConfirmDiscard && modalDiscard) {
    btnConfirmDiscard.addEventListener('click', async () => {
      closeModal(modalDiscard);
      const activeSection = getActiveSection();
      try {
        showToast('Descartando borrador...', false);
        const discarded = await api.discardStorefrontDraft(activeSection);
        setStorefrontSettings(discarded);
        renderStorefrontModule();
        attachActiveSectionListeners(activeSection);
        showToast(`Borrador de '${activeSection}' descartado.`, false);
      } catch (err) {
        console.error('Error al descartar:', err);
        showToast('Error al descartar los cambios en borrador.', true);
      }
    });
  }
}

export function initStorefrontModule(): void {
  initStorefrontListeners();
  loadStorefrontSettings().then(() => {
    attachActiveSectionListeners(getActiveSection());
  });
}
