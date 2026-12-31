import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Trophy,
  Medal,
  Printer,
  Download,
  SlidersHorizontal,
  BookOpen,
  Users,
  Sparkles,
  CheckCircle2,
  Search,
  ChevronDown,
  ChevronUp,
  Loader2,
  FileSpreadsheet,
  BookmarkCheck,
  GraduationCap,
  Eye,
  LayoutTemplate,
  X,
  Check,
  Flag,
  Upload,
  Lock,
  Unlock,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import { useEducationSystem } from '../hooks/useEducationSystem';
import { useAuth } from '../contexts/AuthContext';
import StampPicker from './StampPicker';
import {
  HonorAwardType,
  HonorCertificateOptions,
  HonorStudentEntry,
  HonorTemplateId,
  HONOR_TEMPLATE_PRESETS,
  COUNTRY_FLAG_PRESETS,
  detectCountryFlagCode,
  sanitizeHonorMotto,
  PalmaresSummarySection,
  generateHonorRollCertificatesPdf,
  generateHonorRollPreviewBlobUrl,
  generatePalmaresSummaryPdf,
  generateStudentSubjectPerformancePdf,
} from '../utils/honorRollPdf';

interface HonorRollPanelProps {
  defaultCycle?: 'all' | 'primaire' | 'secondaire';
  defaultClasseId?: string | number | null;
  defaultTrimestre?: number | 'annuel';
  defaultAnneeId?: number | null;
  lockCycle?: boolean;
  onMentionsApplied?: () => void;
}

type ScopeMode = 'classe' | 'promotion' | 'cycle' | 'ecole';
type InnerTab = 'classement' | 'matieres' | 'eleves';

const CITATION_PRESETS = [
  "Pour son assiduité, sa persévérance et la qualité de ses résultats scolaires. Toutes nos encouragements à poursuivre sur cette voie.",
  "Pour son excellence remarquable, sa rigueur exemplaire et ses résultats exceptionnels au cours de cette période.",
  "Félicitations du Conseil de Classe pour son travail exemplaire, son comportement irréprochable et son rayonnement scolaire.",
  "Pour sa constance dans l'effort, son esprit de curiosité et ses performances brillantes qui honorent l'établissement.",
];

