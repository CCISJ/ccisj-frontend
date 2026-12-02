<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { useQueryRef } from '@/composables/useQueryRef';
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  Settings2,
  Users,
  X,
} from 'lucide-vue-next';

import OfferCategoriesModal from '@/components/offers/OfferCategoriesModal.vue';

import { getMyApplications } from '@/services/applicationsService';
import { getMyCv } from '@/services/cvService';
import { getOffers } from '@/services/offersService';

import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';

import {
  OFFER_MODALITY_LABELS,
  type Offer,
  type OfferModality,
} from '@/types/offer.type';

import { formatDate, uruguayDay } from '@/utils/date';

const toast = useToastStore();
const auth = useAuthStore();

// Rubros que eligió el postulante (vacío = todos). Por defecto se muestran
// solo esas ofertas, con un botón para ver todas.
const preferred = ref<{ id: number; nombre: string }[]>([]);
const showAll = useQueryRef('todas', false);

async function loadPreferences() {
  if (auth.user?.role !== 'POSTULANTE') return;

  try {
    const cv = await getMyCv();

    preferred.value = cv.categorias.map(({ categoria }) => categoria);
  } catch {
    // Sin preferencias se ve todo, como antes.
    preferred.value = [];
  }
}

// Ofertas a las que el postulante ya se postuló (las retiradas no cuentan:
// puede volver a postularse).
const appliedOfferIds = ref(new Set<number>());

async function loadMyApplications() {
  if (auth.user?.role !== 'POSTULANTE') return;

  try {
    const applications = await getMyApplications();

    appliedOfferIds.value = new Set(
      applications
        .filter((item) => item.estado !== 'RETIRADA')
        .map((item) => item.oferta.id),
    );
  } catch {
    // Sin la marca se ve el listado igual.
    appliedOfferIds.value = new Set();
  }
}

const offers = ref<Offer[]>([]);
const loading = ref(true);
const loadError = ref(false);

// Los filtros viven en la URL: al abrir una oferta y volver, siguen como
// estaban.
const search = useQueryRef('buscar', '');
const categoryFilter = useQueryRef<number | 'TODAS'>(
  'categoria',
  'TODAS',
  (raw) => (/^[1-9]\d*$/.test(raw) ? Number(raw) : undefined),
);

// La administración ve también las cerradas (el backend se las manda); por
// defecto, igual que todos, solo las abiertas.
const isAdmin = computed(() => auth.isAdmin);
const statusFilter = useQueryRef<'ACTIVA' | 'CERRADA' | 'TODAS'>(
  'estado',
  'ACTIVA',
  (raw) =>
    raw === 'CERRADA' || raw === 'TODAS' || raw === 'ACTIVA' ? raw : undefined,
);
const modalityFilter = useQueryRef<OfferModality | 'TODAS'>(
  'modalidad',
  'TODAS',
  (raw) => (raw in OFFER_MODALITY_LABELS ? (raw as OfferModality) : undefined),
);

async function loadOffers() {
  try {
    loading.value = true;
    loadError.value = false;

    offers.value = await getOffers();
  } catch (err) {
    loadError.value = true;

    toast.error(
      err instanceof Error ? err.message : 'No se pudieron cargar las ofertas',
    );
  } finally {
    loading.value = false;
  }
}

// La administración gestiona las categorías desde acá. Al cambiar una se
// recargan las ofertas: el filtro arma sus categorías a partir de ellas, y un
// nombre cambiado quedaría viejo.
const showCategoriesModal = ref(false);

onMounted(() => {
  void loadOffers();
  void loadPreferences();
  void loadMyApplications();
});

// Si elige una categoría en el filtro, manda esa elección.
const usingPreferences = computed(
  () =>
    preferred.value.length > 0 &&
    !showAll.value &&
    categoryFilter.value === 'TODAS',
);

const preferredNames = computed(() =>
  preferred.value.map((category) => category.nombre).join(', '),
);

