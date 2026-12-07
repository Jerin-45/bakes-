import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

export function Input({ label, hint, id, className, ...props }: InputProps) {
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
        className={cn(
          'w-full rounded-xl border border-espresso/20 bg-ivory px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20',
          className
        )}
        {...props}
      />
      {hint && <p className="text-xs text-espresso/60">{hint}</p>}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, id, className, ...props }: TextareaProps) {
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
        className={cn(
          'w-full rounded-xl border border-espresso/20 bg-ivory px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 transition focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20',
          className
        )}
        {...props}
      />
    </div>
  );
}
