import React, { useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import {
  Sparkles,
  Wand2,
  Copy,
  Check,
  Loader2,
  Download,
  History,
  Trash2,
  Crown,
  BookOpen,
  Lightbulb,
  AlertCircle,
  RefreshCw,
  Tag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../utils/api';
import { APP_MANUAL_CHAPTERS } from '../../constants/appManualData';

interface GeneratedPromptItem {
  title: string;
  angle: string;
  prompt: string;
  useCase: string;
  tips: string[];
  variables: string[];
}

interface PromptHistoryEntry {
  id: string;
  createdAt: string;
  topic: string;
  category: string;
  moduleName: string;
  source: 'gemini' | 'fallback';
  prompts: GeneratedPromptItem[];
}

const HISTORY_STORAGE_KEY = 'sa_prompt_generator_history_v1';

const CATEGORIES = [
  'Développement & Nouvelle fonctionnalité',
  'Correction de bug & Diagnostic',
  'Amélioration UI / UX',
  'Marketing & Présentation commerciale',
  'Support client & FAQ',
  'Formation & Guide utilisateur',
  'Documentation technique',
  'Audit Sécurité & Qualité',
  'Intégration API & Paiements',
  'Stratégie SaaS & Croissance',
];

const AUDIENCES = [
  'IA de développement / codage',
  'Assistant IA général (Gemini / ChatGPT)',
  'Rédacteur marketing & commercial',
  'Équipe support client',
  'Chef de produit / Direction',
  'Formateur / Équipe école',
];

const TONES = [
  'Professionnel & structuré',
  'Technique & précis',
  'Commercial & persuasif',
  'Pédagogique & simple',
  'Exécutif & concis',
];

const DETAIL_LEVELS = [
  'Concis',
  'Détaillé',
  'Expert structuré',
];

const QUICK_IDEAS = [
  {
    label: 'Nouvelle fonctionnalité PDF',
    category: 'Développement & Nouvelle fonctionnalité',
    moduleName: 'Notes, Bulletins Officiels, Statistiques & Tableau d’Honneur',
    topic:
      "Ajouter un rapport PDF annuel comparatif des performances par classe et par matière avec graphiques de progression entre T1, T2 et T3.",
  },
  {
    label: 'Script commercial écoles',
    category: 'Marketing & Présentation commerciale',
    moduleName: "Toute l'application",
    topic:
      "Rédiger un pitch de présentation et un message WhatsApp convaincant pour vendre MégafixaEduc Pro aux fondateurs de collèges privés.",
  },
  {
    label: 'Audit sécurité multi-tenant',
    category: 'Audit Sécurité & Qualité',
    moduleName: 'Console Super Admin SaaS (Exclusif)',
    topic:
      "Vérifier l'isolation stricte des données par school_id et les droits RBAC sur toutes les routes critiques (notes, paiements, espace parent).",
  },
  {
    label: 'Guide de prise en main parent',
    category: 'Formation & Guide utilisateur',
    moduleName: 'Espace Parent / Famille & Portail Élève',
    topic:
      "Créer un guide illustré simple en 5 étapes pour aider un parent à consulter les bulletins officiels, le dossier et payer la scolarité en ligne.",
  },
];

export default function PromptGenerator() {
  const { user } = useAuth();
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [moduleName, setModuleName] = useState("Toute l'application");
  const [targetAudience, setTargetAudience] = useState(AUDIENCES[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [language, setLanguage] = useState<'Français' | 'Anglais'>('Français');
  const [detailLevel, setDetailLevel] = useState(DETAIL_LEVELS[2]);
  const [count, setCount] = useState<1 | 2 | 3>(2);
  const [extraContext, setExtraContext] = useState('');

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GeneratedPromptItem[]>([]);
  const [lastSource, setLastSource] = useState<'gemini' | 'fallback' | null>(null);
  const [lastModel, setLastModel] = useState<string>('');
  const [lastNotice, setLastNotice] = useState<string>('');
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);
  const [history, setHistory] = useState<PromptHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 15)));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  // Strict defense-in-depth guard: exclusively Super Admin
  if (!user || user.role !== 'super_admin') {
    return <Navigate to="/accueil" replace />;
  }

  const moduleOptions = [
    "Toute l'application",
    ...APP_MANUAL_CHAPTERS.map((ch) => ch.title),
  ];

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim()) {
      toast.error('Décrivez votre objectif avant de générer les prompts.');
      return;
    }

    setLoading(true);
    setLastNotice('');
    try {
      const res = await apiFetch('/api/super-admin/ai/generate-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          category,
          moduleName,
          targetAudience,
          tone,
          language,
          detailLevel,
          count,
          extraContext: extraContext.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.prompts) {
        throw new Error(json?.error || `Échec de la génération (${res.status}).`);
      }

      const prompts: GeneratedPromptItem[] = json.prompts;
      const src: 'gemini' | 'fallback' = json.source === 'gemini' ? 'gemini' : 'fallback';
      setResults(prompts);
      setLastSource(src);
      setLastModel(json.model || '');
      setLastNotice(json.notice || '');

      const entry: PromptHistoryEntry = {
        id: `${Date.now()}`,
        createdAt: new Date().toISOString(),
        topic: topic.trim(),
        category,
        moduleName,
        source: src,
        prompts,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 15));

      toast.success(
        src === 'gemini'
          ? `${prompts.length} prompt(s) généré(s) par l’IA.`
          : `${prompts.length} modèle(s) de prompt généré(s) localement.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la génération des prompts.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, key: string, label = 'Prompt copié !') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(key);
      toast.success(label);
      setTimeout(() => setCopiedIdx((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error('Impossible de copier automatiquement.');
    }
  };

  const downloadPromptFile = (item: GeneratedPromptItem, ext: 'md' | 'txt') => {
    const content = [
      `# ${item.title}`,
      `Catégorie : ${category}`,
      `Module : ${moduleName}`,
      `Angle : ${item.angle}`,
      '',
      '## Prompt',
      item.prompt,
      item.useCase ? `\n## Cas d'usage\n${item.useCase}` : '',
      item.variables.length ? `\n## Variables à personnaliser\n${item.variables.map((v) => `- ${v}`).join('\n')}` : '',
      item.tips.length ? `\n## Conseils\n${item.tips.map((t) => `- ${t}`).join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const safe = item.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'prompt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safe}.${ext}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch {}
      try { URL.revokeObjectURL(url); } catch {}
    }, 1000);
    toast.success(`Fichier .${ext} téléchargé.`);
  };

  const loadFromHistory = (entry: PromptHistoryEntry) => {
    setTopic(entry.topic);
    setCategory(entry.category);
    setModuleName(entry.moduleName);
    setResults(entry.prompts);
    setLastSource(entry.source);
    setLastModel(entry.source === 'gemini' ? 'gemini' : 'local-template');
    setLastNotice('');
    toast.success('Prompt rechargé depuis l’historique.');
  };

  const deleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-[#013efb] text-white p-6 md:p-8 shadow-xl border border-indigo-900/50">
        <div className="absolute -top-12 right-0 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-400 text-slate-950">
                <Crown size={13} />
                Exclusif Super Admin
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15 border border-white/20 text-sky-100">
                <Sparkles size={12} />
                Propulsé par IA
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-3">
              <Wand2 className="w-7 h-7 sm:w-8 sm:h-8 text-amber-300 shrink-0" />
              <span>Générateur de Prompts IA — MégafixaEduc Pro</span>
            </h1>

            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              Générez des prompts experts prêts à copier-coller sur n’importe quel module de l’application : nouvelles fonctionnalités, corrections de bugs, présentation commerciale, support client, formation ou audit sécurité.
            </p>
          </div>

          <Link
            to="/super-admin/manuel"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs transition shrink-0"
          >
            <BookOpen size={15} />
            <span>Ouvrir le Manuel PDF</span>
          </Link>
        </div>
      </div>

      {/* Quick Starters */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-600">
          <Lightbulb size={14} className="text-amber-500" />
          <span>Exemples rapides</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {QUICK_IDEAS.map((idea) => (
            <button
              key={idea.label}
              type="button"
              onClick={() => {
                setCategory(idea.category);
                setModuleName(idea.moduleName);
                setTopic(idea.topic);
                toast.success('Exemple pré-rempli.');
              }}
              className="text-left p-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-blue-50/70 hover:border-blue-300 transition cursor-pointer"
            >
              <p className="text-xs font-black text-slate-900">{idea.label}</p>
              <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{idea.topic}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form */}
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-black text-slate-800 mb-1.5">
              Décrivez votre besoin ou objectif *
            </label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={4}
              placeholder="Ex : Rédige un prompt pour concevoir un système de relance automatique des impayés de scolarité par SMS et WhatsApp 5 jours avant l'échéance d'une tranche..."
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catégorie / Objectif</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Module ciblé</label>
              <select
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
              >
                {moduleOptions.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Audience / Outil IA cible</label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
              >
                {AUDIENCES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ton souhaité</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
              >
                {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Langue</label>
              <div className="grid grid-cols-2 gap-2">
                {(['Français', 'Anglais'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      language === lang
                        ? 'bg-[#172554] text-white border-[#172554]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Détail</label>
                <select
                  value={detailLevel}
                  onChange={(e) => setDetailLevel(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                >
                  {DETAIL_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Variantes</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value) as 1 | 2 | 3)}
                  className="w-full px-2.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                >
                  <option value={1}>1 prompt</option>
                  <option value={2}>2 prompts</option>
                  <option value={3}>3 prompts</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Contraintes ou précisions supplémentaires (optionnel)
            </label>
            <textarea
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              rows={2}
              placeholder="Ex : Ne pas casser la compatibilité mobile, inclure des critères d'acceptation, mentionner les paiements FCFA..."
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#013efb]/30"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-slate-500">
              Le contexte complet de MégafixaEduc Pro est automatiquement injecté côté serveur.
            </p>
            <button
              type="submit"
              disabled={loading || !topic.trim()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#013efb] to-indigo-700 hover:brightness-110 text-white font-black text-sm shadow-md transition cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              <span>{loading ? 'Génération IA en cours...' : 'Générer les prompts'}</span>
            </button>
          </div>
        </form>

        {/* History Panel */}
        <aside className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 flex flex-col max-h-[560px]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <History size={16} className="text-[#013efb]" />
              Historique récent ({history.length})
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Vider
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-400">
              <Wand2 size={32} className="mb-2 opacity-30" />
              <p className="text-xs font-semibold">Aucun prompt enregistré</p>
              <p className="text-[11px] mt-1">Vos dernières générations apparaîtront ici.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 mt-1">
              {history.map((h) => (
                <div key={h.id} className="py-3 flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => loadFromHistory(h)}
                    className="text-left min-w-0 flex-1 group cursor-pointer"
                  >
                    <p className="text-xs font-bold text-slate-900 group-hover:text-[#013efb] line-clamp-2">
                      {h.topic}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                      <span>{h.category.split('&')[0].trim()}</span>
                      <span>•</span>
                      <span>{h.prompts.length} prompt(s)</span>
                      <span>•</span>
                      <span>{new Date(h.createdAt).toLocaleDateString('fr-FR')}</span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(h.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    title="Supprimer de l'historique"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">
                Prompts générés ({results.length})
              </h2>
              {lastSource === 'gemini' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <Sparkles size={12} />
                  IA Gemini ({lastModel || 'direct'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                  <AlertCircle size={12} />
                  Modèle local de secours
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Régénérer</span>
            </button>
          </div>

          {lastNotice && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <span>{lastNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {results.map((item, idx) => {
              const copyKey = `prompt_${idx}`;
              const fullCopyKey = `full_${idx}`;
              const fullText = [
                item.prompt,
                item.tips.length ? `\n\nConseils :\n${item.tips.map((t) => `- ${t}`).join('\n')}` : '',
              ].join('');
              return (
                <div
                  key={`${item.title}_${idx}`}
                  className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#172554] text-white text-[10px] font-black">
                          #{idx + 1}
                        </span>
                        <h3 className="text-sm sm:text-base font-black text-slate-900">{item.title}</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                          {item.angle}
                        </span>
                      </div>
                      {item.useCase && (
                        <p className="text-[11px] text-slate-600 mt-1">{item.useCase}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(item.prompt, copyKey)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#013efb] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {copiedIdx === copyKey ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedIdx === copyKey ? 'Copié' : 'Copier'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(fullText, fullCopyKey, 'Prompt + conseils copiés !')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                      >
                        {copiedIdx === fullCopyKey ? <Check size={14} /> : <Copy size={14} />}
                        <span>+ Conseils</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPromptFile(item, 'md')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        <Download size={14} />
                        <span>.MD</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-2xl p-4 leading-relaxed">
                      {item.prompt}
                    </pre>

                    {item.variables.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-500 mr-1">
                          <Tag size={12} /> Variables :
                        </span>
                        {item.variables.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => copyText(v, `var_${idx}_${v}`, `Variable ${v} copiée !`)}
                            className="px-2.5 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-mono text-[11px] font-bold cursor-pointer"
                            title="Cliquer pour copier"
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    )}

                    {item.tips.length > 0 && (
                      <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-3.5 space-y-1.5">
                        <p className="text-[11px] font-black uppercase tracking-wider text-[#172554] flex items-center gap-1.5">
                          <Lightbulb size={13} className="text-amber-500" /> Conseils d’utilisation
                        </p>
                        <ul className="space-y-1">
                          {item.tips.map((t, i) => (
                            <li key={i} className="text-xs text-slate-800">• {t}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
