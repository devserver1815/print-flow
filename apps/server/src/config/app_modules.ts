export interface AppPermission {
  key: string;
  nameNepali: string;
  nameEnglish: string;
  action: 'view' | 'create' | 'edit' | 'delete' | 'advance_stage' | 'manage';
  description?: string;
}

export interface AppModule {
  code: string;
  nameNepali: string;
  nameEnglish: string;
  category: string;
  route: string;
  iconKey: string;
  sortOrder: number;
  permissions: AppPermission[];
}

export const APP_MODULES: AppModule[] = [
  {
    code: 'dashboard',
    nameNepali: 'ड्यासबोर्ड',
    nameEnglish: 'Dashboard',
    category: 'ड्यासबोर्ड',
    route: '/',
    iconKey: 'LayoutDashboard',
    sortOrder: 10,
    permissions: [
      {
        key: 'dashboard.view',
        nameNepali: 'ड्यासबोर्ड हेर्ने',
        nameEnglish: 'View Dashboard',
        action: 'view',
        description: 'मुख्य विश्लेषण, तथ्याङ्क तथा दैनिक गतिविधि सारांश हेर्न पाउने अनुमति',
      },
    ],
  },
  {
    code: 'production_map',
    nameNepali: 'प्रोडक्सन म्याप',
    nameEnglish: 'Production Kanban Map',
    category: 'उत्पादन',
    route: '/production-map',
    iconKey: 'Kanban',
    sortOrder: 20,
    permissions: [
      {
        key: 'production.map',
        nameNepali: 'प्रोडक्सन म्याप हेर्ने',
        nameEnglish: 'View Production Map',
        action: 'view',
        description: 'डिजाइन, छपाई, फिनिसिङ र वितरण बोर्डका सबै कामहरू हेर्न पाउने अनुमति',
      },
      {
        key: 'orders.advance_stage',
        nameNepali: 'चरण परिवर्तन / अगाडि बढाउने',
        nameEnglish: 'Advance Order Stage',
        action: 'advance_stage',
        description: 'कार्यप्रवाहका चरणहरू (डिजाइन ➔ प्लेट ➔ छपाई ➔ फिनिसिङ ➔ सम्पन्न) सार्न पाउने अनुमति',
      },
    ],
  },
  {
    code: 'orders',
    nameNepali: 'अर्डर व्यवस्थापन',
    nameEnglish: 'Job Orders',
    category: 'अर्डर',
    route: '/orders',
    iconKey: 'ClipboardList',
    sortOrder: 30,
    permissions: [
      {
        key: 'orders.view',
        nameNepali: 'सबै अर्डरहरू हेर्ने',
        nameEnglish: 'View All Orders',
        action: 'view',
        description: 'प्रेसका सम्पूर्ण सक्रिय तथा इतिहास अर्डरहरूको सूची हेर्न पाउने अनुमति',
      },
      {
        key: 'orders.create',
        nameNepali: 'नयाँ अर्डर प्रविष्टि',
        nameEnglish: 'Create Job Order',
        action: 'create',
        description: 'नयाँ ग्राहक कार्य, विनिर्देशन तथा मूल्य सहित नयाँ अर्डर दर्ता गर्न पाउने अनुमति',
      },
      {
        key: 'orders.due',
        nameNepali: 'बुझाउनुपर्ने अर्डरहरू हेर्ने',
        nameEnglish: 'View Due Orders',
        action: 'view',
        description: 'समयसीमा नजिकिएका वा ढिला भएका कामहरूको तालिका अनुगमन गर्ने अनुमति',
      },
      {
        key: 'orders.completed',
        nameNepali: 'सम्पन्न अर्डरहरू हेर्ने',
        nameEnglish: 'View Completed Orders',
        action: 'view',
        description: 'तयारी सम्पन्न भई वितरण गरिएका अर्डरहरूको अभिलेख हेर्न पाउने अनुमति',
      },
    ],
  },
  {
    code: 'customers',
    nameNepali: 'ग्राहक व्यवस्थापन',
    nameEnglish: 'Customer Directory',
    category: 'ग्राहक',
    route: '/clients',
    iconKey: 'Building2',
    sortOrder: 40,
    permissions: [
      {
        key: 'customers.manage',
        nameNepali: 'ग्राहक दर्ता तथा व्यवस्थापन',
        nameEnglish: 'Manage Customers',
        action: 'manage',
        description: 'नयाँ ग्राहक दर्ता, प्यान/भ्याट, सम्पर्क नम्बर र ठेगाना सम्पादन गर्न पाउने अनुमति',
      },
    ],
  },
  {
    code: 'accounting',
    nameNepali: 'लेखा तथा बिलिङ',
    nameEnglish: 'Accounting & Billing',
    category: 'लेखा तथा बिलिङ',
    route: '/accounting',
    iconKey: 'FileText',
    sortOrder: 45,
    permissions: [
      {
        key: 'accounting.invoice.create',
        nameNepali: 'नयाँ बिल थप्ने',
        nameEnglish: 'Add Bill',
        action: 'create',
        description: 'ग्राहकका लागि नयाँ बिल जारी गर्ने अनुमति',
      },
      {
        key: 'accounting.manage',
        nameNepali: 'खाता तथा जर्नल हेर्ने',
        nameEnglish: 'View Accounts & Journals',
        action: 'view',
        description: 'खाता सूची तथा जर्नल प्रविष्टिहरू हेर्ने अनुमति',
      },
    ],
  },
  {
    code: 'inventory',
    nameNepali: 'वस्तु तथा सामग्री सूची',
    nameEnglish: 'Items & Products',
    category: 'सेटअप',
    route: '/items',
    iconKey: 'Package',
    sortOrder: 50,
    permissions: [
      {
        key: 'inventory.manage',
        nameNepali: 'वस्तु तथा सामान व्यवस्थापन',
        nameEnglish: 'Manage Items & Products',
        action: 'manage',
        description: 'वस्तुहरूको विवरण, दर र सूची व्यवस्थापन गर्ने अनुमति',
      },
    ],
  },
  {
    code: 'setup',
    nameNepali: 'मास्टर डाटा तथा मेसिन सेटअप',
    nameEnglish: 'System Setup & Parameters',
    category: 'सेटअप',
    route: '/setup',
    iconKey: 'Settings',
    sortOrder: 70,
    permissions: [
      {
        key: 'setup.manage',
        nameNepali: 'मास्टर डाटा तथा मेसिन सेटअप',
        nameEnglish: 'Manage System Setup',
        action: 'manage',
        description: 'वस्तु, फिनिसिङ, मेसिन, एकाइ तथा कर्मचारी सेटअप सम्पादन गर्न पाउने अनुमति',
      },
      {
        key: 'permissions.manage',
        nameNepali: 'भूमिका तथा अनुमति व्यवस्थापन',
        nameEnglish: 'Manage Roles & Permissions',
        action: 'manage',
        description: 'प्रणालीका भूमिकाहरूको पहुँच म्याट्रिक्स परिवर्तन तथा नियन्त्रण गर्ने अनुमति',
      },
    ],
  },
];

