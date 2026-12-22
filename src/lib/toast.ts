import { create } from 'zustand';

export const useToasts = create<{ items: { id: number; text: string }[] }>(() => ({ items: [] }));
let next = 0;

export function toast(text: string) {
  const id = ++next;
  useToasts.setState((s) => ({ items: [...s.items.filter((t) => t.text !== text).slice(-2), { id, text }] }));
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), 4000);
}
