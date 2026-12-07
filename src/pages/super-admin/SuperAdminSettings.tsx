import React from 'react';
import { useParams } from 'react-router-dom';
import { 
  Settings, 
  Globe, 
  Mail, 
  Lock,
  Unlock,
  CreditCard, 
  Bell, 
  Database, 
  Shield, 
  Save,
  AlertCircle,
  Link2,
  Smartphone,
  Landmark,
  Plus,
  Edit2,
  Trash2,
  Copy,
  ExternalLink,
  X,
  Check,
  CheckCircle2,
  School,
  Search,
  Filter,
  Server,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  MessageCircle,
  Send
} from 'lucide-react';
import SchoolMessagingModal from '../../components/super-admin/SchoolMessagingModal';
import { apiFetch } from '../../utils/api';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import toast from 'react-hot-toast';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DEFAULT_PAYMENT_METHODS = [
  {
    id: 'pay_mtn_bj',
    name: 'MTN Mobile Money Bénin',
    type: 'mobile_money',
    provider: 'MTN',
    number: '(+229) 0161107918',
    owner: 'AnScolar Smart',
    url: '',
    ussd: '*880*41*0161107918*MONTANT#',
    instructions: 'Envoyez le montant exact sur le numéro marchand via le menu MTN Momo ou en composant le code USSD rapide.',
    active: true,
    formulas: [] as string[]
  },
  {
    id: 'pay_moov_bj',
    name: 'Moov Money Bénin',
    type: 'mobile_money',
    provider: 'Moov',
    number: '(+229) 95000000',
    owner: 'AnScolar Smart',
    url: '',
    ussd: '*155*1*1*95000000*MONTANT#',
    instructions: 'Effectuez le transfert vers notre compte marchand Moov Money.',
    active: true,
    formulas: [] as string[]
  },
  {
    id: 'pay_celtiis_bj',
    name: 'Celtiis Cash Bénin',
    type: 'mobile_money',
    provider: 'Celtiis',
    number: '(+229) 40000000',
    owner: 'AnScolar Smart',
    url: '',
    ussd: '*889#',
    instructions: 'Effectuez le paiement via le menu Celtiis Cash (*889#) ou confirmez la notification push sur votre numéro Celtiis.',
    active: true,
    formulas: [] as string[]
  },
  {
    id: 'pay_card_visa_mc',
    name: 'Carte Bancaire (Visa & MasterCard)',
    type: 'card',
    provider: 'Visa / MasterCard',
    number: 'Paiement Sécurisé 3D-Secure',
    owner: 'AnScolar Smart',
    url: 'https://checkout.fedapay.com/pay/anscolar-smart',
    ussd: '',
    instructions: 'Paiement direct et sécurisé par carte bancaire internationale Visa ou MasterCard (débit ou crédit) avec confirmation 3D-Secure.',
    active: true,
    formulas: [] as string[]
  },
  {
    id: 'pay_fedapay',
    name: 'Passerelle FedaPay (Cartes & Mobile Money)',
    type: 'online',
    provider: 'FedaPay',
    number: 'Compte Marchand FedaPay',
    owner: 'AnScolar Smart',
    url: 'https://checkout.fedapay.com/pay/anscolar-smart',
    ussd: '',
    instructions: 'Paiement en ligne sécurisé par carte bancaire Visa/Mastercard ou Mobile Money.',
    active: true,
    formulas: [] as string[]
  },
  {
    id: 'pay_bank',
    name: 'Virement Bancaire (BOA / Ecobank)',
    type: 'bank',
    provider: 'Banque',
    number: 'BJ066 01001 001234567890 12',
    owner: 'AnScolar Technologies SARL',
    url: '',
    ussd: '',
    instructions: 'Envoyez l\'ordre de virement avec le nom de l\'école en libellé puis transmettez le bordereau.',
    active: true,
    formulas: [] as string[]
  }
];

