<script setup lang="ts">
import {
  APPLICANT_STATUS_LABELS,
  APPLICATION_STATUS_LABELS,
  type ApplicationHistoryEntry,
} from '@/types/application.type';

import { formatDateTime } from '@/utils/date';

/**
 * Los estados por los que pasó una postulación, del primero al último
 * (RF-39). `applicant` usa los nombres que ve el postulante ("Enviada" en vez
 * de "Nueva"). El último es el estado actual y va resaltado.
 */
const props = defineProps<{
  historial: ApplicationHistoryEntry[];
  applicant?: boolean;
}>();

function label(entry: ApplicationHistoryEntry) {
  return (
    props.applicant ? APPLICANT_STATUS_LABELS : APPLICATION_STATUS_LABELS
  )[entry.estado];
}
</script>

<template>
  <ol class="space-y-2" data-test="historial">
    <li
      v-for="(entry, index) in historial"
      :key="`${entry.estado}-${entry.fecha}`"
      class="flex items-baseline gap-3 text-base"
    >
      <span
        aria-hidden="true"
        class="h-2.5 w-2.5 shrink-0 translate-y-0.5 rounded-full"
        :class="index === historial.length - 1 ? 'bg-ccisj' : 'bg-slate-300'"
      />

      <span
        :class="
          index === historial.length - 1
            ? 'font-semibold text-slate-900'
            : 'text-slate-700'
        "
      >
        {{ label(entry) }}
      </span>

      <time :datetime="entry.fecha" class="ml-auto text-sm text-slate-600">
        {{ formatDateTime(entry.fecha) }}
      </time>
    </li>
  </ol>
</template>
