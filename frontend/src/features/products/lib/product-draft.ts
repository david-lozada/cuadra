import type { Product } from '@/features/products/models/product.model';
import {
  DEFAULT_MARGIN,
  DEFAULT_MIN_STOCK,
  computePvpUsd,
  productMinStock,
} from '@/features/products/lib/product-catalog';

export interface ProductDraft {
  code: string;
  name: string;
  idCategory: string;
  idBrand: string;
  idTax: string;
  baseCost: number;
  margin: number;
  dollarPrice: number;
  minStock: number;
  observation: string;
  image: string;
  available: boolean;
  pvpOverride: boolean;
  initialStock: number;
  initialSupplierId: string;
  initialBatchId: string;
}

export function emptyProductDraft(): ProductDraft {
  return {
    code: '',
    name: '',
    idCategory: '',
    idBrand: '',
    idTax: '',
    baseCost: 0,
    margin: DEFAULT_MARGIN,
    dollarPrice: 0,
    minStock: DEFAULT_MIN_STOCK,
    observation: '',
    image: '',
    available: true,
    pvpOverride: false,
    initialStock: 0,
    initialSupplierId: '',
    initialBatchId: '',
  };
}

export function draftFromProduct(product: Product): ProductDraft {
  const baseCost = product.baseCost ?? 0;
  const computed = computePvpUsd(baseCost, product.margin ?? DEFAULT_MARGIN);
  const stored = product.dollarPrice ?? (baseCost > 0 ? computed : 0);
  const override = baseCost <= 0 || Math.abs(stored - computed) > 0.009;
  return {
    code: product.code,
    name: product.name,
    idCategory: product.idCategory ?? '',
    idBrand: product.idBrand ?? '',
    idTax: product.idTax ?? '',
    baseCost: product.baseCost ?? 0,
    margin: product.margin ?? DEFAULT_MARGIN,
    dollarPrice: stored,
    minStock: productMinStock(product),
    observation: product.observation ?? '',
    image: product.image ?? '',
    available: product.available,
    pvpOverride: override,
    initialStock: 0,
    initialSupplierId: '',
    initialBatchId: '',
  };
}
