import { createStateStore } from '../../lib/state-store';
import type { Product, Collection, SizeChart, ProductVariant, ProductMediaDetail } from '../../types/catalog';

export interface PublishState {
  currentProduct: Product | null;
  currentCollections: Collection[];
  currentSizeCharts: SizeChart[];
  currentVariants: ProductVariant[];
  currentMedia: ProductMediaDetail[];
  currentCode: string;
}

export const publishStore = createStateStore<PublishState>({
  currentProduct: null,
  currentCollections: [],
  currentSizeCharts: [],
  currentVariants: [],
  currentMedia: [],
  currentCode: '',
});

export function getCurrentProduct(): Product | null {
  return publishStore.getState().currentProduct;
}

export function setCurrentProduct(prod: Product | null): void {
  publishStore.setState({ currentProduct: prod });
}

export function getCurrentCollections(): Collection[] {
  return publishStore.getState().currentCollections as Collection[];
}

export function setCurrentCollections(cols: Collection[]): void {
  publishStore.setState({ currentCollections: cols });
}

export function getCurrentSizeCharts(): SizeChart[] {
  return publishStore.getState().currentSizeCharts as SizeChart[];
}

export function setCurrentSizeCharts(charts: SizeChart[]): void {
  publishStore.setState({ currentSizeCharts: charts });
}

export function getCurrentVariants(): ProductVariant[] {
  return (publishStore.getState().currentVariants || []) as ProductVariant[];
}

export function setCurrentVariants(vars: ProductVariant[]): void {
  publishStore.setState({ currentVariants: vars });
}

export function getCurrentMedia(): ProductMediaDetail[] {
  return (publishStore.getState().currentMedia || []) as ProductMediaDetail[];
}

export function setCurrentMedia(media: ProductMediaDetail[]): void {
  publishStore.setState({ currentMedia: media });
}

export function getCurrentCode(): string {
  return publishStore.getState().currentCode;
}

export function setCurrentCode(code: string): void {
  publishStore.setState({ currentCode: code });
}
