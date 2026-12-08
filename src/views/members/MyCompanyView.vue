<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

import { onBeforeRouteLeave } from 'vue-router';

import {
  CircleCheck,
  Clock3,
  Lock,
  RefreshCw,
  Save,
  TriangleAlert,
  Wallet,
} from 'lucide-vue-next';

import { confirmAction } from '@/services/confirmService';
import { feesService } from '@/services/feesService';
import { getMyCompany, updateMyCompany } from '@/services/membersService';

import { useToastStore } from '@/stores/toast';

import type { MemberFeeSummary } from '@/types/fee.type';
import type {
  OwnMember,
  OwnMemberEditableField,
  UpdateOwnMemberData,
} from '@/types/member.type';

import { formatDate } from '@/utils/date';
import { formatMoney } from '@/utils/money';

const toast = useToastStore();

const socio = ref<OwnMember | null>(null);
const loading = ref(true);
const loadError = ref('');
const saving = ref(false);

// Estado de cuenta. Ojo con los nombres: el backend devuelve solo lo
// **vencido** (`cuotasVencidas` y `deudaVencida`), que el servicio renombra a
// `cuotasPendientes` y `deudaTotal`. Acá se muestran con el nombre que
// realmente tienen, para no prometer un total que no es.
const feeSummary = ref<MemberFeeSummary | null>(null);
const feeLoading = ref(true);
const feeError = ref('');

type Form = Record<OwnMemberEditableField, string>;

const FIELDS: OwnMemberEditableField[] = [
  'telefono',
  'celular',
  'email',
  'direccion',
  'ciudad',
  'numeroBps',
];

const form = reactive<Form>({
  telefono: '',
  celular: '',
  email: '',
  direccion: '',
  ciudad: '',
  numeroBps: '',
});

// Los errores se muestran recién cuando el campo se tocó o se intentó
// guardar, para no marcar en rojo lo que el socio todavía no escribió.
const touched = reactive<Partial<Record<OwnMemberEditableField, boolean>>>({});
const submitted = ref(false);

function fillForm(data: OwnMember) {
  for (const field of FIELDS) {
    form[field] = data[field];
    touched[field] = false;
  }

  submitted.value = false;
}

/**
 * El estado de cuenta se pide aparte y sin `await`: lo atiende el módulo de
 * cuotas, así que si falla o tarda, la ficha y el formulario tienen que
 * funcionar igual.
 */
async function loadFeeStatus(socioId: number) {
  try {
    feeLoading.value = true;
    feeError.value = '';

    feeSummary.value = await feesService.getMemberFeeSummary(socioId);
  } catch (err) {
    feeSummary.value = null;
    feeError.value =
      err instanceof Error
        ? err.message
        : 'No se pudo obtener el estado de tu cuota';
  } finally {
    feeLoading.value = false;
  }
}

async function loadCompany() {
  try {
    loading.value = true;
    loadError.value = '';

    socio.value = await getMyCompany();
    fillForm(socio.value);

    void loadFeeStatus(socio.value.id);
  } catch (err) {
    loadError.value =
      err instanceof Error
        ? err.message
        : 'No se pudieron cargar los datos de tu empresa';
  } finally {
    loading.value = false;
  }
}

onMounted(loadCompany);

const feeStatusLabel = computed(() => {
  switch (feeSummary.value?.estado) {
    case 'AL_DIA':
      return 'Al día';

    case 'PENDIENTE':
      return 'Pendiente';

    case 'DEUDOR':
      return 'Deudor';

    default:
      return 'Sin información';
  }
});

const feeStatusClass = computed(() => {
  switch (feeSummary.value?.estado) {
    case 'AL_DIA':
      return 'bg-emerald-50 text-emerald-700';

    case 'PENDIENTE':
      return 'bg-amber-50 text-amber-700';

    case 'DEUDOR':
      return 'bg-red-50 text-red-700';

    default:
      return 'bg-slate-100 text-slate-600';
  }
});

const feeStatusHint = computed(() => {
  if (feeSummary.value?.estado === 'AL_DIA') {
    return 'No tenés cuotas vencidas sin pagar.';
  }

  return 'Para regularizar tu situación, comunicate con la administración del Centro Comercial.';
});

/*
 * Las mismas reglas que aplica el backend: validarlas acá solo evita el viaje
 * de ida y vuelta, la última palabra la tiene la API.
 */
