/**
 * Frontend API Client Contract: Ficha Técnica & Auditoría de Prendas
 * Feature: 011-fix-ficha-tecnica-auditoria
 */

import type { Product, Collection, SizeChart, ProductVariant, ProductMediaDetail } from '../../../../frontend/src/types/catalog';
import type { ApiResponseError } from '../../../../frontend/src/types/api';

export interface CatalogApiClientContract {
  /**
   * Consulta una prenda por su código de catálogo (ej. 'PRU', 'DRP01-TEE01').
   * Retorna el objeto Product completo o lanza ApiResponseError (404 si no existe).
   */
  getProductByCode(code: string): Promise<Product>;

  /**
   * Obtiene la lista completa de colecciones activas para dropdowns y filtros.
   */
  getCollections(): Promise<Collection[]>;

  /**
   * Obtiene la lista completa de guías de tallas con sus medidas.
   * Llama a GET /admin/v1/size-charts en backend o DemoStorage.getSizeCharts() en modo demo.
   */
  getSizeCharts(): Promise<SizeChart[]>;

  /**
   * Consulta una guía de tallas específica por su ID numérico.
   */
  getSizeChart(chartId: number): Promise<SizeChart>;

  /**
   * Actualiza los atributos de una prenda identificada por su código o ID.
   */
  updateProduct(idOrCode: string | number, updates: Partial<Product>): Promise<Product>;

  /**
   * Solicita la publicación de una prenda en borrador.
   * Lanza ApiResponseError (422 con array de missing requirements) si no cumple las 9 reglas.
   */
  publishProduct(code: string): Promise<Product>;

  /**
   * Lista variantes de una prenda utilizando su código único.
   */
  getVariants(productCode: string): Promise<ProductVariant[]>;

  /**
   * Agrega una variante de color y talla a una prenda mediante su código único.
   */
  addVariant(productCode: string, colorCode: string, sizeCode: string, isActive?: boolean): Promise<ProductVariant>;

  /**
   * Lista medios asociados a una prenda mediante su código único.
   */
  getProductMedia(productCode: string): Promise<ProductMediaDetail[]>;
}

export interface FichaTecnicaLoadingResult {
  product: Product;
  collections: Collection[];
  sizeCharts: SizeChart[];
  auxiliaryError?: string;
}
