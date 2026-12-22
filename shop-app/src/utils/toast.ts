export type ToastKind = 'info' | 'success' | 'error';

export type ToastPayload = {
  id: number;
  title: string;
  message?: string;
  kind: ToastKind;
};

type Listener = (payload: ToastPayload) => void;

const listeners = new Set<Listener>();
let nextId = 1;

/** Hiển thị một thông báo ngắn, không chặn thao tác của người dùng. */
export function showToast(title: string, message?: string, kind: ToastKind = 'info') {
  const payload: ToastPayload = { id: nextId++, title, message, kind };
  listeners.forEach((listener) => listener(payload));
}

export function subscribeToast(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
