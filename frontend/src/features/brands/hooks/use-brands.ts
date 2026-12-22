'use client';

import { useOptimisticCrud } from '@/hooks/use-optimistic-crud';
import { Brand, CreateBrandRequest, UpdateBrandRequest } from '../models/brand.model';
import { brandService } from '../services/brand.service';

function buildOptimistic(data: CreateBrandRequest, tempId: string): Brand {
  return {
    id: tempId,
    name: data.name,
    description: data.description,
    available: true,
    productCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function useBrands(includeUnavailable = false) {
  return useOptimisticCrud<Brand, CreateBrandRequest, UpdateBrandRequest>({
    queryKey: includeUnavailable ? ['brands', 'all'] : ['brands'],
    queryFn: () => brandService.getAll({ includeUnavailable }),
    createFn: (data) => brandService.create(data),
    updateFn: (id, data) => brandService.update(id, data),
    deleteFn: (id) => brandService.delete(id),
    buildOptimistic,
  });
}