const PHONE_PATTERN = /^\+?[\d\s()-]{6,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(field: OwnMemberEditableField, raw: string) {
  const value = raw.trim();

  switch (field) {
    case 'telefono':
    case 'celular': {
      const label = field === 'telefono' ? 'El teléfono' : 'El celular';

      if (!value) return `${label} es obligatorio`;
      if (value.length > 20)
        return `${label} no puede superar los 20 caracteres`;
      if (!PHONE_PATTERN.test(value)) {
        return `${label} solo puede tener números, espacios, +, - y paréntesis`;
      }

      return '';
    }

    case 'email':
      if (!value) return 'El email de contacto es obligatorio';
      if (value.length > 255) return 'El email es demasiado largo';
      if (!EMAIL_PATTERN.test(value))
        return 'El email de contacto no es válido';

      return '';

    case 'direccion':
      if (!value) return 'La dirección es obligatoria';
      if (value.length > 150) {
        return 'La dirección no puede superar los 150 caracteres';
      }

      return '';

    case 'ciudad':
      if (!value) return 'La ciudad es obligatoria';
      if (value.length > 80)
        return 'La ciudad no puede superar los 80 caracteres';

      return '';

    case 'numeroBps':
      if (!value) return 'El número de BPS es obligatorio';
      if (!/^\d{7,12}$/.test(value)) {
        return 'El número de BPS debe tener entre 7 y 12 números';
      }

      return '';
  }
}

/** Solo los campos que cambiaron respecto de lo guardado. */
const changes = computed<UpdateOwnMemberData>(() => {
  const data = socio.value;
  const result: UpdateOwnMemberData = {};

  if (!data) return result;

  for (const field of FIELDS) {
    const value = form[field].trim();

    if (value !== data[field]) {
      result[field] = value;
    }
  }

  return result;
});

const isDirty = computed(() => Object.keys(changes.value).length > 0);

// Se validan solo los campos modificados: si un dato ya guardado no cumple
// el formato (cargado antes de estas reglas), no impide cambiar los demás.
const errors = computed(() => {
  const result: Partial<Record<OwnMemberEditableField, string>> = {};

  for (const field of Object.keys(changes.value) as OwnMemberEditableField[]) {
    const message = validate(field, form[field]);

    if (message) result[field] = message;
  }

  return result;
});

const hasErrors = computed(() => Object.keys(errors.value).length > 0);

function visibleError(field: OwnMemberEditableField) {
  return touched[field] || submitted.value ? errors.value[field] : '';
}

function discardChanges() {
  if (socio.value) fillForm(socio.value);
}

async function handleSubmit() {
  submitted.value = true;

  if (!isDirty.value || hasErrors.value || saving.value) return;

  try {
    saving.value = true;

    socio.value = await updateMyCompany(changes.value);
    fillForm(socio.value);

    toast.success('Datos de la empresa actualizados');
  } catch (err) {
    toast.error(
      err instanceof Error
        ? err.message
        : 'No se pudieron guardar los cambios. Intentá nuevamente.',
    );
  } finally {
    saving.value = false;
  }
}

// No perder cambios sin guardar al navegar dentro del sistema o al cerrar
// la pestaña.
onBeforeRouteLeave(() => {
  if (!isDirty.value) return true;

  return confirmAction({
    title: 'Cambios sin guardar',
    message:
      'Tenés cambios sin guardar en los datos de tu empresa. ¿Salir igual?',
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

const editableFields: {
  field: OwnMemberEditableField;
  label: string;
  type: string;
  autocomplete: string;
  inputmode?: 'numeric' | 'tel' | 'email';
  maxlength?: number;
  hint?: string;
  wide?: boolean;
}[] = [
  {
    field: 'telefono',
    label: 'Teléfono',
    type: 'tel',
    autocomplete: 'tel',
    inputmode: 'tel',
  },
  {
    field: 'celular',
    label: 'Celular',
    type: 'tel',
    autocomplete: 'tel',
    inputmode: 'tel',
  },
  {
    field: 'email',
    label: 'Email de contacto',
    type: 'email',
    autocomplete: 'email',
    inputmode: 'email',
    wide: true,
  },
  {
    field: 'direccion',
    label: 'Dirección',
    type: 'text',
    autocomplete: 'address-line1',
  },
  {
    field: 'ciudad',
    label: 'Ciudad / Localidad',
    type: 'text',
    autocomplete: 'address-level2',
  },
  {
    field: 'numeroBps',
    label: 'Nº BPS',
    type: 'text',
    autocomplete: 'off',
    inputmode: 'numeric',
    maxlength: 12,
    hint: 'Número de empresa en el Banco de Previsión Social, de 7 a 12 números.',
  },
];

const readOnlyFields = computed(() => {
  const data = socio.value;

  if (!data) return [];

  return [
    { label: 'Razón social', value: data.razonSocial },
    { label: 'Titular', value: data.titular },
    { label: 'Giro comercial', value: data.giroComercial },
    { label: 'RUT', value: data.rut },
    {
      label: 'Tipo de socio',
      value: data.tipo === 'DIRECTIVO' ? 'Directivo' : 'Común',
    },
    {
      label: 'Inicio de actividad',
      value: formatDate(data.fechaInicioEmpresa),
    },
    { label: 'Socio desde', value: formatDate(data.fechaAfiliacion) },
  ];
});

const inputClass =
  'w-full rounded-xl border px-3 py-2.5 text-base outline-none transition focus:ring-2';

const labelClass = 'mb-2 block text-base font-medium text-slate-700';
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-3xl font-bold text-slate-900">Mi empresa</h1>

      <p class="mt-1 text-base text-slate-600">
        Mantené al día los datos de contacto de tu empresa.
      </p>
    </div>

    <!-- Loading -->
    <div
      v-if="loading"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-10 text-center text-base text-slate-600"
    >
      Cargando datos de la empresa…
    </div>

    <!-- Error -->
    <div
      v-else-if="loadError || !socio"
      class="rounded-xl border border-red-200 bg-red-50 p-6 text-center"
    >
      <p class="text-base text-red-700">
        {{ loadError || 'No se encontraron los datos de tu empresa' }}
      </p>

      <button
        type="button"
        class="mx-auto mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-base font-medium text-red-700 transition hover:bg-red-50"
        @click="loadCompany"
      >
        <RefreshCw class="h-4 w-4" />
        Reintentar
      </button>
    </div>

    <template v-else>
      <!-- Encabezado -->
      <div
        class="flex flex-wrap items-start gap-4 rounded-xl border border-ccisj-line bg-white shadow-card p-5"
      >
        <div
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ccisj-light text-base font-bold text-ccisj-ink"
        >
          {{ socio.razonSocial.slice(0, 2).toUpperCase() }}
        </div>

        <!--
          Es el nombre de la propia empresa: hasta dos líneas, nunca "Coopera…".
          Con `basis-56`, en el celular la etiqueta pasa abajo y le deja el ancho.
        -->
        <div class="min-w-0 flex-1 basis-56">
          <p class="line-clamp-2 text-lg font-semibold text-slate-900">
            {{ socio.razonSocial }}
          </p>

          <p class="mt-0.5 line-clamp-2 text-base text-slate-600">
            {{ socio.giroComercial }}
          </p>
        </div>

        <span
          class="inline-flex shrink-0 rounded-full px-2.5 py-1 text-sm font-medium"
          :class="
            socio.tipo === 'DIRECTIVO'
              ? 'bg-amber-50 text-amber-700'
              : 'bg-slate-100 text-slate-600'
          "
        >
          {{ socio.tipo === 'DIRECTIVO' ? 'Socio directivo' : 'Socio común' }}
        </span>
      </div>

      <!-- Estado de cuenta -->
      <section
        class="rounded-xl border border-ccisj-line bg-white shadow-card p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <Wallet class="h-3.5 w-3.5 text-slate-600" />

            <h2 class="text-sm font-semibold text-slate-600">
              Estado de cuenta
            </h2>
          </div>

          <span
            v-if="feeSummary"
            class="inline-flex rounded-full px-2.5 py-1 text-sm font-medium"
            :class="feeStatusClass"
          >
            {{ feeStatusLabel }}
          </span>
        </div>

        <p v-if="feeLoading" class="mt-4 text-base text-slate-600">
          Cargando el estado de tu cuota…
        </p>

        <div
          v-else-if="feeError"
          class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4"
        >
          <p class="text-base text-slate-600">{{ feeError }}</p>

          <button
            type="button"
            class="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base font-medium text-slate-600 transition hover:bg-slate-50"
            @click="loadFeeStatus(socio.id)"
          >
            <RefreshCw class="h-4 w-4" />
            Reintentar
          </button>
        </div>

        <template v-else-if="feeSummary">
          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <div class="rounded-xl bg-slate-50 p-4">
              <div class="flex items-center justify-between">
                <p class="text-sm font-medium text-slate-600">
                  Cuotas vencidas sin pagar
                </p>

                <Clock3 class="h-4 w-4 text-slate-600" />
              </div>

              <p class="mt-2 text-xl font-bold text-slate-900">
                {{ feeSummary.cuotasPendientes }}
              </p>
            </div>

            <div class="rounded-xl bg-slate-50 p-4">
              <div class="flex items-center justify-between">
                <p class="text-sm font-medium text-slate-600">Deuda vencida</p>

                <TriangleAlert
                  v-if="feeSummary.deudaTotal > 0"
                  class="h-4 w-4 text-red-700"
                />

                <CircleCheck v-else class="h-4 w-4 text-emerald-700" />
              </div>

              <p class="mt-2 text-xl font-bold text-slate-900">
                {{ formatMoney(feeSummary.deudaTotal) }}
              </p>
            </div>
          </div>

          <p
            class="mt-5 border-t border-ccisj-line pt-4 text-sm text-slate-600"
          >
            {{ feeStatusHint }} Las cuotas y los pagos los registra la
            administración.
          </p>
        </template>
      </section>

      <!-- Datos editables -->
      <form
        class="rounded-xl border border-ccisj-line bg-white shadow-card p-5"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <h2 class="mb-4 text-sm font-semibold text-slate-600">
          Contacto y BPS
        </h2>

        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div
            v-for="item in editableFields"
            :key="item.field"
            :class="{ 'md:col-span-2': item.wide }"
          >
            <label :for="`mi-empresa-${item.field}`" :class="labelClass">
              {{ item.label }}
            </label>

            <input
              :id="`mi-empresa-${item.field}`"
              v-model="form[item.field]"
              :type="item.type"
              :autocomplete="item.autocomplete"
              :inputmode="item.inputmode"
              :maxlength="item.maxlength"
              :aria-invalid="!!visibleError(item.field)"
              :aria-describedby="`mi-empresa-${item.field}-ayuda`"
              :class="[
                inputClass,
                visibleError(item.field)
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-slate-200 focus:border-ccisj focus:ring-emerald-100',
              ]"
              @blur="touched[item.field] = true"
            />

            <p
              :id="`mi-empresa-${item.field}-ayuda`"
              class="mt-1 text-sm"
              :class="
                visibleError(item.field) ? 'text-red-700' : 'text-slate-600'
              "
            >
              <template v-if="visibleError(item.field)">
                {{ visibleError(item.field) }}
              </template>

              <template v-else-if="item.field === 'email'">
                Es el email donde el Centro Comercial se comunica con tu
                empresa. Para iniciar sesión seguís usando
                <span class="wrap-anywhere font-medium text-slate-600">{{
                  socio.usuario.email
                }}</span>.
              </template>

              <template v-else-if="item.hint">{{ item.hint }}</template>
            </p>
          </div>
        </div>

        <div
          class="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-ccisj-line pt-4"
        >
          <p v-if="isDirty" class="mr-auto text-sm text-slate-600">
            Tenés cambios sin guardar.
          </p>

          <button
            type="button"
            :disabled="!isDirty || saving"
            class="rounded-xl border border-ccisj-line bg-white shadow-card px-4 py-2.5 text-base font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            @click="discardChanges"
          >
            Descartar cambios
          </button>

          <button
            type="submit"
            :disabled="!isDirty || saving || (submitted && hasErrors)"
            class="flex items-center gap-2 rounded-xl bg-ccisj px-5 py-2.5 text-base font-semibold text-blanco transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save class="h-4 w-4" />

            {{ saving ? 'Guardando…' : 'Guardar cambios' }}
          </button>
        </div>
      </form>

      <!-- Datos de solo lectura -->
      <div class="rounded-xl border border-ccisj-line bg-white shadow-card p-5">
        <div class="mb-4 flex items-center gap-2">
          <Lock class="h-3.5 w-3.5 text-slate-600" />

          <h2 class="text-sm font-semibold text-slate-600">
            Datos de la afiliación
          </h2>
        </div>

        <dl
          class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div v-for="field in readOnlyFields" :key="field.label">
            <dt class="text-sm text-slate-600">{{ field.label }}</dt>

            <dd class="mt-0.5 wrap-anywhere text-base text-slate-800">
              {{ field.value || '—' }}
            </dd>
          </div>
        </dl>

        <p class="mt-5 border-t border-ccisj-line pt-4 text-sm text-slate-600">
          Estos datos los gestiona la administración del Centro Comercial. Si
          alguno no es correcto, comunicate con la administración para
          corregirlo.
        </p>
      </div>
    </template>
  </div>
</template>
