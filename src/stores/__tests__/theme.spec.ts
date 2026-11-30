import { createPinia, setActivePinia } from 'pinia';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THEME_KEY, useThemeStore } from '@/stores/theme';

/** Simula la preferencia del sistema y permite cambiarla después. */
function mockSystem(dark: boolean) {
  const listeners: ((event: { matches: boolean }) => void)[] = [];

  vi.stubGlobal('matchMedia', () => ({
    matches: dark,
    addEventListener: (_: string, fn: (event: { matches: boolean }) => void) =>
      listeners.push(fn),
  }));

  return (matches: boolean) => listeners.forEach((fn) => fn({ matches }));
}

const html = () => document.documentElement.classList;

describe('modo oscuro', () => {
  beforeEach(() => {
    localStorage.clear();
    html().remove('dark');
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sin elección, sigue al sistema y cambia si el sistema cambia', () => {
    const changeSystem = mockSystem(true);
    const theme = useThemeStore();

    theme.init();
    expect(theme.theme).toBe('oscuro');
    expect(html().contains('dark')).toBe(true);

    changeSystem(false);
    expect(html().contains('dark')).toBe(false);
  });

  it('el botón cambia de modo, lo guarda y ya no sigue al sistema', () => {
    const changeSystem = mockSystem(false);
    const theme = useThemeStore();
    theme.init();

    theme.toggle();

    expect(theme.theme).toBe('oscuro');
    expect(html().contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe('oscuro');

    changeSystem(false);
    expect(html().contains('dark')).toBe(true);
  });

  it('respeta lo que eligió antes en este navegador', () => {
    localStorage.setItem(THEME_KEY, 'claro');
    mockSystem(true);

    const theme = useThemeStore();
    theme.init();

    expect(theme.theme).toBe('claro');
    expect(html().contains('dark')).toBe(false);
  });

  it('sin matchMedia (navegador viejo) arranca en claro', () => {
    vi.stubGlobal('matchMedia', undefined);

    const theme = useThemeStore();
    theme.init();

    expect(theme.theme).toBe('claro');
  });
});
