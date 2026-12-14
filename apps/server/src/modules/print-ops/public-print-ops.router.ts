import { Router } from 'express';
import { printOpsController } from './print-ops.controller';
import { settingsService } from '../settings/settings.service';

/** Only endpoints in this router are deliberately available without login. */
export const publicPrintOpsRouter = Router();
publicPrintOpsRouter.get('/order-status/:orderNumber', (req, res) => printOpsController.getPublicOrderStatus(req, res));
publicPrintOpsRouter.get('/company-logos/:filename', async (req, res) => {
  try {
    const file = await settingsService.getCompanyLogoFile(req.params.filename);
    if (!file) {
      return res.status(404).end();
    }
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.send(file.buffer);
  } catch {
    return res.status(500).end();
  }
});