// Solo las categorías que tienen alguna oferta abierta: filtrar por una vacía
// no mostraría nada.
const categories = computed(() => {
  const byId = new Map<number, string>();

  for (const offer of offers.value) {
    for (const { categoria } of offer.categorias) {
      byId.set(categoria.id, categoria.nombre);
    }
  }

  return [...byId]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
});

const hasFilters = computed(
  () =>
    search.value.trim() !== '' ||
    categoryFilter.value !== 'TODAS' ||
    modalityFilter.value !== 'TODAS' ||
    (isAdmin.value && statusFilter.value !== 'ACTIVA'),
);

function clearFilters() {
  search.value = '';
  categoryFilter.value = 'TODAS';
  modalityFilter.value = 'TODAS';
  statusFilter.value = 'ACTIVA';
}

const countLabel = computed(() => {
  const count = filteredOffers.value.length;

  if (isAdmin.value && statusFilter.value === 'TODAS') {
    return `${count} ${count === 1 ? 'oferta' : 'ofertas'}`;
  }

  if (isAdmin.value && statusFilter.value === 'CERRADA') {
    return `${count} ${count === 1 ? 'oferta cerrada' : 'ofertas cerradas'}`;
  }

  return `${count} ${count === 1 ? 'oferta abierta' : 'ofertas abiertas'}`;
});

const filteredOffers = computed(() => {
  const query = search.value.trim().toLowerCase();

  return offers.value.filter((offer) => {
    const matchesSearch =
      !query ||
      offer.titulo.toLowerCase().includes(query) ||
      offer.socio.razonSocial.toLowerCase().includes(query) ||
      offer.ubicacion?.toLowerCase().includes(query) ||
      offer.categorias.some(({ categoria }) =>
        categoria.nombre.toLowerCase().includes(query),
      );

    const matchesCategory =
      categoryFilter.value === 'TODAS' ||
      offer.categorias.some(
        ({ categoria }) => categoria.id === categoryFilter.value,
      );

    const matchesModality =
      modalityFilter.value === 'TODAS' ||
      offer.modalidad === modalityFilter.value;

    const matchesStatus =
      statusFilter.value === 'TODAS' || offer.estado === statusFilter.value;

    const matchesPreferences =
      !usingPreferences.value ||
      offer.categorias.some(({ categoria }) =>
        preferred.value.some((category) => category.id === categoria.id),
      );

    return (
      matchesSearch &&
      matchesCategory &&
      matchesModality &&
      matchesStatus &&
      matchesPreferences
    );
  });
});

function closesToday(offer: Offer) {
  return !!offer.fechaCierre && uruguayDay(offer.fechaCierre) === uruguayDay();
}

function closingLabel(offer: Offer) {
  if (!offer.fechaCierre) return null;
  if (closesToday(offer)) return 'Cierra hoy';

  return `Cierra el ${formatDate(uruguayDay(offer.fechaCierre))}`;
}

function publishedLabel(offer: Offer) {
  const today = uruguayDay();
  const published = uruguayDay(offer.fechaPublicacion);

  if (published === today) return 'Publicada hoy';

  const days = Math.round(
    (new Date(today).getTime() - new Date(published).getTime()) /
      (24 * 60 * 60 * 1000),
  );

  if (days === 1) return 'Publicada ayer';
  if (days < 7) return `Publicada hace ${days} días`;

  return `Publicada el ${formatDate(published)}`;
}

function details(offer: Offer) {
  return [
    offer.modalidad && OFFER_MODALITY_LABELS[offer.modalidad],
    offer.ubicacion,
  ]
    .filter(Boolean)
    .join(' · ');
}
</script>

