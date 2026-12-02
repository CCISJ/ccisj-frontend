<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Check, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-vue-next';

import BaseModal from '@/components/BaseModal.vue';

import {
  CATEGORY_DESCRIPTION_MAX,
  CATEGORY_NAME_MAX,
  createCategory,
  deactivateCategory,
  getCategories,
  updateCategory,
} from '@/services/categoriesService';

import { useToastStore } from '@/stores/toast';

import type { Category } from '@/types/offer.type';

/**
 * Categorías (rubros) de las ofertas: alta, edición, desactivar y reactivar.
 * Copiado del de caja. Una categoría no se borra: desactivada ya no se elige
 * en ofertas nuevas ni en el registro, y las ofertas que la tenían la
 * conservan (así lo hace el backend).
 */
const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  updated: [];
}>();

const toast = useToastStore();

const categories = ref<Category[]>([]);
const loading = ref(false);
const saving = ref(false);
const busyId = ref<number | null>(null);

const nombre = ref('');
const descripcion = ref('');

// La que se está editando, con sus valores en el formulario.
const editingId = ref<number | null>(null);
const editNombre = ref('');
const editDescripcion = ref('');

const active = computed(() =>
  categories.value.filter((category) => category.activa),
);
const inactive = computed(() =>
  categories.value.filter((category) => !category.activa),
);

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

async function loadCategories() {
  try {
    loading.value = true;
    categories.value = await getCategories();
  } catch (err) {
    toast.error(errorMessage(err, 'No se pudieron cargar las categorías.'));
  } finally {
    loading.value = false;
  }
}

async function addCategory() {
  if (!nombre.value.trim()) {
    toast.error('Ingresá un nombre para la categoría.');
    return;
  }

  try {
    saving.value = true;

    await createCategory({
      nombre: nombre.value.trim(),
      descripcion: descripcion.value.trim() || null,
    });

    nombre.value = '';
    descripcion.value = '';

    await loadCategories();
    emit('updated');

    toast.success('Categoría creada correctamente.');
  } catch (err) {
    toast.error(errorMessage(err, 'No se pudo crear la categoría.'));
  } finally {
    saving.value = false;
  }
}

function startEdit(category: Category) {
  editingId.value = category.id;
  editNombre.value = category.nombre;
  editDescripcion.value = category.descripcion ?? '';
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit(category: Category) {
  if (!editNombre.value.trim()) {
    toast.error('El nombre no puede quedar vacío.');
    return;
  }

  try {
    busyId.value = category.id;

    await updateCategory(category.id, {
      nombre: editNombre.value.trim(),
      descripcion: editDescripcion.value.trim() || null,
    });

    editingId.value = null;

    await loadCategories();
    emit('updated');

    toast.success('Categoría actualizada.');
  } catch (err) {
    toast.error(errorMessage(err, 'No se pudo guardar la categoría.'));
  } finally {
    busyId.value = null;
  }
}

async function setActive(category: Category, activa: boolean) {
  try {
    busyId.value = category.id;

    if (activa) {
      await updateCategory(category.id, { activa: true });
    } else {
      await deactivateCategory(category.id);
    }

    if (editingId.value === category.id) editingId.value = null;

    await loadCategories();
    emit('updated');

    toast.success(activa ? 'Categoría reactivada.' : 'Categoría desactivada.');
  } catch (err) {
    toast.error(
      errorMessage(
        err,
        activa
          ? 'No se pudo reactivar la categoría.'
          : 'No se pudo desactivar la categoría.',
      ),
    );
  } finally {
    busyId.value = null;
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      editingId.value = null;
      void loadCategories();
    }
  },
);
</script>

