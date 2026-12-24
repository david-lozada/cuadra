'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminDiscountCodesService } from '../services/admin-discount-codes.service';
import type {
  CreateAdminDiscountCodeRequest,
  UpdateAdminDiscountCodeRequest,
} from '../models/admin-discount-code.model';

export function useAdminDiscountCodes() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['adminDiscountCodes'],
    queryFn: () => adminDiscountCodesService.getAll(),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['adminDiscountCodes'] });

  const create = useMutation({
    mutationFn: (data: CreateAdminDiscountCodeRequest) =>
      adminDiscountCodesService.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: UpdateAdminDiscountCodeRequest;
    }) => adminDiscountCodesService.update(id, data),
    onSuccess: invalidate,
  });

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    create,
    update,
  };
}
