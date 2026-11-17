import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TableController } from './table-controller';

interface TestItem {
  id: number;
  code: string;
  name: string;
  status: string;
}

const mockData: TestItem[] = Array.from({ length: 45 }, (_, i) => ({
  id: i + 1,
  code: `COD-${String(i + 1).padStart(3, '0')}`,
  name: `Item ${i + 1}`,
  status: i % 2 === 0 ? 'active' : 'inactive',
}));

describe('TableController', () => {
  let controller: TableController<TestItem>;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('inicializa con estado predeterminado de 10 registros por página en la página 1', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
    });
    controller.setData(mockData);

    const state = controller.getState();
    expect(state.currentPage).toBe(1);
    expect(state.pageSize).toBe(10);
    expect(state.totalRecords).toBe(45);
    expect(state.sortColumn).toBeNull();
    expect(state.sortDirection).toBeNull();
    expect(state.searchQuery).toBe('');

    const pageItems = controller.getPagedData();
    expect(pageItems.length).toBe(10);
    expect(pageItems[0].code).toBe('COD-001');
    expect(pageItems[9].code).toBe('COD-010');
    expect(controller.getTotalPages()).toBe(5);
  });

  it('navega entre páginas correctamente (setPage, nextPage, prevPage)', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
    });
    controller.setData(mockData);

    controller.nextPage();
    expect(controller.getState().currentPage).toBe(2);
    expect(controller.getPagedData()[0].code).toBe('COD-011');

    controller.setPage(5);
    expect(controller.getState().currentPage).toBe(5);
    expect(controller.getPagedData().length).toBe(5); // 45 items, page 5 has 5 items

    // No debe sobrepasar la última página
    controller.nextPage();
    expect(controller.getState().currentPage).toBe(5);

    controller.prevPage();
    expect(controller.getState().currentPage).toBe(4);

    // No debe ser menor que página 1
    controller.setPage(0);
    expect(controller.getState().currentPage).toBe(1);
  });

  it('cambia el tamaño de página y reinicia a la página 1', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
    });
    controller.setData(mockData);
    controller.setPage(3);

    controller.setPageSize(25);
    expect(controller.getState().pageSize).toBe(25);
    expect(controller.getState().currentPage).toBe(1);
    expect(controller.getPagedData().length).toBe(25);
    expect(controller.getTotalPages()).toBe(2);
  });

  it('filtra por búsqueda y reinicia a la página 1', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
      searchPredicate: (item, query) =>
        item.name.toLowerCase().includes(query.toLowerCase()) ||
        item.code.toLowerCase().includes(query.toLowerCase()),
    });
    controller.setData(mockData);
    controller.setPage(2);

    controller.setSearchQuery('Item 1'); // Debería coincidir con Item 1, 10-19
    expect(controller.getState().currentPage).toBe(1);
    expect(controller.getState().searchQuery).toBe('Item 1');

    const filtered = controller.getProcessedData();
    expect(filtered.every(item => item.name.includes('Item 1') || item.code.includes('Item 1'))).toBe(true);
  });

  it('filtra por selectores combinados', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
      filterPredicate: (item, filters) => {
        if (filters.status && item.status !== filters.status) return false;
        return true;
      },
    });
    controller.setData(mockData);

    controller.setFilter('status', 'active');
    const filtered = controller.getProcessedData();
    expect(filtered.every(i => i.status === 'active')).toBe(true);
    expect(filtered.length).toBe(23); // pares entre 0 y 44

    controller.clearFilters();
    expect(controller.getProcessedData().length).toBe(45);
  });

  it('ordena ascendente, descendente y regresa a neutral', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
      sortableColumns: {
        code: (a, b, dir) => {
          const res = a.code.localeCompare(b.code);
          return dir === 'asc' ? res : -res;
        },
      },
    });
    controller.setData(mockData);

    // Clic 1: asc
    controller.toggleSort('code');
    expect(controller.getState().sortColumn).toBe('code');
    expect(controller.getState().sortDirection).toBe('asc');
    expect(controller.getPagedData()[0].code).toBe('COD-001');

    // Clic 2: desc
    controller.toggleSort('code');
    expect(controller.getState().sortColumn).toBe('code');
    expect(controller.getState().sortDirection).toBe('desc');
    expect(controller.getPagedData()[0].code).toBe('COD-045');

    // Clic 3: neutral
    controller.toggleSort('code');
    expect(controller.getState().sortColumn).toBeNull();
    expect(controller.getState().sortDirection).toBeNull();
    expect(controller.getPagedData()[0].code).toBe('COD-001');
  });

  it('maneja los 4 estados de interfaz (loading, success, empty, error)', () => {
    controller = new TableController<TestItem>({
      initialPageSize: 10,
    });

    controller.setLoading(true);
    expect(controller.getUIState()).toBe('loading');

    controller.setData(mockData);
    expect(controller.getUIState()).toBe('success');

    controller.setData([]);
    expect(controller.getUIState()).toBe('empty');

    controller.setError('Fallo de conexión');
    expect(controller.getUIState()).toBe('error');
    expect(controller.getErrorMessage()).toBe('Fallo de conexión');
  });
});
