import { DepartmentIcon, departmentIconOptions, iconLabels } from "@/components/DepartmentIcon";
import { Input } from "@/components/ui/input";
import { defaultDepartmentIcon } from "@shared/departmentIcons";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

export default function IconPicker({ value, onChange }: { value?: string | null; onChange: (iconKey: string) => void }) {
  const [query, setQuery] = useState("");
  const options = useMemo(() => departmentIconOptions.filter(icon => iconLabels[icon].toLowerCase().includes(query.trim().toLowerCase())), [query]);
  const selected = value || defaultDepartmentIcon;
  return <div className="border border-stone-300 bg-[#f8f4ea] p-2"><div className="relative"><Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-stone-500" /><Input value={query} onChange={event => setQuery(event.target.value)} className="h-8 border-stone-300 bg-transparent pl-7 text-[10px]" placeholder="Filter icons" /></div><div className="mt-2 grid grid-cols-6 gap-1">{options.map(icon => <button key={icon} type="button" title={iconLabels[icon]} onClick={() => onChange(icon)} className={`flex h-8 items-center justify-center border ${selected === icon ? "border-stone-950 bg-stone-950 text-[#f7f2e8]" : "border-stone-300 text-stone-600 hover:border-stone-800"}`}><DepartmentIcon iconKey={icon} className="h-3.5 w-3.5" /></button>)}</div></div>;
}
