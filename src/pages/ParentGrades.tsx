import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FolderOpen,
  GraduationCap,
  Printer,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trophy,
  AlertCircle,
  Lock,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import {
  downloadOfficialBulletinPdf,
  generateOfficialBulletinPreviewBlobUrl,
  getAppreciation,
  StudentTrimesterResult
} from '../utils/officialBulletinPdf';
import { downloadReceiptPDF } from '../utils/receipt';
import { generateHonorRollCertificatesPdf, HonorStudentEntry } from '../utils/honorRollPdf';
import { formatAverage } from '../utils/gradeAppreciations';

type TabKey = 'grades' | 'exams' | 'dossier' | 'payments';

const normalizeTab = (raw: string | null): TabKey => {
  if (raw === 'exams' || raw === 'dossier' || raw === 'payments' || raw === 'grades') return raw;
  return 'grades';
};

const isPaidStatus = (status: any): boolean => {
  const st = String(status || '').toLowerCase();
  return !st || st === 'terminé' || st === 'termine' || st === 'completed' || st === 'validé' || st === 'valide' || st === 'payé' || st === 'paye';
};

const DOC_LABELS: Record<string, string> = {
  certificat_scolarite: 'Certificat de scolarité',
  fiche_inscription: "Fiche d'inscription",
  bulletin_notes: 'Bulletin de notes',
  autorisation_absence: "Autorisation d'absence"
};

