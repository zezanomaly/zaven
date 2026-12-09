import { api } from '../../lib/api';
import { TableController } from '../../lib/table-controller';
import type { Product } from '../../types/catalog';
import {
  getAllProducts,
  setAllProducts,
  getAllCollections,
  setAllCollections,
  getTableController,
  setTableController,
} from './state';
import {
  validateProductImage,
  renderProductRow,
  renderProductThumbnail,
  populateCollectionDropdowns,
  renderTable,
} from './render';

export function bindThumbnailErrorFallback(tbodyEl: HTMLElement | null): void {
  if (!tbodyEl || tbodyEl.dataset.thumbFallbackBound === '1') return;
  tbodyEl.dataset.thumbFallbackBound = '1';
  tbodyEl.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement) || !target.classList.contains('product-thumb-img')) {
        return;
      }
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderProductThumbnail(null, target.alt || '').trim();
      const placeholder = wrapper.firstElementChild;
      if (placeholder) {
        target.replaceWith(placeholder);
      }
    },
    true,
  );
}

export async function loadData(): Promise<void> {
  const errorBanner = document.getElementById('products-error');
  if (errorBanner) errorBanner.classList.add('hidden');
  const tableController = getTableController();
  tableController?.setLoading(true);

  try {
    const [products, collections] = await Promise.all([
      api.getProducts(),
      api.getCollections()
    ]);

    setAllProducts(products);
    setAllCollections(collections);

    populateCollectionDropdowns();
    try {
      const categories = await api.getReferenceCatalog('categories');
      const catSelect = document.getElementById('new-product-category') as HTMLSelectElement | null;
      if (catSelect && categories && categories.length > 0) {
        const activeCats = categories.filter(c => c.is_active);
        if (activeCats.length > 0) {
          catSelect.innerHTML = activeCats.map(c => `<option value="${c.id}" data-name="${c.name}">${c.name}</option>`).join('');
        }
      }
    } catch {
      // Mantiene las opciones por defecto si el catálogo de referencia no responde
    }
    if (tableController) {
      tableController.setData(products);
    } else {
      applyFilters();
    }
  } catch (err) {
    if (errorBanner) errorBanner.classList.remove('hidden');
    if (tableController) {
      tableController.setError('Error al consultar el catálogo. Presiona Reintentar.');
    } else {
      const tableBody = document.getElementById('products-table-body');
      if (tableBody) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="8" style="text-align: center; color: var(--color-gris-400); padding: 24px;">
              Error al consultar el catálogo. Presiona Reintentar.
            </td>
          </tr>
        `;
      }
    }
  }
}

export function applyFilters(): void {
  const tableController = getTableController();
  if (tableController) {
    tableController.render();
    return;
  }

  const searchInput = (document.getElementById('filter-search') as HTMLInputElement | null)?.value.toLowerCase().trim() || '';
  const collectionVal = (document.getElementById('filter-collection') as HTMLSelectElement | null)?.value;
  const statusVal = (document.getElementById('filter-status') as HTMLSelectElement | null)?.value;

  const filtered = getAllProducts().filter(p => {
    if (searchInput) {
      const matchCode = (p.code || '').toLowerCase().includes(searchInput);
      const matchTitle = (p.title || (p as any).name || '').toLowerCase().includes(searchInput);
      if (!matchCode && !matchTitle) return false;
    }
    if (collectionVal) {
      const matchColl = String(p.collection_id) === collectionVal || (p as any).collection_slug === collectionVal;
      if (!matchColl) return false;
    }
    if (statusVal && p.status !== statusVal) {
      return false;
    }
    return true;
  });

  renderTable(filtered);
}

export function init(): void {
  const tableEl = document.querySelector<HTMLTableElement>('#table-products table, .admin-data-table');
  const tbodyEl = document.getElementById('products-table-body') as HTMLTableSectionElement | null;
  const paginationEl = document.getElementById('products-pagination');
  const searchInput = document.getElementById('filter-search') as HTMLInputElement | null;
  const filterCollection = document.getElementById('filter-collection') as HTMLSelectElement | null;
  const filterStatus = document.getElementById('filter-status') as HTMLSelectElement | null;

  const controller = new TableController<Product>({
    tableElement: tableEl,
    tbodyElement: tbodyEl,
    paginationContainer: paginationEl,
    searchInput,
    filterSelectors: {
      collection: filterCollection,
      status: filterStatus,
    },
    sortableColumns: {
      code: (a, b, dir) => {
        const res = a.code.localeCompare(b.code);
        return dir === 'asc' ? res : -res;
      },
      title: (a, b, dir) => {
        const res = (a.title || '').localeCompare(b.title || '');
        return dir === 'asc' ? res : -res;
      },
      price: (a, b, dir) => {
        const res = (a.price_cop || 0) - (b.price_cop || 0);
        return dir === 'asc' ? res : -res;
      },
    },
    searchPredicate: (p, query) =>
      p.code.toLowerCase().includes(query.toLowerCase()) ||
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      Boolean(p.description && p.description.toLowerCase().includes(query.toLowerCase())),
    filterPredicate: (p, filters) => {
      if (filters.collection && String(p.collection_id) !== filters.collection && (p as any).collection_slug !== filters.collection) return false;
      if (filters.status && p.status !== filters.status) return false;
      return true;
    },
    rowRenderer: renderProductRow,
    onRetry: loadData,
    syncWithUrl: true,
  });

  bindThumbnailErrorFallback(tbodyEl);
  setTableController(controller);
  loadData();

  document.getElementById('btn-retry-products')?.addEventListener('click', loadData);

  // Modal de creación rápida
  const modal = document.getElementById('modal-create-product') as HTMLDialogElement | null;
  document.getElementById('btn-open-create-product')?.addEventListener('click', () => {
    (document.getElementById('form-create-product') as HTMLFormElement | null)?.reset();
    document.getElementById('modal-product-error')?.classList.add('hidden');
    modal?.showModal();
  });

  document.getElementById('btn-cancel-create-product')?.addEventListener('click', () => {
    modal?.close();
  });

  const formCreate = document.getElementById('form-create-product') as HTMLFormElement | null;
  formCreate?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('modal-product-error');
    if (errorMsg) errorMsg.classList.add('hidden');

    const code = (document.getElementById('new-product-code') as HTMLInputElement)?.value.trim().toUpperCase();
    const title = (document.getElementById('new-product-title') as HTMLInputElement)?.value.trim();
    const collectionSelect = document.getElementById('new-product-collection') as HTMLSelectElement | null;
    const rawCollVal = collectionSelect?.value || '';
    const allCollections = getAllCollections();
    const selectedCol = allCollections.find(c => c.slug === rawCollVal || String(c.id) === rawCollVal);
    const collectionSlug = selectedCol?.slug || rawCollVal;
    const collectionId = selectedCol?.id || Number(rawCollVal) || 0;
    const categorySelect = document.getElementById('new-product-category') as HTMLSelectElement | null;
    const rawCatVal = categorySelect?.value || '';
    const categoryId = !isNaN(Number(rawCatVal)) && Number(rawCatVal) > 0 ? Number(rawCatVal) : undefined;
    const category = categorySelect?.selectedOptions?.[0]?.getAttribute('data-name') || categorySelect?.selectedOptions?.[0]?.textContent?.trim() || rawCatVal;
    const priceCop = Number((document.getElementById('new-product-price') as HTMLInputElement)?.value);
    const description = (document.getElementById('new-product-desc') as HTMLTextAreaElement)?.value.trim();

    const imageInput = document.getElementById('create-prod-image') as HTMLInputElement | null;
    const altInput = document.getElementById('create-prod-alt') as HTMLInputElement | null;
    const decorativeCheck = document.getElementById('create-prod-decorative') as HTMLInputElement | null;

    const file = imageInput?.files?.[0];
    const isDecorative = Boolean(decorativeCheck?.checked);
    const altText = altInput?.value.trim() || '';

    if (!code || !title || !collectionSlug || !priceCop) {
      if (errorMsg) {
        errorMsg.textContent = 'Por favor completa todos los campos obligatorios.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    if (!/^[A-Z0-9]{2,8}$/.test(code)) {
      if (errorMsg) {
        errorMsg.textContent = 'El código de prenda debe tener entre 2 y 8 caracteres alfanuméricos en mayúsculas (ej. DRP01 o JK01), sin guiones.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    if (file) {
      const imgValidation = validateProductImage(file);
      if (!imgValidation.valid) {
        if (errorMsg) {
          errorMsg.textContent = imgValidation.error || 'Archivo de imagen inválido.';
          errorMsg.classList.remove('hidden');
        }
        return;
      }
      if (!isDecorative && !altText) {
        if (errorMsg) {
          errorMsg.textContent = 'El texto alternativo es obligatorio salvo que marque la imagen como decorativa.';
          errorMsg.classList.remove('hidden');
        }
        return;
      }
    }

    const slug = title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || code.toLowerCase();

    try {
      const created = await api.createProduct({
        code,
        name: title,
        title,
        slug,
        collection_slug: collectionSlug,
        collection_id: collectionId,
        category_id: categoryId,
        category,
        price_cop: priceCop,
        description: description || undefined
      });

      if (file && (created?.code || code)) {
        try {
          const uploaded = await api.uploadMedia(file, isDecorative ? undefined : altText, isDecorative);
          await api.addMedia(created?.code || code, {
            media_asset_id: uploaded.id,
            role: 'cover'
          });
        } catch {
          console.warn('Prenda creada pero ocurrió un error al asociar la imagen de portada.');
        }
      }

      modal?.close();
      window.location.href = `/admin/products/detail?code=${encodeURIComponent(code)}`;
    } catch (err: unknown) {
      const apiErr = err as {
        error?: {
          message?: string;
          details?: Array<{ field?: string; message?: string }> | Record<string, unknown>;
        };
      };
      if (errorMsg) {
        let msg = apiErr?.error?.message || 'Error al crear la prenda.';
        if (Array.isArray(apiErr?.error?.details) && apiErr.error.details.length > 0) {
          const fieldErrors = apiErr.error.details
            .map(d => (d.field ? `${d.field}: ${d.message}` : d.message))
            .filter(Boolean)
            .join(', ');
          if (fieldErrors) {
            msg = `${msg} (${fieldErrors})`;
          }
        }
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden');
      }
    }
  });
}
