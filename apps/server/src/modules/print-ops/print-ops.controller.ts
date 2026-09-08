import { Request, Response } from 'express';
import { printOpsService } from './print-ops.service';
import { sendSuccess, sendError } from '../common/response.util';
import { JobOrderStage } from './job-order.entity';

export class PrintOpsController {
  async getPublicOrderStatus(req: Request, res: Response) {
    try {
      const order = await printOpsService.getPublicOrderStatus(req.params.orderNumber);
      if (!order) return sendError(res, 'अर्डर फेला परेन', 404);
      return sendSuccess(res, order, 'सार्वजनिक अर्डर स्थिति प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'अर्डर स्थिति प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async getOrders(req: Request, res: Response) {
    try {
      const orders = await printOpsService.getAllOrders();
      return sendSuccess(res, orders, 'सबै जब अर्डरहरू सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'अर्डरहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async getOrderById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const order = await printOpsService.getOrderById(id);
      if (!order) {
        return sendError(res, 'अर्डर फेला परेन', 404);
      }
      return sendSuccess(res, order, 'अर्डर विवरण प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'अर्डर विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createOrder(req: Request, res: Response) {
    try {
      const newOrder = await printOpsService.createOrder(req.body, req.user);
      return sendSuccess(res, newOrder, 'नयाँ अर्डर सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      return sendError(res, 'अर्डर दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateOrderStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { stage } = req.body;
      const updated = await printOpsService.updateOrderStatus(id, stage as JobOrderStage, req.user);
      return sendSuccess(res, updated, 'अर्डर स्थिति सफलतापूर्वक अध्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'अर्डर स्थिति परिवर्तन गर्न सकिएन', 400, error);
    }
  }

  async getOrderActivities(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const activities = await printOpsService.getOrderActivities(id);
      return sendSuccess(res, activities, 'अर्डर गतिविधि इतिहास सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'गतिविधि इतिहास प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async takeOrderOwnership(req: Request, res: Response) {
    try {
      const order = await printOpsService.takeOrderOwnership(req.params.id, req.user);
      return sendSuccess(res, order, 'अर्डरको जिम्मेवारी सफलतापूर्वक लिइयो');
    } catch (error: any) {
      return sendError(res, error.message || 'जिम्मेवारी लिन सकिएन', 400, error);
    }
  }

  async dropOrderOwnership(req: Request, res: Response) {
    try { return sendSuccess(res, await printOpsService.dropOrderOwnership(req.params.id, req.user), 'कामको जिम्मेवारी छोडियो'); }
    catch (error: any) { return sendError(res, error.message || 'जिम्मेवारी छोड्न सकिएन', 400, error); }
  }

  async moveOrderToDepartment(req: Request, res: Response) {
    try { return sendSuccess(res, await printOpsService.moveOrderToDepartment(req.params.id, req.body.departmentCode, req.user), 'अर्डर अर्को चरणमा पठाइयो'); }
    catch (error: any) { return sendError(res, error.message || 'अर्को चरणमा पठाउन सकिएन', 400, error); }
  }

  async addOrderNote(req: Request, res: Response) {
    try { return sendSuccess(res, await printOpsService.addOrderNote(req.params.id, req.body.note, req.user), 'टिप्पणी सुरक्षित भयो', 201); }
    catch (error: any) { return sendError(res, error.message || 'टिप्पणी सुरक्षित गर्न सकिएन', 400, error); }
  }

  async getPaperStocks(req: Request, res: Response) {
    try {
      const stocks = await printOpsService.getAllPaperStocks();
      return sendSuccess(res, stocks, 'कागज मौज्दात विवरण सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'मौज्दात विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createPaperStock(req: Request, res: Response) {
    try {
      const newStock = await printOpsService.createPaperStock(req.body);
      return sendSuccess(res, newStock, 'कागज मौज्दात सफलतापूर्वक थपियो', 201);
    } catch (error: any) {
      return sendError(res, 'मौज्दात थप्न सकिएन', 400, error);
    }
  }

  async getDraftedLists(req: Request, res: Response) {
    try {
      const { type } = req.query;
      const items = await printOpsService.getDraftedLists(type as any);
      return sendSuccess(res, items, 'ड्राफ्ट सूची सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'ड्राफ्ट सूची प्राप्त गर्न सकिएन', 500, error);
    }
  }
}

export const printOpsController = new PrintOpsController();
