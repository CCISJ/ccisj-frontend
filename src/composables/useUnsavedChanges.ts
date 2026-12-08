import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { onBeforeRouteLeave } from 'vue-router';

import { confirmAction } from '@/services/confirmService';

import { useAuthStore } from '@/stores/auth';

/**
 * Avisa antes de perder lo escrito: al navegar a otra pantalla del sistema
 * (con una confirmación) y al cerrar o recargar la pestaña (el aviso propio
 * del navegador). Es el mismo comportamiento que ya tenían Mi empresa y el
 * formulario de ofertas, para los formularios que no lo tenían.
 *
 * Compara el formulario con una foto de lo último cargado o guardado. La
 * pantalla llama a `markSaved()` después de cargar los datos y después de
 * guardarlos (antes de navegar, si después de guardar se va a otra pantalla).
 */
export function useUnsavedChanges(state: () => unknown, message: string) {
  const snapshot = () => JSON.stringify(state());

  const saved = ref(snapshot());

  const isDirty = computed(() => snapshot() !== saved.value);

  function markSaved() {
    saved.value = snapshot();
  }

  const auth = useAuthStore();

  // Sin sesión (tocó "Cerrar sesión" o la sesión venció) no se pregunta: la
  // sesión ya se cerró, y quedarse en la pantalla no salvaría nada.
  onBeforeRouteLeave(() => {
    if (!auth.isAuthenticated || !isDirty.value) return true;

    return confirmAction({
      title: 'Cambios sin guardar',
      message,
      confirmText: 'Salir sin guardar',
      cancelText: 'Seguir editando',
      danger: true,
    });
  });

  function warnBeforeUnload(event: BeforeUnloadEvent) {
    if (isDirty.value) event.preventDefault();
  }

  onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload));
  onBeforeUnmount(() =>
    window.removeEventListener('beforeunload', warnBeforeUnload),
  );

  return { isDirty, markSaved };
}
