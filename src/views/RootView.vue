<script setup lang="ts">
import { computed } from 'vue';

import AppToast from '@/components/AppToast.vue';

import AdminLayout from '@/layouts/AdminLayout.vue';
import ApplicantLayout from '@/layouts/ApplicantLayout.vue';
import MemberLayout from '@/layouts/MemberLayout.vue';
import PublicLayout from '@/layouts/PublicLayout.vue';

import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();

const layout = computed(() => {
  switch (auth.role) {
    case 'ADMIN':
      return AdminLayout;

    case 'SOCIO':
      return MemberLayout;

    case 'POSTULANTE':
      return ApplicantLayout;

    default:
      return PublicLayout;
  }
});
</script>

<template>
  <component :is="layout" v-if="layout" />

  <AppToast />
</template>
