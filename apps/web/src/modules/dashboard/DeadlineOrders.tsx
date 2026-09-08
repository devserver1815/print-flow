import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { Card } from '../../components/Card';
import { JobOrder } from '../../services/api';
import { t, toNepaliDigits } from '../../locales/i18n';
import { getDueTiming } from '../../utils/dueTiming';

export function DeadlineOrders({ orders, loading }: { orders: JobOrder[]; loading: boolean }) {
  const upcoming = orders
    .filter(order => order.stage !== 'सम्पन्न' && order.stage !== 'रद्द' && order.status !== 'completed')
    .map(order => ({ order, due: getDueTiming(order.deliveryDate) }))
    .filter(({ due }) => due.days !== null && due.days >= 0 && due.days <= 2)
    .sort((a, b) => a.due.days! - b.due.days! || a.order.orderNumber.localeCompare(b.order.orderNumber));

  return <Card title={t.rearrangement.deadlineTitle} subtitle={t.rearrangement.deadlineNote}>
    {loading ? <p role="status" className="text-sm text-stone-500">{t.common.loading}</p> : upcoming.length ?
      <div className="max-h-[520px] space-y-3 overflow-y-auto">
        {upcoming.map(({ order, due }) => <Link key={order.id} to={`/order-status/${encodeURIComponent(order.orderNumber)}`} className="block rounded-none border border-amber-200 bg-amber-50/60 p-3 hover:bg-amber-100 transition-colors">
          <div className={`flex items-center gap-1.5 text-xs ${due.tone}`}><Clock size={14} />{due.label}</div>
          <p className="mt-2 text-sm font-bold text-stone-900 break-words">{order.jobTitle}</p>
          <p className="mt-1 text-xs text-stone-600 break-words">{order.customerName}</p>
          <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-stone-500"><span>{toNepaliDigits(order.orderNumber)}</span><span>{order.stage}</span></div>
        </Link>)}
      </div> : <p className="py-4 text-sm text-stone-500">{t.rearrangement.noDeadlines}</p>}
  </Card>;
}