export const ALL_SYSTEM_PERMISSIONS: AppPermission[] = APP_MODULES.flatMap((m) => m.permissions);

/* Removed: roles and grants are tenant data stored in PostgreSQL.
export const DEFAULT_ROLE_MODULE_PERMISSIONS: Record<string, string[]> = {
  admin: ALL_SYSTEM_PERMISSIONS.map((p) => p.key),
  design: [
    'dashboard.view',
    'production.map',
    'orders.view',
    'orders.advance_stage',
  ],
  print: [
    'dashboard.view',
    'production.map',
    'orders.view',
    'orders.advance_stage',
    'inventory.manage',
  ],
  post_print: [
    'dashboard.view',
    'production.map',
    'orders.view',
    'orders.advance_stage',
  ],
  delivery: [
    'dashboard.view',
    'production.map',
    'orders.view',
    'orders.due',
    'orders.completed',
    'orders.advance_stage',
    'customers.manage',
  ],
  accounting: [
    'dashboard.view',
    'orders.view',
    'orders.completed',
    'accounting.manage',
    'customers.manage',
  ],
  user: [
    'dashboard.view',
    'orders.view',
  ],
};

export const DEFAULT_ROLE_PERMISSIONS = DEFAULT_ROLE_MODULE_PERMISSIONS;


export const DEFAULT_ROLES = [
  {
    code: 'admin',
    nameNepali: 'प्रशासक (Admin)',
    nameEnglish: 'Administrator',
    department: 'सम्पूर्ण प्रणाली नियन्त्रण',
    description: 'सम्पूर्ण मोड्युल, वित्तीय अधिकार र प्रणाली कन्फिगरेसनमा पूर्ण नियन्त्रण',
    sortOrder: 10,
  },
  {
    code: 'design',
    nameNepali: 'डिजाइनर (Design)',
    nameEnglish: 'Designer',
    department: 'डिजाइन तथा सीटीपी शाखा',
    description: 'ग्राफिक डिजाइन, कलर सेपरेसन र प्लेट मेकिङ व्यवस्थापन',
    sortOrder: 20,
  },
  {
    code: 'print',
    nameNepali: 'मेसिन अपरेटर (Print)',
    nameEnglish: 'Press Operator',
    department: 'अफसेट छपाई प्रेस',
    description: 'अफसेट तथा डिजिटल मेसिन सञ्चालन र कागज मौज्दात उपयोग',
    sortOrder: 30,
  },
  {
    code: 'post_print',
    nameNepali: 'फिनिसर / बाइन्डर (Post-Print)',
    nameEnglish: 'Finisher & Binder',
    department: 'बाइन्डिङ तथा कटर',
    description: 'कागज कटिङ, लेमिनेसन, नम्बरिङ, फोल्डिङ तथा पुस्तक बाइन्डिङ',
    sortOrder: 40,
  },
  {
    code: 'delivery',
    nameNepali: 'डेलिभरी अधिकृत (Delivery)',
    nameEnglish: 'Delivery Officer',
    department: 'वितरण तथा डिस्प्याच',
    description: 'तयार सामग्री गुणस्तर जाँच, ग्राहक सम्पर्क र डेलिभरी व्यवस्थापन',
    sortOrder: 50,
  },
  {
    code: 'accounting',
    nameNepali: 'लेखापाल (Accountant)',
    nameEnglish: 'Accountant',
    department: 'बिलिङ तथा वित्तीय शाखा',
    description: 'बिलिङ, भ्याट, भुक्तानी संकलन र दोहोरो लेखा खाता व्यवस्थापन',
    sortOrder: 60,
  },
]; */
