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
import { api, Customer, DispatchItem, DispatchOrder, JobOrder } from '../../services/api';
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

  // Goods Items
  const [items, setItems] = useState<DispatchItem[]>(initialItems());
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

  // Client selection state
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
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
    staleTime: 60_000,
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
        latestItems.current = dispatchDraft.items;
        setItems(dispatchDraft.items);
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
    latestItems.current = startingItems;
    setItems(startingItems);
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
  const displayCompanyName =
    selectedCompany?.name || companyInfo?.company_name || 'प्रिन्टफ्लो डिजिटल प्रेस';
  const displayCompanyPan =
    selectedCompany?.pan || selectedCompany?.vat || companyInfo?.pan || '';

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
    const sourceItems = source.length ? source : initialItems();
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
          latestItems.current = savedDraft.items;
          setItems(savedDraft.items);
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
        quantity: 1,
        unit: 'थान',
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
        style={{ fontFamily: "'Inter', 'Noto Sans Devanagari', sans-serif" }}
        className={`w-full max-w-[210mm] min-w-[680px] bg-white border-2 border-stone-900 shadow-2xl text-stone-950 text-[11px] leading-[1.4] select-text print:shadow-none print:border-stone-900 print:w-full print:max-w-none print:min-w-0 mb-12 box-border ${isExporting ? 'exporting-bill shadow-none' : ''}`}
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
        {/* Header Title Bar */}
        <div className="p-4 border-b-2 border-stone-900">
          <div className="flex flex-col items-center text-center">
            {companies.length > 0 && !isExporting ? (
              <>
                <select
                  aria-label="Dispatch company"
                  value={selectedCompanyId}
                  onChange={(event) => handleSelectCompany(event.target.value)}
                  disabled={isReadOnly}
                  className="no-print w-full max-w-[460px] rounded-md border border-stone-300 bg-stone-100 px-3 py-1.5 text-center text-[14px] font-semibold leading-[1.35] text-stone-800 focus:border-teal-700 focus:outline-none disabled:cursor-default"
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
                <div className="hidden print:block text-[14px] font-semibold leading-[1.35] text-stone-700">
                  {displayCompanyName}
                </div>
              </>
            ) : (
              <div className="text-[14px] font-semibold leading-[1.35] text-stone-700">
                {displayCompanyName}
              </div>
            )}
            <h1 className="mt-1.5 text-[24px] font-bold leading-[1.2] tracking-normal text-blue-900 print:text-black">
              चलानी बिल
            </h1>
          </div>

          <div className="mt-2 flex items-start justify-between gap-4">
            {/* LEFT SIDE: Chalani Number and Client Information */}
            <div className="space-y-1 text-left">
              <div className="flex items-center gap-1 text-[12px] font-semibold leading-[1.4] text-stone-900">
                <span className="font-semibold">चलानी नं.:</span>
                {isReadOnly || isExporting ? (
                  <span className="font-semibold text-stone-950">
                    {toNepaliDigits(billNumber) || dispatchPreview?.nextNumber || '—'}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    placeholder={dispatchPreview?.nextNumber || 'स्वचालित {XX {SN} XX}'}
                    className="font-semibold text-stone-950 bg-transparent border-b border-dashed border-stone-400 print:border-none print:p-0 focus:border-stone-900 focus:outline-none px-1 py-0 text-[12px] leading-[1.4] w-44 hover:border-stone-600 transition-colors"
                    title="चलानी नम्बर (खाली छोडेमा स्वतः जेनेरेट हुनेछ)"
                  />
                )}
              </div>
              <div className="text-[11px] leading-[1.4] text-stone-900">
                <span className="font-semibold">ग्राहकको नाम (Client Name): </span>
                {isReadOnly ? (
                  <span className="font-normal text-stone-950">
                    {order.customerName || '—'}
                  </span>
                ) : (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setClientSearchQuery('');
                      setIsClientModalOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setClientSearchQuery('');
                        setIsClientModalOpen(true);
                      }
                    }}
                    className="cursor-pointer font-normal text-stone-950 hover:text-teal-800 focus:outline-none"
                    title="ग्राहक छान्न क्लिक गर्नुहोस्"
                  >
                    {selectedCustomer
                      ? selectedCustomer.companyName || selectedCustomer.contactPerson
                      : '....................................................'}
                  </span>
                )}
              </div>
              <p className="text-[11px] leading-[1.4] text-stone-900">
                <span className="font-semibold">ठेगाना (Address): </span>
                {isReadOnly ? (
                  <span className="font-normal text-stone-950">
                    {order.customer?.address || ''}
                  </span>
                ) : selectedCustomer ? (
                  <span className="font-normal text-stone-950">
                    {selectedCustomer.address || ''}
                  </span>
                ) : (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setClientSearchQuery('');
                      setIsClientModalOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setClientSearchQuery('');
                        setIsClientModalOpen(true);
                      }
                    }}
                    className="cursor-pointer font-normal text-stone-950 hover:text-teal-800 focus:outline-none"
                    title="ग्राहक छान्न क्लिक गर्नुहोस्"
                  >
                    ............................................
                  </span>
                )}
              </p>
            </div>

            {/* RIGHT SIDE: Order Information */}
            <div className="text-right shrink-0 space-y-1">
              <p className="text-[11px] leading-[1.4] text-stone-900">
                <span className="font-semibold">अर्डर नं.:</span>{' '}
                <span className="font-normal text-stone-950">{order.orderNumber}</span>
              </p>
              <p className="text-[11px] leading-[1.4] text-stone-900">
                <span className="font-semibold">मिति:</span>{' '}
                <span className="font-normal text-stone-950">{toNepaliDigits(dispatchDate)}</span>
              </p>
              {displayCompanyPan && (
                <p className="text-[11px] leading-[1.4] text-stone-900">
                  <span className="font-semibold">प्यान नं.:</span>{' '}
                  <span className="font-normal text-stone-950">{displayCompanyPan}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 1: Goods Details (Product Order) OR Order Name (Print Order) */}
        {/* ------------------------------------------------------------------- */}
        {isProductOrder ? (
          <div className="border-b-2 border-stone-900">
            <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold leading-[1.35] text-stone-900 uppercase tracking-wide">
              १. सामग्री विवरण (Goods Details)
            </div>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-stone-900 bg-stone-100 text-[11px] font-bold text-stone-900">
                <th className="p-2 border-r border-stone-900 w-12 text-center">क्र.सं. (SN)</th>
                <th className="p-2 border-r border-stone-900">Product Name & Desc (सामग्री / विवरण)</th>
                <th className="p-2 border-r border-stone-900 w-28 text-center">Quantity (परिमाण)</th>
                <th className="p-2 border-r border-stone-900 w-24 text-center">Taxable / Rate (दर)</th>
                <th className="p-2 border-r border-stone-900 w-28 text-center">Amount Rs. (रकम)</th>
                {!isReadOnly && <th className="p-2 w-10 text-center no-print">कार्य</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-900">
              {items.map((item, index) => (
                <tr key={index} className="hover:bg-amber-50/20">
                  <td className="p-1 border-r border-stone-900 text-center font-mono font-bold bg-stone-50/40 text-stone-700">
                    {toNepaliDigits(item.sn || index + 1)}
                  </td>
                  <td className="p-1 border-r border-stone-900">
                    {isReadOnly ? (
                      <div className="px-1.5 py-1 text-xs font-bold text-stone-950 break-words whitespace-normal leading-normal">
                        {item.product}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={item.product}
                        onChange={(e) => handleItemChange(index, 'product', e.target.value)}
                        placeholder="वस्तुको विवरण..."
                        className="w-full border-0 bg-transparent px-1.5 py-1 text-xs font-bold text-stone-950 focus:outline-none focus:bg-amber-50 rounded-none"
                      />
                    )}
                  </td>
                  <td className="p-1 border-r border-stone-900">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max={remainingQuantity}
                        readOnly={isReadOnly}
                        disabled={isReadOnly || dispatchesLoading || dispatchesFetching || dispatchesError}
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                        className="w-16 border-0 bg-transparent px-1 py-1 font-bold text-center text-stone-950 focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                      />
                      <input
                        type="text"
                        readOnly={isReadOnly}
                        disabled={isReadOnly}
                        value={item.unit || 'थान'}
                        onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                        className="w-10 border-0 bg-transparent px-0.5 py-1 text-[10px] text-center text-stone-600 focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                      />
                    </div>
                  </td>
                  {/* Rate is completely blank as requested */}
                  <td className="p-1 border-r border-stone-900 bg-stone-50/20">
                    <input
                      type="text"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={item.rate || ''}
                      onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                      placeholder=""
                      className="w-full border-0 bg-transparent py-1 text-center focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                    />
                  </td>
                  {/* Amount is completely blank as requested */}
                  <td className="p-1 border-r border-stone-900 bg-stone-50/20">
                    <input
                      type="text"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={item.amount || ''}
                      onChange={(e) => handleItemChange(index, 'amount', e.target.value)}
                      placeholder=""
                      className="w-full border-0 bg-transparent py-1 text-center focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                    />
                  </td>
                  {!isReadOnly && (
                    <td className="p-1 text-center no-print">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        disabled={items.length <= 1}
                        className="p-1 text-stone-400 hover:text-rose-600 disabled:opacity-20 cursor-pointer transition-colors"
                        title="पङ्क्ति हटाउनुहोस्"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}

              {/* Merged row with centered add row button just above total row */}
              {!isReadOnly && (
                <tr className="no-print border-t border-stone-900 bg-stone-50 hover:bg-stone-100 transition-colors">
                  <td colSpan={6} className="p-2 text-center">
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="w-full sm:w-2/3 md:w-1/2 max-w-xl py-2 px-6 bg-white border border-stone-900 text-stone-900 hover:bg-stone-950 hover:text-white transition-all text-xs font-bold tracking-wide inline-flex items-center justify-center gap-2 rounded-none shadow-xs cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>थप सामग्री पङ्क्ति थप्नुहोस् (Add New Row)</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>

            {/* Total Footer Row */}
            <tfoot>
              <tr className="border-t-2 border-stone-900 bg-stone-100 font-bold">
                <td colSpan={2} className="p-2 border-r border-stone-900 text-right uppercase tracking-wider text-[11px]">
                  जम्मा परिमाण (Total Shipped Quantity):
                </td>
                <td className="p-2 border-r border-stone-900 text-center font-bold text-[12px] leading-[1.4] text-stone-950">
                  {toNepaliDigits(totalQuantity)}
                </td>
                <td className="p-2 border-r border-stone-900 bg-stone-100 text-center text-stone-400 font-normal">
                  —
                </td>
                <td className="p-2 border-r border-stone-900 bg-stone-100 text-center text-stone-400 font-normal">
                  —
                </td>
                {!isReadOnly && <td className="p-2 no-print bg-stone-100"></td>}
              </tr>
            </tfoot>
          </table>
        </div>
        ) : (
          <div className="border-b-2 border-stone-900">
            <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold leading-[1.35] text-stone-900 uppercase tracking-wide">
              १. अर्डरको नाम (Order Name)
            </div>
            <div className="p-3 bg-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">छपाई अर्डरको नाम / शीर्षक:</span>
                <div className="text-[11px] font-semibold leading-[1.4] text-stone-950 mt-0.5">
                  {order.jobTitle}
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div>
                  <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">अर्डर नं.:</span>
                  <span className="text-[11px] font-semibold leading-[1.4] text-stone-900">{order.orderNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">कागज / माध्यम:</span>
                  <span className="text-[11px] font-semibold leading-[1.4] text-stone-900">{order.paperType || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">चलानी परिमाण (Dispatch Quantity):</span>
                  <span className={`${isExporting ? 'inline' : 'hidden print:inline'} text-[11px] font-semibold leading-[1.4] text-stone-950`}>
                    {toNepaliDigits(dispatchQuantity || '0')} {order.extraProductionDetails?.measurementUnit || 'थान'}
                  </span>
                  {!isExporting && (
                  <div className="mt-1 flex items-center gap-1.5 no-print">
                    <input
                      aria-label="Dispatch quantity"
                      type="number"
                      min="1"
                      max={Math.min(orderQuantity, remainingQuantity)}
                      step="1"
                      value={dispatchQuantity}
                      disabled={isReadOnly || isSaving || dispatchesLoading || dispatchesFetching || dispatchesError || draftLoading}
                      onChange={(event) => scheduleDispatchQuantityAutosave(event.target.value)}
                      className="w-20 rounded border border-stone-300 bg-white px-1.5 py-1 text-[11px] font-semibold leading-[1.4] text-stone-950 focus:border-teal-600 focus:outline-none disabled:cursor-default disabled:bg-stone-50"
                    />
                    <span className="text-[10px] font-normal leading-[1.35] text-stone-600">{order.extraProductionDetails?.measurementUnit || 'थान'}</span>
                    <span className={`text-[10px] font-normal leading-[1.35] ${quantitySaveStatus === 'error' ? 'text-rose-600' : 'text-stone-500'}`} aria-live="polite">
                      {quantitySaveStatus === 'pending' || quantitySaveStatus === 'saving'
                        ? 'Saving...'
                        : quantitySaveStatus === 'saved'
                          ? 'Saved'
                          : quantitySaveStatus === 'error'
                            ? quantitySaveError
                            : ''}
                    </span>
                  </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 2: Vehicle Details                                          */}
        {/* ------------------------------------------------------------------- */}
        <div className="border-b-2 border-stone-900">
          <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold leading-[1.35] text-stone-900 uppercase tracking-wide">
            २. सवारी साधन विवरण (Vehicle Details)
          </div>
          <div className="grid grid-cols-4 divide-x divide-stone-900">
            <div className="p-2">
              <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">Mode:</span>
              <span className="text-[11px] font-semibold leading-[1.4] text-stone-900">{transportMode}</span>
            </div>
            <div className="p-2">
              <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">सवारी साधन नं. (Vehicle No):</span>
              {isReadOnly ? (
                <div className="text-[11px] font-semibold leading-[1.4] text-stone-950 py-0.5 break-words">
                  {vehicleNumber || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="बा २ प ४५६७"
                  className="w-full text-[11px] font-semibold leading-[1.4] text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
            <div className="p-2">
              <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">चालक / प्रतिनिधि (Driver):</span>
              {isReadOnly ? (
                <div className="text-[11px] font-semibold leading-[1.4] text-stone-950 py-0.5 break-words">
                  {driverName || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="चालकको नाम"
                  className="w-full text-[11px] font-semibold leading-[1.4] text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
            <div className="p-2">
              <span className="text-[10px] font-normal leading-[1.35] text-stone-500 block">सम्पर्क नं. (Phone):</span>
              {isReadOnly ? (
                <div className="text-[11px] font-semibold leading-[1.4] text-stone-950 py-0.5 break-words">
                  {driverPhone || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="९८..."
                  className="w-full text-[11px] font-semibold leading-[1.4] text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 3: Remarks                                                   */}
        <div className="border-b-2 border-stone-900">
          <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold leading-[1.35] text-stone-900 uppercase tracking-wide">
            ३. कैफियत (Remarks)
          </div>
          {isReadOnly || isExporting ? (
            <div className="min-h-12 whitespace-pre-wrap break-words p-2.5 text-[10.5px] font-normal leading-[1.45] text-stone-900">
              {remarks || '—'}
            </div>
          ) : (
            <>
              <textarea
                aria-label="Dispatch remarks"
                value={remarks}
                onChange={(event) => scheduleRemarksAutosave(event.target.value)}
                rows={2}
                placeholder="कैफियत लेख्नुहोस्..."
                className="no-print block min-h-12 w-full resize-y border-0 bg-white p-2.5 text-[10.5px] font-normal leading-[1.45] text-stone-900 focus:outline-none focus:bg-amber-50"
              />
              <div className="hidden print:block min-h-12 whitespace-pre-wrap break-words p-2.5 text-[10.5px] font-normal leading-[1.45] text-stone-900">
                {remarks || '—'}
              </div>
            </>
          )}
        </div>

        {/* SECTION 4: Signatures & Authorization                               */}
        {/* ------------------------------------------------------------------- */}
        <div className="p-4 grid grid-cols-2 gap-8">
          {/* Receiver Signature */}
          <div className="border border-dashed border-stone-400 p-4 rounded-xs bg-stone-50/50 flex flex-col justify-between h-36">
            <span className="text-[10px] font-semibold leading-[1.35] text-stone-700 uppercase tracking-wider block">
              बुझिलिनेको दस्तखत (Receiver's Signature)
            </span>
            <div className="space-y-1 pt-4 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[10px] font-normal leading-[1.4]">
                <span className="text-stone-500">नाम:</span>
                {isReadOnly ? (
                  <span className="font-normal text-stone-900 py-0.5 flex-1 break-words">
                    {receiverSignatureName || '___________________'}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={receiverSignatureName}
                    onChange={(e) => setReceiverSignatureName(e.target.value)}
                    placeholder="सामान बुझ्नेको नाम"
                    className="flex-1 text-[10px] font-normal leading-[1.4] text-stone-900 bg-transparent border-b border-stone-300 py-0.5"
                  />
                )}
              </div>
              <div className="text-[10px] font-normal leading-[1.4] text-stone-500">मिति / समय: ___________________</div>
            </div>
          </div>

          {/* Authorized Signatory */}
          <div className="border border-dashed border-stone-400 p-4 rounded-xs bg-stone-50/50 flex flex-col justify-between h-36">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold leading-[1.35] text-stone-700 uppercase tracking-wider">
                अधिकारिक हस्ताक्षर (Authorized Signatory)
              </span>
              <span className="text-[10px] font-normal leading-[1.4] text-stone-400 italic">संस्थाको छाप</span>
            </div>
            <div className="space-y-1 pt-4 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[10px] font-normal leading-[1.4]">
                <span className="text-stone-500">हस्ताक्षरकर्ता:</span>
                {isReadOnly ? (
                  <span className="font-normal text-stone-900 py-0.5 flex-1 break-words">
                    {authorizedSignatureName}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={authorizedSignatureName}
                    onChange={(e) => setAuthorizedSignatureName(e.target.value)}
                    className="flex-1 text-[10px] font-normal leading-[1.4] text-stone-900 bg-transparent border-b border-stone-300 py-0.5"
                  />
                )}
              </div>
              <div className="text-[10px] font-normal leading-[1.4] text-stone-500">{displayCompanyName}</div>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="bg-stone-100 border-t border-stone-900 px-4 py-2 text-[9px] font-normal leading-[1.4] text-stone-600 text-center">
          {companyInfo?.dispatch_terms || 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।'}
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
