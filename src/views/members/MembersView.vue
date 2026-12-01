<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import { useRouter } from 'vue-router';

import { useQueryRef } from '@/composables/useQueryRef';
import {
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  X,
} from 'lucide-vue-next';

import ConfirmModal from '@/components/ConfirmModal.vue';

import {
  deleteMember,
  getMembers,
  isFullMember,
} from '@/services/membersService';
import { reactivateAccount } from '@/services/usersService';

import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';

import type { MemberFeeState, MemberFeeStatus } from '@/types/fee.type';
import type { MemberDirectoryEntry } from '@/types/member.type';

import { downloadCsv } from '@/utils/csv';
import { uruguayDay } from '@/utils/date';
import { formatMoney } from '@/utils/money';

/**
 * Estado de cuotas del socio, que calcula el backend a partir de sus cuotas
 * vencidas: al día si no tiene ninguna, pendiente si tiene una o dos y deudor
 * si tiene más.
 */
const FEE_STATE_LABEL: Record<MemberFeeStatus, string> = {
  AL_DIA: 'Al día',
  PENDIENTE: 'Pendiente',
  DEUDOR: 'Deudor',
};

/** Cómo se llama el archivo exportado según el filtro de cuotas. */
const FEE_FILTER_FILENAME: Record<string, string> = {
  TODOS: 'socios',
  AL_DIA: 'socios-al-dia',
  PENDIENTE: 'socios-pendientes',
  DEUDOR: 'socios-deudores',
  VENCIDAS: 'socios-con-cuotas-vencidas',
};

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

/**
 * Fila de la tabla. Un directivo recibe el directorio, sin RUT ni estado de la
 * cuenta: esos campos quedan sin definir y sus columnas no se muestran.
 */
type MemberRow = MemberDirectoryEntry & {
  rut?: string;
  activo?: boolean;
  usuarioId?: number;
  estadoCuotas?: MemberFeeState;
};

const socios = ref<MemberRow[]>([]);

const isAdmin = computed(() => auth.role === 'ADMIN');
const loading = ref(true);

// Los filtros y la página viven en la URL: al abrir un socio y volver,
// siguen como estaban.
const search = useQueryRef('buscar', '');
const typeFilter = useQueryRef('tipo', 'TODOS');
const statusFilter = useQueryRef('estado', 'TODOS');
const feeFilter = useQueryRef('cuotas', 'TODOS');

const memberToDelete = ref<MemberRow | null>(null);
const deleting = ref(false);

const memberToReactivate = ref<MemberRow | null>(null);
const reactivating = ref(false);

const PAGE_SIZE = 10;
const page = useQueryRef('pagina', 1);

async function loadMembers() {
  try {
    loading.value = true;

    const members = await getMembers();

    socios.value = members.map((member) =>
      isFullMember(member)
        ? {
            ...member,
            activo: member.usuario.activo,
            usuarioId: member.usuario.id,
          }
        : member,
    );
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : 'No se pudieron cargar los socios',
    );
  } finally {
    loading.value = false;
  }
}

onMounted(loadMembers);

const hasFilters = computed(
  () =>
    search.value.trim() !== '' ||
    typeFilter.value !== 'TODOS' ||
    statusFilter.value !== 'TODOS' ||
    feeFilter.value !== 'TODOS',
);

function clearFilters() {
  search.value = '';
  typeFilter.value = 'TODOS';
  statusFilter.value = 'TODOS';
  feeFilter.value = 'TODOS';
}

