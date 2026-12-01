import type { Cv, CvFile } from './cv.type';
import type { OfferModality, OfferStatus } from './offer.type';

export type ApplicationStatus =
  | 'ENVIADA'
  | 'EN_REVISION'
  | 'SELECCIONADO'
  | 'NO_SELECCIONADO'
  | 'FINALIZADA'
  // El postulante se dio de baja; la empresa la sigue viendo.
  | 'RETIRADA';

/** Cómo ve la empresa cada estado. ENVIADA es una postulación que nadie miró. */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  ENVIADA: 'Nueva',
  EN_REVISION: 'En revisión',
  SELECCIONADO: 'Seleccionado',
  NO_SELECCIONADO: 'No seleccionado',
  FINALIZADA: 'Finalizada',
  RETIRADA: 'Retirada',
};

/** Cómo ve el postulante cada estado de sus propias postulaciones. */
export const APPLICANT_STATUS_LABELS: Record<ApplicationStatus, string> = {
  ENVIADA: 'Enviada',
  EN_REVISION: 'En revisión',
  SELECCIONADO: 'Seleccionado',
  NO_SELECCIONADO: 'No seleccionado',
  FINALIZADA: 'Finalizada',
  RETIRADA: 'Retirada',
};

/**
 * Estados a los que la empresa puede pasar una postulación. ENVIADA la pone
 * el sistema y FINALIZADA no la marca la empresa (el backend valida lo mismo).
 */
export const MEMBER_APPLICATION_STATES = [
  'EN_REVISION',
  'SELECCIONADO',
  'NO_SELECCIONADO',
] as const satisfies readonly ApplicationStatus[];

export type MemberApplicationStatus =
  (typeof MEMBER_APPLICATION_STATES)[number];

/** Un paso del historial de una postulación (RF-39). */
export type ApplicationHistoryEntry = {
  estado: ApplicationStatus;
  fecha: string;
};

// El CV del formulario del postulante, como lo ve la empresa (sin sus PDF ni
// su elección de aparecer en la bolsa, que es solo de él).
export type ApplicantCv = Omit<Cv, 'cvs' | 'visibleParaEmpresas'>;

/**
 * Una postulación a una oferta de la empresa del socio
 * (`GET /postulaciones/recibidas`).
 */
export type ReceivedApplication = {
  id: number;
  fechaPostulacion: string;
  estado: ApplicationStatus;
  // Mensaje que escribió el postulante al postularse.
  observaciones: string | null;
  oferta: {
    id: number;
    titulo: string;
    estado: OfferStatus;
  };
  // Datos de contacto y CV (formulario y PDF, el más reciente primero).
  postulante: ApplicantCv;
  // El PDF que eligió mandar a esta oferta; null si no mandó ninguno.
  cv: CvFile | null;
  // Sus certificados (RF-17): van con todas sus postulaciones. Puede faltar
  // si el backend todavía no lo manda.
  certificados?: CvFile[];
  // Los estados por los que pasó, del primero al último. Puede faltar si el
  // backend todavía no lo manda.
  historial?: ApplicationHistoryEntry[];
};

/**
 * Una postulación como la ve la administración (`GET /postulaciones`): todas,
 * de todas las ofertas (RF-37). Solo lo que usa la pantalla.
 */
export type AdminApplication = {
  id: number;
  fechaPostulacion: string;
  estado: ApplicationStatus;
  oferta: {
    id: number;
    titulo: string;
    estado: OfferStatus;
  };
  postulante: {
    id: number;
    nombre: string;
    apellido: string;
    usuario: { email: string };
  };
  historial?: ApplicationHistoryEntry[];
};

/** Una postulación del postulante de la sesión (`GET /postulaciones/mias`). */
export type OwnApplication = {
  id: number;
  fechaPostulacion: string;
  estado: ApplicationStatus;
  // El mensaje que dejó al postularse.
  observaciones: string | null;
  // El PDF que mandó; null si mandó el CV del formulario (o borró el PDF).
  cv: CvFile | null;
  // Los estados por los que pasó, del primero al último (RF-39).
  historial?: ApplicationHistoryEntry[];
  oferta: {
    id: number;
    titulo: string;
    estado: OfferStatus;
    ubicacion: string | null;
    modalidad: OfferModality | null;
    fechaCierre: string | null;
    socio: { razonSocial: string };
  };
};
