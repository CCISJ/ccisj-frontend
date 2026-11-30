<script setup lang="ts">
import { computed } from 'vue';

import { Moon, Sun } from 'lucide-vue-next';

import { useThemeStore } from '@/stores/theme';

/**
 * Botón para pasar de modo claro a oscuro y al revés. `sobreVerde` es para la
 * barra lateral, que es verde en los dos modos; el resto va sobre un panel.
 * Con `compacto` muestra solo el ícono (la etiqueta queda para el lector de
 * pantalla).
 */
const props = defineProps<{ sobreVerde?: boolean; compacto?: boolean }>();

const theme = useThemeStore();

const isDark = computed(() => theme.theme === 'oscuro');
const label = computed(() => (isDark.value ? 'Modo claro' : 'Modo oscuro'));

const classes = computed(() =>
  props.sobreVerde
    ? 'border-blanco/30 text-blanco hover:bg-blanco/10'
    : 'border-slate-200 text-slate-700 hover:bg-slate-100',
);
</script>

<template>
  <button
    type="button"
    data-test="theme-toggle"
    :aria-label="compacto ? label : undefined"
    :title="compacto ? label : undefined"
    class="flex min-h-11 items-center justify-center gap-2 rounded-xl border text-base transition"
    :class="[classes, compacto ? 'w-11' : 'px-3']"
    @click="theme.toggle"
  >
    <Sun v-if="isDark" class="h-5 w-5 shrink-0" aria-hidden="true" />
    <Moon v-else class="h-5 w-5 shrink-0" aria-hidden="true" />
    <span v-if="!compacto">{{ label }}</span>
  </button>
</template>
