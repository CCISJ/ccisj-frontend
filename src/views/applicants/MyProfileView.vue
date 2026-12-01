<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import { RouterLink } from 'vue-router';

import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import {
  ChevronRight,
  FileUser,
  KeyRound,
  LoaderCircle,
  Save,
} from 'lucide-vue-next';

import CategoryPicker from '@/components/CategoryPicker.vue';

import {
  type ActiveCategory,
  getActiveCategories,
} from '@/services/categoriesService';
import { cvProgress, getMyCv, saveMyProfile } from '@/services/cvService';

import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';

import type { Cv, ProfileData } from '@/types/cv.type';
import { isCvFile } from '@/types/cv.type';

const auth = useAuthStore();
const toast = useToastStore();

const loading = ref(true);
const loadError = ref('');
const saving = ref(false);
const cv = ref<Cv | null>(null);
const categories = ref<ActiveCategory[]>([]);

const form = reactive<ProfileData>({
  nombre: '',
  apellido: '',
  telefono: '',
  direccion: '',
  fechaNacimiento: '',
  categoriaIds: [],
  visibleParaEmpresas: false,
});

const { markSaved } = useUnsavedChanges(
  () => form,
  'Tenés cambios sin guardar en tu perfil. ¿Salir igual?',
);

function fill(data: Cv) {
  cv.value = data;

  Object.assign(form, {
    nombre: data.nombre,
    apellido: data.apellido,
    telefono: data.telefono ?? '',
    direccion: data.direccion ?? '',
    fechaNacimiento: data.fechaNacimiento?.slice(0, 10) ?? '',
    categoriaIds: data.categorias.map(({ categoria }) => categoria.id),
    visibleParaEmpresas: data.visibleParaEmpresas,
  });

  markSaved();
}

