import { defineComponent, reactive } from 'vue';

import { RouterView, createMemoryHistory, createRouter } from 'vue-router';

import { createPinia, setActivePinia } from 'pinia';

import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as confirmService from '@/services/confirmService';

import { useAuthStore } from '@/stores/auth';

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

async function setup({ conSesion = true } = {}) {
  form.nombre = '';

  const pinia = createPinia();
  setActivePinia(pinia);
  if (conSesion) {
    useAuthStore().user = {
      id: 1,
      email: 'postulante@ccisj.uy',
      displayName: 'Juan',
      role: 'POSTULANTE',
      memberType: null,
    };
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mi-cv', component: Formulario },
      { path: '/otra', component: { template: '<div />' } },
    ],
  });

  await router.push('/mi-cv');
  mount(RouterView, { global: { plugins: [pinia, router] } });
  await flushPromises();

  return router;
}

describe('useUnsavedChanges', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sin cambios, sale sin preguntar', async () => {
    const confirm = vi.spyOn(confirmService, 'confirmAction');
    const router = await setup();

    await router.push('/otra');

    expect(confirm).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/otra');
  });

  it('con cambios sin guardar pregunta, y si dice que no se queda', async () => {
    const confirm = vi
      .spyOn(confirmService, 'confirmAction')
      .mockResolvedValue(false);

    const router = await setup();

    form.nombre = 'María';
    await router.push('/otra');

    expect(confirm).toHaveBeenCalledWith({
      title: 'Cambios sin guardar',
      message: 'Tenés cambios sin guardar. ¿Salir igual?',
      confirmText: 'Salir sin guardar',
      cancelText: 'Seguir editando',
      danger: true,
    });

    expect(router.currentRoute.value.path).toBe('/mi-cv');
  });

  it('sin sesión (cerró la sesión) no pregunta: ya no hay nada que salvar', async () => {
    const confirm = vi.spyOn(confirmService, 'confirmAction');
    const router = await setup({ conSesion: false });

    form.nombre = 'María';
    await router.push('/otra');

    expect(confirm).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/otra');
  });

  it('después de guardar, sale sin preguntar', async () => {
    const confirm = vi.spyOn(confirmService, 'confirmAction');
    const router = await setup();

    form.nombre = 'María';
    markSaved();
    await router.push('/otra');

    expect(confirm).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/otra');
  });
});
