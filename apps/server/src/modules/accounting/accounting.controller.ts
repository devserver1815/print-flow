import { Request, Response } from 'express';
import { accountingService } from './accounting.service';
import { sendSuccess, sendError } from '../common/response.util';

export class AccountingController {
  async getInvoices(req: Request, res: Response) {
    try {
      const invoices = await accountingService.getAllInvoices();
      return sendSuccess(res, invoices, 'सबै बीजकहरू सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'बीजकहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createInvoice(req: Request, res: Response) {
    try {
      const newInvoice = await accountingService.createInvoice(req.body);
      return sendSuccess(res, newInvoice, 'नयाँ बीजक सफलतापूर्वक जारी भयो', 201);
    } catch (error: any) {
      return sendError(res, 'बीजक जारी गर्न सकिएन', 400, error);
    }
  }

  async getAccounts(req: Request, res: Response) {
    try {
      const accounts = await accountingService.getAllAccounts();
      return sendSuccess(res, accounts, 'खाता विवरणहरू सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'खाता विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async getJournalEntries(req: Request, res: Response) {
    try {
      const entries = await accountingService.getAllJournalEntries();
      return sendSuccess(res, entries, 'बहीखाता प्रविष्टिहरू सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'बहीखाता विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }
}

export const accountingController = new AccountingController();
