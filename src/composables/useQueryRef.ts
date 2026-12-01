import { type Ref, ref, watch } from 'vue';

import { type LocationQuery, useRoute, useRouter } from 'vue-router';

/**
 * Un filtro de una lista guardado en la URL (`?buscar=…&pagina=2`). Así, al
 * abrir un socio o una oferta y volver, la búsqueda y la página siguen ahí,
 * y el enlace se puede pasar o abrir en otra pestaña.
 *
 * El valor por defecto no se escribe en la URL: la lista sin filtros tiene
 * la dirección limpia de siempre. Un valor de la URL que no se entiende (una
 * página "abc") vuelve al valor por defecto.
 *
 * Para un valor de una lista cerrada (un estado, una modalidad) se pasa
 * `parse`, que descarta lo que no está en la lista.
 */
export function useQueryRef<T extends string | number>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | undefined,
): Ref<T>;
export function useQueryRef(key: string, fallback: string): Ref<string>;
export function useQueryRef(key: string, fallback: number): Ref<number>;
export function useQueryRef(key: string, fallback: boolean): Ref<boolean>;
export function useQueryRef<T extends string | number | boolean>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | undefined = defaultParser(fallback),
): Ref<T> {
  const route = useRoute();
  const router = useRouter();

  const read = (raw: unknown) =>
    typeof raw === 'string' ? (parse(raw) ?? fallback) : fallback;

  const value = ref(read(route.query[key])) as Ref<T>;

  watch(value, (current) => {
    schedule(router, key, current === fallback ? undefined : String(current));
  });

  // Y al revés: si la URL cambia sin desmontar la pantalla (tocar "Socios" en
  // el menú estando en Socios la deja sin filtros, o el botón Atrás), el
  // filtro la sigue. Cuando el cambio lo hizo este mismo filtro, el valor ya
  // coincide y no pasa nada.
  watch(
    () => route.query[key],
    (raw) => {
      const next = read(raw);

      if (next !== value.value) value.value = next;
    },
  );

  return value;
}

function defaultParser<T extends string | number | boolean>(fallback: T) {
  return (raw: string): T | undefined => {
    if (typeof fallback === 'number') {
      const number = Number(raw);

      return (Number.isInteger(number) && number > 0 ? number : undefined) as
        T | undefined;
    }

    if (typeof fallback === 'boolean') {
      return (raw === 'true' ? true : raw === 'false' ? false : undefined) as
        T | undefined;
    }

    return raw as T;
  };
}

/*
 * Varios filtros cambian a la vez (elegir un filtro vuelve a la página 1).
 * Si cada uno hiciera su `router.replace`, el segundo partiría de la URL
 * vieja y pisaría al primero: se juntan y se escriben una sola vez.
 */
let pending: Record<string, string | undefined> | null = null;

function schedule(
  router: ReturnType<typeof useRouter>,
  key: string,
  value: string | undefined,
) {
  if (!pending) {
    pending = {};

    queueMicrotask(() => {
      const next: LocationQuery = { ...router.currentRoute.value.query };

      for (const [name, current] of Object.entries(pending ?? {})) {
        if (current === undefined) delete next[name];
        else next[name] = current;
      }

      pending = null;
      void router.replace({ query: next });
    });
  }

  pending[key] = value;
}
