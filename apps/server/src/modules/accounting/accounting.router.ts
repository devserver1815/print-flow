import { Router } from 'express';
import { accountingController } from './accounting.controller';
import { requirePermission } from '../../middlewares/auth.middleware';

const router = Router();

router.get('/invoices', requirePermission('accounting.manage'), (req, res) => accountingController.getInvoices(req, res));
router.post('/invoices', requirePermission('accounting.invoice.create'), (req, res) => accountingController.createInvoice(req, res));
router.get('/accounts', requirePermission('accounting.manage'), (req, res) => accountingController.getAccounts(req, res));
router.get('/journal-entries', requirePermission('accounting.manage'), (req, res) => accountingController.getJournalEntries(req, res));

export const accountingRouter = router;
