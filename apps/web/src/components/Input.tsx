import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={twMerge(
            clsx(
              'w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border bg-slate-50/70 border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal transition-all hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs',
              error
                ? 'border-rose-300 bg-rose-50/50 text-rose-900 focus:ring-rose-500/20 focus:border-rose-500'
                : '',
              className
            )
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>}
        {helperText && !error && (
          <p className="mt-1 text-xs text-slate-500">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
