import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Fuse from 'fuse.js';
import { api, Customer, Employee } from '../services/api';
import { User, Building2, Sparkles } from 'lucide-react';

export interface SuggestionItem {
  id: string;
  name: string;
  displayLabel: string;
  subLabel?: string;
  nameEnglish?: string;
  code?: string;
  phone?: string;
  type: 'employee' | 'customer';
  badgeText: string;
}

export interface FuzzySuggestionInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  customers?: Customer[];
  employees?: Employee[];
  filterType?: 'all' | 'employees' | 'customers';
  disabled?: boolean;
  autoFocus?: boolean;
}

export const FuzzySuggestionInput: React.FC<FuzzySuggestionInputProps> = ({
  value,
  onChange,
  placeholder = 'नाम लेख्नुहोस्',
  className = '',
  inputClassName = '',
  customers: propCustomers,
  employees: propEmployees,
  filterType = 'all',
  disabled = false,
  autoFocus = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fallback query for employees if not passed as prop
  const { data: fetchedEmployees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => api.getEmployees(),
    enabled: !propEmployees,
  });

  // Fallback query for customers if not passed as prop
  const { data: fetchedCustomers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
    enabled: !propCustomers,
  });

  const employees = propEmployees || fetchedEmployees;
  const customers = propCustomers || fetchedCustomers;

  // Build unified suggestions list
  const suggestionList: SuggestionItem[] = useMemo(() => {
    const list: SuggestionItem[] = [];

    // 1. Employees
    if (filterType === 'all' || filterType === 'employees') {
      employees.forEach((emp) => {
        if (emp.isActive !== false && emp.nameNepali) {
          list.push({
            id: `emp-${emp.id}`,
            name: emp.nameNepali,
            displayLabel: emp.nameNepali,
            nameEnglish: emp.username || '',
            code: emp.employeeCode || '',
            phone: emp.phone || '',
            subLabel: [
              emp.designationNepali,
              emp.department?.nameNepali,
              emp.employeeCode,
            ]
              .filter(Boolean)
              .join(' · '),
            type: 'employee',
            badgeText: 'कर्मचारी',
          });
        }
      });
    }

    // 2. Customers (Contact Person & Company Name)
    if (filterType === 'all' || filterType === 'customers') {
      customers.forEach((cust) => {
        if (cust.contactPerson && cust.contactPerson.trim()) {
          list.push({
            id: `cust-contact-${cust.id}`,
            name: cust.contactPerson.trim(),
            displayLabel: cust.contactPerson.trim(),
            nameEnglish: '',
            phone: cust.mobile || '',
            subLabel: [
              cust.companyName ? `कम्पनी: ${cust.companyName}` : '',
              cust.mobile ? `फोन: ${cust.mobile}` : '',
            ]
              .filter(Boolean)
              .join(' · '),
            type: 'customer',
            badgeText: 'सम्पर्क व्यक्ति',
          });
        }
        if (
          cust.companyName &&
          cust.companyName.trim() &&
          cust.companyName.trim() !== cust.contactPerson?.trim()
        ) {
          list.push({
            id: `cust-company-${cust.id}`,
            name: cust.companyName.trim(),
            displayLabel: cust.companyName.trim(),
            nameEnglish: '',
            phone: cust.mobile || '',
            subLabel: [
              cust.contactPerson ? `सम्पर्क: ${cust.contactPerson}` : '',
              cust.mobile ? `फोन: ${cust.mobile}` : '',
            ]
              .filter(Boolean)
              .join(' · '),
            type: 'customer',
            badgeText: 'ग्राहक कम्पनी',
          });
        }
      });
    }

    return list;
  }, [employees, customers, filterType]);

  // Fuzzy search index via Fuse.js
  const fuse = useMemo(() => {
    return new Fuse(suggestionList, {
      keys: [
        { name: 'name', weight: 0.4 },
        { name: 'displayLabel', weight: 0.3 },
        { name: 'nameEnglish', weight: 0.3 },
        { name: 'subLabel', weight: 0.2 },
        { name: 'code', weight: 0.2 },
        { name: 'phone', weight: 0.2 },
      ],
      threshold: 0.4,
      ignoreLocation: true,
      minMatchCharLength: 1,
    });
  }, [suggestionList]);

  // Compute fuzzy + substring results
  const filteredSuggestions = useMemo(() => {
    const q = (value || '').trim();
    if (!q) {
      return suggestionList.slice(0, 8);
    }
    const fuseMatches = fuse.search(q).map((r) => r.item);
    const qLower = q.toLowerCase();
    const substringMatches = suggestionList.filter(
      (item) =>
        item.name.toLowerCase().includes(qLower) ||
        item.displayLabel.toLowerCase().includes(qLower) ||
        (item.nameEnglish && item.nameEnglish.toLowerCase().includes(qLower)) ||
        (item.subLabel && item.subLabel.toLowerCase().includes(qLower)) ||
        (item.phone && item.phone.includes(q))
    );

    const combined: SuggestionItem[] = [];
    const seen = new Set<string>();
    for (const item of [...fuseMatches, ...substringMatches]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined.slice(0, 8);
  }, [value, fuse, suggestionList]);

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (selectedName: string) => {
    onChange(selectedName);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (!isOpen) setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        autoComplete="off"
        className={
          inputClassName ||
          'w-full border-0 bg-transparent p-0 text-xs font-semibold text-stone-900 focus:outline-none placeholder:text-stone-300'
        }
      />

      {/* Suggestion Dropdown */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-full min-w-[280px] max-w-[380px] bg-white border border-stone-400 shadow-xl z-50 rounded-none overflow-hidden animate-in fade-in-50 duration-100">
          {/* Header */}
          <div className="px-2.5 py-1.5 bg-stone-100 border-b border-stone-200 flex items-center justify-between text-[10px] text-stone-600 font-bold">
            <span className="inline-flex items-center gap-1">
              <Sparkles size={11} className="text-amber-600" />
              परामर्श (सुझाव)
            </span>
            <span className="text-[9px] font-medium text-stone-500">
              फजी खोज सक्रिय
            </span>
          </div>

          {/* Suggestions List */}
          <div className="max-h-56 overflow-y-auto divide-y divide-stone-100">
            {filteredSuggestions.length > 0 ? (
              filteredSuggestions.map((item) => (
                <div
                  key={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault(); // Prevents input blur before click registers
                    handleSelect(item.name);
                  }}
                  className="px-2.5 py-2 hover:bg-amber-50/80 cursor-pointer flex items-start justify-between gap-2 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {item.type === 'employee' ? (
                        <User size={12} className="text-emerald-700 shrink-0" />
                      ) : (
                        <Building2 size={12} className="text-sky-700 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-stone-900 group-hover:text-amber-950 truncate">
                        {item.displayLabel}
                      </span>
                    </div>
                    {item.subLabel && (
                      <p className="text-[10px] text-stone-500 truncate mt-0.5 pl-4">
                        {item.subLabel}
                      </p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 px-1.5 py-0.5 text-[9px] font-bold border rounded-none ${
                      item.type === 'employee'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-sky-50 text-sky-800 border-sky-300'
                    }`}
                  >
                    {item.badgeText}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-3 text-center text-[11px] text-stone-400 italic">
                कुनै परामर्श भेटिएन (आफ्नो नाम लेख्न सक्नुहुन्छ)
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="px-2.5 py-1 bg-stone-50 border-t border-stone-200 text-[9px] text-stone-400">
            क्लिक गरी छनोट गर्नुहोस् वा सोझै लेख्नुहोस्
          </div>
        </div>
      )}
    </div>
  );
};
