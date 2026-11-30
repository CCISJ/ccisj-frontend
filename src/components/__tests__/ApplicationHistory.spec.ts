import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ApplicationHistory from '@/components/ApplicationHistory.vue';

const HISTORIAL = [
  { estado: 'ENVIADA' as const, fecha: '2026-11-02T13:05:00.000Z' },
  { estado: 'EN_REVISION' as const, fecha: '2026-11-03T15:30:00.000Z' },
  { estado: 'SELECCIONADO' as const, fecha: '2026-11-05T12:00:00.000Z' },
];

describe('ApplicationHistory (RF-39)', () => {
  it('lista los estados en orden, con fecha y hora de Uruguay', () => {
    const wrapper = mount(ApplicationHistory, {
      props: { historial: HISTORIAL },
    });

    const items = wrapper.findAll('li').map((li) => li.text());

    expect(items).toHaveLength(3);
    // La empresa ve "Nueva" para ENVIADA.
    expect(items[0]).toContain('Nueva');
    expect(items[0]).toContain('02/11/2026');
    // 13:05 UTC son las 10:05 en Uruguay.
    expect(items[0]).toContain('10:05');
    expect(items[2]).toContain('Seleccionado');
  });

  it('el postulante ve sus propios nombres y el último resaltado', () => {
    const wrapper = mount(ApplicationHistory, {
      props: { historial: HISTORIAL, applicant: true },
    });

    const items = wrapper.findAll('li');

    expect(items[0]!.text()).toContain('Enviada');
    expect(items[2]!.find('.font-semibold').text()).toBe('Seleccionado');
    expect(items[0]!.find('.font-semibold').exists()).toBe(false);
  });
});
