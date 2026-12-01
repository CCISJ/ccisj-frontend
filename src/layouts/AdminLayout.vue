<script setup lang="ts">
import SkipLink from '@/components/SkipLink.vue';

import Header from './Header.vue';
import Sidebar from './Sidebar.vue';
</script>

<template>
  <div class="min-h-screen bg-ccisj-canvas">
    <SkipLink />
    <Sidebar />

    <div class="lg:pl-72">
      <Header />

      <main
        id="contenido"
        tabindex="-1"
        class="mx-auto w-full max-w-7xl p-4 outline-none md:p-8 xl:p-10"
      >
        <RouterView />
      </main>
    </div>
  </div>
</template>
