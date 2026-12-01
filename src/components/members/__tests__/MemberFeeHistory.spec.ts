import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MemberFeeHistory from '@/components/members/MemberFeeHistory.vue';

import type { Fee, FeePayment } from '@/types/fee.type';

function cuota(
  id: number,
  mes: string,
  vence: string,
  estado: Fee['estado'],
): Fee {
  return {
    id,
    socioId: 7,
    periodoDesde: `${mes}-01T00:00:00.000Z`,
    periodoHasta: `${mes}-28T00:00:00.000Z`,
    fechaVencimiento: `${vence}T02:59:59.999Z`,
    importeBase: 760,
    importeAjustes: 0,
    importeTotal: 760,
    estado,
    fechaCreacion: `${mes}-01T12:00:00.000Z`,
  };
}

function pago(
  id: number,
  aplicado: [cuotaId: number, importe: number][],
  anulado = false,
) {
  return {
    id,
    anulado,
    detalles: aplicado.map(([cuotaId, importeAplicado], index) => ({
      id: id * 10 + index,
      pagoId: id,
      cuotaId,
      importeAplicado,
    })),
  } as unknown as FeePayment;
}

const estados = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('tbody tr').map((row) => row.findAll('td')[3]!.text());

describe('MemberFeeHistory: cuotas con pago parcial', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('una parcial vencida se ve como tal, con lo que falta', () => {
    const wrapper = mount(MemberFeeHistory, {
      props: {
        fees: [
          cuota(1, '2026-12', '2027-01-31', 'PARCIAL'),
          cuota(2, '2026-09', '2026-10-31', 'PARCIAL'),
          cuota(3, '2026-08', '2026-09-30', 'PENDIENTE'),
          cuota(4, '2026-07', '2026-08-31', 'PAGADA'),
        ],
        payments: [
          pago(1, [
            [1, 380],
            [2, 380],
          ]),
          pago(2, [[4, 760]]),
          // Un pago anulado no cuenta.
          pago(3, [[2, 200]], true),
        ],
      },
    });

    expect(estados(wrapper)).toEqual([
      expect.stringContaining('Pago parcial · por vencer'),
      expect.stringContaining('Pago parcial · vencida'),
      'Vencida',
      'Pagada',
    ]);

    const vencida = wrapper.findAll('tbody tr')[1]!.findAll('td')[3]!;

    expect(vencida.text()).toMatch(/Faltan \$\s?380/);
    expect(vencida.find('span').classes()).toContain('text-red-700');
  });

  it('sin los pagos, dice que es parcial pero no cuánto falta', () => {
    const wrapper = mount(MemberFeeHistory, {
      props: { fees: [cuota(2, '2026-09', '2026-10-31', 'PARCIAL')] },
    });

    expect(estados(wrapper)).toEqual(['Pago parcial · vencida']);
  });
});
