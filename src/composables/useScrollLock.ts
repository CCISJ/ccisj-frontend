/**
 * Bloquea el scroll de la página mientras hay algo encima (un modal, el panel
 * de una postulación, el menú en el celular): sin esto, al llegar al final del
 * panel seguía scrolleando la página de atrás.
 *
 * Cuenta cuántos lo pidieron: con el panel abierto y un modal de confirmación
 * encima, cerrar el modal no tiene que destrabar la página mientras el panel
 * sigue abierto.
 */
let locks = 0;

/** Bloquea el scroll y devuelve la función que lo libera (una sola vez). */
export function lockScroll() {
  locks += 1;
  document.body.style.overflow = 'hidden';

  let released = false;

  return () => {
    if (released) return;
    released = true;
    locks -= 1;

    if (locks === 0) document.body.style.overflow = '';
  };
}
