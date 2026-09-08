import { Router } from 'express';
import { printOpsController } from './print-ops.controller';

/** Only endpoints in this router are deliberately available without login. */
export const publicPrintOpsRouter = Router();
publicPrintOpsRouter.get('/order-status/:orderNumber', (req, res) => printOpsController.getPublicOrderStatus(req, res));
