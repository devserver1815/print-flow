import { Router } from 'express';
import { settingsController } from './settings.controller';
import { requireRole } from '../../middlewares/auth.middleware';

const router = Router();

// -------------------------------------------------------------
// Unified Setup Parameters (Machines, Measurement Units, Finishing)
// -------------------------------------------------------------
router.get('/parameters', (req, res) => settingsController.getParameters(req, res));
router.post('/parameters', requireRole(['admin']), (req, res) => settingsController.createParameter(req, res));
router.patch('/parameters/:id', requireRole(['admin']), (req, res) => settingsController.updateParameter(req, res));
router.delete('/parameters/:id', requireRole(['admin']), (req, res) => settingsController.deleteParameter(req, res));

// -------------------------------------------------------------
// Items Management (SKU, ACCOUNT_CODE, Title, Detail)
// -------------------------------------------------------------
router.get('/items', (req, res) => settingsController.getItems(req, res));
router.post('/items', requireRole(['admin']), (req, res) => settingsController.createItem(req, res));
router.patch('/items/:id', requireRole(['admin']), (req, res) => settingsController.updateItem(req, res));
router.delete('/items/:id', requireRole(['admin']), (req, res) => settingsController.deleteItem(req, res));

// -------------------------------------------------------------
// Customers / Clients (ग्राहक दर्ता तथा व्यवस्थापन)
// -------------------------------------------------------------
router.get('/customers', (req, res) => settingsController.getCustomers(req, res));
router.post('/customers', (req, res) => settingsController.createCustomer(req, res));
router.patch('/customers/:id', (req, res) => settingsController.updateCustomer(req, res));
router.delete('/customers/:id', requireRole(['admin']), (req, res) => settingsController.deleteCustomer(req, res));

// -------------------------------------------------------------
// Staff / Employees (कर्मचारी तथा अपरेटर सेटअप - RBAC)
// -------------------------------------------------------------
router.get('/employees', (req, res) => settingsController.getEmployees(req, res));
router.post('/employees', requireRole(['admin']), (req, res) => settingsController.createEmployee(req, res));
router.patch('/employees/:id', requireRole(['admin']), (req, res) => settingsController.updateEmployee(req, res));
router.delete('/employees/:id', requireRole(['admin']), (req, res) => settingsController.deleteEmployee(req, res));

// -------------------------------------------------------------
// Departments (शाखा तथा विभागहरू)
// -------------------------------------------------------------
router.get('/departments', (req, res) => settingsController.getDepartments(req, res));
router.post('/departments', requireRole(['admin']), (req, res) => settingsController.createDepartment(req, res));
router.patch('/departments/:id', requireRole(['admin']), (req, res) => settingsController.updateDepartment(req, res));
router.delete('/departments/:id', requireRole(['admin']), (req, res) => settingsController.deleteDepartment(req, res));
router.get('/roles', (req, res) => settingsController.getRoles(req, res));
router.post('/roles', requireRole(['admin']), (req, res) => settingsController.createRole(req, res));
router.patch('/roles/:id', requireRole(['admin']), (req, res) => settingsController.updateRole(req, res));
router.delete('/roles/:id', requireRole(['admin']), (req, res) => settingsController.deleteRole(req, res));

// -------------------------------------------------------------
// Order Types (अर्डर प्रकार तथा कार्यप्रवाह ढाँचाहरू)
// -------------------------------------------------------------
router.get('/order-types', (req, res) => settingsController.getOrderTypes(req, res));
router.post('/order-types', requireRole(['admin']), (req, res) => settingsController.createOrderType(req, res));

// -------------------------------------------------------------
// Workflow Stage Templates (कार्यप्रवाह चरण ढाँचाहरू)
// -------------------------------------------------------------
router.get('/workflow-templates', (req, res) => settingsController.getWorkflowTemplates(req, res));
router.post('/workflow-templates', requireRole(['admin']), (req, res) => settingsController.createWorkflowTemplate(req, res));
router.patch('/workflow-templates/:id', requireRole(['admin']), (req, res) => settingsController.updateWorkflowTemplate(req, res));
router.delete('/workflow-templates/:id', requireRole(['admin']), (req, res) => settingsController.deleteWorkflowTemplate(req, res));

// -------------------------------------------------------------
// Production Machines (Legacy helper routes)
// -------------------------------------------------------------
router.get('/machines', (req, res) => settingsController.getMachines(req, res));
router.post('/machines', requireRole(['admin']), (req, res) => settingsController.createMachine(req, res));
router.patch('/machines/:id', requireRole(['admin']), (req, res) => settingsController.updateMachine(req, res));
router.delete('/machines/:id', requireRole(['admin']), (req, res) => settingsController.deleteMachine(req, res));

// -------------------------------------------------------------
// Measurement Units (Legacy helper routes)
// -------------------------------------------------------------
router.get('/units', (req, res) => settingsController.getMeasurementUnits(req, res));
router.post('/units', requireRole(['admin']), (req, res) => settingsController.createMeasurementUnit(req, res));

// -------------------------------------------------------------
// Role-Based Permissions Matrix (Admin Configurable)
// -------------------------------------------------------------
router.get('/permissions', (req, res) => settingsController.getPermissions(req, res));
router.put('/permissions/:role', requireRole(['admin']), (req, res) => settingsController.updateRolePermissions(req, res));
router.post('/permissions/reset', requireRole(['admin']), (req, res) => settingsController.resetRolePermissions(req, res));

// -------------------------------------------------------------
// Company Info & Dispatch Metadata (कम्पनी विवरण तथा डिस्प्याच कन्स्ट्यान्टहरू)
// -------------------------------------------------------------
router.get('/company-info', (req, res) => settingsController.getCompanyInfo(req, res));
router.post('/company-info', requireRole(['admin']), (req, res) => settingsController.updateCompanyInfo(req, res));
router.get('/company-info/dispatch-number-preview', (req, res) => settingsController.getNextDispatchNumberPreview(req, res));

// Multi-Company Management
router.get('/companies', (req, res) => settingsController.getCompanies(req, res));
router.post('/companies', requireRole(['admin']), (req, res) => settingsController.createCompany(req, res));
router.patch('/companies/:id', requireRole(['admin']), (req, res) => settingsController.updateCompany(req, res));
router.delete('/companies/:id', requireRole(['admin']), (req, res) => settingsController.deleteCompany(req, res));
router.post('/companies/:id/logo', requireRole(['admin']), (req, res) => settingsController.uploadCompanyLogo(req, res));
router.delete('/companies/:id/logo', requireRole(['admin']), (req, res) => settingsController.deleteCompanyLogo(req, res));

export const settingsRouter = router;
