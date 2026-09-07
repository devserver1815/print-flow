import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { JobOrderEntity, JobOrderStage } from './job-order.entity';
import { PaperStockEntity } from './paper-stock.entity';
import { OrderActivityEntity } from './order-activity.entity';
import { WorkflowTemplateEntity } from '../settings/workflow-template.entity';
import { AuthUser } from '../../middlewares/auth.middleware';

const isValidUuid = (val?: string): boolean =>
  typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

let fallbackOrders: JobOrderEntity[] = [];
let fallbackStocks: PaperStockEntity[] = [];

export class PrintOpsService {
  async getAllOrders(): Promise<JobOrderEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      return repo.find({
        relations: ['orderType', 'customer', 'assignedToEmployee'],
        order: { createdAt: 'DESC' },
      });
    }
    return fallbackOrders;
  }

  async getOrderById(id: string): Promise<JobOrderEntity | null> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      return repo.findOne({
        where: { id },
        relations: ['orderType', 'customer', 'assignedToEmployee', 'workflowTemplate'],
      });
    }
    return fallbackOrders.find((o) => o.id === id) || null;
  }

  async createOrder(data: Partial<JobOrderEntity>, user?: AuthUser): Promise<JobOrderEntity> {
    const orderNumber = `PF-२०८१-${Math.floor(100 + Math.random() * 900)}`;
    const trackingCode = `TRK-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      const activityRepo = AppDataSource.getRepository(OrderActivityEntity);

      const newOrder = repo.create({
        orderNumber,
        trackingCode,
        orderTypeId: data.orderTypeId || undefined,
        workflowTemplateId: data.workflowTemplateId || undefined,
        customerId: data.customerId || undefined,
        jobTitle: data.jobTitle || 'शीर्षकविहीन जब',
        customerName: data.customerName || 'अज्ञात ग्राहक',
        phone: data.phone || '',
        paperType: data.paperType || '१०० जीएसएम आर्ट पेपर',
        quantity: data.quantity || 1000,
        unitPrice: data.unitPrice || 0,
        totalPrice: data.totalPrice || (data.quantity || 1000) * (data.unitPrice || 0),
        stage: (data.stage as JobOrderStage) || 'नयाँ',
        currentDepartmentCode: data.currentDepartmentCode || 'design',
        status: data.status || 'open',
        priority: (data.priority as any) || 'standard',
        deliveryDate: data.deliveryDate || new Date().toISOString().split('T')[0],
        productionItems: data.productionItems || [],
        extraProductionDetails: data.extraProductionDetails || {},
        notes: data.notes || '',
      });

      const saved = await repo.save(newOrder);

      // Record activity
      await activityRepo.save(
        activityRepo.create({
          orderId: saved.id,
          actorUserId: isValidUuid(user?.id) ? user?.id : undefined,
          actorName: user?.name || 'प्रणाली प्रयोगकर्ता',
          department: 'design',
          activityType: 'order_created',
          message: `नयाँ अर्डर दर्ता भयो: ${saved.orderNumber} (${saved.jobTitle})`,
          toDepartment: 'design',
          toStatus: 'open',
        })
      );

      return repo.findOne({
        where: { id: saved.id },
        relations: ['orderType', 'customer', 'assignedToEmployee'],
      }) as Promise<JobOrderEntity>;
    }

    const fallbackOrder = {
      id: `ord-${Date.now()}`,
      orderNumber,
      trackingCode,
      jobTitle: data.jobTitle || 'शीर्षकविहीन जब',
      customerName: data.customerName || 'अज्ञात ग्राहक',
      phone: data.phone || '',
      paperType: data.paperType || '१०० जीएसएम आर्ट पेपर',
      quantity: data.quantity || 1000,
      unitPrice: data.unitPrice || 0,
      totalPrice: data.totalPrice || (data.quantity || 1000) * (data.unitPrice || 0),
      stage: (data.stage as JobOrderStage) || 'नयाँ',
      currentDepartmentCode: 'design',
      status: 'open',
      priority: 'standard',
      deliveryDate: data.deliveryDate || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as JobOrderEntity;

    fallbackOrders.unshift(fallbackOrder);
    return fallbackOrder;
  }

  /**
   * Refinement 5: Role validation during stage transition
   */
  async updateOrderStatus(id: string, stage: JobOrderStage, user?: AuthUser): Promise<JobOrderEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      const activityRepo = AppDataSource.getRepository(OrderActivityEntity);
      const order = await repo.findOne({
        where: { id },
        relations: ['workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
      });

      if (!order) throw new Error('अर्डर फेला परेन');

      // Map stage name to department code
      const stageToDept: Record<string, string> = {
        नयाँ: 'design',
        डिजाइन: 'design',
        प्लेट: 'print',
        छपाई: 'print',
        फिनिसिङ: 'post_print',
        सम्पन्न: 'delivery',
      };

      const targetDept = stageToDept[stage] || 'design';

      // Refinement 5: Role check
      if (user && user.role !== 'admin') {
        // Find if this step specifies a required role
        const matchedStep = order.workflowTemplate?.steps?.find(
          (s) => s.department?.code === targetDept
        );
        const requiredRole = matchedStep?.requiredRole || targetDept;

        if (user.role !== requiredRole) {
          throw new Error(
            `कार्यप्रवाह अनुमति त्रुटि: यो चरण (${stage}) मा अर्डर लैजान '${requiredRole}' वा 'admin' भूमिका आवश्यक छ। तपाईंको भूमिका: '${user.role}'`
          );
        }
      }

      const prevStage = order.stage;
      const prevDept = order.currentDepartmentCode;

      order.stage = stage;
      order.currentDepartmentCode = targetDept;
      if (stage === 'सम्पन्न') {
        order.status = 'completed';
      }

      const updated = await repo.save(order);

      // Record Activity
      await activityRepo.save(
        activityRepo.create({
          orderId: order.id,
          actorUserId: isValidUuid(user?.id) ? user?.id : undefined,
          actorName: user?.name || 'प्रणाली प्रयोगकर्ता',
          department: targetDept,
          activityType: 'status_changed',
          message: `${prevStage} बाट ${stage} मा स्थिति परिवर्तन गरियो।`,
          fromDepartment: prevDept,
          toDepartment: targetDept,
          fromStatus: prevStage,
          toStatus: stage,
        })
      );

      return updated;
    }

    const order = fallbackOrders.find((o) => o.id === id);
    if (!order) throw new Error('अर्डर फेला परेन');
    order.stage = stage;
    order.updatedAt = new Date();
    return order;
  }

  async getOrderActivities(orderId: string): Promise<OrderActivityEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(OrderActivityEntity);
      return repo.find({
        where: { orderId },
        order: { createdAt: 'ASC' },
      });
    }
    return [];
  }

  async getAllPaperStocks(): Promise<PaperStockEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(PaperStockEntity);
      return repo.find({ order: { paperName: 'ASC' } });
    }
    return fallbackStocks;
  }

  async createPaperStock(data: Partial<PaperStockEntity>): Promise<PaperStockEntity> {
    const status = (data.reamsAvailable || 0) <= (data.minThreshold || 10) ? 'न्यून' : 'पर्याप्त';
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(PaperStockEntity);
      const newStock = repo.create({
        paperName: data.paperName || 'नयाँ कागज',
        gsm: data.gsm || 100,
        sheetSize: data.sheetSize || '२३ x ३६ इन्च',
        reamsAvailable: data.reamsAvailable || 0,
        minThreshold: data.minThreshold || 10,
        ratePerReam: data.ratePerReam || 0,
        status,
      });
      return repo.save(newStock);
    }

    const fallbackStock = {
      id: `stk-${Date.now()}`,
      paperName: data.paperName || 'नयाँ कागज',
      gsm: data.gsm || 100,
      sheetSize: data.sheetSize || '२३ x ३६ इन्च',
      reamsAvailable: data.reamsAvailable || 0,
      minThreshold: data.minThreshold || 10,
      ratePerReam: data.ratePerReam || 0,
      status,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as PaperStockEntity;

    fallbackStocks.unshift(fallbackStock);
    return fallbackStock;
  }
}

export const printOpsService = new PrintOpsService();
