import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Receipt } from 'lucide-react';
import { Card } from '../../components/Card';
import { PageHeader } from '../../components/PageHeader';
import { api } from '../../services/api';

const money = (amount: number) =>
  new Intl.NumberFormat('ne-NP', {
    style: 'currency',
    currency: 'NPR',
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

export const AccountingPage: React.FC = () => {
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: api.getInvoices,
  });

  return (
    <div className="space-y-5">
      <PageHeader title="बिल तथा लेखा" subtitle="जारी गरिएका बिलहरूको सूची हेर्नुहोस्" />

      <Card title="जारी गरिएका बिलहरू" subtitle="प्रणालीमा दर्ता भएका बिल विवरण">
        {isLoading ? (
          <div className="flex items-center justify-center py-10 text-stone-500">
            <Loader2 size={20} className="animate-spin mr-2" />
            <span className="text-xs">लोड हुँदैछ...</span>
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-10 text-center text-stone-500 text-xs">
            <Receipt size={28} className="mx-auto mb-2 opacity-40" />
            <p>हालसम्म कुनै बिल जारी गरिएको छैन।</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <tr>
                  <th className="py-2.5 px-3">बिल नं.</th>
                  <th className="py-2.5 px-3">ग्राहक</th>
                  <th className="py-2.5 px-3 text-right">जम्मा रकम</th>
                  <th className="py-2.5 px-3">भुक्तानी स्थिति</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-stone-50/60">
                    <td className="py-2.5 px-3 font-mono font-bold text-stone-900">{inv.invoiceNumber}</td>
                    <td className="py-2.5 px-3 text-stone-800">{inv.customerName}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-stone-900">
                      {money(inv.grandTotal)}
                    </td>
                    <td className="py-2.5 px-3 text-stone-700">{inv.paymentStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
