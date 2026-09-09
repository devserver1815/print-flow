import React from 'react';
import { NepaliDatePicker } from 'nepali-datepicker-reactjs';
import 'nepali-datepicker-reactjs/dist/index.css';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface NepaliDatePickerInputProps {
  label?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  options?: {
    closeOnSelect?: boolean;
    calenderLocale?: 'en' | 'ne';
    valueLocale?: 'en' | 'ne';
  };
}

export const NepaliDatePickerInput: React.FC<NepaliDatePickerInputProps> = ({
  label,
  value = '',
  onChange,
  error,
  helperText,
  required,
  className,
  inputClassName,
  options,
}) => {
  const mergedOptions = {
    closeOnSelect: true,
    calenderLocale: 'ne' as const,
    valueLocale: 'en' as const,
    ...options,
  };

  const defaultInputClass = twMerge(
    clsx(
      'w-full h-10 box-border px-3.5 py-2 text-xs sm:text-sm rounded-none border bg-stone-50/70 border-stone-200 text-stone-900 font-medium placeholder:text-stone-400 placeholder:font-normal transition-all hover:bg-stone-50 hover:border-stone-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 shadow-xs cursor-pointer',
      error ? 'border-rose-300 bg-rose-50/50 text-rose-900 focus:ring-rose-500/20 focus:border-rose-500' : '',
      inputClassName
    )
  );

  return (
    <div className={twMerge('w-full', className)}>
      {label && (
        <label className="block text-xs font-bold text-stone-700 mb-1.5">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative">
        <NepaliDatePicker
          value={value}
          onChange={(val: string) => onChange(val || '')}
          options={mergedOptions}
          inputClassName={defaultInputClass}
          className="w-full"
        />
      </div>

      {error && <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>}
      {helperText && !error && <p className="mt-1 text-xs text-stone-500">{helperText}</p>}
    </div>
  );
};
