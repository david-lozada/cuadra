'use client';

import { useState, useCallback, useEffect } from 'react';
import { Role } from '../models/role.model';
import { roleService } from '../services/role.service';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

export function useRoles() {
  const [items, setItems] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await roleService.getAll();
      setItems(data);
    } catch (err) {
      setError(userFacingApiError(err, 'Error al cargar roles'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  return { items, loading, error, loadItems };
}
