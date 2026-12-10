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
import { CompanyInfoEntity } from '../settings/company-info.entity';
import { CompanyEntity } from '../settings/company.entity';

const isValidUuid = (value?: string): boolean =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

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

  async updateOrder(id: string, data: Partial<JobOrderEntity>, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    return AppDataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(JobOrderEntity);
      const order = await orderRepo.findOne({ where: { id }, relations: orderRelations });
      if (!order) throw new Error('अर्डर फेला परेन');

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
      if (data.assignedToEmployeeId !== undefined || data.assignedToName !== undefined) {
        if (data.assignedToEmployeeId && isValidUuid(data.assignedToEmployeeId)) {
          const emp = await manager.getRepository(EmployeeEntity).findOne({ where: { id: data.assignedToEmployeeId } });
          if (emp) {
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
        const oldTemplateName = order.workflowTemplate?.nameNepali || 'पुरानो ढाँचा';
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
    return this.getOrderWithRelations(orderId);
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
    await AppDataSource.transaction(async (manager) => {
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
    });
    return this.getOrderWithRelations(id);
  }

  async dropOrderOwnership(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    await AppDataSource.transaction(async (manager) => {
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
    });
    return this.getOrderWithRelations(id);
  }

  async moveOrderToNextDepartment(id: string, user?: AuthUser): Promise<JobOrderEntity> {
    requireDatabase();
    const actor = requireUser(user);
    await AppDataSource.transaction(async (manager) => {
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
      if (nextStep) {
        order.currentDepartmentCode = nextStep.department.code;
        order.stage = this.stageForDepartment(nextStep.department);
        order.status = 'open';
        activityType = 'department_moved';
        message = 'काम कार्यप्रवाहको अर्को विभागमा पठाइयो।';
      } else {
        order.status = 'completed';
        order.stage = 'सम्पन्न';
        activityType = 'order_completed';
        message = 'अन्तिम कार्यप्रवाह चरणमा अर्डर सम्पन्न गरियो।';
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
    });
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

    await AppDataSource.transaction(async (manager) => {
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
      if (employee) {
        order.assignedToEmployeeId = employee.id;
        order.assignedToName = employee.nameNepali;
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
    });
    return this.getOrderWithRelations(id);
  }

  async recordDispatchGenerated(id: string, user?: AuthUser): Promise<OrderActivityEntity> {
    requireDatabase();
    const actor = requireUser(user);
    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOne({ where: { id }, lock: { mode: 'pessimistic_read' } });
      if (!order) throw new Error('Order not found');
      if (!order.assignedToEmployeeId) throw new Error('Assign or claim this task before generating dispatch');
      if (order.assignedToEmployeeId !== actor.id && actor.role !== 'admin') throw new Error('Only the assigned employee can generate dispatch');
      const steps = await this.getTemplateSteps(manager, order.workflowTemplateId);
      if (steps[steps.length - 1].department.code !== order.currentDepartmentCode) {
        throw new Error('Dispatch can be generated only at the final workflow stage');
      }
      return manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId,
        actorName: actor.name, department: order.currentDepartmentCode, activityType: 'dispatch_generated',
        message: 'अर्डरको डिस्प्याच तयार गरियो।', toStatus: order.status,
      }));
    });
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
    return AppDataSource.transaction(async (manager) => {
      const order = await manager.getRepository(JobOrderEntity).findOneBy({ id });
      if (!order) throw new Error('Order not found');
      return manager.getRepository(OrderActivityEntity).save(this.createActivity(manager, {
        orderId: order.id, actorUserId: actor.id, assignedEmployeeId: order.assignedToEmployeeId,
        actorName: actor.name, department: order.currentDepartmentCode, activityType: 'note_added', message,
        toStatus: order.status,
      }));
    });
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

    const totalDispatched = dispatches.reduce((sum, d) => sum + (Number(d.totalQuantity) || 0), 0);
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
        }
      }
    } catch {
      // ignore sync errors during read
    }
  }

  async createDispatchOrder(
    orderId: string,
    payload: Partial<DispatchOrderEntity> & { markCompleted?: boolean },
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
      if (order.status === 'completed' || order.stage === 'सम्पन्न') {
        throw new Error('सम्पन्न भइसकेको अर्डरमा थप डिस्प्याच सिर्जना गर्न मिल्दैन');
      }

      // Resolve selected CompanyEntity (or default company) for independent Chalani numbering
      const companyRepo = manager.getRepository(CompanyEntity);
      let selectedCompany: CompanyEntity | null = null;
      if (payload.companyId && isValidUuid(payload.companyId)) {
        selectedCompany = await companyRepo.findOne({ where: { id: payload.companyId } });
      }
      if (!selectedCompany) {
        selectedCompany = await companyRepo.findOne({ where: { isDefault: true, isActive: true } })
          || await companyRepo.findOne({ where: { isActive: true }, order: { createdAt: 'ASC' } });
      }

      // Fetch company_info configuration as fallback
      const companyInfoRows = await manager.getRepository(CompanyInfoEntity).find();
      const companyInfo: Record<string, string> = {};
      for (const row of companyInfoRows) {
        companyInfo[row.key] = row.value ?? '';
      }

      const dispatchPrefix = selectedCompany ? (selectedCompany.dispatchPrefix ?? 'DB-२०८१-') : (companyInfo.dispatch_prefix ?? 'DB-२०८१-');
      const dispatchSuffix = selectedCompany ? (selectedCompany.dispatchSuffix ?? '') : (companyInfo.dispatch_suffix ?? '');
      const padLength = selectedCompany
        ? Math.max(1, Number(selectedCompany.dispatchSnPad) || 3)
        : Math.max(1, parseInt(companyInfo.dispatch_sn_pad || '3', 10) || 3);

      // Atomic sequential dispatch number generation per company
      const toNepaliDigits = (num: number | string) =>
        String(num).replace(/[0-9]/g, (d) => ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'][parseInt(d, 10)]);

      let dispatchNumber = payload.dispatchNumber?.trim();
      let chalaniSeq: number | null = null;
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

      const todayBs = ADToBS(new Date().toISOString().slice(0, 10));
      const dispatchDate = payload.dispatchDate || todayBs;
      const totalQuantity = Number(payload.totalQuantity ?? order.quantity ?? 0);

      let createdByUserId: string | null = null;
      if (actor.id && isValidUuid(actor.id)) {
        const emp = await manager.getRepository(EmployeeEntity).findOne({ where: { id: actor.id } });
        if (emp) createdByUserId = emp.id;
      }

      const dispatchRepo = manager.getRepository(DispatchOrderEntity);
      const dispatch = dispatchRepo.create({
        ...payload,
        orderId: order.id,
        companyId: selectedCompany?.id || payload.companyId || null,
        chalaniSeq,
        dispatchNumber,
        dispatchDate,
        createdByUserId,
        createdByName: payload.createdByName || actor.name || 'प्रशासक',
        totalQuantity,
        status: payload.status || 'issued',
        fromName: payload.fromName || selectedCompany?.name || companyInfo.company_name || 'प्रिन्टफ्लो डिजिटल प्रेस',
        fromPan: payload.fromPan || selectedCompany?.pan || selectedCompany?.vat || companyInfo.pan || companyInfo.vat || '६००००००००',
        fromAddress: payload.fromAddress || selectedCompany?.address || companyInfo.address || 'काठमाडौं, नेपाल',
        fromDispatchFrom: payload.fromDispatchFrom || selectedCompany?.dispatchFrom || companyInfo.dispatch_from || 'मुख्य शाखा',
        authorizedSignatureName: payload.authorizedSignatureName || selectedCompany?.authorizedSignatoryName || companyInfo.authorized_signatory_name || actor.name || 'अधिकारिक प्रतिनिधि',
        toName: payload.toName || order.customerName || 'ग्राहक',
        toPan: payload.toPan || '',
        toAddress: payload.toAddress || '',
        toShipTo: payload.toShipTo || payload.toAddress || '',
        items: payload.items && payload.items.length > 0 ? payload.items : [
          {
            sn: 1,
            product: order.jobTitle,
            quantity: order.quantity,
            unit: 'थान',
            rate: '',
            amount: '',
            remarks: '',
          },
        ],
      });

      const savedDispatch = await dispatchRepo.save(dispatch);

      // Compute total dispatched quantity across all dispatches for this order
      const allDispatches = await dispatchRepo.find({
        where: { orderId: order.id },
      });
      const accumulatedDispatched = allDispatches.reduce(
        (sum, d) => sum + (Number(d.totalQuantity) || 0),
        0
      );
      const isFullyDispatched = this.checkOrderFulfilled(order, allDispatches);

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
          toStatus: isFullyDispatched ? 'completed' : order.status,
        })
      );

      // Only complete that order if all the quantities and items in the order are fulfilled!
      if (isFullyDispatched) {
        order.status = 'completed';
        order.stage = 'सम्पन्न';
        await manager.getRepository(JobOrderEntity).save(order);
      }

      // If this order is a partial order, automatically complete the main order if quantities and items are fulfilled!
      if (order.parentOrderId) {
        await this.checkAndFulfillParentOrder(order.parentOrderId, manager, actor.name, createdByUserId || undefined);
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
        where: { orderId },
        relations: ['order'],
        order: { createdAt: 'DESC' },
      });
    }

    // Find all child partial orders if this is a parent order
    const children = await orderRepo.find({ where: { parentOrderId: order.id } });
    const allIds = [order.id, ...children.map((c) => c.id)];

    return AppDataSource.getRepository(DispatchOrderEntity).find({
      where: { orderId: In(allIds) },
      relations: ['order'],
      order: { createdAt: 'DESC' },
    });
  }

  async getDispatchOrderById(id: string): Promise<DispatchOrderEntity | null> {
    requireDatabase();
    return AppDataSource.getRepository(DispatchOrderEntity).findOne({
      where: { id },
      relations: ['order'],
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
      const existing = await dispatchRepo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!existing) throw new Error('Dispatch order not found');

      Object.assign(existing, payload);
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
