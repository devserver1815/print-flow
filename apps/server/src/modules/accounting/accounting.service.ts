import crypto from 'crypto';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { AccountEntity } from './account.entity';
import { InvoiceEntity, PaymentStatus } from './invoice.entity';
import { JournalEntryEntity } from './journal-entry.entity';

const requireDatabase = () => {
  if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
};

export class AccountingService {
  async getAllInvoices(): Promise<InvoiceEntity[]> {
    requireDatabase();
    return AppDataSource.getRepository(InvoiceEntity).find({ order: { createdAt: 'DESC' } });
  }

  async createInvoice(data: Partial<InvoiceEntity>): Promise<InvoiceEntity> {
    requireDatabase();
    const subtotal = Number(data.subtotal || 0);
    if (!Number.isFinite(subtotal) || subtotal < 0) throw new Error('Invoice subtotal is invalid');
    if (!data.customerName?.trim()) throw new Error('Customer name is required');
    const vatAmount = Math.round(subtotal * 0.13 * 100) / 100;
    const repo = AppDataSource.getRepository(InvoiceEntity);
    return repo.save(repo.create({
      invoiceNumber: `INV-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      customerName: data.customerName.trim(),
      jobOrderId: data.jobOrderId || undefined,
      subtotal,
      vatAmount,
      grandTotal: subtotal + vatAmount,
      paymentStatus: (data.paymentStatus as PaymentStatus) || 'बाकी',
    }));
  }

  async getAllAccounts(): Promise<AccountEntity[]> {
    requireDatabase();
    return AppDataSource.getRepository(AccountEntity).find({ order: { accountNumber: 'ASC' } });
  }

  async getAllJournalEntries(): Promise<JournalEntryEntity[]> {
    requireDatabase();
    return AppDataSource.getRepository(JournalEntryEntity).find({ order: { createdAt: 'DESC' } });
  }
}

export const accountingService = new AccountingService();
