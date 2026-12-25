import { useEffect } from 'react';
import { create } from 'zustand';

export type ToastKind = 'info' | 'error';
export const useToasts = create<{ items: { id: number; text: string; kind: ToastKind }[] }>(() => ({ items: [] }));
let next = 0;

export const dismiss = (id: number) => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));

export function toast(text: string, kind: ToastKind = 'info') {
  const id = ++next;
  useToasts.setState((s) => ({ items: [...s.items.filter((t) => t.text !== text).slice(-2), { id, text, kind }] }));
  // Something that went wrong takes longer to read.
  setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
}

/** Also raises a toast whenever a screen starts showing an error. */
export function useErrorToast(text: string | null | undefined) {
  useEffect(() => {
    if (text) toast(text, 'error');
  }, [text]);
}
