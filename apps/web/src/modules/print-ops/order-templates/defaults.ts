import { ADToBS } from 'bikram-sambat-js';
import {
  PrintOrderFormData,
  PrintOrderSpecRow,
  ProductOrderFormData,
  ProductOrderRow,
} from './types';

export const inputDate = (days = 0): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const iso = date.toISOString().slice(0, 10);
  try {
    return ADToBS(iso);
  } catch {
    return iso;
  }
};

/**
 * Normalizes GSM numbers:
 * Converts Nepali digits (०-९) to English digits (0-9)
 * and strips any non-numeric characters.
 */
export const normalizeGsmToEnglishNumber = (input: string): string => {
  const nepaliDigits: Record<string, string> = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  };
  const converted = input.replace(/[०-९]/g, (char) => nepaliDigits[char] ?? char);
  return converted.replace(/[^0-9]/g, '');
};

export const defaultPrintOrderRows: PrintOrderSpecRow[] = [
  {
    description: '',
    paperQuality: '',
    fullSheetSize: '',
    gsm: '',
    paperQuantity: '',
    cutSize: '',
    impressions: '',
    plateCount: '',
    color: '',
    machineName: '',
    remarks: '',
  },
];

export const defaultPrintOrderFormData: PrintOrderFormData = {
  jobTitle: '',
  orderDate: inputDate(0),
  dueDate: inputDate(4),
  quantity: 1000,
  measurementUnit: 'थान',
  preparedSize: 'A4 (210 x 297 mm)',
  selectedMachine: '',
  printMaterial: 'आफ्नै कागज',
  orderType: 'सामान्य छपाई',
  orderNature: 'कमर्सियल',
  workflow: 'डिजाइन → प्लेट → छपाई → फिनिसिङ',
  workflowTemplateId: '',
  priority: 'standard',
  specialInstructions: '',
  specRows: defaultPrintOrderRows,
  finishing: {
    foldingForms: '',
    totalFolderImpression: '',
    coverLamination: '',
    binding: '',
    deliveryDate: '',
    invoiceChallanNo: '',
  },
  signatures: {
    customerSign: '',
    operatorSign: '',
    bindingSign: '',
    approverSign: '',
  },
};

export const createInitialProductRows = (count = 5): ProductOrderRow[] => {
  return Array.from({ length: count }, (_, i) => ({
    sn: i + 1,
    description: '',
    quantity: '',
    unit: 'थान',
    source: '',
    remarks: '',
  }));
};

export const defaultProductOrderFormData: ProductOrderFormData = {
  orderTitle: '',
  jobTitle: '',
  workflowTemplateId: '',
  orderDate: inputDate(0),
  dueDate: inputDate(3),
  deliveryAddress: '',
  priority: 'standard',
  specialInstructions: '',
  rows: createInitialProductRows(5),
  signatures: {
    receiverName: '',
    receiverSign: '',
    receiverDate: '',
    approverName: '',
    approverSign: '',
    approverDate: '',
  },
};
