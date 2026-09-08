import React from 'react';
import { Search } from 'lucide-react';

export function TableToolbar({ search, setSearch, placeholder, filters, action, count }: { search?: string; setSearch?: (value: string) => void; placeholder?: string; filters?: React.ReactNode; action?: React.ReactNode; count?: React.ReactNode }) {
  return <div className="flex min-h-9 flex-wrap items-center gap-2 px-2 py-1.5 text-xs">
    {setSearch && <label className="flex min-w-48 flex-1 items-center gap-2 text-stone-500"><Search size={14} /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={placeholder} className="h-6 w-full border-0 bg-transparent p-0 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none" /></label>}
    {filters && <div className="flex items-center gap-1">{filters}</div>}
    {action && <div className="ml-auto">{action}</div>}
    {count && <span className="ml-auto whitespace-nowrap text-stone-500">{count}</span>}
  </div>;
}
