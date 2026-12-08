import { readonly, ref } from 'vue';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
};

const pending = ref<ConfirmOptions | null>(null);

let resolver: ((confirmed: boolean) => void) | null = null;

export const confirmation = readonly(pending);

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (resolver) {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    resolver = resolve;
    pending.value = options;
  });
}

export function resolveConfirmation(confirmed: boolean) {
  const resolve = resolver;

  resolver = null;
  pending.value = null;

  resolve?.(confirmed);
}
