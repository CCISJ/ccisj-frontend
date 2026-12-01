import { defineComponent, reactive } from 'vue';

import { RouterView, createMemoryHistory, createRouter } from 'vue-router';

import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

const form = reactive({ nombre: '' });
let markSaved!: () => void;

const Formulario = defineComponent({
  setup() {
    ({ markSaved } = useUnsavedChanges(
      () => form,
      'Tenés cambios sin guardar. ¿Salir igual?',
    ));
    return () => null;
  },
});

async function setup() {
  form.nombre = '';

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mi-cv', component: Formulario },
      { path: '/otra', component: { template: '<div />' } },
    ],
  });

  await router.push('/mi-cv');
  mount(RouterView, { global: { plugins: [router] } });
  await flushPromises();

  return router;
}

describe('useUnsavedChanges', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sin cambios, sale sin preguntar', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = await setup();

    await router.push('/otra');

    expect(confirm).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/otra');
  });

  it('con cambios sin guardar pregunta, y si dice que no se queda', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const router = await setup();

    form.nombre = 'María';
    await router.push('/otra');

    expect(confirm).toHaveBeenCalledWith(
      'Tenés cambios sin guardar. ¿Salir igual?',
    );
    expect(router.currentRoute.value.path).toBe('/mi-cv');
  });

  it('después de guardar, sale sin preguntar', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const router = await setup();

    form.nombre = 'María';
    markSaved();
    await router.push('/otra');

    expect(confirm).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/otra');
  });
});
