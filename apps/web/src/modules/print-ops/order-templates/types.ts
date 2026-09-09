export type OrderTemplateType = 'print-order' | 'product-order';

// ============================================================================
// 1. PRINT ORDER SPECIFICATION TYPES (Physical Job Sheet - Image 1)
// ============================================================================

export interface PrintOrderSpecRow {
  description: string;       // विवरण (कागज १, कागज २, कभर...)
  pageRange?: string;        // पेज देखि सम्म (Optional)
  paperQuality: string;      // कागजको गुणस्तर
  fullSheetSize: string;     // फुल सिट साइज
  gsm: string;               // ग्राम
  paperQuantity: string;     // कागज परिमाण
  cutSize: string;           // छपाई साइज
  impressions: string;       // इम्प्रेसन
  plateCount: string;        // प्लेट संख्या
  color: string;             // कलर
  machineName: string;       // मेसिन
  remarks: string;           // कैफियत
}

export interface PrintOrderFinishing {
  requiresNumbering?: boolean;
  foldingForms: string;          // फोल्डिङ फर्म संख्या
  totalFolderImpression: string; // जम्मा फोल्डिङ इम्प्रेसन
  coverLamination: string;       // कभर लेमिनेसन (cover lemination)
  lamination?: string;           // लेमिनेशन (legacy compatibility)
  binding: string;               // बाइन्डिङ
  deliveryDate: string;          // मिति
  invoiceChallanNo: string;      // चलानी/बिल नं.
  numberingFrom?: string;        // नम्बरिङ सुरु (optional)
  numberingTo?: string;          // नम्बरिङ सम्म (optional)
  perfectCreasing?: string;      // पर्फेक्ट/क्रिजिङ (optional)
  finalQuantity?: string;        // तयारी परिमाण (optional)
  preparedBy?: string;           // तयारी गर्नेको/बुझ्नेको नाम (optional)
  preparedSign?: string;         // सही (optional)
}

export interface PrintOrderSignatures {
  customerSign: string;   // अर्डर दिनेको सही
  operatorSign: string;   // अपरेटरको सही
  bindingSign: string;    // बाइन्डिङ गर्नेको सही
  approverSign: string;   // प्रमाणित गर्नेको सही
}

export interface PrintOrderFormData {
  jobTitle: string;
  orderDate: string;
  dueDate: string;
  quantity: number;
  measurementUnit: string;
  preparedSize: string;
  selectedMachine: string;
  printMaterial: string;
  orderType: string;
  orderNature: string;
  workflow: string;
  workflowTemplateId?: string;
  priority: 'standard' | 'rush' | 'urgent';
  specialInstructions: string;
  specRows: PrintOrderSpecRow[];
  finishing: PrintOrderFinishing;
  signatures: PrintOrderSignatures;
}

// ============================================================================
// 2. PRODUCT ORDER SPECIFICATION TYPES (Physical Voucher - Image 2)
// ============================================================================

export interface ProductOrderRow {
  sn: number;             // क्र.सं. (१-१५)
  itemId?: string;        // Catalog Item ID if selected
  description: string;    // सामानको विवरण
  quantity: string;       // परिमाण
  unit: string;           // ईकाई
  source: 'purchase' | 'store' | ''; // सामानको स्रोत (खरिद / स्टोर)
  remarks?: string;       // कैफियत
}

export interface ProductOrderSignatures {
  receiverName: string;   // अर्डर लिनेको नाम
  receiverSign?: string;  // अर्डर लिनेको सहि
  receiverDate?: string;
  approverName: string;   // प्रमाणित गर्नेको नाम
  approverSign?: string;  // प्रमाणित गर्नेको सहि
  approverDate?: string;
}

export interface ProductOrderFormData {
  jobTitle?: string;       // प्रयोजन / शीर्षक
  workflowTemplateId?: string;
  orderTitle: string;     // अर्डर शीर्षक / प्रयोजन
  orderDate: string;      // मिति
  dueDate: string;        // आवश्यक मिति
  deliveryAddress: string;// आपूर्ति ठेगाना
  priority: 'standard' | 'rush' | 'urgent';
  specialInstructions: string;
  rows: ProductOrderRow[];
  signatures: ProductOrderSignatures;
}