<template>
  <BaseModal
    :open="open"
    title="Categorías de las ofertas"
    max-width="xl"
    @close="emit('close')"
  >
    <div class="space-y-6 p-6">
      <!-- Nueva categoría -->
      <section>
        <h3 class="mb-3 text-base font-semibold text-slate-800">
          Nueva categoría
        </h3>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              for="offer-category-nombre"
              class="mb-1.5 block text-sm font-medium text-slate-600"
            >
              Nombre
            </label>

            <input
              id="offer-category-nombre"
              v-model="nombre"
              type="text"
              :maxlength="CATEGORY_NAME_MAX"
              placeholder="Ej. Gastronomía"
              class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-base text-slate-700 outline-none placeholder:text-slate-400 focus:border-ccisj"
              @keyup.enter="addCategory"
            />
          </div>

          <div>
            <label
              for="offer-category-descripcion"
              class="mb-1.5 block text-sm font-medium text-slate-600"
            >
              Descripción (opcional)
            </label>

            <input
              id="offer-category-descripcion"
              v-model="descripcion"
              type="text"
              :maxlength="CATEGORY_DESCRIPTION_MAX"
              placeholder="Ej. Cocina, mozos, bar"
              class="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-base text-slate-700 outline-none placeholder:text-slate-400 focus:border-ccisj"
              @keyup.enter="addCategory"
            />
          </div>
        </div>

        <div class="mt-3 flex justify-end">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-lg bg-ccisj px-4 py-2 text-base font-semibold text-blanco transition disabled:opacity-50"
            :disabled="saving"
            @click="addCategory"
          >
            <Plus class="h-4 w-4" />
            {{ saving ? 'Agregando…' : 'Agregar categoría' }}
          </button>
        </div>
      </section>

      <div class="border-t border-ccisj-line" />

      <div v-if="loading" class="py-8 text-center text-base text-slate-600">
        Cargando categorías…
      </div>

      <template v-else>
        <!-- Activas -->
        <section>
          <div class="mb-3 flex items-center gap-2">
            <div class="h-2.5 w-2.5 rounded-full bg-emerald-500" />

            <h3 class="text-base font-semibold text-slate-800">Activas</h3>

            <span class="text-sm text-slate-600">{{ active.length }}</span>
          </div>

          <div
            v-if="active.length === 0"
            class="rounded-lg bg-slate-50 px-4 py-5 text-center text-base text-slate-600"
          >
            No hay categorías activas.
          </div>

          <ul v-else class="space-y-1" data-test="activas">
            <li
              v-for="category in active"
              :key="category.id"
              class="rounded-lg px-3 py-1.5 transition hover:bg-slate-50"
            >
              <!-- Editando -->
              <div
                v-if="editingId === category.id"
                class="grid gap-2 py-1 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
              >
                <input
                  v-model="editNombre"
                  type="text"
                  :maxlength="CATEGORY_NAME_MAX"
                  :aria-label="`Nombre de ${category.nombre}`"
                  class="w-full rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-700 outline-none focus:border-ccisj"
                  @keyup.enter="saveEdit(category)"
                  @keyup.esc="cancelEdit"
                />

                <input
                  v-model="editDescripcion"
                  type="text"
                  :maxlength="CATEGORY_DESCRIPTION_MAX"
                  placeholder="Descripción (opcional)"
                  :aria-label="`Descripción de ${category.nombre}`"
                  class="w-full rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-700 outline-none placeholder:text-slate-400 focus:border-ccisj"
                  @keyup.enter="saveEdit(category)"
                  @keyup.esc="cancelEdit"
                />

                <div class="flex justify-end gap-1">
                  <button
                    type="button"
                    class="rounded-lg p-2 text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                    title="Guardar"
                    aria-label="Guardar cambios"
                    :disabled="busyId === category.id"
                    @click="saveEdit(category)"
                  >
                    <Check class="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    class="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"
                    title="Cancelar"
                    aria-label="Cancelar la edición"
                    @click="cancelEdit"
                  >
                    <X class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <!-- Vista -->
              <div v-else class="flex min-h-11 items-center gap-2">
                <div class="min-w-0 flex-1">
                  <p class="wrap-anywhere text-base text-slate-700">
                    {{ category.nombre }}
                  </p>
                  <p
                    v-if="category.descripcion"
                    class="wrap-anywhere text-sm text-slate-600"
                  >
                    {{ category.descripcion }}
                  </p>
                </div>

                <button
                  type="button"
                  class="shrink-0 rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-ccisj-ink"
                  title="Editar categoría"
                  :aria-label="`Editar ${category.nombre}`"
                  @click="startEdit(category)"
                >
                  <Pencil class="h-4 w-4" />
                </button>

                <button
                  type="button"
                  class="shrink-0 rounded-lg p-2 text-slate-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  title="Desactivar categoría"
                  :aria-label="`Desactivar ${category.nombre}`"
                  :disabled="busyId === category.id"
                  @click="setActive(category, false)"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </li>
          </ul>
        </section>

        <!-- Desactivadas -->
        <section v-if="inactive.length">
          <div class="mb-1 flex items-center gap-2">
            <div class="h-2.5 w-2.5 rounded-full bg-slate-400" />

            <h3 class="text-base font-semibold text-slate-800">Desactivadas</h3>

            <span class="text-sm text-slate-600">{{ inactive.length }}</span>
          </div>

          <p class="mb-3 text-sm text-slate-600">
            No se pueden elegir en ofertas nuevas ni en el registro. Las ofertas
            que ya las tenían las conservan.
          </p>

          <ul class="space-y-1" data-test="desactivadas">
            <li
              v-for="category in inactive"
              :key="category.id"
              class="flex min-h-11 items-center gap-2 rounded-lg px-3 transition hover:bg-slate-50"
            >
              <span
                class="wrap-anywhere min-w-0 flex-1 text-base text-slate-600"
              >
                {{ category.nombre }}
              </span>

              <button
                type="button"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-base font-medium text-ccisj-ink transition hover:bg-emerald-50 disabled:opacity-50"
                :aria-label="`Reactivar ${category.nombre}`"
                :disabled="busyId === category.id"
                @click="setActive(category, true)"
              >
                <RotateCcw class="h-4 w-4" />
                Reactivar
              </button>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </BaseModal>
</template>