export default function HonorRollPanel({
  defaultCycle = 'all',
  defaultClasseId = null,
  defaultTrimestre = 1,
  defaultAnneeId = null,
  lockCycle = false,
  onMentionsApplied,
}: HonorRollPanelProps) {
  const { user } = useAuth();
  const { educationSystem } = useEducationSystem();
  const periodLabels = educationSystem?.periodLabels || ['1er Trimestre', '2e Trimestre', '3e Trimestre'];
  const periodCount = educationSystem?.periodCount || 3;
  const canToggleParentHonorAccess = ['admin', 'fonde', 'fondateur', 'super_admin', 'direction', 'directeur', 'censeur'].includes(
    String(user?.role || '').toLowerCase()
  );
  const [parentHonorUnlocked, setParentHonorUnlocked] = useState(false);
  const [loadingParentHonorAccess, setLoadingParentHonorAccess] = useState(true);
  const [togglingParentHonorAccess, setTogglingParentHonorAccess] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/school-info/honor-roll-access')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setParentHonorUnlocked(Boolean(json.unlocked));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingParentHonorAccess(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleParentHonorAccess = async () => {
    if (!canToggleParentHonorAccess) return;
    const nextState = !parentHonorUnlocked;
    setTogglingParentHonorAccess(true);
    try {
      const res = await apiFetch('/api/school-info/honor-roll-access', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unlocked: nextState }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'Impossible de modifier l’accès parent.');
      setParentHonorUnlocked(Boolean(json.unlocked));
      toast.success(
        json.unlocked
          ? "Tableau d'honneur déverrouillé pour l'espace parent."
          : "Tableau d'honneur verrouillé pour l'espace parent."
      );
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la mise à jour.');
    } finally {
      setTogglingParentHonorAccess(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [innerTab, setInnerTab] = useState<InnerTab>('classement');

  // Filter states
  const [anneeId, setAnneeId] = useState<string>(defaultAnneeId ? String(defaultAnneeId) : '');
  const [trimestre, setTrimestre] = useState<string>(String(defaultTrimestre || 1));
  const [cycle, setCycle] = useState<string>(defaultCycle === 'primaire' ? 'primaire' : defaultCycle === 'secondaire' ? 'secondaire' : 'all');
  const [scope, setScope] = useState<ScopeMode>(defaultClasseId ? 'classe' : 'promotion');
  const [selectedClasseId, setSelectedClasseId] = useState<string>(defaultClasseId ? String(defaultClasseId) : '');
  const [selectedNiveau, setSelectedNiveau] = useState<string>('');
  const [topN, setTopN] = useState<3 | 5>(3);

  // Customization states
  const [awardType, setAwardType] = useState<HonorAwardType>('tableau_honneur');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCitation, setCustomCitation] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('');
  const [signatoryName, setSignatoryName] = useState('');
  const [signatory2Title, setSignatory2Title] = useState<string>(() => {
    try { return localStorage.getItem('honor_roll_sig2_title') || ''; } catch { return ''; }
  });
  const [signatory2Name, setSignatory2Name] = useState<string>(() => {
    try { return localStorage.getItem('honor_roll_sig2_name') || ''; } catch { return ''; }
  });
  const [showFlag, setShowFlag] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('honor_roll_show_flag');
      return v === null ? true : v === '1';
    } catch { return true; }
  });
  const [flagCode, setFlagCode] = useState<string>(() => {
    try { return localStorage.getItem('honor_roll_flag_code') || 'AUTO'; } catch { return 'AUTO'; }
  });
  const [flagPosition, setFlagPosition] = useState<'top_right' | 'top_center'>(() => {
    try {
      const v = localStorage.getItem('honor_roll_flag_position');
      return v === 'top_center' ? 'top_center' : 'top_right';
    } catch { return 'top_right'; }
  });
  const [flagImageDataUrl, setFlagImageDataUrl] = useState<string | null>(() => {
    try { return localStorage.getItem('honor_roll_flag_image') || null; } catch { return null; }
  });
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
  );
  const [selectedStamp, setSelectedStamp] = useState<string | null>(null);
  const [applyingMentions, setApplyingMentions] = useState(false);

  // Template selection (persisted) & live PDF preview modal
  const [selectedTemplate, setSelectedTemplate] = useState<HonorTemplateId>(() => {
    try {
      const saved = localStorage.getItem('honor_roll_template');
      if (saved && HONOR_TEMPLATE_PRESETS.some(p => p.id === saved)) {
        return saved as HonorTemplateId;
      }
    } catch {}
    return 'classique_royal';
  });
  const [previewState, setPreviewState] = useState<{
    url: string;
    title: string;
    templateId: HonorTemplateId;
    entry: HonorStudentEntry;
    scopeTitle: string;
    scopeCategory: HonorCertificateOptions['scopeCategory'];
    awardOverride?: HonorAwardType;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('honor_roll_template', selectedTemplate);
    } catch {}
  }, [selectedTemplate]);

  useEffect(() => {
    try { localStorage.setItem('honor_roll_sig2_title', signatory2Title); } catch {}
  }, [signatory2Title]);

  useEffect(() => {
    try { localStorage.setItem('honor_roll_sig2_name', signatory2Name); } catch {}
  }, [signatory2Name]);

  useEffect(() => {
    try { localStorage.setItem('honor_roll_show_flag', showFlag ? '1' : '0'); } catch {}
  }, [showFlag]);

  useEffect(() => {
    try { localStorage.setItem('honor_roll_flag_code', flagCode); } catch {}
  }, [flagCode]);

  useEffect(() => {
    try { localStorage.setItem('honor_roll_flag_position', flagPosition); } catch {}
  }, [flagPosition]);

  useEffect(() => {
    try {
      if (flagImageDataUrl) localStorage.setItem('honor_roll_flag_image', flagImageDataUrl);
      else localStorage.removeItem('honor_roll_flag_image');
    } catch {}
  }, [flagImageDataUrl]);

  const handleFlagImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez sélectionner une image (PNG, JPG ou WEBP).');
      return;
    }
    if (file.size > 1024 * 1024) {
      toast.error("L'image du drapeau ne doit pas dépasser 1 Mo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFlagImageDataUrl(reader.result);
        setShowFlag(true);
        toast.success('Drapeau personnalisé ajouté.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        try { URL.revokeObjectURL(previewState.url); } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewState?.url]);

  // Search / filter in sub-tabs
  const [subjectFilterId, setSubjectFilterId] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState('');

  // Sync defaults when opened from a specific class modal
  useEffect(() => {
    if (defaultClasseId) {
      setSelectedClasseId(String(defaultClasseId));
      setScope('classe');
    }
  }, [defaultClasseId]);

  useEffect(() => {
    if (defaultTrimestre !== undefined && defaultTrimestre !== null) {
      setTrimestre(String(defaultTrimestre));
    }
  }, [defaultTrimestre]);

  useEffect(() => {
    if (lockCycle) {
      setCycle(defaultCycle === 'primaire' ? 'primaire' : defaultCycle === 'secondaire' ? 'secondaire' : 'all');
    }
  }, [defaultCycle, lockCycle]);

  const fetchPalmares = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (anneeId) params.set('annee_id', anneeId);
      params.set('trimestre', trimestre);
      params.set('cycle', cycle);
      params.set('top', String(topN));
      if (scope === 'classe' && selectedClasseId) params.set('classe_id', selectedClasseId);
      if (scope === 'promotion' && selectedNiveau) params.set('niveau', selectedNiveau);

      const res = await apiFetch(`/api/statistiques/palmares?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || json.error) {
        toast.error(json.error || 'Impossible de charger le palmarès');
        setData(null);
        return;
      }
      setData(json);

      // Initialize default academic year & default signatory from bulletin headers once
      if (!anneeId && json.selectedAnneeId) {
        setAnneeId(String(json.selectedAnneeId));
      }
      if (!signatoryTitle && Array.isArray(json.bulletinHeaders) && json.bulletinHeaders.length > 0) {
        const preferred =
          json.bulletinHeaders.find((h: any) => h.cycle === (cycle === 'primaire' ? 'primaire' : 'secondaire')) ||
          json.bulletinHeaders[0];
        if (preferred?.titre_directeur) setSignatoryTitle(preferred.titre_directeur);
        if (preferred?.nom_directeur) setSignatoryName(preferred.nom_directeur);
      }
      if (!selectedStamp && json.school?.cachet) {
        setSelectedStamp(json.school.cachet);
      }
    } catch {
      toast.error('Erreur réseau lors du chargement du palmarès');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPalmares();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anneeId, trimestre, cycle, scope, selectedClasseId, selectedNiveau, topN]);

  const periodeLabel = useMemo(() => {
    if (trimestre === 'annuel') return 'Bilan Annuel';
    const num = parseInt(trimestre, 10) || 1;
    return periodLabels[num - 1] || (num === 1 ? '1er Trimestre' : `${num}e Trimestre`);
  }, [trimestre, periodLabels]);

  const matchingHeader = useMemo(() => {
    const headers: any[] = data?.bulletinHeaders || [];
    if (cycle === 'primaire' || cycle === 'maternelle') {
      return headers.find(h => h.cycle === 'primaire') || headers[0] || null;
    }
    return headers.find(h => h.cycle === 'secondaire') || headers[0] || null;
  }, [data, cycle]);

  const buildBaseCertOptions = (
    scopeTitle: string,
    scopeCategory: HonorCertificateOptions['scopeCategory'],
    overrideAwardType?: HonorAwardType
  ): HonorCertificateOptions => {
    const detectedCode = detectCountryFlagCode(
      `${matchingHeader?.republique || ''} ${matchingHeader?.nom_pays || ''} ${data?.school?.pays || ''}`
    );
    const resolvedFlagCode = flagCode === 'AUTO' ? detectedCode : flagCode;
    return {
      schoolName: data?.school?.nom || 'Établissement Scolaire',
      schoolLogo: data?.school?.logo || null,
      schoolAddress: data?.school?.adresse || '',
      schoolPhone: data?.school?.telephone || '',
      schoolEmail: data?.school?.email || '',
      schoolMotto: sanitizeHonorMotto(matchingHeader?.devise_pays || matchingHeader?.slogan_ecole || ''),
      republique: matchingHeader?.republique || matchingHeader?.nom_pays || '',
      ministere: matchingHeader?.ministere || matchingHeader?.ministere_tutelle || '',
      countryName: data?.school?.pays || '',
      flagCode: resolvedFlagCode,
      flagImageDataUrl,
      showFlag,
      flagPosition,
      anneeScolaire: data?.selectedAnneeLibelle || '',
      periodeLabel,
      scopeTitle,
      scopeCategory,
      awardType: overrideAwardType || awardType,
      customTitle: overrideAwardType === 'matiere' ? '' : customTitle,
      customCitation: overrideAwardType === 'matiere' ? '' : customCitation,
      signatoryTitle: signatoryTitle || matchingHeader?.titre_directeur || 'Le Chef d’Établissement',
      signatoryName: signatoryName || matchingHeader?.nom_directeur || '',
      signatory2Title,
      signatory2Name,
      issueDate,
      stampDataUrl: selectedStamp,
      gradingScale: data?.gradingScale || 20,
      topN,
      template: selectedTemplate,
    };
  };

  const openTemplatePreview = (
    templateOverride?: HonorTemplateId,
    entryOverride?: HonorStudentEntry,
    scopeTitleOverride?: string,
    scopeCatOverride?: HonorCertificateOptions['scopeCategory'],
    awardOverride?: HonorAwardType
  ) => {
    const tplId = templateOverride || selectedTemplate;
    const firstGroup = activeGroups.find(g => g.honorees.length > 0);
    const fallbackEntry: HonorStudentEntry = {
      id: 0,
      matricule: 'ELV-2025-001',
      nom: 'MENSAH',
      prenom: 'Amina',
      sexe: 'F',
      classe_nom: cycle === 'primaire' ? 'CM2 A' : '3ème A',
      rang: 1,
      moyenne: (data?.gradingScale || 20) === 10 ? 9.25 : 18.4,
      seuilLabel: 'Seuil 3',
      seuilAtteint: true,
      isPrimaryCycle: cycle === 'primaire',
      mentionAuto: 'Félicitations',
    };
    const entry = entryOverride || firstGroup?.honorees[0] || fallbackEntry;
    const scopeTitle = scopeTitleOverride || firstGroup?.scopeTitle || `Classe de ${entry.classe_nom}`;
    const scopeCategory = scopeCatOverride || firstGroup?.scopeCategory || 'classe';
    const opts: HonorCertificateOptions = {
      ...buildBaseCertOptions(scopeTitle, scopeCategory, awardOverride),
      template: tplId,
    };
    try {
      const url = generateHonorRollPreviewBlobUrl(entry, opts);
      const presetLabel = HONOR_TEMPLATE_PRESETS.find(p => p.id === tplId)?.label || 'Modèle';
      setPreviewState(prev => {
        if (prev?.url) {
          try { URL.revokeObjectURL(prev.url); } catch {}
        }
        return {
          url,
          title: `${presetLabel} — ${entry.nom.toUpperCase()} ${entry.prenom}`,
          templateId: tplId,
          entry,
          scopeTitle,
          scopeCategory,
          awardOverride,
        };
      });
    } catch {
      toast.error("Impossible de générer l'aperçu du diplôme.");
    }
  };

  const closePreview = () => {
    setPreviewState(prev => {
      if (prev?.url) {
        try { URL.revokeObjectURL(prev.url); } catch {}
      }
      return null;
    });
  };

  const handleApplyMentionsToBulletins = async (studentIds: number[]) => {
    if (!studentIds.length || !data?.selectedAnneeId) return;
    setApplyingMentions(true);
    try {
      const mentionType =
        awardType === 'felicitations'
          ? 'felicitations'
          : awardType === 'both' || awardType === 'separate_both'
          ? 'both'
          : 'tableau_honneur';
      const res = await apiFetch('/api/statistiques/palmares/apply-mentions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eleve_ids: studentIds,
          annee_id: data.selectedAnneeId,
          trimestre: trimestre === 'annuel' ? 3 : parseInt(trimestre, 10),
          type: mentionType,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        toast.error(json.error || "Erreur lors de l'enregistrement");
      } else {
        toast.success(`Mentions enregistrées sur les bulletins (${json.count} élève(s))`);
        fetchPalmares();
        if (onMentionsApplied) onMentionsApplied();
      }
    } catch {
      toast.error('Erreur réseau');
    } finally {
      setApplyingMentions(false);
    }
  };

  const awardTypeLabel = useMemo(() => {
    if (awardType === 'felicitations') return 'Félicitations';
    if (awardType === 'both') return "Tableau d'Honneur & Félicitations";
    if (awardType === 'separate_both') return "Tableau d'Honneur + Félicitations (2 diplômes)";
    return "Tableau d'Honneur";
  }, [awardType]);

  // Active grouping cards based on chosen scope
  const activeGroups = useMemo(() => {
    if (!data) return [];
    if (scope === 'classe') {
      return (data.classRankings || []).map((c: any) => ({
        key: `cls_${c.classe_id}`,
        title: `Classe : ${c.classe_nom}`,
        subtitle: `${c.niveau || ''} • ${c.evaluatedCount}/${c.totalEleves} évalués • Moy: ${Number(c.moyenneClasse).toFixed(2)}/${data.gradingScale || 20} • Réussite: ${c.tauxReussite}%`,
        scopeTitle: `Classe de ${c.classe_nom}`,
        scopeCategory: 'classe' as const,
        isPrimaryCycle: Boolean(c.isPrimaryCycle),
        honorees: (c.honorees || []) as HonorStudentEntry[],
      }));
    }
    if (scope === 'promotion') {
      return (data.promotionRankings || []).map((p: any) => ({
        key: `promo_${p.key}`,
        title: `Promotion : ${p.niveau} (${p.cycleKey === 'maternelle' ? 'Maternelle' : p.cycleKey === 'primaire' ? 'Primaire' : 'Secondaire'})`,
        subtitle: `Classes : ${(p.classesNames || []).join(', ')} • ${p.evaluatedCount} évalués • Moy: ${Number(p.moyennePromotion).toFixed(2)}/${data.gradingScale || 20} • Réussite: ${p.tauxReussite}%`,
        scopeTitle: `Promotion ${p.niveau} (${p.cycleKey === 'maternelle' ? 'Maternelle' : p.cycleKey === 'primaire' ? 'Primaire' : 'Secondaire'})`,
        scopeCategory: 'promotion' as const,
        isPrimaryCycle: Boolean(p.isPrimaryCycle),
        honorees: (p.honorees || []) as HonorStudentEntry[],
      }));
    }
    // cycle or ecole
    return (data.cycleRankings || []).map((cy: any) => ({
      key: `cyc_${cy.cycleKey}`,
      title: `Cycle : ${cy.label}`,
      subtitle: `${(cy.classesNames || []).length} classe(s) • ${cy.evaluatedCount} évalués • Moy: ${Number(cy.moyenneCycle).toFixed(2)}/${data.gradingScale || 20} • Réussite: ${cy.tauxReussite}%`,
      scopeTitle: `Cycle ${cy.label}`,
      scopeCategory: (scope === 'ecole' ? 'ecole' : 'cycle') as 'ecole' | 'cycle',
      isPrimaryCycle: Boolean(cy.isPrimaryCycle),
      honorees: (cy.honorees || []) as HonorStudentEntry[],
    }));
  }, [data, scope]);

  const filteredSubjectRankings = useMemo(() => {
    const list: any[] = data?.subjectRankings || [];
    if (!subjectFilterId) return list;
    return list.filter(s => String(s.matiere_id) === subjectFilterId);
  }, [data, subjectFilterId]);

  const filteredStudentPerfs = useMemo(() => {
    const list: any[] = data?.studentSubjectPerformances || [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(s =>
      `${s.nom} ${s.prenom} ${s.matricule || ''} ${s.classe_nom || ''}`.toLowerCase().includes(q)
    );
  }, [data, studentSearch]);

  const handleExportAllPalmaresSummary = (mode: 'download' | 'print') => {
    const sections: PalmaresSummarySection[] = activeGroups.map(g => ({
      title: g.title,
      subtitle: g.subtitle,
      isPrimaryCycle: g.isPrimaryCycle,
      rows: g.honorees.map(h => ({ ...h, scopeLabel: g.scopeTitle })),
    }));
    if (sections.every(s => s.rows.length === 0)) {
      toast.error('Aucun élève classé à imprimer.');
      return;
    }
    const baseOpts = buildBaseCertOptions(
      scope === 'classe' ? 'Palmarès par Classe' : scope === 'promotion' ? 'Palmarès par Promotion' : 'Palmarès par Cycle',
      scope
    );
    try {
      generatePalmaresSummaryPdf(
        sections,
        {
          ...baseOpts,
          reportTitle: `PALMARÈS — ${awardTypeLabel.toUpperCase()}`,
          awardLabel: awardTypeLabel,
        },
        mode
      );
      if (mode === 'download') toast.success('Palmarès téléchargé en PDF.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la génération du PDF.');
    }
  };

  const handleExportAllCertificates = (mode: 'download' | 'print') => {
    const allEntries: HonorStudentEntry[] = [];
    activeGroups.forEach(g => {
      g.honorees.forEach(h => {
        allEntries.push({ ...h, scopeLabel: g.scopeTitle });
      });
    });
    if (allEntries.length === 0) {
      toast.error('Aucun élève honoré à générer.');
      return;
    }
    try {
      generateHonorRollCertificatesPdf(
        allEntries,
        buildBaseCertOptions(
          activeGroups.length === 1 ? activeGroups[0].scopeTitle : `Palmarès ${cycle === 'all' ? 'Établissement' : cycle}`,
          scope
        ),
        mode
      );
      if (mode === 'download') toast.success('Diplômes téléchargés en PDF.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la génération des diplômes.');
    }
  };

  const handleExportSubjectsSummary = (mode: 'download' | 'print') => {
    const sections: PalmaresSummarySection[] = filteredSubjectRankings.map(subj => ({
      title: `Matière : ${subj.matiere_nom}`,
      subtitle: `Moy: ${Number(subj.moyenneMatiere).toFixed(2)}/${data?.gradingScale || 20} • Réussite: ${subj.tauxReussite}% • ${subj.evaluatedCount} élève(s)`,
      isPrimaryCycle: false,
      rows: (subj.topStudents || []).map((st: any) => ({
        ...st,
        matiere_nom: subj.matiere_nom,
        mentionAuto: `Meilleur en ${subj.matiere_nom}`,
      })),
    }));
    if (sections.every(s => s.rows.length === 0)) {
      toast.error('Aucune performance par matière disponible.');
      return;
    }
    try {
      generatePalmaresSummaryPdf(
        sections,
        {
          ...buildBaseCertOptions('Meilleurs élèves par Matière', 'matiere'),
          reportTitle: `PALMARÈS DES MEILLEURS ÉLÈVES PAR MATIÈRE (TOP ${topN})`,
          awardLabel: 'Excellence Matière',
          filename: `palmares_matieres_top${topN}_${(data?.selectedAnneeLibelle || 'annee').replace(/[^0-9-]/g, '')}.pdf`,
        },
        mode
      );
      if (mode === 'download') toast.success('Palmarès par matière téléchargé en PDF.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la génération du PDF par matière.');
    }
  };

  const handleExportStudentSubjectPerfs = (mode: 'download' | 'print') => {
    if (filteredStudentPerfs.length === 0) {
      toast.error('Aucune performance élève disponible.');
      return;
    }
    try {
      const mapped = filteredStudentPerfs.map((st: any) => ({
        eleve_id: st.id,
        nom: st.nom,
        prenom: st.prenom,
        matricule: st.matricule,
        classe_nom: st.classe_nom,
        sexe: st.sexe,
        moyenneGenerale: st.moyenneGlobale ?? null,
        rangClasse: st.rangGlobal ?? null,
        subjects: (st.subjects || []).map((su: any) => ({
          matiere_id: su.matiere_id,
          matiere_nom: su.matiere_nom,
          moy: Number(su.moy || 0),
          rangMatiere: su.rangMatiere ?? null,
        })),
      }));
      generateStudentSubjectPerformancePdf(
        mapped,
        {
          ...buildBaseCertOptions(
            selectedClasseId && activeGroups.length === 1 ? activeGroups[0].scopeTitle : `Cycle ${cycle === 'all' ? 'Établissement' : cycle}`,
            scope
          ),
          reportTitle: 'PERFORMANCES PAR MATIÈRE — PAR ÉLÈVE',
          filename: `performances_matieres_eleves_${(data?.selectedAnneeLibelle || 'annee').replace(/[^0-9-]/g, '')}.pdf`,
        },
        mode
      );
      if (mode === 'download') toast.success('Performances par matière téléchargées en PDF.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors du téléchargement du PDF.');
    }
  };

  const rankBadgeStyle = (rank: number) => {
    if (rank === 1) return 'bg-amber-100 text-amber-900 border-amber-300';
    if (rank === 2) return 'bg-slate-200 text-slate-900 border-slate-300';
    if (rank === 3) return 'bg-orange-100 text-orange-900 border-orange-300';
    return 'bg-primary-50 text-primary-800 border-primary-200';
  };

  const scale = data?.gradingScale || 20;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-primary-950 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Trophy size={14} />
            <span>Tableau d'Honneur, Félicitations &amp; Excellence par Matière</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Palmarès des Meilleurs Élèves
          </h2>
          <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
            Classement automatique par moyenne (Secondaire) et par <strong>seuil &amp; moyenne</strong> (Maternelle &amp; Primaire), par classe, promotion et cycle.
          </p>
        </div>

        {/* Top 3 / Top 5 toggle & Parent download lock */}
        <div className="flex flex-wrap items-center gap-3">
          {canToggleParentHonorAccess && (
            <button
              type="button"
              onClick={handleToggleParentHonorAccess}
              disabled={loadingParentHonorAccess || togglingParentHonorAccess}
              title={
                parentHonorUnlocked
                  ? "Cliquez pour verrouiller le téléchargement du tableau d'honneur dans l'espace parent"
                  : "Cliquez pour autoriser les parents à télécharger le tableau d'honneur"
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-xs font-extrabold border flex items-center gap-2 transition-all disabled:opacity-60 ${
                parentHonorUnlocked
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-rose-500/20 border-rose-400/50 text-rose-100 hover:bg-rose-500/30'
              }`}
            >
              {togglingParentHonorAccess ? (
                <Loader2 size={14} className="animate-spin" />
              ) : parentHonorUnlocked ? (
                <Unlock size={14} />
              ) : (
                <Lock size={14} />
              )}
              <span>
                {parentHonorUnlocked
                  ? 'Espace parent : Déverrouillé'
                  : 'Espace parent : Verrouillé'}
              </span>
            </button>
          )}
          <div className="bg-white/10 border border-white/20 rounded-2xl p-1 flex items-center gap-1" role="group" aria-label="Nombre d'honorés">
            <button
              type="button"
              onClick={() => setTopN(3)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                topN === 3 ? 'bg-amber-400 text-slate-900 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              Top 3
            </button>
            <button
              type="button"
              onClick={() => setTopN(5)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                topN === 5 ? 'bg-amber-400 text-slate-900 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              Top 5
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Award Selection */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Année scolaire
            </label>
            <select
              value={anneeId}
              onChange={(e) => {
                setAnneeId(e.target.value);
                setSelectedClasseId('');
                setSelectedNiveau('');
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
            >
              {(data?.annees || []).map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.libelle} {a.est_active ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Période
            </label>
            <select
              value={trimestre}
              onChange={(e) => setTrimestre(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
            >
              {Array.from({ length: Math.max(2, Math.min(3, periodCount)) }, (_, i) => i + 1).map(n => (
                <option key={n} value={String(n)}>
                  {periodLabels[n - 1] || (n === 1 ? '1er Trimestre' : `${n}e Trimestre`)}
                </option>
              ))}
              {periodCount === 2 && <option value="3">{periodLabels[2] || '3e Période'}</option>}
              <option value="annuel">Bilan Annuel</option>
            </select>
          </div>

          {!lockCycle && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Cycle
              </label>
              <select
                value={cycle}
                onChange={(e) => {
                  setCycle(e.target.value);
                  setSelectedClasseId('');
                  setSelectedNiveau('');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">Tous les cycles</option>
                <option value="maternelle">Maternelle</option>
                <option value="primaire_only">Primaire</option>
                <option value="primaire">Maternelle &amp; Primaire</option>
                <option value="secondaire">Secondaire</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Niveau de classement
            </label>
            <select
              value={scope}
              onChange={(e) => {
                const next = e.target.value as ScopeMode;
                setScope(next);
                if (next !== 'classe') setSelectedClasseId('');
                if (next !== 'promotion') setSelectedNiveau('');
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="classe">Par Classe</option>
              <option value="promotion">Par Promotion (Niveau)</option>
              <option value="cycle">Par Cycle</option>
              <option value="ecole">Global Établissement</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Type de distinction
            </label>
            <select
              value={awardType}
              onChange={(e) => setAwardType(e.target.value as HonorAwardType)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="tableau_honneur">Tableau d'Honneur</option>
              <option value="felicitations">Félicitations</option>
              <option value="both">Combiné (TH &amp; Félicitations)</option>
              <option value="separate_both">2 diplômes séparés (TH + Fél.)</option>
            </select>
          </div>
        </div>

        {/* Dynamic Scope Pickers */}
        {(scope === 'classe' || scope === 'promotion') && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {scope === 'classe' && (
              <div className="flex items-center gap-2 min-w-[240px]">
                <GraduationCap size={16} className="text-primary-600 shrink-0" />
                <select
                  value={selectedClasseId}
                  onChange={(e) => setSelectedClasseId(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-primary-50 border border-primary-200 rounded-xl text-xs font-bold text-primary-900 outline-none"
                >
                  <option value="">Toutes les classes ({data?.classes?.length || 0})</option>
                  {(data?.classes || []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.nom} ({c.niveau})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {scope === 'promotion' && (
              <div className="flex items-center gap-2 min-w-[240px]">
                <Users size={16} className="text-primary-600 shrink-0" />
                <select
                  value={selectedNiveau}
                  onChange={(e) => setSelectedNiveau(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-primary-50 border border-primary-200 rounded-xl text-xs font-bold text-primary-900 outline-none"
                >
                  <option value="">Toutes les promotions ({data?.niveaux?.length || 0})</option>
                  {(data?.niveaux || []).map((niv: string) => (
                    <option key={niv} value={niv}>
                      {niv}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Template Selector (Visual Cards) */}
        <div className="border-t border-slate-100 pt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
              <LayoutTemplate size={15} className="text-primary-600" />
              <span>Modèle de diplôme (Tableau d'honneur)</span>
            </div>
            <button
              type="button"
              onClick={() => openTemplatePreview()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors"
            >
              <Eye size={13} />
              <span>Aperçu PDF du modèle</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {HONOR_TEMPLATE_PRESETS.map((tpl) => {
              const isSelected = selectedTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl.id)}
                  className={`group relative text-left rounded-2xl p-2.5 border-2 transition-all bg-white ${
                    isSelected
                      ? 'border-primary-600 ring-2 ring-primary-100 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-xs">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}

                  {/* Miniature Certificate Preview */}
                  <div className="w-full aspect-[1.414/1] rounded-lg bg-white border border-slate-200 overflow-hidden mb-2 relative p-1.5 flex flex-col items-center justify-between">
                    {tpl.id === 'classique_royal' && (
                      <>
                        <div className="absolute inset-1 border-2 border-[#142a60] pointer-events-none" />
                        <div className="absolute inset-[7px] border border-[#925e06] pointer-events-none" />
                        <div className="w-2/3 h-1 rounded-full bg-[#142a60] mt-2" />
                        <div className="w-4/5 h-2.5 rounded-xs bg-[#142a60] flex items-center justify-center">
                          <div className="w-1/2 h-0.5 bg-white" />
                        </div>
                        <div className="w-1/2 h-1 rounded-full bg-black" />
                        <div className="w-3/5 h-0.5 bg-[#925e06] mb-1.5" />
                      </>
                    )}
                    {tpl.id === 'laurier_prestige' && (
                      <>
                        <div className="absolute inset-1 border-2 border-[#925e06] pointer-events-none" />
                        <div className="absolute inset-[7px] border border-dashed border-[#5b3a05] pointer-events-none" />
                        <div className="w-1/2 h-1 rounded-full bg-[#5b3a05] mt-2" />
                        <div className="w-4/5 h-2.5 border-y border-[#925e06] bg-amber-50/70 flex items-center justify-center">
                          <div className="w-2/3 h-0.5 bg-[#5b3a05]" />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[7px] text-[#925e06] font-bold">✦</span>
                          <div className="w-8 h-1 rounded-full bg-black" />
                          <span className="text-[7px] text-[#925e06] font-bold">✦</span>
                        </div>
                        <div className="w-1/3 h-0.5 bg-slate-800 mb-1.5" />
                      </>
                    )}
                    {tpl.id === 'moderne_epure' && (
                      <>
                        <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-[#065f46]" />
                        <div className="w-full pl-3 pr-1 h-full flex flex-col justify-between py-1">
                          <div className="w-2/3 h-1 rounded-full bg-slate-800" />
                          <div className="w-4/5 h-2.5 rounded-xs border-l-2 border-[#065f46] pl-1 flex items-center">
                            <div className="w-full h-1 bg-[#065f46]" />
                          </div>
                          <div className="w-3/4 h-1.5 rounded-full bg-black" />
                          <div className="w-1/2 h-0.5 bg-slate-400" />
                        </div>
                      </>
                    )}
                    {tpl.id === 'minimaliste_noir' && (
                      <>
                        <div className="absolute inset-1 border-2 border-black pointer-events-none" />
                        <div className="absolute inset-[7px] border border-black pointer-events-none" />
                        <div className="w-1/2 h-1 rounded-full bg-black mt-2" />
                        <div className="w-4/5 h-2.5 border border-black flex items-center justify-center">
                          <div className="w-2/3 h-0.5 bg-black" />
                        </div>
                        <div className="w-3/5 h-1 rounded-full bg-black" />
                        <div className="w-1/2 h-0.5 bg-black mb-1.5" />
                      </>
                    )}
                    {tpl.id === 'officiel_ruban' && (
                      <>
                        <div className="absolute inset-1 border-2 border-[#431478] pointer-events-none" />
                        <div className="absolute inset-[6px] border border-[#925e06] pointer-events-none" />
                        <div className="w-1/2 h-1 rounded-full bg-[#431478] mt-1.5" />
                        <div className="w-4/5 h-2 bg-[#431478] rounded-xs" />
                        <div className="flex items-center justify-center gap-1.5 w-full">
                          <div className="w-3.5 h-3.5 rounded-full border border-[#925e06] bg-amber-50 flex items-center justify-center text-[6px] font-black text-[#431478]">1er</div>
                          <div className="w-10 h-1 rounded-full bg-black" />
                        </div>
                        <div className="w-2/3 h-0.5 bg-[#431478] mb-1" />
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-slate-900 leading-tight truncate">
                      {tpl.label}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug line-clamp-2 mt-0.5">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Personalization */}
        <div className="border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm(v => !v)}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-primary-700 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-primary-50 transition-colors"
            >
              <SlidersHorizontal size={14} />
              <span>Personnaliser les diplômes (titre, citation, signataires, drapeau, cachet)</span>
              {showCustomForm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {innerTab === 'classement' && activeGroups.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleExportAllPalmaresSummary('download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors"
                  >
                    <FileSpreadsheet size={14} />
                    <span>Palmarès PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportAllCertificates('download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                  >
                    <Download size={14} />
                    <span>Tous les diplômes PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportAllCertificates('print')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                  >
                    <Printer size={14} />
                    <span>Imprimer tout</span>
                  </button>
                </>
              )}
              {innerTab === 'matieres' && filteredSubjectRankings.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleExportSubjectsSummary('download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    <Download size={14} />
                    <span>Palmarès Matières PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSubjectsSummary('print')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    <Printer size={14} />
                    <span>Imprimer</span>
                  </button>
                </>
              )}
              {innerTab === 'eleves' && filteredStudentPerfs.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleExportStudentSubjectPerfs('download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    <Download size={14} />
                    <span>Performances PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportStudentSubjectPerfs('print')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    <Printer size={14} />
                    <span>Imprimer</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {showCustomForm && (
            <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Titre personnalisé (optionnel)
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={e => setCustomTitle(e.target.value)}
                  placeholder="Laisser vide pour le titre officiel"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Titre du signataire principal
                </label>
                <input
                  type="text"
                  value={signatoryTitle}
                  onChange={e => setSignatoryTitle(e.target.value)}
                  placeholder="Ex: Le Directeur / Le Proviseur"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nom du signataire principal
                </label>
                <input
                  type="text"
                  value={signatoryName}
                  onChange={e => setSignatoryName(e.target.value)}
                  placeholder="Ex: M. Jean KOFFI"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  2e signataire — Titre (optionnel)
                </label>
                <input
                  type="text"
                  value={signatory2Title}
                  onChange={e => setSignatory2Title(e.target.value)}
                  placeholder="Ex: Le Censeur / Le Directeur des Études"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {['Le Censeur', 'Le Directeur des Études', 'Le Surveillant Général', 'La Directrice Pédagogique'].map(roleLabel => (
                    <button
                      key={roleLabel}
                      type="button"
                      onClick={() => setSignatory2Title(roleLabel)}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 hover:border-primary-300 hover:text-primary-700 rounded-full text-slate-600 transition-colors"
                    >
                      {roleLabel}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  2e signataire — Nom (optionnel)
                </label>
                <input
                  type="text"
                  value={signatory2Name}
                  onChange={e => setSignatory2Name(e.target.value)}
                  placeholder="Ex: Mme Claire TOSSOU"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
                {(signatory2Title || signatory2Name) && (
                  <button
                    type="button"
                    onClick={() => { setSignatory2Title(''); setSignatory2Name(''); }}
                    className="mt-1.5 text-[10px] font-semibold text-rose-600 hover:text-rose-700"
                  >
                    Retirer le 2e signataire
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Date de délivrance
                </label>
                <input
                  type="text"
                  value={issueDate}
                  onChange={e => setIssueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Citation / Message officiel
                </label>
                <input
                  type="text"
                  value={customCitation}
                  onChange={e => setCustomCitation(e.target.value)}
                  placeholder="Message personnalisé affiché sur le diplôme"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {CITATION_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCustomCitation(preset)}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 hover:border-primary-300 hover:text-primary-700 rounded-full text-slate-600 transition-colors"
                    >
                      Modèle {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Drapeau du pays */}
              <div className="md:col-span-2 lg:col-span-3 p-3.5 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <Flag size={14} className="text-emerald-600" />
                    <span>Drapeau du pays</span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showFlag}
                      onChange={e => setShowFlag(e.target.checked)}
                      className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span>Afficher sur le diplôme</span>
                  </label>
                </div>

                {showFlag && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Pays
                      </label>
                      <select
                        value={flagCode}
                        onChange={e => {
                          setFlagCode(e.target.value);
                          if (e.target.value !== 'CUSTOM') setFlagImageDataUrl(null);
                        }}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="AUTO">
                          Détection automatique {data?.school?.pays ? `(${data.school.pays})` : ''}
                        </option>
                        {COUNTRY_FLAG_PRESETS.map(p => (
                          <option key={p.code} value={p.code}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Position sur le diplôme
                      </label>
                      <select
                        value={flagPosition}
                        onChange={e => setFlagPosition(e.target.value === 'top_center' ? 'top_center' : 'top_right')}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="top_right">En haut à droite (au-dessus de l'année)</option>
                        <option value="top_center">En haut au centre (au-dessus du pays)</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer transition-colors">
                        <Upload size={13} />
                        <span>{flagImageDataUrl ? 'Changer l’image' : 'Importer une image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleFlagImageUpload}
                          className="hidden"
                        />
                      </label>
                      {flagImageDataUrl && (
                        <div className="inline-flex items-center gap-1.5">
                          <img
                            src={flagImageDataUrl}
                            alt="Drapeau personnalisé"
                            className="h-7 w-10 object-cover rounded border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => setFlagImageDataUrl(null)}
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Supprimer l'image personnalisée"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-2 lg:col-span-3 pt-1">
                <StampPicker
                  value={selectedStamp}
                  onChange={setSelectedStamp}
                  label="Cachet électronique apposé sur les diplômes (optionnel)"
                  emptyOptionLabel="Sans cachet"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-100 p-1.5 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setInnerTab('classement')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            innerTab === 'classement' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Trophy size={16} />
          <span>Classement &amp; Diplômes (Top {topN})</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('matieres')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            innerTab === 'matieres' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award size={16} />
          <span>Meilleurs par Matière</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('eleves')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            innerTab === 'eleves' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen size={16} />
          <span>Performance par Matière (par élève)</span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 size={28} className="animate-spin text-primary-600" />
          <p className="text-sm font-medium">Calcul du classement et des performances en cours...</p>
        </div>
      ) : !data ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Impossible de charger les données du palmarès.
        </div>
      ) : innerTab === 'classement' ? (
        activeGroups.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
            Aucune note enregistrée pour cette sélection ({periodeLabel} — {data.selectedAnneeLibelle}).
          </div>
        ) : (
          <div className="space-y-6">
            {activeGroups.map(group => {
              const honoreeIds = group.honorees.map(h => h.id);
              return (
                <div key={group.key} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-black text-slate-900">{group.title}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          group.isPrimaryCycle
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}>
                          {group.isPrimaryCycle ? 'Classement : Seuil & Moyenne' : 'Classement : Moyenne'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{group.subtitle}</p>
                    </div>

                    {group.honorees.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={applyingMentions}
                          onClick={() => handleApplyMentionsToBulletins(honoreeIds)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold transition-colors disabled:opacity-60"
                          title="Cocher automatiquement Tableau d'Honneur / Félicitations sur les bulletins"
                        >
                          <BookmarkCheck size={14} />
                          <span>Appliquer aux bulletins</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            generateHonorRollCertificatesPdf(
                              group.honorees.map(h => ({ ...h, scopeLabel: group.scopeTitle })),
                              buildBaseCertOptions(group.scopeTitle, group.scopeCategory),
                              'download'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-colors"
                        >
                          <Download size={14} />
                          <span>Top {group.honorees.length} PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            generateHonorRollCertificatesPdf(
                              group.honorees.map(h => ({ ...h, scopeLabel: group.scopeTitle })),
                              buildBaseCertOptions(group.scopeTitle, group.scopeCategory),
                              'print'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                        >
                          <Printer size={14} />
                          <span>Imprimer</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {group.honorees.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Aucun élève évalué pour cette période.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[780px] text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold text-slate-500">
                            <th className="py-3 px-4 text-center w-20">Rang</th>
                            <th className="py-3 px-3">Élève</th>
                            <th className="py-3 px-3">Classe</th>
                            {group.isPrimaryCycle && (
                              <th className="py-3 px-3 text-center">Seuil</th>
                            )}
                            <th className="py-3 px-3 text-center">Moyenne (/{scale})</th>
                            <th className="py-3 px-3">Mention / Statut</th>
                            <th className="py-3 px-4 text-right">Délivrance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                          {group.honorees.map((student) => (
                            <tr key={`${group.key}_${student.id}`} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4 text-center">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black border ${rankBadgeStyle(student.rang)}`}>
                                  {student.rang <= 3 ? <Medal size={13} /> : <Sparkles size={12} />}
                                  <span>{student.rang === 1 ? (student.sexe === 'F' ? '1ère' : '1er') : `${student.rang}e`}</span>
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-bold text-slate-900 uppercase">
                                  {student.nom} <span className="capitalize font-semibold">{student.prenom}</span>
                                </div>
                                {student.matricule && (
                                  <div className="text-[11px] font-mono text-slate-500">{student.matricule}</div>
                                )}
                              </td>
                              <td className="py-3 px-3 font-medium text-slate-700 whitespace-nowrap">
                                {student.classe_nom}
                              </td>
                              {group.isPrimaryCycle && (
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                    student.seuilAtteint
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-red-50 text-red-700 border-red-200'
                                  }`}>
                                    {student.seuilLabel} {student.seuilAtteint ? '• Atteint' : '• Non atteint'}
                                  </span>
                                </td>
                              )}
                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                <span className="text-base font-black text-slate-900">
                                  {Number(student.moyenne).toFixed(2).replace('.', ',')}
                                </span>
                                <span className="text-xs text-slate-400">/{scale}</span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-slate-700">{student.mentionAuto}</span>
                                  {((student as any).savedTableauHonneur || (student as any).savedFelicitations) && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                      <CheckCircle2 size={10} /> Bulletin
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openTemplatePreview(
                                        selectedTemplate,
                                        { ...student, scopeLabel: group.scopeTitle },
                                        group.scopeTitle,
                                        group.scopeCategory
                                      )
                                    }
                                    className="inline-flex items-center justify-center p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-lg transition-colors"
                                    title="Aperçu du diplôme PDF"
                                  >
                                    <Eye size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      generateHonorRollCertificatesPdf(
                                        [{ ...student, scopeLabel: group.scopeTitle }],
                                        buildBaseCertOptions(group.scopeTitle, group.scopeCategory),
                                        'download'
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 rounded-lg text-xs font-bold transition-colors"
                                    title="Télécharger le diplôme PDF"
                                  >
                                    <Download size={13} />
                                    <span>PDF</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      generateHonorRollCertificatesPdf(
                                        [{ ...student, scopeLabel: group.scopeTitle }],
                                        buildBaseCertOptions(group.scopeTitle, group.scopeCategory),
                                        'print'
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors"
                                    title="Imprimer directement"
                                  >
                                    <Printer size={13} />
                                    <span>Imprimer</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : innerTab === 'matieres' ? (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-[240px]">
              <BookOpen size={16} className="text-primary-600" />
              <select
                value={subjectFilterId}
                onChange={(e) => setSubjectFilterId(e.target.value)}
                className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Toutes les matières ({data.subjectRankings?.length || 0})</option>
                {(data.subjectRankings || []).map((s: any) => (
                  <option key={s.matiere_id} value={s.matiere_id}>
                    {s.matiere_nom} ({s.evaluatedCount} élèves)
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs font-medium text-slate-500">
              Affichage des {topN} meilleurs élèves dans chaque discipline ({periodeLabel})
            </span>
          </div>

          {filteredSubjectRankings.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
              Aucune donnée de performance par matière pour cette sélection.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filteredSubjectRankings.map((subj: any) => (
                <div key={subj.matiere_id} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-black text-slate-900 text-sm sm:text-base">{subj.matiere_nom}</h4>
                      <p className="text-[11px] text-slate-600">
                        Moy. {Number(subj.moyenneMatiere).toFixed(2)}/{scale} • Réussite {subj.tauxReussite}% • {subj.evaluatedCount} évalué(s)
                      </p>
                    </div>
                    {subj.topStudents?.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            generateHonorRollCertificatesPdf(
                              subj.topStudents.map((st: any) => ({
                                ...st,
                                matiere_nom: subj.matiere_nom,
                                scopeLabel: `Discipline : ${subj.matiere_nom}`,
                              })),
                              buildBaseCertOptions(`Excellence en ${subj.matiere_nom}`, 'matiere', 'matiere'),
                              'download'
                            )
                          }
                          className="p-1.5 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg transition-colors"
                          title="Télécharger les diplômes de cette matière"
                        >
                          <Download size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            generateHonorRollCertificatesPdf(
                              subj.topStudents.map((st: any) => ({
                                ...st,
                                matiere_nom: subj.matiere_nom,
                                scopeLabel: `Discipline : ${subj.matiere_nom}`,
                              })),
                              buildBaseCertOptions(`Excellence en ${subj.matiere_nom}`, 'matiere', 'matiere'),
                              'print'
                            )
                          }
                          className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg transition-colors"
                          title="Imprimer les diplômes de cette matière"
                        >
                          <Printer size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100">
                    {(subj.topStudents || []).map((st: any) => (
                      <div key={`${subj.matiere_id}_${st.id}`} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-black border shrink-0 ${rankBadgeStyle(st.rang)}`}>
                            {st.rang}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                              <span className="uppercase">{st.nom}</span> {st.prenom}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{st.classe_nom}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-black text-sm text-slate-900">
                            {Number(st.moyenne).toFixed(2).replace('.', ',')}
                            <span className="text-[11px] font-medium text-slate-400">/{scale}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              generateHonorRollCertificatesPdf(
                                [{ ...st, matiere_nom: subj.matiere_nom, scopeLabel: `Discipline : ${subj.matiere_nom}` }],
                                buildBaseCertOptions(`Excellence en ${subj.matiere_nom}`, 'matiere', 'matiere'),
                                'download'
                              )
                            }
                            className="p-1.5 text-primary-700 hover:bg-primary-50 rounded-lg transition-colors"
                            title="Diplôme PDF"
                          >
                            <Download size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              generateHonorRollCertificatesPdf(
                                [{ ...st, matiere_nom: subj.matiere_nom, scopeLabel: `Discipline : ${subj.matiere_nom}` }],
                                buildBaseCertOptions(`Excellence en ${subj.matiere_nom}`, 'matiere', 'matiere'),
                                'print'
                              )
                            }
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Imprimer le diplôme"
                          >
                            <Printer size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Performance par matière de chaque élève */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-900 text-base">Performance par Matière — Détail par élève</h3>
              <p className="text-xs text-slate-600">
                Visualisez les résultats de chaque élève dans toutes les matières et ses podiums disciplinaires (Top {topN}).
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Rechercher un élève ou une classe..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          {filteredStudentPerfs.length === 0 ? (
            <div className="p-12 text-center text-slate-500 text-sm">
              Aucun élève trouvé.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredStudentPerfs.map((st: any) => (
                <div key={`perf_${st.id}`} className="p-4 sm:px-5 hover:bg-slate-50/70 transition-colors space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-black border shrink-0 ${rankBadgeStyle(st.rangGlobal)}`}>
                        {st.rangGlobal === 1 ? '1er' : `${st.rangGlobal}e`}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">
                          <span className="uppercase">{st.nom}</span> {st.prenom}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {st.classe_nom} {st.matricule ? `• ${st.matricule}` : ''}
                          {st.meilleureMatiere ? ` • Point fort : ${st.meilleureMatiere.matiere_nom} (${Number(st.meilleureMatiere.moy).toFixed(2)}/${scale})` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {st.isPrimaryCycle && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          st.seuilAtteint ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
                        }`}>
                          Seuil {st.seuilLabel}
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-xs font-black">
                        Moy. {Number(st.moyenneGlobale).toFixed(2).replace('.', ',')}/{scale}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(st.subjects || []).map((subj: any) => {
                      const isTop = subj.rangMatiere && subj.rangMatiere <= topN;
                      return (
                        <div
                          key={`${st.id}_${subj.matiere_id}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] ${
                            isTop
                              ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                              : subj.moy >= (data?.passingScore || 10)
                              ? 'bg-slate-50 border-slate-200 text-slate-800'
                              : 'bg-red-50 border-red-200 text-red-800'
                          }`}
                        >
                          <span className="truncate max-w-[140px]">{subj.matiere_nom}</span>
                          <span className="font-black">{Number(subj.moy).toFixed(2).replace('.', ',')}</span>
                          {subj.rangMatiere && (
                            <span className={`text-[10px] px-1 rounded ${isTop ? 'bg-amber-200 text-amber-950 font-black' : 'bg-slate-200 text-slate-700 font-semibold'}`}>
                              {subj.rangMatiere === 1 ? '1er' : `${subj.rangMatiere}e`}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* In-app PDF Template Preview Modal */}
      {previewState && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={closePreview}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Aperçu — {previewState.title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Changez de modèle ci-dessous pour comparer le rendu avant impression.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    generateHonorRollCertificatesPdf(
                      [previewState.entry],
                      {
                        ...buildBaseCertOptions(
                          previewState.scopeTitle,
                          previewState.scopeCategory,
                          previewState.awardOverride
                        ),
                        template: previewState.templateId,
                      },
                      'download'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  <Download size={14} />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    generateHonorRollCertificatesPdf(
                      [previewState.entry],
                      {
                        ...buildBaseCertOptions(
                          previewState.scopeTitle,
                          previewState.scopeCategory,
                          previewState.awardOverride
                        ),
                        template: previewState.templateId,
                      },
                      'print'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  <Printer size={14} />
                  <span>Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
                  aria-label="Fermer l'aperçu"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Quick Template Switcher Bar */}
            <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-100 flex flex-wrap items-center gap-1.5">
              {HONOR_TEMPLATE_PRESETS.map(tpl => {
                const active = previewState.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplate(tpl.id);
                      openTemplatePreview(
                        tpl.id,
                        previewState.entry,
                        previewState.scopeTitle,
                        previewState.scopeCategory,
                        previewState.awardOverride
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-primary-300'
                    }`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 bg-slate-200/80 min-h-[60vh] overflow-hidden">
              <iframe
                src={previewState.url}
                title={previewState.title}
                className="w-full h-full min-h-[60vh] border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
