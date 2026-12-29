import React, { useState, useEffect } from 'react';
import { 
  X, 
  School, 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Globe, 
  CreditCard, 
  Smartphone, 
  CheckCircle2, 
  Clock, 
  Send, 
  Copy, 
  Check, 
  ExternalLink, 
  AlertCircle, 
  ShieldCheck, 
  ArrowRight, 
  MessageSquare,
  HelpCircle,
  Sparkles,
  XCircle,
  LifeBuoy,
  Search
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import { EDUCATION_SYSTEMS, resolveEducationSystem } from '../utils/educationSystems';

async function parseSafeJsonResponse(res: Response): Promise<any> {
  try {
    const text = await res.text();
    if (!text || !text.trim()) {
      return {
        success: false,
        error: res.ok
          ? "Réponse vide du serveur. Veuillez réessayer."
          : `Le serveur n'a pas renvoyé de réponse valide (${res.status}). Veuillez réessayer dans un instant.`
      };
    }
    return JSON.parse(text);
  } catch {
    return {
      success: false,
      error: `Réponse inattendue du serveur (${res.status || 'réseau'}). Veuillez réessayer.`
    };
  }
}

interface SchoolCreationRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPlan?: string;
  defaultEmail?: string;
  defaultNom?: string;
  defaultSchoolName?: string;
  defaultCountry?: string;
}

