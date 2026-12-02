import { createPinia, setActivePinia } from 'pinia';

import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OfferCategoriesModal from '@/components/offers/OfferCategoriesModal.vue';

import {
  createCategory,
  deactivateCategory,
  getCategories,
  updateCategory,
} from '@/services/categoriesService';

import type { Category } from '@/types/offer.type';

vi.mock('@/services/categoriesService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/categoriesService')>()),
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deactivateCategory: vi.fn(),
}));

const CATEGORIAS: Category[] = [
  { id: 1, nombre: 'Ventas', descripcion: 'Comercio', activa: true },
  { id: 2, nombre: 'Gastronomía', descripcion: null, activa: true },
  { id: 3, nombre: 'Textil', descripcion: null, activa: false },
];

async function mountOpen() {
  const pinia = createPinia();
  setActivePinia(pinia);

  const wrapper = mount(OfferCategoriesModal, {
    props: { open: false },
    global: { plugins: [pinia], stubs: { teleport: true } },
  });

  // Carga al abrirse, como el de caja.
  await wrapper.setProps({ open: true });
  await flushPromises();

  return wrapper;
}

function button(wrapper: Awaited<ReturnType<typeof mountOpen>>, label: string) {
  return wrapper.get(`button[aria-label="${label}"]`);
}

describe('OfferCategoriesModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue(CATEGORIAS);
  });

  it('muestra las activas y aparte las desactivadas, para reactivarlas', async () => {
    const wrapper = await mountOpen();

    const activas = wrapper.get('[data-test="activas"]').text();
    expect(activas).toContain('Ventas');
    expect(activas).toContain('Comercio');
    expect(activas).toContain('Gastronomía');
    expect(activas).not.toContain('Textil');

    expect(wrapper.get('[data-test="desactivadas"]').text()).toContain(
      'Textil',
    );
  });

  it('crea una categoría con nombre y descripción, sin espacios de más', async () => {
    vi.mocked(createCategory).mockResolvedValue({
      id: 4,
      nombre: 'Salud',
      descripcion: null,
      activa: true,
    });
    const wrapper = await mountOpen();

    await wrapper.get('#offer-category-nombre').setValue('  Salud ');
    await wrapper.get('#offer-category-descripcion').setValue('   ');
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Agregar categoría'))!
      .trigger('click');
    await flushPromises();

    expect(createCategory).toHaveBeenCalledWith({
      nombre: 'Salud',
      descripcion: null,
    });
    expect(wrapper.emitted('updated')).toHaveLength(1);
    // Vuelve a pedir la lista para mostrarla.
    expect(getCategories).toHaveBeenCalledTimes(2);
  });

  it('no manda una categoría sin nombre', async () => {
    const wrapper = await mountOpen();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Agregar categoría'))!
      .trigger('click');

    expect(createCategory).not.toHaveBeenCalled();
  });

  it('edita el nombre y la descripción de una categoría', async () => {
    vi.mocked(updateCategory).mockResolvedValue(CATEGORIAS[0]!);
    const wrapper = await mountOpen();

    await button(wrapper, 'Editar Ventas').trigger('click');
    await wrapper
      .get('input[aria-label="Nombre de Ventas"]')
      .setValue('Ventas y atención');
    await wrapper.get('input[aria-label="Descripción de Ventas"]').setValue('');
    await button(wrapper, 'Guardar cambios').trigger('click');
    await flushPromises();

    expect(updateCategory).toHaveBeenCalledWith(1, {
      nombre: 'Ventas y atención',
      descripcion: null,
    });
    expect(wrapper.emitted('updated')).toHaveLength(1);
  });

  it('desactiva una activa y reactiva una desactivada', async () => {
    vi.mocked(deactivateCategory).mockResolvedValue(undefined);
    vi.mocked(updateCategory).mockResolvedValue(CATEGORIAS[2]!);
    const wrapper = await mountOpen();

    await button(wrapper, 'Desactivar Gastronomía').trigger('click');
    await flushPromises();
    expect(deactivateCategory).toHaveBeenCalledWith(2);

    await button(wrapper, 'Reactivar Textil').trigger('click');
    await flushPromises();
    expect(updateCategory).toHaveBeenCalledWith(3, { activa: true });

    expect(wrapper.emitted('updated')).toHaveLength(2);
  });
});
