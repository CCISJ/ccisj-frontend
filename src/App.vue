<script setup lang="ts">
import { computed, ref } from 'vue';

import { RouterView } from 'vue-router';

import EmergentNotificationModal from '@/components/notifications/EmergentNotificationModal.vue';

import { confirmation, resolveConfirmation } from '@/services/confirmService';

import { useAuthStore } from '@/stores/auth';
import { useNotificationsStore } from '@/stores/notifications';
import { useToastStore } from '@/stores/toast';

import ConfirmModal from './components/ConfirmModal.vue';

const auth = useAuthStore();
const notificationsStore = useNotificationsStore();
const toast = useToastStore();

const closing = ref(false);

const currentPopup = computed(() => {
  if (!auth.isAuthenticated || auth.isAdmin) return null;

  return notificationsStore.pendingPopups[0] ?? null;
});

async function closePopup() {
  const popup = currentPopup.value;

  if (!popup || closing.value) return;

  closing.value = true;

  try {
    await notificationsStore.markPopupAsSeen(popup);
  } catch (error) {
    toast.error(
      error instanceof Error
        ? error.message
        : 'No se pudo confirmar la notificación',
    );
  } finally {
    closing.value = false;
  }
}
</script>

<template>
  <RouterView />

  <EmergentNotificationModal
    v-if="currentPopup"
    :open="true"
    :title="currentPopup.notificacion.titulo"
    :message="currentPopup.notificacion.mensaje"
    @close="closePopup"
  />

  <ConfirmModal
    v-if="confirmation"
    :open="true"
    :title="confirmation.title"
    :message="confirmation.message"
    :confirm-text="confirmation.confirmText"
    :cancel-text="confirmation.cancelText"
    :danger="confirmation.danger"
    @confirm="resolveConfirmation(true)"
    @cancel="resolveConfirmation(false)"
  />
</template>
