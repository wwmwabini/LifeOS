import React from 'react';
import { AlertCircle } from 'lucide-react';

const FIELD =
  'w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600';

export const fieldClass = FIELD;

export const Field: React.FC<{
  label: string;
  help?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ label, help, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
      {label}
    </span>
    {children}
    {help && (
      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
        {help}
      </span>
    )}
  </label>
);

export const Check: React.FC<{
  label: string;
  help?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, help, checked, onChange }) => (
  <label className="flex items-start gap-3 cursor-pointer py-1">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-4 h-4 accent-indigo-700 shrink-0"
    />
    <span>
      <span className="block text-sm text-slate-800 dark:text-slate-200">{label}</span>
      {help && (
        <span className="block text-xs text-slate-500 dark:text-slate-400">{help}</span>
      )}
    </span>
  </label>
);

export const ErrorNote: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-start gap-2"
    >
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span className="break-words min-w-0">{message}</span>
    </div>
  ) : null;

export const Empty: React.FC<{ title: string; children?: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</div>
    {children && (
      <div className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto space-y-3">
        {children}
      </div>
    )}
  </div>
);
