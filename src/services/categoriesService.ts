import type { Category } from '@/types/offer.type';

import { apiFetch } from './api';

export type ActiveCategory = { id: number; nombre: string };

/** Los mismos largos que el backend (`VarChar(100)` y `VarChar(255)`). */
export const CATEGORY_NAME_MAX = 100;
export const CATEGORY_DESCRIPTION_MAX = 255;

export type CategoryData = {
  nombre: string;
  descripcion: string | null;
};

/** Las categorías activas, sin sesión (las usa el registro). */
export function getActiveCategories() {
  return apiFetch<ActiveCategory[]>('/categorias/activas');
}

/** Todas, también las desactivadas. */
export function getCategories() {
  return apiFetch<Category[]>('/categorias');
}

/** Solo la administración. Toda categoría nueva nace activa. */
export function createCategory(data: CategoryData) {
  return apiFetch<Category>('/categorias', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Cambia nombre o descripción, o la reactiva con `activa: true`. */
export function updateCategory(
  id: number,
  data: Partial<CategoryData> & { activa?: boolean },
) {
  return apiFetch<Category>(`/categorias/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

/**
 * El backend no la borra: la desactiva. Ya no se elige en ofertas nuevas ni en
 * el registro, y las ofertas que la tenían la conservan.
 */
export function deactivateCategory(id: number) {
  return apiFetch<void>(`/categorias/${id}`, { method: 'DELETE' });
}
