'use client';

import { useOptimisticCrud } from '@/hooks/use-optimistic-crud';
import {
  Category,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '../models/category.model';
import { categoryService } from '../services/category.service';

function buildOptimistic(data: CreateCategoryRequest, tempId: string): Category {
  return {
    id: tempId,
    name: data.name,
    description: data.description,
    idParent: data.idParent,
    available: true,
    productCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function useCategories(includeUnavailable = false) {
  return useOptimisticCrud<Category, CreateCategoryRequest, UpdateCategoryRequest>({
    queryKey: includeUnavailable ? ['categories', 'all'] : ['categories'],
    queryFn: () => categoryService.getAll({ includeUnavailable }),
    createFn: (data) => categoryService.create(data),
    updateFn: (id, data) => categoryService.update(id, data),
    deleteFn: (id) => categoryService.delete(id),
    buildOptimistic,
  });
}
