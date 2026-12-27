import { type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  }[size];
  const variants = {
    primary: 'bg-blue-700 text-white hover:bg-blue-800',
    secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50',
    ghost: 'text-slate-700 hover:bg-slate-100',
    danger: 'bg-red-700 text-white hover:bg-red-800',
  }[variant];
  return <button {...props} className={`${base} ${sizes} ${variants} ${className}`} />;
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-slate-800">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs text-red-700">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-none disabled:bg-slate-100 disabled:text-slate-500 ${className}`}
    />
  );
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-none disabled:bg-slate-100 ${className}`}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-none ${className}`}
    />
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  onDismiss,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning';
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const styles = {
    info: 'bg-sky-50 border-sky-200 text-slate-800',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    error: 'bg-red-50 border-red-200 text-red-950',
    warning: 'bg-amber-50 border-amber-200 text-amber-950',
  }[tone];
  const iconClass = {
    info: 'text-sky-700',
    success: 'text-emerald-700',
    error: 'text-red-700',
    warning: 'text-amber-700',
  }[tone];
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;
  return (
    <div role="alert" className={`flex items-start gap-3 border rounded-md p-4 text-sm ${styles}`}>
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-slate-500 hover:text-slate-800 p-0.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function StatusText({ status }: { status: string }) {
  const map: Record<string, string> = {
    Active: 'text-emerald-700',
    Approved: 'text-emerald-700',
    Present: 'text-emerald-700',
    Resolved: 'text-emerald-700',
    Completed: 'text-emerald-700',
    Success: 'text-emerald-700',
    Accepted: 'text-emerald-700',
    Pending: 'text-amber-700',
    InfoRequested: 'text-amber-700',
    'In Review': 'text-amber-700',
    'In Progress': 'text-sky-700',
    'Action Taken': 'text-sky-700',
    'Follow-Up Required': 'text-amber-700',
    Open: 'text-sky-700',
    Reported: 'text-sky-700',
    'Cleared to Return': 'text-emerald-700',
    Returned: 'text-emerald-700',
    Closed: 'text-slate-600',
    Late: 'text-amber-700',
    Moderate: 'text-amber-700',
    Warning: 'text-amber-700',
    Suspended: 'text-red-700',
    Rejected: 'text-red-700',
    Revoked: 'text-red-700',
    Absent: 'text-red-700',
    High: 'text-red-700',
    Critical: 'text-red-700',
    Denied: 'text-red-700',
    Expired: 'text-slate-500',
    Archived: 'text-slate-500',
    Deactivated: 'text-slate-500',
  };
  return (
    <span className={`font-medium text-xs whitespace-nowrap ${map[status] || 'text-slate-700'}`}>
      {status === 'InfoRequested' ? 'Info Requested' : status}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="border border-dashed border-slate-300 rounded-lg p-10 text-center bg-slate-50/50">
      <p className="font-display text-base font-semibold text-slate-900 mb-1">{title}</p>
      <p className="text-sm text-slate-600 max-w-md mx-auto mb-5 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} bg-white border border-slate-200 rounded-lg max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
