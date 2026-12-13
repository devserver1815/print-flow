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

  async getOrderBillStatus(req: Request, res: Response) {
    try {
      const status = await printOpsService.getOrderBillStatus(req.params.id);
      return sendSuccess(res, status, 'बिलको स्थिति प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'बिलको स्थिति प्राप्त गर्न सकिएन', 400, error);
    }
  }

  async updateOrderBillStatus(req: Request, res: Response) {
    try {
      const input =
        req.body?.status !== undefined
          ? { status: req.body.status }
          : req.body?.billStatus !== undefined
            ? { billStatus: req.body.billStatus }
            : req.body?.billAdded;
      const updated = await printOpsService.updateOrderBillStatus(req.params.id, input, req.user);
      return sendSuccess(res, updated, 'बिलको स्थिति सुरक्षित भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'बिलको स्थिति सुरक्षित गर्न सकिएन', 400, error);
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

  async updateOrder(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updated = await printOpsService.updateOrder(id, req.body, req.user);
      return sendSuccess(res, updated, 'अर्डर विवरण सफलतापूर्वक अध्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'अर्डर अध्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async getOrderEditLogs(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const logs = await printOpsService.getOrderEditLogs(id);
      return sendSuccess(res, logs, 'अर्डर सम्पादन लग सफलतापूर्वक प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'अर्डर सम्पादन लग प्राप्त गर्न सकिएन', 500, error);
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
    try {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, 'departmentCode')) {
        return sendError(res, 'गन्तव्य विभाग सर्भरले निर्धारण गर्छ; अनुरोधमा विभाग पठाउन मिल्दैन', 400);
      }
      return sendSuccess(res, await printOpsService.moveOrderToNextDepartment(req.params.id, req.user), 'अर्डर अर्को चरणमा पठाइयो');
    }
    catch (error: any) { return sendError(res, error.message || 'अर्को चरणमा पठाउन सकिएन', 400, error); }
  }

  async assignOrder(req: Request, res: Response) {
    try {
      const payload = {
        employeeId: req.body?.employeeId,
        assignedToName: req.body?.assignedToName,
      };
      return sendSuccess(res, await printOpsService.assignOrder(req.params.id, payload, req.user), 'अर्डर जिम्मेवारलाई तोकियो');
    }
    catch (error: any) { return sendError(res, error.message || 'अर्डर तोक्न सकिएन', 400, error); }
  }

  async partialAdvanceOrder(req: Request, res: Response) {
    try {
      const rawQuantity = req.body?.partial_quantity;
      const partialQuantity = rawQuantity === undefined || rawQuantity === null || rawQuantity === ''
        ? undefined
        : Number(rawQuantity);
      return sendSuccess(
        res,
        await printOpsService.partialAdvanceOrder(req.params.id, req.body?.remarks, partialQuantity, req.user),
        'आंशिक ब्याच अर्को चरणमा पठाइयो',
        201,
      );
    } catch (error: any) {
      return sendError(res, error.message || 'आंशिक ब्याच पठाउन सकिएन', 400, error);
    }
  }

  async addOrderNote(req: Request, res: Response) {
    try { return sendSuccess(res, await printOpsService.addOrderNote(req.params.id, req.body.note, req.user), 'टिप्पणी सुरक्षित भयो', 201); }
    catch (error: any) { return sendError(res, error.message || 'टिप्पणी सुरक्षित गर्न सकिएन', 400, error); }
  }

  async recordDispatchGenerated(req: Request, res: Response) {
    try {
      return sendSuccess(res, await printOpsService.recordDispatchGenerated(req.params.id, req.user), 'डिस्प्याच अभिलेख तयार भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'डिस्प्याच अभिलेख तयार गर्न सकिएन', 400, error);
    }
  }

  async recordPdfDownloaded(req: Request, res: Response) {
    try {
      return sendSuccess(res, await printOpsService.recordPdfDownloaded(req.params.id, req.user), 'पीडीएफ डाउनलोड अभिलेख सुरक्षित भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'पीडीएफ डाउनलोड अभिलेख सुरक्षित गर्न सकिएन', 400, error);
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

  async getDispatchesByOrder(req: Request, res: Response) {
    try {
      const dispatches = await printOpsService.getDispatchOrdersByOrderId(req.params.id);
      return sendSuccess(res, dispatches, 'डिस्प्याच सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'डिस्प्याच सूची प्राप्त गर्न सकिएन', 400, error);
    }
  }

  async getDispatchDraftByOrder(req: Request, res: Response) {
    try {
      const draft = await printOpsService.getDispatchDraftByOrderId(req.params.id);
      return sendSuccess(res, draft, 'चलानी मस्यौदा प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'चलानी मस्यौदा प्राप्त गर्न सकिएन', 400, error);
    }
  }

  async saveDispatchDraft(req: Request, res: Response) {
    try {
      const draft = await printOpsService.saveDispatchDraft(req.params.id, req.body, req.user);
      return sendSuccess(res, draft, 'चलानी मस्यौदा सुरक्षित भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'चलानी मस्यौदा सुरक्षित गर्न सकिएन', 400, error);
    }
  }

  async createDispatch(req: Request, res: Response) {
    try {
      const dispatch = await printOpsService.createDispatchOrder(req.params.id, req.body, req.user);
      return sendSuccess(res, dispatch, 'डिस्प्याच चलानी बिल सफलतापूर्वक तयार भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'डिस्प्याच चलानी बिल तयार गर्न सकिएन', 400, error);
    }
  }

  async getDispatchById(req: Request, res: Response) {
    try {
      const dispatch = await printOpsService.getDispatchOrderById(req.params.dispatchId);
      if (!dispatch) return sendError(res, 'डिस्प्याच बिल फेला परेन', 404);
      return sendSuccess(res, dispatch, 'डिस्प्याच विवरण प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'डिस्प्याच विवरण प्राप्त गर्न सकिएन', 400, error);
    }
  }

  async updateDispatch(req: Request, res: Response) {
    try {
      const dispatch = await printOpsService.updateDispatchOrder(req.params.dispatchId, req.body, req.user);
      return sendSuccess(res, dispatch, 'डिस्प्याच विवरण अद्यावधिक भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'डिस्प्याच विवरण अद्यावधिक गर्न सकिएन', 400, error);
    }
  }
}

export const printOpsController = new PrintOpsController();
