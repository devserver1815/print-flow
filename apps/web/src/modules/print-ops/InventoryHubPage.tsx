import { useSearchParams } from 'react-router-dom';
import { InventoryPage } from './InventoryPage';
import { SetupPage } from '../setup/SetupPage';
import { t } from '../../locales/i18n';
import { PageHeader } from '../../components/PageHeader';

export function InventoryHubPage() {
  const [params, setParams] = useSearchParams();
  const active = params.get('tab') === 'items' ? 'items' : 'papers';
  return <div className="space-y-5">
    <PageHeader title={t.rearrangement.inventory} subtitle={t.rearrangement.inventorySubtitle} />
    <nav className="flex gap-2 border-b border-stone-200" aria-label={t.rearrangement.inventory}>
      {(['papers', 'items'] as const).map(tab => <button key={tab} aria-current={active === tab ? 'page' : undefined} onClick={() => setParams({ tab })} className={`px-5 py-3 border-b-2 text-sm font-bold ${active === tab ? 'border-stone-900 text-stone-950' : 'border-transparent text-stone-500 hover:bg-stone-100'}`}>{tab === 'papers' ? t.rearrangement.papers : t.setup.tabs.items}</button>)}
    </nav>
    {active === 'papers' ? <InventoryPage embedded /> : <SetupPage section="items" embedded />}
  </div>;
}
