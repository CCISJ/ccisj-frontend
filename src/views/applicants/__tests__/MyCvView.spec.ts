import { createPinia, setActivePinia } from 'pinia';

import MyCvView from '@/views/applicants/MyCvView.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getMyCv, saveMyCv, uploadMyCvFiles } from '@/services/cvService';

import type { Cv } from '@/types/cv.type';

vi.mock('@/services/cvService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/cvService')>()),
  getMyCv: vi.fn(),
  saveMyCv: vi.fn(),
  uploadMyCvFiles: vi.fn(),
}));

const CV: Cv = {
  id: 1,
  nombre: 'Juan',
  apellido: 'Pérez',
  telefono: null,
  direccion: null,
  fechaNacimiento: null,
  otros: null,
  usuario: { email: 'juan@ccisj.uy' },
  estudios: [
    {
      id: 1,
      tipo: 'CURRICULAR',
      institucion: 'Liceo N°1',
      titulo: 'Bachillerato',
      fechaInicio: '2011-03-01T00:00:00.000Z',
      fechaFin: '2016-12-01T00:00:00.000Z',
      enCurso: false,
      descripcion: null,
    },
  ],
  experiencias: [
    {
      id: 2,
      empresa: 'Supermercado',
      cargo: 'Cajero',
      fechaInicio: '2020-02-01T00:00:00.000Z',
      fechaFin: null,
      actual: true,
      tareas: null,
    },
  ],
  referencias: [],
  categorias: [],
  cvs: [],
  visibleParaEmpresas: false,
};

async function mountCv() {
  setActivePinia(createPinia());

  // El enlace a Mi perfil no necesita un router de verdad.
  const wrapper = mount(MyCvView, {
    global: { stubs: { RouterLink: true } },
  });
  await flushPromises();

  return wrapper;
}

describe('Mi CV: lo cargado se ve resumido', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMyCv).mockResolvedValue(structuredClone(CV));
  });

  it('cada estudio y experiencia es una línea, sin los campos a la vista', async () => {
    const wrapper = await mountCv();

    expect(wrapper.text()).toContain('Bachillerato');
    expect(wrapper.text()).toContain('Liceo N°1 · 2011 – 2016');
    expect(wrapper.text()).toContain('Supermercado · 2020 – hoy');
    expect(wrapper.find('#estudio-0-institucion').exists()).toBe(false);
  });

  it('Editar abre los campos con lo guardado, y Listo los vuelve a cerrar', async () => {
    const wrapper = await mountCv();

    await wrapper.get('[aria-label="Editar Bachillerato"]').trigger('click');

    const institucion = wrapper.get('#estudio-0-institucion');
    expect((institucion.element as HTMLInputElement).value).toBe('Liceo N°1');

    await institucion.setValue('Liceo N°2');
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Listo')!
      .trigger('click');

    expect(wrapper.find('#estudio-0-institucion').exists()).toBe(false);
    expect(wrapper.text()).toContain('Liceo N°2 · 2011 – 2016');
  });

  it('lo que se agrega viene abierto para completarlo', async () => {
    const wrapper = await mountCv();

    const agregar = wrapper
      .findAll('button')
      .filter((button) => button.text().includes('Agregar'));

    // El segundo "Agregar" es el de estudios no curriculares.
    await agregar[1]!.trigger('click');

    expect(wrapper.find('#estudio-1-institucion').exists()).toBe(true);
  });

  it('al guardar, todo vuelve a verse resumido', async () => {
    vi.mocked(saveMyCv).mockResolvedValue(structuredClone(CV));
    const wrapper = await mountCv();

    await wrapper.get('[aria-label="Editar Cajero"]').trigger('click');
    expect(wrapper.find('#experiencia-0-empresa').exists()).toBe(true);

    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('Guardar CV'))!
      .trigger('click');
    await flushPromises();

    expect(saveMyCv).toHaveBeenCalled();
    expect(wrapper.find('#experiencia-0-empresa').exists()).toBe(false);
  });

  it('muestra CV y certificados por separado y sube cada uno con su tipo (RF-17)', async () => {
    vi.mocked(getMyCv).mockResolvedValue({
      ...structuredClone(CV),
      cvs: [
        {
          id: 10,
          nombreArchivo: 'cv-ventas.pdf',
          descripcion: null,
          fechaActualizacion: '2026-11-01T00:00:00.000Z',
          tipo: 'CV',
        },
        {
          id: 11,
          nombreArchivo: 'curso-excel.pdf',
          descripcion: null,
          fechaActualizacion: '2026-11-02T00:00:00.000Z',
          tipo: 'CERTIFICADO',
        },
      ],
    });
    vi.mocked(uploadMyCvFiles).mockResolvedValue([]);

    const wrapper = await mountCv();

    const cvSection = wrapper.get('[aria-labelledby="cv-archivos-titulo"]');
    const certSection = wrapper.get(
      '[aria-labelledby="cv-certificados-titulo"]',
    );

    expect(cvSection.text()).toContain('cv-ventas.pdf');
    expect(cvSection.text()).not.toContain('curso-excel.pdf');
    expect(certSection.text()).toContain('curso-excel.pdf');

    // "Subir certificado" y elegir un PDF lo manda como certificado.
    await wrapper.get('[data-test="subir-CERTIFICADO"]').trigger('click');

    const pdf = new File(['%PDF-1.4'], 'titulo.pdf', {
      type: 'application/pdf',
    });
    const input = wrapper.get('#cv-archivos-input');
    Object.defineProperty(input.element, 'files', { value: [pdf] });
    await input.trigger('change');
    await flushPromises();

    expect(uploadMyCvFiles).toHaveBeenCalledWith([pdf], 'CERTIFICADO');
  });
});
