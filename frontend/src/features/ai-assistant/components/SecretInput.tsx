import React from 'react';
import { fieldClass } from './ui';

interface SecretInputProps {
  /** Hint for the stored secret, e.g. "…1234"; blank when none is stored. */
  hint: string;
  /** null = leave the stored secret alone, '' = remove it. */
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder: string;
}

export const SecretInput: React.FC<SecretInputProps> = ({
  hint,
  value,
  onChange,
  placeholder,
}) => (
  <div className="flex items-center gap-2">
    <input
      type="password"
      autoComplete="new-password"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      placeholder={
        value === '' ? 'Will be removed when you save' : hint ? `Saved (${hint})` : placeholder
      }
      className={`${fieldClass} font-mono-tabular`}
    />
    {hint && (
      <button
        type="button"
        onClick={() => onChange(value === '' ? null : '')}
        className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 px-2 py-2 shrink-0"
      >
        {value === '' ? 'Keep' : 'Remove'}
      </button>
    )}
  </div>
);
