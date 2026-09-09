import crypto from 'crypto';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { JobOrderEntity, JobOrderStage } from './job-order.entity';
import { OrderActivityEntity } from './order-activity.entity';
import { WorkflowTemplateEntity } from '../settings/workflow-template.entity';
import { DraftedListEntity, DraftedItemType } from './drafted-list.entity';
import { AuthUser } from '../../middlewares/auth.middleware';
import { EmployeeEntity } from '../payroll/employee.entity';
import { ADToBS } from 'bikram-sambat-js';

const isValidUuid = (val?: string): boolean =>
  typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

let fallbackOrders: JobOrderEntity[] = [];
let fallbackDraftedLists: DraftedListEntity[] = [];

export class PrintOpsService {
  async getPublicOrderStatus(orderNumber: string) {
    let order: JobOrderEntity | null;
    if (isDatabaseConnected) {
      order = await AppDataSource.getRepository(JobOrderEntity).findOne({ where: { orderNumber } });
    } else {
      throw new Error('Database connection is unavailable');
    }
    if (!order) return null;

    const activities = await this.getOrderActivities(order.id);
    return {
      orderNumber: order.orderNumber,
      jobTitle: order.jobTitle,
      paperType: order.paperType,
      quantity: order.quantity,
      stage: order.stage,
      status: order.status,
      deliveryDate: order.deliveryDate,
      createdAt: order.createdAt,
      timeline: activities.map((activity) => ({
        stage: activity.toStatus || activity.fromStatus || order.stage,
        occurredAt: activity.createdAt,
      })),
    };
  }

