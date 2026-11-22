import type { TableState } from '../types/api';

export type UIState = 'loading' | 'success' | 'empty' | 'error';

export interface TableControllerOptions<T> {
  tableElement?: HTMLTableElement | null;
  tbodyElement?: HTMLTableSectionElement | null;
  paginationContainer?: HTMLElement | null;
  searchInput?: HTMLInputElement | null;
  filterSelectors?: Record<string, HTMLSelectElement | null>;
  initialPageSize?: 10 | 25 | 50;
  sortableColumns?: Record<string, (a: T, b: T, dir: 'asc' | 'desc') => number>;
  searchPredicate?: (item: T, query: string) => boolean;
  filterPredicate?: (item: T, filters: Record<string, string>) => boolean;
  rowRenderer?: (item: T, index: number) => string;
  emptyMessage?: string;
  errorMessage?: string;
  onStateChange?: (state: TableState) => void;
  onRetry?: () => void;
  syncWithUrl?: boolean;
}

export class TableController<T> {
  private rawData: T[] = [];
  private state: TableState;
  private uiState: UIState = 'loading';
  private errorMessage: string | null = null;
  private options: TableControllerOptions<T>;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private cleanups: Array<() => void> = [];

  constructor(options: TableControllerOptions<T> = {}) {
    this.options = {
      initialPageSize: 10,
      emptyMessage: 'No se encontraron registros que coincidan con los criterios de búsqueda.',
      errorMessage: 'Ocurrió un error al cargar la información.',
      syncWithUrl: false,
      ...options,
    };

    const initialPageSize = this.options.initialPageSize ?? 10;
    this.state = {
      currentPage: 1,
      pageSize: initialPageSize,
      totalRecords: 0,
      sortColumn: null,
      sortDirection: null,
      searchQuery: '',
      filterValues: {},
    };

    if (this.options.syncWithUrl) {
      this.readUrlParams();
    }

    this.bindDomEvents();
  }

  private readUrlParams(): void {
    if (typeof window === 'undefined' || !window.location) return;
    const params = new URLSearchParams(window.location.search);

    const page = parseInt(params.get('page') || '1', 10);
    if (!isNaN(page) && page > 0) this.state.currentPage = page;

    const size = parseInt(params.get('size') || '', 10);
    if (size === 10 || size === 25 || size === 50) this.state.pageSize = size;

    const q = params.get('q');
    if (q) this.state.searchQuery = q;

    const sort = params.get('sort');
    const dir = params.get('dir');
    if (sort) {
      this.state.sortColumn = sort;
      this.state.sortDirection = dir === 'desc' ? 'desc' : 'asc';
    }

    if (this.options.filterSelectors) {
      Object.keys(this.options.filterSelectors).forEach(key => {
        const val = params.get(key);
        if (val) this.state.filterValues[key] = val;
      });
    }
  }

