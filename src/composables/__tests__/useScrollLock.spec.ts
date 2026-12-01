import { lockScroll } from '@/composables/useScrollLock';
import { afterEach, describe, expect, it } from 'vitest';

describe('lockScroll', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('bloquea el scroll de la página y lo libera', () => {
    const release = lockScroll();
    expect(document.body.style.overflow).toBe('hidden');

    release();
    expect(document.body.style.overflow).toBe('');
  });

  it('con el panel abierto, cerrar el modal de encima no destraba la página', () => {
    const panel = lockScroll();
    const modal = lockScroll();

    modal();
    expect(document.body.style.overflow).toBe('hidden');

    panel();
    expect(document.body.style.overflow).toBe('');
  });

  it('liberar dos veces no descuenta de más', () => {
    const panel = lockScroll();
    const modal = lockScroll();

    modal();
    modal();
    expect(document.body.style.overflow).toBe('hidden');

    panel();
  });
});
