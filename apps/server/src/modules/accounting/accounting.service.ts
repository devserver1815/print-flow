import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { AccountEntity } from './account.entity';
import { InvoiceEntity, PaymentStatus } from './invoice.entity';
import { JournalEntryEntity } from './journal-entry.entity';

let fallbackAccounts: AccountEntity[] = [
  {
    id: 'acc-101',
    accountNumber: '१०१०',
    nameNepali: 'नगद तथा बैंक मौज्दात (Cash & Bank)',
    type: 'सम्पत्ति',
    balance: 450000,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as AccountEntity,
  {
    id: 'acc-102',
    accountNumber: '१०२०',
    nameNepali: 'ग्राहकबाट प्राप्त हुन बाँकी (Accounts Receivable)',
    type: 'सम्पत्ति',
    balance: 185000,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as AccountEntity,
  {
    id: 'acc-201',
    accountNumber: '२०१०',
    nameNepali: 'मूल्य अभिवृद्धि कर (VAT Payable १३%)',
    type: 'दायित्व',
    balance: 58500,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as AccountEntity,
  {
    id: 'acc-301',
    accountNumber: '३०१०',
    nameNepali: 'छपाई सेवा आम्दानी (Printing Revenue)',
    type: 'आम्दानी',
    balance: 620000,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as AccountEntity,
  {
    id: 'acc-401',
    accountNumber: '४०१०',
    nameNepali: 'कच्चा पदार्थ तथा कागज खर्च (Paper & Raw Material)',
    type: 'खर्च',
    balance: 210000,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as AccountEntity,
];

let fallbackInvoices: InvoiceEntity[] = [
  {
    id: 'inv-101',
    invoiceNumber: 'INV-२०८१-००१',
    customerName: 'डा. राजेन्द्र शर्मा (नेपाल प्रज्ञा-प्रतिष्ठान)',
    jobOrderId: 'e101-1111-4aaa',
    subtotal: 45000,
    vatAmount: 5850,
    grandTotal: 50850,
    paymentStatus: 'भुक्तानी_भयो',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as InvoiceEntity,
  {
    id: 'inv-102',
    invoiceNumber: 'INV-२०८१-००२',
    customerName: 'सुरेश श्रेष्ठ',
    jobOrderId: 'e102-2222-4bbb',
    subtotal: 12500,
    vatAmount: 1625,
    grandTotal: 14125,
    paymentStatus: 'आंशिक',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as InvoiceEntity,
  {
    id: 'inv-103',
    invoiceNumber: 'INV-२०८१-००३',
    customerName: 'हिमालयन बैंक लिमिटेड',
    jobOrderId: 'e103-3333-4ccc',
    subtotal: 160000,
    vatAmount: 20800,
    grandTotal: 180800,
    paymentStatus: 'बाँकी',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as InvoiceEntity,
];

let fallbackJournalEntries: JournalEntryEntity[] = [
  {
    id: 'je-101',
    entryNumber: 'JV-२०८१-००१',
    date: '2026-09-01',
    descriptionNepali: 'प्रज्ञा-प्रतिष्ठानबाट पत्रिका छपाई वापतको भुक्तानी प्राप्त',
    debitAccountId: '१०१०',
    creditAccountId: '३०१०',
    amount: 50850,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as JournalEntryEntity,
];

export class AccountingService {
  async getAllInvoices(): Promise<InvoiceEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(InvoiceEntity);
      return repo.find({ order: { createdAt: 'DESC' } });
    }
    return fallbackInvoices;
  }

  async createInvoice(data: Partial<InvoiceEntity>): Promise<InvoiceEntity> {
    const subtotal = Number(data.subtotal || 0);
    const vatAmount = Math.round(subtotal * 0.13 * 100) / 100;
    const grandTotal = subtotal + vatAmount;
    const invoiceNumber = `INV-२०८१-${Math.floor(100 + Math.random() * 900)}`;

    const newInvoice: InvoiceEntity = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      customerName: data.customerName || 'नयाँ ग्राहक',
      jobOrderId: data.jobOrderId,
      subtotal,
      vatAmount,
      grandTotal,
      paymentStatus: (data.paymentStatus as PaymentStatus) || 'बाँकी',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as InvoiceEntity;

    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(InvoiceEntity);
      return repo.save(newInvoice);
    }

    fallbackInvoices.unshift(newInvoice);
    return newInvoice;
  }

  async getAllAccounts(): Promise<AccountEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(AccountEntity);
      return repo.find({ order: { accountNumber: 'ASC' } });
    }
    return fallbackAccounts;
  }

  async getAllJournalEntries(): Promise<JournalEntryEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JournalEntryEntity);
      return repo.find({ order: { createdAt: 'DESC' } });
    }
    return fallbackJournalEntries;
  }
}

export const accountingService = new AccountingService();
