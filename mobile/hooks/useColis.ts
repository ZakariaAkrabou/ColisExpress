//useColis.ts

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getColis,
  createColis,
  updateColis,
  updateColisStatusBulk,
  deleteColis,
  deleteColisBulk,
  deleteAllColis,
} from '../services/colisServece';

import type {
  Colis,
  CreateColisInput,
  UpdateColisInput,
  ColisFilters,
} from '../types/colis.types';

/**
 * @param direction Optional route (FR_TO_MA / MA_TO_FR). When given, only the colis
 * of that route are loaded and refreshed. Without it, all colis are loaded.
 */
export const useColis = (direction?: ColisFilters['direction']) => {
  const [colis, setColis] = useState<Colis[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ignore answers to older requests (e.g. the user switched route quickly)
  const requestIdRef = useRef(0);

  const fetchColis = useCallback(async (filters?: ColisFilters) => {
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);
      setError(null);

      const data = await getColis(direction ? { ...filters, direction } : filters);
      if (requestId === requestIdRef.current) setColis(data);

      return data;
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch colis';

      setError(message);
      console.error('Fetch Colis Error:', err);

      throw err;
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [direction]);

  const addColis = useCallback(async (data: CreateColisInput) => {
    try {
      setError(null);

      const newColis = await createColis(data);

      setColis((previous) => [...previous, newColis]);

      return newColis;
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to create colis';

      setError(message);
      console.error('Create Colis Error:', err);

      throw err;
    }
  }, []);

  const modifyColis = useCallback(
    async (id: string, data: UpdateColisInput) => {
      try {
        setError(null);

        const updatedColis = await updateColis(id, data);

        setColis((previous) =>
          previous.map((item) =>
            item.id === id ? updatedColis : item
          )
        );

        return updatedColis;
      } catch (err: any) {
        const message =
          err?.response?.data?.message ||
          err?.message ||
          'Failed to update colis';

        setError(message);
        console.error('Update Colis Error:', err);

        throw err;
      }
    },
    []
  );

  const modifyColisStatusBulk = useCallback(
    async (ids: string[], status: Colis['status']) => {
      try {
        setError(null);

        const result = await updateColisStatusBulk(ids, status);
        const updatedMap = new Map(result.colis.map((item) => [item.id, item]));

        setColis((previous) =>
          previous.map((item) => updatedMap.get(item.id) ?? item)
        );

        return result;
      } catch (err: any) {
        const message =
          err?.response?.data?.message ||
          err?.message ||
          'Failed to update status for selected colis';

        setError(message);
        console.error('Bulk Update Status Error:', err);

        throw err;
      }
    },
    []
  );

  const removeColis = useCallback(async (id: string) => {
    try {
      setError(null);

      await deleteColis(id);

      setColis((previous) => previous.filter((item) => item.id !== id));

      // Backend renumbers the remaining colis after deletion.
      await fetchColis();
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to delete colis';

      setError(message);
      console.error('Delete Colis Error:', err);

      throw err;
    }
  }, [fetchColis]);

  const removeColisBulk = useCallback(async (ids: string[]) => {
    try {
      setError(null);

      const deletedCount = await deleteColisBulk(ids);

      // Refresh because the backend renumbers remaining commands.
      await fetchColis();

      return deletedCount;
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to delete selected colis';

      setError(message);
      console.error('Bulk Delete Colis Error:', err);

      throw err;
    }
  }, [fetchColis]);

  const removeAllColis = useCallback(async () => {
    try {
      setError(null);

      const deletedCount = await deleteAllColis();
      setColis([]);

      return deletedCount;
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to delete all colis';

      setError(message);
      console.error('Delete All Colis Error:', err);

      throw err;
    }
  }, []);

  // Load on mount, and again whenever the route changes (clear first so the
  // other route's colis are never shown in between)
  useEffect(() => {
    setColis([]);
    fetchColis().catch(() => {
      // Error is already stored in the hook state.
    });
  }, [fetchColis]);

  return {
    colis,
    loading,
    error,
    fetchColis,
    addColis,
    modifyColis,
    modifyColisStatusBulk,
    removeColis,
    removeColisBulk,
    removeAllColis,
  };
};
