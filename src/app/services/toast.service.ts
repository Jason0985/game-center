import { Injectable, inject, signal } from '@angular/core';
import { FeedbackService } from './feedback.service';
import { NotificationTone } from '../features/notifications/notification-types';

export interface Toast {
  id: number;
  // Toasts mit gleichem key ersetzen sich (z. B. gebündelte Live-Benachrichtigungen)
  key?: string;
  tone: NotificationTone;
  icon: string;
  title: string;
  message?: string;
  // Route, die beim Antippen geöffnet wird
  link?: string;
  // Knopf im Toast, z. B. Rückgängig; schließt den Toast danach
  action?: { label: string; run: () => void };
}

export type ToastInput = Omit<Toast, 'id'>;

const DEFAULT_DURATION_MS = 4000;
const MAX_VISIBLE = 3;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly feedback = inject(FeedbackService);
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  show(input: ToastInput, durationMs = DEFAULT_DURATION_MS): number {
    const replaced = input.key ? this.toasts().find((toast) => toast.key === input.key) : undefined;
    if (replaced) {
      this.dismiss(replaced.id);
    }

    const toast: Toast = { ...input, id: this.nextId++ };
    this.toasts.update((toasts) => [toast, ...toasts].slice(0, MAX_VISIBLE));
    this.timers.set(
      toast.id,
      setTimeout(() => this.dismiss(toast.id), durationMs),
    );
    return toast.id;
  }

  // Erfolg und Fehler spürt man auch (Doppel-Tick bzw. kräftiger Impuls)
  success(title: string, message?: string): number {
    this.feedback.haptic('success');
    return this.show({ tone: 'success', icon: 'check_circle', title, message });
  }

  // Fehler bleiben etwas länger stehen
  error(message: string, title = 'Das hat nicht geklappt'): number {
    this.feedback.haptic('warning');
    return this.show({ tone: 'error', icon: 'error', title, message }, 6000);
  }

  runAction(toast: Toast): void {
    this.dismiss(toast.id);
    toast.action?.run();
  }

  isVisible(key: string): boolean {
    return this.toasts().some((toast) => toast.key === key);
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
