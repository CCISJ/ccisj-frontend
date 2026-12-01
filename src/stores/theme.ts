import { defineStore } from 'pinia';

export type Theme = 'claro' | 'oscuro';

/** La misma clave que lee `public/tema.js` antes de pintar. */
export const THEME_KEY = 'ccisj-tema';

/**
 * Color de la barra del navegador en el celular: el fondo del encabezado
 * (`--color-white` en cada modo, ver assets/main.css). `public/tema.js` usa
 * el mismo valor oscuro al entrar.
 */
export const THEME_COLORS: Record<Theme, string> = {
  claro: '#ffffff',
  oscuro: '#171e1a',
};

function readChoice(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'claro' || value === 'oscuro' ? value : null;
  } catch {
    return null;
  }
}

// `matchMedia` falta en algunos entornos (jsdom en los tests): ahí, claro.
function darkQuery() {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
}

function systemPrefersDark() {
  return darkQuery()?.matches ?? false;
}

/**
 * Modo claro u oscuro. Mientras la persona no elija, sigue al sistema (y
 * cambia si el sistema cambia); cuando elige con el botón, queda guardado en
 * este navegador. Solo se cambia una clase en `<html>`: los colores los
 * resuelve `assets/main.css`.
 */
export const useThemeStore = defineStore('theme', {
  state: () => ({
    choice: readChoice(),
    systemDark: systemPrefersDark(),
  }),

  getters: {
    theme: (state): Theme =>
      state.choice ?? (state.systemDark ? 'oscuro' : 'claro'),
  },

  actions: {
    /** Se llama una vez al arrancar la app. */
    init() {
      this.apply();

      darkQuery()?.addEventListener('change', (event) => {
        this.systemDark = event.matches;
        this.apply();
      });
    },

    toggle() {
      this.choice = this.theme === 'oscuro' ? 'claro' : 'oscuro';

      try {
        localStorage.setItem(THEME_KEY, this.choice);
      } catch {
        // Sin almacenamiento: el cambio vale hasta recargar.
      }

      this.apply();
    },

    apply() {
      const html = document.documentElement;

      // Sin esto, cada botón con `transition` cambia de color a su ritmo y el
      // cambio de modo se ve escalonado. Se apagan las transiciones mientras
      // se cambia la clase y se vuelven a prender en el cuadro siguiente.
      html.classList.add('cambiando-tema');
      html.classList.toggle('dark', this.theme === 'oscuro');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', THEME_COLORS[this.theme]);
      html.getBoundingClientRect(); // fuerza a aplicar los estilos ya
      requestAnimationFrame(() => html.classList.remove('cambiando-tema'));
    },
  },
});