export default function SuperAdminSettings() {
  const { tab } = useParams<{ tab?: string }>();
  const resolveTabName = (rawTab?: string) => {
    if (rawTab === 'payments' || rawTab === 'payment') return 'payment';
    if (rawTab === 'api') return 'security';
    return rawTab || 'general';
  };
  const [activeTab, setActiveTab] = React.useState(resolveTabName(tab));
  const [settings, setSettings] = React.useState<any>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const settingsLoadedRef = React.useRef(false);
  const UNLOCKED_SECRETS_SESSION_KEY = 'megafixa_sa_unlocked_keys';
  const readInitialUnlockedSecrets = (): Record<string, boolean> => {
    try {
      if (typeof window === 'undefined' || window.localStorage?.getItem('logged_out') === 'true') return {};
      const raw = window.sessionStorage?.getItem(UNLOCKED_SECRETS_SESSION_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      const clean: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v === true && typeof k === 'string') clean[k] = true;
      }
      return clean;
    } catch {
      return {};
    }
  };
  const [unlockedSecrets, setUnlockedSecrets] = React.useState<Record<string, boolean>>(readInitialUnlockedSecrets);
  const unlockedSecretsRef = React.useRef<Record<string, boolean>>(unlockedSecrets);
  const editedSecretsRef = React.useRef<Record<string, boolean>>({});
  const updateUnlockedSecrets = (
    updater: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>)
  ) => {
    const next = typeof updater === 'function' ? updater(unlockedSecretsRef.current) : updater;
    const cleaned: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(next || {})) {
      if (v) cleaned[k] = true;
    }
    unlockedSecretsRef.current = cleaned;
    setUnlockedSecrets(cleaned);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (Object.keys(cleaned).length > 0) {
          window.sessionStorage.setItem(UNLOCKED_SECRETS_SESSION_KEY, JSON.stringify(cleaned));
        } else {
          window.sessionStorage.removeItem(UNLOCKED_SECRETS_SESSION_KEY);
        }
      }
    } catch {}
  };
  const [revealingKey, setRevealingKey] = React.useState<string | null>(null);
  const [clearedSecrets, setClearedSecrets] = React.useState<string[]>([]);
  const [copiedSecretKey, setCopiedSecretKey] = React.useState<string | null>(null);
  const [rotatingSystemKey, setRotatingSystemKey] = React.useState(false);

  // Plans & Payments State (chargés dynamiquement depuis /api/super-admin/plans)
  const [plans, setPlans] = React.useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = React.useState<any[]>([]);
  const [planPaymentLinks, setPlanPaymentLinks] = React.useState<Record<string, any>>({});
  const [isPaymentModalOpen, setIsPaymentModalOpen] = React.useState(false);
  const [editingPayment, setEditingPayment] = React.useState<any>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = React.useState<string | null>(null);

  // School Messaging Configuration State
  const [schoolsMessagingList, setSchoolsMessagingList] = React.useState<any[]>([]);
  const [messagingGlobalDefaults, setMessagingGlobalDefaults] = React.useState<any>(null);
  const [loadingSchoolsMessaging, setLoadingSchoolsMessaging] = React.useState(false);
  const [schoolMessagingSearch, setSchoolMessagingSearch] = React.useState('');
  const [schoolMessagingFilter, setSchoolMessagingFilter] = React.useState<'all' | 'custom' | 'default'>('all');
  const [selectedSchoolIdForMessaging, setSelectedSchoolIdForMessaging] = React.useState<number | null>(null);
  const [isMessagingModalOpen, setIsMessagingModalOpen] = React.useState(false);

  const fetchSchoolsMessaging = async () => {
    try {
      setLoadingSchoolsMessaging(true);
      const res = await apiFetch('/api/super-admin/messaging/schools');
      if (res.ok) {
        const data = await res.json();
        setSchoolsMessagingList(data.schools || []);
        setMessagingGlobalDefaults(data.globalDefaults || null);
      }
    } catch (e) {
      console.error("Error fetching schools messaging:", e);
    } finally {
      setLoadingSchoolsMessaging(false);
    }
  };

  React.useEffect(() => {
    if (tab) {
      setActiveTab(resolveTabName(tab));
    }
  }, [tab]);

  const computeEffectiveEmailProvider = (s: any): string => {
    const raw = String(s?.email_provider || '').trim();
    if (raw === 'brevo_api' || raw === 'resend_api' || raw === 'smtp') return raw;
    if (s?.has_brevo_api_key) return 'brevo_api';
    if (s?.has_resend_api_key || (String(s?.smtp_user || '').trim().toLowerCase() === 'resend' && (s?.has_smtp_pass || String(s?.smtp_pass || '').startsWith('re_')))) {
      return 'resend_api';
    }
    return 'smtp';
  };

  const computeEffectiveSmsProvider = (s: any): string => {
    const hasGlobalBrevo = Boolean(
      s?.has_brevo_api_key ||
      String(s?.sms_api_key || '').trim().startsWith('xkeysib-')
    );
    return s?.sms_provider && s.sms_provider !== 'simulation'
      ? s.sms_provider
      : (hasGlobalBrevo ? 'brevo' : (s?.sms_provider || 'simulation'));
  };

  const computeEffectiveWaProvider = (s: any): string => {
    const hasGlobalBrevoWa = Boolean(
      s?.has_brevo_api_key ||
      String(s?.whatsapp_api_key || '').trim().startsWith('xkeysib-')
    );
    return s?.whatsapp_provider && s.whatsapp_provider !== 'simulation'
      ? s.whatsapp_provider
      : (hasGlobalBrevoWa ? 'brevo_whatsapp' : (s?.whatsapp_provider || 'simulation'));
  };

  const fetchPlans = async () => {
    try {
      const response = await apiFetch('/api/super-admin/plans');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setPlans(data);
        }
      }
    } catch (error) {
      console.error("Error fetching plans:", error);
    }
  };

  const revealUnlockedKeysFromServer = async (data: any) => {
    if (!data || typeof data !== 'object') return;
    const keysToReveal = Object.keys(unlockedSecretsRef.current).filter(
      (k) =>
        unlockedSecretsRef.current[k] &&
        !editedSecretsRef.current[k] &&
        (data[k] === '••••••••' || (data[`has_${k}`] && !data[k]))
    );
    if (keysToReveal.length === 0) return;

    await Promise.all(
      keysToReveal.map(async (k) => {
        try {
          const res = await apiFetch('/api/super-admin/settings/reveal-secret', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: k })
          });
          const revealed = await res.json().catch(() => null);
          if (res.ok && revealed?.success && typeof revealed.value === 'string' && revealed.value.length > 0) {
            setSettings((prev: any) => ({
              ...prev,
              [k]: revealed.value
            }));
          }
        } catch {}
      })
    );
  };

  const applySettingsPayload = (data: any, options?: { preserveUnlockedSecrets?: boolean }) => {
    if (!data || typeof data !== 'object') return;
    settingsLoadedRef.current = true;
    if (options?.preserveUnlockedSecrets) {
      setSettings((prev: any) => {
        const merged = { ...data };
        const keysToPreserve = new Set([
          ...Object.keys(unlockedSecretsRef.current),
          ...Object.keys(editedSecretsRef.current),
        ]);
        for (const k of keysToPreserve) {
          const shouldKeep = Boolean(unlockedSecretsRef.current[k] || editedSecretsRef.current[k]);
          if (shouldKeep && typeof prev?.[k] === 'string' && prev[k] && prev[k] !== '••••••••') {
            merged[k] = prev[k];
          }
        }
        return merged;
      });
    } else {
      setSettings(data);
    }

    // Preserve exact payment methods configured by Super Admin (never re-inject deleted defaults)
    if (data.payment_methods !== undefined && data.payment_methods !== null) {
      try {
        const parsed = typeof data.payment_methods === 'string' ? JSON.parse(data.payment_methods) : data.payment_methods;
        setPaymentMethods(Array.isArray(parsed) ? parsed : []);
      } catch (e) {
        console.error(e);
        setPaymentMethods([]);
      }
    } else {
      setPaymentMethods(DEFAULT_PAYMENT_METHODS);
    }

    // Load plan payment links if saved
    if (data.plan_payment_links) {
      try {
        const parsed = typeof data.plan_payment_links === 'string' ? JSON.parse(data.plan_payment_links) : data.plan_payment_links;
        if (parsed && typeof parsed === 'object') {
          setPlanPaymentLinks(parsed);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await apiFetch('/api/super-admin/settings');
      if (response.ok) {
        const data = await response.json();
        applySettingsPayload(data, { preserveUnlockedSecrets: true });
        void revealUnlockedKeysFromServer(data);
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchSettings();
    fetchPlans();
    const handleCloudReconciled = () => {
      fetchSettings();
      fetchPlans();
    };
    const handleForceLogout = () => {
      try {
        window.sessionStorage?.removeItem(UNLOCKED_SECRETS_SESSION_KEY);
      } catch {}
    };
    window.addEventListener('megafixa-cloud-reconciled', handleCloudReconciled);
    window.addEventListener('megafixa-force-logout', handleForceLogout);
    return () => {
      window.removeEventListener('megafixa-cloud-reconciled', handleCloudReconciled);
      window.removeEventListener('megafixa-force-logout', handleForceLogout);
    };
  }, []);

  React.useEffect(() => {
    if (activeTab === 'schools_messaging') {
      fetchSchoolsMessaging();
    }
  }, [activeTab]);

  const handleSave = async (customSettings?: any, customMethods?: any[], customLinks?: any) => {
    if (saving) return;
    setSaving(true);
    try {
      // Ignore React SyntheticEvent / DOM events when passed accidentally by an onClick handler
      const safeCustomSettings =
        customSettings &&
        typeof customSettings === 'object' &&
        !('nativeEvent' in customSettings) &&
        typeof customSettings.preventDefault !== 'function' &&
        !('currentTarget' in customSettings)
          ? customSettings
          : undefined;

      const currentMethods = customMethods !== undefined ? customMethods : paymentMethods;
      const currentLinks = customLinks !== undefined ? customLinks : planPaymentLinks;
      const sourceSettings = safeCustomSettings || settings;
      const rawSettings: Record<string, any> = {
        ...sourceSettings,
        email_provider: computeEffectiveEmailProvider(sourceSettings),
        sms_provider: computeEffectiveSmsProvider(sourceSettings),
        whatsapp_provider: computeEffectiveWaProvider(sourceSettings),
      };
      for (const key of Object.keys(rawSettings)) {
        if (
          rawSettings[key] === undefined ||
          key.startsWith('has_') ||
          key === 'super_admin_config_customized' ||
          key === 'super_admin_config_updated_at'
        ) {
          delete rawSettings[key];
        }
      }
      const payload: Record<string, any> = {
        ...rawSettings,
      };
      if (clearedSecrets.length > 0) {
        payload.clear_secrets = clearedSecrets;
      }
      if (settingsLoadedRef.current || customMethods !== undefined || currentMethods.length > 0) {
        payload.payment_methods = JSON.stringify(currentMethods);
      }
      if (settingsLoadedRef.current || customLinks !== undefined || Object.keys(currentLinks || {}).length > 0) {
        payload.plan_payment_links = JSON.stringify(currentLinks);
      }
      const response = await apiFetch('/api/super-admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const resData = await response.json().catch(() => null);
        setClearedSecrets([]);
        toast.success("Paramètres et moyens de paiement enregistrés avec succès");
        if (resData?.settings && typeof resData.settings === 'object') {
          applySettingsPayload(resData.settings, { preserveUnlockedSecrets: true });
        }
      } else {
        const errData = await response.json().catch(() => null);
        if (response.status === 503) {
          toast.error(errData?.error || "Le serveur est momentanément indisponible (503). Veuillez réessayer dans un instant.");
        } else {
          toast.error(errData?.error || `Erreur lors de l'enregistrement (${response.status})`);
        }
      }
    } catch (error: any) {
      toast.error(error?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const [testEmailAddress, setTestEmailAddress] = React.useState('');
  const [testEmailLoading, setTestEmailLoading] = React.useState(false);
  const [testEmailStatus, setTestEmailStatus] = React.useState<{
    success: boolean;
    simulated?: boolean;
    message: string;
    providerUsed?: string;
    fromUsed?: string;
  } | null>(null);
  const [testSmsPhone, setTestSmsPhone] = React.useState('');
  const [testSmsLoading, setTestSmsLoading] = React.useState(false);
  const [testWhatsappPhone, setTestWhatsappPhone] = React.useState('');
  const [testWhatsappLoading, setTestWhatsappLoading] = React.useState(false);

  const handleToggleSecretLock = async (secretKey: string) => {
    const currentlyUnlocked = Boolean(unlockedSecrets[secretKey]);
    if (currentlyUnlocked) {
      updateUnlockedSecrets(prev => ({ ...prev, [secretKey]: false }));
      return;
    }

    const currentVal = String(settings[secretKey] || '');
    const hasStored = Boolean(settings[`has_${secretKey}`] || currentVal === '••••••••');
    if (hasStored && (!currentVal || currentVal === '••••••••')) {
      setRevealingKey(secretKey);
      try {
        const res = await apiFetch('/api/super-admin/settings/reveal-secret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: secretKey })
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "Impossible de déverrouiller la clé.");
        }
        setSettings((prev: any) => ({
          ...prev,
          [secretKey]: data.value || ''
        }));
      } catch (err: any) {
        toast.error(err?.message || "Erreur lors du déverrouillage");
        setRevealingKey(null);
        return;
      } finally {
        setRevealingKey(null);
      }
    }
    updateUnlockedSecrets(prev => ({ ...prev, [secretKey]: true }));
  };

  const handleClearSecret = (secretKey: string) => {
    delete editedSecretsRef.current[secretKey];
    setSettings((prev: any) => ({
      ...prev,
      [secretKey]: '',
      [`has_${secretKey}`]: false
    }));
    setClearedSecrets(prev => (prev.includes(secretKey) ? prev : [...prev, secretKey]));
    updateUnlockedSecrets(prev => ({ ...prev, [secretKey]: true }));
  };

  const handleCopySecret = async (secretKey: string) => {
    let val = String(settings[secretKey] || '').trim();
    if (!val || val === '••••••••') {
      setRevealingKey(secretKey);
      try {
        const res = await apiFetch('/api/super-admin/settings/reveal-secret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: secretKey })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data.value) {
          val = String(data.value).trim();
          setSettings((prev: any) => ({ ...prev, [secretKey]: val }));
        }
      } catch {} finally {
        setRevealingKey(null);
      }
    }
    if (!val || val === '••••••••') {
      toast.error("Aucune valeur enregistrée à copier.");
      return;
    }
    try {
      await navigator.clipboard.writeText(val);
      setCopiedSecretKey(secretKey);
      toast.success("Clé copiée dans le presse-papiers");
      setTimeout(() => setCopiedSecretKey(prev => (prev === secretKey ? null : prev)), 2000);
    } catch {
      toast.error("Copie impossible dans cet environnement.");
    }
  };

  const handleRotateSystemApiKey = async () => {
    if (rotatingSystemKey) return;
    setRotatingSystemKey(true);
    try {
      const res = await apiFetch('/api/super-admin/settings/rotate-api-key', { method: 'POST' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Impossible de générer une nouvelle clé.");
      }
      if (data.settings) {
        applySettingsPayload({ ...data.settings, system_backoffice_api_key: data.value }, { preserveUnlockedSecrets: true });
      } else {
        setSettings((prev: any) => ({
          ...prev,
          system_backoffice_api_key: data.value,
          has_system_backoffice_api_key: true
        }));
      }
      editedSecretsRef.current.system_backoffice_api_key = true;
      updateUnlockedSecrets(prev => ({ ...prev, system_backoffice_api_key: true }));
      toast.success("Nouvelle clé API Back-office générée et enregistrée.");
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de la génération de la clé");
    } finally {
      setRotatingSystemKey(false);
    }
  };

  const renderSecretField = (opts: {
    secretKey: string;
    label: string;
    placeholder?: string;
    focusClass?: string;
    allowClear?: boolean;
    onValueChange?: (val: string) => void;
  }) => {
    const {
      secretKey,
      label,
      placeholder = '••••••••••••••••',
      focusClass = 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400',
      allowClear = true,
      onValueChange
    } = opts;
    const isUnlocked = Boolean(unlockedSecrets[secretKey]);
    const isRevealing = revealingKey === secretKey;
    const rawValue = String(settings[secretKey] ?? '');
    const hasStored = Boolean(settings[`has_${secretKey}`] || rawValue === '••••••••');
    const isCleared = clearedSecrets.includes(secretKey);
    const hasDisplayableValue = Boolean(rawValue && rawValue !== '••••••••');

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-500">{label}</label>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasStored && !isCleared && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                ✓ Enregistré
              </span>
            )}
            {isCleared && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                À effacer
              </span>
            )}
          </div>
        </div>
        <div className={cn(
          "flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 transition-all",
          focusClass
        )}>
          <input
            type={isUnlocked ? 'text' : 'password'}
            value={rawValue}
            onChange={(e) => {
              let val = e.target.value;
              if (rawValue === '••••••••' && val !== '••••••••') {
                if (/^•+$/.test(val) && val.length < 8) {
                  val = '';
                } else if (val.includes('•')) {
                  val = val.replace(/•/g, '');
                }
              }
              if (val && !/^•+$/.test(val)) {
                editedSecretsRef.current[secretKey] = true;
              }
              setClearedSecrets(prev => prev.filter(k => k !== secretKey));
              if (onValueChange) {
                onValueChange(val);
              } else {
                handleChange(secretKey, val);
              }
            }}
            placeholder={placeholder}
            className="flex-1 min-w-0 bg-transparent border-none py-1 text-sm font-mono text-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleToggleSecretLock(secretKey)}
            disabled={isRevealing}
            title={isUnlocked ? 'Verrouiller la vue' : 'Déverrouiller la vue'}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border",
              isUnlocked
                ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            {isRevealing ? (
              <RefreshCw size={12} className="animate-spin" />
            ) : isUnlocked ? (
              <Unlock size={12} />
            ) : (
              <Lock size={12} />
            )}
            <span>{isUnlocked ? 'Verrouiller' : 'Déverrouiller'}</span>
          </button>
          {isUnlocked && hasDisplayableValue && (
            <button
              type="button"
              onClick={() => handleCopySecret(secretKey)}
              title="Copier la clé"
              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white border border-transparent hover:border-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              {copiedSecretKey === secretKey ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            </button>
          )}
          {allowClear && (hasStored || Boolean(rawValue)) && (
            <button
              type="button"
              onClick={() => handleClearSecret(secretKey)}
              title="Effacer cette clé"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>
    );
  };

  const handleTestEmail = async () => {
    const targetEmail = (testEmailAddress || settings.support_email || '').trim();
    if (!targetEmail) {
      toast.error("Veuillez entrer une adresse email de test");
      return;
    }
    setTestEmailLoading(true);
    setTestEmailStatus(null);
    try {
      const effectiveProvider = computeEffectiveEmailProvider(settings);
      const response = await apiFetch('/api/super-admin/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: targetEmail,
          overrideConfig: {
            email_provider: effectiveProvider,
            brevo_api_key: settings.brevo_api_key,
            resend_api_key: settings.resend_api_key,
            smtp_host: settings.smtp_host,
            smtp_port: settings.smtp_port,
            smtp_user: settings.smtp_user,
            smtp_pass: settings.smtp_pass,
            smtp_secure: settings.smtp_secure,
            email_from: settings.email_from,
          }
        })
      });
      const rawText = await response.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: rawText || `Réponse invalide (${response.status})` };
      }
      if (response.ok && data.success) {
        setTestEmailStatus({
          success: true,
          simulated: data.simulated,
          message: data.message || "Email de test envoyé avec succès !",
          providerUsed: data.providerUsed,
          fromUsed: data.fromUsed
        });
        if (data.simulated) {
          toast(data.message, { icon: 'ℹ️' });
        } else {
          toast.success(data.message || "Email de test envoyé avec succès !");
        }
      } else {
        const msg = data.error || data.message || "Échec de l'envoi de l'email de test";
        setTestEmailStatus({
          success: false,
          message: msg,
          providerUsed: data.providerUsed,
          fromUsed: data.fromUsed
        });
        toast.error(msg);
      }
    } catch (err: any) {
      const msg = err.message || "Erreur lors du test d'envoi email";
      setTestEmailStatus({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setTestEmailLoading(false);
    }
  };

  const handleTestSms = async () => {
    if (!testSmsPhone.trim()) {
      toast.error("Veuillez entrer un numéro de téléphone");
      return;
    }
    setTestSmsLoading(true);
    try {
      const response = await apiFetch('/api/super-admin/test-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testSmsPhone,
          overrideConfig: {
            sms_provider: settings.sms_provider,
            sms_api_key: settings.sms_api_key,
            sms_auth_token: settings.sms_auth_token,
            sms_sender_id: settings.sms_sender_id,
            brevo_api_key: settings.brevo_api_key
          }
        })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        if (data.simulated) {
          toast(data.message, { icon: 'ℹ️' });
        } else {
          toast.success(data.message || "SMS de test envoyé avec succès !");
        }
      } else {
        toast.error(data.error || data.message || "Échec de l'envoi du SMS de test");
      }
    } catch (err: any) {
      toast.error(err.message || "Erreur lors du test d'envoi SMS");
    } finally {
      setTestSmsLoading(false);
    }
  };

  const handleTestWhatsapp = async () => {
    if (!testWhatsappPhone.trim()) {
      toast.error("Veuillez entrer un numéro WhatsApp");
      return;
    }
    setTestWhatsappLoading(true);
    try {
      const response = await apiFetch('/api/super-admin/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testWhatsappPhone,
          overrideConfig: {
            whatsapp_provider: settings.whatsapp_provider,
            whatsapp_sender_number: settings.whatsapp_sender_number,
            support_whatsapp: settings.support_whatsapp,
            whatsapp_api_key: settings.whatsapp_api_key,
            whatsapp_account_sid: settings.whatsapp_account_sid,
            whatsapp_auth_token: settings.whatsapp_auth_token,
            whatsapp_phone_number_id: settings.whatsapp_phone_number_id,
            whatsapp_api_url: settings.whatsapp_api_url,
            brevo_api_key: settings.brevo_api_key
          }
        })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        if (data.simulated) {
          toast(data.message, { icon: 'ℹ️' });
        } else {
          toast.success(data.message || "Message WhatsApp de test envoyé avec succès !");
        }
      } else {
        toast.error(data.error || data.message || "Échec de l'envoi WhatsApp de test");
      }
    } catch (err: any) {
      toast.error(err.message || "Erreur lors du test WhatsApp");
    } finally {
      setTestWhatsappLoading(false);
    }
  };

  const handleChange = (key: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [key]: value }));
  };

  const openPaymentModal = (method?: any) => {
    setEditingPayment(method ? { ...method } : {
      id: `pay_${Date.now()}`,
      name: '',
      type: 'mobile_money',
      provider: 'MTN',
      number: '',
      owner: '',
      url: '',
      ussd: '',
      instructions: '',
      active: true,
      formulas: plans.map((p: any) => String(p.id))
    });
    setIsPaymentModalOpen(true);
  };

  const savePaymentMethod = () => {
    if (!editingPayment.name?.trim()) {
      toast.error("Le nom public est requis");
      return;
    }

    const exists = paymentMethods.some(p => p.id === editingPayment.id);
    const updatedList = exists
      ? paymentMethods.map(p => p.id === editingPayment.id ? editingPayment : p)
      : [...paymentMethods, editingPayment];

    setPaymentMethods(updatedList);
    setIsPaymentModalOpen(false);
    setEditingPayment(null);
    handleSave(undefined, updatedList);
  };

  const removePaymentMethod = (id: string) => {
    setConfirmDeletePaymentId(id);
  };

  const confirmRemovePaymentMethod = () => {
    if (!confirmDeletePaymentId) return;
    const updated = paymentMethods.filter(p => p.id !== confirmDeletePaymentId);
    setPaymentMethods(updated);
    setConfirmDeletePaymentId(null);
    handleSave(undefined, updated);
  };

  const toggleMethodActive = (id: string) => {
    const updated = paymentMethods.map(m => m.id === id ? { ...m, active: !m.active } : m);
    setPaymentMethods(updated);
    handleSave(undefined, updated);
  };

  const updatePlanPaymentLink = (planId: string, type: string, value: string) => {
    setPlanPaymentLinks(prev => ({
      ...prev,
      [planId]: {
        ...(prev[planId] || {}),
        [type]: value
      }
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const tabs = [
    { id: 'general', label: 'Général', icon: Settings },
    { id: 'payment', label: 'Moyens de Paiement', icon: CreditCard },
    { id: 'email', label: 'Email, SMS & Notifications', icon: Mail },
    { id: 'schools_messaging', label: 'Passerelles Écoles (SMTP & SMS)', icon: School },
    { id: 'security', label: 'Sécurité & API', icon: Shield },
    { id: 'maintenance', label: 'Maintenance', icon: Database },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Configuration Système</h1>
          <p className="text-slate-500">Gérez les paramètres globaux de la plateforme SaaS.</p>
        </div>
        <button 
          type="button"
          onClick={() => handleSave()}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all disabled:opacity-50"
        >
          {saving ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div> : <Save size={18} />}
          {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Navigation Tabs */}
        <div className="lg:col-span-1 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all text-left",
                activeTab === tab.id 
                  ? "bg-white text-indigo-600 shadow-sm border border-slate-200" 
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {activeTab === 'general' && (
            <div className="p-8 space-y-8">
              <section className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Infos Plateforme</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Nom de l'application</label>
                    <input 
                      type="text" 
                      value={settings.app_name ?? 'MégafixaEduc Pro'} 
                      onChange={(e) => handleChange('app_name', e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">URL du site public</label>
                    <input 
                      type="text" 
                      value={settings.public_url ?? 'https://megafixa.com'} 
                      onChange={(e) => handleChange('public_url', e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Localisation par défaut</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Pays par défaut</label>
                    <select 
                      value={settings.default_country ?? 'Bénin'}
                      onChange={(e) => handleChange('default_country', e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                    >
                      <option>Bénin</option>
                      <option>Togo</option>
                      <option>Sénégal</option>
                      <option>Côte d'Ivoire</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Devise</label>
                    <input 
                      type="text" 
                      value={settings.default_currency ?? 'FCFA'} 
                      onChange={(e) => handleChange('default_currency', e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Contacts Support & Demandes Écoles</h3>
                  <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                    Affichés sur l'écran d'attente client (24H)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Email d'assistance officiel</label>
                    <input 
                      type="email" 
                      value={settings.support_email ?? 'contact@megafixa.com'} 
                      onChange={(e) => handleChange('support_email', e.target.value)}
                      placeholder="contact@megafixa.com"
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Numéro Téléphone d'assistance</label>
                    <input 
                      type="text" 
                      value={settings.support_phone ?? '(+229) 0161107918'} 
                      onChange={(e) => handleChange('support_phone', e.target.value)}
                      placeholder="(+229) 0161107918"
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Numéro WhatsApp direct (avec indicatif pays)</label>
                    <input 
                      type="text" 
                      value={settings.support_whatsapp ?? '+2290161107918'} 
                      onChange={(e) => handleChange('support_whatsapp', e.target.value)}
                      placeholder="+2290161107918"
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">Délai maximal de validation promis</label>
                    <input 
                      type="text" 
                      value={settings.support_delai_validation ?? '24H'} 
                      onChange={(e) => handleChange('support_delai_validation', e.target.value)}
                      placeholder="24H"
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'payment' && (
            <div className="p-6 md:p-8 space-y-10">
              {/* Section 1: Liens de Paiement Directs par Formule d'Abonnement */}
              <div className="bg-slate-900 rounded-3xl p-6 md:p-8 border border-slate-800 text-white space-y-6 shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                      <Link2 size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        Liens de Paiement Directs par Formule d'Abonnement
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                        Ces liens URL (ex: FedaPay, Kkiapay, Stripe Checkout, Wave) seront directement associés aux boutons « Payer l'acompte (45%) » et « Payer en ligne ».
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleSave()}
                    disabled={saving}
                    className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all shrink-0"
                  >
                    <Save size={16} />
                    <span>{saving ? 'Enregistrement...' : 'Enregistrer tous les liens'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {plans.length === 0 ? (
                    <div className="md:col-span-3 p-6 rounded-2xl bg-[#0b1329] border border-slate-800 text-center text-xs text-slate-400">
                      Aucune formule d'abonnement configurée. Créez vos formules dans l'espace « Offres & Abonnements ».
                    </div>
                  ) : (
                    plans.map((plan) => {
                      const planKey = String(plan.id);
                      const links = planPaymentLinks[planKey] || planPaymentLinks[plan.name] || {};
                      return (
                        <div key={planKey} className="bg-[#0b1329] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black uppercase tracking-wider text-indigo-400 block">
                                Offre #{planKey}
                              </span>
                              {(plan.is_active === 0 || plan.active === false) && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-800 text-slate-400">Inactive</span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-white mt-0.5">{plan.name}</h4>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5">
                              {Number(plan.price) === 0 ? 'Gratuit (0 FCFA)' : `${Number(plan.price).toLocaleString('fr-FR')} FCFA / ${plan.period || 'mois'}`}
                            </p>
                          </div>

                          <div className="space-y-3 pt-2">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-400">Lien Acompte 45%</label>
                              <input
                                type="url"
                                value={links.acompte || ''}
                                onChange={(e) => updatePlanPaymentLink(planKey, 'acompte', e.target.value)}
                                placeholder="https://checkout.fedapay.com/pay/..."
                                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                              />
                            </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-400">Lien Annuel Complet</label>
                            <input
                              type="url"
                              value={links.annuel || ''}
                              onChange={(e) => updatePlanPaymentLink(planKey, 'annuel', e.target.value)}
                              placeholder="https://checkout.fedapay.com/pay/..."
                              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-400">Lien Mensualité</label>
                            <input
                              type="url"
                              value={links.mensuel || ''}
                              onChange={(e) => updatePlanPaymentLink(planKey, 'mensuel', e.target.value)}
                              placeholder="https://checkout.fedapay.com/pay/..."
                              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                      </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Section 2: Moyens de Paiement Proposés aux Établissements */}
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                      <Smartphone size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Moyens de Paiement Proposés aux Établissements ({paymentMethods.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Ces canaux s'affichent sur le portail de facturation et souscription de chaque école.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => openPaymentModal()}
                    className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all shrink-0"
                  >
                    <Plus size={16} />
                    <span>Ajouter un Moyen de Paiement</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {paymentMethods.map((method) => (
                    <div 
                      key={method.id} 
                      className="bg-[#0b1329] border border-slate-800 rounded-2xl p-5 text-white space-y-4 hover:border-slate-700 transition-all shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                            {method.type === 'bank' ? (
                              <Landmark size={20} />
                            ) : (method.type === 'card' || method.type === 'online') ? (
                              <CreditCard size={20} />
                            ) : (
                              <Smartphone size={20} />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-white">{method.name}</h4>
                              <span className={cn(
                                "px-2 py-0.5 text-[10px] font-bold rounded-full",
                                method.active 
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                  : "bg-slate-700/50 text-slate-400 border border-slate-600/30"
                              )}>
                                {method.active ? 'Actif' : 'Inactif'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {method.number} {method.owner ? `• ${method.owner}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openPaymentModal(method)}
                            title="Modifier"
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => removePaymentMethod(method.id)}
                            title="Supprimer"
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      {/* USSD Box */}
                      {method.ussd && (
                        <div className="p-2.5 bg-slate-900/90 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                          <div className="truncate">
                            <span className="text-[10px] text-slate-500 font-bold uppercase block">Code USSD Rapide :</span>
                            <code className="text-xs text-amber-300 font-mono font-bold">{method.ussd}</code>
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(method.ussd);
                              toast.success("Code USSD copié !");
                            }}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-all shrink-0 flex items-center gap-1"
                          >
                            <Copy size={13} />
                          </button>
                        </div>
                      )}

                      {/* URL Box */}
                      {method.url && (
                        <div className="p-2.5 bg-slate-900/90 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                          <div className="truncate">
                            <span className="text-[10px] text-slate-500 font-bold uppercase block">Lien direct :</span>
                            <span className="text-xs text-indigo-300 truncate block">{method.url}</span>
                          </div>
                          <a
                            href={method.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-all shrink-0"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      )}

                      {/* Instructions */}
                      <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800/60 text-xs text-slate-300 leading-relaxed">
                        <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Instructions :</span>
                        {method.instructions || "Aucune consigne spécifiée."}
                      </div>

                      {/* Formulas + Toggle Active */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-800/60">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(method.formulas || []).map((formulaId: string) => {
                            const matchedPlan = plans.find((p: any) => String(p.id) === String(formulaId) || (p.name || '').toLowerCase() === String(formulaId).toLowerCase());
                            return (
                              <span key={formulaId} className="px-2 py-0.5 text-[10px] font-bold bg-indigo-950/60 text-indigo-300 border border-indigo-800/40 rounded-md">
                                {matchedPlan ? matchedPlan.name : formulaId}
                              </span>
                            );
                          })}
                          {(!method.formulas || method.formulas.length === 0) && (
                            <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded-md">
                              Toutes les formules
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => toggleMethodActive(method.id)}
                          className={cn(
                            "text-xs font-bold transition-all hover:underline",
                            method.active ? "text-slate-400 hover:text-rose-400" : "text-amber-400 hover:text-amber-300"
                          )}
                        >
                          {method.active ? 'Désactiver' : 'Activer'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Passerelles de Paiement Automatisées & Clés d'API */}
              <div className="space-y-6 pt-6 border-t border-slate-200">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-start gap-4">
                  <CreditCard size={24} className="text-slate-600 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Passerelles Automatisées & Clés d'API</h4>
                    <p className="text-xs text-slate-500 mt-1">Configurez les identifiants techniques des passerelles directes (Stripe, FedaPay, PayPal, Mobile Money Direct).</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {/* Stripe */}
                  <section className="space-y-4 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm transition-all hover:border-indigo-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-[#635BFF] rounded-xl flex items-center justify-center text-white font-bold italic shadow-sm">S</div>
                      <div>
                        <h3 className="text-sm font-black text-[#635BFF] uppercase tracking-widest">Stripe</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Paiement International (Cartes)</p>
                      </div>
                      <button 
                        onClick={() => handleChange('stripe_enabled', settings.stripe_enabled === 'true' ? 'false' : 'true')}
                        className={cn(
                          "ml-auto w-10 h-5 rounded-full transition-all relative",
                          settings.stripe_enabled === 'true' ? "bg-emerald-500" : "bg-slate-300"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                          settings.stripe_enabled === 'true' ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                    {settings.stripe_enabled === 'true' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-50">
                        {renderSecretField({
                          secretKey: 'stripe_public_key',
                          label: 'Publishable Key',
                          placeholder: 'pk_live_...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#635BFF]/20 focus-within:border-[#635BFF]'
                        })}
                        {renderSecretField({
                          secretKey: 'stripe_secret_key',
                          label: 'Secret Key',
                          placeholder: 'sk_live_...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#635BFF]/20 focus-within:border-[#635BFF]'
                        })}
                      </div>
                    )}
                  </section>

                  {/* PayPal */}
                  <section className="space-y-4 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm transition-all hover:border-indigo-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-[#003087] rounded-xl flex items-center justify-center text-white shadow-sm">
                        <CreditCard size={20} />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#003087] uppercase tracking-widest">PayPal</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Paiement Global (PayPal/Cartes)</p>
                      </div>
                      <button 
                        onClick={() => handleChange('paypal_enabled', settings.paypal_enabled === 'true' ? 'false' : 'true')}
                        className={cn(
                          "ml-auto w-10 h-5 rounded-full transition-all relative",
                          settings.paypal_enabled === 'true' ? "bg-emerald-500" : "bg-slate-300"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                          settings.paypal_enabled === 'true' ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                    {settings.paypal_enabled === 'true' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-50">
                        {renderSecretField({
                          secretKey: 'paypal_client_id',
                          label: 'Client ID',
                          placeholder: 'PayPal Client ID...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#003087]/20 focus-within:border-[#003087]'
                        })}
                        {renderSecretField({
                          secretKey: 'paypal_secret_key',
                          label: 'Secret Key',
                          placeholder: 'PayPal Secret...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#003087]/20 focus-within:border-[#003087]'
                        })}
                      </div>
                    )}
                  </section>

                  {/* FedaPay (UEMOA Mobile Money + Cards) */}
                  <section className="space-y-4 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm transition-all hover:border-indigo-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-[#FF6B6B] rounded-xl flex items-center justify-center p-1 shadow-sm">
                        <img src="https://fedapay.com/assets/images/logo.png" alt="FedaPay" className="w-full h-auto" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#FF6B6B] uppercase tracking-widest">FedaPay</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Zone UEMOA (Mobile Money & Cartes)</p>
                      </div>
                      <button 
                        onClick={() => handleChange('fedapay_enabled', settings.fedapay_enabled === 'true' ? 'false' : 'true')}
                        className={cn(
                          "ml-auto w-10 h-5 rounded-full transition-all relative",
                          settings.fedapay_enabled === 'true' ? "bg-emerald-500" : "bg-slate-300"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                          settings.fedapay_enabled === 'true' ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                    {settings.fedapay_enabled === 'true' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-50">
                        {renderSecretField({
                          secretKey: 'fedapay_public_key',
                          label: 'Clé Publique',
                          placeholder: 'pk_...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#FF6B6B]/20 focus-within:border-[#FF6B6B]'
                        })}
                        {renderSecretField({
                          secretKey: 'fedapay_secret_key',
                          label: 'Clé Secrète',
                          placeholder: 'sk_...',
                          focusClass: 'focus-within:ring-2 focus-within:ring-[#FF6B6B]/20 focus-within:border-[#FF6B6B]'
                        })}
                      </div>
                    )}
                  </section>

                  {/* Mobile Money Direct (Manuel/Opérateur) */}
                  <section className="space-y-4 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm transition-all hover:border-indigo-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white shadow-sm">
                        <Globe size={20} />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-amber-600 uppercase tracking-widest">Mobile Money Direct</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Flooz, T-Money, Orange Money, MTN</p>
                      </div>
                      <button 
                        onClick={() => handleChange('mobile_money_enabled', settings.mobile_money_enabled === 'true' ? 'false' : 'true')}
                        className={cn(
                          "ml-auto w-10 h-5 rounded-full transition-all relative",
                          settings.mobile_money_enabled === 'true' ? "bg-emerald-500" : "bg-slate-300"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                          settings.mobile_money_enabled === 'true' ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                    {settings.mobile_money_enabled === 'true' && (
                      <div className="space-y-4 pt-4 border-t border-slate-50">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Numéro de Réception Principal</label>
                            <input 
                              type="text" 
                              value={settings.mm_phone || ''} 
                              onChange={(e) => handleChange('mm_phone', e.target.value)}
                              placeholder="+228 90 00 00 00" 
                              className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 font-medium" 
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Nom du Détenteur</label>
                            <input 
                              type="text" 
                              value={settings.mm_name || ''} 
                              onChange={(e) => handleChange('mm_name', e.target.value)}
                              placeholder="Ex: MEGAFIXA SARL" 
                              className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 font-medium" 
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-500">Instructions de Paiement (affichées à l'école)</label>
                          <textarea 
                            value={settings.mm_instructions || ''} 
                            onChange={(e) => handleChange('mm_instructions', e.target.value)}
                            placeholder="Ex: Envoyez le montant par Flooz puis contactez le support avec votre ID de transaction." 
                            className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 font-medium min-h-[100px]" 
                          />
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div className="p-8 space-y-8">
              {/* Bridge banner to per-school gateways */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-emerald-50 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <School size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-indigo-950">Passerelles Dédiées par Établissement</h4>
                    <p className="text-[11px] text-indigo-700/80 mt-0.5">
                      Besoin qu'une école envoie ses emails ou SMS avec ses propres identifiants ? Vous pouvez configurer des passerelles spécifiques école par école avec repli automatique sur ces paramètres globaux.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('schools_messaging')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs shrink-0 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>Passerelles par école</span>
                  <ExternalLink size={14} />
                </button>
              </div>

              {/* Global Email Configuration (Brevo / Resend / SMTP / Gmail) */}
              <section className="space-y-5">
                {(() => {
                  const effectiveEmailProvider = computeEffectiveEmailProvider(settings);
                  const isGmailSmtp = String(settings.smtp_host || '').toLowerCase().includes('gmail');
                  const isResendSmtp = String(settings.smtp_host || '').toLowerCase().includes('resend');

                  return (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                            <Mail size={16} className="text-indigo-600" />
                            <span>Configuration Email (Brevo / Resend / Gmail SMTP)</span>
                          </h3>
                          <p className="text-xs text-slate-500 mt-1">
                            Passerelle globale utilisée pour les OTP, licences, validations et notifications système.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev: any) => ({
                                ...prev,
                                email_provider: 'brevo_api',
                              }))
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap shrink-0",
                              effectiveEmailProvider === 'brevo_api'
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            Brevo API
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev: any) => ({
                                ...prev,
                                email_provider: 'resend_api',
                                ...(prev.smtp_user === 'resend' && !prev.resend_api_key && prev.smtp_pass && prev.smtp_pass !== '••••••••'
                                  ? { resend_api_key: prev.smtp_pass }
                                  : {}),
                              }))
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap shrink-0",
                              effectiveEmailProvider === 'resend_api'
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            Resend API
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev: any) => ({
                                ...prev,
                                email_provider: 'smtp',
                                smtp_host: 'smtp-relay.brevo.com',
                                smtp_port: '587',
                                smtp_secure: 'false',
                              }))
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap shrink-0",
                              effectiveEmailProvider === 'smtp' && String(settings.smtp_host || '').includes('brevo')
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            Brevo SMTP
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev: any) => ({
                                ...prev,
                                email_provider: 'smtp',
                                smtp_host: 'smtp.resend.com',
                                smtp_port: '465',
                                smtp_secure: 'true',
                                smtp_user: prev.smtp_user || 'resend',
                              }))
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap shrink-0",
                              effectiveEmailProvider === 'smtp' && isResendSmtp
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            Resend SMTP
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev: any) => ({
                                ...prev,
                                email_provider: 'smtp',
                                smtp_host: 'smtp.gmail.com',
                                smtp_port: '465',
                                smtp_secure: 'true',
                              }))
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border whitespace-nowrap shrink-0",
                              effectiveEmailProvider === 'smtp' && isGmailSmtp
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            Gmail SMTP
                          </button>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Mode d'envoi Email</label>
                            <select
                              value={effectiveEmailProvider}
                              onChange={(e) => handleChange('email_provider', e.target.value)}
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                            >
                              <option value="brevo_api">Brevo API v3 (HTTP — Recommandé Cloud)</option>
                              <option value="resend_api">Resend API (HTTP — Recommandé Cloud)</option>
                              <option value="smtp">Serveur SMTP (Gmail / Brevo Relay / Resend / Custom)</option>
                            </select>
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Expéditeur (Email From)</label>
                            <input
                              type="text"
                              value={settings.email_from || ''}
                              onChange={(e) => handleChange('email_from', e.target.value)}
                              placeholder={
                                effectiveEmailProvider === 'resend_api'
                                  ? '"MégafixaEduc Pro" <onboarding@resend.dev>'
                                  : '"MégafixaEduc Pro" <contact@megafixa.com>'
                              }
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                            />
                          </div>

                          {effectiveEmailProvider === 'brevo_api' ? (
                            <div className="md:col-span-2 space-y-3">
                              {renderSecretField({
                                secretKey: 'brevo_api_key',
                                label: 'Clé API Brevo (xkeysib-...)',
                                placeholder: 'xkeysib-xxxxxxxxxxxxxxxxxxxxxxxx',
                                focusClass: 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400'
                              })}
                              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
                                Utilisez une clé API v3 (<code className="font-mono font-bold">xkeysib-...</code>) et validez l'adresse d'expéditeur dans <strong>Brevo → Expéditeurs & IP</strong>. Si Brevo bloque les requêtes depuis ce serveur Cloud (IP dynamique), désactivez la restriction d'IP dans <strong>Brevo → Sécurité → IP autorisées</strong>.
                              </div>
                            </div>
                          ) : effectiveEmailProvider === 'resend_api' ? (
                            <div className="md:col-span-2 space-y-3">
                              {renderSecretField({
                                secretKey: 'resend_api_key',
                                label: 'Clé API Resend (re_...)',
                                placeholder: 're_xxxxxxxxxxxxxxxxxxxxxxxx',
                                focusClass: 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400'
                              })}
                              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
                                Pour envoyer vers n'importe quel destinataire avec Resend, vérifiez votre domaine d'envoi dans Resend et renseignez une adresse de ce domaine dans <strong>Expéditeur (Email From)</strong>. Pour un test rapide sans domaine personnalisé, utilisez <code className="font-mono font-bold">onboarding@resend.dev</code> vers l'adresse propriétaire du compte Resend.
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500">Hôte SMTP</label>
                                <input
                                  type="text"
                                  value={settings.smtp_host || ''}
                                  onChange={(e) => handleChange('smtp_host', e.target.value)}
                                  placeholder="smtp.gmail.com, smtp.resend.com ou smtp-relay.brevo.com"
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                  <label className="text-xs font-bold text-slate-500">Port SMTP</label>
                                  <input
                                    type="text"
                                    value={settings.smtp_port || '587'}
                                    onChange={(e) => {
                                      const nextPort = e.target.value;
                                      setSettings((prev: any) => ({
                                        ...prev,
                                        smtp_port: nextPort,
                                        ...(nextPort.trim() === '465'
                                          ? { smtp_secure: 'true' }
                                          : nextPort.trim() === '587'
                                            ? { smtp_secure: 'false' }
                                            : {}),
                                      }));
                                    }}
                                    placeholder="587 ou 465"
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <label className="text-xs font-bold text-slate-500">Chiffrement</label>
                                  <select
                                    value={String(settings.smtp_secure || 'false')}
                                    onChange={(e) => handleChange('smtp_secure', e.target.value)}
                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                                  >
                                    <option value="false">STARTTLS (Port 587)</option>
                                    <option value="true">SSL/TLS (Port 465)</option>
                                  </select>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500">Utilisateur / Login SMTP</label>
                                <input
                                  type="text"
                                  value={settings.smtp_user || ''}
                                  onChange={(e) => handleChange('smtp_user', e.target.value)}
                                  placeholder={isGmailSmtp ? 'votre.adresse@gmail.com' : isResendSmtp ? 'resend' : 'identifiant@domaine.com'}
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium"
                                />
                              </div>
                              <div>
                                {renderSecretField({
                                  secretKey: 'smtp_pass',
                                  label: isGmailSmtp ? "Mot de passe d'application Gmail" : 'Mot de passe / Clé SMTP',
                                  placeholder: '••••••••••••••••',
                                  focusClass: 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400'
                                })}
                              </div>
                            </>
                          )}
                        </div>

                        {effectiveEmailProvider === 'smtp' && isGmailSmtp && (
                          <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-[11px] text-blue-800">
                            Pour Gmail, utilisez votre adresse complète et un <strong>Mot de passe d'application Google</strong> (16 caractères) après avoir activé la validation en 2 étapes sur votre compte Google.
                          </div>
                        )}

                        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-xs font-bold text-indigo-950 flex items-center gap-2">
                              <Send size={15} />
                              Tester la configuration Email globale
                            </h4>
                            <span className="text-[11px] font-bold text-indigo-700 bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200">
                              Passerelle active : {effectiveEmailProvider === 'brevo_api' ? 'Brevo API' : effectiveEmailProvider === 'resend_api' ? 'Resend API' : (settings.smtp_host || 'SMTP')}
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            <input
                              type="email"
                              placeholder={settings.support_email || 'email-test@domaine.com'}
                              value={testEmailAddress}
                              onChange={(e) => setTestEmailAddress(e.target.value)}
                              className="flex-1 px-4 py-2 bg-white border border-indigo-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleTestEmail}
                              disabled={testEmailLoading}
                              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                            >
                              {testEmailLoading ? (
                                <>
                                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                                  <span>Envoi...</span>
                                </>
                              ) : (
                                <>
                                  <Send size={14} />
                                  <span>Tester l'email</span>
                                </>
                              )}
                            </button>
                          </div>
                          {testEmailStatus && (
                            <div className={cn(
                              "p-3 rounded-xl border text-xs flex items-start gap-2.5",
                              testEmailStatus.success
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                : "bg-rose-50 border-rose-200 text-rose-900"
                            )}>
                              {testEmailStatus.success ? (
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                              )}
                              <div className="space-y-0.5 min-w-0">
                                <p className="font-semibold leading-relaxed">{testEmailStatus.message}</p>
                                {(testEmailStatus.providerUsed || testEmailStatus.fromUsed) && (
                                  <p className="text-[11px] opacity-80">
                                    {testEmailStatus.providerUsed ? `Fournisseur : ${testEmailStatus.providerUsed}` : ''}
                                    {testEmailStatus.providerUsed && testEmailStatus.fromUsed ? ' • ' : ''}
                                    {testEmailStatus.fromUsed ? `Expéditeur : ${testEmailStatus.fromUsed}` : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </section>

              <section className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Passerelle SMS & WhatsApp</h3>
                  <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    Délivrabilité Mobile
                  </span>
                </div>

                {(() => {
                  const effectiveSmsProvider = computeEffectiveSmsProvider(settings);

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500">Service Provider SMS</label>
                        <select 
                          value={effectiveSmsProvider} 
                          onChange={(e) => handleChange('sms_provider', e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                        >
                          <option value="simulation">Simulation (Log console uniquement)</option>
                          <option value="brevo">Brevo Transactional SMS (API v3)</option>
                          <option value="twilio">Twilio (International)</option>
                          <option value="infobip">Infobip</option>
                          <option value="orange">Orange SMS API</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500">Sender ID (Nom d'expéditeur)</label>
                        <input 
                          type="text" 
                          value={settings.sms_sender_id || ''} 
                          onChange={(e) => handleChange('sms_sender_id', e.target.value)}
                          placeholder="MEGAFIXA (Max 11 car.)"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 font-medium" 
                        />
                      </div>
                      <div>
                        {renderSecretField({
                          secretKey: 'sms_api_key',
                          label: effectiveSmsProvider === 'brevo' ? 'Clé API Brevo SMS (optionnel si clé Brevo remplie)' : 'API Key / Account SID',
                          placeholder: effectiveSmsProvider === 'brevo' ? 'xkeysib-... (optionnel)' : 'ACxxxxxxxxxxxxxxxxxxxxxxxx',
                          focusClass: 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400',
                          onValueChange: (val) => {
                            setSettings((prev: any) => ({
                              ...prev,
                              sms_api_key: val,
                              ...(val.trim().startsWith('xkeysib-') && (!prev.sms_provider || prev.sms_provider === 'simulation')
                                ? { sms_provider: 'brevo' }
                                : {})
                            }));
                          }
                        })}
                      </div>
                      {effectiveSmsProvider !== 'brevo' && (
                        <div>
                          {renderSecretField({
                            secretKey: 'sms_auth_token',
                            label: 'Auth Token / Secret',
                            placeholder: '••••••••••••••••••••',
                            focusClass: 'focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-400'
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 space-y-4">
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-amber-900 flex items-center gap-2">
                      <Smartphone size={16} />
                      Tester la passerelle SMS globale
                    </h4>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      placeholder="+2290100000000"
                      value={testSmsPhone}
                      onChange={(e) => setTestSmsPhone(e.target.value)}
                      className="flex-1 px-4 py-2 bg-white border border-amber-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500/20 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleTestSms}
                      disabled={testSmsLoading}
                      className="px-5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      {testSmsLoading ? (
                        <>
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-950 border-t-transparent animate-spin" />
                          <span>Envoi...</span>
                        </>
                      ) : (
                        <>
                          <Smartphone size={15} />
                          <span>Tester le SMS</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>

              <section className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <MessageCircle size={16} className="text-teal-600" />
                    <span>Passerelle WhatsApp Globale (Repli Plateforme)</span>
                  </h3>
                  <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                    Automatisations & Alertes
                  </span>
                </div>

                {(() => {
                  const effectiveWaProvider = computeEffectiveWaProvider(settings);

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500">Fournisseur WhatsApp</label>
                        <select
                          value={effectiveWaProvider}
                          onChange={(e) => handleChange('whatsapp_provider', e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500/20 font-medium"
                        >
                          <option value="simulation">Simulation (Console interne)</option>
                          <option value="brevo_whatsapp">Brevo WhatsApp Business API (v3)</option>
                          <option value="meta_cloud_api">Meta WhatsApp Cloud API (Officiel)</option>
                          <option value="twilio_whatsapp">Twilio WhatsApp Business</option>
                          <option value="custom_webhook">Webhook WhatsApp personnalisé</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500">Numéro expéditeur WhatsApp</label>
                        <input
                          type="text"
                          value={settings.whatsapp_sender_number || ''}
                          onChange={(e) => handleChange('whatsapp_sender_number', e.target.value)}
                          placeholder={settings.support_whatsapp || '+2290100000000'}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500/20 font-medium"
                        />
                      </div>

                      {effectiveWaProvider === 'brevo_whatsapp' && (
                        <div className="md:col-span-2">
                          {renderSecretField({
                            secretKey: 'whatsapp_api_key',
                            label: 'Clé API Brevo WhatsApp (optionnel si clé Brevo globale remplie)',
                            placeholder: 'xkeysib-... (repli automatique sur la clé Brevo globale)',
                            focusClass: 'focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-400',
                            onValueChange: (val) => {
                              setSettings((prev: any) => ({
                                ...prev,
                                whatsapp_api_key: val,
                                ...(val.trim().startsWith('xkeysib-') && (!prev.whatsapp_provider || prev.whatsapp_provider === 'simulation')
                                  ? { whatsapp_provider: 'brevo_whatsapp' }
                                  : {})
                              }));
                            }
                          })}
                        </div>
                      )}

                      {effectiveWaProvider === 'twilio_whatsapp' && (
                        <>
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Twilio Account SID</label>
                            <input
                              type="text"
                              value={settings.whatsapp_account_sid || ''}
                              onChange={(e) => handleChange('whatsapp_account_sid', e.target.value)}
                              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxx"
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-teal-500/20"
                            />
                          </div>
                          <div>
                            {renderSecretField({
                              secretKey: 'whatsapp_auth_token',
                              label: 'Twilio Auth Token',
                              placeholder: '••••••••••••••••••••',
                              focusClass: 'focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-400'
                            })}
                          </div>
                        </>
                      )}

                      {effectiveWaProvider === 'meta_cloud_api' && (
                        <>
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">Meta Phone Number ID</label>
                            <input
                              type="text"
                              value={settings.whatsapp_phone_number_id || ''}
                              onChange={(e) => handleChange('whatsapp_phone_number_id', e.target.value)}
                              placeholder="109283746512345"
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-teal-500/20"
                            />
                          </div>
                          <div>
                            {renderSecretField({
                              secretKey: 'whatsapp_auth_token',
                              label: 'Meta Permanent Access Token',
                              placeholder: 'EAAG...',
                              focusClass: 'focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-400'
                            })}
                          </div>
                        </>
                      )}

                      {effectiveWaProvider === 'custom_webhook' && (
                        <>
                          <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500">URL Webhook WhatsApp (POST)</label>
                            <input
                              type="text"
                              value={settings.whatsapp_api_url || ''}
                              onChange={(e) => handleChange('whatsapp_api_url', e.target.value)}
                              placeholder="https://api.whatsapp-gateway.com/send"
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-teal-500/20"
                            />
                          </div>
                          <div>
                            {renderSecretField({
                              secretKey: 'whatsapp_api_key',
                              label: 'Clé API / Bearer Token',
                              placeholder: '••••••••••••••••••••',
                              focusClass: 'focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-400'
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}

                <div className="p-4 rounded-2xl bg-teal-50 border border-teal-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-teal-900 flex items-center gap-2">
                      <MessageCircle size={16} />
                      Tester la passerelle WhatsApp globale
                    </h4>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      placeholder="+2290100000000"
                      value={testWhatsappPhone}
                      onChange={(e) => setTestWhatsappPhone(e.target.value)}
                      className="flex-1 px-4 py-2 bg-white border border-teal-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-teal-500/20 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleTestWhatsapp}
                      disabled={testWhatsappLoading}
                      className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      {testWhatsappLoading ? (
                        <>
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                          <span>Envoi...</span>
                        </>
                      ) : (
                        <>
                          <MessageCircle size={15} />
                          <span>Tester WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB: PASSERELLES PAR ETABLISSEMENT (SMTP & SMS) */}
          {activeTab === 'schools_messaging' && (
            <div className="p-8 space-y-8">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <Smartphone className="text-indigo-600" size={20} />
                    <span>Passerelles SMTP & SMS par Établissement</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                    Permettez à chaque école de configurer son propre serveur SMTP (ex: son propre compte Gmail professionnel ou serveur de messagerie) et sa passerelle SMS (Twilio, SMS-Gateway local), tout en garantissant un repli automatique et transparent sur les valeurs globales pour les écoles sans configuration.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchSchoolsMessaging}
                  disabled={loadingSchoolsMessaging}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 shrink-0 transition-colors cursor-pointer self-start md:self-auto"
                >
                  <RefreshCw size={14} className={loadingSchoolsMessaging ? 'animate-spin' : ''} />
                  <span>Actualiser</span>
                </button>
              </div>

              {/* Global Defaults Informational Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Global SMTP */}
                <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Mail size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        Serveur SMTP Global (Repli)
                      </span>
                      <span className="text-[10px] bg-indigo-200/70 text-indigo-900 font-extrabold px-2 py-0.5 rounded-md">
                        Système
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 mt-1 truncate">
                      {messagingGlobalDefaults?.smtp?.provider === 'brevo_api'
                        ? 'Brevo API Transactionnelle v3'
                        : messagingGlobalDefaults?.smtp?.provider === 'resend_api'
                        ? 'Resend API Transactionnelle'
                        : `${messagingGlobalDefaults?.smtp?.host || 'smtp.gmail.com'}:${messagingGlobalDefaults?.smtp?.port || '587'}`}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      Expéditeur : {messagingGlobalDefaults?.smtp?.from || messagingGlobalDefaults?.smtp?.user || 'Non configuré'}
                    </p>
                  </div>
                </div>

                {/* Global SMS */}
                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Smartphone size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                        Passerelle SMS Globale (Repli)
                      </span>
                      <span className="text-[10px] bg-emerald-200/70 text-emerald-900 font-extrabold px-2 py-0.5 rounded-md">
                        Système
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 mt-1 truncate uppercase">
                      Fournisseur : {messagingGlobalDefaults?.sms?.provider || 'Simulation'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      Sender ID : {messagingGlobalDefaults?.sms?.senderId || 'MEGAFIXA'}
                    </p>
                  </div>
                </div>

                {/* Global WhatsApp */}
                <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-100 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <MessageCircle size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-teal-700">
                        Passerelle WhatsApp (Repli)
                      </span>
                      <span className="text-[10px] bg-teal-200/70 text-teal-900 font-extrabold px-2 py-0.5 rounded-md">
                        Système
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 mt-1 truncate uppercase">
                      Fournisseur : {messagingGlobalDefaults?.whatsapp?.provider || 'Simulation'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      Expéditeur : {messagingGlobalDefaults?.whatsapp?.senderNumber || 'Par défaut plateforme'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between pt-2">
                <div className="relative flex-1 max-w-md">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Rechercher une école par nom, ville, email..."
                    value={schoolMessagingSearch}
                    onChange={(e) => setSchoolMessagingSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:bg-white outline-none"
                  />
                  {schoolMessagingSearch && (
                    <button
                      onClick={() => setSchoolMessagingSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setSchoolMessagingFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      schoolMessagingFilter === 'all'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Toutes ({schoolsMessagingList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchoolMessagingFilter('custom')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      schoolMessagingFilter === 'custom'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Personnalisées ({schoolsMessagingList.filter((s: any) => s.custom_smtp_enabled || s.custom_sms_enabled || s.custom_whatsapp_enabled).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchoolMessagingFilter('default')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      schoolMessagingFilter === 'default'
                        ? 'bg-slate-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Par défaut ({schoolsMessagingList.filter((s: any) => !s.custom_smtp_enabled && !s.custom_sms_enabled && !s.custom_whatsapp_enabled).length})
                  </button>
                </div>
              </div>

              {/* Schools Messaging List */}
              {loadingSchoolsMessaging ? (
                <div className="py-20 text-center text-slate-400 space-y-3">
                  <RefreshCw size={28} className="animate-spin mx-auto text-indigo-600" />
                  <p className="text-xs font-semibold">Chargement des établissements...</p>
                </div>
              ) : schoolsMessagingList.length === 0 ? (
                <div className="p-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
                  <School size={36} className="mx-auto text-slate-400 mb-2" />
                  <p className="text-xs font-bold text-slate-700">Aucun établissement enregistré</p>
                  <p className="text-[11px] text-slate-400 mt-1">Créez des écoles pour configurer leurs passerelles.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {schoolsMessagingList
                    .filter((s: any) => {
                      const matchesSearch = 
                        (s.nom || '').toLowerCase().includes(schoolMessagingSearch.toLowerCase()) ||
                        (s.email || '').toLowerCase().includes(schoolMessagingSearch.toLowerCase()) ||
                        (s.adresse || '').toLowerCase().includes(schoolMessagingSearch.toLowerCase());
                      
                      if (!matchesSearch) return false;
                      if (schoolMessagingFilter === 'custom') {
                        return Boolean(s.custom_smtp_enabled || s.custom_sms_enabled || s.custom_whatsapp_enabled);
                      }
                      if (schoolMessagingFilter === 'default') {
                        return !s.custom_smtp_enabled && !s.custom_sms_enabled && !s.custom_whatsapp_enabled;
                      }
                      return true;
                    })
                    .map((school: any) => {
                      const hasCustomSmtp = Boolean(school.custom_smtp_enabled);
                      const hasCustomSms = Boolean(school.custom_sms_enabled);
                      const hasCustomWa = Boolean(school.custom_whatsapp_enabled);

                      return (
                        <div
                          key={school.id}
                          className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          {/* School Identity */}
                          <div className="flex items-start gap-3.5 min-w-[220px]">
                            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
                              {school.nom?.charAt(0)?.toUpperCase() || 'E'}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-slate-900 truncate">
                                {school.nom}
                              </h4>
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {school.email || 'Aucun email'} {school.telephone ? `• ${school.telephone}` : ''}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                                <span>{school.adresse ? `${school.adresse}, ` : ''}{school.pays || 'Bénin'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Gateway Badges */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 lg:max-w-2xl">
                            {/* SMTP Status */}
                            <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${
                              hasCustomSmtp
                                ? 'bg-indigo-50/60 border-indigo-200 text-indigo-900'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}>
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                                  <Mail size={12} />
                                  <span>SMTP</span>
                                </span>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  hasCustomSmtp
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}>
                                  {hasCustomSmtp ? 'Personnalisé' : 'Par défaut'}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium truncate">
                                {hasCustomSmtp
                                  ? school.email_provider === 'brevo_api'
                                    ? `Brevo API v3${school.email_from ? ` (${school.email_from})` : ''}`
                                    : school.email_provider === 'resend_api'
                                    ? `Resend API${school.email_from ? ` (${school.email_from})` : ''}`
                                    : `${school.smtp_host || 'Non spécifié'}${school.smtp_user ? ` (${school.smtp_user})` : ''}`
                                  : messagingGlobalDefaults?.smtp?.provider === 'brevo_api'
                                    ? 'Repli : Brevo API v3'
                                    : messagingGlobalDefaults?.smtp?.provider === 'resend_api'
                                    ? 'Repli : Resend API'
                                    : `Repli : ${messagingGlobalDefaults?.smtp?.host || 'smtp.gmail.com'}`}
                              </p>
                            </div>

                            {/* SMS Status */}
                            <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${
                              hasCustomSms
                                ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}>
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                                  <Smartphone size={12} />
                                  <span>SMS</span>
                                </span>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  hasCustomSms
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}>
                                  {hasCustomSms ? 'Personnalisé' : 'Par défaut'}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium truncate">
                                {hasCustomSms 
                                  ? `${school.sms_provider?.toUpperCase()} • ${school.sms_sender_id || 'MEGAFIXA'}`
                                  : `Repli : ${messagingGlobalDefaults?.sms?.provider?.toUpperCase() || 'Simulation'}`}
                              </p>
                            </div>

                            {/* WhatsApp Status */}
                            <div className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${
                              hasCustomWa
                                ? 'bg-teal-50/60 border-teal-200 text-teal-900'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}>
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                                  <MessageCircle size={12} />
                                  <span>WhatsApp</span>
                                </span>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  hasCustomWa
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}>
                                  {hasCustomWa ? 'Personnalisé' : 'Par défaut'}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium truncate">
                                {hasCustomWa
                                  ? `${school.whatsapp_provider?.toUpperCase() || 'API'} • ${school.whatsapp_sender_number || 'Actif'}`
                                  : `Repli : ${messagingGlobalDefaults?.whatsapp?.provider?.toUpperCase() || 'Simulation'}`}
                              </p>
                            </div>
                          </div>

                          {/* Configure Button */}
                          <div className="shrink-0 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSchoolIdForMessaging(school.id);
                                setIsMessagingModalOpen(true);
                              }}
                              className="w-full sm:w-auto px-4 py-2.5 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <SlidersHorizontal size={14} />
                              <span>Configurer</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div className="p-8 space-y-8">
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Clés API Système</h3>
                  <button
                    type="button"
                    onClick={handleRotateSystemApiKey}
                    disabled={rotatingSystemKey}
                    className="text-xs font-bold text-indigo-600 hover:underline disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {rotatingSystemKey && <RefreshCw size={12} className="animate-spin" />}
                    <span>{rotatingSystemKey ? 'Génération...' : 'Générer une nouvelle clé'}</span>
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="p-4 bg-slate-50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-200">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900">API Key Back-office</p>
                      <p className="text-xs text-slate-700 font-mono mt-1 break-all">
                        {unlockedSecrets.system_backoffice_api_key && settings.system_backoffice_api_key && settings.system_backoffice_api_key !== '••••••••'
                          ? settings.system_backoffice_api_key
                          : 'sk_live_••••••••••••••••••••••••'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSecretLock('system_backoffice_api_key')}
                        disabled={revealingKey === 'system_backoffice_api_key'}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border",
                          unlockedSecrets.system_backoffice_api_key
                            ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        )}
                      >
                        {revealingKey === 'system_backoffice_api_key' ? (
                          <RefreshCw size={13} className="animate-spin" />
                        ) : unlockedSecrets.system_backoffice_api_key ? (
                          <Unlock size={13} />
                        ) : (
                          <Lock size={13} />
                        )}
                        <span>{unlockedSecrets.system_backoffice_api_key ? 'Verrouiller' : 'Déverrouiller'}</span>
                      </button>
                      {unlockedSecrets.system_backoffice_api_key && (
                        <button
                          type="button"
                          onClick={() => handleCopySecret('system_backoffice_api_key')}
                          title="Copier la clé API système"
                          className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"
                        >
                          {copiedSecretKey === 'system_backoffice_api_key' ? (
                            <Check size={14} className="text-emerald-600" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Politique de Sécurité</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                    <div>
                      <p className="text-sm font-bold text-slate-700">Double Authentification (2FA)</p>
                      <p className="text-xs text-slate-500">Exiger le 2FA pour tous les super-administrateurs</p>
                    </div>
                    <button 
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const nextVal = settings.require_2fa === 'true' ? 'false' : 'true';
                        const nextSettings = { ...settings, require_2fa: nextVal };
                        setSettings(nextSettings);
                        void handleSave(nextSettings);
                      }}
                      className={cn(
                        "w-10 h-5 rounded-full transition-all relative cursor-pointer disabled:opacity-60",
                        settings.require_2fa === 'true' ? "bg-indigo-600" : "bg-slate-300"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                        settings.require_2fa === 'true' ? "right-0.5" : "left-0.5"
                      )} />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div className="p-8 space-y-8">
              <div className="p-6 bg-rose-50 rounded-2xl border border-rose-100 flex items-start gap-4">
                <AlertCircle size={24} className="text-rose-600 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-rose-900">Mode Maintenance</h4>
                  <p className="text-xs text-rose-600 mt-1">Activer ce mode affichera une page d'attente à tous les utilisateurs. Seuls les super-admins pourront accéder au back-office.</p>
                  <button 
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const nextVal = settings.maintenance_mode === 'true' ? 'false' : 'true';
                      const nextSettings = { ...settings, maintenance_mode: nextVal };
                      setSettings(nextSettings);
                      void handleSave(nextSettings);
                    }}
                    className={cn(
                      "mt-4 px-4 py-2 text-white text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-60",
                      settings.maintenance_mode === 'true' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                    )}
                  >
                    {settings.maintenance_mode === 'true' ? 'Désactiver la maintenance' : 'Activer la maintenance'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Ajouter / Modifier un Moyen de Paiement */}
      {isPaymentModalOpen && editingPayment && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1329] border border-slate-800 text-white rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 md:p-8 space-y-6 shadow-2xl relative">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                  <CreditCard size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {paymentMethods.some(p => p.id === editingPayment.id) ? 'Modifier le Moyen de Paiement' : 'Ajouter un Moyen de Paiement'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configurez les informations qui seront transmises à l'école pour effectuer son règlement.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setEditingPayment(null);
                }}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Nom public */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Nom public du moyen <span className="text-amber-400">*</span></label>
                <input
                  type="text"
                  value={editingPayment.name || ''}
                  onChange={(e) => setEditingPayment({ ...editingPayment, name: e.target.value })}
                  placeholder="Ex: MTN Mobile Money Bénin"
                  className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Type et Opérateur */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Type de canal</label>
                  <select
                    value={editingPayment.type || 'mobile_money'}
                    onChange={(e) => setEditingPayment({ ...editingPayment, type: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="mobile_money">Mobile Money</option>
                    <option value="card">Carte Bancaire (Visa / MasterCard)</option>
                    <option value="bank">Virement Bancaire</option>
                    <option value="online">Paiement en Ligne (Passerelle)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Opérateur / Provider</label>
                  <select
                    value={editingPayment.provider || 'MTN'}
                    onChange={(e) => setEditingPayment({ ...editingPayment, provider: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="MTN">MTN</option>
                    <option value="Moov">Moov</option>
                    <option value="Celtiis">Celtiis</option>
                    <option value="Visa / MasterCard">Visa / MasterCard</option>
                    <option value="Wave">Wave</option>
                    <option value="Orange">Orange</option>
                    <option value="FedaPay">FedaPay</option>
                    <option value="Kkiapay">Kkiapay</option>
                    <option value="Stripe">Stripe</option>
                    <option value="Banque">Banque</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
              </div>

              {/* Numéro et Titulaire */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Numéro Marchand / RIB / Tél</label>
                  <input
                    type="text"
                    value={editingPayment.number || ''}
                    onChange={(e) => setEditingPayment({ ...editingPayment, number: e.target.value })}
                    placeholder="Ex: (+229) 0161107918"
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Titulaire du Compte</label>
                  <input
                    type="text"
                    value={editingPayment.owner || ''}
                    onChange={(e) => setEditingPayment({ ...editingPayment, owner: e.target.value })}
                    placeholder="Ex: AnScolar Smart"
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Lien direct URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Lien direct de paiement URL (Optionnel)</label>
                <input
                  type="url"
                  value={editingPayment.url || ''}
                  onChange={(e) => setEditingPayment({ ...editingPayment, url: e.target.value })}
                  placeholder="https://checkout.fedapay.com/pay/..."
                  className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Code USSD */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Code USSD Rapide (Optionnel)</label>
                <input
                  type="text"
                  value={editingPayment.ussd || ''}
                  onChange={(e) => setEditingPayment({ ...editingPayment, ussd: e.target.value })}
                  placeholder="*880*41*0161107918*MONTANT#"
                  className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Consignes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Consignes d'envoi affichées à l'école</label>
                <textarea
                  rows={3}
                  value={editingPayment.instructions || ''}
                  onChange={(e) => setEditingPayment({ ...editingPayment, instructions: e.target.value })}
                  placeholder="Ex: Envoyez le montant exact sur le numéro marchand via le menu MTN Momo ou en composant le code USSD rapide."
                  className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Formules applicables */}
              <div className="space-y-2 pt-2">
                <label className="text-xs font-bold text-slate-300 block">Formules applicables (laisser tout décoché pour appliquer à toutes)</label>
                <div className="flex flex-wrap gap-4">
                  {plans.map((p) => {
                    const pKey = String(p.id);
                    const checked = (editingPayment.formulas || []).some(
                      (fid: string) => String(fid) === pKey || String(fid).toLowerCase() === (p.name || '').toLowerCase()
                    );
                    return (
                      <label key={pKey} className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const current: string[] = editingPayment.formulas || [];
                            const updated = e.target.checked
                              ? Array.from(new Set([...current, pKey]))
                              : current.filter((fid: string) => String(fid) !== pKey && String(fid).toLowerCase() !== (p.name || '').toLowerCase());
                            setEditingPayment({ ...editingPayment, formulas: updated });
                          }}
                          className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0 w-4 h-4"
                        />
                        <span>{p.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Activer immédiatement */}
              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={editingPayment.active !== false}
                    onChange={(e) => setEditingPayment({ ...editingPayment, active: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0 w-4 h-4"
                  />
                  <span className="font-bold">Activer immédiatement ce moyen de paiement</span>
                </label>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setEditingPayment(null);
                }}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={savePaymentMethod}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-lg shadow-amber-500/20"
              >
                <Check size={16} />
                <span>Enregistrer le moyen de paiement</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* School Messaging Configuration Modal */}
      <SchoolMessagingModal
        schoolId={selectedSchoolIdForMessaging}
        isOpen={isMessagingModalOpen}
        onClose={() => {
          setIsMessagingModalOpen(false);
          setSelectedSchoolIdForMessaging(null);
        }}
        onUpdated={fetchSchoolsMessaging}
      />

      {/* Delete Payment Method Confirmation Modal */}
      {confirmDeletePaymentId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Supprimer ce moyen de paiement ?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cette action retirera définitivement ce canal de paiement des formulaires et le supprimera de votre configuration.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePaymentId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmRemovePaymentMethod}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
