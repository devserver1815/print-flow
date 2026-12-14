import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { ADToBS } from 'bikram-sambat-js';
import { api, Customer, DispatchItem, DispatchOrder, JobOrder, resolveCompanyLogoUrl } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';
import { Button } from '../../components/Button';
import { useAuth } from '../../context/AuthContext';

interface DispatchBillModalProps {
  order: JobOrder;
  existingDispatch?: DispatchOrder | null;
  readOnly?: boolean;
  autoDownloadPdf?: boolean;
  onClose: () => void;
  onSaved?: (dispatch: DispatchOrder) => void;
}

const NON_COUNTABLE_DISPATCH_STATUSES = new Set(['draft', 'cancelled', 'canceled', 'failed', 'error', 'void', 'rejected']);

const parsePositiveQuantity = (value: string | number): number | null => {
  if (typeof value === 'string' && value.trim() === '') return null;
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null;
};

export const DispatchBillModal: React.FC<DispatchBillModalProps> = ({
  order,
  existingDispatch,
  readOnly,
  autoDownloadPdf,
  onClose,
  onSaved,
}) => {
  const [createdDispatch, setCreatedDispatch] = useState<DispatchOrder | null>(existingDispatch || null);
  const isDispatched = Boolean(existingDispatch || createdDispatch);
  const isReadOnly = readOnly ?? isDispatched;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const billRef = useRef<HTMLDivElement>(null);
  const dispatchSubmissionLock = useRef(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveRevision = useRef(0);
  const autosavedRevision = useRef(0);
  const autosavePromise = useRef<Promise<void> | null>(null);
  const flushDraftBeforeClose = useRef<() => Promise<void>>(async () => undefined);
  const closeRequest = useRef<() => void>(() => undefined);
  const initialDispatchQuantity = existingDispatch
    ? String(existingDispatch.totalQuantity || existingDispatch.items?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) || '')
    : '';
  const latestQuantity = useRef(initialDispatchQuantity);
  const latestDraftId = useRef<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const orderQuantity = Number(order.quantity) || 0;
  const [dispatchQuantity, setDispatchQuantity] = useState(initialDispatchQuantity);
  const [quantitySaveStatus, setQuantitySaveStatus] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');
  const [quantitySaveError, setQuantitySaveError] = useState('');
  const quantityInitialized = useRef(Boolean(existingDispatch));

  // Auto download trigger if opened via download action button
  useEffect(() => {
    if (autoDownloadPdf) {
      const timer = setTimeout(() => {
        handleDownloadPdf();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [autoDownloadPdf]);

  // Initialize initial form state
  const todayBs = ADToBS(new Date().toISOString().slice(0, 10));

  // Determine initial items from existing dispatch, order productionItems, or generic
  const initialItems = (): DispatchItem[] => {
    if (existingDispatch?.items && existingDispatch.items.length > 0) {
      return existingDispatch.items;
    }
    const orderItems = order.productionItems || order.extraProductionDetails?.rows || [];
    if (Array.isArray(orderItems) && orderItems.length > 0) {
      const valid = orderItems.filter((it: any) => it.description || it.title || it.product);
      if (valid.length > 0) {
        return valid.map((it: any, index: number) => ({
          sn: index + 1,
          product: it.description || it.title || it.product || order.jobTitle,
          quantity: it.quantity || order.quantity,
          unit: it.unit || 'थान',
          rate: '',
          amount: '',
          remarks: it.remarks || '',
        }));
      }
    }
    return [
      {
        sn: 1,
        product: order.jobTitle,
        quantity: order.quantity,
        unit: order.extraProductionDetails?.measurementUnit || 'थान',
        rate: '',
        amount: '',
        remarks: '',
      },
    ];
  };

  const [billNumber, setBillNumber] = useState(existingDispatch?.dispatchNumber || '');
  const [dispatchDate, setDispatchDate] = useState(existingDispatch?.dispatchDate || todayBs);
  const [createdByName, setCreatedByName] = useState(
    existingDispatch?.createdByName || user?.nameNepali || 'प्रशासक'
  );
  const [remarks, setRemarks] = useState(existingDispatch?.notes || '');
  const latestRemarks = useRef(existingDispatch?.notes || '');
  const [transportMode, setTransportMode] = useState(existingDispatch?.transportMode || 'सडक (Road)');

  // Vehicle Details
  const [vehicleNumber, setVehicleNumber] = useState(existingDispatch?.vehicleNumber || '');
  const [driverName, setDriverName] = useState(existingDispatch?.driverName || '');
  const [driverPhone, setDriverPhone] = useState(existingDispatch?.driverPhone || '');

  // Signatures
  const [receiverSignatureName, setReceiverSignatureName] = useState(
    existingDispatch?.receiverSignatureName || ''
  );
  const [authorizedSignatureName, setAuthorizedSignatureName] = useState(
    existingDispatch?.authorizedSignatureName || user?.nameNepali || 'अधिकारिक प्रतिनिधि'
  );

  const padEditableRows = (list: DispatchItem[], minRows = 10): DispatchItem[] => {
    const result = list.map((it, idx) => ({ ...it, sn: idx + 1 }));
    if (isReadOnly) return result;
    while (result.length < minRows) {
      result.push({
        sn: result.length + 1,
        product: '',
        quantity: '' as any,
        unit: '',
        rate: '',
        amount: '',
        remarks: '',
      });
    }
    return result;
  };

  // Goods Items
  const [items, setItems] = useState<DispatchItem[]>(() => padEditableRows(initialItems(), 10));
  const latestItems = useRef<DispatchItem[]>(items);

  // Determine order type: Product Order vs Print Order
  const isProductOrder =
    order.extraProductionDetails?.templateType === 'product-order' ||
    order.paperType === 'सामान / स्टोर आपूर्ति' ||
    Boolean(order.orderNumber?.startsWith('PRD'));

  // Multi-company selection
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    existingDispatch?.companyId || order.companyId || ''
  );

  // Client selection & editable header fields
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [clientName, setClientName] = useState<string>('');
  const [clientAddress, setClientAddress] = useState<string>('');
  const [clientContact, setClientContact] = useState<string>('');
  const [clientPan, setClientPan] = useState<string>('');
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState('');

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
    staleTime: 60_000,
  });

  // Fetch companies list, company info fallback, and company-specific dispatch number preview
  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: api.getCompanies,
    staleTime: 0,
  });

  const { data: companyInfo } = useQuery({
    queryKey: ['company-info'],
    queryFn: api.getCompanyInfo,
    staleTime: 60_000,
  });

  const { data: dispatchPreview } = useQuery({
    queryKey: ['dispatch-number-preview', selectedCompanyId || 'default'],
    queryFn: () => api.getDispatchNumberPreview(selectedCompanyId || undefined),
    enabled: !isDispatched && Boolean(selectedCompanyId),
  });

  const { data: orderDispatches, isLoading: dispatchesLoading, isFetching: dispatchesFetching, isError: dispatchesError } = useQuery({
    queryKey: ['order-dispatches', order.id],
    queryFn: () => api.getOrderDispatches(order.id),
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const { data: dispatchDraft, isLoading: draftLoading } = useQuery({
    queryKey: ['dispatch-draft', order.id],
    queryFn: () => api.getDispatchDraft(order.id),
    enabled: !existingDispatch && !readOnly,
    staleTime: 0,
  });
  const savedOrderDispatches = orderDispatches || [];
  const totalAlreadyDispatched = savedOrderDispatches.reduce(
    (sum, dispatch) => NON_COUNTABLE_DISPATCH_STATUSES.has(String(dispatch.status || '').toLowerCase())
      ? sum
      : sum + (Number(dispatch.totalQuantity) > 0
      ? Number(dispatch.totalQuantity)
      : (dispatch.items || []).reduce((lineSum, item) => lineSum + (Number(item.quantity) || 0), 0)),
    0
  );
  const remainingQuantity = Math.max(0, orderQuantity - totalAlreadyDispatched);

  useEffect(() => {
    if (draftLoading || quantityInitialized.current || existingDispatch) return;
    if (dispatchDraft) {
      if (dispatchDraft.items?.length) {
        const padded = padEditableRows(dispatchDraft.items, 10);
        latestItems.current = padded;
        setItems(padded);
      }
      latestDraftId.current = dispatchDraft.id;
      setRemarks(dispatchDraft.notes || '');
      latestRemarks.current = dispatchDraft.notes || '';
      setDispatchQuantity(String(dispatchDraft.totalQuantity));
      latestQuantity.current = String(dispatchDraft.totalQuantity);
      autosavedRevision.current = autosaveRevision.current;
      setQuantitySaveStatus('saved');
      quantityInitialized.current = true;
      return;
    }
    if (!orderDispatches || dispatchesFetching) return;
    const remaining = Math.max(0, Number(order.quantity) - totalAlreadyDispatched);
    const startingItems = initialItems();
    if (startingItems.length === 1) {
      startingItems[0] = { ...startingItems[0], quantity: remaining };
    } else {
      startingItems.forEach((item) => {
        const matchedDispatchQuantity = savedOrderDispatches.reduce((sum, dispatch) => sum + (dispatch.items || [])
          .filter((dispatchItem) => String(dispatchItem.product || '').trim().toLowerCase() === String(item.product || '').trim().toLowerCase())
          .reduce((lineSum, dispatchItem) => lineSum + (Number(dispatchItem.quantity) || 0), 0), 0);
        item.quantity = Math.max(0, (Number(item.quantity) || 0) - matchedDispatchQuantity);
      });
    }
    const paddedStarting = padEditableRows(startingItems, 10);
    latestItems.current = paddedStarting;
    setItems(paddedStarting);
    setDispatchQuantity(String(remaining));
    latestQuantity.current = String(remaining);
    quantityInitialized.current = true;
  }, [dispatchDraft, draftLoading, orderDispatches, dispatchesFetching, existingDispatch, order.quantity, totalAlreadyDispatched]);

  // Select default company when companies list loads
  useEffect(() => {
    if (!isDispatched && companies.length > 0 && !selectedCompanyId) {
      const def = companies.find((c) => c.isDefault) || companies[0];
      if (def) {
        setSelectedCompanyId(def.id);
        if (def.authorizedSignatoryName && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
          setAuthorizedSignatureName(def.authorizedSignatoryName);
        }
      }
    }
  }, [companies, isDispatched, selectedCompanyId, user?.nameNepali]);

  // Fallback to legacy companyInfo if companies list is empty
  useEffect(() => {
    if (!isDispatched && companies.length === 0 && companyInfo) {
      if (companyInfo.authorized_signatory_name && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
        setAuthorizedSignatureName(companyInfo.authorized_signatory_name);
      }
    }
  }, [companies.length, companyInfo, isDispatched, user?.nameNepali]);

  const handleSelectCompany = (companyId: string) => {
    setSelectedCompanyId(companyId);
    const comp = companies.find((c) => c.id === companyId);
    if (comp) {
      if (comp.authorizedSignatoryName && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
        setAuthorizedSignatureName(comp.authorizedSignatoryName);
      }
    }
  };

  const selectedCompany =
    companies.find((company) => company.id === selectedCompanyId) ||
    existingDispatch?.company ||
    null;
  const displayCompanyName = selectedCompany
    ? selectedCompany.name
    : (companyInfo?.company_name || 'प्रिन्टफ्लो डिजिटल प्रेस');
  const displayCompanyNameEn = selectedCompany
    ? (selectedCompany.nameEn || '')
    : (companyInfo?.company_name_en || '');
  const displayCompanyAddress = selectedCompany
    ? (selectedCompany.address || '')
    : (companyInfo?.address || '');
  const displayCompanyPan = selectedCompany
    ? (selectedCompany.pan || selectedCompany.vat || '')
    : (companyInfo?.pan || '');
  const displayCompanyPhone = selectedCompany
    ? (selectedCompany.phone || '')
    : (companyInfo?.phone || '');
  const displayCompanyEmail = selectedCompany
    ? (selectedCompany.email || '')
    : (companyInfo?.email || '');
  const displayCompanyLogo = selectedCompany
    ? resolveCompanyLogoUrl(selectedCompany.logo || selectedCompany.metadata?.company_logo)
    : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRequest.current();
    };
    document.body.style.overflow = 'hidden';
    document.body.classList.add('has-app-modal');
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      document.body.classList.remove('has-app-modal');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Compute total quantity
  const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const buildItemsForQuantity = (source: DispatchItem[], quantity: number): DispatchItem[] => {
    const filled = source.filter(
      (it) => String(it.product || '').trim() !== '' || (Number(it.quantity) || 0) > 0
    );
    const sourceItems = filled.length ? filled : initialItems();
    const weights = sourceItems.map((item) => Math.max(0, Number(item.quantity) || 0));
    const weightTotal = weights.reduce((sum, value) => sum + value, 0);
    let allocated = 0;
    return sourceItems.map((item, index) => {
      const lineQuantity = index === sourceItems.length - 1
        ? Math.round((quantity - allocated) * 100) / 100
        : Math.round((weightTotal > 0 ? quantity * weights[index] / weightTotal : quantity / sourceItems.length) * 100) / 100;
      allocated += lineQuantity;
      return { ...item, quantity: lineQuantity, sn: index + 1 };
    }).filter((item) => Number(item.quantity) > 0)
      .map((item, index) => ({ ...item, sn: index + 1 }));
  };

  const saveLatestDispatchDraft = (): Promise<void> => {
    if (autosavePromise.current) return autosavePromise.current;
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    if (autosavedRevision.current >= autosaveRevision.current) return Promise.resolve();

    const operation = Promise.resolve().then(async () => {
      try {
        while (autosavedRevision.current < autosaveRevision.current) {
          const revision = autosaveRevision.current;
          const quantity = parsePositiveQuantity(latestQuantity.current);
          if (quantity === null) throw new Error('चलानी परिमाण शून्यभन्दा ठूलो हुनुपर्छ।');
          if (quantity > orderQuantity) throw new Error(`चलानी परिमाण मूल अर्डर परिमाण ${orderQuantity} भन्दा बढी हुन सक्दैन।`);
          if (quantity > remainingQuantity) throw new Error(`चलानी परिमाण हाल बाँकी ${remainingQuantity} भन्दा बढी हुन सक्दैन।`);
          const quantityItems = buildItemsForQuantity(latestItems.current, quantity);
          if (!quantityItems.length) throw new Error('चलानी सामग्री र परिमाण जाँच गर्नुहोस्।');

          setQuantitySaveStatus('saving');
          setQuantitySaveError('');
          let savedDraft: DispatchOrder;
          try {
            savedDraft = await api.saveDispatchDraft(order.id, {
              companyId: selectedCompanyId || undefined,
              dispatchDate,
              createdByName,
              notes: latestRemarks.current,
              items: quantityItems,
              totalQuantity: quantity,
            });
          } catch (error) {
            // If the user has entered a newer value while this request was in flight,
            // retry with that value instead of surfacing the stale request's error.
            if (revision !== autosaveRevision.current) continue;
            throw error;
          }
          autosavedRevision.current = revision;
          latestDraftId.current = savedDraft.id;
          const paddedSaved = padEditableRows(savedDraft.items || [], 10);
          latestItems.current = paddedSaved;
          setItems(paddedSaved);
          queryClient.setQueryData(['dispatch-draft', order.id], savedDraft);
          if (revision === autosaveRevision.current) {
            const savedValue = String(savedDraft.totalQuantity);
            latestQuantity.current = savedValue;
            setDispatchQuantity(savedValue);
            setQuantitySaveStatus('saved');
            setErrorMsg(null);
          }
        }
      } catch (error: any) {
        setQuantitySaveStatus('error');
        setQuantitySaveError(error.message || 'चलानी परिमाण सुरक्षित गर्न सकिएन।');
        throw error;
      }
    });
    const trackedOperation = operation.finally(() => {
      if (autosavePromise.current === trackedOperation) autosavePromise.current = null;
    });
    autosavePromise.current = trackedOperation;
    return trackedOperation;
  };

  const scheduleDispatchQuantityAutosave = (value: string) => {
    latestQuantity.current = value;
    setDispatchQuantity(value);
    setQuantitySaveStatus('pending');
    setQuantitySaveError('');
    setErrorMsg(null);
    setSaveSuccess(null);
    autosaveRevision.current += 1;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      void saveLatestDispatchDraft().catch(() => undefined);
    }, 600);
  };

  const scheduleRemarksAutosave = (value: string) => {
    latestRemarks.current = value;
    setRemarks(value);
    autosaveRevision.current += 1;
    setQuantitySaveStatus('pending');
    setQuantitySaveError('');
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      void saveLatestDispatchDraft().catch(() => undefined);
    }, 600);
  };

  flushDraftBeforeClose.current = saveLatestDispatchDraft;
  closeRequest.current = () => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    void flushDraftBeforeClose.current().catch(() => undefined).finally(onClose);
  };

  const handleItemChange = (index: number, field: keyof DispatchItem, val: any) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: val };
      latestItems.current = next;
      return next;
    });
  };

  const handleAddItem = () => {
    setItems((prev) => {
      const next = [
        ...prev,
        {
          sn: prev.length + 1,
          product: '',
          quantity: '' as any,
          unit: '',
          rate: '',
          amount: '',
          remarks: '',
        },
      ];
      latestItems.current = next;
      return next;
    });
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== index).map((it, idx) => ({ ...it, sn: idx + 1 }));
      latestItems.current = next;
      return next;
    });
  };

  // Save and generate dispatch ("चलानी गर्नुहोस्")
  const handleDispatch = async () => {
    // React state updates on the next render; the ref closes the rapid double-click window.
    if (dispatchSubmissionLock.current || isSaving) return;
    dispatchSubmissionLock.current = true;
    setIsSaving(true);
    setErrorMsg(null);
    setSaveSuccess(null);
    try {
      // Flush the debounced save first. The server revalidates again while holding
      // the order lock in the create transaction.
      await saveLatestDispatchDraft();
      const quantity = parsePositiveQuantity(latestQuantity.current);
      if (quantity === null) throw new Error('चलानी परिमाण शून्यभन्दा ठूलो हुनुपर्छ।');

      const [latestOrder, latestOrderDispatches] = await Promise.all([
        api.getOrderById(order.id),
        api.getOrderDispatches(order.id),
      ]);
      const originalQuantity = Number(latestOrder.quantity) || 0;
      const previouslyDispatched = latestOrderDispatches
        .filter((dispatch) => !NON_COUNTABLE_DISPATCH_STATUSES.has(String(dispatch.status || '').toLowerCase()))
        .reduce((sum, dispatch) => sum + (Number(dispatch.totalQuantity) > 0
          ? Number(dispatch.totalQuantity)
          : (dispatch.items || []).reduce((lineSum, item) => lineSum + (Number(item.quantity) || 0), 0)), 0);
      const remainingBefore = Math.max(0, originalQuantity - previouslyDispatched);
      if (quantity > originalQuantity) throw new Error(`चलानी परिमाण मूल अर्डर परिमाण ${originalQuantity} भन्दा बढी हुन सक्दैन।`);
      if (quantity > remainingBefore) throw new Error(`चलानी परिमाण बाँकी ${remainingBefore} भन्दा बढी हुन सक्दैन।`);
      if (!dispatchDate.trim() || !createdByName.trim()) {
        throw new Error('मिति र जारी गर्ने व्यक्ति विवरण भर्नुहोस्।');
      }
      const dispatchItems = buildItemsForQuantity(latestItems.current, quantity);
      if (dispatchItems.some((item) => !String(item.product || '').trim() || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0)) {
        throw new Error('प्रत्येक सामग्रीको विवरण र शून्यभन्दा ठूलो परिमाण भर्नुहोस्।');
      }

      const remainingAfter = Math.max(0, remainingBefore - quantity);
      const unit = order.extraProductionDetails?.measurementUnit || 'थान';
      const confirmation = remainingAfter === 0
        ? 'यस चलानीपछि अर्डरको सम्पूर्ण परिमाण पूरा हुनेछ। के तपाईं चलानी गर्न चाहनुहुन्छ?'
        : `यस चलानीपछि ${toNepaliDigits(remainingAfter)} ${unit} बाँकी रहनेछ। के तपाईं चलानी गर्न चाहनुहुन्छ?`;
      if (!window.confirm(confirmation)) return;

      const payload: Partial<DispatchOrder> & { draftId?: string } = {
        draftId: latestDraftId.current || undefined,
        companyId: selectedCompanyId || undefined,
        dispatchNumber: billNumber || undefined,
        dispatchDate,
        createdByName,
        transportMode,
        vehicleNumber,
        driverName,
        driverPhone,
        receiverSignatureName,
        authorizedSignatureName,
        notes: latestRemarks.current,
        items: dispatchItems,
        totalQuantity: quantity,
      };

      const saved = await api.createDispatchOrder(order.id, payload);
      queryClient.setQueryData<DispatchOrder[]>(['order-dispatches', order.id], (current) => {
        const dispatches = current || [];
        return dispatches.some((dispatch) => dispatch.id === saved.id) ? dispatches : [saved, ...dispatches];
      });
      queryClient.setQueryData(['dispatch-draft', order.id], null);
      latestDraftId.current = null;
      latestItems.current = saved.items;
      setCreatedDispatch(saved);
      setBillNumber(saved.dispatchNumber);
      const nextRemaining = Math.max(0, remainingBefore - Number(saved.totalQuantity || quantity));
      const isComplete = nextRemaining === 0;
      setSaveSuccess(
        isComplete
          ? `चलानी (${saved.dispatchNumber}) सफलतापूर्वक जारी भयो र अर्डर सम्पन्न गरियो। अब PDF/PNG डाउनलोड वा प्रिन्ट गर्न सक्नुहुन्छ।`
          : `आंशिक चलानी (${saved.dispatchNumber}) जारी भयो। बाँकी परिमाण: ${nextRemaining}। अब PDF/PNG डाउनलोड वा प्रिन्ट गर्न सक्नुहुन्छ।`
      );
      onSaved?.(saved);
    } catch (err: any) {
      console.error('Error saving dispatch order:', err);
      setErrorMsg(err.message || 'चलानी जारी गर्न सकिएन।');
    } finally {
      dispatchSubmissionLock.current = false;
      setIsSaving(false);
    }
  };

  // PDF Generation via jsPDF / html-to-image
  const handleDownloadPdf = async () => {
    if (!billRef.current || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setIsExporting(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 40)));
      const element = billRef.current;
      const dataUrl = await toPng(element, {
        quality: 1.0,
        pixelRatio: 3,
        backgroundColor: '#ffffff',
      });
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const marginX = 8; // 8mm safe left/right margin
      const marginY = 8; // 8mm safe top/bottom margin
      const contentWidth = pdfWidth - marginX * 2; // 194mm

      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const calculatedHeight = (img.height * contentWidth) / img.width;
      const maxAvailableHeight = pdfHeight - marginY * 2; // 281mm

      if (calculatedHeight <= maxAvailableHeight) {
        // Fits comfortably on single page with safe margins
        pdf.addImage(dataUrl, 'PNG', marginX, marginY, contentWidth, calculatedHeight, undefined, 'FAST');
      } else {
        // Scale down proportionally so nothing is cut off at the bottom either
        const scale = Math.min(contentWidth / img.width, maxAvailableHeight / img.height);
        const renderW = img.width * scale;
        const renderH = img.height * scale;
        const xOffset = (pdfWidth - renderW) / 2;
        pdf.addImage(dataUrl, 'PNG', xOffset, marginY, renderW, renderH, undefined, 'FAST');
      }

      const fileName = `Dispatch_${billNumber || order.orderNumber}.pdf`;
      pdf.save(fileName);
      setSaveSuccess(`PDF सुरक्षित भयो: ${fileName}`);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err) {
      console.error('PDF export error:', err);
      window.print();
    } finally {
      setIsExporting(false);
      setIsGeneratingPdf(false);
    }
  };

  // PNG Image Download
  const handleDownloadImage = async () => {
    if (!billRef.current || isGeneratingImage) return;
    setIsGeneratingImage(true);
    setIsExporting(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 40)));
      const dataUrl = await toPng(billRef.current, {
        quality: 1.0,
        pixelRatio: 3,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      const fileName = `Dispatch_${billNumber || order.orderNumber}.png`;
      link.download = fileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSaveSuccess(`तस्बिर सुरक्षित भयो: ${fileName}`);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err) {
      console.error('Image export error:', err);
      alert('तस्बिर तयार गर्दा त्रुटि भयो।');
    } finally {
      setIsExporting(false);
      setIsGeneratingImage(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-auto bg-stone-900/80 flex flex-col items-center justify-start p-3 sm:p-6 print:p-0 print:m-0 print:bg-white print:static print:overflow-visible"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Print stylesheet for clean ink-friendly printing with proper margins */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 8mm 10mm;
        }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            width: 100% !important;
            height: auto !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #dispatch-bill-sheet, #dispatch-bill-sheet * {
            visibility: visible !important;
          }
          #dispatch-bill-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 1.5px solid #000000 !important;
            box-shadow: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .no-print {
            display: none !important;
          }
          input, textarea, select {
            border: none !important;
            background: transparent !important;
            padding: 0 !important;
            box-shadow: none !important;
            outline: none !important;
            font-family: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            color: #000000 !important;
            appearance: none !important;
          }
          input[type=number]::-webkit-inner-spin-button,
          input[type=number]::-webkit-outer-spin-button {
            -webkit-appearance: none !important;
            margin: 0 !important;
          }
          /* Ensure crisp table lines on paper */
          table, th, td {
            border-color: #000000 !important;
          }
        }
      `}</style>

      {/* Floating Action Toolbar */}
      <div className="no-print w-full max-w-[210mm] min-w-[680px] bg-stone-900 text-white rounded-t border border-stone-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl mb-1.5">
        <div>
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-teal-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              डिस्प्याच चलानी बिल (Dispatch Bill)
            </h2>
            <span className="text-[10px] bg-teal-900/70 text-teal-300 px-2 py-0.5 border border-teal-700 font-mono">
              {billNumber || 'नयाँ चलानी'}
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            अर्डर: <span className="text-stone-200 font-bold">{order.orderNumber}</span> ({order.jobTitle})
          </p>
          {saveSuccess && (
            <p className="text-xs text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <CheckCircle2 size={13} /> {saveSuccess}
            </p>
          )}
          {errorMsg && (
            <p className="text-xs text-rose-400 font-medium mt-1">
              त्रुटि: {errorMsg}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isDispatched ? (
            <Button
              variant="primary"
              size="sm"
              onClick={handleDispatch}
              disabled={isSaving || quantitySaveStatus === 'saving' || draftLoading || dispatchesLoading || dispatchesFetching || dispatchesError || parsePositiveQuantity(dispatchQuantity) === null || Number(dispatchQuantity) > orderQuantity || Number(dispatchQuantity) > remainingQuantity || !dispatchDate.trim() || !createdByName.trim() || items.length === 0}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold border-0 shadow-md"
              icon={isSaving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              title={
                `चलानी परिमाण ${dispatchQuantity || '—'} जारी गर्नुहोस्`
              }
            >
              {isSaving ? 'चलानि गरिँदैछ...' : 'चलानि गर्नुहोस्'}
            </Button>
          ) : (
            <>
              <span className="text-[11px] font-bold px-2.5 py-1 bg-teal-900/60 text-teal-300 border border-teal-700 font-mono">
                जारी गरिएको चलानी बिल
              </span>

              {/* PDF Download Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf || isGeneratingImage}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={isGeneratingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              >
                PDF
              </Button>

              {/* Image Download Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadImage}
                disabled={isGeneratingPdf || isGeneratingImage}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={isGeneratingImage ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
              >
                PNG
              </Button>

              {/* Print Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={<Printer size={14} />}
              >
                प्रिन्ट
              </Button>
            </>
          )}

          {/* Close */}
          <button
            type="button"
            onClick={() => closeRequest.current()}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors ml-1 cursor-pointer"
            title="बन्द गर्नुहोस्"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PRINTABLE DISPATCH BILL (Modeled after reference image)                */}
      {/* ===================================================================== */}
      <div
        id="dispatch-bill-sheet"
        ref={billRef}
        style={{ fontFamily: "'Inter', sans-serif" }}
        className={`w-full max-w-[210mm] min-w-[680px] bg-white text-black text-[11px] leading-[1.4] select-text p-[12mm] print:p-[10mm] print:shadow-none print:w-full print:max-w-none print:min-w-0 mb-12 box-border ${isExporting ? 'exporting-bill shadow-none' : 'shadow-2xl border border-stone-300'}`}
      >
        {isExporting && (
          <style>{`
            .exporting-bill .no-print { display: none !important; }
            .exporting-bill input,
            .exporting-bill textarea,
            .exporting-bill select {
              border: none !important;
              outline: none !important;
              background: transparent !important;
              box-shadow: none !important;
              appearance: none !important;
              -webkit-appearance: none !important;
              padding-left: 0 !important;
              padding-right: 0 !important;
            }
          `}</style>
        )}

        {/* 1. Company Header & Logo */}
        <div className="flex items-start justify-between gap-4 pb-4">
          {/* Left Side: Logo + Company Details */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {displayCompanyLogo && (
              <div className="w-24 h-16 shrink-0 flex items-center justify-center">
                <img
                  src={displayCompanyLogo}
                  alt={displayCompanyName}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {companies.length > 0 && !isReadOnly && !isExporting ? (
                <select
                  aria-label="Dispatch company"
                  value={selectedCompanyId}
                  onChange={(event) => handleSelectCompany(event.target.value)}
                  className="no-print w-full max-w-[360px] border-b border-dotted border-black bg-transparent py-0 text-[16px] font-semibold leading-[1.25] text-black focus:outline-none cursor-pointer"
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-[16px] font-semibold leading-[1.25] text-black">
                  {displayCompanyName}
                </div>
              )}
              {displayCompanyNameEn && (
                <div className="text-[13px] font-semibold leading-[1.25] text-black mt-0.5">
                  {displayCompanyNameEn}
                </div>
              )}
              <div className="text-[10.5px] font-normal leading-[1.35] text-black mt-0.5">
                {displayCompanyAddress && <span>{displayCompanyAddress}</span>}
                {displayCompanyAddress && displayCompanyPan && <span>, </span>}
                {displayCompanyPan && <span>PAN: {displayCompanyPan}</span>}
              </div>
            </div>
          </div>

          {/* Right Side: DELIVERY CHALLAN Title + Challan No. */}
          <div className="shrink-0 text-right">
            <div className="inline-block bg-black text-white px-4 py-1 text-[13px] font-semibold tracking-wider uppercase">
              DELIVERY CHALLAN
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] font-normal text-black">
              <span>Challan No.</span>
              {isReadOnly || isExporting ? (
                <span className="border-b border-dotted border-black min-w-[80px] text-left px-1 font-medium">
                  {billNumber || dispatchPreview?.nextNumber || ''}
                </span>
              ) : (
                <input
                  type="text"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder={dispatchPreview?.nextNumber || ''}
                  className="w-24 border-b border-dotted border-black bg-transparent px-1 py-0 text-[11px] font-medium text-black focus:outline-none"
                  title="Challan Number (leave blank to auto-generate)"
                />
              )}
            </div>
          </div>
        </div>

        {/* 2. Client Information Section */}
        <div className="space-y-1.5 pb-2 text-[11px] text-black">
          <div className="flex items-baseline gap-4">
            <div className="flex items-baseline gap-1.5 flex-1 min-w-0">
              <span className="shrink-0">To :</span>
              {isReadOnly || isExporting ? (
                <span className="flex-1 border-b border-dotted border-black px-1 truncate">
                  {clientName || (isReadOnly ? order.customerName : '') || ''}
                </span>
              ) : (
                <div className="flex-1 flex items-center gap-1 border-b border-dotted border-black min-w-0">
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder=""
                    className="flex-1 min-w-0 bg-transparent px-1 py-0 text-[11px] text-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setClientSearchQuery('');
                      setIsClientModalOpen(true);
                    }}
                    className="no-print p-0.5 text-stone-400 hover:text-black cursor-pointer shrink-0"
                    title="Select existing client"
                  >
                    <Search size={12} />
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 w-44 shrink-0">
              <span className="shrink-0">Date:</span>
              {isReadOnly || isExporting ? (
                <span className="flex-1 border-b border-dotted border-black px-1">
                  {dispatchDate}
                </span>
              ) : (
                <input
                  type="text"
                  value={dispatchDate}
                  onChange={(e) => setDispatchDate(e.target.value)}
                  className="flex-1 min-w-0 border-b border-dotted border-black bg-transparent px-1 py-0 text-[11px] text-black focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <div className="flex items-baseline gap-1.5 flex-[1.5] min-w-0">
              <span className="shrink-0">Address:</span>
              {isReadOnly || isExporting ? (
                <span className="flex-1 border-b border-dotted border-black px-1 truncate">
                  {clientAddress || order.customer?.address || ''}
                </span>
              ) : (
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder=""
                  className="flex-1 min-w-0 border-b border-dotted border-black bg-transparent px-1 py-0 text-[11px] text-black focus:outline-none"
                />
              )}
            </div>
            <div className="flex items-baseline gap-1.5 flex-1 min-w-0">
              <span className="shrink-0">Contact:</span>
              {isReadOnly || isExporting ? (
                <span className="flex-1 border-b border-dotted border-black px-1 truncate">
                  {clientContact || order.customer?.mobile || ''}
                </span>
              ) : (
                <input
                  type="text"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder=""
                  className="flex-1 min-w-0 border-b border-dotted border-black bg-transparent px-1 py-0 text-[11px] text-black focus:outline-none"
                />
              )}
            </div>
            <div className="flex items-baseline gap-1.5 w-40 shrink-0">
              <span className="shrink-0">PAN No.:</span>
              {isReadOnly || isExporting ? (
                <span className="flex-1 border-b border-dotted border-black px-1 truncate">
                  {clientPan || order.customer?.pan || ''}
                </span>
              ) : (
                <input
                  type="text"
                  value={clientPan}
                  onChange={(e) => setClientPan(e.target.value)}
                  placeholder=""
                  className="flex-1 min-w-0 border-b border-dotted border-black bg-transparent px-1 py-0 text-[11px] text-black focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* 3. Delivery Challan Table */}
        <div className="mb-3">
          <table className="w-full border-collapse border border-black text-[11px] bg-white">
            <thead>
              <tr className="border-b border-black bg-white text-black">
                <th className="border-r border-black px-1.5 py-1.5 w-12 text-center font-normal">
                  S.N.
                </th>
                <th className="border-r border-black px-2 py-1.5 text-center font-normal">
                  Particulars
                </th>
                <th className="border-r border-black px-1.5 py-1.5 w-20 text-center font-normal">
                  Qty.
                </th>
                <th className="border-r border-black px-1.5 py-1.5 w-20 text-center font-normal">
                  Unit
                </th>
                <th className="px-1.5 py-1.5 w-28 text-center font-normal">
                  Remarks
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const hasRowContent = Boolean(
                  String(item.product || '').trim() ||
                  (item.quantity !== '' && item.quantity !== null && item.quantity !== undefined) ||
                  String(item.unit || '').trim() ||
                  String(item.remarks || '').trim()
                );
                const rowSerialNumber = hasRowContent
                  ? items.slice(0, index + 1).filter(
                      (it) =>
                        Boolean(
                          String(it.product || '').trim() ||
                          (it.quantity !== '' && it.quantity !== null && it.quantity !== undefined) ||
                          String(it.unit || '').trim() ||
                          String(it.remarks || '').trim()
                        )
                    ).length
                  : '';
                return (
                <tr key={index} className="border-b border-black h-7 group">
                  <td className="border-r border-black px-1.5 py-0.5 text-center font-normal text-black">
                    {rowSerialNumber}
                  </td>
                  <td className="border-r border-black px-2 py-0.5 text-black">
                    {isReadOnly || isExporting ? (
                      <div className="break-words whitespace-normal">{item.product}</div>
                    ) : (
                      <input
                        type="text"
                        value={item.product}
                        onChange={(e) => handleItemChange(index, 'product', e.target.value)}
                        placeholder=""
                        className="w-full border-0 bg-transparent py-0 text-[11px] text-black focus:outline-none"
                      />
                    )}
                  </td>
                  <td className="border-r border-black px-1.5 py-0.5 text-center text-black">
                    {isReadOnly || isExporting ? (
                      <span>{item.quantity || ''}</span>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        max={remainingQuantity}
                        disabled={dispatchesLoading || dispatchesFetching || dispatchesError}
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                        className="w-full border-0 bg-transparent py-0 text-center text-[11px] text-black focus:outline-none"
                      />
                    )}
                  </td>
                  <td className="border-r border-black px-1.5 py-0.5 text-center text-black">
                    {isReadOnly || isExporting ? (
                      <span>{item.unit || ''}</span>
                    ) : (
                      <input
                        type="text"
                        value={item.unit || ''}
                        onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                        className="w-full border-0 bg-transparent py-0 text-center text-[11px] text-black focus:outline-none"
                      />
                    )}
                  </td>
                  <td className="px-1.5 py-0.5 text-black">
                    <div className="flex items-center gap-1">
                      {isReadOnly || isExporting ? (
                        <span className="flex-1">{item.remarks || ''}</span>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={item.remarks || ''}
                            onChange={(e) => handleItemChange(index, 'remarks', e.target.value)}
                            className="w-full border-0 bg-transparent py-0 text-[11px] text-black focus:outline-none"
                          />
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(index)}
                              className="no-print opacity-0 group-hover:opacity-100 text-stone-400 hover:text-red-600 cursor-pointer shrink-0"
                              title="Remove row"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
              {/* Blank rows for read-only/print padding when fewer than 10 rows */}
              {(isReadOnly || isExporting) &&
                Array.from({ length: Math.max(0, 10 - items.length) }).map((_, emptyIdx) => (
                  <tr key={`empty-${emptyIdx}`} className="border-b border-black h-7">
                    <td className="border-r border-black">&nbsp;</td>
                    <td className="border-r border-black">&nbsp;</td>
                    <td className="border-r border-black">&nbsp;</td>
                    <td className="border-r border-black">&nbsp;</td>
                    <td>&nbsp;</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!isReadOnly && !isExporting && (
            <div className="mt-1.5 flex justify-end no-print">
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 border border-black bg-white px-3 py-1 text-[11px] font-medium text-black hover:bg-stone-100 cursor-pointer"
              >
                <Plus size={12} />
                <span>Add Row</span>
              </button>
            </div>
          )}
        </div>

        {/* 4. Bottom Signature Section (2-Column Dashed Boxes) */}
        <div className="grid grid-cols-2 gap-6 pt-2">
          {/* Left: Receiver's Signature */}
          <div className="border border-dashed border-stone-400 p-4 flex flex-col justify-between h-36 bg-white">
            <div className="text-[10px] font-semibold text-stone-700 uppercase tracking-wider">
              बुझिलिनेको दस्तखत (RECEIVER&apos;S SIGNATURE)
            </div>
            <div className="space-y-1 pt-3 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[10px] font-normal text-stone-700">
                <span>नाम:</span>
                {isReadOnly || isExporting ? (
                  <span className="flex-1 break-words text-black">
                    {receiverSignatureName || '___________________'}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={receiverSignatureName}
                    onChange={(e) => setReceiverSignatureName(e.target.value)}
                    placeholder="सामान बुझ्नेको नाम"
                    className="flex-1 text-[10px] font-normal text-black bg-transparent border-b border-stone-300 py-0 focus:outline-none"
                  />
                )}
              </div>
              <div className="text-[10px] font-normal text-stone-500">
                मिति / समय: ___________________
              </div>
            </div>
          </div>

          {/* Right: Authorized Signatory */}
          <div className="border border-dashed border-stone-400 p-4 flex flex-col justify-between h-36 bg-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-stone-700 uppercase tracking-wider whitespace-nowrap">
                आधिकारिक हस्ताक्षर (AUTHORIZED SIGNATORY)
              </span>
              <span className="text-[10px] font-normal text-stone-400 italic shrink-0">
                संस्थाको छाप
              </span>
            </div>
            <div className="space-y-1 pt-3 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[10px] font-normal text-stone-700">
                <span>हस्ताक्षरकर्ता:</span>
                {isReadOnly || isExporting ? (
                  <span className="flex-1 break-words text-black">
                    {authorizedSignatureName}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={authorizedSignatureName}
                    onChange={(e) => setAuthorizedSignatureName(e.target.value)}
                    className="flex-1 text-[10.5px] font-normal text-black bg-transparent border-b border-stone-300 py-0 focus:outline-none"
                  />
                )}
              </div>
              <div className="text-[10.5px] font-normal text-stone-600">
                {displayCompanyName}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Searchable Client Selection Popup */}
      {isClientModalOpen && (
        <div
          className="no-print fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setIsClientModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white shadow-2xl border border-stone-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3 bg-stone-50">
              <h3 className="text-sm font-bold text-stone-900">ग्राहक छान्नुहोस् (Select Client)</h3>
              <button
                type="button"
                onClick={() => setIsClientModalOpen(false)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-800"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-3 border-b border-stone-200">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  autoFocus
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="ग्राहकको नाम वा ठेगाना खोज्नुहोस्..."
                  className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 py-2 text-xs text-stone-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-stone-100">
              {customers
                .filter((c) => {
                  const q = clientSearchQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (c.companyName || '').toLowerCase().includes(q) ||
                    (c.contactPerson || '').toLowerCase().includes(q) ||
                    (c.address || '').toLowerCase().includes(q)
                  );
                })
                .map((c) => {
                  const displayName = c.companyName || c.contactPerson;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setClientName(c.companyName || c.contactPerson || '');
                        setClientAddress(c.address || '');
                        setClientContact(c.mobile || '');
                        setClientPan(c.pan || '');
                        setIsClientModalOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-teal-50 transition-colors flex flex-col gap-0.5"
                    >
                      <span className="text-xs font-bold text-stone-900">{displayName}</span>
                      {c.address && (
                        <span className="text-[11px] text-stone-500">{c.address}</span>
                      )}
                    </button>
                  );
                })}
              {customers.length === 0 && (
                <div className="px-4 py-6 text-center text-xs text-stone-500">
                  कुनै ग्राहक फेला परेन।
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
