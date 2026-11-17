import { createStateStore } from '../../lib/state-store';
import { TableController } from '../../lib/table-controller';
import type { Product, Collection } from '../../types/catalog';

export interface ProductsState {
  allProducts: Product[];
  allCollections: Collection[];
}

export const productsStore = createStateStore<ProductsState>({
  allProducts: [],
  allCollections: [],
});

let tableControllerInstance: TableController<Product> | null = null;

export function getTableController(): TableController<Product> | null {
  return tableControllerInstance;
}

export function setTableController(ctrl: TableController<Product> | null): void {
  tableControllerInstance = ctrl;
}

export function getAllProducts(): Product[] {
  return productsStore.getState().allProducts as Product[];
}

export function setAllProducts(products: Product[]): void {
  productsStore.setState({ allProducts: products });
}

export function getAllCollections(): Collection[] {
  return productsStore.getState().allCollections as Collection[];
}

export function setAllCollections(cols: Collection[]): void {
  productsStore.setState({ allCollections: cols });
}
