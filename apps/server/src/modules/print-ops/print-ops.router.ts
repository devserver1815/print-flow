import { Router } from 'express';
import { printOpsController } from './print-ops.controller';

const router = Router();

// Order routes
router.get('/orders', (req, res) => printOpsController.getOrders(req, res));
router.get('/orders/:id', (req, res) => printOpsController.getOrderById(req, res));
router.post('/orders', (req, res) => printOpsController.createOrder(req, res));
router.get('/orders/:id/activities', (req, res) => printOpsController.getOrderActivities(req, res));
router.post('/orders/:id/activities', (req, res) => printOpsController.addOrderNote(req, res));
router.patch('/orders/:id/status', (req, res) => printOpsController.updateOrderStatus(req, res));
router.patch('/orders/:id/ownership', (req, res) => printOpsController.takeOrderOwnership(req, res));
router.delete('/orders/:id/ownership', (req, res) => printOpsController.dropOrderOwnership(req, res));
router.patch('/orders/:id/department', (req, res) => printOpsController.moveOrderToDepartment(req, res));

// Inventory routes
router.get('/inventory', (req, res) => printOpsController.getPaperStocks(req, res));
router.post('/inventory', (req, res) => printOpsController.createPaperStock(req, res));

// Drafted Lists routes (unrecorded customers & products)
router.get('/drafted-lists', (req, res) => printOpsController.getDraftedLists(req, res));

export const printOpsRouter = router;
