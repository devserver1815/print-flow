import { Request, Response } from 'express';
import { settingsService } from './settings.service';
import { sendSuccess, sendError } from '../common/response.util';

export class SettingsController {
  // -------------------------------------------------------------
  // Unified Setup Parameters (Machines, Measurement Units, Finishing)
  // -------------------------------------------------------------
  async getParameters(req: Request, res: Response) {
    try {
      const group = req.query.group as string | undefined;
      const params = await settingsService.getParameters(group);
      return sendSuccess(res, params, 'प्यारामिटर सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'प्यारामिटरहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createParameter(req: Request, res: Response) {
    try {
      const param = await settingsService.createParameter(req.body);
      return sendSuccess(res, param, 'नयाँ प्यारामिटर सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'प्यारामिटर दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateParameter(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updated = await settingsService.updateParameter(id, req.body);
      return sendSuccess(res, updated, 'प्यारामिटर सफलतापूर्वक अद्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'प्यारामिटर अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteParameter(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteParameter(id);
      return sendSuccess(res, null, 'प्यारामिटर हटाइयो');
    } catch (error: any) {
      return sendError(res, 'प्यारामिटर हटाउन सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Items Management (SKU, ACCOUNT_CODE, Title, Detail)
  // -------------------------------------------------------------
  async getItems(req: Request, res: Response) {
    try {
      const query = req.query.q as string | undefined;
      const items = await settingsService.getItems(query);
      return sendSuccess(res, items, 'वस्तु तथा सामग्रीहरूको सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'वस्तु सूची प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createItem(req: Request, res: Response) {
    try {
      const item = await settingsService.createItem(req.body);
      return sendSuccess(res, item, 'नयाँ वस्तु सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'वस्तु दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateItem(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updated = await settingsService.updateItem(id, req.body);
      return sendSuccess(res, updated, 'वस्तु विवरण सफलतापूर्वक अद्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'वस्तु अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteItem(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteItem(id);
      return sendSuccess(res, null, 'वस्तु हटाइयो');
    } catch (error: any) {
      return sendError(res, 'वस्तु हटाउन सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Production Machines (मेशिन प्रविष्टि तथा व्यवस्थापन)
  // -------------------------------------------------------------
  async getMachines(req: Request, res: Response) {
    try {
      const machines = await settingsService.getProductionMachines();
      return sendSuccess(res, machines, 'उत्पादन मेसिनहरूको सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'मेसिन विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createMachine(req: Request, res: Response) {
    try {
      const machine = await settingsService.createProductionMachine(req.body);
      return sendSuccess(res, machine, 'नयाँ मेसिन सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      return sendError(res, 'मेसिन दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateMachine(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updated = await settingsService.updateProductionMachine(id, req.body);
      return sendSuccess(res, updated, 'मेसिन विवरण सफलतापूर्वक अद्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, 'मेसिन अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteMachine(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteProductionMachine(id);
      return sendSuccess(res, null, 'मेसिन हटाइयो');
    } catch (error: any) {
      return sendError(res, 'मेसिन हटाउन सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Clients / Customers (ग्राहक दर्ता तथा व्यवस्थापन)
  // -------------------------------------------------------------
  async getCustomers(req: Request, res: Response) {
    try {
      const query = req.query.q as string | undefined;
      const customers = await settingsService.getCustomers(query);
      return sendSuccess(res, customers, 'ग्राहक सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'ग्राहक विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createCustomer(req: Request, res: Response) {
    try {
      const customer = await settingsService.createCustomer(req.body);
      return sendSuccess(res, customer, 'नयाँ ग्राहक सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      const status = error.message?.includes('डाटाबेस जडान आवश्यक') ? 503 : 400;
      return sendError(res, error.message || 'ग्राहक दर्ता गर्न सकिएन', status, error);
    }
  }

  async updateCustomer(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updated = await settingsService.updateCustomer(id, req.body);
      return sendSuccess(res, updated, 'ग्राहक विवरण सफलतापूर्वक अद्यावधिक गरियो');
    } catch (error: any) {
      const status = error.message?.includes('डाटाबेस जडान आवश्यक') ? 503 : 400;
      return sendError(res, error.message || 'ग्राहक अद्यावधिक गर्न सकिएन', status, error);
    }
  }

  async deleteCustomer(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteCustomer(id);
      return sendSuccess(res, null, 'ग्राहक हटाइयो');
    } catch (error: any) {
      const status = error.message?.includes('डाटाबेस जडान आवश्यक') ? 503 : 400;
      return sendError(res, error.message || 'ग्राहक हटाउन सकिएन', status, error);
    }
  }

  // -------------------------------------------------------------
  // Staff / Employees (कर्मचारी तथा अपरेटर सेटअप - RBAC)
  // -------------------------------------------------------------
  async getEmployees(req: Request, res: Response) {
    try {
      const employees = await settingsService.getEmployees();
      return sendSuccess(res, employees, 'कर्मचारी तथा अपरेटर सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'कर्मचारी विवरण प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createEmployee(req: Request, res: Response) {
    try {
      const emp = await settingsService.createEmployee(req.body);
      return sendSuccess(res, emp, 'नयाँ कर्मचारी दर्ता सफलतापूर्वक सम्पन्न भयो', 201);
    } catch (error: any) {
      return sendError(res, 'कर्मचारी दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateEmployee(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const emp = await settingsService.updateEmployee(id, req.body);
      return sendSuccess(res, emp, 'कर्मचारी विवरण अद्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, 'कर्मचारी अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteEmployee(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteEmployee(id);
      return sendSuccess(res, null, 'कर्मचारी सफलतापूर्वक हटाइयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कर्मचारी हटाउन सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Measurement Units (मापन एकाइहरू)
  // -------------------------------------------------------------
  async getMeasurementUnits(req: Request, res: Response) {
    try {
      const units = await settingsService.getMeasurementUnits();
      return sendSuccess(res, units, 'मापन एकाइहरू प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'एकाइहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createMeasurementUnit(req: Request, res: Response) {
    try {
      const unit = await settingsService.createMeasurementUnit(req.body);
      return sendSuccess(res, unit, 'मापन एकाइ सफलतापूर्वक थपियो', 201);
    } catch (error: any) {
      return sendError(res, 'एकाइ थप्न सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Departments & Order Types
  // -------------------------------------------------------------
  async getDepartments(req: Request, res: Response) {
    try {
      const depts = await settingsService.getDepartments();
      return sendSuccess(res, depts, 'शाखा तथा विभागहरूको सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'विभागहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createDepartment(req: Request, res: Response) {
    try {
      const dept = await settingsService.createDepartment(req.body);
      return sendSuccess(res, dept, 'नयाँ विभाग सफलतापूर्वक थपियो', 201);
    } catch (error: any) {
      return sendError(res, 'विभाग थप्न सकिएन', 400, error);
    }
  }
  async updateDepartment(req: Request, res: Response) { try { return sendSuccess(res, await settingsService.updateDepartment(req.params.id, req.body), 'विभाग अद्यावधिक भयो'); } catch (error: any) { return sendError(res, 'विभाग अद्यावधिक गर्न सकिएन', 400, error); } }
  async deleteDepartment(req: Request, res: Response) { try { await settingsService.deleteDepartment(req.params.id); return sendSuccess(res, null, 'विभाग निष्क्रिय बनाइयो'); } catch (error: any) { return sendError(res, 'विभाग हटाउन सकिएन', 400, error); } }

  async getRoles(req: Request, res: Response) {
    try { return sendSuccess(res, await settingsService.getRoles(), 'भूमिका सूची प्राप्त भयो'); }
    catch (error: any) { return sendError(res, 'भूमिका सूची प्राप्त गर्न सकिएन', 500, error); }
  }

  async createRole(req: Request, res: Response) {
    try { return sendSuccess(res, await settingsService.createRole(req.body), 'नयाँ भूमिका थपियो', 201); }
    catch (error: any) { return sendError(res, 'भूमिका थप्न सकिएन', 400, error); }
  }
  async updateRole(req: Request, res: Response) { try { return sendSuccess(res, await settingsService.updateRole(req.params.id, req.body), 'भूमिका अद्यावधिक भयो'); } catch (error: any) { return sendError(res, 'भूमिका अद्यावधिक गर्न सकिएन', 400, error); } }
  async deleteRole(req: Request, res: Response) { try { await settingsService.deleteRole(req.params.id); return sendSuccess(res, null, 'भूमिका निष्क्रिय बनाइयो'); } catch (error: any) { return sendError(res, 'भूमिका हटाउन सकिएन', 400, error); } }

  async getOrderTypes(req: Request, res: Response) {
    try {
      const types = await settingsService.getOrderTypes();
      return sendSuccess(res, types, 'अर्डर प्रकार तथा कार्यप्रवाह ढाँचाहरू प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, 'अर्डर प्रकारहरू प्राप्त गर्न सकिएन', 500, error);
    }
  }

  async createOrderType(req: Request, res: Response) {
    try {
      const type = await settingsService.createOrderType(req.body);
      return sendSuccess(res, type, 'नयाँ अर्डर प्रकार सफलतापूर्वक सिर्जना भयो', 201);
    } catch (error: any) {
      return sendError(res, 'अर्डर प्रकार सिर्जना गर्न सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Role-Based Permissions Matrix (Admin Configurable)
  // -------------------------------------------------------------
  async getPermissions(req: Request, res: Response) {
    try {
      const data = await settingsService.getRolePermissionsMatrix();
      return sendSuccess(res, data, 'भूमिका तथा अनुमति म्याट्रिक्स प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'अनुमति म्याट्रिक्स लोड गर्न सकिएन', 500, error);
    }
  }

  async updateRolePermissions(req: Request, res: Response) {
    try {
      const { role } = req.params;
      const { permissions } = req.body;
      if (!Array.isArray(permissions)) {
        return sendError(res, 'अनुमतिहरूको सूची अमान्य छ', 400);
      }
      const data = await settingsService.updateRolePermissions(role, permissions);
      return sendSuccess(res, data, 'भूमिकाको अनुमति सफलतापूर्वक सुरक्षित भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'अनुमति अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async resetRolePermissions(req: Request, res: Response) {
    try {
      const data = await settingsService.resetRolePermissions();
      return sendSuccess(res, data, 'सबै भूमिकाहरूका अनुमति डिफल्टमा रिसेट गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'अनुमति रिसेट गर्न सकिएन', 500, error);
    }
  }

  // -------------------------------------------------------------
  // Workflow Templates (कार्यप्रवाह चरण ढाँचाहरू)
  // -------------------------------------------------------------
  async getWorkflowTemplates(req: Request, res: Response) {
    try {
      const templates = await settingsService.getWorkflowTemplates();
      return sendSuccess(res, templates, 'कार्यप्रवाह ढाँचाहरू प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कार्यप्रवाह ढाँचा लोड गर्न सकिएन', 500, error);
    }
  }

  async createWorkflowTemplate(req: Request, res: Response) {
    try {
      const template = await settingsService.createWorkflowTemplate(req.body);
      return sendSuccess(res, template, 'नयाँ कार्यप्रवाह ढाँचा सफलतापूर्वक सिर्जना भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कार्यप्रवाह ढाँचा सिर्जना गर्न सकिएन', 400, error);
    }
  }

  async updateWorkflowTemplate(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const template = await settingsService.updateWorkflowTemplate(id, req.body);
      return sendSuccess(res, template, 'कार्यप्रवाह ढाँचा अद्यावधिक गरियो');
    } catch (error: any) {
      return sendError(res, error.message || 'कार्यप्रवाह ढाँचा अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteWorkflowTemplate(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await settingsService.deleteWorkflowTemplate(id);
      return sendSuccess(res, null, 'कार्यप्रवाह ढाँचा हटाइयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कार्यप्रवाह ढाँचा हटाउन सकिएन', 400, error);
    }
  }

  // -------------------------------------------------------------
  // Company Info & Dispatch Metadata
  // -------------------------------------------------------------
  async getCompanyInfo(req: Request, res: Response) {
    try {
      const info = await settingsService.getCompanyInfoMap();
      return sendSuccess(res, info, 'कम्पनी विवरण तथा मेटाडाटा प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी विवरण लोड गर्न सकिएन', 500, error);
    }
  }

  async updateCompanyInfo(req: Request, res: Response) {
    try {
      const entries = req.body || {};
      const updated = await settingsService.updateCompanyInfo(entries);
      return sendSuccess(res, updated, 'कम्पनी विवरण तथा मेटाडाटा सफलतापूर्वक अद्यावधिक भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी विवरण अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async getNextDispatchNumberPreview(req: Request, res: Response) {
    try {
      const companyId = typeof req.query.companyId === 'string' ? req.query.companyId : undefined;
      const preview = await settingsService.getNextDispatchNumberPreview(companyId);
      return sendSuccess(res, preview, 'डिस्प्याच नम्बर ढाँचा पूर्वावलोकन प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'पूर्वावलोकन प्राप्त गर्न सकिएन', 500, error);
    }
  }

  // -------------------------------------------------------------
  // Multi-Company Management
  // -------------------------------------------------------------
  async getCompanies(_req: Request, res: Response) {
    try {
      const companies = await settingsService.getCompanies();
      return sendSuccess(res, companies, 'कम्पनीहरूको सूची प्राप्त भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी सूची लोड गर्न सकिएन', 500, error);
    }
  }

  async createCompany(req: Request, res: Response) {
    try {
      const company = await settingsService.createCompany(req.body || {});
      return sendSuccess(res, company, 'नयाँ कम्पनी सफलतापूर्वक दर्ता भयो', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी दर्ता गर्न सकिएन', 400, error);
    }
  }

  async updateCompany(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const company = await settingsService.updateCompany(id, req.body || {});
      return sendSuccess(res, company, 'कम्पनी विवरण अद्यावधिक भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी अद्यावधिक गर्न सकिएन', 400, error);
    }
  }

  async deleteCompany(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      await settingsService.deleteCompany(id);
      return sendSuccess(res, { deleted: true }, 'कम्पनी हटाइयो');
    } catch (error: any) {
      return sendError(res, error.message || 'कम्पनी हटाउन सकिएन', 400, error);
    }
  }

  async uploadCompanyLogo(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const { logo } = req.body || {};
      if (!logo || typeof logo !== 'string') {
        return sendError(res, 'लोगो छवि डाटा आवश्यक छ', 400);
      }
      const company = await settingsService.uploadCompanyLogo(id, logo);
      return sendSuccess(res, company, 'कम्पनी लोगो सफलतापूर्वक अपलोड भयो');
    } catch (error: any) {
      return sendError(res, error.message || 'लोगो अपलोड गर्न सकिएन', 400, error);
    }
  }

  async deleteCompanyLogo(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const company = await settingsService.deleteCompanyLogo(id);
      return sendSuccess(res, company, 'कम्पनी लोगो हटाइयो');
    } catch (error: any) {
      return sendError(res, error.message || 'लोगो हटाउन सकिएन', 400, error);
    }
  }
}

export const settingsController = new SettingsController();
