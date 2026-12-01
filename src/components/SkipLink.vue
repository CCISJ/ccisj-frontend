<script setup lang="ts">
/**
 * "Saltar al contenido": el primer elemento al que llega el teclado. Sin
 * esto, en cada pantalla había que pasar primero por todos los enlaces del
 * menú lateral. Solo se ve cuando tiene el foco.
 *
 * Mueve el foco al `<main id="contenido">` en vez de navegar a `#contenido`:
 * así no le pasa un cambio de dirección al router.
 */
function skip() {
  const main = document.getElementById('contenido');

  main?.focus();
  main?.scrollIntoView();
}
</script>

<template>
  <a
    href="#contenido"
    class="fixed left-4 top-4 z-100 -translate-y-24 rounded-xl bg-ccisj px-4 py-3 font-semibold text-blanco shadow-card focus:translate-y-0"
    @click.prevent="skip"
  >
    Saltar al contenido
  </a>
</template>
