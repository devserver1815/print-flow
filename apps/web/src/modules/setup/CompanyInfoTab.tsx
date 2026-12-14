import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  FileText,
  Save,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Hash,
  Truck,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api, Company, resolveCompanyLogoUrl } from '../../services/api';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { toNepaliDigits } from '../../locales/i18n';

export const CompanyInfoTab: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const queryClient = useQueryClient();
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Selected company for Card 1 & Card 2
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [isAddingCompany, setIsAddingCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyPan, setNewCompanyPan] = useState('');
  const [newCompanyAddress, setNewCompanyAddress] = useState('');
  const [newCompanyPrefix, setNewCompanyPrefix] = useState('DB-२०८१-');

  // Collapsible Metadata Card & per-company expand state
  const [isMetadataCardOpen, setIsMetadataCardOpen] = useState(true);
  const [expandedCompanies, setExpandedCompanies] = useState<Record<string, boolean>>({});
  const [companyCustomEntries, setCompanyCustomEntries] = useState<
    Record<string, Array<{ key: string; value: string }>>
  >({});

  // Form state for selected company
  const [formData, setFormData] = useState<Record<string, string>>({
    company_name: '',
    company_name_en: '',
    address: '',
    dispatch_from: '',
    pan: '',
    vat: '',
    phone: '',
    email: '',
    website: '',
    authorized_signatory_name: '',
    dispatch_prefix: 'DB-२०८१-',
    dispatch_suffix: '',
    dispatch_sn_pad: '3',
    dispatch_terms: '',
  });

  // Fetch all companies
  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: api.getCompanies,
    staleTime: 0,
  });

  // Fetch next dispatch preview for selected company
  const { data: dispatchPreview, refetch: refetchPreview } = useQuery({
    queryKey: ['dispatch-number-preview', selectedCompanyId || 'default'],
    queryFn: () => api.getDispatchNumberPreview(selectedCompanyId || undefined),
  });

  // Initialize selected company & per-company metadata entries
  useEffect(() => {
    if (companies.length > 0) {
      const selected = companies.some((c) => c.id === selectedCompanyId)
        ? selectedCompanyId
        : (companies.find((c) => c.isDefault) || companies[0]).id;
      setSelectedCompanyId(selected);

      const nextEntries: Record<string, Array<{ key: string; value: string }>> = {};
      for (const comp of companies) {
        const meta = comp.metadata || {};
        nextEntries[comp.id] = Object.entries(meta)
          .filter(([key]) => key !== 'company_logo')
          .map(([key, value]) => ({
            key,
            value: String(value ?? ''),
          }));
      }
      setCompanyCustomEntries(nextEntries);
      setExpandedCompanies({ [selected]: true });
    }
  }, [companies]);

  const activeCompany: Company | undefined = companies.find((c) => c.id === selectedCompanyId) || companies[0];

  // Populate Card 1 & Card 2 when activeCompany changes
  useEffect(() => {
    if (activeCompany) {
      setFormData({
        company_name: activeCompany.name || '',
        company_name_en: activeCompany.nameEn || '',
        address: activeCompany.address || '',
        dispatch_from: activeCompany.dispatchFrom || '',
        pan: activeCompany.pan || '',
        vat: activeCompany.vat || '',
        phone: activeCompany.phone || '',
        email: activeCompany.email || '',
        website: activeCompany.website || '',
        authorized_signatory_name: activeCompany.authorizedSignatoryName || 'अधिकारिक प्रतिनिधि',
        dispatch_prefix: activeCompany.dispatchPrefix ?? 'DB-२०८१-',
        dispatch_suffix: activeCompany.dispatchSuffix ?? '',
        dispatch_sn_pad: String(activeCompany.dispatchSnPad || 3),
        dispatch_terms:
          activeCompany.dispatchTerms ||
          'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।',
      });
    }
  }, [activeCompany]);

  const [savingSection, setSavingSection] = useState<'company' | 'dispatch' | string | null>(null);

  const createCompanyMutation = useMutation({
    mutationFn: () =>
      api.createCompany({
        name: newCompanyName.trim(),
        pan: newCompanyPan.trim(),
        address: newCompanyAddress.trim(),
        dispatchPrefix: newCompanyPrefix,
        dispatchSnPad: 3,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['dispatch-number-preview'] });
      setSelectedCompanyId(created.id);
      setExpandedCompanies((prev) => ({ ...prev, [created.id]: true }));
      setIsAddingCompany(false);
      setNewCompanyName('');
      setNewCompanyPan('');
      setNewCompanyAddress('');
      setNewCompanyPrefix('DB-२०८१-');
      setSaveSuccess(`नयाँ कम्पनी "${created.name}" थपियो (चलानी नं. १ बाट सुरु हुनेछ)।`);
      setTimeout(() => setSaveSuccess(null), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'कम्पनी थप्न सकिएन।');
      setTimeout(() => setErrorMsg(null), 5000);
    },
  });

  const updateCompanyMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Company> & { metadata?: Record<string, string> } }) =>
      api.updateCompany(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company-info'] });
      queryClient.invalidateQueries({ queryKey: ['dispatch-number-preview'] });
      refetchPreview();
      const msg =
        savingSection === 'company'
          ? 'कम्पनीको आधारभूत विवरण सफलतापूर्वक सुरक्षित गरियो।'
          : savingSection === 'dispatch'
          ? 'डिस्प्याच चलानी नम्बर ढाँचा तथा कन्स्ट्यान्ट सफलतापूर्वक सुरक्षित गरियो।'
          : 'कम्पनी मेटाडाटा सफलतापूर्वक सुरक्षित गरियो।';
      setSaveSuccess(msg);
      setSavingSection(null);
      setTimeout(() => setSaveSuccess(null), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'विवरण सुरक्षित गर्न सकिएन।');
      setSavingSection(null);
      setTimeout(() => setErrorMsg(null), 5000);
    },
  });

  const handleFieldChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCustomChange = (companyId: string, index: number, field: 'key' | 'value', value: string) => {
    setCompanyCustomEntries((prev) => {
      const list = [...(prev[companyId] || [])];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, [companyId]: list };
    });
  };

  const handleAddCustom = (companyId: string) => {
    setCompanyCustomEntries((prev) => ({
      ...prev,
      [companyId]: [...(prev[companyId] || []), { key: '', value: '' }],
    }));
    setExpandedCompanies((prev) => ({ ...prev, [companyId]: true }));
  };

  const handleRemoveCustom = (companyId: string, index: number) => {
    setCompanyCustomEntries((prev) => ({
      ...prev,
      [companyId]: (prev[companyId] || []).filter((_, i) => i !== index),
    }));
  };

  const handleSaveCompany = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin || !activeCompany) return;
    if (!formData.company_name?.trim()) {
      setErrorMsg('कम्पनी / छापाखानाको नाम अनिवार्य छ।');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }
    setSavingSection('company');
    updateCompanyMutation.mutate({
      id: activeCompany.id,
      payload: {
        name: formData.company_name,
        nameEn: formData.company_name_en,
        pan: formData.pan,
        vat: formData.vat,
        address: formData.address,
        dispatchFrom: formData.dispatch_from,
        phone: formData.phone,
        email: formData.email,
        website: formData.website,
        authorizedSignatoryName: formData.authorized_signatory_name,
      },
    });
  };

  const handleSaveDispatch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin || !activeCompany) return;
    if (!formData.dispatch_prefix?.trim()) {
      setErrorMsg('चलानी नम्बरको Prefix (अघिल्लो भाग) अनिवार्य छ।');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }
    setSavingSection('dispatch');
    updateCompanyMutation.mutate({
      id: activeCompany.id,
      payload: {
        dispatchPrefix: formData.dispatch_prefix,
        dispatchSuffix: formData.dispatch_suffix,
        dispatchSnPad: Math.max(1, parseInt(formData.dispatch_sn_pad || '3', 10) || 3),
        dispatchTerms: formData.dispatch_terms,
      },
    });
  };

  const handleSaveCompanyMetadata = (companyId: string) => {
    if (!isAdmin) return;
    setSavingSection(`meta-${companyId}`);
    const entries = companyCustomEntries[companyId] || [];
    const payload: Record<string, string> = {};
    const existingLogoMeta = companies.find((c) => c.id === companyId)?.metadata?.company_logo;
    if (existingLogoMeta) {
      payload.company_logo = existingLogoMeta;
    }
    for (const item of entries) {
      const cleanK = item.key.trim();
      if (cleanK) {
        payload[cleanK] = item.value;
      }
    }
    updateCompanyMutation.mutate({
      id: companyId,
      payload: { metadata: payload },
    });
  };

  // Compute live preview of dispatch number format: {XX {SN} XX}
  const prefix = formData.dispatch_prefix || '';
  const suffix = formData.dispatch_suffix || '';
  const padLength = Math.max(1, parseInt(formData.dispatch_sn_pad || '3', 10) || 3);
  const sampleSn = toNepaliDigits((dispatchPreview?.sn || activeCompany?.nextChalaniNumber || 1).toString().padStart(padLength, '0'));
  const liveDispatchFormat = `${prefix}${sampleSn}${suffix}`;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Save feedback notifications */}
      {saveSuccess && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 px-4 py-3 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Multi-Company Selector & Add Bar */}
      <div className="flex justify-end">
        {isAdmin && (
          <Button
            type="button"
            size="sm"
            variant="primary"
            icon={<Plus size={14} />}
            onClick={() => setIsAddingCompany((prev) => !prev)}
            className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
          >
            नयाँ कम्पनी थप्नुहोस्
          </Button>
        )}
      </div>

      {/* Inline Add Company Panel */}
      {isAddingCompany && isAdmin && (
        <div className="bg-amber-50/60 border border-amber-300 p-4 space-y-3">
          <h4 className="text-xs font-black text-stone-900">नयाँ कम्पनी दर्ता (प्रत्येक कम्पनीको चलानी नं. १ बाट सुरु हुन्छ)</h4>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              type="text"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="कम्पनीको नाम * (उदा. ABC प्रिन्टर्स)"
              className="border border-stone-300 bg-white px-3 py-2 font-semibold"
            />
            <input
              type="text"
              value={newCompanyPan}
              onChange={(e) => setNewCompanyPan(e.target.value)}
              placeholder="PAN नं. (ऐच्छिक)"
              className="border border-stone-300 bg-white px-3 py-2 font-mono"
            />
            <input
              type="text"
              value={newCompanyAddress}
              onChange={(e) => setNewCompanyAddress(e.target.value)}
              placeholder="ठेगाना (ऐच्छिक)"
              className="border border-stone-300 bg-white px-3 py-2"
            />
            <input
              type="text"
              value={newCompanyPrefix}
              onChange={(e) => setNewCompanyPrefix(e.target.value)}
              placeholder="चलानी Prefix (उदा. ABC-)"
              className="border border-stone-300 bg-white px-3 py-2 font-mono"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setIsAddingCompany(false)}>
              रद्द गर्नुहोस्
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={!newCompanyName.trim() || createCompanyMutation.isPending}
              onClick={() => createCompanyMutation.mutate()}
            >
              {createCompanyMutation.isPending ? 'थपिँदैछ...' : 'कम्पनी सुरक्षित गर्नुहोस्'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {companies.map((comp) => {
          const isExpanded = Boolean(expandedCompanies[comp.id]);
          return (
            <div key={comp.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  const nextExpanded = !isExpanded;
                  setSelectedCompanyId(nextExpanded ? comp.id : '');
                  setExpandedCompanies(nextExpanded ? { [comp.id]: true } : {});
                }}
                className={`flex w-full items-center gap-4 px-4 py-4 text-left transition-colors sm:px-5 ${isExpanded ? 'border-b border-blue-200 bg-blue-50/80' : 'hover:bg-slate-50'}`}
              >
                <Building2 size={22} className="shrink-0 text-slate-800" />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 sm:text-base">{comp.name}</span>
                {comp.pan && <span className="hidden border-l border-slate-300 pl-4 text-sm text-slate-600 sm:inline">PAN: {comp.pan}</span>}
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
                  {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </span>
              </button>
              {isExpanded && activeCompany?.id === comp.id && (
      <div className="space-y-4">
        {/* ============================================================= */}
        {/* CARD 1: Company Profile (कम्पनी आधारभूत विवरण)               */}
        {/* ============================================================= */}
        <Card
          title="कम्पनीको आधारभूत विवरण"
          subtitle={activeCompany ? `${activeCompany.name} — चलानी बिल र कागजातहरूमा छापिने संस्थागत जानकारी` : 'संस्थागत जानकारी'}
          className="p-5 rounded-xl border-slate-200 shadow-sm"
        >
          <form onSubmit={handleSaveCompany} className="space-y-4 text-xs">
            {/* Company Logo Management */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border border-stone-200 bg-stone-50/70 p-3">
              <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded border border-stone-300 bg-white p-1">
                {resolveCompanyLogoUrl(activeCompany.logo || activeCompany.metadata?.company_logo) ? (
                  <img
                    src={resolveCompanyLogoUrl(activeCompany.logo || activeCompany.metadata?.company_logo) || undefined}
                    alt={activeCompany.name}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-stone-400">लोगो छैन</span>
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="font-bold text-stone-700">कम्पनी लोगो (Company Logo)</div>
                <p className="text-[11px] text-stone-500">
                  PNG, JPG, WEBP वा SVG (अधिकतम २ MB)। चलानी बिलको हेडर र संस्थाको छापमा प्रयोग हुन्छ।
                </p>
                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <label className={`inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 ${isUploadingLogo ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}>
                      {isUploadingLogo ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                      <span>
                        {isUploadingLogo
                          ? 'अपलोड हुँदैछ...'
                          : (activeCompany.logo || activeCompany.metadata?.company_logo)
                            ? 'लोगो बदल्नुहोस्'
                            : 'लोगो अपलोड गर्नुहोस्'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
                        disabled={isUploadingLogo}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;

                          const nameLower = file.name.toLowerCase();
                          const isSvg = file.type === 'image/svg+xml' || nameLower.endsWith('.svg');
                          const isAllowedMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml', 'image/x-png'].includes(file.type.toLowerCase());
                          const isAllowedExt = /\.(png|jpe?g|webp|svg)$/i.test(nameLower);
                          if (!isAllowedMime && !isAllowedExt) {
                            const msg = 'अमान्य फाइल ढाँचा। कृपया PNG, JPG, WEBP वा SVG छान्नुहोस्।';
                            setLogoError(msg);
                            setErrorMsg(msg);
                            return;
                          }
                          if (file.size > 5 * 1024 * 1024) {
                            const msg = 'लोगो फाइल ५ MB भन्दा सानो हुनुपर्छ।';
                            setLogoError(msg);
                            setErrorMsg(msg);
                            return;
                          }

                          setLogoError(null);
                          setErrorMsg(null);
                          setSaveSuccess(null);
                          setIsUploadingLogo(true);

                          try {
                            const rawDataUrl = await new Promise<string>((resolve, reject) => {
                              const reader = new FileReader();
                              reader.onload = () => resolve(String(reader.result || ''));
                              reader.onerror = () => reject(new Error('फाइल पढ्न सकिएन।'));
                              reader.readAsDataURL(file);
                            });

                            let finalDataUrl = rawDataUrl;
                            if (!isSvg) {
                              // Resize raster logos to max 600px so uploads stay small & fast on hosting
                              finalDataUrl = await new Promise<string>((resolve) => {
                                const img = new Image();
                                img.onload = () => {
                                  const maxDim = 600;
                                  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
                                  const w = Math.max(1, Math.round(img.width * scale));
                                  const h = Math.max(1, Math.round(img.height * scale));
                                  const canvas = document.createElement('canvas');
                                  canvas.width = w;
                                  canvas.height = h;
                                  const ctx = canvas.getContext('2d');
                                  if (!ctx) {
                                    resolve(rawDataUrl);
                                    return;
                                  }
                                  ctx.drawImage(img, 0, 0, w, h);
                                  const compressed = canvas.toDataURL('image/png');
                                  resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
                                };
                                img.onerror = () => resolve(rawDataUrl);
                                img.src = rawDataUrl;
                              });
                            }

                            let updated: Company;
                            try {
                              updated = await api.uploadCompanyLogo(activeCompany.id, finalDataUrl);
                            } catch (uploadErr: any) {
                              const errMsg = String(uploadErr?.message || '').toLowerCase();
                              if (uploadErr?.status === 404 || errMsg.includes('404') || errMsg.includes('not found')) {
                                // Fallback for older deployed server without /companies/:id/logo route
                                updated = await api.updateCompany(activeCompany.id, {
                                  metadata: {
                                    ...(activeCompany.metadata || {}),
                                    company_logo: finalDataUrl,
                                  },
                                });
                              } else {
                                throw uploadErr;
                              }
                            }
                            queryClient.setQueryData<Company[]>(['companies'], (prev) =>
                              prev
                                ? prev.map((c) =>
                                    c.id === updated.id
                                      ? {
                                          ...c,
                                          logo: updated.logo ?? c.logo,
                                          metadata: updated.metadata ?? c.metadata,
                                        }
                                      : c
                                  )
                                : prev
                            );
                            queryClient.invalidateQueries({ queryKey: ['companies'] });
                            setSaveSuccess('कम्पनी लोगो सफलतापूर्वक अद्यावधिक भयो।');
                          } catch (err: any) {
                            const msg = err?.message || 'लोगो अपलोड गर्न सकिएन।';
                            setLogoError(msg);
                            setErrorMsg(msg);
                          } finally {
                            setIsUploadingLogo(false);
                          }
                        }}
                      />
                    </label>
                    {(activeCompany.logo || activeCompany.metadata?.company_logo) && (
                      <button
                        type="button"
                        disabled={isUploadingLogo}
                        onClick={async () => {
                          try {
                            setLogoError(null);
                            setErrorMsg(null);
                            setSaveSuccess(null);
                            try {
                              await api.deleteCompanyLogo(activeCompany.id);
                            } catch (delErr: any) {
                              const errMsg = String(delErr?.message || '').toLowerCase();
                              if (delErr?.status !== 404 && !errMsg.includes('404') && !errMsg.includes('not found')) {
                                throw delErr;
                              }
                            }
                            if (activeCompany.metadata?.company_logo) {
                              const nextMeta = { ...(activeCompany.metadata || {}) };
                              delete nextMeta.company_logo;
                              await api.updateCompany(activeCompany.id, { metadata: nextMeta });
                            }
                            queryClient.setQueryData<Company[]>(['companies'], (prev) =>
                              prev
                                ? prev.map((c) => {
                                    if (c.id !== activeCompany.id) return c;
                                    const nextMeta = { ...(c.metadata || {}) };
                                    delete nextMeta.company_logo;
                                    return { ...c, logo: null, metadata: nextMeta };
                                  })
                                : prev
                            );
                            queryClient.invalidateQueries({ queryKey: ['companies'] });
                            setSaveSuccess('कम्पनी लोगो हटाइयो।');
                          } catch (err: any) {
                            const msg = err?.message || 'लोगो हटाउन सकिएन।';
                            setLogoError(msg);
                            setErrorMsg(msg);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={12} />
                        <span>लोगो हटाउनुहोस्</span>
                      </button>
                    )}
                  </div>
                )}
                {logoError && (
                  <p className="text-[11px] font-medium text-rose-600">{logoError}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1 flex items-center gap-1">
                  <Building2 size={13} className="text-stone-500" />
                  <span>कम्पनी / फर्मको नाम (नेपाली) *</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={!isAdmin}
                  value={formData.company_name}
                  onChange={(e) => handleFieldChange('company_name', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  कम्पनीको नाम (English)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.company_name_en}
                  onChange={(e) => handleFieldChange('company_name_en', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  स्थायी लेखा नं. (PAN)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.pan}
                  onChange={(e) => handleFieldChange('pan', e.target.value)}
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  मूल्य अभिबृद्धि कर (VAT No.)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.vat}
                  onChange={(e) => handleFieldChange('vat', e.target.value)}
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  ठेगाना (Address)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.address}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1 flex items-center gap-1">
                  <Truck size={13} className="text-stone-500" />
                  <span>प्रस्थान बिन्दु (Dispatch From)</span>
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.dispatch_from}
                  onChange={(e) => handleFieldChange('dispatch_from', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">फोन / मोबाइल</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">इमेल (Email)</label>
                <input
                  type="email"
                  disabled={!isAdmin}
                  value={formData.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">वेबसाइट</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.website}
                  onChange={(e) => handleFieldChange('website', e.target.value)}
                  className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                अधिकारिक हस्ताक्षरकर्ताको नाम (Default Signatory)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={formData.authorized_signatory_name}
                onChange={(e) => handleFieldChange('authorized_signatory_name', e.target.value)}
                className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
              />
            </div>

            {isAdmin && (
              <div className="pt-3 border-t border-stone-100 flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={savingSection === 'company'}
                  icon={savingSection === 'company' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                >
                  {savingSection === 'company' ? 'सुरक्षित गरिँदैछ...' : 'कम्पनी विवरण सुरक्षित गर्नुहोस्'}
                </Button>
              </div>
            )}
          </form>
        </Card>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {/* ============================================================= */}
          {/* CARD 2: Dispatch Constants {XX {SN} XX}                       */}
          {/* ============================================================= */}
          <Card
            title="डिस्प्याच चलानी नम्बर र कन्स्ट्यान्ट"
            subtitle="कम्पनी अनुसार स्वतन्त्र चलानी नम्बर ढाँचा: {अघिल्लो भाग + क्रम संख्या + पछिल्लो भाग}"
            className="p-5 rounded-xl border-slate-200 shadow-sm"
          >
            <div className="space-y-4 text-xs">
              <div className="bg-amber-50/70 border border-amber-300 p-3 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                    <Sparkles size={12} />
                    आगामी स्वचालित चलानी नम्बर ({activeCompany?.name || ''})
                  </span>
                  <div className="text-xl font-black font-mono text-stone-950 mt-0.5 tracking-wider">
                    {liveDispatchFormat}
                  </div>
                </div>
                <div className="text-right text-[10px] text-amber-900">
                  <div>स्वतन्त्र क्रम संख्या: <strong>#{toNepaliDigits(dispatchPreview?.sn || activeCompany?.nextChalaniNumber || 1)}</strong></div>
                  <div className="text-stone-500 mt-0.5">प्रत्येक कम्पनीको १ बाट सुरु</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1 flex items-center gap-1">
                    <Hash size={13} className="text-stone-500" />
                    <span>अघिल्लो भाग (Prefix) *</span>
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.dispatch_prefix}
                    onChange={(e) => handleFieldChange('dispatch_prefix', e.target.value)}
                    placeholder="DB-२०८१-"
                    className="w-full font-mono font-bold border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    पछिल्लो भाग (Suffix)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.dispatch_suffix}
                    onChange={(e) => handleFieldChange('dispatch_suffix', e.target.value)}
                    placeholder="उदा. -NP (खाली राख्न मिल्छ)"
                    className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  क्रम संख्या अङ्क लम्बाइ (SN Padding Digits)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="8"
                    disabled={!isAdmin}
                    value={formData.dispatch_sn_pad}
                    onChange={(e) => handleFieldChange('dispatch_sn_pad', e.target.value)}
                    className="w-24 font-mono font-bold border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                  />
                  <span className="text-[11px] text-stone-500">
                    अङ्क (जस्तै: 3 राख्दा ००१, ००२, ... बन्नेछ)
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  चलानी बिलको फुटर घोषणा / सर्तहरू (Terms & Declaration)
                </label>
                <textarea
                  disabled={!isAdmin}
                  rows={3}
                  value={formData.dispatch_terms}
                  onChange={(e) => handleFieldChange('dispatch_terms', e.target.value)}
                  placeholder="यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।"
                  className="w-full border border-stone-300 p-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              {isAdmin && (
                <div className="pt-3 border-t border-stone-100 flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={savingSection === 'dispatch'}
                    icon={savingSection === 'dispatch' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    onClick={handleSaveDispatch}
                    className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                  >
                    {savingSection === 'dispatch' ? 'सुरक्षित गरिँदैछ...' : 'डिस्प्याच ढाँचा सुरक्षित गर्नुहोस्'}
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {/* ============================================================= */}
          {/* CARD 3: Collapsible Multi-Company Metadata                    */}
          {/* ============================================================= */}
          <div className="bg-white border border-stone-300 shadow-2xs">
            <button
              type="button"
              onClick={() => setIsMetadataCardOpen((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-stone-50 transition-colors cursor-pointer"
            >
              <div>
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <FileText size={15} className="text-stone-600" />
                  <span>थप मेटाडाटा सूची (Company-wise Metadata)</span>
                  <span className="text-[10px] font-mono bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-stone-700">
                    {toNepaliDigits(companies.length)} कम्पनी
                  </span>
                </h3>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  प्रत्येक कम्पनीको स्वतन्त्र विवरण तथा मेटाडाटा हेर्न वा विस्तार गर्न क्लिक गर्नुहोस्
                </p>
              </div>
              <span className="p-1 text-stone-500">
                {isMetadataCardOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </span>
            </button>

            {isMetadataCardOpen && (
              <div className="px-5 pb-5 pt-2 border-t border-stone-200 space-y-3">
                {companies.filter((company) => company.id === activeCompany?.id).map((comp) => {
                  const isExpanded = Boolean(expandedCompanies[comp.id]);
                  const entries = companyCustomEntries[comp.id] || [];
                  const isSavingThis = savingSection === `meta-${comp.id}`;

                  return (
                    <div key={comp.id} className="border border-stone-200 bg-stone-50/50">
                      <div className="flex items-center justify-between px-3 py-2.5 bg-stone-100/80">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCompanies((prev) => ({ ...prev, [comp.id]: !prev[comp.id] }))
                          }
                          className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span className="text-xs font-bold text-stone-900">{comp.name}</span>
                          {comp.pan && (
                            <span className="text-[10px] font-mono text-stone-600 bg-white px-1.5 py-0.5 border border-stone-200">
                              PAN: {comp.pan}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-teal-800 bg-teal-50 px-1.5 py-0.5 border border-teal-200">
                            चलानी: {toNepaliDigits(comp.nextChalaniNumber || 1)}
                          </span>
                        </button>

                        {isAdmin && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            icon={<Plus size={12} />}
                            onClick={() => handleAddCustom(comp.id)}
                          >
                            कुञ्जी थप्नुहोस्
                          </Button>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="p-3 space-y-2.5 bg-white border-t border-stone-200">
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-600 bg-stone-50 p-2 border border-stone-100">
                            <div>ठेगाना: <strong className="text-stone-900">{comp.address || '—'}</strong></div>
                            <div>फोन: <strong className="text-stone-900 font-mono">{comp.phone || '—'}</strong></div>
                            <div>Prefix: <strong className="text-stone-900 font-mono">{comp.dispatchPrefix}</strong></div>
                            <div>पछिल्लो चलानी: <strong className="text-stone-900 font-mono">#{toNepaliDigits(comp.lastChalaniNumber || 0)}</strong></div>
                          </div>

                          {entries.length === 0 ? (
                            <p className="text-[11px] text-stone-400 py-1 text-center">
                              यस कम्पनीका लागि अतिरिक्त मेटाडाटा छैन।
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {entries.map((item, index) => (
                                <div key={index} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    disabled={!isAdmin}
                                    value={item.key}
                                    onChange={(e) => handleCustomChange(comp.id, index, 'key', e.target.value)}
                                    placeholder="key (जस्तै: registration_no)"
                                    className="w-1/3 font-mono text-xs border border-stone-300 px-2 py-1.5 focus:outline-none focus:border-stone-900"
                                  />
                                  <input
                                    type="text"
                                    disabled={!isAdmin}
                                    value={item.value}
                                    onChange={(e) => handleCustomChange(comp.id, index, 'value', e.target.value)}
                                    placeholder="value (मान)"
                                    className="flex-1 text-xs border border-stone-300 px-2 py-1.5 focus:outline-none focus:border-stone-900"
                                  />
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveCustom(comp.id, index)}
                                      className="p-1.5 text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                                      title="हटाउनुहोस्"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {isAdmin && (
                            <div className="pt-2 border-t border-stone-100 flex justify-end">
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                disabled={isSavingThis}
                                icon={isSavingThis ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                                onClick={() => handleSaveCompanyMetadata(comp.id)}
                                className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                              >
                                {isSavingThis ? 'सुरक्षित गरिँदैछ...' : `${comp.name} मेटाडाटा सुरक्षित गर्नुहोस्`}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
              )}
            </div>
          );
        })}
        {companies.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-500">
            कुनै कम्पनी भेटिएन। नयाँ कम्पनी थप्नुहोस्।
          </div>
        )}
      </div>

    </div>
  );
};
