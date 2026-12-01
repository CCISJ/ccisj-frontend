<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import { useRoute, useRouter } from 'vue-router';

import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { ArrowLeft, RefreshCw } from 'lucide-vue-next';

import {
  getMember,
  isFullMember,
  updateMember,
} from '@/services/membersService';

import { useToastStore } from '@/stores/toast';

import type { CreateMemberData, Member } from '@/types/member.type';

import MemberForm from '../../components/members/MemberForm.vue';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const memberId = Number(route.params.id);

const loading = ref(true);
const saving = ref(false);
const razonSocial = ref('');

const form = reactive<CreateMemberData>({
  razonSocial: '',
  titular: '',
  giroComercial: '',
  tipo: 'COMUN',
  rut: '',
  numeroBps: '',
  fechaInicioEmpresa: '',
  fechaAfiliacion: '',
  direccion: '',
  ciudad: '',
  celular: '',
  telefono: '',
  email: '',
  observaciones: '',
});

// Los datos como estaban al cargar, para mandar solo lo que cambió.
const original = ref<CreateMemberData | null>(null);

// Las fechas sin hora llegan como medianoche UTC: el día es la parte de fecha.
function toFormData(member: Member): CreateMemberData {
  return {
    razonSocial: member.razonSocial,
    titular: member.titular,
    giroComercial: member.giroComercial,
    tipo: member.tipo,
    rut: member.rut,
    numeroBps: member.numeroBps,
    fechaInicioEmpresa: member.fechaInicioEmpresa.slice(0, 10),
    fechaAfiliacion: member.fechaAfiliacion.slice(0, 10),
    direccion: member.direccion,
    ciudad: member.ciudad,
    celular: member.celular,
    telefono: member.telefono,
    email: member.email,
    observaciones: member.observaciones ?? '',
  };
}

const changes = computed(() => {
  const before = original.value;

  if (!before) return {};

  const result: Partial<CreateMemberData> = {};

  for (const key of Object.keys(form) as (keyof CreateMemberData)[]) {
    const value = typeof form[key] === 'string' ? form[key].trim() : form[key];

    if (value !== before[key]) {
      Object.assign(result, { [key]: value });
    }
  }

  return result;
});

const hasChanges = computed(() => Object.keys(changes.value).length > 0);

// Avisa antes de perder cambios sin guardar.
const { markSaved } = useUnsavedChanges(
  () => form,
  'Tenés cambios sin guardar en este socio. ¿Salir igual?',
);

async function loadMember() {
  if (!Number.isInteger(memberId) || memberId <= 0) {
    toast.error('El identificador del socio no es válido');
    loading.value = false;
    return;
  }

  try {
    loading.value = true;

    const member = await getMember(memberId);

    if (!isFullMember(member)) {
      toast.error('No tenés permiso para editar este socio');
      return;
    }

    razonSocial.value = member.razonSocial;
    original.value = toFormData(member);
    Object.assign(form, original.value);
    markSaved();
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : 'No se pudo cargar el socio',
    );
  } finally {
    loading.value = false;
  }
}

onMounted(loadMember);

async function handleSubmit() {
  if (saving.value || !hasChanges.value) return;

  try {
    saving.value = true;

    await updateMember(memberId, changes.value);

    toast.success('Socio actualizado correctamente');
    markSaved();

    await router.push({ name: 'socio-detalle', params: { id: memberId } });
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : 'No se pudo actualizar el socio',
    );
  } finally {
    saving.value = false;
  }
}

function goBack() {
  router.push({ name: 'socio-detalle', params: { id: memberId } });
}
</script>

<template>
  <div class="space-y-5">
    <div>
      <button
        type="button"
        class="mb-3 flex items-center gap-2 text-base font-medium text-slate-600 transition hover:text-ccisj-ink"
        @click="router.push({ name: 'socios' })"
      >
        <ArrowLeft class="h-4 w-4" />
        Volver a socios
      </button>

      <h1 class="text-3xl font-bold text-slate-900">Editar socio</h1>

      <p v-if="razonSocial" class="mt-1 text-base text-slate-600">
        {{ razonSocial }}
      </p>
    </div>

    <div
      v-if="loading"
      class="rounded-xl border border-ccisj-line bg-white shadow-card p-10 text-center text-base text-slate-600"
    >
      Cargando socio…
    </div>

    <MemberForm
      v-else
      :model-value="form"
      mode="edit"
      :loading="saving"
      :disabled="!hasChanges"
      @submit="handleSubmit"
      @cancel="goBack"
    />
  </div>
</template>
