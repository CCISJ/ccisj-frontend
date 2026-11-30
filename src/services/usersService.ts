import { apiFetch } from './api';

/** Lo que devuelve el backend al restablecer: la contraseña, una sola vez. */
export type ResetPasswordResponse = {
  email: string;
  password: string;
};

/**
 * La administración le genera una contraseña nueva a una cuenta. La anterior
 * deja de servir y se cierran las sesiones abiertas de esa cuenta.
 */
/**
 * Vuelve a habilitar una cuenta dada de baja (RF-12). Solo la cuenta: las
 * ofertas que se cerraron y las postulaciones finalizadas en la baja quedan
 * como estaban.
 */
export function reactivateAccount(usuarioId: number) {
  return apiFetch<{ id: number; activo: boolean }>(`/usuarios/${usuarioId}`, {
    method: 'PATCH',
    body: JSON.stringify({ activo: true }),
  });
}

export function resetPassword(usuarioId: number) {
  return apiFetch<ResetPasswordResponse>(
    `/usuarios/${usuarioId}/restablecer-contrasena`,
    { method: 'POST' },
  );
}
