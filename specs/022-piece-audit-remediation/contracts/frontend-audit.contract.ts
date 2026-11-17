/**
 * Frontend Contracts: Reference Data, Form Values and Audit Evaluation
 * Ubicación: specs/022-piece-audit-remediation/contracts/frontend-audit.contract.ts
 */

import type {
  Product,
  SizeChart,
  ProductVariant,
  ProductMediaDetail,
  Color,
  FitType,
  PrintTechnique,
  SizeRef,
  ReferenceData,
} from '../../../frontend/src/types/catalog';

export type { FitType, PrintTechnique, SizeRef, ReferenceData };

export interface GeneralDataFormValues {
  title: string;
  priceCop: number;
  collectionId: number;
  description: string;
  fitTypeCode?: string | null;
  printTechniqueCode?: string | null;
  fabricComposition?: string | null;
  fabricWeightGsm?: number | null;
  careInstructions?: string | null;
  specsVerified?: boolean;
}

export interface AuditEvaluationResult {
  passPrice: boolean;
  passFit: boolean;
  passPrint: boolean;
  passFabric: boolean;
  passCare: boolean;
  passVerified: boolean;
  passVariants: boolean;
  passCover: boolean;
  passSizeChart: boolean;
  passedCount: number;
  missingRequirements: string[];
}

export interface AuditContext {
  product: Product;
  sizeCharts: SizeChart[];
  variants: ProductVariant[];
  media: ProductMediaDetail[];
}

export type EvaluateRequirementsFn = (
  context: AuditContext
) => AuditEvaluationResult;
