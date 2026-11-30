import { createMemoryHistory, createRouter } from 'vue-router';

import { createPinia, setActivePinia } from 'pinia';

import AdminApplicationsView from '@/views/applications/AdminApplicationsView.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAllApplications } from '@/services/applicationsService';

import type { AdminApplication } from '@/types/application.type';

vi.mock('@/services/applicationsService', () => ({
  getAllApplications: vi.fn(),
}));

function application(
  id: number,
  nombre: string,
  oferta: string,
  estado: AdminApplication['estado'],
): AdminApplication {
  return {
    id,
    fechaPostulacion: '2026-11-10T12:00:00.000Z',
    estado,
    oferta: { id: id + 100, titulo: oferta, estado: 'ACTIVA' },
    postulante: {
      id,
      nombre,
      apellido: 'Pérez',
      usuario: { email: `${nombre.toLowerCase()}@mail.uy` },
    },
    historial: [
      { estado: 'ENVIADA', fecha: '2026-11-10T12:00:00.000Z' },
      ...(estado === 'ENVIADA'
        ? []
        : [{ estado, fecha: '2026-11-12T12:00:00.000Z' }]),
    ],
  };
}

async function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      {
        path: '/ofertas/:id',
        name: 'oferta-detalle',
        component: { template: '<div />' },
      },
    ],
  });

  const wrapper = mount(AdminApplicationsView, {
    global: { plugins: [pinia, router] },
  });
  await flushPromises();

  return wrapper;
}

describe('AdminApplicationsView (RF-37)', () => {
  beforeEach(() => {
    vi.mocked(getAllApplications).mockResolvedValue([
      application(1, 'Ana', 'Cajera', 'ENVIADA'),
      application(2, 'Bruno', 'Chofer', 'SELECCIONADO'),
      application(3, 'Carla', 'Chofer', 'RETIRADA'),
    ]);
  });

  it('lista todas las postulaciones, con la oferta y el estado', async () => {
    const wrapper = await mountView();

    const items = wrapper.findAll('[data-test="postulacion"]');

    expect(items).toHaveLength(3);
    expect(items[1]!.text()).toContain('Bruno Pérez');
    expect(items[1]!.text()).toContain('Chofer');
    expect(items[1]!.text()).toContain('Seleccionado');
    // Con más de un estado, se puede ver el historial.
    expect(items[1]!.find('details').exists()).toBe(true);
    expect(items[0]!.find('details').exists()).toBe(false);
  });

  it('filtra por texto (sin tildes) y por estado', async () => {
    const wrapper = await mountView();

    await wrapper.get('#postulaciones-buscar').setValue('chofer');
    expect(wrapper.findAll('[data-test="postulacion"]')).toHaveLength(2);

    await wrapper.get('#postulaciones-estado').setValue('RETIRADA');
    const items = wrapper.findAll('[data-test="postulacion"]');

    expect(items).toHaveLength(1);
    expect(items[0]!.text()).toContain('Carla');
  });
});