  private syncUrlParams(): void {
    if (!this.options.syncWithUrl || typeof window === 'undefined' || !window.location || !window.history) return;
    const params = new URLSearchParams(window.location.search);

    if (this.state.currentPage > 1) {
      params.set('page', String(this.state.currentPage));
    } else {
      params.delete('page');
    }

    if (this.state.pageSize !== (this.options.initialPageSize ?? 10)) {
      params.set('size', String(this.state.pageSize));
    } else {
      params.delete('size');
    }

    if (this.state.searchQuery.trim()) {
      params.set('q', this.state.searchQuery.trim());
    } else {
      params.delete('q');
    }

    if (this.state.sortColumn && this.state.sortDirection) {
      params.set('sort', this.state.sortColumn);
      params.set('dir', this.state.sortDirection);
    } else {
      params.delete('sort');
      params.delete('dir');
    }

    Object.entries(this.state.filterValues).forEach(([k, v]) => {
      if (v) params.set(k, v);
      else params.delete(k);
    });

    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}${window.location.hash}`;
    window.history.replaceState(null, '', newUrl);
  }

  private bindDomEvents(): void {
    // Search input
    if (this.options.searchInput) {
      if (this.state.searchQuery) {
        this.options.searchInput.value = this.state.searchQuery;
      }
      const onSearch = () => {
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          this.setSearchQuery(this.options.searchInput?.value || '');
        }, 150);
      };
      this.options.searchInput.addEventListener('input', onSearch);
      this.cleanups.push(() => this.options.searchInput?.removeEventListener('input', onSearch));
    }

    // Filter selectors
    if (this.options.filterSelectors) {
      Object.entries(this.options.filterSelectors).forEach(([key, select]) => {
        if (!select) return;
        if (this.state.filterValues[key]) {
          select.value = this.state.filterValues[key];
        }
        const onChange = () => {
          this.setFilter(key, select.value);
        };
        select.addEventListener('change', onChange);
        this.cleanups.push(() => select.removeEventListener('change', onChange));
      });
    }

    // Table sort headers
    if (this.options.tableElement) {
      const thead = this.options.tableElement.querySelector('thead');
      if (thead) {
        const onHeaderClick = (e: MouseEvent) => {
          const target = (e.target as HTMLElement).closest('th[data-sort-key]') as HTMLElement | null;
          if (!target) return;
          const sortKey = target.getAttribute('data-sort-key');
          if (sortKey) this.toggleSort(sortKey);
        };
        thead.addEventListener('click', onHeaderClick);
        this.cleanups.push(() => thead.removeEventListener('click', onHeaderClick));
      }
    }
  }

  public setData(data: T[]): void {
    this.rawData = [...data];
    this.uiState = this.rawData.length === 0 ? 'empty' : 'success';
    this.errorMessage = null;
    this.validateCurrentPage();
    this.syncState();
    this.render();
  }

  public setLoading(loading: boolean): void {
    if (loading) {
      this.uiState = 'loading';
      this.render();
    }
  }

  public setError(error: string | null): void {
    this.errorMessage = error;
    this.uiState = error ? 'error' : (this.rawData.length === 0 ? 'empty' : 'success');
    this.render();
  }

  public getState(): TableState {
    return { ...this.state };
  }

  public getUIState(): UIState {
    return this.uiState;
  }

  public getErrorMessage(): string | null {
    return this.errorMessage;
  }

  public getProcessedData(): T[] {
    let result = [...this.rawData];

    // Search query filter
    if (this.state.searchQuery.trim() && this.options.searchPredicate) {
      const q = this.state.searchQuery.trim();
      result = result.filter(item => this.options.searchPredicate!(item, q));
    }

    // Filter selectors
    if (this.options.filterPredicate && Object.keys(this.state.filterValues).length > 0) {
      result = result.filter(item => this.options.filterPredicate!(item, this.state.filterValues));
    }

    // Sorting
    if (this.state.sortColumn && this.state.sortDirection && this.options.sortableColumns) {
      const sorter = this.options.sortableColumns[this.state.sortColumn];
      if (sorter) {
        const dir = this.state.sortDirection;
        result.sort((a, b) => sorter(a, b, dir));
      }
    }

    return result;
  }

  public getPagedData(): T[] {
    const processed = this.getProcessedData();
    const startIndex = (this.state.currentPage - 1) * this.state.pageSize;
    return processed.slice(startIndex, startIndex + this.state.pageSize);
  }

  public getTotalPages(): number {
    const total = this.getProcessedData().length;
    if (total === 0) return 1;
    return Math.ceil(total / this.state.pageSize);
  }

  public setPage(page: number): void {
    const totalPages = this.getTotalPages();
    const validPage = Math.max(1, Math.min(page, totalPages));
    if (this.state.currentPage !== validPage) {
      this.state.currentPage = validPage;
      this.syncState();
      this.render();
    }
  }

  public nextPage(): void {
    this.setPage(this.state.currentPage + 1);
  }

  public prevPage(): void {
    this.setPage(this.state.currentPage - 1);
  }

  public setPageSize(size: number): void {
    if (size !== this.state.pageSize && (size === 10 || size === 25 || size === 50)) {
      this.state.pageSize = size;
      this.state.currentPage = 1;
      this.syncState();
      this.render();
    }
  }

  public setSearchQuery(query: string): void {
    if (this.state.searchQuery !== query) {
      this.state.searchQuery = query;
      this.state.currentPage = 1;
      this.syncState();
      this.render();
    }
  }

  public setFilter(key: string, value: string): void {
    if (this.state.filterValues[key] !== value) {
      if (!value) {
        delete this.state.filterValues[key];
      } else {
        this.state.filterValues[key] = value;
      }
      this.state.currentPage = 1;
      this.syncState();
      this.render();
    }
  }

  public clearFilters(): void {
    this.state.searchQuery = '';
    this.state.filterValues = {};
    this.state.currentPage = 1;
    if (this.options.searchInput) {
      this.options.searchInput.value = '';
    }
    if (this.options.filterSelectors) {
      Object.values(this.options.filterSelectors).forEach(sel => {
        if (sel) sel.value = '';
      });
    }
    this.syncState();
    this.render();
  }

  public toggleSort(column: string): void {
    if (this.state.sortColumn !== column) {
      this.state.sortColumn = column;
      this.state.sortDirection = 'asc';
    } else if (this.state.sortDirection === 'asc') {
      this.state.sortDirection = 'desc';
    } else {
      this.state.sortColumn = null;
      this.state.sortDirection = null;
    }
    this.syncState();
    this.render();
  }

  private validateCurrentPage(): void {
    const totalPages = this.getTotalPages();
    if (this.state.currentPage > totalPages) {
      this.state.currentPage = Math.max(1, totalPages);
    }
  }

  private syncState(): void {
    const total = this.getProcessedData().length;
    this.state.totalRecords = total;
    this.syncUrlParams();
    this.options.onStateChange?.(this.getState());
  }

  public render(): void {
    this.renderAriaSortHeaders();
    this.renderBody();
    this.renderPagination();
  }

  private renderAriaSortHeaders(): void {
    if (!this.options.tableElement) return;
    const ths = this.options.tableElement.querySelectorAll<HTMLTableCellElement>('th[data-sort-key]');
    ths.forEach(th => {
      const key = th.getAttribute('data-sort-key');
      const sortIcon = th.querySelector('.sort-icon');
      if (key === this.state.sortColumn) {
        const isAsc = this.state.sortDirection === 'asc';
        th.setAttribute('aria-sort', isAsc ? 'ascending' : 'descending');
        if (sortIcon) sortIcon.textContent = isAsc ? '▲' : '▼';
      } else {
        th.setAttribute('aria-sort', 'none');
        if (sortIcon) sortIcon.textContent = '▲▼';
      }
    });
  }

  private renderBody(): void {
    if (!this.options.tbodyElement) return;

    if (this.uiState === 'loading') {
      const cols = this.options.tableElement?.querySelectorAll('thead th').length || 5;
      this.options.tbodyElement.innerHTML = Array.from({ length: 5 })
        .map(
          () => `
          <tr class="skeleton-row" aria-busy="true">
            <td colspan="${cols}">
              <div class="skeleton-shimmer" style="height: 24px; border-radius: 4px; background: var(--color-action-secondary-hover);"></div>
            </td>
          </tr>`
        )
        .join('');
      return;
    }

    if (this.uiState === 'error') {
      const cols = this.options.tableElement?.querySelectorAll('thead th').length || 5;
      this.options.tbodyElement.innerHTML = `
        <tr class="error-row">
          <td colspan="${cols}" style="text-align: center; padding: 2rem;">
            <div class="alert alert-danger" role="alert" style="display: inline-flex; align-items: center; gap: 1rem;">
              <span>${this.errorMessage || this.options.errorMessage}</span>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-table-retry">Reintentar</button>
            </div>
          </td>
        </tr>`;
      const retryBtn = this.options.tbodyElement.querySelector('#btn-table-retry');
      retryBtn?.addEventListener('click', () => this.options.onRetry?.());
      return;
    }

    const processed = this.getProcessedData();
    if (processed.length === 0) {
      const cols = this.options.tableElement?.querySelectorAll('thead th').length || 5;
      const hasActiveFilters = Boolean(this.state.searchQuery || Object.keys(this.state.filterValues).length > 0);
      this.options.tbodyElement.innerHTML = `
        <tr class="empty-row">
          <td colspan="${cols}" style="text-align: center; padding: 3rem 1rem; color: var(--color-text-secondary);">
            <p>${this.options.emptyMessage}</p>
            ${
              hasActiveFilters
                ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-table-clear-filters" style="margin-top: 0.5rem;">Limpiar filtros</button>`
                : ''
            }
          </td>
        </tr>`;
      const clearBtn = this.options.tbodyElement.querySelector('#btn-table-clear-filters');
      clearBtn?.addEventListener('click', () => this.clearFilters());
      return;
    }

    const paged = this.getPagedData();
    const startIndex = (this.state.currentPage - 1) * this.state.pageSize;
    const renderer = this.options.rowRenderer || ((item: any) => `<tr><td>${JSON.stringify(item)}</td></tr>`);
    this.options.tbodyElement.innerHTML = paged
      .map((item, idx) => renderer(item, startIndex + idx))
      .join('');
  }

  private renderPagination(): void {
    if (!this.options.paginationContainer) return;

    const total = this.getProcessedData().length;
    if (total === 0 || this.uiState !== 'success') {
      if (typeof this.options.paginationContainer.replaceChildren === 'function') {
        this.options.paginationContainer.replaceChildren();
      } else {
        this.options.paginationContainer.innerHTML = '';
      }
      return;
    }

    const start = (this.state.currentPage - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.currentPage * this.state.pageSize, total);
    const totalPages = this.getTotalPages();

    this.options.paginationContainer.innerHTML = `
      <nav class="pagination-bar" aria-label="Paginación de resultados" style="display: flex; justify-content: space-between; align-items: center; padding: 1rem 0; flex-wrap: wrap; gap: 1rem;">
        <div class="pagination-info" aria-live="polite" style="font-size: 0.85rem; color: var(--color-text-secondary);">
          Mostrando ${start}-${end} de ${total} registros
        </div>
        <div class="pagination-controls" style="display: flex; align-items: center; gap: 0.5rem;">
          <button type="button" class="btn btn-secondary btn-sm btn-page-prev" ${this.state.currentPage <= 1 ? 'disabled' : ''} aria-label="Página anterior">&larr; Ant</button>
          <span class="page-current" aria-current="page" style="font-weight: bold; padding: 0 0.5rem;">${this.state.currentPage} / ${totalPages}</span>
          <button type="button" class="btn btn-secondary btn-sm btn-page-next" ${this.state.currentPage >= totalPages ? 'disabled' : ''} aria-label="Página siguiente">Sig &rarr;</button>
        </div>
        <div class="pagination-size-selector" style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem;">
          <label for="table-page-size">Por página:</label>
          <select id="table-page-size" class="form-select form-select-sm" style="padding: 0.2rem 0.5rem; background: var(--color-surface-sunken); color: var(--color-text-primary); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-xs);">
            <option value="10" ${this.state.pageSize === 10 ? 'selected' : ''}>10</option>
            <option value="25" ${this.state.pageSize === 25 ? 'selected' : ''}>25</option>
            <option value="50" ${this.state.pageSize === 50 ? 'selected' : ''}>50</option>
          </select>
        </div>
      </nav>
    `;

    const prevBtn = this.options.paginationContainer.querySelector('.btn-page-prev');
    const nextBtn = this.options.paginationContainer.querySelector('.btn-page-next');
    const sizeSelect = this.options.paginationContainer.querySelector('#table-page-size') as HTMLSelectElement | null;

    prevBtn?.addEventListener('click', () => this.prevPage());
    nextBtn?.addEventListener('click', () => this.nextPage());
    sizeSelect?.addEventListener('change', () => {
      const val = parseInt(sizeSelect.value, 10);
      if (!isNaN(val)) this.setPageSize(val);
    });
  }

  public destroy(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.cleanups.forEach(fn => fn());
    this.cleanups = [];
  }
}
