import { apiFetch } from '@/services/api';

import type {
  CashCategory,
  CashMovement,
  CashMovementFilters,
  CashSummary,
  CreateCashCategoryData,
  CreateCashMovementData,
} from '@/types/cash.type';

export function getCashMovements(filters: CashMovementFilters = {}) {
  const params = new URLSearchParams();

  if (filters.desde) {
    params.set('desde', filters.desde);
  }

  if (filters.hasta) {
    params.set('hasta', filters.hasta);
  }

  if (filters.tipo) {
    params.set('tipo', filters.tipo);
  }

  if (filters.categoriaId) {
    params.set('categoriaId', String(filters.categoriaId));
  }

  if (filters.buscar) {
    params.set('buscar', filters.buscar);
  }

  if (filters.socioId) {
    params.set('socioId', String(filters.socioId));
  }

  const query = params.toString();

  return apiFetch<CashMovement[]>(
    `/caja/movimientos${query ? `?${query}` : ''}`,
  );
}

export function getCashCategories() {
  return apiFetch<CashCategory[]>('/caja/categorias');
}

export function createCashMovement(data: CreateCashMovementData) {
  return apiFetch<CashMovement>('/caja/movimientos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function createCashCategory(data: CreateCashCategoryData) {
  return apiFetch<CashCategory>('/caja/categorias', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function deactivateCashCategory(id: number) {
  return apiFetch<CashCategory>(`/caja/categorias/${id}`, {
    method: 'DELETE',
  });
}

export function getSummary() {
  return apiFetch<CashSummary>('/caja/movimientos/resumen');
}

export function cancelCashMovement(id: number, motivo: string) {
  return apiFetch<CashMovement>(`/caja/movimientos/${id}/anular`, {
    method: 'PATCH',
    body: JSON.stringify({ motivo }),
  });
}

export function uploadCashMovementReceipt(id: number, file: File) {
  const formData = new FormData();
  formData.append('comprobante', file);

  return apiFetch<{ comprobanteUrl: string }>(
    `/caja/movimientos/${id}/comprobante`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function getCashMovementReceipt(id: number) {
  return apiFetch<{ url: string }>(`/caja/movimientos/${id}/comprobante`);
}
