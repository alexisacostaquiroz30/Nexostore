import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 max-w-sm">
      <div
        role="status"
        className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-medium bg-white ${
          toast.type === 'success'
            ? 'border-emerald-200 text-zinc-950'
            : 'border-red-200 text-red-800'
        }`}
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
        )}
        <span className="leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className="ml-1 text-zinc-400 hover:text-zinc-700 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