export default function SchoolCreationRequestModal({
  isOpen,
  onClose,
  defaultPlan = '',
  defaultEmail = '',
  defaultNom = '',
  defaultSchoolName = '',
  defaultCountry = 'Bénin',
  initialMode = 'creation'
}: SchoolCreationRequestModalProps & { initialMode?: 'creation' | 'tracking' }) {
  const [mode, setMode] = useState<'creation' | 'tracking'>(initialMode);
  const [trackingRef, setTrackingRef] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // App & Payment config loaded from server
  const [config, setConfig] = useState<{
    app_name: string;
    currency: string;
    payment_methods: any[];
    plan_payment_links: any;
    plans: any[];
    support_contacts: {
      email: string;
      phone: string;
      whatsapp: string;
      delai_max: string;
    };
  }>({
    app_name: 'MégafixaEduc Pro',
    currency: 'FCFA',
    payment_methods: [],
    plan_payment_links: {},
    plans: [],
    support_contacts: {
      email: 'contact@megafixa.com',
      phone: '(+229) 0161107918',
      whatsapp: '+2290161107918',
      delai_max: '24H'
    }
  });

  // Step 1: Form state
  const [form, setForm] = useState({
    nom_ecole: defaultSchoolName,
    type_etablissement: 'Maternelle & Primaire & Secondaire',
    pays: defaultCountry || 'Bénin',
    ville: '',
    adresse: '',
    telephone_ecole: '',
    email_ecole: '',
    plan_souhaite: defaultPlan,
    demandeur_nom: defaultNom,
    demandeur_fonction: 'Directeur / Promoteur',
    demandeur_email: defaultEmail,
    demandeur_telephone: '',
    demandeur_whatsapp: '',
    sameAsPhone: true,
    notes: ''
  });

  // Created request state (after submission)
  const [createdRequest, setCreatedRequest] = useState<any | null>(null);

  // Step 2: Payment state
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [complaintText, setComplaintText] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [viewingStatus, setViewingStatus] = useState<any>(null);
  const [submitFeedback, setSubmitFeedback] = useState<{
    code?: string;
    message: string;
    reference?: string;
  } | null>(null);

  // Reset states on open based on mode
  useEffect(() => {
    if (isOpen) {
      setSubmitFeedback(null);
      setForm(prev => ({
        ...prev,
        nom_ecole: prev.nom_ecole || defaultSchoolName || '',
        demandeur_nom: prev.demandeur_nom || defaultNom || '',
        demandeur_email: prev.demandeur_email || defaultEmail || '',
        plan_souhaite: prev.plan_souhaite || defaultPlan || '',
        pays: defaultCountry || prev.pays || 'Bénin'
      }));
      if (initialMode === 'tracking') {
        setMode('tracking');
        setStep(1);
        setTrackingRef('');
        setCreatedRequest(null); 
        setViewingStatus(null);
      } else {
        setMode('creation');
        setStep(1);
        setCreatedRequest(null);
        setViewingStatus(null);
      }
    }
  }, [isOpen, initialMode, defaultSchoolName, defaultNom, defaultEmail, defaultPlan, defaultCountry]);

  // Load config on mount or open
  useEffect(() => {
    if (isOpen) {
      // Check for ref in URL to show status/complaint
      const params = new URLSearchParams(window.location.search);
      const urlRef = params.get('ref');
      const action = params.get('action');

      if (urlRef) {
        setLoading(true);
        apiFetch(`/api/public/school-requests/${encodeURIComponent(urlRef)}/status`)
          .then(parseSafeJsonResponse)
          .then(data => {
            if (data && data.reference) {
              setViewingStatus(data);
              setCreatedRequest(data);
              setMode('creation');
              if (data.statut === 'rejected' && action === 'complaint') {
                setStep(3); // Reuse step 3 but with complaint UI
              } else {
                setStep(3);
              }
            }
          })
          .catch(() => {})
          .finally(() => setLoading(false));
      }

      apiFetch('/api/public/school-requests/config')
        .then(parseSafeJsonResponse)
        .then(data => {
          if (data && data.support_contacts) {
            setConfig(data);
            if (Array.isArray(data.plans) && data.plans.length > 0) {
              setForm(prev => {
                const candidate = String(prev.plan_souhaite || defaultPlan || '').toLowerCase().trim();
                const matched =
                  data.plans.find((p: any) => String(p.id).toLowerCase() === candidate || (p.name || '').toLowerCase().trim() === candidate) ||
                  data.plans.find((p: any) => (p.name || '').toLowerCase().includes(candidate) && candidate.length > 0) ||
                  data.plans.find((p: any) => p.is_recommended) ||
                  data.plans[0];
                return matched ? { ...prev, plan_souhaite: matched.name } : prev;
              });
            }
            if (data.payment_methods && data.payment_methods.length > 0) {
              setSelectedMethodId(data.payment_methods[0].id);
            }
          }
        })
        .catch(err => console.warn('Could not load public school request config:', err));
    }
  }, [isOpen]);

  const handleSubmitComplaint = async () => {
    if (!complaintText.trim() || complaintText.length < 10) {
      return toast.error("Veuillez saisir au moins 10 caractères.");
    }
    setSubmittingComplaint(true);
    try {
      const res = await apiFetch(`/api/public/school-requests/${encodeURIComponent(createdRequest.reference)}/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: complaintText })
      });
      const data = await parseSafeJsonResponse(res);
      if (res.ok && data?.success !== false) {
        toast.success("Votre réclamation a été transmise.");
        setComplaintText('');
        setStep(3);
        setViewingStatus(prev => ({ ...prev, has_complaint: true }));
      } else {
        toast.error(data?.error || "Erreur lors de l'envoi");
      }
    } catch (e) {
      toast.error("Erreur de connexion");
    } finally {
      setSubmittingComplaint(false);
    }
  };

  if (!isOpen) return null;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    toast.success(`${label} copié dans le presse-papier !`);
    setTimeout(() => setCopied(null), 2500);
  };

  // Get active price based exclusively on Super Admin configured plans
  const getSelectedPlanDetails = () => {
    const candidate = String(form.plan_souhaite || '').toLowerCase().trim();
    const matched =
      config.plans.find((x: any) => String(x.id).toLowerCase() === candidate || (x.name || '').toLowerCase().trim() === candidate) ||
      config.plans.find((x: any) => candidate && ((x.name || '').toLowerCase().includes(candidate) || candidate.includes((x.name || '').toLowerCase()))) ||
      config.plans.find((x: any) => x.is_recommended) ||
      config.plans[0];
    if (matched) return matched;
    return { name: form.plan_souhaite || 'Chargement des offres...', price: 0, period: 'mois' };
  };

  const selectedPlanDetails = getSelectedPlanDetails();
  const selectedPaymentMethod = config.payment_methods.find(m => m.id === selectedMethodId) || config.payment_methods[0];

  const isValidEmailAddress = (raw: string): boolean => {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean.length < 5 || clean.length > 254 || clean.includes('..')) return false;
    const regex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
    if (!regex.test(clean)) return false;
    const domain = clean.split('@')[1] || '';
    const tld = domain.split('.').pop() || '';
    return /^[a-z]{2,24}$/i.test(tld);
  };

  // Submit Step 1: Create request
  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setSubmitFeedback(null);

    const schoolName = form.nom_ecole.trim();
    const requesterName = form.demandeur_nom.trim();
    const requesterEmail = form.demandeur_email.trim().toLowerCase();
    const schoolEmail = form.email_ecole.trim().toLowerCase();
    const requesterPhone = form.demandeur_telephone.trim();
    const schoolPhone = form.telephone_ecole.trim();
    const whatsapp = form.sameAsPhone ? requesterPhone : (form.demandeur_whatsapp.trim() || requesterPhone);

    const failValidation = (msg: string, code = 'VALIDATION_ERROR') => {
      setSubmitFeedback({ code, message: msg });
      toast.error(msg);
    };

    if (schoolName.length < 3 || !/[a-zA-ZÀ-ÿ]/.test(schoolName)) {
      return failValidation("Veuillez saisir un nom d'établissement valide (minimum 3 caractères).");
    }
    if (requesterName.length < 2) {
      return failValidation("Veuillez saisir votre nom complet (minimum 2 caractères).");
    }
    if (!requesterEmail) {
      return failValidation("Veuillez saisir votre adresse email.");
    }
    if (!isValidEmailAddress(requesterEmail)) {
      return failValidation(`L'adresse email « ${requesterEmail} » n'est pas conforme. Veuillez saisir une adresse email valide (ex: nom@domaine.com).`, 'INVALID_EMAIL');
    }
    if (schoolEmail && !isValidEmailAddress(schoolEmail)) {
      return failValidation(`L'adresse email de l'école « ${schoolEmail} » n'est pas conforme. Veuillez saisir une adresse email valide.`, 'INVALID_SCHOOL_EMAIL');
    }
    if (!requesterPhone || requesterPhone.replace(/\D/g, '').length < 8) {
      return failValidation("Veuillez renseigner un numéro de téléphone valide (au moins 8 chiffres).");
    }
    if (schoolPhone && schoolPhone.replace(/\D/g, '').length < 8) {
      return failValidation("Le numéro de téléphone de l'école doit contenir au moins 8 chiffres.");
    }
    if (!form.sameAsPhone && whatsapp && whatsapp.replace(/\D/g, '').length < 8) {
      return failValidation("Le numéro WhatsApp saisi doit contenir au moins 8 chiffres.");
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/public/school-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          nom_ecole: schoolName,
          demandeur_nom: requesterName,
          demandeur_email: requesterEmail,
          email_ecole: schoolEmail,
          demandeur_telephone: requesterPhone,
          telephone_ecole: schoolPhone,
          demandeur_whatsapp: whatsapp,
          montant_estime: selectedPlanDetails.price
        })
      });

      const data = await parseSafeJsonResponse(res);
      if (!res.ok || !data?.success) {
        const errMessage = data?.error || "Échec de l'envoi de la demande";
        setSubmitFeedback({
          code: data?.code,
          message: errMessage,
          reference: data?.reference
        });
        toast.error(errMessage);
        return;
      }

      setSubmitFeedback(null);
      setCreatedRequest({ ...data.request, emailStatus: data.emailStatus });
      setPaymentPhone(requesterPhone);
      const sentTargets = Array.isArray(data?.emailStatus?.recipients) ? data.emailStatus.recipients : [];
      if (data?.emailStatus?.sent && sentTargets.length > 0) {
        toast.success(`Demande enregistrée ! Confirmation envoyée par email à : ${sentTargets.join(', ')}`);
      } else {
        toast.success("Demande enregistrée ! Procédez au paiement Mobile Money.");
      }
      setStep(2);
    } catch (err: any) {
      const errMessage = err?.message || "Erreur de connexion";
      setSubmitFeedback({ message: errMessage });
      toast.error(errMessage);
    } finally {
      setLoading(false);
    }
  };

  // Submit Step 2: Confirm Mobile Money Payment
  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdRequest) return;

    setSubmittingPayment(true);
    try {
      const res = await apiFetch(`/api/public/school-requests/${encodeURIComponent(createdRequest.reference)}/confirm-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_method: selectedPaymentMethod?.name || 'Mobile Money',
          payment_phone: paymentPhone || form.demandeur_telephone,
          payment_reference: paymentRef.trim() || `MOMO-${Date.now().toString(36).toUpperCase()}`
        })
      });

      const data = await parseSafeJsonResponse(res);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Échec de la validation du paiement");
      }

      toast.success("Paiement signalé avec succès !");
      setStep(3);
    } catch (err: any) {
      toast.error(err?.message || "Erreur de validation");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // WhatsApp quick contact URL with pre-filled message
  const getWhatsAppLink = (reference: string) => {
    const rawNumber = config.support_contacts.whatsapp.replace(/[^0-9]/g, '');
    const message = encodeURIComponent(
      `Bonjour l'équipe ${config.app_name}, je vous contacte concernant ma demande de création de compte école pour « ${form.nom_ecole} » (Référence : ${reference}). Pouvez-vous vérifier mon dossier ? Merci !`
    );
    return `https://wa.me/${rawNumber}?text=${message}`;
  };

  const handleTrackRequest = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!trackingRef.trim()) return toast.error("Veuillez saisir votre référence.");

    setLoading(true);
    try {
      const res = await apiFetch(`/api/public/school-requests/${encodeURIComponent(trackingRef.trim())}/status`);
      const data = await parseSafeJsonResponse(res);
      
      if (!res.ok || !data?.reference) {
        throw new Error(data?.error || "Référence introuvable.");
      }

      setViewingStatus(data);
      setCreatedRequest(data);
      // Removed setMode('creation') to keep context if desired, or let UI handle it
      
      // Smart routing based on status
      if (data.statut === 'payment_pending') {
        setStep(2);
        // Sync form with data for step 2 usage
        setForm(prev => ({
          ...prev,
          nom_ecole: data.nom_ecole || prev.nom_ecole,
          demandeur_telephone: data.demandeur_telephone || prev.demandeur_telephone,
          plan_souhaite: data.plan_souhaite || prev.plan_souhaite
        }));
      } else {
        setStep(3);
      }
      
      toast.success("Dossier retrouvé avec succès.");
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de la recherche du dossier.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto font-sans">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-white my-8 overflow-hidden">
        
        {/* Header with Steps */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-b border-slate-800 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <School size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Adhésion Officielle
                </span>
                <span className="text-xs text-slate-400">Étape {step} sur 3</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
                {mode === 'tracking' && "Suivre l'état de ma demande"}
                {mode === 'creation' && step === 1 && "Demande de création de compte école"}
                {mode === 'creation' && step === 2 && "Paiement Mobile Money"}
                {mode === 'creation' && step === 3 && "État de votre demande"}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Step Indicator Progress Bar */}
        {mode === 'creation' && (
          <div className="w-full bg-slate-800 h-1.5 flex">
            <div className={`h-full bg-emerald-500 transition-all duration-300 ${step === 1 ? 'w-1/3' : step === 2 ? 'w-2/3' : 'w-full'}`} />
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 sm:p-8 max-h-[75vh] overflow-y-auto space-y-6">

          {/* ============================================================== */}
          {/* TRACKING MODE UI */}
          {/* ============================================================== */}
          {mode === 'tracking' && step === 1 && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 border border-indigo-500/20">
                  <Search size={32} />
                </div>
                <h3 className="text-lg font-bold">Consulter l'évolution de votre dossier</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Saisissez la référence unique de demande que vous avez reçue par email ou lors de votre inscription.
                </p>
              </div>

              <form onSubmit={handleTrackRequest} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-widest">Référence de demande</label>
                  <input
                    type="text"
                    required
                    value={trackingRef}
                    onChange={(e) => setTrackingRef(e.target.value.toUpperCase())}
                    placeholder={`ex: DEM-${new Date().getFullYear()}-ABCDE`}
                    className="w-full px-5 py-3 bg-slate-800 border border-slate-700 rounded-2xl text-base font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl shadow-xl shadow-indigo-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <span className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <span>Rechercher mon dossier</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>

                <div className="text-center pt-4">
                  <button
                    type="button"
                    onClick={() => setMode('creation')}
                    className="text-xs font-bold text-slate-400 hover:text-white underline underline-offset-4"
                  >
                    Nouvelle demande d'adhésion
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 1: INFORMATIONS DE L'ÉCOLE ET DU DEMANDEUR */}
          {/* ============================================================== */}
          {mode === 'creation' && step === 1 && (
            <form onSubmit={handleSubmitRequest} className="space-y-6">
              
              {/* Formule souhaitée banner */}
              <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Formule d'abonnement sélectionnée</p>
                    <p className="text-xs text-indigo-300">
                      {selectedPlanDetails.name} • {Number(selectedPlanDetails.price) === 0 ? 'Gratuit' : `${Number(selectedPlanDetails.price).toLocaleString('fr-FR')} ${config.currency || 'FCFA'} / ${selectedPlanDetails.period || 'mois'}`}
                    </p>
                  </div>
                </div>
                <select
                  value={selectedPlanDetails.name || form.plan_souhaite}
                  onChange={(e) => setForm({ ...form, plan_souhaite: e.target.value })}
                  className="px-3 py-1.5 bg-slate-900 border border-indigo-500/40 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-400 font-semibold"
                >
                  {config.plans.length > 0 ? (
                    config.plans.map((plan: any) => (
                      <option key={plan.id} value={plan.name}>
                        {plan.name} ({Number(plan.price) === 0 ? `Gratuit / ${plan.period || 'essai'}` : `${Number(plan.price).toLocaleString('fr-FR')} ${config.currency || 'FCFA'} / ${plan.period || 'mois'}`})
                      </option>
                    ))
                  ) : (
                    <option value="">Chargement des formules...</option>
                  )}
                </select>
              </div>

              {/* Section 1: Informations de l'école */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <School size={15} className="text-indigo-400" />
                  <span>1. Informations sur l'Établissement Scolaire</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      Nom complet de l'école <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.nom_ecole}
                      onChange={(e) => setForm({ ...form, nom_ecole: e.target.value })}
                      placeholder="ex: Complexe Scolaire Saint-Joseph, Groupe Scolaire ..."
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Type d'enseignement</label>
                    <select
                      value={form.type_etablissement}
                      onChange={(e) => setForm({ ...form, type_etablissement: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option>Maternelle & Primaire & Secondaire</option>
                      <option>Collège & Lycée Général</option>
                      <option>Lycée Technique & Professionnel</option>
                      <option>Enseignement Supérieur / Université</option>
                      <option>Primaire uniquement</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Pays de situation</label>
                    <select
                      value={form.pays}
                      onChange={(e) => setForm({ ...form, pays: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {EDUCATION_SYSTEMS.map((sys) => (
                        <option key={sys.code} value={sys.country}>
                          {sys.flagEmoji} {sys.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const matchedSystem = resolveEducationSystem(form.pays);
                    return (
                      <div className="sm:col-span-2 rounded-2xl bg-indigo-500/10 border border-indigo-400/25 p-3.5 flex items-start gap-3">
                        <span className="text-2xl leading-none shrink-0 mt-0.5">{matchedSystem.flagEmoji}</span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <p className="text-xs font-black text-white">{matchedSystem.systemName}</p>
                            <span className="text-[10px] font-bold text-indigo-300">• {matchedSystem.ministry}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            Votre compte s'adaptera automatiquement : <strong className="text-white">{matchedSystem.periodLabels.join(' · ')}</strong>
                            {' | '}Notation <strong className="text-white">/{matchedSystem.gradingScale}</strong> (seuil {matchedSystem.passingScore})
                            {' | '}Devise <strong className="text-white">{matchedSystem.currency}</strong>
                            {' | '}Fuseau <strong className="text-white">{matchedSystem.timezone}</strong>
                          </p>
                          <p className="text-[10px] text-indigo-200/80">
                            Examens officiels : {matchedSystem.exams.join(', ')} · Langue par défaut : {matchedSystem.defaultLanguage === 'en' ? 'English' : 'Français'}
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Ville / Commune</label>
                    <input
                      type="text"
                      value={form.ville}
                      onChange={(e) => setForm({ ...form, ville: e.target.value })}
                      placeholder={`ex: ${resolveEducationSystem(form.pays).sampleCity}...`}
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Quartier / Adresse physique</label>
                    <input
                      type="text"
                      value={form.adresse}
                      onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                      placeholder="ex: Quartier central, Rue 125..."
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Téléphone officiel de l'école</label>
                    <input
                      type="text"
                      value={form.telephone_ecole}
                      onChange={(e) => setForm({ ...form, telephone_ecole: e.target.value })}
                      placeholder={`(${resolveEducationSystem(form.pays).phonePrefix}) 00 00 00 00`}
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Email officiel de l'école (optionnel)</label>
                    <input
                      type="email"
                      value={form.email_ecole}
                      onChange={(e) => setForm({ ...form, email_ecole: e.target.value })}
                      placeholder="contact@ecole.com"
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <p className="text-[10px] text-emerald-300/90">
                      Si renseigné, cet email recevra aussi la confirmation, les notifications et les accès du compte.
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 2: Informations du demandeur */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <User size={15} className="text-emerald-400" />
                  <span>2. Informations Personnelles du Demandeur</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      Nom et prénom(s) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.demandeur_nom}
                      onChange={(e) => setForm({ ...form, demandeur_nom: e.target.value })}
                      placeholder="ex: Dr. Mensah Koffi"
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Fonction / Titre</label>
                    <select
                      value={form.demandeur_fonction}
                      onChange={(e) => setForm({ ...form, demandeur_fonction: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option>Fondateur / Promoteur</option>
                      <option>Directeur Général</option>
                      <option>Directeur des Études / Censeur</option>
                      <option>Administrateur Délégué</option>
                      <option>Secrétaire Général</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      Adresse Email personnelle <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={form.demandeur_email}
                      onChange={(e) => setForm({ ...form, demandeur_email: e.target.value })}
                      placeholder="votre.email@gmail.com"
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <p className="text-[10px] text-slate-400">
                      Vos confirmations, avertissements et identifiants sécurisés (mot de passe unique auto-généré) seront transmis à cette adresse ainsi qu'à l'email de l'école s'il est renseigné.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      Numéro Téléphone direct <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.demandeur_telephone}
                      onChange={(e) => setForm({ ...form, demandeur_telephone: e.target.value })}
                      placeholder="(+229) 01 61 00 00"
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.sameAsPhone}
                        onChange={(e) => setForm({ ...form, sameAsPhone: e.target.checked })}
                        className="rounded border-slate-700 text-emerald-500 focus:ring-emerald-500"
                      />
                      <span>Mon numéro WhatsApp est identique à mon numéro de téléphone</span>
                    </label>

                    {!form.sameAsPhone && (
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-300">Numéro WhatsApp spécifique</label>
                        <input
                          type="text"
                          value={form.demandeur_whatsapp}
                          onChange={(e) => setForm({ ...form, demandeur_whatsapp: e.target.value })}
                          placeholder="+229 01 61 00 00"
                          className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Notes ou besoins spécifiques (optionnel)</label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Précisez ici toute information utile (effectif estimé d'élèves, filières particulières, etc.)..."
                      className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Auto Password Security Notice */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5 text-[11px] text-emerald-200">
                <ShieldCheck size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Aucun mot de passe n'est requis lors de la demande : à la validation, le système génère automatiquement un mot de passe unique et ultra-sécurisé envoyé par email.
                </span>
              </div>

              {submitFeedback && (
                <div
                  role="alert"
                  className={`p-4 rounded-2xl border flex flex-col gap-3 text-xs ${
                    submitFeedback.code === 'REQUEST_ALREADY_PENDING'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-100'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      size={18}
                      className={`shrink-0 mt-0.5 ${
                        submitFeedback.code === 'REQUEST_ALREADY_PENDING' ? 'text-amber-400' : 'text-rose-400'
                      }`}
                    />
                    <p className="font-semibold leading-relaxed">{submitFeedback.message}</p>
                  </div>

                  {submitFeedback.code === 'REQUEST_ALREADY_PENDING' && submitFeedback.reference && (
                    <div className="flex flex-wrap gap-2 pl-7">
                      <button
                        type="button"
                        onClick={() => {
                          setTrackingRef(submitFeedback.reference!);
                          setMode('tracking');
                          setSubmitFeedback(null);
                          setLoading(true);
                          apiFetch(`/api/public/school-requests/${encodeURIComponent(submitFeedback.reference!)}/status`)
                            .then(parseSafeJsonResponse)
                            .then(statusData => {
                              if (statusData?.reference) {
                                setViewingStatus(statusData);
                                setCreatedRequest(statusData);
                                setStep(statusData.statut === 'payment_pending' ? 2 : 3);
                              }
                            })
                            .catch(() => {})
                            .finally(() => setLoading(false));
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors cursor-pointer"
                      >
                        <Search size={14} />
                        <span>Suivre mon dossier ({submitFeedback.reference})</span>
                      </button>
                    </div>
                  )}

                  {submitFeedback.code === 'ACCOUNT_ALREADY_EXISTS' && (
                    <div className="flex flex-wrap gap-2 pl-7">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          window.location.href = '/login';
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold transition-colors cursor-pointer"
                      >
                        <span>Aller à la page de connexion</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <span>Envoyer la demande & Payer</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ============================================================== */}
          {/* STEP 2: PAIEMENT MOBILE MONEY (CONFIGURÉ PAR LE SUPER ADMIN) */}
          {/* ============================================================== */}
          {(mode === 'creation' || mode === 'tracking') && step === 2 && createdRequest && (
            <div className="space-y-6">
              
              {/* Request Success Banner */}
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-300">
                    Demande enregistrée avec succès ! (Réf : <span className="font-mono">{createdRequest.reference}</span>)
                  </p>
                  <p className="text-slate-300 mt-1">
                    Un email de confirmation a été transmis à{' '}
                    <strong className="text-white">
                      {[createdRequest.demandeur_email, createdRequest.email_ecole].filter(Boolean).join(' et ')}
                    </strong>.
                    Pour valider l'initialisation de <strong className="text-white">{form.nom_ecole}</strong>, effectuez votre règlement Mobile Money ci-dessous.
                  </p>
                </div>
              </div>

              {/* Amount to Pay */}
              <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">Montant d'adhésion</span>
                  <h3 className="text-2xl font-black text-white mt-0.5">
                    {Number(selectedPlanDetails.price) === 0 ? `Gratuit (0 ${config.currency || 'FCFA'})` : `${Number(selectedPlanDetails.price).toLocaleString('fr-FR')} ${config.currency || 'FCFA'} / ${selectedPlanDetails.period || 'mois'}`}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Formule {selectedPlanDetails.name}</p>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700">
                  <Clock size={15} className="text-indigo-400" />
                  <span>Validation sous {config.support_contacts.delai_max}</span>
                </div>
              </div>

              {/* Payment Methods Selection */}
              <div className="space-y-3">
                <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <Smartphone size={16} className="text-indigo-400" />
                  <span>Choisissez votre moyen Mobile Money :</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {config.payment_methods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setSelectedMethodId(method.id)}
                      className={`p-4 rounded-2xl text-left border transition-all cursor-pointer flex items-start gap-3 ${
                        selectedMethodId === method.id
                          ? 'bg-indigo-600/15 border-indigo-500 shadow-md shadow-indigo-600/10'
                          : 'bg-slate-800/40 border-slate-700/70 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        selectedMethodId === method.id ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-300'
                      }`}>
                        {method.type === 'mobile_money' ? <Smartphone size={16} /> : <CreditCard size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">{method.name}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{method.number || method.provider}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Method Details & Instructions */}
              {selectedPaymentMethod && (
                <div className="p-5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white">{selectedPaymentMethod.name}</h4>
                      <p className="text-xs text-indigo-300">Bénéficiaire : {selectedPaymentMethod.owner || config.app_name}</p>
                    </div>
                    {selectedPaymentMethod.url && (
                      <a
                        href={selectedPaymentMethod.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                      >
                        <span>Payer en ligne</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>

                  {/* Merchant Number with Copy */}
                  {selectedPaymentMethod.number && (
                    <div className="p-3.5 bg-slate-900/90 rounded-xl border border-slate-700 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-bold">Numéro Marchand / Réception</p>
                        <p className="text-sm sm:text-base font-black font-mono text-emerald-400 tracking-wide mt-0.5">
                          {selectedPaymentMethod.number}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedPaymentMethod.number, 'Numéro de paiement')}
                        className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded-lg transition-colors shrink-0"
                      >
                        {copied === 'Numéro de paiement' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                        <span>{copied === 'Numéro de paiement' ? 'Copié' : 'Copier'}</span>
                      </button>
                    </div>
                  )}

                  {/* USSD Code button if available */}
                  {selectedPaymentMethod.ussd && (
                    <div className="flex items-center justify-between p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs">
                      <div className="text-amber-300">
                        <span className="font-bold">Code USSD direct :</span>{' '}
                        <span className="font-mono font-bold text-white">
                          {selectedPaymentMethod.ussd.replace('MONTANT', String(selectedPlanDetails.price))}
                        </span>
                      </div>
                      <a
                        href={`tel:${encodeURIComponent(selectedPaymentMethod.ussd.replace('MONTANT', String(selectedPlanDetails.price)))}`}
                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-lg text-[11px] transition-colors shrink-0"
                      >
                        Composer
                      </a>
                    </div>
                  )}

                  <p className="text-xs text-slate-300 leading-relaxed italic">
                    {selectedPaymentMethod.instructions || "Effectuez le transfert vers ce numéro avec la référence de votre dossier en description."}
                  </p>
                </div>
              )}

              {/* Confirmation Form */}
              <form onSubmit={handleConfirmPayment} className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-400" />
                  <span>Confirmation de votre versement</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Numéro de téléphone payeur</label>
                    <input
                      type="text"
                      required
                      value={paymentPhone}
                      onChange={(e) => setPaymentPhone(e.target.value)}
                      placeholder="Numéro utilisé pour le paiement"
                      className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">ID / Référence de transaction (SMS reçu)</label>
                    <input
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="ex: TxId 12458902 ou MOMO-..."
                      className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-bold text-slate-400 hover:text-white"
                  >
                    ← Modifier ma demande
                  </button>

                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {submittingPayment ? (
                      <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        <span>J'ai effectué le paiement</span>
                        <Check size={16} />
                      </>
                    )}
                  </button>
                </div>
              </form>

            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: MESSAGE D'ATTENTE 24H AVEC CONTACTS DE L'ÉQUIPE */}
          {/* ============================================================== */}
          {(mode === 'creation' || mode === 'tracking') && step === 3 && createdRequest && (
            <div className="space-y-6 py-4">
              
              {createdRequest.statut === 'rejected' ? (
                <div className="space-y-6">
                  <div className="w-20 h-20 mx-auto rounded-3xl bg-rose-500/20 border-2 border-rose-500/40 flex items-center justify-center text-rose-400">
                    <XCircle size={40} />
                  </div>

                  <div className="text-center space-y-2">
                    <span className="text-xs font-black uppercase tracking-widest text-rose-400 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/30">
                      Demande Rejetée
                    </span>
                    <h3 className="text-xl font-black text-white">Dossier classé sans suite</h3>
                    <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
                      Votre demande pour <strong className="text-white">{createdRequest.nom_ecole}</strong> a été rejetée.
                    </p>
                    {createdRequest.motif_rejet && (
                      <div className="mt-3 p-4 bg-rose-950/40 border border-rose-500/30 rounded-2xl text-xs text-rose-200 italic">
                        " {createdRequest.motif_rejet} "
                      </div>
                    )}
                  </div>

                  {/* Complaint Form */}
                  <div className="p-6 bg-slate-800/80 border border-slate-700 rounded-3xl space-y-4">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <LifeBuoy size={18} className="text-indigo-400" />
                      <span>Faire une réclamation</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">Si vous avez déjà payé ou s'il s'agit d'une erreur, expliquez votre situation ci-dessous :</p>
                    
                    <textarea
                      rows={3}
                      value={complaintText}
                      onChange={(e) => setComplaintText(e.target.value)}
                      placeholder="Saisissez votre message ici..."
                      className="w-full p-4 bg-slate-900 border border-slate-700 rounded-2xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    <button
                      onClick={handleSubmitComplaint}
                      disabled={submittingComplaint}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                      {submittingComplaint ? <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> : <Send size={14} />}
                      <span>Envoyer la réclamation</span>
                    </button>
                  </div>
                </div>
              ) : createdRequest.statut === 'approved' ? (
                <div className="space-y-6">
                  <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-500/20 border-2 border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20">
                    <CheckCircle2 size={40} />
                  </div>

                  <div className="text-center space-y-2">
                    <span className="text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30">
                      Demande Validée
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">
                      Votre établissement est prêt !
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                      Félicitations ! L'adhésion de <strong className="text-white">{createdRequest.nom_ecole}</strong> a été validée. Un email contenant vos accès sécurisés et uniques a été envoyé à{' '}
                      <strong className="text-emerald-400">
                        {[createdRequest.demandeur_email, createdRequest.email_ecole].filter(Boolean).join(' et ')}
                      </strong>.
                    </p>
                  </div>

                  <div className="p-5 bg-emerald-500/10 border border-emerald-500/20 rounded-3xl flex flex-col items-center gap-3">
                    <p className="text-xs text-emerald-300 font-bold text-center">Vous pouvez maintenant vous connecter à votre portail école.</p>
                    <button
                      onClick={() => {
                        onClose();
                        window.location.href = '/login';
                      }}
                      className="inline-flex items-center gap-2 px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm rounded-2xl shadow-lg transition-all"
                    >
                      <span>Se connecter</span>
                      <ArrowRight size={18} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-6">
                  <div className="w-20 h-20 mx-auto rounded-3xl bg-indigo-500/20 border-2 border-indigo-500/40 flex items-center justify-center text-indigo-400 shadow-xl shadow-indigo-500/20 animate-pulse">
                    <Clock size={40} />
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-black uppercase tracking-widest text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-full border border-indigo-500/30">
                      {createdRequest.statut === 'payment_confirmed' ? 'Paiement en vérification' : 'Dossier en cours de traitement'}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">
                      {createdRequest.statut === 'payment_confirmed' ? 'Paiement signalé !' : 'Demande en cours...'}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                      {createdRequest.statut === 'payment_confirmed' 
                        ? `Nous vérifions la réception de votre versement pour ${createdRequest.nom_ecole}.`
                        : 'Nos équipes procèdent aux vérifications de votre dossier.'}
                      <br/>
                      Activation prévue <strong className="text-indigo-400">dans les 24 heures</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Reference Card */}
              <div className="p-4 bg-slate-800/80 border border-slate-700 rounded-2xl max-w-md mx-auto flex items-center justify-between gap-3 text-left">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Référence dossier</p>
                  <p className="text-base font-mono font-bold text-indigo-400 mt-0.5">{createdRequest.reference}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(createdRequest.reference, 'Référence')}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-xs font-bold text-white rounded-xl transition-colors shrink-0"
                >
                  {copied === 'Référence' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>Copier</span>
                </button>
              </div>

              {/* Support Contacts Section */}
              <div className="p-6 bg-gradient-to-b from-indigo-950/40 to-slate-900 border border-indigo-500/30 rounded-3xl text-left space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <HelpCircle size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Besoin d'aide ?</h4>
                    <p className="text-xs text-slate-400">Contactez l'assistance MégafixaEduc Pro :</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <a
                    href={getWhatsAppLink(createdRequest.reference)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
                  >
                    <MessageSquare size={18} className="text-emerald-400" />
                    <span className="text-[10px] font-black text-white">WhatsApp</span>
                  </a>

                  <a
                    href={`tel:${config.support_contacts.phone.replace(/[^0-9+]/g, '')}`}
                    className="p-3 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all"
                  >
                    <Phone size={18} className="text-indigo-400" />
                    <span className="text-[10px] font-black text-white">Appel</span>
                  </a>

                  <a
                    href={`mailto:${config.support_contacts.email}?subject=Demande%20${createdRequest.reference}`}
                    className="p-3 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all"
                  >
                    <Mail size={18} className="text-slate-400" />
                    <span className="text-[10px] font-black text-white">Email</span>
                  </a>
                </div>
              </div>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-8 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
                >
                  Fermer
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
