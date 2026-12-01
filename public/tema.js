/*
 * Pone el modo oscuro antes de que se pinte la página, para que no se vea un
 * destello blanco al entrar. Es un archivo aparte y no un <script> dentro del
 * HTML porque la CSP de producción no deja ejecutar scripts en línea.
 *
 * Si la persona eligió un modo, se usa ese; si no, el de su sistema. Después
 * se encarga `src/stores/theme.ts`.
 */
(function () {
  var elegido = null;

  try {
    elegido = localStorage.getItem('ccisj-tema');
  } catch {
    // Sin acceso al almacenamiento (modo privado o bloqueado): se sigue al sistema.
  }

  var oscuro =
    elegido === 'oscuro' ||
    (elegido !== 'claro' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (oscuro) {
    document.documentElement.classList.add('dark');

    // La barra del navegador en el celular, del color del encabezado oscuro
    // (el mismo valor que THEME_COLORS en src/stores/theme.ts).
    var barra = document.querySelector('meta[name="theme-color"]');
    if (barra) barra.setAttribute('content', '#171e1a');
  }
})();
