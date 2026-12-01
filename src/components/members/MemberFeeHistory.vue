<script setup lang="ts">
import { computed, ref } from 'vue';

import type { Fee, FeePayment } from '@/types/fee.type.ts';

import { formatDate, uruguayDay } from '@/utils/date';
import { formatMoney } from '@/utils/money';

const props = defineProps<{
  fees: Fee[];
  // Los pagos del socio: con ellos se calcula cuánto falta de una cuota con
  // pago parcial. Sin pagos, se dice que es parcial pero no cuánto falta.
  payments?: FeePayment[];
  // Cuántas mostrar antes de "Ver todas". Sin límite, todas.
  limit?: number;
}>();

/**
 * Lo pagado de cada cuota, sin los pagos anulados (la misma cuenta que hace
 * el backend para el estado del socio). En centésimos, para no arrastrar
 * errores de coma flotante al restar.
 */
const paidCents = computed(() => {
  const byFee = new Map<number, number>();

  for (const payment of props.payments ?? []) {
    if (payment.anulado) continue;

    for (const detail of payment.detalles) {
      byFee.set(
        detail.cuotaId,
        (byFee.get(detail.cuotaId) ?? 0) +
          Math.round(detail.importeAplicado * 100),
      );
    }
  }

  return byFee;
});

/** Lo que falta pagar de una cuota parcial; null si no se puede saber. */
function remaining(fee: Fee) {
  const paid = paidCents.value.get(fee.id);

  if (fee.estado !== 'PARCIAL' || paid === undefined) return null;

  const cents = Math.round(fee.importeTotal * 100) - paid;

  return cents > 0 ? cents / 100 : null;
}

const expanded = ref(false);

const visible = computed(() =>
  props.limit && !expanded.value
    ? props.fees.slice(0, props.limit)
    : props.fees,
);

const hidden = computed(() => props.fees.length - visible.value.length);

/** "Noviembre de 2026": el período se lee como el mes que es. */
function monthOf(value: string) {
  const text = new Intl.DateTimeFormat('es-UY', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));

  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Le falta pagar algo: pendiente o con un pago parcial. */
function isOwed(fee: Fee) {
  return fee.estado === 'PENDIENTE' || fee.estado === 'PARCIAL';
}

/** La misma regla que el backend: vencida desde el día siguiente al vencimiento. */
function isOverdue(fee: Fee) {
  return isOwed(fee) && fee.fechaVencimiento.slice(0, 10) < uruguayDay();
}

/**
 * Pagada y anulada van en texto normal: solo lo que hay que cobrar resalta.
 * Una parcial se marca como tal ("Pago parcial · vencida"): antes caía en
 * "Por vencer" en gris aunque ya hubiera vencido.
 */
function statusLabel(fee: Fee) {
  if (fee.estado === 'PAGADA') return 'Pagada';
  if (fee.estado === 'ANULADA') return 'Anulada';

  const due = isOverdue(fee) ? 'vencida' : 'por vencer';

  return fee.estado === 'PARCIAL'
    ? `Pago parcial · ${due}`
    : due.charAt(0).toUpperCase() + due.slice(1);
}

function statusClass(fee: Fee) {
  if (!isOwed(fee)) return 'text-slate-600';
  return isOverdue(fee)
    ? 'font-semibold text-red-700'
    : 'font-semibold text-amber-800';
}
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-ccisj-line bg-white shadow-card"
  >
    <h2 class="px-5 py-4 text-lg font-semibold text-slate-900">Cuotas</h2>

    <div
      v-if="fees.length === 0"
      class="border-t border-ccisj-line p-8 text-center text-base text-slate-600"
    >
      Todavía no se generaron cuotas.
    </div>

    <div v-else class="relative overflow-x-auto">
      <table class="w-full min-w-160 text-left">
        <thead class="border-t border-ccisj-line">
          <tr class="text-sm font-semibold text-slate-600">
            <th class="px-5 py-3">Mes</th>
            <th class="px-5 py-3">Vence</th>
            <th class="px-5 py-3 text-right">Importe</th>
            <th class="px-5 py-3">Estado</th>
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="fee in visible"
            :key="fee.id"
            class="border-t border-ccisj-line"
          >
            <td class="whitespace-nowrap px-5 py-3 text-base text-slate-900">
              {{ monthOf(fee.periodoDesde) }}
            </td>

            <td class="whitespace-nowrap px-5 py-3 text-base text-slate-700">
              {{ formatDate(fee.fechaVencimiento) }}
            </td>

            <td class="whitespace-nowrap px-5 py-3 text-right text-base">
              <span class="font-semibold text-slate-900">
                {{ formatMoney(fee.importeTotal) }}
              </span>

              <!-- El detalle solo cuando hay un ajuste que explicar. -->
              <span
                v-if="fee.importeAjustes !== 0"
                class="block text-sm text-slate-600"
              >
                {{ formatMoney(fee.importeBase) }}
                {{ fee.importeAjustes > 0 ? '+' : '−' }}
                {{ formatMoney(Math.abs(fee.importeAjustes)) }} de ajuste
              </span>
            </td>

            <td class="whitespace-nowrap px-5 py-3 text-base">
              <span :class="statusClass(fee)">{{ statusLabel(fee) }}</span>

              <span
                v-if="remaining(fee) !== null"
                class="block text-sm text-slate-600"
              >
                Faltan {{ formatMoney(remaining(fee)!) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <button
      v-if="hidden > 0 || (limit && expanded)"
      type="button"
      class="w-full border-t border-ccisj-line px-5 py-3 text-base font-semibold text-ccisj-ink transition hover:bg-slate-50"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? 'Ver menos' : `Ver las ${fees.length} cuotas` }}
    </button>
  </section>
</template>
