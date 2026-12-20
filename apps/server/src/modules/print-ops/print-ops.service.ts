import crypto from 'crypto';
import { EntityManager, In, Not } from 'typeorm';
import { ADToBS } from 'bikram-sambat-js';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { AuthUser } from '../../middlewares/auth.middleware';
import { EmployeeEntity } from '../payroll/employee.entity';
import { DepartmentEntity } from '../settings/department.entity';
import { OrderTypeEntity } from '../settings/order-type.entity';
import { WorkflowTemplateEntity, WorkflowTemplateStepEntity } from '../settings/workflow-template.entity';
import { DraftedItemType, DraftedListEntity } from './drafted-list.entity';
import { JobOrderEntity, JobOrderStage } from './job-order.entity';
import { OrderActivityEntity, OrderActivityType } from './order-activity.entity';
import { OrderEditLogEntity, OrderFieldChange } from './order-edit-log.entity';
import { DispatchOrderEntity } from './dispatch-order.entity';
import { OrderBillStatusEntity, OrderBillStatusValue } from './order-bill-status.entity';
import { CompanyEntity } from '../settings/company.entity';
import { notificationService } from '../notifications/notification.service';

const isValidUuid = (value?: string): boolean =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const getPersistedDispatchQuantity = (dispatch: DispatchOrderEntity): number => {
  if (['draft', 'cancelled', 'canceled', 'failed', 'error', 'void', 'rejected'].includes(String(dispatch.status || '').toLowerCase())) return 0;
  const savedTotal = Number(dispatch.totalQuantity);
  if (Number.isFinite(savedTotal) && savedTotal > 0) return savedTotal;
  return (dispatch.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
};

const orderRelations = [
  'orderType', 'customer', 'assignedToEmployee', 'company', 'parentOrder', 'workflowTemplate',
  'workflowTemplate.steps', 'workflowTemplate.steps.department',
];

const requireDatabase = () => {
  if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('Database connection is unavailable');
};

const requireUser = (user?: AuthUser): AuthUser => {
  if (!user?.id || !isValidUuid(user.id)) throw new Error('Authenticated employee required');
  return user;
};

export class PrintOpsService {
  private async getOrderWithRelations(id: string): Promise<JobOrderEntity> {
    const order = await AppDataSource.getRepository(JobOrderEntity).findOne({ where: { id }, relations: orderRelations });
    if (!order) throw new Error('Order not found');
    return order;
  }

  private createActivity(
    manager: EntityManager,
    values: Partial<OrderActivityEntity> & Pick<OrderActivityEntity, 'activityType' | 'message'>
  ): OrderActivityEntity {
    return manager.getRepository(OrderActivityEntity).create(values);
  }

  private async getTemplateSteps(manager: EntityManager, workflowTemplateId?: string): Promise<WorkflowTemplateStepEntity[]> {
    if (!workflowTemplateId) throw new Error('A workflow template is required for this order');
    const steps = await manager.getRepository(WorkflowTemplateStepEntity).find({
      where: { workflowTemplateId }, relations: ['department'], order: { sortOrder: 'ASC' },
    });
    if (!steps.length) throw new Error('The selected workflow has no configured departments');
    if (steps.some((step) => !step.department || !step.department.isActive)) {
      throw new Error('The selected workflow contains an unavailable department');
    }
    return steps;
  }

  private async resolveWorkflowForCreation(
    manager: EntityManager,
    data: Partial<JobOrderEntity>
  ): Promise<{ template: WorkflowTemplateEntity; steps: WorkflowTemplateStepEntity[] }> {
    const templateRepository = manager.getRepository(WorkflowTemplateEntity);
    let templateId = data.workflowTemplateId;
    if (!templateId && data.orderTypeId) {
      const orderType = await manager.getRepository(OrderTypeEntity).findOneBy({ id: data.orderTypeId });
      templateId = orderType?.workflowTemplateId;
    }
    const template = templateId
      ? await templateRepository.findOneBy({ id: templateId, isActive: true })
      : await templateRepository.findOne({ where: { isDefault: true, isActive: true }, order: { createdAt: 'ASC' } });
    if (!template) throw new Error('An active workflow template must be selected');
    return { template, steps: await this.getTemplateSteps(manager, template.id) };
  }

  private stageForDepartment(department: DepartmentEntity): JobOrderStage {
    const builtIn: Record<string, string> = {
      design: 'डिजाइन', plate: 'प्लेट', print: 'छपाई', post_print: 'फिनिसिङ',
    };
    return builtIn[department.code] || department.nameNepali;
  }

  async getPublicOrderStatus(orderNumber: string) {
    requireDatabase();
    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({
        where: { orderNumber },
        relations: ['workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
      });
      if (!order) return null;

      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: null, department: order.currentDepartmentCode,
        activityType: 'public_link_viewed', message: 'सार्वजनिक अर्डर स्थिति लिंक हेरियो।', toStatus: order.status,
      }));

      const publicTypes: OrderActivityType[] = [
        'order_created', 'department_moved', 'order_completed', 'status_changed', 'dispatch_generated',
        'partial_dispatched', 'partial_received',
      ];
      const activities = await manager.getRepository(OrderActivityEntity)
        .createQueryBuilder('activity')
        .where('activity.order_id = :orderId', { orderId: order.id })
        .andWhere('activity.activity_type IN (:...types)', { types: publicTypes })
        .orderBy('activity.created_at', 'ASC')
        .addOrderBy('activity.id', 'ASC')
        .getMany();
      const workflowStages = [...(order.workflowTemplate?.steps || [])]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((step) => ({ code: step.department.code, name: step.department.nameNepali }));

      return {
        orderNumber: order.orderNumber, jobTitle: order.jobTitle, paperType: order.paperType,
        quantity: order.quantity, stage: order.stage, status: order.status,
        currentDepartmentCode: order.currentDepartmentCode, workflowStages,
        deliveryDate: order.deliveryDate, createdAt: order.createdAt,
        timeline: activities.map((activity) => ({
          activityType: activity.activityType,
          stage: activity.toStatus || order.status,
          departmentCode: activity.toDepartment || activity.department,
          occurredAt: activity.createdAt,
        })),
      };
    });
  }

  async getAllOrders(): Promise<JobOrderEntity[]> {
    requireDatabase();
    await this.syncFulfilledParentOrders();
    return AppDataSource.getRepository(JobOrderEntity).find({ relations: orderRelations, order: { createdAt: 'DESC' } });
  }

  async getOrderById(identifier: string): Promise<JobOrderEntity | null> {
    requireDatabase();
    await this.syncFulfilledParentOrders();
    let order = await AppDataSource.getRepository(JobOrderEntity).findOne({
      where: isValidUuid(identifier) ? { id: identifier } : [{ orderNumber: identifier }, { trackingCode: identifier }],
      relations: orderRelations,
    });
    if (order && !order.workflowTemplateId) {
      // Auto-bind to appropriate template if missing so stages are always resolved
      const isProduct = order.extraProductionDetails?.templateType === 'product-order'
        || order.paperType === 'सामान / स्टोर आपूर्ति'
        || order.orderNumber?.startsWith('PRD');
      const templateRepo = AppDataSource.getRepository(WorkflowTemplateEntity);
      const template = isProduct
        ? await templateRepo.findOneBy({ code: 'item_order' })
        : await templateRepo.findOne({ where: [{ isDefault: true }, { code: 'general_print' }] });
      if (template) {
        await AppDataSource.getRepository(JobOrderEntity).update({ id: order.id }, { workflowTemplateId: template.id });
        order = await AppDataSource.getRepository(JobOrderEntity).findOne({
          where: { id: order.id },
          relations: orderRelations,
        });
      }
    }
    return order;
  }

  async getOrderBillStatus(orderId: string): Promise<{
    id: string | null;
    orderId: string;
    status: OrderBillStatusValue;
    billAdded: boolean;
    exists: boolean;
    updatedAt: Date | null;
  }> {
    requireDatabase();
    if (!isValidUuid(orderId)) throw new Error('Invalid order ID');
    const record = await AppDataSource.getRepository(OrderBillStatusEntity).findOne({
      where: { orderId },
    });
    if (!record) {
      return {
        id: null,
        orderId,
        status: 'not_added',
        billAdded: false,
        exists: false,
        updatedAt: null,
      };
    }
    return {
      id: record.id,
      orderId: record.orderId,
      status: record.status,
      billAdded: record.status === 'added',
      exists: true,
      updatedAt: record.updatedAt,
    };
  }

  async updateOrderBillStatus(
    orderId: string,
    input: boolean | { status?: string; billStatus?: string; billAdded?: boolean },
    user?: AuthUser
  ): Promise<{
    id: string;
    orderId: string;
    status: OrderBillStatusValue;
    billAdded: boolean;
    exists: boolean;
    updatedAt: Date | null;
  }> {
    requireDatabase();
    if (!isValidUuid(orderId)) throw new Error('Invalid order ID');
    requireUser(user);

    let status: OrderBillStatusValue;
    if (typeof input === 'boolean') {
      status = input ? 'added' : 'not_added';
    } else if (input?.status === 'added' || input?.status === 'not_added') {
      status = input.status;
    } else if (input?.billStatus === 'added' || input?.billStatus === 'not_added') {
      status = input.billStatus;
    } else if (typeof input?.billAdded === 'boolean') {
      status = input.billAdded ? 'added' : 'not_added';
    } else {
      throw new Error('बिलको स्थिति added वा not_added हुनुपर्छ');
    }

    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({ where: { id: orderId } });
      if (!order) throw new Error('अर्डर फेला परेन');

      const rows = await manager.query(
        `INSERT INTO "order_bill_status" ("order_id", "status", "updated_at")
         VALUES ($1, $2, NOW())
         ON CONFLICT ("order_id")
         DO UPDATE SET
           "status" = EXCLUDED."status",
           "updated_at" = NOW()
         RETURNING "id", "order_id", "status", "updated_at";`,
        [orderId, status]
      );

      const saved = rows[0];
      return {
        id: saved.id,
        orderId: saved.order_id,
        status: saved.status,
        billAdded: saved.status === 'added',
        exists: true,
        updatedAt: saved.updated_at,
      };
    });
  }

  async updateOrder(id: string, data: Partial<JobOrderEntity>, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    return AppDataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(JobOrderEntity);
      const order = await orderRepo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new Error('अर्डर फेला परेन');

      if (data.quantity !== undefined) {
        const requestedQuantity = Number(data.quantity);
        if (requestedQuantity !== Number(order.quantity)) {
          if (actor.role !== 'admin') {
            throw new Error('मूल अर्डर परिमाण परिवर्तन गर्न प्रशासक अनुमति आवश्यक छ');
          }
          if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
            throw new Error('अर्डर परिमाण शून्यभन्दा ठूलो पूर्ण संख्या हुनुपर्छ');
          }
          const existingDispatches = await manager.getRepository(DispatchOrderEntity).find({ where: { orderId: order.id } });
          const dispatchedQuantity = existingDispatches.reduce((sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch), 0);
          if (requestedQuantity < dispatchedQuantity) {
            throw new Error(`अर्डर परिमाण पहिले नै डिस्प्याच गरिएको ${dispatchedQuantity} भन्दा कम हुन सक्दैन`);
          }
        }
      }

      const fieldLabels: Record<string, string> = {
        jobTitle: 'जबको शीर्षक',
        customerName: 'ग्राहकको नाम',
        phone: 'सम्पर्क नम्बर',
        paperType: 'कागजको प्रकार',
        quantity: 'परिमाण (थान)',
        priority: 'प्राथमिकता',
        deliveryDate: 'डेलिभरी मिति',
        workflowTemplateId: 'कार्यप्रवाह ढाँचा',
        notes: 'विशेष निर्देशन/टिप्पणी',
      };

      const changes: OrderFieldChange[] = [];
      const snapshotBefore: Record<string, any> = {};
      const snapshotAfter: Record<string, any> = {};

      // Check simple scalar fields
      for (const key of ['jobTitle', 'customerName', 'phone', 'paperType', 'quantity', 'priority', 'deliveryDate', 'notes'] as const) {
        if (data[key] !== undefined && String(data[key] ?? '') !== String(order[key] ?? '')) {
          changes.push({
            field: key,
            labelNepali: fieldLabels[key] || key,
            oldValue: order[key] ?? null,
            newValue: data[key] ?? null,
          });
          snapshotBefore[key] = order[key];
          snapshotAfter[key] = data[key];
          (order as any)[key] = data[key];
        }
      }

      // Check productionItems change
      if (data.productionItems !== undefined && JSON.stringify(data.productionItems) !== JSON.stringify(order.productionItems)) {
        changes.push({
          field: 'productionItems',
          labelNepali: 'उत्पादन सामग्री विवरण',
          oldValue: order.productionItems ?? null,
          newValue: data.productionItems,
        });
        snapshotBefore.productionItems = order.productionItems;
        snapshotAfter.productionItems = data.productionItems;
        order.productionItems = data.productionItems;
      }

      // Check extraProductionDetails change
      if (data.extraProductionDetails !== undefined && JSON.stringify(data.extraProductionDetails) !== JSON.stringify(order.extraProductionDetails)) {
        changes.push({
          field: 'extraProductionDetails',
          labelNepali: 'थप उत्पादन विवरण',
          oldValue: order.extraProductionDetails ?? null,
          newValue: data.extraProductionDetails,
        });
        snapshotBefore.extraProductionDetails = order.extraProductionDetails;
        snapshotAfter.extraProductionDetails = data.extraProductionDetails;
        order.extraProductionDetails = { ...(order.extraProductionDetails || {}), ...data.extraProductionDetails };
      }

      // Check customerId change
      if (data.customerId !== undefined && data.customerId !== order.customerId) {
        order.customerId = data.customerId || undefined;
      }

      // Check companyId / assignment changes
      if (data.companyId !== undefined) {
        order.companyId = data.companyId || null;
      }
      let newlyAssignedEmployeeId: string | null = null;
      if (data.assignedToEmployeeId !== undefined || data.assignedToName !== undefined) {
        if (data.assignedToEmployeeId && isValidUuid(data.assignedToEmployeeId)) {
          const emp = await manager.getRepository(EmployeeEntity).findOne({ where: { id: data.assignedToEmployeeId } });
          if (emp) {
            if (emp.id !== order.assignedToEmployeeId) {
              newlyAssignedEmployeeId = emp.id;
            }
            order.assignedToEmployeeId = emp.id;
            order.assignedToName = emp.nameNepali;
          }
        } else if (data.assignedToEmployeeId === null) {
          order.assignedToEmployeeId = null;
          order.assignedToName = data.assignedToName || null;
        } else if (data.assignedToName !== undefined) {
          order.assignedToName = data.assignedToName || null;
        }
      }

      // Check workflow template change
      if (data.workflowTemplateId && data.workflowTemplateId !== order.workflowTemplateId) {
        const oldTemplate = order.workflowTemplateId
          ? await manager.getRepository(WorkflowTemplateEntity).findOneBy({ id: order.workflowTemplateId })
          : null;
        const oldTemplateName = oldTemplate?.nameNepali || 'पुरानो ढाँचा';
        const newTemplate = await manager.getRepository(WorkflowTemplateEntity).findOneBy({ id: data.workflowTemplateId });
        if (newTemplate) {
          const steps = await this.getTemplateSteps(manager, newTemplate.id);
          changes.push({
            field: 'workflowTemplateId',
            labelNepali: fieldLabels.workflowTemplateId,
            oldValue: oldTemplateName,
            newValue: newTemplate.nameNepali,
          });
          snapshotBefore.workflowTemplateId = order.workflowTemplateId;
          snapshotAfter.workflowTemplateId = newTemplate.id;
          order.workflowTemplateId = newTemplate.id;
          order.customWorkflowStages = steps.map((s) => ({
            departmentCode: s.department.code,
            departmentName: s.department.nameNepali,
            sortOrder: s.sortOrder,
          }));
        }
      }

      // If changes occurred, log them in order_edit_logs and order_activities
      if (changes.length > 0) {
        const editLogRepo = manager.getRepository(OrderEditLogEntity);
        await editLogRepo.save(editLogRepo.create({
          orderId: order.id,
          editedByUserId: actor.id,
          editorName: actor.name || 'प्रशासक',
          changes,
          snapshotBefore,
          snapshotAfter,
          notes: `अर्डर विवरण सम्पादन गरियो (${changes.map((c) => c.labelNepali).join(', ')})`,
        }));

        await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
          orderId: order.id,
          actorUserId: actor.id,
          actorName: actor.name || 'प्रशासक',
          department: order.currentDepartmentCode,
          activityType: 'order_data_normalized',
          message: `अर्डर सम्पादन गरियो: ${changes.map((c) => c.labelNepali).join(', ')} परिवर्तन भयो।`,
          toDepartment: order.currentDepartmentCode,
          toStatus: order.status,
        }));
      }

      await orderRepo.save(order);
      if (newlyAssignedEmployeeId) {
        void notificationService.notifyUsers(
          [newlyAssignedEmployeeId],
          {
            type: 'task_assigned',
            title: 'तपाईंलाई काम तोकियो',
            message: `अर्डर ${order.orderNumber} (${order.jobTitle}) तपाईंलाई तोकिएको छ।`,
            orderId: order.id,
            actionUrl: `/orders/${order.id}`,
            departmentCode: order.currentDepartmentCode,
          },
          actor.id
        );
      } else if (changes.length > 0) {
        const changedLabels = changes.map((c) => c.labelNepali).join(', ');
        void notificationService
          .resolveCompletionRecipients(order.currentDepartmentCode, order.assignedToEmployeeId, order.id)
          .then((recipients) =>
            notificationService.notifyUsers(
              recipients,
              {
                type: 'order_updated',
                title: 'अर्डर विवरण सम्पादन भयो',
                message: `${actor.name || 'प्रयोगकर्ता'} ले अर्डर ${order.orderNumber} सम्पादन गर्नुभयो (${changedLabels})।`,
                orderId: order.id,
                actionUrl: `/orders/${order.id}`,
                departmentCode: order.currentDepartmentCode,
              },
              actor.id
            )
          );
      }
      return this.getOrderWithRelations(order.id);
    });
  }

  async getOrderEditLogs(orderId: string): Promise<OrderEditLogEntity[]> {
    requireDatabase();
    return AppDataSource.getRepository(OrderEditLogEntity).find({
      where: { orderId },
      relations: ['editedByUser'],
      order: { createdAt: 'DESC' },
    });
  }


  async createOrder(data: Partial<JobOrderEntity>, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const orderId = await AppDataSource.transaction(async (manager) => {
      const { template, steps } = await this.resolveWorkflowForCreation(manager, data);
      const initialDepartment = steps[0].department;
      const orderRepository = manager.getRepository(JobOrderEntity);
      const orderNumber = `PF-२०८१-${Math.floor(100 + Math.random() * 900)}`;
      const trackingCode = `TRK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      let resolvedEmployeeId: string | null = null;
      let resolvedAssignedName: string | null = data.assignedToName?.trim() || null;
      if (data.assignedToEmployeeId && isValidUuid(data.assignedToEmployeeId)) {
        const emp = await manager.getRepository(EmployeeEntity).findOne({
          where: { id: data.assignedToEmployeeId, isActive: true },
        });
        if (emp) {
          resolvedEmployeeId = emp.id;
          resolvedAssignedName = emp.nameNepali;
        }
      }

      const order = orderRepository.create({
        orderNumber, trackingCode, orderTypeId: data.orderTypeId || undefined,
        workflowTemplateId: template.id, customerId: data.customerId || undefined,
        companyId: data.companyId || null,
        assignedToEmployeeId: resolvedEmployeeId,
        assignedToName: resolvedAssignedName,
        jobTitle: data.jobTitle || 'शीर्षकविहीन जब', customerName: data.customerName?.trim() || 'अज्ञात ग्राहक',
        phone: data.phone || '', paperType: data.paperType || '१०० जीएसएम आर्ट पेपर',
        quantity: data.quantity || 1, stage: this.stageForDepartment(initialDepartment),
        currentDepartmentCode: initialDepartment.code, status: 'open', priority: data.priority || 'standard',
        deliveryDate: data.deliveryDate || ADToBS(new Date().toISOString().split('T')[0]),
        productionItems: data.productionItems || [], extraProductionDetails: data.extraProductionDetails || {},
        customWorkflowStages: steps.map((step) => ({
          departmentCode: step.department.code, departmentName: step.department.nameNepali, sortOrder: step.sortOrder,
        })),
        notes: data.notes || '',
      });
      const saved = await orderRepository.save(order);
      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: saved.id, actorUserId: actor.id, actorName: actor.name, department: initialDepartment.code,
        activityType: 'order_created', message: `नयाँ अर्डर दर्ता भयो: ${saved.orderNumber} (${saved.jobTitle})`,
        toDepartment: initialDepartment.code, toStatus: 'open',
      }));
      if (resolvedEmployeeId || resolvedAssignedName) {
        await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
          orderId: saved.id, actorUserId: actor.id, assignedEmployeeId: resolvedEmployeeId || undefined,
          actorName: actor.name, department: initialDepartment.code,
          activityType: 'task_assigned',
          message: `अर्डर दर्ता सँगै जिम्मेवारी तोकियो: ${resolvedAssignedName || ''}`,
          toStatus: 'open',
        }));
      }

      const draftedRepository = manager.getRepository(DraftedListEntity);
      if (!data.customerId && data.customerName && data.customerName !== 'अज्ञात ग्राहक') {
        await draftedRepository.save(draftedRepository.create({
          type: 'customer', title: data.customerName, orderNumber,
          detail: { phone: data.phone, ...(data.extraProductionDetails?.customerForm || {}) }, isConverted: false,
        }));
      }
      for (const item of data.productionItems || []) {
        if (item?.description && !item.itemId) {
          await draftedRepository.save(draftedRepository.create({
            type: 'product', title: item.description, orderNumber,
            detail: { quantity: item.quantity, unit: item.unit, source: item.source, remarks: item.remarks },
            isConverted: false,
          }));
        }
      }
      return saved.id;
    });
    const createdOrder = await this.getOrderWithRelations(orderId);
    if (createdOrder.assignedToEmployeeId) {
      void notificationService.notifyUsers(
        [createdOrder.assignedToEmployeeId],
        {
          type: 'task_assigned',
          title: 'नयाँ काम तोकियो',
          message: `अर्डर ${createdOrder.orderNumber} (${createdOrder.jobTitle}) तपाईंलाई तोकिएको छ।`,
          orderId: createdOrder.id,
          actionUrl: `/orders/${createdOrder.id}`,
          departmentCode: createdOrder.currentDepartmentCode,
        },
        actor.id
      );
    }
    void Promise.all([
      notificationService.resolveDepartmentRecipients(createdOrder.currentDepartmentCode, null),
      notificationService.resolveCompletionRecipients(createdOrder.currentDepartmentCode, null, createdOrder.id),
    ]).then(([deptUsers, admins]) =>
      notificationService.notifyUsers(
        [...deptUsers, ...admins].filter((uid) => uid !== createdOrder.assignedToEmployeeId),
        {
          type: 'order_created',
          title: 'नयाँ अर्डर दर्ता भयो',
          message: `${actor.name || 'प्रयोगकर्ता'} ले नयाँ अर्डर ${createdOrder.orderNumber} (${createdOrder.jobTitle}) दर्ता गर्नुभयो।`,
          orderId: createdOrder.id,
          actionUrl: `/orders/${createdOrder.id}`,
          departmentCode: createdOrder.currentDepartmentCode,
        },
        actor.id
      )
    );
    return createdOrder;
  }

  async recordDraftedItem(type: DraftedItemType, title: string, detail?: Record<string, any>, orderNumber?: string) {
    requireDatabase();
    const repository = AppDataSource.getRepository(DraftedListEntity);
    return repository.save(repository.create({ type, title, orderNumber, detail: detail || {}, isConverted: false }));
  }

  async getDraftedLists(type?: DraftedItemType): Promise<DraftedListEntity[]> {
    requireDatabase();
    const repository = AppDataSource.getRepository(DraftedListEntity);
    return repository.find({ where: type ? { type } : {}, order: { createdAt: 'DESC' } });
  }

  /** Direct stage changes are disabled so callers cannot bypass the persisted workflow. */
  async updateOrderStatus(_id: string, _stage: JobOrderStage, _user?: AuthUser): Promise<JobOrderEntity> {
    throw new Error('Direct stage changes are disabled; use the workflow handoff endpoint');
  }

  async takeOrderOwnership(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const startedEvent = await AppDataSource.transaction(async (manager) => {
      const repository = manager.getRepository(JobOrderEntity);
      const order = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new Error('Order not found');
      if (order.status === 'completed' || order.stage === 'सम्पन्न') throw new Error('A completed order cannot be claimed');
      if (order.assignedToEmployeeId && order.assignedToEmployeeId !== actor.id && actor.role !== 'admin') {
        throw new Error('This task is already assigned to another employee');
      }
      const steps = await this.getTemplateSteps(manager, order.workflowTemplateId);
      const currentStep = steps.find((step) => step.department.code === order.currentDepartmentCode);
      if (!currentStep) throw new Error('The current department is not part of the selected workflow');
      if (actor.role !== 'admin' && currentStep.requiredRole && actor.role !== currentStep.requiredRole) {
        throw new Error(`Role '${currentStep.requiredRole}' is required to claim this workflow stage`);
      }
      const previousStatus = order.status;
      if (!order.assignedToEmployeeId || actor.role === 'admin') {
        order.assignedToEmployeeId = order.assignedToEmployeeId || actor.id;
        order.assignedToName = order.assignedToName || actor.name;
      }
      order.status = 'started';
      await repository.save(order);
      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId || actor.id, actorName: actor.name,
        department: order.currentDepartmentCode, activityType: 'ownership_taken', message: 'कामको जिम्मेवारी लिइयो (सुरु गरियो)।',
        fromStatus: previousStatus, toStatus: order.status,
      }));
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        jobTitle: order.jobTitle,
        departmentCode: order.currentDepartmentCode,
      };
    });
    void notificationService
      .resolveCompletionRecipients(startedEvent.departmentCode, null, startedEvent.orderId)
      .then((recipients) =>
        notificationService.notifyUsers(
          recipients,
          {
            type: 'task_started',
            title: 'काम सुरु गरियो',
            message: `${actor.name || 'कर्मचारी'} ले अर्डर ${startedEvent.orderNumber} (${startedEvent.jobTitle}) को जिम्मेवारी लिनुभएको छ।`,
            orderId: startedEvent.orderId,
            actionUrl: `/orders/${startedEvent.orderId}`,
            departmentCode: startedEvent.departmentCode,
          },
          actor.id
        )
      );
    return this.getOrderWithRelations(id);
  }

  async dropOrderOwnership(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const droppedEvent = await AppDataSource.transaction(async (manager) => {
      const repository = manager.getRepository(JobOrderEntity);
      const order = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new Error('Order not found');
      if (order.status === 'completed') throw new Error('A completed order cannot be left');
      if (order.status !== 'started' && !order.assignedToEmployeeId) throw new Error('This task is not started');
      if (actor.role !== 'admin' && order.assignedToEmployeeId && order.assignedToEmployeeId !== actor.id) {
        throw new Error('This task is not assigned to you');
      }
      const previousAssignee = order.assignedToEmployeeId;
      const previousStatus = order.status;
      order.assignedToEmployeeId = null;
      order.assignedToName = null;
      order.status = 'open';
      await repository.save(order);
      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: previousAssignee || undefined, actorName: actor.name,
        department: order.currentDepartmentCode, activityType: 'ownership_dropped', message: 'काम छोडियो र खुला सूचीमा फिर्ता गरियो।',
        fromStatus: previousStatus, toStatus: 'open',
      }));
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        jobTitle: order.jobTitle,
        departmentCode: order.currentDepartmentCode,
        previousAssigneeId: previousAssignee || null,
      };
    });

    void notificationService
      .resolveCompletionRecipients(droppedEvent.departmentCode, droppedEvent.previousAssigneeId, droppedEvent.orderId)
      .then((recipients) =>
        notificationService.notifyUsers(
          recipients,
          {
            type: 'task_dropped',
            title: 'काम छोडियो (अस्वीकृत)',
            message: `${actor.name || 'कर्मचारी'} ले अर्डर ${droppedEvent.orderNumber} (${droppedEvent.jobTitle}) छोडेर खुला सूचीमा फिर्ता गर्नुभएको छ।`,
            orderId: droppedEvent.orderId,
            actionUrl: `/orders/${droppedEvent.orderId}`,
            departmentCode: droppedEvent.departmentCode,
          },
          actor.id
        )
      );

    return this.getOrderWithRelations(id);
  }

  async moveOrderToNextDepartment(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    type MovedEvent = {
      type: 'process_moved' | 'order_completed';
      orderNumber: string;
      jobTitle: string;
      orderId: string;
      nextDepartmentCode?: string;
      nextDepartmentName?: string;
      nextRequiredRole?: string | null;
      previousDepartmentCode: string;
      previousAssigneeId?: string | null;
    };

    const movedEvent: MovedEvent | null = await AppDataSource.transaction(async (manager): Promise<MovedEvent | null> => {
      const repository = manager.getRepository(JobOrderEntity);
      const order = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new Error('Order not found');
      if (order.status === 'completed') throw new Error('This order is already completed');
      if (!order.assignedToEmployeeId) throw new Error('Assign or claim this task before moving it');
      if (order.assignedToEmployeeId !== actor.id && actor.role !== 'admin') {
        throw new Error('Only the assigned employee can move this task');
      }
      const steps = await this.getTemplateSteps(manager, order.workflowTemplateId);
      const currentIndex = steps.findIndex((step) => step.department.code === order.currentDepartmentCode);
      if (currentIndex < 0) throw new Error('The current department is not part of the selected workflow');
      const currentStep = steps[currentIndex];
      if (actor.role !== 'admin' && currentStep.requiredRole && actor.role !== currentStep.requiredRole) {
        throw new Error(`Role '${currentStep.requiredRole}' is required to hand off this workflow stage`);
      }

      const previousStatus = order.status;
      const previousDepartment = order.currentDepartmentCode;
      const previousAssignee = order.assignedToEmployeeId;
      const nextStep = steps[currentIndex + 1];
      let activityType: OrderActivityType;
      let message: string;
      let event: MovedEvent;
      if (nextStep) {
        order.currentDepartmentCode = nextStep.department.code;
        order.stage = this.stageForDepartment(nextStep.department);
        order.status = 'open';
        activityType = 'department_moved';
        message = 'काम कार्यप्रवाहको अर्को विभागमा पठाइयो।';
        event = {
          type: 'process_moved',
          orderId: order.id,
          orderNumber: order.orderNumber,
          jobTitle: order.jobTitle,
          nextDepartmentCode: nextStep.department.code,
          nextDepartmentName: nextStep.department.nameNepali,
          nextRequiredRole: nextStep.requiredRole || null,
          previousDepartmentCode: previousDepartment,
          previousAssigneeId: previousAssignee,
        };
      } else {
        order.status = 'completed';
        order.stage = 'सम्पन्न';
        activityType = 'order_completed';
        message = 'अन्तिम कार्यप्रवाह चरणमा अर्डर सम्पन्न गरियो।';
        event = {
          type: 'order_completed',
          orderId: order.id,
          orderNumber: order.orderNumber,
          jobTitle: order.jobTitle,
          previousDepartmentCode: previousDepartment,
          previousAssigneeId: previousAssignee,
        };
      }
      order.assignedToEmployeeId = null;
      order.assignedToName = null;
      await repository.save(order);
      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: previousAssignee, actorName: actor.name,
        department: nextStep?.department.code || previousDepartment, activityType, message,
        fromDepartment: previousDepartment, toDepartment: nextStep?.department.code,
        fromStatus: previousStatus, toStatus: order.status,
      }));
      return event;
    });
    if (movedEvent) {
      const ev = movedEvent;
      if (ev.type === 'process_moved' && ev.nextDepartmentCode) {
        void Promise.all([
          notificationService.resolveDepartmentRecipients(ev.nextDepartmentCode, ev.nextRequiredRole),
          notificationService.resolveCompletionRecipients(ev.previousDepartmentCode, ev.previousAssigneeId, ev.orderId),
        ]).then(([deptUsers, stakeholders]) =>
          notificationService.notifyUsers(
            [...deptUsers, ...stakeholders],
            {
              type: 'process_moved',
              title: `नयाँ काम प्राप्त भयो (${ev.nextDepartmentName || ev.nextDepartmentCode})`,
              message: `अर्डर ${ev.orderNumber} (${ev.jobTitle}) अर्को विभाग (${ev.nextDepartmentName || ev.nextDepartmentCode}) मा पठाइएको छ।`,
              orderId: ev.orderId,
              actionUrl: `/orders/${ev.orderId}`,
              departmentCode: ev.nextDepartmentCode,
            },
            actor.id
          )
        );
      } else if (ev.type === 'order_completed') {
        void notificationService
          .resolveCompletionRecipients(ev.previousDepartmentCode, ev.previousAssigneeId, ev.orderId)
          .then((recipients) =>
            notificationService.notifyUsers(
              recipients,
              {
                type: 'task_completed',
                title: 'अर्डर सम्पन्न भयो',
                message: `अर्डर ${ev.orderNumber} (${ev.jobTitle}) सफलतापूर्वक सम्पन्न भएको छ।`,
                orderId: ev.orderId,
                actionUrl: `/orders/${ev.orderId}`,
                departmentCode: ev.previousDepartmentCode,
              },
              actor.id
            )
          );
      }
    }
    return this.getOrderWithRelations(id);
  }

  async partialAdvanceOrder(
    id: string,
    remarks: string,
    partialQuantity: number | undefined,
    user?: AuthUser,
  ): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const message = remarks?.trim();
    if (!message) throw new Error('Remarks are required for a partial completion');
    if (partialQuantity !== undefined && (!Number.isInteger(partialQuantity) || partialQuantity <= 0)) {
      throw new Error('Partial quantity must be a positive whole number');
    }

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    let childId = '';

    try {
      await queryRunner.startTransaction();
      const repository = queryRunner.manager.getRepository(JobOrderEntity);
      const parent = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!parent) throw new Error('Order not found');
      if (parent.isPartial) throw new Error('Create partial batches from the original order');
      if (parent.status === 'completed') throw new Error('A completed order cannot be partially advanced');
      if (!parent.assignedToEmployeeId) throw new Error('Assign or claim this task before partially advancing it');
      if (parent.assignedToEmployeeId !== actor.id && actor.role !== 'admin') {
        throw new Error('Only the assigned employee can partially advance this task');
      }
      if (partialQuantity !== undefined && partialQuantity > parent.quantity) {
        throw new Error('Partial quantity cannot exceed the order quantity');
      }

      const steps = await this.getTemplateSteps(queryRunner.manager, parent.workflowTemplateId);
      const currentIndex = steps.findIndex((step) => step.department.code === parent.currentDepartmentCode);
      if (currentIndex < 0) throw new Error('The current department is not part of the selected workflow');
      const currentStep = steps[currentIndex];
      if (actor.role !== 'admin' && currentStep.requiredRole && actor.role !== currentStep.requiredRole) {
        throw new Error(`Role '${currentStep.requiredRole}' is required to partially hand off this workflow stage`);
      }
      const nextStep = steps[currentIndex + 1];
      if (!nextStep) throw new Error('The order is already at the final workflow stage');

      // The locked parent row serializes suffix allocation for concurrent partial advances.
      const suffixRows: Array<{ batch_suffix: string | null }> = await queryRunner.query(
        `SELECT "batch_suffix" FROM "job_orders" WHERE "parent_order_id" = $1`,
        [parent.id],
      );
      const nextBatchNumber = suffixRows.reduce((maximum, row) => {
        const match = row.batch_suffix?.match(/^-P(\d+)$/);
        return match ? Math.max(maximum, Number(match[1])) : maximum;
      }, 0) + 1;
      const batchSuffix = `-P${nextBatchNumber}`;

      const child = repository.create({
        orderNumber: `${parent.orderNumber}${batchSuffix}`,
        trackingCode: `${parent.trackingCode}${batchSuffix}`,
        parentOrderId: parent.id,
        isPartial: true,
        batchSuffix,
        orderTypeId: parent.orderTypeId,
        workflowTemplateId: parent.workflowTemplateId,
        customerId: parent.customerId,
        jobTitle: parent.jobTitle,
        customerName: parent.customerName,
        phone: parent.phone,
        paperType: parent.paperType,
        quantity: partialQuantity ?? parent.quantity,
        stage: this.stageForDepartment(nextStep.department),
        currentDepartmentCode: nextStep.department.code,
        status: 'started',
        priority: parent.priority,
        deliveryDate: parent.deliveryDate,
        productionItems: parent.productionItems ? JSON.parse(JSON.stringify(parent.productionItems)) : [],
        extraProductionDetails: parent.extraProductionDetails
          ? JSON.parse(JSON.stringify(parent.extraProductionDetails))
          : {},
        assignedToEmployeeId: null,
        customWorkflowStages: parent.customWorkflowStages
          ? JSON.parse(JSON.stringify(parent.customWorkflowStages))
          : [],
        notes: parent.notes,
      });
      const savedChild = await repository.save(child);

      const activityRepository = queryRunner.manager.getRepository(OrderActivityEntity);
      await activityRepository.save([
        this.createActivity(queryRunner.manager, {
          orderId: parent.id,
          actorUserId: actor.id,
          assignedEmployeeId: parent.assignedToEmployeeId,
          actorName: actor.name,
          department: parent.currentDepartmentCode,
          activityType: 'partial_dispatched',
          message,
          fromDepartment: parent.currentDepartmentCode,
          toDepartment: nextStep.department.code,
          fromStatus: parent.status,
          toStatus: parent.status,
        }),
        this.createActivity(queryRunner.manager, {
          orderId: savedChild.id,
          actorUserId: actor.id,
          assignedEmployeeId: null,
          actorName: actor.name,
          department: nextStep.department.code,
          activityType: 'partial_received',
          message: `आंशिक ब्याच ${savedChild.orderNumber} प्राप्त भयो (${savedChild.quantity} थान)।`,
          fromDepartment: parent.currentDepartmentCode,
          toDepartment: nextStep.department.code,
          fromStatus: parent.status,
          toStatus: savedChild.status,
        }),
      ]);

      childId = savedChild.id;
      await queryRunner.commitTransaction();

      void Promise.all([
        notificationService.resolveDepartmentRecipients(nextStep.department.code, nextStep.requiredRole || null),
        notificationService.resolveCompletionRecipients(parent.currentDepartmentCode, parent.assignedToEmployeeId, parent.id),
      ]).then(([deptUsers, stakeholders]) =>
        notificationService.notifyUsers(
          [...deptUsers, ...stakeholders],
          {
            type: 'partial_received',
            title: `आंशिक ब्याच प्राप्त भयो (${nextStep.department.nameNepali})`,
            message: `आंशिक ब्याच ${savedChild.orderNumber} (${savedChild.quantity} थान) ${nextStep.department.nameNepali} विभागमा पठाइएको छ।`,
            orderId: savedChild.id,
            actionUrl: `/orders/${savedChild.id}`,
            departmentCode: nextStep.department.code,
          },
          actor.id
        )
      );
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    return this.getOrderWithRelations(childId);
  }

  async assignOrder(
    id: string,
    target: string | { employeeId?: string; assignedToName?: string },
    user?: AuthUser
  ): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const employeeId = typeof target === 'string' ? target : target?.employeeId;
    const assignedToNameInput = typeof target === 'string' ? undefined : target?.assignedToName?.trim();

    if (!employeeId && !assignedToNameInput) {
      throw new Error('जिम्मेवार कर्मचारी वा मेसिन धनी छान्नुहोस्');
    }
    if (employeeId && !isValidUuid(employeeId)) {
      throw new Error('A valid employee is required');
    }

    type AssignedEvent = {
      employeeId: string;
      orderId: string;
      orderNumber: string;
      jobTitle: string;
      departmentCode: string;
    };

    const assignedEvent: AssignedEvent | null = await AppDataSource.transaction(async (manager): Promise<AssignedEvent | null> => {
      let employee: EmployeeEntity | null = null;
      if (employeeId) {
        employee = await manager.getRepository(EmployeeEntity).findOne({
          where: { id: employeeId, isActive: true },
          relations: ['roleRecord'],
        });
        if (!employee) throw new Error('Employee not found');
      }

      const repository = manager.getRepository(JobOrderEntity);
      const order = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) throw new Error('Order not found');
      if (order.status === 'completed') throw new Error('A completed order cannot be assigned');

      const previousStatus = order.status;
      let event: AssignedEvent | null = null;
      if (employee) {
        order.assignedToEmployeeId = employee.id;
        order.assignedToName = employee.nameNepali;
        event = {
          employeeId: employee.id,
          orderId: order.id,
          orderNumber: order.orderNumber,
          jobTitle: order.jobTitle,
          departmentCode: order.currentDepartmentCode,
        };
      } else {
        order.assignedToEmployeeId = null;
        order.assignedToName = assignedToNameInput || null;
      }

      await repository.save(order);
      await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id,
        actorUserId: actor.id,
        assignedEmployeeId: employee?.id,
        actorName: actor.name,
        department: order.currentDepartmentCode,
        activityType: 'task_assigned',
        message: `काम तोकियो: ${order.assignedToName || ''}`,
        fromStatus: previousStatus,
        toStatus: order.status,
      }));
      return event;
    });
    if (assignedEvent) {
      const ev = assignedEvent;
      void notificationService.notifyUsers(
        [ev.employeeId],
        {
          type: 'task_assigned',
          title: 'तपाईंलाई काम तोकियो',
          message: `अर्डर ${ev.orderNumber} (${ev.jobTitle}) तपाईंलाई तोकिएको छ।`,
          orderId: ev.orderId,
          actionUrl: `/orders/${ev.orderId}`,
          departmentCode: ev.departmentCode,
        },
        actor.id
      );
    }
    return this.getOrderWithRelations(id);
  }

  async recordDispatchGenerated(id: string, user?: AuthUser): Promise<OrderActivityEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const { activity, orderNumber, jobTitle, departmentCode, assigneeId } = await AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({ where: { id }, lock: { mode: 'pessimistic_read' } });
      if (!order) throw new Error('Order not found');
      if (!order.assignedToEmployeeId) throw new Error('Assign or claim this task before generating dispatch');
      if (order.assignedToEmployeeId !== actor.id && actor.role !== 'admin') throw new Error('Only the assigned employee can generate dispatch');
      const steps = await this.getTemplateSteps(manager, order.workflowTemplateId);
      if (steps[steps.length - 1].department.code !== order.currentDepartmentCode) {
        throw new Error('Dispatch can be generated only at the final workflow stage');
      }
      const savedActivity = await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId,
        actorName: actor.name, department: order.currentDepartmentCode, activityType: 'dispatch_generated',
        message: 'अर्डरको डिस्प्याच तयार गरियो।', toStatus: order.status,
      }));
      return {
        activity: savedActivity,
        orderNumber: order.orderNumber,
        jobTitle: order.jobTitle,
        departmentCode: order.currentDepartmentCode,
        assigneeId: order.assignedToEmployeeId,
      };
    });
    void notificationService
      .resolveCompletionRecipients(departmentCode, assigneeId, id)
      .then((recipients) =>
        notificationService.notifyUsers(
          recipients,
          {
            type: 'dispatch_generated',
            title: 'डिस्प्याच तयार गरियो',
            message: `${actor.name || 'कर्मचारी'} ले अर्डर ${orderNumber} (${jobTitle}) को डिस्प्याच तयार गर्नुभएको छ।`,
            orderId: id,
            actionUrl: `/orders/${id}`,
            departmentCode,
          },
          actor.id
        )
      );
    return activity;
  }

  async recordPdfDownloaded(id: string, user?: AuthUser): Promise<OrderActivityEntity> {
    requireDatabase();
    const actor = requireUser(user);
    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOneBy({ id });
      if (!order) throw new Error('Order not found');
      return manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId,
        actorName: actor.name, department: order.currentDepartmentCode, activityType: 'pdf_downloaded',
        message: 'जब अर्डरको पीडीएफ डाउनलोड गरियो।', toStatus: order.status,
      }));
    });
  }

  async addOrderNote(id: string, note: string, user?: AuthUser): Promise<OrderActivityEntity> {
    requireDatabase();
    const actor = requireUser(user);
    const message = note?.trim();
    if (!message) throw new Error('A note is required');
    const { activity, orderNumber, jobTitle, departmentCode, assigneeId } = await AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOneBy({ id });
      if (!order) throw new Error('Order not found');
      const savedActivity = await manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId,
        actorName: actor.name, department: order.currentDepartmentCode, activityType: 'note_added', message,
        toStatus: order.status,
      }));
      return {
        activity: savedActivity,
        orderNumber: order.orderNumber,
        jobTitle: order.jobTitle,
        departmentCode: order.currentDepartmentCode,
        assigneeId: order.assignedToEmployeeId,
      };
    });
    void notificationService
      .resolveCompletionRecipients(departmentCode, assigneeId, id)
      .then((recipients) =>
        notificationService.notifyUsers(
          recipients,
          {
            type: 'note_added',
            title: `नयाँ टिप्पणी (${orderNumber})`,
            message: `${actor.name || 'प्रयोगकर्ता'}: ${message}`,
            orderId: id,
            actionUrl: `/orders/${id}`,
            departmentCode,
          },
          actor.id
        )
      );
    return activity;
  }

  async getOrderActivities(identifier: string): Promise<OrderActivityEntity[]> {
    requireDatabase();
    let orderId = identifier;
    if (!isValidUuid(identifier)) {
      const order = await this.getOrderById(identifier);
      if (!order) return [];
      orderId = order.id;
    }
    return AppDataSource.getRepository(OrderActivityEntity).find({
      where: { orderId },
      relations: ['assignedEmployee', 'departmentRecord', 'fromDepartmentRecord', 'toDepartmentRecord'],
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  private checkOrderFulfilled(order: JobOrderEntity, dispatches: DispatchOrderEntity[]): boolean {
    if (!dispatches || dispatches.length === 0) return false;

    const totalDispatched = dispatches.reduce((sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch), 0);
    const orderQty = Number(order.quantity) || 0;

    // Check item-level fulfillment if order has productionItems
    const prodItems = Array.isArray(order.productionItems) ? order.productionItems : [];
    const itemsWithQty = prodItems.filter((item) => {
      const q = Number(item.quantity);
      return !isNaN(q) && q > 0;
    });

    if (itemsWithQty.length > 0) {
      for (const item of itemsWithQty) {
        const requiredQty = Number(item.quantity);
        const itemDesc = (item.description || item.product || '').trim().toLowerCase();

        let dispatchedItemQty = 0;
        for (const d of dispatches) {
          if (getPersistedDispatchQuantity(d) <= 0) continue;
          for (const dItem of (d.items || [])) {
            const dProd = (dItem.product || (dItem as any).description || '').trim().toLowerCase();
            if (dProd === itemDesc || dProd.includes(itemDesc) || itemDesc.includes(dProd)) {
              dispatchedItemQty += (Number(dItem.quantity) || 0);
            }
          }
        }

        if (dispatchedItemQty < requiredQty) {
          return false;
        }
      }
    }

    if (orderQty > 0 && totalDispatched < orderQty) {
      return false;
    }

    return true;
  }

  async checkAndFulfillParentOrder(
    parentOrderId: string,
    manager: EntityManager,
    actorName?: string,
    actorId?: string
  ): Promise<boolean> {
    const orderRepo = manager.getRepository(JobOrderEntity);
    const parent = await orderRepo.findOne({
      where: { id: parentOrderId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!parent || parent.status === 'completed' || parent.stage === 'सम्पन्न') {
      return false;
    }

    const children = await orderRepo.find({ where: { parentOrderId: parent.id } });
    const allTreeIds = [parent.id, ...children.map((c) => c.id)];

    const dispatches = await manager.getRepository(DispatchOrderEntity)
      .createQueryBuilder('d')
      .where('d.order_id IN (:...ids)', { ids: allTreeIds })
      .getMany();

    if (this.checkOrderFulfilled(parent, dispatches)) {
      parent.status = 'completed';
      parent.stage = 'सम्पन्न';
      await orderRepo.save(parent);

      await manager.getRepository(OrderActivityEntity).save(
        this.createActivity(manager, {
          orderId: parent.id,
          actorUserId: actorId || undefined,
          actorName: actorName || 'प्रणाली',
          department: parent.currentDepartmentCode,
          activityType: 'order_completed',
          message: 'आंशिक डिस्प्याचहरूबाट सबै सामग्री तथा परिमाण आपूर्ति भएकाले मूल अर्डर स्वतः सम्पन्न भयो।',
          toStatus: 'completed',
        })
      );
      void notificationService
        .resolveCompletionRecipients(parent.currentDepartmentCode, parent.assignedToEmployeeId, parent.id)
        .then((recipients) =>
          notificationService.notifyUsers(
            recipients,
            {
              type: 'task_completed',
              title: 'मूल अर्डर स्वतः सम्पन्न भयो',
              message: `आंशिक डिस्प्याच पूरा भएकाले अर्डर ${parent.orderNumber} (${parent.jobTitle}) सम्पन्न भयो।`,
              orderId: parent.id,
              actionUrl: `/orders/${parent.id}`,
              departmentCode: parent.currentDepartmentCode,
            },
            actorId || null
          )
        );
      return true;
    }
    return false;
  }

  async syncFulfilledParentOrders(): Promise<void> {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) return;
    try {
      const orderRepo = AppDataSource.getRepository(JobOrderEntity);
      const uncompletedParents = await orderRepo.find({
        where: { isPartial: false, status: Not('completed') },
      });
      for (const parent of uncompletedParents) {
        if (parent.stage === 'सम्पन्न') continue;
        const children = await orderRepo.find({ where: { parentOrderId: parent.id } });
        if (!children.length) continue;
        const allIds = [parent.id, ...children.map((c) => c.id)];
        const dispatches = await AppDataSource.getRepository(DispatchOrderEntity)
          .createQueryBuilder('d')
          .where('d.order_id IN (:...ids)', { ids: allIds })
          .getMany();
        if (dispatches.length > 0 && this.checkOrderFulfilled(parent, dispatches)) {
          parent.status = 'completed';
          parent.stage = 'सम्पन्न';
          await orderRepo.save(parent);
          await AppDataSource.getRepository(OrderActivityEntity).save(
            AppDataSource.getRepository(OrderActivityEntity).create({
              orderId: parent.id,
              department: parent.currentDepartmentCode,
              activityType: 'order_completed',
              message: 'आंशिक डिस्प्याचहरूबाट सबै सामग्री तथा परिमाण आपूर्ति भएकाले मूल अर्डर स्वतः सम्पन्न भयो।',
              toStatus: 'completed',
            })
          );
          void notificationService
            .resolveCompletionRecipients(parent.currentDepartmentCode, parent.assignedToEmployeeId, parent.id)
            .then((recipients) =>
              notificationService.notifyUsers(
                recipients,
                {
                  type: 'task_completed',
                  title: 'मूल अर्डर स्वतः सम्पन्न भयो',
                  message: `आंशिक डिस्प्याच पूरा भएकाले अर्डर ${parent.orderNumber} (${parent.jobTitle}) सम्पन्न भयो।`,
                  orderId: parent.id,
                  actionUrl: `/orders/${parent.id}`,
                  departmentCode: parent.currentDepartmentCode,
                },
                null
              )
            );
        }
      }
    } catch {
      // ignore sync errors during read
    }
  }

  async createDispatchOrder(
    orderId: string,
    payload: Partial<DispatchOrderEntity> & { markCompleted?: boolean; draftId?: string },
    user?: AuthUser
  ): Promise<DispatchOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);

    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({
        where: { id: orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new Error('Order not found');
      const dispatchRepo = manager.getRepository(DispatchOrderEntity);
      const partialOrders = await manager.getRepository(JobOrderEntity).find({ where: { parentOrderId: order.id }, select: { id: true } });
      const relatedOrderIds = [order.id, ...partialOrders.map((partialOrder) => partialOrder.id)];
      const priorDispatches = await dispatchRepo.find({ where: { orderId: In(relatedOrderIds) } });
      const priorDispatchedQuantity = priorDispatches.reduce(
        (sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch),
        0
      );
      const originalOrderQuantity = Number(order.quantity) || 0;
      const remainingQuantity = Math.max(0, originalOrderQuantity - priorDispatchedQuantity);
      const todayBs = ADToBS(new Date().toISOString().slice(0, 10));
      const dispatchDate = payload.dispatchDate?.trim() || todayBs;
      const createdByName = payload.createdByName?.trim() || actor.name || 'प्रशासक';
      if (!dispatchDate || !createdByName) {
        throw new Error('मिति र जारी गर्ने व्यक्ति आवश्यक छन्');
      }
      const dispatchItems = payload.items && payload.items.length > 0 ? payload.items : [{
        sn: 1,
        product: order.jobTitle,
        quantity: payload.totalQuantity ?? remainingQuantity,
        unit: 'थान',
        rate: '',
        amount: '',
        remarks: '',
      }];
      if (dispatchItems.some((item) => !String(item.product || '').trim())) {
        throw new Error('प्रत्येक सामग्रीको विवरण आवश्यक छ');
      }
      const itemQuantities = dispatchItems.map((item) => Number(item.quantity));
      if (itemQuantities.some((quantity) => !Number.isFinite(quantity) || quantity <= 0)) {
        throw new Error('प्रत्येक डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
      }
      const totalQuantity = itemQuantities.reduce((sum, quantity) => sum + quantity, 0);
      if (!Number.isFinite(totalQuantity) || totalQuantity <= 0) {
        throw new Error('डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
      }
      if (payload.totalQuantity !== undefined && payload.totalQuantity !== null) {
        const requestedQuantity = Number(payload.totalQuantity);
        if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
          throw new Error('डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
        }
        if (Math.abs(requestedQuantity - totalQuantity) > 0.01) {
          throw new Error('डिस्प्याचको कुल परिमाण सामग्रीको परिमाणसँग मिलेन');
        }
      }
      if (totalQuantity > remainingQuantity) {
        throw new Error(`डिस्प्याच परिमाण बाँकी ${remainingQuantity} भन्दा बढी हुन सक्दैन`);
      }
      if ((order.status === 'completed' || order.stage === 'सम्पन्न') && remainingQuantity <= 0) {
        throw new Error('सम्पन्न भइसकेको अर्डरमा थप डिस्प्याच सिर्जना गर्न मिल्दैन');
      }

      // Resolve selected CompanyEntity (or default company) for independent Chalani numbering
      const companyRepo = manager.getRepository(CompanyEntity);
      let selectedCompany: CompanyEntity | null = null;
      if (payload.companyId && !isValidUuid(payload.companyId)) {
        throw new Error('छानिएको कम्पनीको परिचय मान्य छैन');
      }
      if (payload.companyId) {
        selectedCompany = await companyRepo.findOne({ where: { id: payload.companyId } });
        if (!selectedCompany) throw new Error('छानिएको कम्पनी फेला परेन');
      }
      if (!selectedCompany) {
        selectedCompany = await companyRepo.findOne({ where: { isDefault: true, isActive: true } })
          || await companyRepo.findOne({ where: { isActive: true }, order: { createdAt: 'ASC' } });
      }

      const dispatchPrefix = selectedCompany?.dispatchPrefix ?? 'DB-२०८१-';
      const dispatchSuffix = selectedCompany?.dispatchSuffix ?? '';
      const padLength = Math.max(1, Number(selectedCompany?.dispatchSnPad) || 3);

      // Atomic sequential dispatch number generation per company
      const toNepaliDigits = (num: number | string) =>
        String(num).replace(/[0-9]/g, (d) => ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'][parseInt(d, 10)]);

      let dispatchNumber = payload.dispatchNumber?.trim();
      let chalaniSeq: number | null = null;
      const draftId = payload.draftId;
      const existingDraft = draftId
        ? await dispatchRepo.findOne({
          where: { id: draftId, orderId: order.id, status: 'draft' },
          lock: { mode: 'pessimistic_write' },
        })
        : null;
      if (draftId && !existingDraft) throw new Error('सेभ गरिएको चलानी मस्यौदा फेला परेन');
      if (!dispatchNumber) {
        if (selectedCompany) {
          const seqResult = await manager.query(
            `INSERT INTO "company_chalani_sequences" ("company_id", "last_number", "updated_at")
             VALUES ($1, 1, NOW())
             ON CONFLICT ("company_id")
             DO UPDATE SET "last_number" = "company_chalani_sequences"."last_number" + 1, "updated_at" = NOW()
             RETURNING "last_number";`,
            [selectedCompany.id]
          );
          chalaniSeq = Number(seqResult[0]?.last_number) || 1;
          const padded = toNepaliDigits(String(chalaniSeq).padStart(padLength, '0'));
          dispatchNumber = `${dispatchPrefix}${padded}${dispatchSuffix}`;
        } else {
          const seqResult = await manager.query("SELECT nextval('dispatch_order_number_seq') AS val;");
          const seqVal = Number(seqResult[0]?.val) || Date.now();
          chalaniSeq = seqVal;
          const padded = toNepaliDigits(String(seqVal).padStart(padLength, '0'));
          dispatchNumber = `${dispatchPrefix}${padded}${dispatchSuffix}`;
        }
      } else {
        dispatchNumber = toNepaliDigits(dispatchNumber);
      }

      let createdByUserId: string | null = null;
      if (actor.id && isValidUuid(actor.id)) {
        const emp = await manager.getRepository(EmployeeEntity).findOne({ where: { id: actor.id } });
        if (emp) createdByUserId = emp.id;
      }

      const dispatchFields: Partial<DispatchOrderEntity> = {
        orderId: order.id,
        companyId: selectedCompany?.id || payload.companyId || null,
        chalaniSeq,
        dispatchNumber,
        dispatchDate,
        createdByUserId,
        createdByName,
        transportMode: payload.transportMode || 'सडक (Road)',
        vehicleNumber: payload.vehicleNumber ?? null,
        driverName: payload.driverName ?? null,
        driverPhone: payload.driverPhone ?? null,
        notes: payload.notes ?? null,
        receiverSignatureName: payload.receiverSignatureName ?? null,
        authorizedSignatureName: payload.authorizedSignatureName || selectedCompany?.authorizedSignatoryName || actor.name || 'अधिकारिक प्रतिनिधि',
        totalQuantity,
        status: 'issued',
        items: dispatchItems,
      };
      const dispatch = existingDraft
        ? Object.assign(existingDraft, dispatchFields)
        : dispatchRepo.create(dispatchFields);

      let savedDispatch: DispatchOrderEntity;
      try {
        savedDispatch = await dispatchRepo.save(dispatch);
      } catch (error: any) {
        if (error?.driverError?.code === '23505' || error?.code === '23505') {
          throw new Error('यो चलानी नम्बर पहिले नै प्रयोग भएको छ। नयाँ नम्बर राखेर पुनः प्रयास गर्नुहोस्।');
        }
        throw error;
      }

      // The locked order and transaction already loaded every prior dispatch; reuse them
      // instead of issuing a second full dispatch query after the insert.
      const allDispatches = [...priorDispatches.filter((dispatch) => dispatch.id !== savedDispatch.id), savedDispatch];
      const accumulatedDispatched = allDispatches.reduce(
        (sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch),
        0
      );
      const isFullyDispatched = accumulatedDispatched >= originalOrderQuantity;

      // Keep the existing order status vocabulary: started represents an order
      // with some issued quantity; completed is reserved for full fulfillment.
      const priorStatus = order.status;
      const priorStage = order.stage;
      if (isFullyDispatched) {
        order.status = 'completed';
        order.stage = 'सम्पन्न';
      } else if (accumulatedDispatched > 0) {
        order.status = 'started';
      }
      if (order.status !== priorStatus || order.stage !== priorStage) {
        await manager.getRepository(JobOrderEntity).save(order);
      }

      // Record activity in timeline within the same transaction
      await manager.getRepository(OrderActivityEntity).save(
        this.createActivity(manager, {
          orderId: order.id,
          actorUserId: createdByUserId || undefined,
          assignedEmployeeId: order.assignedToEmployeeId,
          actorName: actor.name,
          department: order.currentDepartmentCode,
          activityType: 'dispatch_generated',
          message: isFullyDispatched
            ? `डिस्प्याच चलानी बिल (${dispatchNumber}) जारी गरियो। कुल परिमाण (${accumulatedDispatched}/${order.quantity} थान) सम्पन्न भयो।`
            : `आंशिक डिस्प्याच चलानी बिल (${dispatchNumber}) जारी गरियो। परिमाण: ${totalQuantity}/${order.quantity} थान (बाँकी ${Math.max(0, Number(order.quantity) - accumulatedDispatched)} थान)।`,
          toStatus: order.status,
        })
      );

      // If this order is a partial order, automatically complete the main order if quantities and items are fulfilled!
      if (order.parentOrderId) {
        await this.checkAndFulfillParentOrder(order.parentOrderId, manager, actor.name, createdByUserId || undefined);
      }

      if (isFullyDispatched && priorStatus !== 'completed') {
        void notificationService
          .resolveCompletionRecipients(order.currentDepartmentCode, order.assignedToEmployeeId, order.id)
          .then((recipients) =>
            notificationService.notifyUsers(
              recipients,
              {
                type: 'task_completed',
                title: 'अर्डर सम्पन्न भयो (डिस्प्याच पूरा)',
                message: `अर्डर ${order.orderNumber} (${order.jobTitle}) पूर्ण रूपमा डिस्प्याच भई सम्पन्न भएको छ।`,
                orderId: order.id,
                actionUrl: `/orders/${order.id}`,
                departmentCode: order.currentDepartmentCode,
              },
              createdByUserId || null
            )
          );
      } else {
        void notificationService
          .resolveCompletionRecipients(order.currentDepartmentCode, order.assignedToEmployeeId, order.id)
          .then((recipients) =>
            notificationService.notifyUsers(
              recipients,
              {
                type: 'dispatch_generated',
                title: 'आंशिक डिस्प्याच जारी गरियो',
                message: `अर्डर ${order.orderNumber} (${order.jobTitle}) को डिस्प्याच बिल (${dispatchNumber}) जारी गरियो (${totalQuantity}/${order.quantity} थान)।`,
                orderId: order.id,
                actionUrl: `/orders/${order.id}`,
                departmentCode: order.currentDepartmentCode,
              },
              createdByUserId || null
            )
          );
      }

      return savedDispatch;
    });
  }

  async getDispatchOrdersByOrderId(orderId: string): Promise<DispatchOrderEntity[]> {
    requireDatabase();
    const orderRepo = AppDataSource.getRepository(JobOrderEntity);
    const order = await orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      return AppDataSource.getRepository(DispatchOrderEntity).find({
        where: { orderId, status: Not('draft') },
        relations: ['order', 'company'],
        order: { createdAt: 'DESC' },
      });
    }

    // Find all child partial orders if this is a parent order
    const children = await orderRepo.find({ where: { parentOrderId: order.id } });
    const allIds = [order.id, ...children.map((c) => c.id)];

    return AppDataSource.getRepository(DispatchOrderEntity).find({
      where: { orderId: In(allIds), status: Not('draft') },
      relations: ['order', 'company'],
      order: { createdAt: 'DESC' },
    });
  }

  async getDispatchDraftByOrderId(orderId: string): Promise<DispatchOrderEntity | null> {
    requireDatabase();
    return AppDataSource.getRepository(DispatchOrderEntity).findOne({
      where: { orderId, status: 'draft' },
      relations: ['company'],
      order: { updatedAt: 'DESC' },
    });
  }

  async saveDispatchDraft(
    orderId: string,
    payload: Partial<DispatchOrderEntity>,
    user?: AuthUser
  ): Promise<DispatchOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);

    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({
        where: { id: orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new Error('अर्डर फेला परेन');

      const dispatchRepo = manager.getRepository(DispatchOrderEntity);
      const partialOrders = await manager.getRepository(JobOrderEntity).find({ where: { parentOrderId: order.id }, select: { id: true } });
      const relatedOrderIds = [order.id, ...partialOrders.map((partialOrder) => partialOrder.id)];
      const priorDispatches = await dispatchRepo.find({ where: { orderId: In(relatedOrderIds) } });
      const alreadyDispatched = priorDispatches.reduce((sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch), 0);
      const remaining = Math.max(0, Number(order.quantity) - alreadyDispatched);
      const items = payload.items?.length ? payload.items : [{
        sn: 1,
        product: order.jobTitle,
        quantity: payload.totalQuantity ?? remaining,
        unit: 'थान',
      }];
      if (items.some((item) => !String(item.product || '').trim())) {
        throw new Error('प्रत्येक सामग्रीको विवरण आवश्यक छ');
      }
      const itemQuantities = items.map((item) => Number(item.quantity));
      if (itemQuantities.some((quantity) => !Number.isFinite(quantity) || quantity <= 0)) {
        throw new Error('प्रत्येक डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
      }
      const totalQuantity = itemQuantities.reduce((sum, quantity) => sum + quantity, 0);
      if (!Number.isFinite(totalQuantity) || totalQuantity <= 0) {
        throw new Error('डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
      }
      if (payload.totalQuantity !== undefined && payload.totalQuantity !== null) {
        const requestedQuantity = Number(payload.totalQuantity);
        if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
          throw new Error('डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
        }
        if (Math.abs(requestedQuantity - totalQuantity) > 0.01) {
          throw new Error('डिस्प्याचको कुल परिमाण सामग्रीको परिमाणसँग मिलेन');
        }
      }
      if (totalQuantity > Number(order.quantity)) {
        throw new Error(`डिस्प्याच परिमाण मूल अर्डर परिमाण ${Number(order.quantity)} भन्दा बढी हुन सक्दैन`);
      }
      if (totalQuantity > remaining) {
        throw new Error(`डिस्प्याच परिमाण बाँकी ${remaining} भन्दा बढी हुन सक्दैन`);
      }

      const existingDraft = await dispatchRepo.findOne({
        where: { orderId: order.id, status: 'draft' },
        lock: { mode: 'pessimistic_write' },
      });
      const todayBs = ADToBS(new Date().toISOString().slice(0, 10));
      const selectedCompanyId = payload.companyId || order.companyId || null;
      if (selectedCompanyId && !isValidUuid(selectedCompanyId)) throw new Error('छानिएको कम्पनीको परिचय मान्य छैन');
      if (selectedCompanyId) {
        const company = await manager.getRepository(CompanyEntity).findOne({ where: { id: selectedCompanyId } });
        if (!company) throw new Error('छानिएको कम्पनी फेला परेन');
      }
      let createdByUserId: string | null = null;
      if (actor.id && isValidUuid(actor.id)) {
        const employee = await manager.getRepository(EmployeeEntity).findOne({ where: { id: actor.id } });
        if (employee) createdByUserId = employee.id;
      }
      const draftFields: Partial<DispatchOrderEntity> = {
        orderId: order.id,
        companyId: selectedCompanyId,
        dispatchNumber: existingDraft?.dispatchNumber || `DRAFT-${crypto.randomUUID()}`,
        chalaniSeq: null,
        dispatchDate: payload.dispatchDate || todayBs,
        createdByUserId,
        createdByName: payload.createdByName || actor.name || 'प्रशासक',
        transportMode: payload.transportMode || 'सडक (Road)',
        vehicleNumber: payload.vehicleNumber ?? null,
        driverName: payload.driverName ?? null,
        driverPhone: payload.driverPhone ?? null,
        notes: payload.notes ?? null,
        receiverSignatureName: payload.receiverSignatureName ?? null,
        authorizedSignatureName: payload.authorizedSignatureName ?? null,
        items,
        totalQuantity,
        status: 'draft',
      };
      const draft = existingDraft
        ? Object.assign(existingDraft, draftFields)
        : dispatchRepo.create(draftFields);
      return dispatchRepo.save(draft);
    });
  }

  async getDispatchOrderById(id: string): Promise<DispatchOrderEntity | null> {
    requireDatabase();
    return AppDataSource.getRepository(DispatchOrderEntity).findOne({
      where: { id },
      relations: ['order', 'company'],
    });
  }

  async updateDispatchOrder(
    id: string,
    payload: Partial<DispatchOrderEntity>,
    user?: AuthUser
  ): Promise<DispatchOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);

    return AppDataSource.transaction(async (manager) => {
      const dispatchRepo = manager.getRepository(DispatchOrderEntity);
      const dispatchSnapshot = await dispatchRepo.findOneBy({ id });
      if (!dispatchSnapshot) throw new Error('Dispatch order not found');
      const orderRepo = manager.getRepository(JobOrderEntity);
      const order = await orderRepo.findOne({
        where: { id: dispatchSnapshot.orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new Error('Order not found');
      const existing = await dispatchRepo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!existing) throw new Error('Dispatch order not found');

      const allowedFields = [
        'dispatchDate', 'companyId', 'transportMode', 'vehicleNumber',
        'driverName', 'driverPhone', 'notes', 'receiverSignatureName',
        'authorizedSignatureName', 'status',
      ] as const;
      for (const key of allowedFields) {
        if ((payload as any)[key] !== undefined) {
          (existing as any)[key] = (payload as any)[key];
        }
      }
      if (payload.items !== undefined || payload.totalQuantity !== undefined) {
        const updatedItems = payload.items ?? existing.items ?? [];
        const itemQuantities = updatedItems.map((item) => Number(item.quantity));
        if (itemQuantities.some((quantity) => !Number.isFinite(quantity) || quantity < 0)) {
          throw new Error('डिस्प्याच परिमाण ऋणात्मक हुन सक्दैन');
        }
        const updatedQuantity = payload.items !== undefined
          ? itemQuantities.reduce((sum, quantity) => sum + quantity, 0)
          : Number(payload.totalQuantity);
        if (!Number.isFinite(updatedQuantity) || updatedQuantity <= 0) {
          throw new Error('डिस्प्याच परिमाण शून्यभन्दा ठूलो हुनुपर्छ');
        }
        const otherDispatches = await dispatchRepo.find({ where: { orderId: order.id } });
        const alreadyDispatched = otherDispatches
          .filter((dispatch) => dispatch.id !== existing.id)
          .reduce((sum, dispatch) => sum + getPersistedDispatchQuantity(dispatch), 0);
        if (alreadyDispatched + updatedQuantity > Number(order.quantity)) {
          throw new Error(`डिस्प्याच परिमाण बाँकी ${Math.max(0, Number(order.quantity) - alreadyDispatched)} भन्दा बढी हुन सक्दैन`);
        }
        if (payload.items !== undefined) existing.items = updatedItems;
        existing.totalQuantity = updatedQuantity;
      }

      const updated = await dispatchRepo.save(existing);

      await manager.getRepository(OrderActivityEntity).save(
        this.createActivity(manager, {
          orderId: existing.orderId,
          actorUserId: actor.id,
          actorName: actor.name,
          activityType: 'note_added',
          message: `डिस्प्याच चलानी बिल (${existing.dispatchNumber}) सम्पादन गरियो।`,
        })
      );

      return updated;
    });
  }
}

export const printOpsService = new PrintOpsService();
