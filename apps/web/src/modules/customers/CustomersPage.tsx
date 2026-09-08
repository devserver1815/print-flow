import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClientsTable } from './ClientsTable';
import { api, Customer } from '../../services/api';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { t } from '../../locales/i18n';

export const CustomersPage: React.FC = () => {
  const [clientType, setClientType] = useState('all');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [form, setForm] = useState({
    companyName: '',
        accountCode: '',
    contactPerson: '',
    pan: '',
    mobile: '',
    email: '',
    address: '',
  });

  const queryClient = useQueryClient();

  const { data: customers = [], isLoading, isError, refetch } = useQuery({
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
        accountCode: '',
        contactPerson: '',
        pan: '',
        mobile: '',
        email: '',
        address: '',
      });
    },
  });
  const updateMutation = useMutation({ mutationFn: ({ id, data }: { id: string; data: Partial<Customer> }) => api.updateCustomer(id, data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['customers'] }); closeModal(); } });
  const deleteMutation = useMutation({ mutationFn: api.deleteCustomer, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] }) });
  const closeModal = () => { setIsModalOpen(false); setEditingCustomer(null); setForm({ companyName: '', accountCode: '', contactPerson: '', pan: '', mobile: '', email: '', address: '' }); };
  const openEdit = (customer: Customer) => { setEditingCustomer(customer); setForm({ companyName: customer.companyName || '', accountCode: customer.accountCode || '', contactPerson: customer.contactPerson, pan: customer.pan || '', mobile: customer.mobile || '', email: customer.email || '', address: customer.address || '' }); setIsModalOpen(true); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.contactPerson.trim()) return;
    const data = {
      accountCode: form.accountCode.trim() || undefined,
      companyName: form.companyName.trim() || undefined,
      contactPerson: form.contactPerson.trim(),
      pan: form.pan.trim() || undefined,
      mobile: form.mobile.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
    };
    if (editingCustomer) updateMutation.mutate({ id: editingCustomer.id, data }); else createMutation.mutate(data);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.setup.clients.title}
        subtitle="प्रेसका नियमित ग्राहक, प्रकाशन गृह, संघ-संस्था तथा फर्महरूको सूची"
      />

      <ClientsTable customers={customers} loading={isLoading} error={isError} retry={() => refetch()} search={search} setSearch={setSearch} clientType={clientType} setClientType={setClientType} onAdd={() => { setEditingCustomer(null); setIsModalOpen(true); }} onEdit={openEdit} onDelete={setCustomerToDelete} />

      {/* Add Client Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingCustomer ? 'ग्राहक सम्पादन' : t.setup.clients.newClient}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input label={t.rearrangement.accountCode} maxLength={100} value={form.accountCode} onChange={e => setForm({ ...form, accountCode: e.target.value })} />
          {createMutation.isError && <p role="alert" className="border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{createMutation.error.message}</p>}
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
      <ConfirmDialog isOpen={!!customerToDelete} title="ग्राहक हटाउनुहोस्" description={`के तपाईं ${customerToDelete?.companyName || customerToDelete?.contactPerson || 'यो ग्राहक'} हटाउन निश्चित हुनुहुन्छ?`} confirmLabel="ग्राहक हटाउनुहोस्" isPending={deleteMutation.isPending} onClose={() => setCustomerToDelete(null)} onConfirm={() => { if (customerToDelete) deleteMutation.mutate(customerToDelete.id); setCustomerToDelete(null); }} />
    </div>
  );
};