const filteredSocios = computed(() => {
  const query = search.value.trim().toLowerCase();

  return socios.value.filter((socio) => {
    const matchesSearch =
      !query ||
      socio.razonSocial.toLowerCase().includes(query) ||
      socio.rut?.toLowerCase().includes(query) ||
      socio.giroComercial?.toLowerCase().includes(query) ||
      socio.titular?.toLowerCase().includes(query) ||
      socio.email?.toLowerCase().includes(query) ||
      socio.telefono?.toLowerCase().includes(query);

    const matchesType =
      typeFilter.value === 'TODOS' || socio.tipo === typeFilter.value;

    const matchesStatus =
      statusFilter.value === 'TODOS' ||
      (statusFilter.value === 'ACTIVO' ? socio.activo : !socio.activo);

    // "Con cuotas vencidas" junta a los pendientes (1 o 2) y a los deudores.
    const fee = socio.estadoCuotas?.estado;
    const matchesFee =
      feeFilter.value === 'TODOS' ||
      (feeFilter.value === 'VENCIDAS'
        ? fee !== undefined && fee !== 'AL_DIA'
        : fee === feeFilter.value);

    return matchesSearch && matchesType && matchesStatus && matchesFee;
  });
});

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredSocios.value.length / PAGE_SIZE)),
);

const visibleSocios = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;

  return filteredSocios.value.slice(start, start + PAGE_SIZE);
});

const rangeStart = computed(() =>
  filteredSocios.value.length === 0 ? 0 : (page.value - 1) * PAGE_SIZE + 1,
);

const rangeEnd = computed(() =>
  Math.min(page.value * PAGE_SIZE, filteredSocios.value.length),
);

// Al cambiar los filtros el resultado se acorta:
// volver siempre a la página 1.
watch([search, typeFilter, statusFilter, feeFilter], () => {
  page.value = 1;
});

/**
 * Exporta a un archivo que abre Excel lo que muestra la lista con los filtros
 * actuales, todas las páginas. Por ejemplo, con el filtro "Deudores", las
 * empresas deudoras.
 */
function exportMembers() {
  const header = [
    'Empresa',
    'RUT',
    'Titular',
    'Giro comercial',
    'Tipo',
    'Email',
    'Teléfono',
    'Celular',
    'Dirección',
    'Ciudad',
    'Estado',
    'Estado de cuotas',
    'Cuotas vencidas',
    'Deuda vencida',
    'Deuda total',
  ];

  const rows = filteredSocios.value.map((socio) => [
    socio.razonSocial,
    socio.rut,
    socio.titular,
    socio.giroComercial,
    socio.tipo === 'DIRECTIVO' ? 'Directivo' : 'Común',
    socio.email,
    socio.telefono,
    socio.celular,
    socio.direccion,
    socio.ciudad,
    socio.activo ? 'Activo' : 'Dado de baja',
    socio.estadoCuotas ? FEE_STATE_LABEL[socio.estadoCuotas.estado] : null,
    socio.estadoCuotas?.cuotasVencidas,
    socio.estadoCuotas?.deudaVencida,
    socio.estadoCuotas?.deudaTotal,
  ]);

  const name = FEE_FILTER_FILENAME[feeFilter.value] ?? 'socios';

  downloadCsv(`${name}-${uruguayDay()}.csv`, [header, ...rows]);
}

function goToPage(next: number) {
  page.value = Math.min(Math.max(next, 1), totalPages.value);
}

function openMember(id: number) {
  router.push({
    name: 'socio-detalle',
    params: { id },
  });
}

function handleAddMember() {
  router.push({
    name: 'socio-nuevo',
  });
}

function editMember(id: number) {
  router.push({
    name: 'socio-editar',
    params: { id },
  });
}

function handleDelete(socio: MemberRow) {
  memberToDelete.value = socio;
}

function closeDeleteModal() {
  if (deleting.value) return;
  memberToDelete.value = null;
}

async function confirmDelete() {
  if (!memberToDelete.value) return;

  try {
    deleting.value = true;
    await deleteMember(memberToDelete.value.id);
    toast.success('Socio desactivado correctamente');
    await loadMembers();
  } catch (err) {
    toast.error(
      err instanceof Error
        ? err.message
        : 'No se pudo desactivar el socio. Intenta nuevamente.',
    );
  } finally {
    deleting.value = false;
    memberToDelete.value = null;
  }
}

