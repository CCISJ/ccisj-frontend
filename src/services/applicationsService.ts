import type {
  AdminApplication,
  MemberApplicationStatus,
  OwnApplication,
  ReceivedApplication,
} from '@/types/application.type';

import { apiFetch } from './api';

/** Todas las postulaciones, para la administración (RF-37). */
export function getAllApplications() {
  return apiFetch<AdminApplication[]>('/postulaciones');
}

/** Las postulaciones del postulante de la sesión, la más reciente primero. */
export function getMyApplications() {
  return apiFetch<OwnApplication[]>('/postulaciones/mias');
}

/** Se postula a una oferta, con el PDF que eligió (o ninguno). */
export function applyToOffer(data: {
  ofertaId: number;
  observaciones?: string;
  cvId: number | null;
}) {
  return apiFetch<{ id: number }>('/postulaciones', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Retira una postulación propia. No se borra: queda como RETIRADA y la
 * empresa recibe un aviso.
 */
export function withdrawApplication(id: number) {
  return apiFetch<{ id: number; estado: 'RETIRADA' }>(
    `/postulaciones/${id}/retirar`,
    { method: 'PATCH' },
  );
}

export function getReceivedApplications() {
  return apiFetch<ReceivedApplication[]>('/postulaciones/recibidas');
}

export function getReceivedApplication(id: number) {
  return apiFetch<ReceivedApplication>(`/postulaciones/recibidas/${id}`);
}

/** Cambia el estado; el backend le avisa al postulante con una notificación. */
export function updateApplicationStatus(
  id: number,
  estado: MemberApplicationStatus,
) {
  return apiFetch<ReceivedApplication>(`/postulaciones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
}
