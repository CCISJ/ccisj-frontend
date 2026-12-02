import { afterEach, describe, expect, it, vi } from 'vitest';

import { openPdf } from '@/services/cvService';

const URL_VER = 'https://storage.test/cvs/uuid.pdf?token=1';
const URL_BAJAR = `${URL_VER}&download=Titulo.pdf`;

// jsdom no trae `pdfViewerEnabled`: se define por test y se borra al final.
function pdfViewer(value: boolean | undefined) {
  Object.defineProperty(navigator, 'pdfViewerEnabled', {
    value,
    configurable: true,
  });
}

function fakeTab() {
  return {
    opener: window as Window | null,
    closed: false,
    document: document.implementation.createHTMLDocument(''),
    location: { replace: vi.fn() },
    close: vi.fn(),
  };
}

const getUrl = vi.fn((descargar: boolean) =>
  Promise.resolve({ url: descargar ? URL_BAJAR : URL_VER }),
);

afterEach(() => {
  vi.restoreAllMocks();
  getUrl.mockClear();
  Reflect.deleteProperty(navigator, 'pdfViewerEnabled');
});

describe('openPdf', () => {
  it('donde se puede ver un PDF, lo abre en otra pestaña sin acceso a esta', async () => {
    pdfViewer(true);
    const tab = fakeTab();
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as never);

    await openPdf(getUrl, 'Abriendo el certificado…');

    expect(open).toHaveBeenCalledWith('', '_blank');
    // El PDF lo subió el postulante (reverse tabnabbing).
    expect(tab.opener).toBeNull();
    // Mientras llega el enlace la pestaña dice qué se abre, no "CV".
    expect(tab.document.title).toBe('Abriendo el certificado…');
    expect(tab.document.body.textContent).toBe('Abriendo el certificado…');
    expect(getUrl).toHaveBeenCalledWith(false);
    expect(tab.location.replace).toHaveBeenCalledWith(URL_VER);
  });

  it('en un celular que no muestra PDF, lo baja con su nombre sin abrir una pestaña en blanco', async () => {
    pdfViewer(false);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    await openPdf(getUrl);

    expect(getUrl).toHaveBeenCalledWith(true);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(URL_BAJAR, '_self');
  });

  it('si el navegador no dice si muestra PDF, sigue como siempre', async () => {
    pdfViewer(undefined);
    const tab = fakeTab();
    vi.spyOn(window, 'open').mockReturnValue(tab as never);

    await openPdf(getUrl);

    expect(getUrl).toHaveBeenCalledWith(false);
    expect(tab.location.replace).toHaveBeenCalledWith(URL_VER);
  });

  it('si el enlace falla, cierra la pestaña y deja el error a la pantalla', async () => {
    pdfViewer(true);
    const tab = fakeTab();
    vi.spyOn(window, 'open').mockReturnValue(tab as never);

    await expect(
      openPdf(() => Promise.reject(new Error('CV no encontrado'))),
    ).rejects.toThrow('CV no encontrado');

    expect(tab.close).toHaveBeenCalled();
  });
});
