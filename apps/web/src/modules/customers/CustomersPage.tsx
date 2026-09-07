import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  FileText,
  Loader2,
} from 'lucide-react';
import { api, Customer } from '../../services/api';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { t } from '../../locales/i18n';

export const CustomersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    companyName: '',
    contactPerson: '',
    pan: '',
    mobile: '',
    email: '',
    address: '',
  });

  const queryClient = useQueryClient();

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: () => api.getCustomers(search),
  });

  const createMutation = useMutation({
    mutationFn: api.createCustomer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setIsModalOpen(false);
      setForm({
        companyName: '',
        contactPerson: '',
        pan: '',
        mobile: '',
        email: '',
        address: '',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.contactPerson.trim()) return;
    createMutation.mutate({
      companyName: form.companyName.trim() || undefined,
      contactPerson: form.contactPerson.trim(),
      pan: form.pan.trim() || undefined,
      mobile: form.mobile.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.setup.clients.title}
        subtitle="प्रेसका नियमित ग्राहक, प्रकाशन गृह, संघ-संस्था तथा फर्महरूको सूची"
        action={
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            {t.setup.clients.newClient}
          </Button>
        }
      />

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div className="relative flex-1 w-full max-w-lg">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.setup.clients.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
          />
        </div>
        <div className="text-xs text-slate-500">
          कुल ग्राहक: <span className="font-bold text-teal-700 font-mono text-sm">{customers.length}</span> जना
        </div>
      </div>

      {/* Customer Grid */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
        </div>
      ) : customers.length === 0 ? (
        <Card className="text-center py-20 text-slate-500">
          <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-400 opacity-60" />
          <p className="text-base font-semibold">कुनै ग्राहक फेला परेन।</p>
          <p className="text-xs text-slate-400 mt-1">नयाँ ग्राहक थप्न दायाँ माथिको बटन प्रयोग गर्नुहोस्।</p>
          <Button variant="outline" onClick={() => setIsModalOpen(true)} className="mt-4">
            <Plus className="w-4 h-4 mr-1.5" />
            नयाँ ग्राहक दर्ता गर्नुहोस्
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customers.map((c) => (
            <Card
              key={c.id}
              className="p-5 border border-slate-200 hover:border-teal-500/50 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center shrink-0">
                      {c.companyName ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base leading-snug">
                        {c.companyName || c.contactPerson}
                      </h4>
                      {c.companyName && (
                        <p className="text-xs text-slate-500 mt-0.5">सम्पर्क: {c.contactPerson}</p>
                      )}
                    </div>
                  </div>
                </div>

                {c.pan && (
                  <div className="mt-3">
                    <span className="inline-block px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                      प्यान: {c.pan}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                {c.mobile && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{c.mobile}</span>
                  </div>
                )}
                {c.email && (
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{c.email}</span>
                  </div>
                )}
                {c.address && (
                  <div className="flex items-center gap-2 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{c.address}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Client Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t.setup.clients.newClient}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.clients.companyName}
            </label>
            <Input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              placeholder={t.setup.clients.companyPlaceholder}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.clients.contactPerson} *
            </label>
            <Input
              required
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              placeholder={t.setup.clients.contactPlaceholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.clients.pan}
              </label>
              <Input
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value })}
                placeholder={t.setup.clients.panPlaceholder}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.clients.mobile}
              </label>
              <Input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder={t.setup.clients.mobilePlaceholder}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.clients.email}
            </label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="client@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.clients.address}
            </label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder={t.setup.clients.addressPlaceholder}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