<template>
  <div class="space-y-5">
    <!-- Encabezado -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-bold text-slate-900">Ofertas laborales</h1>

        <p class="mt-1 text-base text-slate-600">
          {{
            isAdmin
              ? 'Las ofertas de las empresas socias. Podés publicar una a nombre de cualquiera de ellas.'
              : 'Ofertas abiertas de las empresas socias del Centro Comercial.'
          }}
        </p>
      </div>

      <div v-if="isAdmin" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-slate-700 transition hover:bg-white hover:text-ccisj-ink"
          @click="showCategoriesModal = true"
        >
          <Settings2 class="h-4 w-4" />
          Categorías
        </button>

        <RouterLink
          :to="{ name: 'oferta-nueva' }"
          class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ccisj px-5 font-semibold text-blanco transition hover:bg-ccisj-dark"
        >
          <Plus class="h-5 w-5" />
          Publicar oferta
        </RouterLink>
      </div>
    </div>

    <!-- Filtros -->
    <div
      class="flex flex-col gap-3 rounded-xl border border-ccisj-line bg-white shadow-card p-4 lg:flex-row lg:items-center"
    >
      <div class="relative flex-1">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
        />

        <input
          v-model="search"
          type="search"
          placeholder="Buscar por puesto, empresa, categoría o ubicación…"
          aria-label="Buscar ofertas"
          class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-base text-slate-700 outline-none transition focus:border-ccisj focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <select
        v-model="categoryFilter"
        aria-label="Filtrar por categoría"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODAS">Todas las categorías</option>
        <option
          v-for="category in categories"
          :key="category.id"
          :value="category.id"
        >
          {{ category.nombre }}
        </option>
      </select>

      <select
        v-if="isAdmin"
        v-model="statusFilter"
        aria-label="Filtrar por estado"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="ACTIVA">Abiertas</option>
        <option value="CERRADA">Cerradas</option>
        <option value="TODAS">Abiertas y cerradas</option>
      </select>

      <select
        v-model="modalityFilter"
        aria-label="Filtrar por modalidad"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODAS">Todas las modalidades</option>
        <option
          v-for="(label, value) in OFFER_MODALITY_LABELS"
          :key="value"
          :value="value"
        >
          {{ label }}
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

    <!-- Mis rubros -->
    <div
      v-if="preferred.length > 0 && categoryFilter === 'TODAS'"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-ccisj-light px-4 py-3"
    >
      <p class="text-base text-slate-700">
        <template v-if="usingPreferences">
          Mostrando ofertas de tus rubros:
          <span class="font-semibold text-ccisj-ink">{{ preferredNames }}</span>
        </template>
        <template v-else>Mostrando todas las ofertas</template>
      </p>

      <button
        type="button"
        class="rounded-lg border border-ccisj bg-white px-3 py-1.5 text-base font-semibold text-ccisj-ink transition hover:bg-emerald-50"
        @click="showAll = !showAll"
      >
        {{ usingPreferences ? 'Ver todas' : 'Ver solo mis rubros' }}
      </button>
    </div>

    <!-- Cargando -->
    <div
      v-if="loading && offers.length === 0"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-10 text-center text-base text-slate-600"
    >
      Cargando ofertas…
    </div>

    <!-- Error -->
    <div
      v-else-if="loadError && offers.length === 0"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-12 text-center"
    >
      <p class="text-base font-medium text-slate-600">
        No se pudieron cargar las ofertas
      </p>

      <button
        type="button"
        class="mt-3 text-base font-medium text-ccisj-ink hover:underline"
        @click="loadOffers"
      >
        Intentar de nuevo
      </button>
    </div>

    <!-- Sin ofertas -->
    <div
      v-else-if="offers.length === 0"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-12 text-center"
    >
      <Briefcase class="mx-auto h-8 w-8 text-slate-300" />

      <p class="mt-3 text-base font-medium text-slate-600">
        No hay ofertas abiertas en este momento
      </p>

      <p class="mt-1 text-base text-slate-600">
        Volvé a revisar más adelante: las empresas publican ofertas nuevas
        seguido.
      </p>
    </div>

    <template v-else>
      <p class="text-base text-slate-600" aria-live="polite">
        {{ countLabel }}
      </p>

      <!-- Sin resultados para los filtros -->
      <div
        v-if="filteredOffers.length === 0"
        class="rounded-xl border border-ccisj-line bg-white shadow-card p-12 text-center"
      >
        <p class="text-base text-slate-600">
          {{
            usingPreferences && !hasFilters
              ? 'Por ahora no hay ofertas de tus rubros.'
              : 'Ninguna oferta coincide con esos filtros.'
          }}
        </p>

        <button
          v-if="usingPreferences && !hasFilters"
          type="button"
          class="mt-2 text-base font-medium text-ccisj-ink hover:underline"
          @click="showAll = true"
        >
          Ver todas las ofertas
        </button>

        <button
          v-else
          type="button"
          class="mt-2 text-base font-medium text-ccisj-ink hover:underline"
          @click="clearFilters"
        >
          Limpiar filtros
        </button>
      </div>

      <!-- Listado -->
      <ul v-else class="grid gap-4 lg:grid-cols-2">
        <li v-for="offer in filteredOffers" :key="offer.id">
          <RouterLink
            :to="{ name: 'oferta-detalle', params: { id: offer.id } }"
            class="flex h-full flex-col rounded-xl border border-ccisj-line bg-white shadow-card p-5 transition hover:border-ccisj hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
          >
            <div class="flex items-start justify-between gap-3">
              <h2 class="font-semibold text-slate-900">{{ offer.titulo }}</h2>

              <span
                v-if="offer.estado === 'CERRADA'"
                class="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700"
              >
                Cerrada
              </span>

              <span
                v-else-if="closingLabel(offer)"
                class="shrink-0 rounded-full px-2.5 py-1 text-sm font-medium"
                :class="
                  closesToday(offer)
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
                "
              >
                {{ closingLabel(offer) }}
              </span>
            </div>

            <!-- Hasta dos líneas: es lo que identifica la oferta; el ícono va con la primera. -->
            <p class="mt-1 flex items-start gap-1.5 text-base text-slate-600">
              <Building2 class="mt-1 h-4 w-4 shrink-0 text-slate-600" />
              <span class="line-clamp-2 min-w-0">{{
                offer.socio.razonSocial
              }}</span>
            </p>

            <span
              v-if="appliedOfferIds.has(offer.id)"
              class="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-sm font-medium text-emerald-700"
            >
              <CheckCircle2 class="h-3.5 w-3.5" />
              Ya te postulaste
            </span>

            <div
              class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"
            >
              <span
                v-if="details(offer)"
                class="flex min-w-0 items-start gap-1"
              >
                <MapPin class="mt-1 h-3.5 w-3.5 shrink-0" />
                <span class="line-clamp-2">{{ details(offer) }}</span>
              </span>

              <span class="flex items-center gap-1">
                <Users class="h-3.5 w-3.5" />
                {{ offer.cantidadVacantes }}
                {{ offer.cantidadVacantes === 1 ? 'vacante' : 'vacantes' }}
              </span>

              <span class="flex items-center gap-1">
                <CalendarClock class="h-3.5 w-3.5" />
                {{ publishedLabel(offer) }}
              </span>
            </div>

            <p class="mt-3 line-clamp-2 text-base text-slate-600">
              {{ offer.descripcion }}
            </p>

            <div
              v-if="offer.categorias.length"
              class="mt-auto flex flex-wrap gap-1 pt-3"
            >
              <span
                v-for="{ categoria } in offer.categorias"
                :key="categoria.id"
                class="rounded-full bg-ccisj-light px-2 py-0.5 text-[11px] font-medium text-ccisj-ink"
              >
                {{ categoria.nombre }}
              </span>
            </div>
          </RouterLink>
        </li>
      </ul>
    </template>

    <OfferCategoriesModal
      v-if="isAdmin"
      :open="showCategoriesModal"
      @close="showCategoriesModal = false"
      @updated="loadOffers"
    />
  </div>
</template>