  async getAllOrders(): Promise<JobOrderEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      return repo.find({
        relations: ['orderType', 'customer', 'assignedToEmployee', 'workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
        order: { createdAt: 'DESC' },
      });
    }
    throw new Error('Database connection is unavailable');
  }

  async getOrderById(identifier: string): Promise<JobOrderEntity | null> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      const isUuid = isValidUuid(identifier);
      if (isUuid) {
        return repo.findOne({
          where: { id: identifier },
          relations: ['orderType', 'customer', 'assignedToEmployee', 'workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
        });
      }
      return repo.findOne({
        where: [
          { orderNumber: identifier },
          { trackingCode: identifier },
        ],
        relations: ['orderType', 'customer', 'assignedToEmployee', 'workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
      });
    }
    throw new Error('Database connection is unavailable');
  }

  async createOrder(data: Partial<JobOrderEntity>, user?: AuthUser): Promise<JobOrderEntity> {
    const orderNumber = `PF-२०८१-${Math.floor(100 + Math.random() * 900)}`;
    const trackingCode = `TRK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(JobOrderEntity);
      const activityRepo = AppDataSource.getRepository(OrderActivityEntity);

      // Determine initial department from customWorkflowStages or workflowTemplate if provided
      let initialDept = data.currentDepartmentCode || 'design';
      if (data.customWorkflowStages && Array.isArray(data.customWorkflowStages) && data.customWorkflowStages.length > 0) {
        initialDept = data.customWorkflowStages[0].departmentCode || initialDept;
      }

      const newOrder = repo.create({
        orderNumber,
        trackingCode,
        orderTypeId: data.orderTypeId || undefined,
        workflowTemplateId: data.workflowTemplateId || undefined,
        customWorkflowStages: data.customWorkflowStages || undefined,
        customerId: data.customerId || undefined,
        jobTitle: data.jobTitle || 'शीर्षकविहीन जब',
        customerName: data.customerName || 'अज्ञात ग्राहक',
        phone: data.phone || '',
        paperType: data.paperType || '१०० जीएसएम आर्ट पेपर',
        quantity: data.quantity || 1000,
        stage: (data.stage as JobOrderStage) || 'नयाँ',
        currentDepartmentCode: initialDept,
        status: data.status || 'open',
        priority: (data.priority as any) || 'standard',
        deliveryDate: data.deliveryDate || ADToBS(new Date().toISOString().split('T')[0]),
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
          department: initialDept,
          activityType: 'order_created',
          message: `नयाँ अर्डर दर्ता भयो: ${saved.orderNumber} (${saved.jobTitle})`,
          toDepartment: initialDept,
          toStatus: 'open',
        })
      );

      // Record unrecorded customer in drafted_lists
      if (!data.customerId && data.customerName && data.customerName !== 'अज्ञात ग्राहक') {
        try {
          await this.recordDraftedItem(
            'customer',
            data.customerName,
            {
              phone: data.phone,
              ...(data.extraProductionDetails?.customerForm || {}),
            },
            orderNumber
          );
        } catch (err: any) {
          console.error('Failed to record drafted customer:', err.message);
        }
      }

      // Record unrecorded products in drafted_lists
      if (Array.isArray(data.productionItems)) {
        for (const item of data.productionItems) {
          if (item && item.description && !item.itemId) {
            try {
              await this.recordDraftedItem(
                'product',
                item.description,
                {
                  quantity: item.quantity,
                  unit: item.unit,
                  source: item.source,
                  remarks: item.remarks,
                },
                orderNumber
              );
            } catch (err: any) {
              console.error('Failed to record drafted product:', err.message);
            }
          }
        }
      }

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
      stage: (data.stage as JobOrderStage) || 'नयाँ',
      status: 'open',
      currentDepartmentCode: data.currentDepartmentCode || 'design',
      priority: (data.priority as any) || 'standard',
      deliveryDate: data.deliveryDate || new Date().toISOString().split('T')[0],
      productionItems: data.productionItems || [],
      extraProductionDetails: data.extraProductionDetails || {},
      notes: data.notes || '',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as JobOrderEntity;

    fallbackOrders.unshift(fallbackOrder);

    // Record unrecorded customer in drafted_lists (fallback mode)
    if (!data.customerId && data.customerName && data.customerName !== 'अज्ञात ग्राहक') {
      await this.recordDraftedItem(
        'customer',
        data.customerName,
        {
          phone: data.phone,
          ...(data.extraProductionDetails?.customerForm || {}),
        },
        orderNumber
      );
    }

    // Record unrecorded products in drafted_lists (fallback mode)
    if (Array.isArray(data.productionItems)) {
      for (const item of data.productionItems) {
        if (item && item.description && !item.itemId) {
          await this.recordDraftedItem(
            'product',
            item.description,
            {
              quantity: item.quantity,
              unit: item.unit,
              source: item.source,
              remarks: item.remarks,
            },
            orderNumber
          );
        }
      }
    }

    return fallbackOrder;
  }

  async recordDraftedItem(
    type: DraftedItemType,
    title: string,
    detail?: Record<string, any>,
    orderNumber?: string
  ): Promise<DraftedListEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DraftedListEntity);
      const item = repo.create({
        type,
        title,
        orderNumber,
        detail: detail || {},
        isConverted: false,
      });
      return repo.save(item);
    }

    const fallbackItem = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      orderNumber,
      detail: detail || {},
      isConverted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as DraftedListEntity;

    fallbackDraftedLists.unshift(fallbackItem);
    return fallbackItem;
  }

  async getDraftedLists(type?: DraftedItemType): Promise<DraftedListEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DraftedListEntity);
      if (type) {
        return repo.find({ where: { type }, order: { createdAt: 'DESC' } });
      }
      return repo.find({ order: { createdAt: 'DESC' } });
    }

    if (type) {
      return fallbackDraftedLists.filter((item) => item.type === type);
    }
    return fallbackDraftedLists;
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

      if (!order.assignedToEmployeeId || order.assignedToEmployeeId !== user?.id) {
        throw new Error('यो काम अर्को चरणमा लैजान पहिले जिम्मेवारी लिनुहोस्।');
      }

      order.stage = stage;
      order.currentDepartmentCode = targetDept;
      if (targetDept !== prevDept) order.assignedToEmployeeId = undefined;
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

  async takeOrderOwnership(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    if (!user?.id || !isValidUuid(user.id)) throw new Error('प्रमाणित कर्मचारी आवश्यक छ');
    if (!isDatabaseConnected) {
      const order = fallbackOrders.find((candidate) => candidate.id === id);
      if (!order) throw new Error('अर्डर फेला परेन');
      if (order.assignedToEmployeeId && order.assignedToEmployeeId !== user.id) throw new Error('यो काम अर्को कर्मचारीले लिइसकेको छ');
      order.assignedToEmployeeId = user.id;
      return order;
    }

    const orderRepo = AppDataSource.getRepository(JobOrderEntity);
    const activityRepo = AppDataSource.getRepository(OrderActivityEntity);
    const order = await orderRepo.findOne({ where: { id } });
    if (!order) throw new Error('अर्डर फेला परेन');
    if (order.assignedToEmployeeId && order.assignedToEmployeeId !== user.id) throw new Error('यो काम अर्को कर्मचारीले लिइसकेको छ');
    order.assignedToEmployeeId = user.id;
    const saved = await orderRepo.save(order);
    await activityRepo.save(activityRepo.create({
      orderId: order.id,
      actorUserId: user.id,
      actorName: user.name || 'प्रणाली प्रयोगकर्ता',
      department: order.currentDepartmentCode,
      activityType: 'ownership_taken',
      message: `${user.name || 'टोली सदस्य'} ले अर्डरको जिम्मेवारी लिनुभयो।`,
      toStatus: order.stage,
    }));
    return orderRepo.findOne({ where: { id: saved.id }, relations: ['customer', 'assignedToEmployee', 'orderType', 'workflowTemplate'] }) as Promise<JobOrderEntity>;
  }

  async dropOrderOwnership(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    if (!user?.id || !isValidUuid(user.id)) throw new Error('प्रमाणित कर्मचारी आवश्यक छ');
    if (!isDatabaseConnected) {
      const order = fallbackOrders.find((candidate) => candidate.id === id);
      if (!order) throw new Error('अर्डर फेला परेन');
      if (user.role !== 'admin' && order.assignedToEmployeeId !== user.id) throw new Error('यो काम तपाईंले लिएको होइन');
      order.assignedToEmployeeId = undefined;
      return order;
    }
    const orderRepo = AppDataSource.getRepository(JobOrderEntity);
    const activityRepo = AppDataSource.getRepository(OrderActivityEntity);
    const order = await orderRepo.findOneBy({ id });
    if (!order) throw new Error('अर्डर फेला परेन');
    if (user.role !== 'admin' && order.assignedToEmployeeId !== user.id) throw new Error('यो काम तपाईंले लिएको होइन');
    order.assignedToEmployeeId = undefined;
    const saved = await orderRepo.save(order);
    await activityRepo.save(activityRepo.create({
      orderId: order.id, actorUserId: user.id, actorName: user.name || 'System user',
      department: order.currentDepartmentCode, activityType: 'ownership_dropped',
      message: `${user.name || 'Team member'} dropped task ownership.`, toStatus: order.stage,
    }));
    return saved;
  }

  async moveOrderToDepartment(id: string, departmentCode: string, user?: AuthUser): Promise<JobOrderEntity> {
    if (!isDatabaseConnected) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const orderRepo = AppDataSource.getRepository(JobOrderEntity);
    const activityRepo = AppDataSource.getRepository(OrderActivityEntity);
    const order = await orderRepo.findOneBy({ id });
    if (!order) throw new Error('अर्डर फेला परेन');
    const canAdvance = order.assignedToEmployeeId && (order.assignedToEmployeeId === user?.id || user?.role === 'admin');
    if (!canAdvance) {
      if (!order.assignedToEmployeeId) throw new Error('यो काम अर्को चरणमा पठाउन पहिले जिम्मेवारी लिनु वा तोक्नुहोस्।');
      throw new Error('यो काम अर्को चरणमा पठाउन पहिले जिम्मेवारी लिनुहोस्।');
    }
    const previousDepartment = order.currentDepartmentCode;
    order.currentDepartmentCode = departmentCode;
    const stageByDepartment: Record<string, JobOrderStage> = { design: 'डिजाइन', print: 'छपाई', post_print: 'फिनिसिङ', delivery: 'सम्पन्न' };
    if (stageByDepartment[departmentCode]) order.stage = stageByDepartment[departmentCode];
    if (departmentCode === 'delivery' || departmentCode === 'completed') {
      order.status = 'completed';
      order.stage = 'सम्पन्न';
    }
    order.assignedToEmployeeId = undefined;
    const saved = await orderRepo.save(order);
    await activityRepo.save(activityRepo.create({ orderId: order.id, actorUserId: user?.id, actorName: user?.name || 'प्रशासक', department: departmentCode, activityType: 'department_moved', message: `${previousDepartment} बाट ${departmentCode} चरणमा पठाइयो।`, fromDepartment: previousDepartment, toDepartment: departmentCode, toStatus: order.stage }));
    return saved;
  }

  async assignOrder(id: string, employeeId: string, user?: AuthUser): Promise<JobOrderEntity> {
    if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
    if (user?.role !== 'admin') throw new Error('Only administrators can assign tasks');
    const orderRepo = AppDataSource.getRepository(JobOrderEntity);
    const employee = await AppDataSource.getRepository(EmployeeEntity).findOneBy({ id: employeeId, isActive: true });
    if (!employee) throw new Error('Employee not found');
    const order = await orderRepo.findOneBy({ id });
    if (!order) throw new Error('Order not found');
    order.assignedToEmployeeId = employee.id;
    const saved = await orderRepo.save(order);
    await AppDataSource.getRepository(OrderActivityEntity).save(AppDataSource.getRepository(OrderActivityEntity).create({ orderId: order.id, actorUserId: user.id, actorName: user.name || 'Administrator', department: order.currentDepartmentCode, activityType: 'task_assigned', message: `Task assigned to ${employee.nameNepali}.`, toStatus: order.stage }));
    return orderRepo.findOne({ where: { id: saved.id }, relations: ['customer', 'assignedToEmployee', 'orderType', 'workflowTemplate'] }) as Promise<JobOrderEntity>;
  }

  async addOrderNote(id: string, note: string, user?: AuthUser): Promise<OrderActivityEntity> {
    if (!user?.id || !isValidUuid(user.id)) throw new Error('Authenticated employee required');
    const message = note?.trim();
    if (!message) throw new Error('A note is required');
    if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
    const order = await AppDataSource.getRepository(JobOrderEntity).findOneBy({ id });
    if (!order) throw new Error('Order not found');
    const repo = AppDataSource.getRepository(OrderActivityEntity);
    return repo.save(repo.create({ orderId: order.id, actorUserId: user.id, actorName: user.name || 'System user', department: order.currentDepartmentCode, activityType: 'note_added', message, toStatus: order.stage }));
  }

  async getOrderActivities(identifier: string): Promise<OrderActivityEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(OrderActivityEntity);
      const isUuid = isValidUuid(identifier);
      let orderId = identifier;
      if (!isUuid) {
        const order = await this.getOrderById(identifier);
        if (!order) return [];
        orderId = order.id;
      }
      return repo.find({
        where: { orderId },
        order: { createdAt: 'ASC' },
      });
    }

    const order = fallbackOrders.find(
      (o) => o.id === identifier || o.orderNumber === identifier || o.trackingCode === identifier
    );
    if (!order) return [];
    return [
      {
        id: `act-init-${order.id}`,
        orderId: order.id,
        actorName: 'प्रणाली (System)',
        department: order.currentDepartmentCode || 'design',
        activityType: 'order_created',
        message: `नयाँ अर्डर दर्ता भयो: ${order.orderNumber} (${order.jobTitle})`,
        fromStatus: 'नयाँ',
        toStatus: order.stage || 'नयाँ',
        createdAt: order.createdAt || new Date(),
        updatedAt: order.updatedAt || new Date(),
      } as OrderActivityEntity,
    ];
  }

}

export const printOpsService = new PrintOpsService();