/**
 * Vuelve a habilitar la cuenta de un socio dado de baja (RF-12). Lo que se
 * cerró en la baja (ofertas, postulaciones) queda como estaba.
 */
async function confirmReactivate() {
  const socio = memberToReactivate.value;

  if (!socio?.usuarioId) return;

  try {
    reactivating.value = true;
    await reactivateAccount(socio.usuarioId);
    toast.success(`${socio.razonSocial} vuelve a estar activo`);
    await loadMembers();
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : 'No se pudo reactivar el socio',
    );
  } finally {
    reactivating.value = false;
    memberToReactivate.value = null;
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- Encabezado -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-3xl font-bold text-slate-900">Socios</h1>

        <p class="mt-1 text-base text-slate-600">
          Empresas socias del Centro Comercial e Industrial de San José
        </p>
      </div>

      <div v-if="isAdmin" class="flex flex-wrap items-center gap-2">
        <button
          id="members-export"
          type="button"
          :disabled="loading || filteredSocios.length === 0"
          class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          @click="exportMembers"
        >
          <Download class="h-4 w-4" />
          Exportar a Excel
        </button>

        <button
          class="flex items-center gap-2 rounded-xl bg-ccisj px-4 py-2.5 text-base font-semibold text-blanco transition hover:opacity-90"
          @click="handleAddMember"
        >
          <Plus class="h-4 w-4" />
          Agregar socio
        </button>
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
          id="members-search"
          v-model="search"
          type="search"
          aria-label="Buscar socios"
          :placeholder="
            isAdmin
              ? 'Buscar por empresa, RUT, titular, giro o contacto…'
              : 'Buscar por empresa, titular, giro o contacto…'
          "
          class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-base text-slate-700 outline-none transition focus:border-ccisj focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <select
        id="members-type-filter"
        v-model="typeFilter"
        aria-label="Filtrar por tipo de socio"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODOS">Todos los tipos</option>

        <option value="DIRECTIVO">Directivo</option>

        <option value="COMUN">Común</option>
      </select>

      <select
        v-if="isAdmin"
        id="members-status-filter"
        v-model="statusFilter"
        aria-label="Filtrar por estado"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODOS">Todos los estados</option>

        <option value="ACTIVO">Activos</option>

        <option value="INACTIVO">Dados de baja</option>
      </select>

      <select
        v-if="isAdmin"
        id="members-fee-filter"
        v-model="feeFilter"
        aria-label="Filtrar por estado de cuotas"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-600 outline-none transition focus:border-ccisj"
      >
        <option value="TODOS">Todas las cuotas</option>

        <option value="AL_DIA">Al día</option>

        <option value="PENDIENTE">Pendientes (1 o 2 vencidas)</option>

        <option value="DEUDOR">Deudores (3 o más vencidas)</option>

        <option value="VENCIDAS">
          Con cuotas vencidas (pendientes y deudores)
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

    <!-- Loading -->
    <div
      v-if="loading"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-10 text-center text-base text-slate-600"
    >
      Cargando socios…
    </div>

    <!-- Sin socios cargados -->
    <div
      v-else-if="socios.length === 0"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-12 text-center"
    >
      <p class="text-base font-medium text-slate-600">Todavía no hay socios</p>

      <p class="mt-1 text-base text-slate-600">
        Los socios que registres van a aparecer en esta lista.
      </p>
    </div>

    <!-- Tabla -->
    <div
      v-else
      class="overflow-hidden rounded-xl border border-ccisj-line bg-white shadow-card"
    >
      <div class="relative overflow-x-auto">
        <table class="w-full min-w-180 text-left">
          <thead>
            <tr class="text-sm font-semibold text-slate-600">
              <th class="px-5 py-3">Empresa</th>

              <th class="px-5 py-3">Tipo</th>

              <th class="px-5 py-3">Contacto</th>

              <th v-if="isAdmin" class="px-5 py-3">Cuotas</th>

              <th v-if="isAdmin" class="px-5 py-3">Estado</th>

              <th v-if="isAdmin" class="px-5 py-3 text-center">Acciones</th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="socio in visibleSocios"
              :key="socio.id"
              class="cursor-pointer border-t border-ccisj-line transition hover:bg-slate-50"
              @click="openMember(socio.id)"
            >
              <!-- Empresa -->
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <div class="min-w-0">
                    <!--
                      Un enlace de verdad, además del clic en la fila: se llega
                      con el teclado (un directivo no tiene la columna
                      Acciones) y anda Ctrl+clic para abrirlo en otra pestaña.
                    -->
                    <RouterLink
                      :to="{ name: 'socio-detalle', params: { id: socio.id } }"
                      class="block truncate rounded font-semibold text-slate-900 hover:underline"
                      @click.stop
                    >
                      {{ socio.razonSocial }}
                    </RouterLink>

                    <p class="truncate text-sm text-slate-600">
                      {{ socio.giroComercial || 'Sin giro comercial' }}
                      <template v-if="socio.rut"
                        >· RUT {{ socio.rut }}</template
                      >
                    </p>
                  </div>
                </div>
              </td>

              <!-- Tipo -->
              <td class="px-5 py-3.5">
                <!-- Lo normal no se pinta: se destaca solo el directivo -->
                <span
                  :class="
                    socio.tipo === 'DIRECTIVO'
                      ? 'font-bold text-slate-900'
                      : 'text-slate-600'
                  "
                >
                  {{ socio.tipo === 'DIRECTIVO' ? 'Directivo' : 'Común' }}
                </span>
              </td>

              <!-- Contacto -->
              <td class="px-5 py-3.5 text-base">
                <p class="truncate text-slate-800">
                  {{ socio.telefono || socio.celular || 'Sin teléfono' }}
                </p>

                <p class="truncate text-sm text-slate-600">
                  {{ socio.email || 'Sin email' }}
                </p>
              </td>

              <!-- Cuotas -->
              <td
                v-if="isAdmin"
                class="whitespace-nowrap px-5 py-3.5 text-base"
                data-test="cuotas"
              >
                <template v-if="socio.estadoCuotas">
                  <p
                    v-if="socio.estadoCuotas.estado === 'AL_DIA'"
                    class="text-slate-600"
                  >
                    Al día
                  </p>

                  <template v-else>
                    <p
                      class="font-semibold"
                      :class="
                        socio.estadoCuotas.estado === 'DEUDOR'
                          ? 'text-red-700'
                          : 'text-amber-800'
                      "
                    >
                      {{ FEE_STATE_LABEL[socio.estadoCuotas.estado] }}
                    </p>

                    <p class="text-sm text-slate-600">
                      Debe {{ formatMoney(socio.estadoCuotas.deudaTotal) }} ·
                      {{ socio.estadoCuotas.cuotasVencidas }}
                      {{
                        socio.estadoCuotas.cuotasVencidas === 1
                          ? 'cuota vencida'
                          : 'cuotas vencidas'
                      }}
                    </p>
                  </template>
                </template>
              </td>

              <!-- Estado -->
              <td v-if="isAdmin" class="px-5 py-3.5">
                <span
                  :class="
                    socio.activo
                      ? 'text-slate-600'
                      : 'inline-flex rounded-full bg-red-50 px-2.5 py-1 text-sm font-semibold text-red-700'
                  "
                >
                  {{ socio.activo ? 'Activo' : 'Dado de baja' }}
                </span>
              </td>

              <!-- Acciones -->
              <td v-if="isAdmin" class="px-5 py-3.5" @click.stop>
                <div class="flex items-center justify-center gap-1">
                  <!-- Editar -->
                  <button
                    type="button"
                    class="rounded-lg p-2 text-slate-600 transition hover:bg-ccisj-light hover:text-ccisj-ink"
                    title="Editar socio"
                    :aria-label="`Editar ${socio.razonSocial}`"
                    @click="editMember(socio.id)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>

                  <!-- Desactivar -->
                  <button
                    v-if="socio.activo"
                    type="button"
                    class="rounded-lg p-2 text-slate-600 transition hover:bg-red-50 hover:text-red-600"
                    title="Desactivar socio"
                    :aria-label="`Desactivar ${socio.razonSocial}`"
                    @click="handleDelete(socio)"
                  >
                    <UserX class="h-4 w-4" />
                  </button>

                  <!-- Reactivar (RF-12) -->
                  <button
                    v-else-if="socio.usuarioId"
                    type="button"
                    data-test="reactivar"
                    class="rounded-lg p-2 text-slate-600 transition hover:bg-ccisj-light hover:text-ccisj-ink"
                    title="Reactivar socio"
                    :aria-label="`Reactivar a ${socio.razonSocial}`"
                    @click="memberToReactivate = socio"
                  >
                    <UserCheck class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <!-- Sin resultados para los filtros actuales -->
            <tr v-if="filteredSocios.length === 0">
              <td :colspan="isAdmin ? 6 : 3" class="px-5 py-12 text-center">
                <p class="text-base text-slate-600">
                  Ningún socio coincide con esos filtros.
                </p>

                <button
                  type="button"
                  class="mt-2 text-base font-medium text-ccisj-ink hover:underline"
                  @click="clearFilters"
                >
                  Limpiar filtros
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Footer -->
      <div
        v-if="filteredSocios.length > 0"
        class="flex flex-wrap items-center justify-between gap-3 border-t border-ccisj-line px-5 py-3 text-sm text-slate-600"
      >
        <span>
          Mostrando {{ rangeStart }}-{{ rangeEnd }} de
          {{ filteredSocios.length }}
          {{ filteredSocios.length === 1 ? 'socio' : 'socios' }}
        </span>

        <div v-if="totalPages > 1" class="flex items-center gap-1">
          <button
            type="button"
            :disabled="page === 1"
            class="rounded-lg px-2 py-1 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            @click="goToPage(page - 1)"
          >
            Anterior
          </button>

          <button
            v-for="n in totalPages"
            :key="n"
            type="button"
            class="rounded-lg px-2.5 py-1 transition"
            :class="
              n === page
                ? 'bg-ccisj-light font-semibold text-ccisj-ink'
                : 'hover:bg-slate-100'
            "
            @click="goToPage(n)"
          >
            {{ n }}
          </button>

          <button
            type="button"
            :disabled="page === totalPages"
            class="rounded-lg px-2 py-1 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            @click="goToPage(page + 1)"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  </div>
  <ConfirmModal
    :open="memberToDelete !== null"
    title="Desactivar socio"
    :message="
      memberToDelete
        ? `¿Seguro que querés desactivar a ${memberToDelete.razonSocial}? El socio conservará sus datos pero no podrá acceder al sistema. Sus ofertas activas se cerrarán y las postulaciones sin resolver quedarán finalizadas, con aviso a cada postulante.`
        : ''
    "
    confirm-text="Desactivar"
    :danger="true"
    :loading="deleting"
    @cancel="closeDeleteModal"
    @confirm="confirmDelete"
  />
  <ConfirmModal
    :open="memberToReactivate !== null"
    title="Reactivar socio"
    :message="
      memberToReactivate
        ? `${memberToReactivate.razonSocial} va a poder volver a entrar al sistema con su contraseña de siempre. Las ofertas que se cerraron y las postulaciones que quedaron finalizadas en la baja no se reabren.`
        : ''
    "
    confirm-text="Reactivar"
    :loading="reactivating"
    @cancel="!reactivating && (memberToReactivate = null)"
    @confirm="confirmReactivate"
  />
</template>
