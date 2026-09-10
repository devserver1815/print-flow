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
} from 'lucide-react';
import { api } from '../../services/api';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { toNepaliDigits } from '../../locales/i18n';

// Core well-known keys with structured labels and inputs
const CORE_KEYS = [
  'company_name',
  'company_name_en',
  'address',
  'dispatch_from',
  'pan',
  'vat',
  'phone',
  'email',
  'website',
  'authorized_signatory_name',
  'dispatch_prefix',
  'dispatch_suffix',
  'dispatch_sn_pad',
  'dispatch_terms',
];

export const CompanyInfoTab: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const queryClient = useQueryClient();
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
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

  // Custom key-value pairs
  const [customEntries, setCustomEntries] = useState<Array<{ key: string; value: string }>>([]);

  // Fetch company info from server
  const { data: serverInfo, isLoading } = useQuery({
    queryKey: ['company-info'],
    queryFn: api.getCompanyInfo,
  });

  // Fetch next dispatch preview
  const { data: dispatchPreview, refetch: refetchPreview } = useQuery({
    queryKey: ['dispatch-number-preview'],
    queryFn: api.getDispatchNumberPreview,
  });

  // Populate local form when data arrives
  useEffect(() => {
    if (serverInfo) {
      setFormData((prev) => ({
        ...prev,
        company_name: serverInfo.company_name || 'प्रिन्टफ्लो डिजिटल प्रेस',
        company_name_en: serverInfo.company_name_en || 'PrintFlow Digital Press',
        address: serverInfo.address || 'काठमाडौं, नेपाल',
        dispatch_from: serverInfo.dispatch_from || 'मुख्य शाखा, काठमाडौं',
        pan: serverInfo.pan || '६००००००००',
        vat: serverInfo.vat || '६००००००००',
        phone: serverInfo.phone || '०१-४४०००००, ९८००००००००',
        email: serverInfo.email || 'info@printflow.com',
        website: serverInfo.website || 'www.printflow.com',
        authorized_signatory_name: serverInfo.authorized_signatory_name || 'अधिकारिक प्रतिनिधि',
        dispatch_prefix: serverInfo.dispatch_prefix ?? 'DB-२०८१-',
        dispatch_suffix: serverInfo.dispatch_suffix ?? '',
        dispatch_sn_pad: serverInfo.dispatch_sn_pad || '3',
        dispatch_terms:
          serverInfo.dispatch_terms ||
          'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।',
      }));

      // Find any additional custom keys not in CORE_KEYS
      const customs: Array<{ key: string; value: string }> = [];
      for (const [k, v] of Object.entries(serverInfo)) {
        if (!CORE_KEYS.includes(k)) {
          customs.push({ key: k, value: v });
        }
      }
      setCustomEntries(customs);
    }
  }, [serverInfo]);

  const [savingSection, setSavingSection] = useState<'company' | 'dispatch' | 'custom' | null>(null);

  // Mutation to save company info
  const saveMutation = useMutation({
    mutationFn: (data: Record<string, string>) => api.updateCompanyInfo(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['company-info'], updated);
      queryClient.invalidateQueries({ queryKey: ['company-info'] });
      queryClient.invalidateQueries({ queryKey: ['dispatch-number-preview'] });
      refetchPreview();
      const msg =
        savingSection === 'company'
          ? 'कम्पनीको आधारभूत विवरण सफलतापूर्वक सुरक्षित गरियो।'
          : savingSection === 'dispatch'
          ? 'डिस्प्याच चलानी नम्बर ढाँचा तथा कन्स्ट्यान्ट सफलतापूर्वक सुरक्षित गरियो।'
          : savingSection === 'custom'
          ? 'थप मेटाडाटा सूची सफलतापूर्वक सुरक्षित गरियो।'
          : 'विवरण सफलतापूर्वक सुरक्षित गरियो।';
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

  const handleCustomChange = (index: number, field: 'key' | 'value', value: string) => {
    setCustomEntries((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleAddCustom = () => {
    setCustomEntries((prev) => [...prev, { key: '', value: '' }]);
  };

  const handleRemoveCustom = (index: number) => {
    setCustomEntries((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveCompany = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin) return;
    if (!formData.company_name?.trim()) {
      setErrorMsg('कम्पनी / छापाखानाको नाम अनिवार्य छ।');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }
    setSavingSection('company');
    saveMutation.mutate({
      company_name: formData.company_name,
      company_name_en: formData.company_name_en,
      pan: formData.pan,
      vat: formData.vat,
      address: formData.address,
      dispatch_from: formData.dispatch_from,
      phone: formData.phone,
      email: formData.email,
      website: formData.website,
      authorized_signatory_name: formData.authorized_signatory_name,
    });
  };

  const handleSaveDispatch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin) return;
    if (!formData.dispatch_prefix?.trim()) {
      setErrorMsg('चलानी नम्बरको Prefix (अघिल्लो भाग) अनिवार्य छ।');
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }
    setSavingSection('dispatch');
    saveMutation.mutate({
      dispatch_prefix: formData.dispatch_prefix,
      dispatch_suffix: formData.dispatch_suffix,
      dispatch_sn_pad: formData.dispatch_sn_pad,
      dispatch_terms: formData.dispatch_terms,
    });
  };

  const handleSaveCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isAdmin) return;
    setSavingSection('custom');
    const payload: Record<string, string> = {};
    for (const item of customEntries) {
      const cleanK = item.key.trim();
      if (cleanK) {
        payload[cleanK] = item.value;
      }
    }
    saveMutation.mutate(payload);
  };

  // Compute live preview of dispatch number format: {XX {SN} XX}
  const prefix = formData.dispatch_prefix || '';
  const suffix = formData.dispatch_suffix || '';
  const padLength = Math.max(1, parseInt(formData.dispatch_sn_pad || '3', 10) || 3);
  const sampleSn = toNepaliDigits((dispatchPreview?.sn || 1).toString().padStart(padLength, '0'));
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ============================================================= */}
        {/* CARD 1: Company Profile (कम्पनी आधारभूत विवरण)               */}
        {/* ============================================================= */}
        <Card
          title="कम्पनीको आधारभूत विवरण"
          subtitle="चलानी बिल र कागजातहरूमा छापिने संस्थागत जानकारी"
          className="p-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                कम्पनी / छापाखानाको नाम (नेपाली) *
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={formData.company_name}
                onChange={(e) => handleFieldChange('company_name', e.target.value)}
                placeholder="प्रिन्टफ्लो डिजिटल प्रेस"
                className="w-full border border-stone-300 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                कम्पनीको नाम (अंग्रेजी / सबटाइटल)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={formData.company_name_en}
                onChange={(e) => handleFieldChange('company_name_en', e.target.value)}
                placeholder="PrintFlow Digital Press"
                className="w-full border border-stone-300 px-3 py-2 text-xs font-medium focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
              />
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
                  placeholder="६००००००००"
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  मूल्य अभिवृद्धि कर नं. (VAT)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.vat}
                  onChange={(e) => handleFieldChange('vat', e.target.value)}
                  placeholder="६००००००००"
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                मुख्य ठेगाना (Head Office / Address)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={formData.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                placeholder="काठमाडौं, नेपाल"
                className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                चलानी प्रस्थान बिन्दु (Default Dispatch From)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={formData.dispatch_from}
                onChange={(e) => handleFieldChange('dispatch_from', e.target.value)}
                placeholder="मुख्य शाखा, काठमाडौं"
                className="w-full border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  सम्पर्क फोन नं.
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  placeholder="०१-४४०००००, ९८..."
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  ईमेल ठेगाना
                </label>
                <input
                  type="email"
                  disabled={!isAdmin}
                  value={formData.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  placeholder="info@printflow.com"
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  वेबसाइट
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.website}
                  onChange={(e) => handleFieldChange('website', e.target.value)}
                  placeholder="www.printflow.com"
                  className="w-full font-mono border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  आधिकारिक हस्ताक्षरकर्ता पद/नाम
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.authorized_signatory_name}
                  onChange={(e) => handleFieldChange('authorized_signatory_name', e.target.value)}
                  placeholder="अधिकारिक प्रतिनिधि"
                  className="w-full border border-stone-300 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                />
              </div>
            </div>
            {isAdmin && (
              <div className="pt-3 border-t border-stone-100 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={savingSection === 'company'}
                  icon={savingSection === 'company' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  onClick={handleSaveCompany}
                  className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                >
                  {savingSection === 'company' ? 'सुरक्षित गरिँदैछ...' : 'कम्पनी विवरण सुरक्षित गर्नुहोस्'}
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* ============================================================= */}
        {/* CARD 2: Dispatch Constants {XX {SN} XX}                       */}
        {/* ============================================================= */}
        <div className="space-y-6">
          <Card
            title="डिस्प्याच चलानी नम्बर ढाँचा तथा कन्स्ट्यान्ट"
            subtitle="नयाँ चलानी जारी गर्दा स्वतः उत्पन्न हुने नम्बरको संरचना"
            className="p-5"
          >
            <div className="space-y-4 text-xs">
              {/* Formula explanation box */}
              <div className="bg-teal-50/70 border border-teal-200 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-teal-900 font-bold text-xs">
                  <Sparkles size={15} className="text-teal-700" />
                  <span>चलानी नम्बर संरचना ढाँचा:</span>
                  <span className="font-mono bg-teal-100 px-2 py-0.5 border border-teal-300 text-teal-950 font-bold">
                    {`{XX {SN} XX}`}
                  </span>
                </div>
                <p className="text-[11px] text-teal-800 leading-relaxed">
                  जहाँ पहिलो <strong>XX (Prefix)</strong> स्थिर अघिल्लो भाग हो, <strong>{'{SN}'}</strong> स्वचालित क्रमिक अङ्क हो, र दोस्रो <strong>XX (Suffix)</strong> स्थिर पछिल्लो भाग हो।
                </p>
              </div>

              {/* Live Preview Bar */}
              <div className="bg-stone-900 text-white p-3.5 rounded-none border border-stone-800">
                <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block mb-1">
                  लाइभ नमूना पूर्वावलोकन (Live Number Preview):
                </span>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base sm:text-lg font-black text-amber-300 tracking-wider">
                    {liveDispatchFormat}
                  </span>
                  <span className="text-[10px] bg-stone-800 text-stone-300 px-2 py-1 border border-stone-700 font-mono">
                    SN: {sampleSn}
                  </span>
                </div>
              </div>

              {/* Prefix & Suffix Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Prefix (अघिल्लो भाग - XX) *
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.dispatch_prefix}
                    onChange={(e) => handleFieldChange('dispatch_prefix', e.target.value)}
                    placeholder="DB-२०८१-"
                    className="w-full font-mono font-bold border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                    required
                  />
                  <span className="text-[10px] text-stone-400 mt-0.5 block">
                    उदाहरण: <code className="text-stone-700">DB-२०८१-</code> वा <code className="text-stone-700">PF-DISP-</code>
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Suffix (पछिल्लो भाग - XX)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.dispatch_suffix}
                    onChange={(e) => handleFieldChange('dispatch_suffix', e.target.value)}
                    placeholder="खाली वा -KTM"
                    className="w-full font-mono font-bold border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:border-stone-900 disabled:bg-stone-100"
                  />
                  <span className="text-[10px] text-stone-400 mt-0.5 block">
                    उदाहरण: <code className="text-stone-700">-KTM</code> वा <code className="text-stone-700">/२०८१</code>
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  क्रमिक संख्या प्याडिङ (SN Min Digits Padding)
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
                    अङ्क (जस्तै: 3 राख्दा ००१, ००२, ... ८०० बन्नेछ)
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
          {/* CARD 3: Custom Key-Value Metadata                             */}
          {/* ============================================================= */}
          <Card
            title="थप मेटाडाटा सूची (Key-Value)"
            subtitle="database table: company_info (key, value)"
            action={
              isAdmin ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  icon={<Plus size={13} />}
                  onClick={handleAddCustom}
                >
                  कुञ्जी थप्नुहोस्
                </Button>
              ) : undefined
            }
            className="p-5"
          >
            {customEntries.length === 0 ? (
              <p className="text-xs text-stone-400 py-2 text-center">
                हालसम्म कुनै अतिरिक्त मेटाडाटा थपिएको छैन। माथिको "कुञ्जी थप्नुहोस्" बटन प्रयोग गरी थप फिल्डहरू राख्न सक्नुहुन्छ।
              </p>
            ) : (
              <div className="space-y-2">
                {customEntries.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={item.key}
                      onChange={(e) => handleCustomChange(index, 'key', e.target.value)}
                      placeholder="key (जस्तै: registration_no)"
                      className="w-1/3 font-mono text-xs border border-stone-300 px-2 py-1.5 focus:outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={item.value}
                      onChange={(e) => handleCustomChange(index, 'value', e.target.value)}
                      placeholder="value (मान)"
                      className="flex-1 text-xs border border-stone-300 px-2 py-1.5 focus:outline-none focus:border-stone-900"
                    />
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustom(index)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                        title="हटाउनुहोस्"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}

                {isAdmin && customEntries.length > 0 && (
                  <div className="pt-3 border-t border-stone-100 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={savingSection === 'custom'}
                      icon={savingSection === 'custom' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      onClick={handleSaveCustom}
                      className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                    >
                      {savingSection === 'custom' ? 'सुरक्षित गरिँदैछ...' : 'मेटाडाटा सूची सुरक्षित गर्नुहोस्'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
