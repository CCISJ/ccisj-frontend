import type {
  Cv,
  CvData,
  CvFile,
  CvFileType,
  ProfileData,
} from '@/types/cv.type';

import { apiFetch } from './api';

export const CV_MAX_FILE_MB = 5;
export const CV_MAX_FILES_PER_UPLOAD = 5;

export function getMyCv() {
  return apiFetch<Cv>('/postulantes/me/cv');
}

export function saveMyCv(data: CvData) {
  return apiFetch<Cv>('/postulantes/me/cv', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function saveMyProfile(data: ProfileData) {
  return apiFetch<Cv>('/postulantes/me/perfil', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

/** Sube uno o varios PDF de una vez, todos CV o todos certificados. */
export function uploadMyCvFiles(files: File[], tipo: CvFileType = 'CV') {
  const body = new FormData();

  body.append('tipo', tipo);
  for (const file of files) body.append('archivos', file);

  return apiFetch<CvFile[]>('/postulantes/me/cv/archivos', {
    method: 'POST',
    body,
  });
}

export function deleteMyCvFile(id: number) {
  return apiFetch<void>(`/postulantes/me/cv/archivos/${id}`, {
    method: 'DELETE',
  });
}

/**
 * `?descargar=1`: el enlace baja el PDF con su nombre original en vez de
 * abrirlo (ver `openPdf`).
 */
function downloadQuery(descargar: boolean) {
  return descargar ? '?descargar=1' : '';
}

export function getMyCvFileUrl(id: number, descargar = false) {
  return apiFetch<{ url: string }>(
    `/postulantes/me/cv/archivos/${id}${downloadQuery(descargar)}`,
  );
}

/** Un PDF del postulante de una postulación recibida (para la empresa). */
export function getReceivedCvFileUrl(
  applicationId: number,
  cvId: number,
  descargar = false,
) {
  return apiFetch<{ url: string }>(
    `/postulaciones/recibidas/${applicationId}/cv/${cvId}${downloadQuery(descargar)}`,
  );
}

/**
 * ¿El navegador sabe mostrar un PDF? Chrome en Android no: lo baja. Los que no
 * informan (`undefined`, navegadores viejos) siguen como siempre.
 */
export function canShowPdf() {
  return navigator.pdfViewerEnabled !== false;
}

/**
 * Abre un PDF del postulante. Si el navegador no sabe mostrarlo (el celular),
 * no abre una pestaña que quedaría en blanco: pide el enlace de descarga, que
 * baja el archivo con su nombre original, y esta pantalla queda como estaba.
 */
export async function openPdf(
  getUrl: (descargar: boolean) => Promise<{ url: string }>,
  cargando = 'Abriendo el PDF…',
) {
  if (!canShowPdf()) {
    const { url } = await getUrl(true);

    // En esta misma pestaña: el enlace es de descarga, así que la pantalla no
    // cambia y el archivo se baja.
    window.open(url, '_self');
    return;
  }

  await openSignedFile(() => getUrl(false), cargando);
}

/**
 * Abre un enlace firmado en una pestaña nueva. La pestaña se abre antes del
 * pedido para que el navegador no la bloquee (ver `useReceiptViewer`).
 */
export async function openSignedFile(
  getUrl: () => Promise<{ url: string }>,
  cargando = 'Abriendo el archivo…',
) {
  const tab = window.open('', '_blank');

  if (tab) {
    tab.opener = null;
    showLoading(tab.document, cargando);
  }

  try {
    const { url } = await getUrl();

    if (tab && !tab.closed) tab.location.replace(url);
    else window.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/**
 * El aviso de la pestaña mientras llega el enlace: centrado y legible también
 * en un celular (sin el `viewport`, el texto salía diminuto en una esquina).
 */
function showLoading(doc: Document, text: string) {
  doc.title = text;

  const viewport = doc.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  doc.head?.append(viewport);

  doc.body.style.cssText =
    'margin:0;display:flex;align-items:center;justify-content:center;' +
    'min-height:100vh;font-family:Arial,sans-serif;font-size:18px;' +
    'background:#f8fafc;color:#475569;';
  doc.body.textContent = text;
}

/**
 * Cuánto del CV del formulario está completo (4 partes de 25%). Los PDF no
 * cuentan: son opcionales y se eligen al postularse.
 */
export function cvProgress(
  cv: Pick<
    Cv,
    | 'telefono'
    | 'direccion'
    | 'fechaNacimiento'
    | 'estudios'
    | 'experiencias'
    | 'referencias'
  >,
) {
  const steps = [
    Boolean(cv.telefono && cv.direccion && cv.fechaNacimiento),
    cv.estudios.length > 0,
    cv.experiencias.length > 0,
    cv.referencias.length > 0,
  ];

  return Math.round((steps.filter(Boolean).length / steps.length) * 100);
}
