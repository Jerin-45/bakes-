import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@shared/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
}

export function Input({ label, hint, error, id, className, ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium tracking-wide text-espresso">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          'w-full rounded-xl border bg-ivory px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 transition focus:outline-none focus:ring-2',
          error
            ? 'border-caramel focus:border-caramel focus:ring-caramel/30'
            : 'border-espresso/20 focus:border-caramel focus:ring-caramel/20',
          className
        )}
        {...props}
      />
      {error ? (
        <p role="alert" className="text-xs font-medium text-caramel">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-espresso/60">{hint}</p>
      )}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | null;
}

export function Textarea({ label, error, id, className, ...props }: TextareaProps) {
  const fieldId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-medium tracking-wide text-espresso">
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={cn(
          'w-full rounded-xl border bg-ivory px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 transition focus:outline-none focus:ring-2',
          error
            ? 'border-caramel focus:border-caramel focus:ring-caramel/30'
            : 'border-espresso/20 focus:border-caramel focus:ring-caramel/20',
          className
        )}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-caramel">
          {error}
        </p>
      )}
    </div>
  );
}
