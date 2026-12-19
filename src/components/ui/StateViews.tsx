import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="divide-y divide-[#F0E8D0] rounded-2xl bg-white dark:divide-[#3A2F1C] dark:bg-[#261F12]" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, idx) => (
      <div key={idx} className="flex items-center gap-3.5 px-4 py-3.5 animate-pulse">
        <div className="h-12 w-12 shrink-0 rounded-full bg-[#F0E8D0] dark:bg-[#3A2F1C]" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/5 rounded bg-[#F0E8D0] dark:bg-[#3A2F1C]" />
          <div className="h-3.5 w-3/4 rounded bg-[#FFFBF0] dark:bg-[#3A2F1C]/70" />
        </div>
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="rounded-2xl bg-white px-6 py-12 text-center dark:bg-[#261F12]">
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFBF0] text-[#4A3300] dark:bg-[#3A2F1C] dark:text-[#FFC107]">
      {icon}
    </div>
    <h3 className="mt-4 text-lg font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-md text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">{description}</p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{
  message: string;
  onDismiss?: () => void;
}> = ({ message, onDismiss }) => (
  <div
    role="alert"
    className="flex items-start justify-between gap-3 rounded-2xl border border-[#EA0038]/25 bg-[#EA0038]/5 px-4 py-3 text-[15px] text-[#EA0038]"
  >
    <div className="flex items-start gap-2.5">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="rounded-full p-1 hover:bg-[#EA0038]/10"
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

export const DemoModeBanner: React.FC = () => {
  const { mode } = useApp();
  if (mode !== 'demo') return null;

  return (
    <div className="border-b border-[#F5A623]/30 bg-[#FFF8E6] px-4 py-2 text-sm text-[#7A5200] dark:bg-[#2B2415] dark:text-[#F5A623]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          Sample mode — changes stay saved in this browser.
        </p>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A0F]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-[#261F12]">
        <h3 id="confirm-dialog-title" className="text-lg font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
          {title}
        </h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
          {description}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-full px-5 py-2 text-[15px] font-medium text-[#4A3300] transition-colors hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] rounded-full px-5 py-2 text-[15px] font-semibold text-white transition-colors ${
              danger ? 'bg-[#EA0038] hover:bg-[#c80030]' : 'bg-[#FFC107] text-[#3B2A00] hover:bg-[#E59F00]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 lg:bottom-5"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#FFC107]" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-[#EA0038]" />
          ) : toast.tone === 'warning' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-[#F5A623]" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-[#4A3300]" />
          );

        return (
          <div
            key={toast.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#F0E8D0] bg-white px-4 py-3 text-[15px] text-[#1F1A0F] shadow-lg dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
          >
            <div className="flex items-center gap-2.5">
              {icon}
              <span>{toast.title}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Close notification"
              className="rounded-full p-1 text-[#6F6A5C] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
