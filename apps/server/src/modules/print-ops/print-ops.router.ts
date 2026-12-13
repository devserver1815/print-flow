import { Router } from 'express';
import { requirePermission } from '../../middlewares/auth.middleware';
import { printOpsController } from './print-ops.controller';

const router = Router();

// Order routes
router.get('/orders', (req, res) => printOpsController.getOrders(req, res));
router.get('/orders/:id', (req, res) => printOpsController.getOrderById(req, res));
router.get('/orders/:id/bill-status', (req, res) => printOpsController.getOrderBillStatus(req, res));
router.patch('/orders/:id/bill-status', requirePermission('accounting.invoice.create'), (req, res) => printOpsController.updateOrderBillStatus(req, res));
router.put('/orders/:id', (req, res) => printOpsController.updateOrder(req, res));
router.patch('/orders/:id', (req, res) => printOpsController.updateOrder(req, res));
router.get('/orders/:id/edit-logs', (req, res) => printOpsController.getOrderEditLogs(req, res));
router.post('/orders', (req, res) => printOpsController.createOrder(req, res));
router.get('/orders/:id/activities', (req, res) => printOpsController.getOrderActivities(req, res));
router.post('/orders/:id/activities', (req, res) => printOpsController.addOrderNote(req, res));
router.patch('/orders/:id/status', (req, res) => printOpsController.updateOrderStatus(req, res));
router.patch('/orders/:id/ownership', (req, res) => printOpsController.takeOrderOwnership(req, res));
router.patch('/orders/:id/assignment', (req, res) => printOpsController.assignOrder(req, res));
router.delete('/orders/:id/ownership', (req, res) => printOpsController.dropOrderOwnership(req, res));
router.patch('/orders/:id/department', (req, res) => printOpsController.moveOrderToDepartment(req, res));
router.post('/orders/:id/partial-advance', (req, res) => printOpsController.partialAdvanceOrder(req, res));
router.post('/orders/:id/dispatch', (req, res) => printOpsController.recordDispatchGenerated(req, res));
router.get('/orders/:id/dispatches/draft', (req, res) => printOpsController.getDispatchDraftByOrder(req, res));
router.post('/orders/:id/dispatches/draft', (req, res) => printOpsController.saveDispatchDraft(req, res));
router.get('/orders/:id/dispatches', (req, res) => printOpsController.getDispatchesByOrder(req, res));
router.post('/orders/:id/dispatches', (req, res) => printOpsController.createDispatch(req, res));
router.get('/dispatches/:dispatchId', (req, res) => printOpsController.getDispatchById(req, res));
router.put('/dispatches/:dispatchId', (req, res) => printOpsController.updateDispatch(req, res));
router.post('/orders/:id/events/pdf-downloaded', (req, res) => printOpsController.recordPdfDownloaded(req, res));

// Drafted Lists routes (unrecorded customers & products)
router.get('/drafted-lists', (req, res) => printOpsController.getDraftedLists(req, res));

export const printOpsRouter = router;
