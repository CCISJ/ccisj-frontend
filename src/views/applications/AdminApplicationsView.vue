<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { RouterLink } from 'vue-router';

import { Calendar, ExternalLink, Mail, Search, X } from 'lucide-vue-next';

import ApplicationHistory from '@/components/ApplicationHistory.vue';
import ApplicationStatusBadge from '@/components/ApplicationStatusBadge.vue';

import { getAllApplications } from '@/services/applicationsService';

import { useToastStore } from '@/stores/toast';

import {
  APPLICATION_STATUS_LABELS,
  type AdminApplication,
  type ApplicationStatus,
} from '@/types/application.type';

import { formatDate } from '@/utils/date';

/**
 * RF-37: la administración consulta todas las postulaciones, de todas las
 * ofertas. Es solo consulta: el estado lo cambia la empresa de cada oferta.
 */
const toast = useToastStore();

const applications = ref<AdminApplication[]>([]);
const loading = ref(true);
const loadError = ref('');

const search = ref('');
const statusFilter = ref<ApplicationStatus | 'TODOS'>('TODOS');

const STATUS_ORDER: ApplicationStatus[] = [
  'ENVIADA',
  'EN_REVISION',
  'SELECCIONADO',
  'NO_SELECCIONADO',
  'FINALIZADA',
  'RETIRADA',
];

// De a tandas: con cientos de postulaciones la lista entera pesa.
const PAGE = 30;
const visibleCount = ref(PAGE);

async function load() {
  loading.value = true;
  loadError.value = '';

  try {
    applications.value = await getAllApplications();
  } catch (err) {
    loadError.value =
      err instanceof Error
        ? err.message
        : 'No se pudieron cargar las postulaciones';
    toast.error(loadError.value);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const statusCounts = computed(() => {
  const counts = Object.fromEntries(
    STATUS_ORDER.map((status) => [status, 0]),
  ) as Record<ApplicationStatus, number>;

  for (const item of applications.value) counts[item.estado]++;

  return counts;
});

// Sin tildes ni mayúsculas: "gomez" encuentra "Gómez".
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const filtered = computed(() => {
  const query = normalize(search.value.trim());

  return applications.value.filter((item) => {
    const { nombre, apellido, usuario } = item.postulante;

    const matchesSearch =
      !query ||
      normalize(`${nombre} ${apellido}`).includes(query) ||
      normalize(usuario.email).includes(query) ||
      normalize(item.oferta.titulo).includes(query);

    const matchesStatus =
      statusFilter.value === 'TODOS' || item.estado === statusFilter.value;

    return matchesSearch && matchesStatus;
  });
});

const visible = computed(() => filtered.value.slice(0, visibleCount.value));

const hasFilters = computed(
  () => search.value.trim() !== '' || statusFilter.value !== 'TODOS',
);

function clearFilters() {
  search.value = '';
  statusFilter.value = 'TODOS';
}

const card = 'rounded-xl border border-ccisj-line bg-white shadow-card';
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-3xl font-bold text-slate-900">Postulaciones</h1>

      <p class="mt-1 text-base text-slate-600">
        Todas las postulaciones a las ofertas de la bolsa de trabajo. El estado
        lo cambia la empresa de cada oferta.
      </p>
    </div>

    <!-- Filtros -->
    <div
      v-if="applications.length > 0"
      :class="[card, 'flex flex-col gap-3 p-4 lg:flex-row lg:items-center']"
    >
      <div class="relative flex-1">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
        />

        <input
          id="postulaciones-buscar"
          v-model="search"
          type="search"
          placeholder="Buscar por postulante, email u oferta..."
          aria-label="Buscar postulaciones"
          class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-base text-slate-700 outline-none transition focus:border-ccisj focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <select
        id="postulaciones-estado"
        v-model="statusFilter"
        aria-label="Filtrar por estado"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODOS">
          Todos los estados ({{ applications.length }})
        </option>
        <option v-for="status in STATUS_ORDER" :key="status" :value="status">
          {{ APPLICATION_STATUS_LABELS[status] }} ({{ statusCounts[status] }})
        </option>
      </select>

      <button
        v-if="hasFilters"
        type="button"
        class="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-base font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-700"
        @click="clearFilters"
      >
        <X class="h-4 w-4" />
        Limpiar
      </button>
    </div>

    <div
      v-if="loading && applications.length === 0"
      :class="[card, 'p-10 text-center text-base text-slate-600']"
    >
      Cargando postulaciones...
    </div>

    <div
      v-else-if="loadError"
      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-amber-800"
    >
      {{ loadError }}
      <button type="button" class="ml-2 font-medium underline" @click="load">
        Reintentar
      </button>
    </div>

    <div
      v-else-if="applications.length === 0"
      :class="[card, 'p-12 text-center text-base text-slate-600']"
    >
      Todavía no hay postulaciones.
    </div>

    <div v-else-if="filtered.length === 0" :class="[card, 'p-12 text-center']">
      <p class="text-base text-slate-600">
        Ninguna postulación coincide con esos filtros.
      </p>

      <button
        type="button"
        class="mt-2 text-base font-medium text-ccisj-ink hover:underline"
        @click="clearFilters"
      >
        Limpiar filtros
      </button>
    </div>

    <template v-else>
      <p class="text-base text-slate-600" aria-live="polite">
        {{ filtered.length }}
        {{ filtered.length === 1 ? 'postulación' : 'postulaciones' }}
      </p>

      <ul class="space-y-3">
        <li
          v-for="item in visible"
          :key="item.id"
          :class="[card, 'p-5']"
          data-test="postulacion"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <h2 class="truncate text-base font-semibold text-slate-900">
                {{ item.postulante.nombre }} {{ item.postulante.apellido }}
              </h2>

              <div
                class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600"
              >
                <span class="flex min-w-0 items-center gap-1">
                  <Mail class="h-3.5 w-3.5 shrink-0" />
                  <span class="truncate">{{
                    item.postulante.usuario.email
                  }}</span>
                </span>

                <span class="flex items-center gap-1">
                  <Calendar class="h-3.5 w-3.5" />
                  Se postuló el {{ formatDate(item.fechaPostulacion) }}
                </span>
              </div>

              <RouterLink
                :to="{ name: 'oferta-detalle', params: { id: item.oferta.id } }"
                class="mt-2 inline-flex max-w-full items-center gap-1.5 text-base font-medium text-ccisj-ink hover:underline"
              >
                <span class="truncate">{{ item.oferta.titulo }}</span>
                <ExternalLink class="h-3.5 w-3.5 shrink-0" />
              </RouterLink>

              <span
                v-if="item.oferta.estado === 'CERRADA'"
                class="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-sm font-medium text-slate-600"
              >
                Oferta cerrada
              </span>
            </div>

            <ApplicationStatusBadge :status="item.estado" />
          </div>

          <details v-if="(item.historial?.length ?? 0) > 1" class="mt-3">
            <summary
              class="cursor-pointer text-base font-medium text-ccisj-ink hover:underline"
            >
              Ver historial ({{ item.historial!.length }} cambios)
            </summary>

            <div class="mt-2 rounded-lg bg-slate-50 px-3 py-3">
              <ApplicationHistory :historial="item.historial!" />
            </div>
          </details>
        </li>
      </ul>

      <div v-if="visible.length < filtered.length" class="flex justify-center">
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-base font-semibold text-slate-800 transition hover:bg-slate-50"
          @click="visibleCount += PAGE"
        >
          Ver más ({{ filtered.length - visible.length }} restantes)
        </button>
      </div>
    </template>
  </div>
</template>