async function load() {
  loading.value = true;
  loadError.value = '';

  try {
    const [data, active] = await Promise.all([
      getMyCv(),
      getActiveCategories().catch(() => []),
    ]);

    categories.value = active;
    fill(data);
  } catch (err) {
    loadError.value =
      err instanceof Error ? err.message : 'No se pudo cargar tu perfil';
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function save() {
  if (saving.value) return;

  if (!form.nombre.trim() || !form.apellido.trim() || !form.telefono.trim()) {
    toast.error('Completá nombre, apellido y teléfono.');
    return;
  }

  saving.value = true;

  try {
    fill(await saveMyProfile(form));
    // El nombre del encabezado sale de la sesión.
    await auth.fetchMe();
    toast.success('Perfil guardado');
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : 'Error al guardar el perfil',
    );
  } finally {
    saving.value = false;
  }
}

/** Resumen del CV: qué tiene cargado cada sección. */
const cvSummary = computed(() => {
  if (!cv.value) return [];

  const count = (n: number, one: string, many: string) =>
    n === 0 ? 'Sin cargar' : `${n} ${n === 1 ? one : many}`;

  const studies = cv.value.estudios;

  return [
    {
      label: 'Estudios curriculares',
      value: count(
        studies.filter((s) => s.tipo === 'CURRICULAR').length,
        'estudio',
        'estudios',
      ),
    },
    {
      label: 'Estudios no curriculares',
      value: count(
        studies.filter((s) => s.tipo === 'NO_CURRICULAR').length,
        'curso',
        'cursos',
      ),
    },
    {
      label: 'Experiencia laboral',
      value: count(cv.value.experiencias.length, 'trabajo', 'trabajos'),
    },
    {
      label: 'Referencias',
      value: count(cv.value.referencias.length, 'referencia', 'referencias'),
    },
    {
      label: 'CV en PDF (opcional)',
      value: count(cv.value.cvs.filter(isCvFile).length, 'archivo', 'archivos'),
    },
    {
      label: 'Certificados',
      value: count(
        cv.value.cvs.filter((file) => !isCvFile(file)).length,
        'certificado',
        'certificados',
      ),
    },
  ];
});

const progress = computed(() => (cv.value ? cvProgress(cv.value) : 0));

const card = 'rounded-xl border border-ccisj-line bg-white shadow-card';
const cardHeader =
  'flex flex-wrap items-center justify-between gap-3 border-b border-ccisj-line px-5 py-3.5';
const cardTitle = 'text-base font-semibold text-slate-800';
const label = 'mb-1.5 block text-sm font-medium text-slate-600';
const input =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-ccisj focus:ring-2 focus:ring-emerald-100';
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-3xl font-bold text-slate-900">Mi perfil</h1>

      <p class="mt-1 text-base text-slate-600">
        Tus datos de contacto y los rubros de los que querés recibir ofertas.
      </p>
    </div>

    <p v-if="loading" class="py-10 text-center text-base text-slate-600">
      Cargando…
    </p>

    <div
      v-else-if="loadError"
      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-800"
    >
      {{ loadError }}
      <button type="button" class="ml-2 font-medium underline" @click="load">
        Reintentar
      </button>
    </div>

    <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div class="space-y-5 lg:col-span-2">
        <!-- Datos personales -->
        <section :class="card">
          <div :class="cardHeader">
            <h2 :class="cardTitle">Datos personales</h2>
          </div>

          <div class="grid gap-4 p-5 sm:grid-cols-2">
            <div>
              <label for="perfil-nombre" :class="label">Nombre</label>
              <input
                id="perfil-nombre"
                v-model="form.nombre"
                autocomplete="given-name"
                maxlength="100"
                :class="input"
              />
            </div>

            <div>
              <label for="perfil-apellido" :class="label">Apellidos</label>
              <input
                id="perfil-apellido"
                v-model="form.apellido"
                autocomplete="family-name"
                maxlength="100"
                :class="input"
              />
            </div>

            <div>
              <label for="perfil-telefono" :class="label">Teléfono</label>
              <input
                id="perfil-telefono"
                v-model="form.telefono"
                autocomplete="tel"
                type="tel"
                maxlength="50"
                :class="input"
              />
            </div>

            <div>
              <label for="perfil-nacimiento" :class="label">
                Fecha de nacimiento
              </label>
              <input
                id="perfil-nacimiento"
                v-model="form.fechaNacimiento"
                type="date"
                :class="input"
              />
            </div>

            <div class="sm:col-span-2">
              <label for="perfil-direccion" :class="label">Dirección</label>
              <input
                id="perfil-direccion"
                v-model="form.direccion"
                autocomplete="street-address"
                maxlength="255"
                placeholder="Calle, número y ciudad"
                :class="input"
              />
            </div>

            <div class="sm:col-span-2">
              <p :class="label">Correo electrónico</p>
              <p class="wrap-anywhere text-base text-slate-700">
                {{ cv?.usuario.email }}
              </p>
            </div>
          </div>
        </section>

        <!-- Rubros -->
        <section v-if="categories.length > 0" :class="card">
          <div :class="cardHeader">
            <div>
              <h2 :class="cardTitle">Ofertas que me interesan</h2>
              <p class="text-sm text-slate-600">
                En Ofertas laborales vas a ver primero las de estos rubros.
              </p>
            </div>
          </div>

          <div class="p-5">
            <CategoryPicker
              v-model="form.categoriaIds"
              :categories="categories"
              :disabled="saving"
            />
          </div>
        </section>

        <!-- Bolsa de candidatos: lo elige el postulante, apagado por defecto -->
        <section :class="card">
          <div :class="cardHeader">
            <h2 :class="cardTitle">Bolsa de candidatos</h2>
          </div>

          <div class="space-y-3 p-5">
            <label
              for="perfil-visible-empresas"
              class="flex cursor-pointer items-start gap-3"
            >
              <input
                id="perfil-visible-empresas"
                v-model="form.visibleParaEmpresas"
                type="checkbox"
                aria-describedby="perfil-visible-empresas-ayuda"
                class="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-ccisj"
              />
              <span class="text-base font-medium text-slate-800">
                Quiero que las empresas socias puedan encontrarme
              </span>
            </label>

            <p
              id="perfil-visible-empresas-ayuda"
              class="pl-8 text-sm text-slate-600"
            >
              Si la activás, las empresas socias del Centro pueden buscarte y
              ver tu CV (estudios, experiencia, referencias y tus PDF) aunque no
              te hayas postulado a sus ofertas. Si no, solo lo ve la empresa de
              cada oferta a la que te postulás. La podés cambiar cuando quieras.
            </p>
          </div>
        </section>

        <div class="flex justify-end">
          <button
            type="button"
            :disabled="saving"
            class="flex items-center gap-2 rounded-xl bg-ccisj px-4 py-2.5 text-base font-semibold text-blanco transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            @click="save"
          >
            <LoaderCircle v-if="saving" class="h-4 w-4 animate-spin" />
            <Save v-else class="h-4 w-4" />
            {{ saving ? 'Guardando…' : 'Guardar cambios' }}
          </button>
        </div>
      </div>

      <div class="space-y-5">
        <!-- Resumen del CV -->
        <section :class="card">
          <div :class="cardHeader">
            <h2 :class="cardTitle">Mi CV</h2>
            <span class="text-sm font-semibold text-ccisj-ink">
              {{ progress }}% completo
            </span>
          </div>

          <dl class="divide-y divide-ccisj-line">
            <div
              v-for="row in cvSummary"
              :key="row.label"
              class="flex items-center justify-between gap-3 px-5 py-2.5 text-base"
            >
              <dt class="text-slate-600">{{ row.label }}</dt>
              <dd
                :class="
                  row.value === 'Sin cargar'
                    ? 'text-slate-600'
                    : 'font-medium text-slate-800'
                "
              >
                {{ row.value }}
              </dd>
            </div>
          </dl>

          <div class="border-t border-ccisj-line p-4">
            <RouterLink
              :to="{ name: 'mi-cv' }"
              class="flex items-center justify-center gap-2 rounded-lg border border-ccisj px-3 py-2 text-base font-semibold text-ccisj-ink transition hover:bg-ccisj-light"
            >
              <FileUser class="h-4 w-4" />
              {{ progress < 100 ? 'Completar mi CV' : 'Editar mi CV' }}
            </RouterLink>
          </div>
        </section>

        <!-- Contraseña -->
        <RouterLink
          :to="{ name: 'mi-cuenta' }"
          :class="[
            card,
            'flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50',
          ]"
        >
          <KeyRound class="h-5 w-5 shrink-0 text-slate-600" />
          <div class="min-w-0 flex-1">
            <p class="text-base font-semibold text-slate-800">Contraseña</p>
            <p class="text-sm text-slate-600">Cambiar tu contraseña</p>
          </div>
          <ChevronRight class="h-4 w-4 shrink-0 text-slate-300" />
        </RouterLink>
      </div>
    </div>
  </div>
</template>
