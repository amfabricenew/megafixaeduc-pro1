import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import {
  BookOpen,
  Download,
  Printer,
  Eye,
  Search,
  ShieldCheck,
  Users,
  GraduationCap,
  ClipboardList,
  Calendar,
  Wallet,
  HeartHandshake,
  MessageSquare,
  Sparkles,
  Crown,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Loader2,
  X,
  Layers,
  Wand2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import {
  APP_MANUAL_CHAPTERS,
  APP_MANUAL_FEATURES_COUNT,
  APP_MANUAL_META,
  APP_MANUAL_ROLES,
  ManualChapter,
} from '../../constants/appManualData';
import {
  downloadPresentationManualPdf,
  getPresentationManualPreviewBlobUrl,
  printPresentationManualPdf,
} from '../../utils/presentationManualPdf';

const CHAPTER_ICON_MAP: Record<ManualChapter['iconKey'], React.ComponentType<any>> = {
  overview: ShieldCheck,
  cycles: Layers,
  students: Users,
  grades: ClipboardList,
  timetable: Calendar,
  finance: Wallet,
  parent: HeartHandshake,
  communication: MessageSquare,
  integrations: Sparkles,
  superadmin: Crown,
};

export default function PresentationManual() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('all');
  const [showRoles, setShowRoles] = useState(true);
  const [expandedFeatures, setExpandedFeatures] = useState<Record<string, boolean>>({});
  const [includeCover, setIncludeCover] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);
  const [includeRolesPdf, setIncludeRolesPdf] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState<'download' | 'print' | 'preview' | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        try { URL.revokeObjectURL(previewUrl); } catch {}
      }
    };
  }, [previewUrl]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return APP_MANUAL_CHAPTERS
      .filter((ch) => selectedChapterId === 'all' || ch.id === selectedChapterId)
      .map((ch) => {
        if (!q) return ch;
        const chMatches = `${ch.title} ${ch.subtitle}`.toLowerCase().includes(q);
        const matchingFeatures = ch.features.filter((f) =>
          `${f.name} ${f.summary} ${f.description} ${f.highlights.join(' ')} ${f.roles.join(' ')} ${f.route || ''}`
            .toLowerCase()
            .includes(q)
        );
        if (matchingFeatures.length > 0) return { ...ch, features: matchingFeatures };
        if (chMatches) return ch;
        return null;
      })
      .filter(Boolean) as ManualChapter[];
  }, [searchQuery, selectedChapterId]);

  const totalVisibleFeatures = useMemo(
    () => filteredChapters.reduce((sum, c) => sum + c.features.length, 0),
    [filteredChapters]
  );

  // Strict defense-in-depth guard: exclusively Super Admin
  if (!user || user.role !== 'super_admin') {
    return <Navigate to="/accueil" replace />;
  }

  const toggleFeature = (id: string) => {
    setExpandedFeatures((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAllVisible = () => {
    const next: Record<string, boolean> = {};
    filteredChapters.forEach((c) => c.features.forEach((f) => { next[f.id] = true; }));
    setExpandedFeatures(next);
  };

  const collapseAll = () => setExpandedFeatures({});

  const buildPdfOpts = (onlyFiltered = false) => ({
    chapters: onlyFiltered && filteredChapters.length > 0 ? filteredChapters : APP_MANUAL_CHAPTERS,
    includeCover,
    includeToc,
    includeRoles: onlyFiltered && selectedChapterId !== 'all' ? false : includeRolesPdf,
  });

  const handleDownloadPdf = async (onlyFiltered = false) => {
    setGeneratingPdf('download');
    try {
      const suffix = onlyFiltered && selectedChapterId !== 'all' ? `_${selectedChapterId}` : '';
      await downloadPresentationManualPdf(
        buildPdfOpts(onlyFiltered),
        `Manuel_Presentation_MegafixaEduc_Pro${suffix}.pdf`
      );
      toast.success('Manuel PDF téléchargé avec succès.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la génération du manuel PDF.');
    } finally {
      setGeneratingPdf(null);
    }
  };

  const handlePrintPdf = async () => {
    setGeneratingPdf('print');
    try {
      await printPresentationManualPdf(buildPdfOpts(false));
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la préparation de l’impression.');
    } finally {
      setGeneratingPdf(null);
    }
  };

  const handlePreviewPdf = async () => {
    setGeneratingPdf('preview');
    try {
      if (previewUrl) {
        try { URL.revokeObjectURL(previewUrl); } catch {}
      }
      const url = await getPresentationManualPreviewBlobUrl(buildPdfOpts(false));
      setPreviewUrl(url);
    } catch (err: any) {
      toast.error(err?.message || 'Impossible de générer l’aperçu PDF.');
    } finally {
      setGeneratingPdf(null);
    }
  };

  const closePreview = () => {
    if (previewUrl) {
      try { URL.revokeObjectURL(previewUrl); } catch {}
    }
    setPreviewUrl(null);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Exclusive Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#172554] to-[#013efb] text-white p-6 md:p-8 shadow-xl border border-indigo-900/50">
        <div className="absolute -top-12 -right-12 w-72 h-72 rounded-full bg-sky-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 left-1/3 w-64 h-64 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow-xs">
                <Crown size={13} />
                Exclusif Super Admin
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 border border-white/20 text-blue-100">
                {APP_MANUAL_META.edition}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-3">
              <BookOpen className="w-7 h-7 sm:w-8 sm:h-8 text-sky-300 shrink-0" />
              <span>Manuel de Présentation — {APP_MANUAL_META.appName}</span>
            </h1>

            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              {APP_MANUAL_META.tagline} Retrouvez ci-dessous l’inventaire exhaustif de chaque module, rôle et fonctionnalité, prêt à consulter ou télécharger en PDF haute qualité.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="px-3 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-bold">
                {APP_MANUAL_CHAPTERS.length} chapitres
              </span>
              <span className="px-3 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-bold">
                {APP_MANUAL_FEATURES_COUNT} fonctionnalités détaillées
              </span>
              <span className="px-3 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-bold">
                {APP_MANUAL_ROLES.length} profils utilisateurs
              </span>
            </div>
          </div>

          <div className="flex flex-wrap lg:flex-col items-stretch gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadPdf(false)}
              disabled={generatingPdf !== null}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-slate-950 hover:bg-blue-50 font-black text-sm shadow-lg transition cursor-pointer disabled:opacity-60"
            >
              {generatingPdf === 'download' ? (
                <Loader2 size={18} className="animate-spin text-[#013efb]" />
              ) : (
                <Download size={18} className="text-[#013efb]" />
              )}
              <span>Télécharger le Manuel PDF</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewPdf}
                disabled={generatingPdf !== null}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs transition cursor-pointer disabled:opacity-60"
              >
                {generatingPdf === 'preview' ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />}
                <span>Aperçu PDF</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={generatingPdf !== null}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition cursor-pointer disabled:opacity-60"
              >
                {generatingPdf === 'print' ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />}
                <span>Imprimer</span>
              </button>
            </div>

            <Link
              to="/super-admin/prompt-ia"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-bold text-xs transition"
            >
              <Wand2 size={14} />
              <span>Générateur de Prompts IA</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {APP_MANUAL_META.keyMetrics.map((m) => (
          <div
            key={m.label}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex items-start gap-3"
          >
            <div className="w-2 self-stretch rounded-full bg-[#013efb] shrink-0" />
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">{m.label}</p>
              <p className="text-sm font-extrabold text-slate-900 mt-0.5">{m.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search, Chapter Filters & PDF Options */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un module, une fonctionnalité, un rôle ou un mot-clé (ex: QR, FedaPay, bulletin...)"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={expandAllVisible}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
            >
              Tout déplier
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
            >
              Tout replier
            </button>
            {selectedChapterId !== 'all' && (
              <button
                type="button"
                onClick={() => handleDownloadPdf(true)}
                disabled={generatingPdf !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#013efb] hover:bg-blue-700 text-white font-bold transition cursor-pointer disabled:opacity-60"
              >
                <Download size={14} />
                <span>PDF de ce chapitre</span>
              </button>
            )}
          </div>
        </div>

        {/* Chapter pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedChapterId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              selectedChapterId === 'all'
                ? 'bg-[#172554] text-white border-[#172554]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            Tous les chapitres ({APP_MANUAL_FEATURES_COUNT})
          </button>
          {APP_MANUAL_CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setSelectedChapterId(ch.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedChapterId === ch.id
                  ? 'bg-[#013efb] text-white border-[#013efb]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
              }`}
            >
              {ch.number}. {ch.title.split('&')[0].trim()}
            </button>
          ))}
        </div>

        {/* PDF Options */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-700">
          <span className="font-black uppercase tracking-wider text-slate-500 text-[10px]">
            Contenu du PDF :
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={includeCover}
              onChange={(e) => setIncludeCover(e.target.checked)}
              className="rounded border-slate-300 text-[#013efb] focus:ring-[#013efb]"
            />
            Couverture & présentation
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={includeToc}
              onChange={(e) => setIncludeToc(e.target.checked)}
              className="rounded border-slate-300 text-[#013efb] focus:ring-[#013efb]"
            />
            Sommaire
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={includeRolesPdf}
              onChange={(e) => setIncludeRolesPdf(e.target.checked)}
              className="rounded border-slate-300 text-[#013efb] focus:ring-[#013efb]"
            />
            Tableau des profils utilisateurs
          </label>
          <span className="ml-auto text-[11px] font-semibold text-slate-500">
            {totalVisibleFeatures} fonctionnalité(s) affichée(s)
          </span>
        </div>
      </div>

      {/* Roles & Spaces Section */}
      {selectedChapterId === 'all' && !searchQuery.trim() && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRoles((v) => !v)}
            className="w-full px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-100/70 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#172554] text-white flex items-center justify-center shrink-0">
                <GraduationCap size={20} />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  00 — Profils Utilisateurs & Espaces Cloisonnés
                </h2>
                <p className="text-xs text-slate-500">
                  Vue d’ensemble des {APP_MANUAL_ROLES.length} rôles de la plateforme MégafixaEduc Pro
                </p>
              </div>
            </div>
            {showRoles ? <ChevronUp size={18} className="text-slate-500" /> : <ChevronDown size={18} className="text-slate-500" />}
          </button>

          {showRoles && (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {APP_MANUAL_ROLES.map((r) => (
                <div
                  key={r.role}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900">{r.role}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                      {r.space}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{r.description}</p>
                  <ul className="space-y-1">
                    {r.keyCapabilities.map((cap, i) => (
                      <li key={i} className="text-[11px] text-slate-700 flex items-start gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chapters & Feature Cards */}
      {filteredChapters.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
          <Search size={36} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">Aucune fonctionnalité ne correspond à votre recherche.</p>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setSelectedChapterId('all'); }}
            className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredChapters.map((chapter) => {
            const Icon = CHAPTER_ICON_MAP[chapter.iconKey] || BookOpen;
            return (
              <section
                key={chapter.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
              >
                <div
                  className="px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ backgroundColor: chapter.accentHex }}
                >
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                      <Icon size={22} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/80">
                        Chapitre {chapter.number}
                      </p>
                      <h2 className="text-lg font-black leading-snug">{chapter.title}</h2>
                      <p className="text-xs text-white/90 mt-0.5">{chapter.subtitle}</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold shrink-0 self-start sm:self-center">
                    {chapter.features.length} module(s)
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {chapter.features.map((feat) => {
                    const isOpen = expandedFeatures[feat.id] ?? true;
                    return (
                      <div key={feat.id} className="p-4 sm:p-5">
                        <button
                          type="button"
                          onClick={() => toggleFeature(feat.id)}
                          className="w-full flex items-start justify-between gap-3 text-left cursor-pointer group"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-[#013efb] transition">
                                {feat.name}
                              </h3>
                              {feat.route && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px]">
                                  {feat.route}
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-slate-600 mt-1">{feat.summary}</p>
                          </div>
                          <div className="p-1.5 rounded-lg bg-slate-100 text-slate-600 shrink-0">
                            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </button>

                        {isOpen && (
                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                              {feat.description}
                            </p>

                            <div className="grid grid-cols-1 gap-1.5">
                              {feat.highlights.map((h, i) => (
                                <div
                                  key={i}
                                  className="flex items-start gap-2 text-xs text-slate-800 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2"
                                >
                                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{h}</span>
                                </div>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 mr-1">
                                Rôles :
                              </span>
                              {feat.roles.map((r) => (
                                <span
                                  key={r}
                                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#172554] border border-blue-200"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* In-app PDF Preview Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={closePreview}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  Aperçu — Manuel de Présentation {APP_MANUAL_META.appName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Document exclusivement réservé à l’espace Super Admin
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#013efb] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Download size={14} />
                  <span>Télécharger PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  aria-label="Fermer l'aperçu"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-200 min-h-[65vh]">
              <iframe
                src={previewUrl}
                title="Aperçu du manuel de présentation PDF"
                className="w-full h-full min-h-[65vh] border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
