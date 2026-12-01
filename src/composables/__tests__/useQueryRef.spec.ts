import { type Ref, defineComponent, nextTick } from 'vue';

import { createMemoryHistory, createRouter } from 'vue-router';

import { useQueryRef } from '@/composables/useQueryRef';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

async function setup(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/socios', component: { template: '<div />' } }],
  });

  await router.push(url);

  let filters!: {
    search: Ref<string>;
    page: Ref<number>;
    estado: Ref<'ACTIVA' | 'CERRADA'>;
  };

  const Lista = defineComponent({
    setup() {
      filters = {
        search: useQueryRef('buscar', ''),
        page: useQueryRef('pagina', 1),
        estado: useQueryRef<'ACTIVA' | 'CERRADA'>('estado', 'ACTIVA', (raw) =>
          raw === 'ACTIVA' || raw === 'CERRADA' ? raw : undefined,
        ),
      };
      return () => null;
    },
  });

  mount(Lista, { global: { plugins: [router] } });

  return { router, filters };
}

describe('useQueryRef: los filtros de una lista en la URL', () => {
  it('al volver a la lista, los filtros salen de la URL', async () => {
    const { filters } = await setup('/socios?buscar=espiga&pagina=3');

    expect(filters.search.value).toBe('espiga');
    expect(filters.page.value).toBe(3);
    expect(filters.estado.value).toBe('ACTIVA');
  });

  it('un valor que no se entiende vuelve al de por defecto', async () => {
    const { filters } = await setup('/socios?pagina=abc&estado=BORRADA');

    expect(filters.page.value).toBe(1);
    expect(filters.estado.value).toBe('ACTIVA');
  });

  it('escribe los cambios juntos y deja la URL limpia con los valores por defecto', async () => {
    const { router, filters } = await setup('/socios?pagina=3');

    // Cambiar la búsqueda vuelve a la página 1: los dos cambios a la vez.
    filters.search.value = 'la espiga';
    filters.page.value = 1;
    await nextTick();
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ buscar: 'la espiga' });

    filters.search.value = '';
    filters.estado.value = 'CERRADA';
    await nextTick();
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ estado: 'CERRADA' });
  });
  it('si la URL cambia sin salir de la pantalla, los filtros la siguen', async () => {
    const { router, filters } = await setup('/socios?buscar=espiga&pagina=2');

    // Tocar "Socios" en el menú estando en Socios: la misma pantalla, sin filtros.
    await router.push('/socios');
    await flushPromises();

    expect(filters.search.value).toBe('');
    expect(filters.page.value).toBe(1);
    expect(router.currentRoute.value.query).toEqual({});
  });
});
