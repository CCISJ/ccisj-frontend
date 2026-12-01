import { createMemoryHistory, createRouter } from 'vue-router';

import { createPinia, setActivePinia } from 'pinia';

import JobOffersView from '@/views/offers/JobOffersView.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getOffers } from '@/services/offersService';

import type { Offer } from '@/types/offer.type';

vi.mock('@/services/offersService', () => ({ getOffers: vi.fn() }));
vi.mock('@/services/applicationsService', () => ({
  getMyApplications: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/services/cvService', () => ({ getMyCv: vi.fn() }));

function oferta(id: number, titulo: string, categoria: [number, string]) {
  const [categoriaId, nombre] = categoria;

  return {
    id,
    socioId: 2,
    titulo,
    descripcion: 'Descripción',
    ubicacion: null,
    modalidad: 'PRESENCIAL',
    cantidadVacantes: 1,
    fechaPublicacion: '2026-11-01T15:00:00.000Z',
    fechaCierre: null,
    estado: 'ACTIVA',
    socio: {
      id: 2,
      razonSocial: 'Almacén Central',
      giroComercial: 'Comercio',
      ciudad: 'San José de Mayo',
    },
    categorias: [
      {
        categoriaId,
        categoria: { id: categoriaId, nombre, descripcion: null, activa: true },
      },
    ],
  } satisfies Offer;
}

const VENTAS: [number, string] = [1, 'Ventas'];
const LOGISTICA: [number, string] = [2, 'Logística'];

async function mountView() {
  // Sin sesión: la bolsa de trabajo es pública (RF-41).
  setActivePinia(createPinia());

  const stub = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/ofertas', name: 'ofertas', component: JobOffersView },
      { path: '/ofertas/:id', name: 'oferta-detalle', component: stub },
      { path: '/ofertas/nueva', name: 'oferta-nueva', component: stub },
    ],
  });

  await router.push('/ofertas');

  const wrapper = mount(JobOffersView, { global: { plugins: [router] } });
  await flushPromises();

  return wrapper;
}

const titles = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper.findAll('li h2').map((title) => title.text());

describe('bolsa de trabajo: filtro por categoría', () => {
  beforeEach(() => {
    vi.mocked(getOffers).mockResolvedValue([
      oferta(1, 'Cajero', VENTAS),
      oferta(2, 'Repartidor', LOGISTICA),
      oferta(3, 'Vendedor de mostrador', VENTAS),
    ]);
  });

  it('al elegir una categoría quedan solo las ofertas de esa categoría', async () => {
    const wrapper = await mountView();

    expect(titles(wrapper)).toEqual([
      'Cajero',
      'Repartidor',
      'Vendedor de mostrador',
    ]);

    const select = wrapper.get('select[aria-label="Filtrar por categoría"]');

    // Solo ofrece las categorías que tienen alguna oferta, por nombre.
    expect(select.findAll('option').map((option) => option.text())).toEqual([
      'Todas las categorías',
      'Logística',
      'Ventas',
    ]);

    await select.setValue('1');

    expect(titles(wrapper)).toEqual(['Cajero', 'Vendedor de mostrador']);

    await select.setValue('2');

    expect(titles(wrapper)).toEqual(['Repartidor']);

    await select.setValue('TODAS');

    expect(titles(wrapper)).toHaveLength(3);
  });
});
