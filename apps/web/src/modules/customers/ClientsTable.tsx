import { Pencil, PlusCircle, Search, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { Customer } from '../../services/api';
import { t, toNepaliDigits } from '../../locales/i18n';

interface Props {
  customers: Customer[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  search: string;
  setSearch: (value: string) => void;
  clientType: string;
  setClientType: (value: string) => void;
  onAdd: () => void;
  onEdit: (customer: Customer) => void;
  onDelete: (customer: Customer) => void;
}

export function ClientsTable({ customers, loading, error, retry, search, setSearch, clientType, setClientType, onAdd, onEdit, onDelete }: Props) {
  const rows = customers.filter(customer => clientType === 'all' || (clientType === 'company' ? !!customer.companyName?.trim() : !customer.companyName?.trim()));
  const headers = [t.rearrangement.accountCode, t.setup.clients.companyName, t.setup.clients.contactPerson, t.setup.clients.pan, t.setup.clients.mobile, t.setup.clients.email, t.setup.clients.address, t.common.action];
  return <div className="overflow-x-auto border border-stone-300 bg-white">
    <table className="w-full border-collapse text-left text-xs" aria-label={t.setup.clients.title}>
      <thead>
        <tr><td colSpan={headers.length} className="border-b border-stone-300 bg-stone-50 p-3">
          <div className="flex min-h-9 flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1 max-w-xl">
              <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input type="search" aria-label={t.clientTable.search} placeholder={t.clientTable.search} value={search} onChange={event => setSearch(event.target.value)} className="h-6 w-full border-0 bg-transparent pl-8 pr-2 text-xs focus:outline-none" />
            </div>
            <select aria-label={t.clientTable.type} value={clientType} onChange={event => setClientType(event.target.value)} className="h-6 border-0 bg-transparent px-1 text-xs focus:outline-none">
              <option value="all">{t.clientTable.all}</option><option value="company">{t.clientTable.company}</option><option value="individual">{t.clientTable.individual}</option>
            </select>
            <Button variant="primary" icon={<PlusCircle size={15} />} onClick={onAdd} className="h-7 whitespace-nowrap">{t.setup.clients.newClient}</Button>
            <span className="ml-auto whitespace-nowrap text-stone-600" aria-live="polite">{t.clientTable.count}: <strong>{loading || error ? '—' : toNepaliDigits(rows.length)}</strong></span>
          </div>
        </td></tr>
        <tr className="bg-stone-100 text-stone-700">{headers.map(header => <th key={header} scope="col" className="border-b border-r last:border-r-0 border-stone-300 px-3 py-2 font-bold whitespace-nowrap">{header}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-stone-200">
        {loading || error || !rows.length ? <tr><td colSpan={headers.length} className="p-10 text-center text-stone-500">
          {loading ? <span role="status">{t.common.loading}</span> : error ? <div role="alert">{t.clientTable.error}<button onClick={retry} className="ml-3 underline">{t.common.refresh}</button></div> : t.clientTable.empty}
        </td></tr> : rows.map(customer => <tr key={customer.id} className="hover:bg-amber-50/50">
          {[customer.accountCode, customer.companyName, customer.contactPerson, customer.pan, customer.mobile, customer.email, customer.address].map((value, index) => <td key={index} className={`border-r last:border-r-0 border-stone-200 px-3 py-2 align-top ${index === 1 || index === 2 ? 'font-semibold text-stone-900' : 'text-stone-600'} ${index === 5 || index === 6 ? 'min-w-40 break-words' : 'whitespace-nowrap'}`}>{value || '—'}</td>)}
          <td className="px-2 py-2"><div className="flex gap-1"><button title="सम्पादन" aria-label="ग्राहक सम्पादन" onClick={() => onEdit(customer)} className="p-1.5 hover:bg-stone-100"><Pencil size={14} /></button><button title="हटाउनुहोस्" aria-label="ग्राहक हटाउनुहोस्" onClick={() => onDelete(customer)} className="p-1.5 text-rose-700 hover:bg-rose-50"><Trash2 size={14} /></button></div></td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