export default function ParentGrades() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<TabKey>(() => normalizeTab(searchParams.get('tab')));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedEleveId, setSelectedEleveId] = useState<number | null>(null);
  const [selectedTrimester, setSelectedTrimester] = useState<number>(1);
  const [selectedEval, setSelectedEval] = useState<string>('');
  const [downloadingBulletin, setDownloadingBulletin] = useState(false);
  const [previewingBulletin, setPreviewingBulletin] = useState(false);
  const [bulletinPreviewUrl, setBulletinPreviewUrl] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<number | null>(null);
  const [requestingDoc, setRequestingDoc] = useState<string | null>(null);
  const [docMotif, setDocMotif] = useState('');

  // Online Payment Modal State
  const [paymentModalMethod, setPaymentModalMethod] = useState<any | null>(null);
  const [paymentType, setPaymentType] = useState<string>('Scolarité');
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [payerPhone, setPayerPhone] = useState<string>('');
  const [momoRef, setMomoRef] = useState<string>('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [kkiaPending, setKkiaPending] = useState<any | null>(null);
  const [kkiaTxRef, setKkiaTxRef] = useState<string>('');
  const [momoResult, setMomoResult] = useState<any | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab');
    setActiveTab(normalizeTab(t));
  }, [searchParams, location.pathname]);

  useEffect(() => {
    return () => {
      if (bulletinPreviewUrl) {
        URL.revokeObjectURL(bulletinPreviewUrl);
      }
    };
  }, [bulletinPreviewUrl]);

  const changeTab = (tab: TabKey) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const fetchChildData = async (eleveId?: number | null) => {
    setLoading(true);
    try {
      const url = eleveId ? `/api/parent/child-data?eleveId=${eleveId}` : '/api/parent/child-data';
      const res = await apiFetch(url);
      if (res.status === 404) {
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur de chargement');
      setData(json);
      if (json.student?.id) setSelectedEleveId(Number(json.student.id));

      // Default to latest trimester with data
      const m = json.metrics;
      if (m) {
        if (m.t3HasData) setSelectedTrimester(3);
        else if (m.t2HasData) setSelectedTrimester(2);
        else setSelectedTrimester(1);

        if (json.isPrimary && m.primaryEvals) {
          const keys = Object.keys(m.primaryEvals);
          if (keys.length > 0 && !selectedEval) setSelectedEval(keys[keys.length - 1]);
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Impossible de charger les données de l\'élève');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChildData(selectedEleveId);
    if (searchParams.get('payment_status') === 'success') {
      toast.success('Votre paiement en ligne a été initié avec succès !');
    }
  }, []);

  const student = data?.student;
  const children = data?.children || [];
  const isPrimary = Boolean(data?.isPrimary);
  const gradingScale = Number(data?.gradingScale || 20);
  const passingScore = Number(data?.passingScore || 10);
  const schoolInfo = data?.schoolInfo || {};
  const bulletinPayload = data?.bulletinPayload || {};
  const metrics = data?.metrics || {};
  const dossier = data?.dossier || {};
  const paymentSummary = data?.paymentSummary || {};
  const payments: any[] = data?.payments || [];
  const paymentMethods: any[] = data?.paymentMethods || [];

  const primaryEvalKeys = useMemo(() => {
    return Object.keys(metrics?.primaryEvals || {});
  }, [metrics]);

  const activeTrimesterMetrics = useMemo(() => {
    if (isPrimary && selectedEval && metrics?.primaryEvals?.[selectedEval]) {
      return metrics.primaryEvals[selectedEval];
    }
    if (metrics?.trimesters?.[selectedTrimester]) {
      return metrics.trimesters[selectedTrimester];
    }
    return null;
  }, [isPrimary, selectedEval, selectedTrimester, metrics]);

  const isPublishedForCurrentSelection = useMemo(() => {
    const pubs: any[] = data?.publications || [];
    if (pubs.length === 0) return Boolean(activeTrimesterMetrics?.hasData);
    if (isPrimary && selectedEval) {
      return pubs.some(p => p.type_periode === 'evaluation' && p.periode_valeur === selectedEval && Number(p.est_publie) === 1);
    }
    return pubs.some(p => p.type_periode === 'trimestre' && String(p.periode_valeur) === String(selectedTrimester) && Number(p.est_publie) === 1);
  }, [data?.publications, isPrimary, selectedEval, selectedTrimester, activeTrimesterMetrics]);

  // Dynamic online payment methods strictly from school config
  const fedaMethod = paymentMethods.find(m => String(m.provider || '').toLowerCase() === 'fedapay');
  const kkiaMethod = paymentMethods.find(m => String(m.provider || '').toLowerCase() === 'kkiapay');
  const momoMethods = paymentMethods.filter(m => !['fedapay', 'kkiapay'].includes(String(m.provider || '').toLowerCase()));

  const effectiveBulletinMetrics = useMemo<StudentTrimesterResult>(() => {
    if (activeTrimesterMetrics) return activeTrimesterMetrics;
    const rawMatieres = Array.isArray(bulletinPayload?.classeDetails?.matieres)
      ? bulletinPayload.classeDetails.matieres
      : [];
    return {
      subjectsGrades: rawMatieres.map((m: any) => ({
        matiere_id: Number(m.matiere_id || m.id),
        matiere_nom: m.matiere_nom || m.nom || 'Matière',
        parent_id: m.parent_id || null,
        categorie: m.categorie || null,
        est_disciplinaire: m.est_disciplinaire,
        base_sur: m.base_sur || m.sur || gradingScale,
        sur: m.sur || m.base_sur || gradingScale,
        noteObtenue: null,
        notePerfectionnement: null,
        mi: null,
        d1: null,
        d2: null,
        moy: null,
        coef: Number(m.coefficient) > 0 ? Number(m.coefficient) : 1,
        moyCoef: null,
        appreciation: '-'
      })),
      globalMoy: 0,
      totalMoyCoef: 0,
      totalCoef: 0,
      hasData: false,
      rank: 0,
      effectif: Number(metrics?.effectif || bulletinPayload?.classeDetails?.effectif || 0),
      forteMoyenne: 0,
      faibleMoyenne: 0,
      moyenneClasse: 0,
      seuil: '-',
      seuilAtteint: '-',
      disciplineMoy: null
    };
  }, [activeTrimesterMetrics, bulletinPayload?.classeDetails, gradingScale, metrics?.effectif]);

  const buildBulletinParams = () => ({
    eleve: student,
    classeDetails: bulletinPayload.classeDetails || { nom: student.classe_nom, niveau: student.niveau, cycle: student.classe_cycle },
    schoolInfo,
    bulletinHeaderData: bulletinPayload.bulletinHeaderData || null,
    trimestre: selectedTrimester,
    evalType: isPrimary ? selectedEval || undefined : undefined,
    trimesterMetrics: effectiveBulletinMetrics,
    allTrimesters: metrics?.trimesters || undefined,
    mentions: bulletinPayload?.mentions || [],
    exclusions: bulletinPayload?.exclusions || [],
    selectedBulletinStamp: bulletinPayload?.selectedBulletinStamp || null,
    gradingScale,
    passingScore,
    appreciationRules: bulletinPayload?.appreciationRules || schoolInfo?.appreciation_rules || null
  });

  const handleClosePreviewModal = () => {
    if (bulletinPreviewUrl) {
      URL.revokeObjectURL(bulletinPreviewUrl);
    }
    setBulletinPreviewUrl(null);
  };

  const handlePreviewBulletin = async () => {
    if (!student) return;
    setPreviewingBulletin(true);
    try {
      const hasMissing = !effectiveBulletinMetrics.hasData ||
        (effectiveBulletinMetrics.subjectsGrades || []).some((sg: any) => !sg.hasChildren && (sg.moy === null || sg.moy === undefined));
      if (hasMissing) {
        toast('Aperçu généré avec des notes manquantes ou non encore importées.', { icon: 'ℹ️' });
      }
      if (bulletinPreviewUrl) {
        URL.revokeObjectURL(bulletinPreviewUrl);
      }
      const url = await generateOfficialBulletinPreviewBlobUrl(buildBulletinParams());
      setBulletinPreviewUrl(url);
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'aperçu du bulletin PDF");
    } finally {
      setPreviewingBulletin(false);
    }
  };

  const handleDownloadBulletin = async () => {
    if (!student) return;
    setDownloadingBulletin(true);
    try {
      await downloadOfficialBulletinPdf(buildBulletinParams());
      toast.success('Bulletin officiel téléchargé !');
    } catch (err: any) {
      toast.error(err.message || 'Erreur lors de la génération du bulletin PDF');
    } finally {
      setDownloadingBulletin(false);
    }
  };

  const handleDownloadReceipt = async (paymentId: number) => {
    setDownloadingReceiptId(paymentId);
    try {
      const res = await apiFetch(`/api/paiements/${paymentId}/receipt-download`, { method: 'POST' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Téléchargement impossible');
      await downloadReceiptPDF(payload.payment, payload.schoolInfo, undefined, {
        stampImage: payload.stampImage || null,
        downloadCount: payload.downloadCount
      });
      setData((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          payments: (prev.payments || []).map((p: any) =>
            Number(p.id) === Number(paymentId)
              ? { ...p, receipt_download_count: payload.downloadCount, last_receipt_download_at: payload.lastDownloadAt }
              : p
          )
        };
      });
      toast.success(`Reçu téléchargé (Téléchargement n° ${payload.downloadCount})`);
    } catch (err: any) {
      toast.error(err.message || 'Erreur lors du téléchargement du reçu');
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  const handleRequestDocument = async (docType: 'certificat_scolarite' | 'fiche_inscription') => {
    if (!student) return;
    setRequestingDoc(docType);
    try {
      const res = await apiFetch('/api/document-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_type: docType,
          eleve_id: student.id,
          motif: docMotif.trim() || `Demande parentale depuis le dossier de ${student.prenom} ${student.nom}`,
          document_data: { eleve_id: student.id }
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur lors de la demande');
      toast.success(`${DOC_LABELS[docType]} demandé avec succès !`);
      setDocMotif('');
      await fetchChildData(student.id);
    } catch (err: any) {
      toast.error(err.message || 'Impossible de soumettre la demande');
    } finally {
      setRequestingDoc(null);
    }
  };

  const handleHonorRollAction = (q: any, mode: 'download' | 'print') => {
    if (!student) return;
    const isUnlocked = Boolean(data?.honorRollDownloadUnlocked === true || Number(schoolInfo?.honor_roll_parent_unlocked || 0) === 1);
    if (!isUnlocked) {
      toast.error("Le téléchargement du tableau d'honneur est actuellement verrouillé par l'administration.");
      return;
    }
    const entry: HonorStudentEntry = {
      id: student.id,
      matricule: student.matricule || '',
      nom: student.nom || '',
      prenom: student.prenom || '',
      sexe: student.sexe || '',
      classe_nom: q.classeNom || student.classe_nom || '',
      niveau: q.niveau || student.niveau || '',
      isPrimaryCycle: isPrimary,
      rang: Number(q.rank || 1),
      effectif: Number(q.effectif || metrics?.effectif || 0),
      moyenne: Number(q.moyenne || 0),
      seuilLabel: q.seuilLabel || '',
      seuilAtteint: Boolean(q.seuilAtteint),
      mentionAuto: q.felicitations ? 'Félicitations' : "Tableau d'Honneur"
    };
    generateHonorRollCertificatesPdf(
      [entry],
      {
        schoolName: schoolInfo?.nom || 'Établissement Scolaire',
        schoolLogo: schoolInfo?.logo || null,
        schoolAddress: schoolInfo?.adresse || '',
        schoolPhone: schoolInfo?.telephone || '',
        schoolEmail: schoolInfo?.email || '',
        schoolMotto: schoolInfo?.slogan || '',
        republique: bulletinPayload?.bulletinHeaderData?.republique || bulletinPayload?.bulletinHeaderData?.nom_pays || '',
        ministere: bulletinPayload?.bulletinHeaderData?.ministere || bulletinPayload?.bulletinHeaderData?.ministere_tutelle || '',
        countryName: schoolInfo?.pays || '',
        showFlag: true,
        anneeScolaire: schoolInfo?.annee_active || data?.activeYear?.libelle || '',
        periodeLabel: q.periodeLabel || `Trimestre ${q.trimestre}`,
        scopeTitle: `Classe de ${entry.classe_nom}`,
        scopeCategory: 'classe',
        awardType: q.felicitations && q.tableauHonneur ? 'both' : q.felicitations ? 'felicitations' : 'tableau_honneur',
        signatoryTitle: bulletinPayload?.bulletinHeaderData?.titre_directeur || 'Le Directeur',
        signatoryName: bulletinPayload?.bulletinHeaderData?.nom_directeur || schoolInfo?.nom_directeur || schoolInfo?.nom_fondateur || '',
        stampDataUrl: bulletinPayload?.selectedBulletinStamp || null,
        gradingScale
      },
      mode
    );
  };

  const openPaymentModal = (method: any) => {
    setPaymentModalMethod(method);
    setKkiaPending(null);
    setKkiaTxRef('');
    setMomoResult(null);
    setMomoRef('');
    setPayerPhone(student?.tel_parent || '');
    const defaultAmt = Number(paymentSummary?.resteAPayer || student?.frais_scolarite || 0);
    setPaymentAmount(defaultAmt > 0 ? String(defaultAmt) : '');
    setPaymentType(Number(paymentSummary?.resteInscription || 0) > 0 ? 'Frais d\'inscription' : 'Scolarité');
  };

  const loadKkiaPayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).openKkiapayWidget) return resolve(true);
      const existing = document.querySelector('script[src="https://cdn.kkiapay.me/k.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(Boolean((window as any).openKkiapayWidget)));
        existing.addEventListener('error', () => resolve(false));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.kkiapay.me/k.js';
      script.async = true;
      script.onload = () => resolve(Boolean((window as any).openKkiapayWidget));
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubmitOnlinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !paymentModalMethod) return;
    const amt = Number(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('Veuillez saisir un montant valide.');
      return;
    }

    const provider = String(paymentModalMethod.provider || '').toLowerCase();
    const today = new Date().toISOString().split('T')[0];
    setSubmittingPayment(true);
    try {
      if (provider === 'fedapay') {
        const res = await apiFetch('/api/paiements/fedapay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eleve_id: student.id,
            type_paiement: paymentType,
            montant: amt,
            date_paiement: today,
            student_name: `${student.prenom} ${student.nom}`.trim()
          })
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Erreur FedaPay');
        if (json.url) {
          toast.success('Redirection vers la page sécurisée FedaPay...');
          window.location.href = json.url;
          return;
        }
        throw new Error('Lien de paiement FedaPay indisponible.');
      }

      if (provider === 'kkiapay') {
        const res = await apiFetch('/api/paiements/kkiapay/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eleve_id: student.id,
            type_paiement: paymentType,
            montant: amt,
            date_paiement: today,
            phone: payerPhone.trim()
          })
        });
        const init = await res.json();
        if (!res.ok) throw new Error(init.error || 'Erreur KKiaPay');
        setKkiaPending(init);

        if (init.publicKey) {
          const loaded = await loadKkiaPayScript();
          if (loaded && (window as any).openKkiapayWidget) {
            if (typeof (window as any).addSuccessListener === 'function') {
              (window as any).addSuccessListener(async (response: any) => {
                const txId = response?.transactionId || response?.id;
                if (txId) {
                  await verifyKkiaPayTx(init.paymentId, txId);
                }
              });
            }
            (window as any).openKkiapayWidget({
              amount: init.amount,
              position: 'center',
              key: init.publicKey,
              sandbox: Boolean(init.sandbox),
              phone: payerPhone.trim() || undefined,
              name: init.studentName
            });
            return;
          }
        }
        toast.success('Paiement KKiaPay initié. Utilisez le lien ou renseignez la référence reçue.');
        return;
      }

      // MoMo Pay / Other Mobile Money
      const res = await apiFetch('/api/paiements/momo/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eleve_id: student.id,
          provider,
          type_paiement: paymentType,
          montant: amt,
          date_paiement: today,
          phone: payerPhone.trim(),
          reference: momoRef.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erreur lors de la soumission');
      setMomoResult(json);
      toast.success('Demande de paiement enregistrée !');
      await fetchChildData(student.id);
    } catch (err: any) {
      toast.error(err.message || 'Erreur lors du paiement');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const verifyKkiaPayTx = async (paymentId: number, txId: string) => {
    setSubmittingPayment(true);
    try {
      const res = await apiFetch('/api/paiements/kkiapay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, transactionId: txId })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Vérification impossible');
      if (json.status === 'Terminé') {
        toast.success('Paiement KKiaPay confirmé !');
      } else {
        toast.success(json.message || 'Référence soumise pour validation.');
      }
      setPaymentModalMethod(null);
      setKkiaPending(null);
      await fetchChildData(student?.id);
    } catch (err: any) {
      toast.error(err.message || 'Erreur de vérification KKiaPay');
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
        <p className="text-sm font-semibold">Chargement du dossier de votre enfant...</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="max-w-lg mx-auto mt-10 bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-xs">
        <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Aucun élève rattaché</h2>
        <p className="text-xs text-slate-500 mt-2">
          Votre compte parent n'est pas encore associé à un élève inscrit. Si votre dossier vient d'être mis à jour, actualisez la page ou contactez le secrétariat.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fetchChildData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualiser
          </button>
          <Link
            to="/messagerie"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl"
          >
            Contacter le secrétariat
          </Link>
        </div>
      </div>
    );
  }

  const devise = student.devise || schoolInfo?.devise || 'FCFA';
  const honorList: any[] = dossier?.honorRollQualifications || metrics?.honorRollQualifications || [];
  const honorRollDownloadUnlocked = Boolean(data?.honorRollDownloadUnlocked === true || Number(schoolInfo?.honor_roll_parent_unlocked || 0) === 1);
  const docRequests: any[] = dossier?.documentRequests || [];
  const piecesAFournir: string[] = dossier?.piecesAFournir || [];
  const demandeInscription = dossier?.demandeInscription || null;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 rounded-3xl text-white p-6 md:p-7 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider font-bold text-emerald-300">
              Espace Famille • {schoolInfo?.annee_active || data?.activeYear?.libelle || 'Année en cours'}
            </p>
            <h1 className="text-2xl font-extrabold mt-1">
              {student.prenom} {student.nom}
            </h1>
            <p className="text-xs text-slate-200 mt-1">
              Classe : <strong>{student.classe_nom || '—'}</strong> • Matricule : <strong>{student.matricule || '—'}</strong> • Barème : <strong>/{gradingScale}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {children.length > 1 && (
              <select
                value={student.id}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedEleveId(id);
                  fetchChildData(id);
                }}
                className="px-3 py-2 rounded-xl bg-white/15 border border-white/20 text-white text-xs font-bold focus:outline-none"
              >
                {children.map((ch: any) => (
                  <option key={ch.id} value={ch.id} className="text-slate-900">
                    {ch.prenom} {ch.nom} ({ch.classe_nom || '—'})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => fetchChildData(student.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { key: 'grades' as TabKey, label: 'Notes & Bulletins', icon: ClipboardList },
            { key: 'exams' as TabKey, label: 'Examens Blancs', icon: BookOpen },
            { key: 'dossier' as TabKey, label: 'Dossier de mon enfant', icon: FolderOpen, count: honorList.length > 0 ? honorList.length : undefined },
            { key: 'payments' as TabKey, label: 'Scolarité & Paiements', icon: CreditCard }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => changeTab(tab.key)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count ? (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-amber-100 text-amber-800' : 'bg-amber-400 text-slate-950'}`}>
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: NOTES & BULLETINS */}
      {activeTab === 'grades' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTrimester(t)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    selectedTrimester === t
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t === 1 ? '1er Trimestre' : t === 2 ? '2ème Trimestre' : '3ème Trimestre'}
                </button>
              ))}
              {isPrimary && primaryEvalKeys.length > 0 && (
                <select
                  value={selectedEval}
                  onChange={(e) => setSelectedEval(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                >
                  <option value="">Synthèse trimestrielle</option>
                  {primaryEvalKeys.map(k => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewBulletin}
                disabled={previewingBulletin}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
              >
                <Eye className="w-4 h-4" />
                <span>{previewingBulletin ? 'Chargement...' : 'Aperçu du Bulletin (PDF)'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBulletin}
                disabled={downloadingBulletin}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloadingBulletin ? 'Génération...' : 'Télécharger le Bulletin (PDF)'}</span>
              </button>
            </div>
          </div>

          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Moyenne réelle</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {activeTrimesterMetrics?.hasData ? `${formatAverage(activeTrimesterMetrics.globalMoy)}/${gradingScale}` : '—'}
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                {activeTrimesterMetrics?.hasData ? getAppreciation(activeTrimesterMetrics.globalMoy, gradingScale, bulletinPayload?.appreciationRules || schoolInfo?.appreciation_rules) : 'Non disponible'}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">{isPrimary ? 'Seuil' : 'Rang'}</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {isPrimary
                  ? (activeTrimesterMetrics?.seuil || '—')
                  : (activeTrimesterMetrics?.rank ? `${activeTrimesterMetrics.rank === 1 ? '1er' : `${activeTrimesterMetrics.rank}ème`} / ${activeTrimesterMetrics.effectif || metrics?.effectif || '—'}` : '—')}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isPrimary
                  ? (activeTrimesterMetrics?.seuilAtteint === 'Oui' ? 'Seuil atteint' : activeTrimesterMetrics?.seuilAtteint === 'Non' ? 'Seuil non atteint' : '—')
                  : `Effectif : ${activeTrimesterMetrics?.effectif || metrics?.effectif || 0} élèves`}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Moy. Classe</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {activeTrimesterMetrics?.moyenneClasse ? `${formatAverage(activeTrimesterMetrics.moyenneClasse)}` : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Max : {activeTrimesterMetrics?.forteMoyenne ? formatAverage(activeTrimesterMetrics.forteMoyenne) : '—'} • Min : {activeTrimesterMetrics?.faibleMoyenne ? formatAverage(activeTrimesterMetrics.faibleMoyenne) : '—'}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Moy. Annuelle</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {metrics?.annualMoy > 0 ? `${formatAverage(metrics.annualMoy)}/${gradingScale}` : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {metrics?.annualRank > 0 ? `Rang annuel : ${metrics.annualRank === 1 ? '1er' : `${metrics.annualRank}ème`}` : 'Calculée sur les périodes'}
              </p>
            </div>
          </div>

          {!isPublishedForCurrentSelection && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Les résultats affichés reflètent les moyennes calculées par l'établissement. Certaines évaluations peuvent être encore en cours de publication officielle par le secrétariat.</span>
            </div>
          )}

          {/* Grades Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              {isPrimary ? (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="px-4 py-3 font-bold">Matière / Activité</th>
                      <th className="px-3 py-3 text-center font-bold">Note obtenue</th>
                      <th className="px-3 py-3 text-center font-bold">Perfectionnement</th>
                      <th className="px-3 py-3 text-center font-bold">Total /{gradingScale}</th>
                      <th className="px-3 py-3 text-center font-bold">Seuil</th>
                      <th className="px-3 py-3 text-center font-bold">Atteint</th>
                      <th className="px-4 py-3 text-center font-bold">Appréciation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(activeTrimesterMetrics?.subjectsGrades || []).filter((s: any, _idx: number, arr: any[]) => !s.hasChildren && !arr.some((o: any) => Number(o.parent_id) === Number(s.matiere_id))).map((sg: any) => (
                      <tr key={sg.matiere_id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-bold text-slate-900">{sg.matiere_nom}</td>
                        <td className="px-3 py-2.5 text-center">{sg.noteObtenue !== null && sg.noteObtenue !== undefined ? formatAverage(sg.noteObtenue) : '—'}</td>
                        <td className="px-3 py-2.5 text-center">{sg.notePerfectionnement !== null && sg.notePerfectionnement !== undefined ? formatAverage(sg.notePerfectionnement) : '—'}</td>
                        <td className="px-3 py-2.5 text-center font-extrabold text-slate-900">{sg.moy !== null && sg.moy !== undefined ? formatAverage(sg.moy) : '—'}</td>
                        <td className="px-3 py-2.5 text-center font-bold">{sg.seuil || '—'}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`font-bold ${sg.seuilAtteint === 'Oui' ? 'text-emerald-700' : sg.seuilAtteint === 'Non' ? 'text-rose-700' : 'text-slate-500'}`}>
                            {sg.seuilAtteint || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center font-medium">{sg.appreciation || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                  {activeTrimesterMetrics?.hasData && (
                    <tfoot className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                      <tr>
                        <td className="px-4 py-2.5" colSpan={3}>Total (somme des moyennes coefficiées) / Moyenne Générale</td>
                        <td className="px-3 py-2.5 text-center text-indigo-800">{formatAverage(activeTrimesterMetrics.totalMoyCoef || 0)}</td>
                        <td className="px-3 py-2.5 text-center">{activeTrimesterMetrics.seuil || '—'}</td>
                        <td className="px-3 py-2.5 text-center">{activeTrimesterMetrics.seuilAtteint || '—'}</td>
                        <td className="px-4 py-2.5 text-center text-emerald-800">Moy. {formatAverage(activeTrimesterMetrics.globalMoy || 0)}/{gradingScale}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="px-4 py-3 font-bold">Matière</th>
                      <th className="px-2 py-3 text-center font-bold">I1</th>
                      <th className="px-2 py-3 text-center font-bold">I2</th>
                      <th className="px-2 py-3 text-center font-bold">I3</th>
                      <th className="px-2 py-3 text-center font-bold">I4</th>
                      <th className="px-2 py-3 text-center font-bold">MI</th>
                      <th className="px-2 py-3 text-center font-bold">DEV 1</th>
                      <th className="px-2 py-3 text-center font-bold">DEV 2</th>
                      <th className="px-2 py-3 text-center font-bold">MOY.</th>
                      <th className="px-2 py-3 text-center font-bold">COEF.</th>
                      <th className="px-2 py-3 text-center font-bold">MOY. C.</th>
                      <th className="px-2 py-3 text-center font-bold text-emerald-300" title="Plus forte moyenne de la classe">+ FORTE</th>
                      <th className="px-2 py-3 text-center font-bold text-rose-300" title="Plus faible moyenne de la classe">+ FAIBLE</th>
                      <th className="px-2 py-3 text-center font-bold">RANG</th>
                      <th className="px-3 py-3 text-center font-bold">APPRÉCIATION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(activeTrimesterMetrics?.subjectsGrades || []).filter((s: any, _idx: number, arr: any[]) => !s.hasChildren && !arr.some((o: any) => Number(o.parent_id) === Number(s.matiere_id))).map((sg: any, _i: number, arr: any[]) => {
                      const parentSub = sg.parent_id
                        ? (activeTrimesterMetrics?.subjectsGrades || []).find((p: any) => Number(p.matiere_id) === Number(sg.parent_id))
                        : null;
                      return (
                      <tr key={sg.matiere_id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          <div>{sg.matiere_nom}</div>
                          {parentSub?.matiere_nom && (
                            <div className="text-[10px] font-medium text-slate-400">{parentSub.matiere_nom}</div>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center">{sg.i1 !== null && sg.i1 !== undefined ? formatAverage(sg.i1) : '—'}</td>
                        <td className="px-2 py-2.5 text-center">{sg.i2 !== null && sg.i2 !== undefined ? formatAverage(sg.i2) : '—'}</td>
                        <td className="px-2 py-2.5 text-center">{sg.i3 !== null && sg.i3 !== undefined ? formatAverage(sg.i3) : '—'}</td>
                        <td className="px-2 py-2.5 text-center">{sg.i4 !== null && sg.i4 !== undefined ? formatAverage(sg.i4) : '—'}</td>
                        <td className="px-2 py-2.5 text-center font-semibold">{sg.mi !== null && sg.mi !== undefined ? formatAverage(sg.mi) : '—'}</td>
                        <td className="px-2 py-2.5 text-center">{sg.d1 !== null && sg.d1 !== undefined ? formatAverage(sg.d1) : '—'}</td>
                        <td className="px-2 py-2.5 text-center">{sg.d2 !== null && sg.d2 !== undefined ? formatAverage(sg.d2) : '—'}</td>
                        <td className={`px-2 py-2.5 text-center font-extrabold ${sg.moy !== null && sg.moy >= passingScore ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {sg.moy !== null && sg.moy !== undefined ? formatAverage(sg.moy) : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center">{sg.coef || 1}</td>
                        <td className="px-2 py-2.5 text-center font-bold text-indigo-800">
                          {sg.moyCoef !== null && sg.moyCoef !== undefined ? formatAverage(sg.moyCoef) : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center font-semibold text-emerald-700">
                          {sg.forteMoyenne !== undefined && sg.forteMoyenne !== null && (sg.forteMoyenne > 0 || sg.moy !== null) ? formatAverage(sg.forteMoyenne) : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center font-semibold text-rose-700">
                          {sg.faibleMoyenne !== undefined && sg.faibleMoyenne !== null && (sg.forteMoyenne > 0 || sg.moy !== null) ? formatAverage(sg.faibleMoyenne) : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center font-bold">{sg.rank ? (sg.rank === 1 ? '1er' : `${sg.rank}e`) : '—'}</td>
                        <td className="px-3 py-2.5 text-center">{sg.appreciation || '—'}</td>
                      </tr>
                      );
                    })}
                  </tbody>
                  {activeTrimesterMetrics?.hasData && (
                    <tfoot className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                      <tr>
                        <td className="px-4 py-2.5" colSpan={8}>TOTAL (somme des moyennes coefficiées)</td>
                        <td className="px-2 py-2.5 text-center text-emerald-800">{formatAverage(activeTrimesterMetrics.globalMoy || 0)}</td>
                        <td className="px-2 py-2.5 text-center">{activeTrimesterMetrics.totalCoef || 0}</td>
                        <td className="px-2 py-2.5 text-center text-indigo-800">{formatAverage(activeTrimesterMetrics.totalMoyCoef || 0)}</td>
                        <td className="px-2 py-2.5 text-center text-emerald-700">{formatAverage(activeTrimesterMetrics.forteMoyenne ?? 0)}</td>
                        <td className="px-2 py-2.5 text-center text-rose-700">{formatAverage(activeTrimesterMetrics.faibleMoyenne ?? 0)}</td>
                        <td className="px-2 py-2.5 text-center">{activeTrimesterMetrics.rank ? (activeTrimesterMetrics.rank === 1 ? '1er' : `${activeTrimesterMetrics.rank}e`) : '—'}</td>
                        <td className="px-3 py-2.5 text-center">{getAppreciation(activeTrimesterMetrics.globalMoy, gradingScale, bulletinPayload?.appreciationRules || schoolInfo?.appreciation_rules)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXAMENS */}
      {activeTab === 'exams' && (
        <div className="space-y-4">
          {(data?.examResults || []).length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">Aucun résultat d'examen publié pour le moment</p>
            </div>
          ) : (
            (data.examResults || []).map((ex: any) => (
              <div key={ex.session_id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">{ex.session_nom}</h3>
                    <p className="text-xs text-slate-500">N° table : {ex.numero_table || '—'} • {ex.type_examen || ex.cycle}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-emerald-700">{formatAverage(ex.moyenne)}/{gradingScale}</span>
                    <p className="text-[11px] text-slate-500">{formatAverage(ex.total_points)} pts / {ex.total_coeffs} coef.</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(ex.notes || []).map((n: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[11px] font-bold text-slate-700 truncate">{n.matiere_nom}</p>
                      <p className="text-sm font-extrabold text-slate-900">{n.note ?? '—'}/{gradingScale}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: DOSSIER DE MON ENFANT */}
      {activeTab === 'dossier' && (
        <div className="space-y-6">
          {/* Honor Roll & Félicitations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-600" />
              <h2 className="text-base font-extrabold text-slate-900">Tableau d'Honneur & Félicitations</h2>
            </div>

            {honorList.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4">
                Votre enfant n'est pas encore inscrit au Tableau d'Honneur ou aux Félicitations sur les périodes évaluées.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {honorList.map((q: any, idx: number) => (
                  <div key={idx} className="p-4 rounded-2xl border border-amber-200 bg-amber-50/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-900 uppercase">
                          {q.periodeLabel}
                        </span>
                        <Award className="w-5 h-5 text-amber-600" />
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                        {q.felicitations && q.tableauHonneur
                          ? "Tableau d'Honneur & Félicitations"
                          : q.felicitations
                          ? 'Félicitations du Conseil'
                          : "Tableau d'Honneur"}
                      </h3>
                      <p className="text-xs text-slate-700 mt-1">
                        Moyenne : <strong>{formatAverage(q.moyenne)}/{gradingScale}</strong> • Rang : <strong>{q.rank === 1 ? '1er' : `${q.rank}ème`}{q.effectif ? ` / ${q.effectif}` : ''}</strong>
                        {isPrimary && q.seuilLabel ? ` • Seuil : ${q.seuilLabel}` : ''}
                      </p>
                    </div>
                    {honorRollDownloadUnlocked ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleHonorRollAction(q, 'download')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHonorRollAction(q, 'print')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-xs font-bold"
                        >
                          <Printer className="w-3.5 h-3.5" /> Imprimer
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>Téléchargement verrouillé par l’administration</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificat de scolarité & Documents officiels */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-extrabold text-slate-900">Demande de Certificat de Scolarité & Documents</h2>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={docMotif}
                onChange={(e) => setDocMotif(e.target.value)}
                placeholder="Motif facultatif (ex : dossier de bourse, voyage, mutuelle...)"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => handleRequestDocument('certificat_scolarite')}
                disabled={requestingDoc !== null}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                <span>{requestingDoc === 'certificat_scolarite' ? 'Envoi...' : 'Demander un certificat de scolarité'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRequestDocument('fiche_inscription')}
                disabled={requestingDoc !== null}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>{requestingDoc === 'fiche_inscription' ? 'Envoi...' : "Fiche d'inscription"}</span>
              </button>
            </div>

            {docRequests.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-bold text-slate-700">Suivi de vos demandes récentes</p>
                {docRequests.map((dr: any) => {
                  const st = String(dr.status || 'en_attente').toLowerCase();
                  const isOk = st === 'approved' || st === 'approuve' || st === 'validé' || st === 'valide' || st === 'delivre' || st === 'issued';
                  return (
                    <div key={dr.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{DOC_LABELS[dr.document_type] || dr.document_type}</p>
                        <p className="text-[11px] text-slate-500">
                          {dr.request_date ? new Date(dr.request_date).toLocaleDateString('fr-FR') : '—'}{dr.motif ? ` • ${dr.motif}` : ''}
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${isOk ? 'bg-emerald-100 text-emerald-800' : st.includes('rejet') || st.includes('refus') ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                        {isOk ? 'Validé / Disponible' : st.includes('rejet') || st.includes('refus') ? 'Refusé' : 'En attente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Dossier fourni à l'inscription */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-extrabold text-slate-900">Dossier fourni à l'inscription</h2>
              </div>
              {demandeInscription ? (
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p><strong>Code de suivi :</strong> {demandeInscription.code_suivi || '—'}</p>
                    <p><strong>Classe demandée :</strong> {demandeInscription.classe_demandee_nom || student.classe_nom || '—'}</p>
                    <p><strong>Statut :</strong> {demandeInscription.statut || 'Inscrit'}</p>
                    <p><strong>Date de dépôt :</strong> {demandeInscription.created_at ? new Date(demandeInscription.created_at).toLocaleDateString('fr-FR') : '—'}</p>
                  </div>
                  {demandeInscription.dossier_pdf_url && (
                    <a
                      href={demandeInscription.dossier_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Consulter le dossier transmis
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-600">
                  Inscription enregistrée directement au secrétariat de l'établissement (Matricule : <strong>{student.matricule || '—'}</strong>). Contactez le secrétariat pour déposer une pièce complémentaire.
                </div>
              )}
            </div>

            {/* Pièces demandées à l'inscription */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-slate-800" />
                <h2 className="text-base font-extrabold text-slate-900">Pièces demandées à l'inscription</h2>
              </div>
              <ul className="space-y-2">
                {piecesAFournir.map((piece, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-800 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{piece}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SCOLARITÉ & PAIEMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-bold uppercase text-slate-500">Total dû</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {Number(paymentSummary?.totalDu || 0).toLocaleString()} {devise}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Scolarité : {Number(student.frais_scolarite || 0).toLocaleString()} • Inscription : {Number(student.frais_inscription || 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-bold uppercase text-slate-500">Déjà payé</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {Number(paymentSummary?.totalPaye || 0).toLocaleString()} {devise}
              </p>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                {paymentSummary?.inscriptionPayee ? "Frais d'inscription soldés" : `Reste inscription : ${Number(paymentSummary?.resteInscription || 0).toLocaleString()} ${devise}`}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-bold uppercase text-slate-500">Reste à payer</p>
              <p className={`text-2xl font-extrabold mt-1 ${Number(paymentSummary?.resteAPayer || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {Number(paymentSummary?.resteAPayer || 0).toLocaleString()} {devise}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {Number(paymentSummary?.resteAPayer || 0) === 0 ? 'Compte à jour' : 'Règlement en ligne disponible ci-dessous'}
              </p>
            </div>
          </div>

          {/* Online Payment Buttons — ONLY displayed when configured & active in school settings */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Payer en ligne</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Moyens de paiement activés et configurés par votre établissement.
              </p>
            </div>

            {paymentMethods.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600">
                Aucun moyen de paiement en ligne (FedaPay, KKiaPay ou MoMo Pay) n'est actuellement activé par l'établissement. Veuillez régler auprès de la caisse de l'école.
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {fedaMethod && (
                  <button
                    type="button"
                    onClick={() => openPaymentModal(fedaMethod)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Payer par FedaPay</span>
                  </button>
                )}
                {kkiaMethod && (
                  <button
                    type="button"
                    onClick={() => openPaymentModal(kkiaMethod)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs transition"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Payer par KKiaPay</span>
                  </button>
                )}
                {momoMethods.map((m: any) => {
                  const isMtn = String(m.provider || '').toLowerCase() === 'mtn_momo';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openPaymentModal(m)}
                      className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-extrabold shadow-xs transition ${
                        isMtn ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>{isMtn ? 'Payer par MoMo Pay' : `Payer par ${m.label || m.provider}`}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment History with PDF Receipt Download & Counter */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-extrabold text-slate-900">Historique des paiements & Reçus PDF</h2>
            </div>

            {payments.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">Aucun paiement enregistré pour cette année scolaire.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-bold">Date</th>
                      <th className="px-4 py-3 font-bold">Désignation</th>
                      <th className="px-4 py-3 font-bold">Méthode</th>
                      <th className="px-4 py-3 font-bold">Référence</th>
                      <th className="px-4 py-3 text-right font-bold">Montant</th>
                      <th className="px-4 py-3 text-center font-bold">Statut</th>
                      <th className="px-4 py-3 text-right font-bold">Reçu PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {payments.map((p: any) => {
                      const paid = isPaidStatus(p.status);
                      const dlCount = Number(p.receipt_download_count || 0);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 whitespace-nowrap">{p.date_paiement ? new Date(p.date_paiement).toLocaleDateString('fr-FR') : '—'}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{p.type_paiement || 'Scolarité'}</td>
                          <td className="px-4 py-3">{p.methode || 'Espèces'}</td>
                          <td className="px-4 py-3 font-mono text-[11px]">{p.reference_transaction || `PAY-${p.id}`}</td>
                          <td className="px-4 py-3 text-right font-extrabold text-slate-900">{Number(p.montant || 0).toLocaleString()} {devise}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${paid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                              {paid ? 'Validé' : (p.status || 'En attente')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {paid ? (
                              <button
                                type="button"
                                onClick={() => handleDownloadReceipt(p.id)}
                                disabled={downloadingReceiptId === p.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{downloadingReceiptId === p.id ? '...' : (dlCount > 0 ? `Reçu PDF (${dlCount}×)` : 'Reçu PDF')}</span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Clock className="w-3 h-3" /> En attente
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online Payment Modal */}
      {paymentModalMethod && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Paiement — {paymentModalMethod.label || paymentModalMethod.provider}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModalMethod(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {kkiaPending ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 space-y-1">
                  <p><strong>Référence interne :</strong> {kkiaPending.reference}</p>
                  <p><strong>Montant :</strong> {Number(kkiaPending.amount).toLocaleString()} {devise}</p>
                  {kkiaPending.instructions && <p className="mt-1">{kkiaPending.instructions}</p>}
                </div>
                {kkiaPending.paymentLink && (
                  <a
                    href={kkiaPending.paymentLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                  >
                    <ExternalLink className="w-4 h-4" /> Ouvrir le lien KKiaPay
                  </a>
                )}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <label className="block font-bold text-slate-700">Référence / ID de transaction KKiaPay</label>
                  <input
                    type="text"
                    value={kkiaTxRef}
                    onChange={(e) => setKkiaTxRef(e.target.value)}
                    placeholder="Ex : T123456789"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <button
                    type="button"
                    disabled={submittingPayment || !kkiaTxRef.trim()}
                    onClick={() => verifyKkiaPayTx(kkiaPending.paymentId, kkiaTxRef.trim())}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold disabled:opacity-50"
                  >
                    {submittingPayment ? 'Vérification...' : 'Vérifier et enregistrer la référence'}
                  </button>
                </div>
              </div>
            ) : momoResult ? (
              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1.5">
                  <p className="font-extrabold">Paiement enregistré en attente de validation</p>
                  <p><strong>Référence :</strong> {momoResult.reference}</p>
                  {momoResult.merchantPhone && <p><strong>Numéro marchand :</strong> {momoResult.merchantPhone}</p>}
                  {momoResult.accountName && <p><strong>Bénéficiaire :</strong> {momoResult.accountName}</p>}
                  {momoResult.instructions && <p>{momoResult.instructions}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentModalMethod(null)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 text-white font-bold"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitOnlinePayment} className="space-y-3 text-xs">
                {paymentModalMethod.merchant_phone && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                    <p><strong>Numéro marchand :</strong> {paymentModalMethod.merchant_phone}</p>
                    {paymentModalMethod.account_name && <p><strong>Nom :</strong> {paymentModalMethod.account_name}</p>}
                    {paymentModalMethod.instructions && <p className="mt-1">{paymentModalMethod.instructions}</p>}
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Type / Tranche</label>
                  <select
                    value={paymentType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPaymentType(val);
                      if (val === 'Tranche 1' && student.tranche1_montant) setPaymentAmount(String(student.tranche1_montant));
                      else if (val === 'Tranche 2' && student.tranche2_montant) setPaymentAmount(String(student.tranche2_montant));
                      else if (val === 'Tranche 3' && student.tranche3_montant) setPaymentAmount(String(student.tranche3_montant));
                      else if (val === "Frais d'inscription" && paymentSummary?.resteInscription) setPaymentAmount(String(paymentSummary.resteInscription));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  >
                    <option value="Scolarité">Scolarité (montant libre)</option>
                    <option value="Frais d'inscription">Frais d'inscription</option>
                    {Number(student.tranche1_montant || 0) > 0 && <option value="Tranche 1">Tranche 1 ({Number(student.tranche1_montant).toLocaleString()} {devise})</option>}
                    {Number(student.tranche2_montant || 0) > 0 && <option value="Tranche 2">Tranche 2 ({Number(student.tranche2_montant).toLocaleString()} {devise})</option>}
                    {Number(student.tranche3_montant || 0) > 0 && <option value="Tranche 3">Tranche 3 ({Number(student.tranche3_montant).toLocaleString()} {devise})</option>}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Montant ({devise})</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>

                {String(paymentModalMethod.provider || '').toLowerCase() !== 'fedapay' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Numéro de téléphone du payeur</label>
                    <input
                      type="tel"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      placeholder="Ex : +229 01 97 00 00 00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                )}

                {!['fedapay', 'kkiapay'].includes(String(paymentModalMethod.provider || '').toLowerCase()) && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Référence SMS / ID transaction (si déjà envoyé)</label>
                    <input
                      type="text"
                      value={momoRef}
                      onChange={(e) => setMomoRef(e.target.value)}
                      placeholder="Facultatif"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold disabled:opacity-50"
                >
                  {submittingPayment ? 'Traitement en cours...' : 'Procéder au paiement'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Bulletin Official PDF Preview Modal */}
      {bulletinPreviewUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  Aperçu du Bulletin Officiel — {student.prenom} {student.nom} ({selectedTrimester === 1 ? '1er Trimestre' : selectedTrimester === 2 ? '2ème Trimestre' : '3ème Trimestre'})
                </h3>
                {!effectiveBulletinMetrics.hasData && (
                  <p className="text-[11px] text-amber-700 font-semibold">
                    Certaines notes ne sont pas encore importées (« - »).
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadBulletin}
                  disabled={downloadingBulletin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingBulletin ? 'Génération...' : 'Télécharger'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClosePreviewModal}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200 transition"
                  aria-label="Fermer l'aperçu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-200">
              <iframe
                src={bulletinPreviewUrl}
                title="Aperçu du Bulletin Officiel PDF"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
