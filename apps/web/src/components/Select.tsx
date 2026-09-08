import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-bold text-stone-700 mb-1.5">
            {label}
          </label>
        )}
        <select
          ref={ref}
          className={twMerge(
            clsx(
              'w-full h-10 box-border px-3.5 py-2 text-xs sm:text-sm rounded-none border bg-stone-50/70 border-stone-200 text-stone-900 font-medium transition-all hover:bg-stone-50 hover:border-stone-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 shadow-xs',
              error
                ? 'border-rose-300 bg-rose-50/50 text-rose-900 focus:ring-rose-500/20 focus:border-rose-500'
                : '',
              className
            )
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-white text-stone-900 py-1">
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
