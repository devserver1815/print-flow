import { Router } from 'express';
import { accountingController } from './accounting.controller';

const router = Router();

router.get('/invoices', (req, res) => accountingController.getInvoices(req, res));
router.post('/invoices', (req, res) => accountingController.createInvoice(req, res));
router.get('/accounts', (req, res) => accountingController.getAccounts(req, res));
router.get('/journal-entries', (req, res) => accountingController.getJournalEntries(req, res));

export const accountingRouter = router;
