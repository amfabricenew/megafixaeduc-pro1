import React, { useEffect, useMemo, useState } from 'react';
import { Award, Plus, RotateCcw, Save, Trash2, CheckCircle2, Sparkles, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../../utils/api';
import {
  AppreciationRule,
  formatAverage,
  getAppreciationFromRules,
  getDefaultAppreciationRules,
  normalizeAppreciationRules,
} from '../../utils/gradeAppreciations';

interface AppreciationRulesCardProps {
  gradingScale?: number;
  initialRules?: AppreciationRule[] | string | null;
  onSaved?: (rules: AppreciationRule[]) => void;
  compact?: boolean;
  readOnly?: boolean;
}

export default function AppreciationRulesCard({
  gradingScale = 20,
  initialRules,
  onSaved,
  compact = false,
  readOnly = false,
}: AppreciationRulesCardProps) {
  const [scale, setScale] = useState<number>(gradingScale > 0 ? gradingScale : 20);
  const [rules, setRules] = useState<AppreciationRule[]>(() =>
    normalizeAppreciationRules(initialRules, gradingScale)
  );
  const [isCustom, setIsCustom] = useState(false);
  const [loading, setLoading] = useState(!initialRules);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testMoy, setTestMoy] = useState<string>('9');

  useEffect(() => {
    let active = true;
    const loadRules = async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/school-info/appreciations');
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const resolvedScale = Number(json.gradingScale) > 0 ? Number(json.gradingScale) : gradingScale;
        setScale(resolvedScale);
        setRules(normalizeAppreciationRules(json.rules, resolvedScale));
        setIsCustom(Boolean(json.isCustom));
      } catch {
        if (active && initialRules) {
          setRules(normalizeAppreciationRules(initialRules, gradingScale));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadRules();
    return () => {
      active = false;
    };
  }, [gradingScale]);

  const sortedRules = useMemo(() => {
    return [...rules].sort((a, b) => Number(b.min) - Number(a.min));
  }, [rules]);

  const testResult = useMemo(() => {
    const parsed = Number(String(testMoy).replace(',', '.'));
    if (!Number.isFinite(parsed)) return null;
    return {
      formatted: formatAverage(parsed),
      appreciation: getAppreciationFromRules(parsed, rules, scale),
    };
  }, [testMoy, rules, scale]);

  const handleChangeRule = (index: number, field: 'min' | 'label', value: string) => {
    setRules((prev) =>
      prev.map((rule, idx) => {
        if (idx !== index) return rule;
        if (field === 'min') {
          const parsed = value === '' ? 0 : Number(value.replace(',', '.'));
          return { ...rule, min: Number.isFinite(parsed) ? parsed : rule.min };
        }
        return { ...rule, label: value };
      })
    );
  };

  const handleAddRule = () => {
    const lowest = rules.length > 0 ? Math.min(...rules.map((r) => Number(r.min) || 0)) : 10;
    const suggested = Math.max(0, Math.round((lowest > 0 ? lowest - 1 : 0) * 100) / 100);
    setRules((prev) => [...prev, { min: suggested, label: '' }]);
  };

  const handleRemoveRule = (index: number) => {
    if (rules.length <= 1) {
      toast.error("Vous devez conserver au moins une tranche d'appréciation.");
      return;
    }
    setRules((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async () => {
    const prepared = rules
      .map((r) => ({ min: Number(r.min), label: String(r.label || '').trim() }))
      .sort((a, b) => b.min - a.min);

    if (prepared.length === 0) {
      toast.error("Ajoutez au moins une tranche d'appréciation.");
      return;
    }
    const seen = new Set<number>();
    for (const r of prepared) {
      if (!Number.isFinite(r.min) || r.min < 0) {
        toast.error('Chaque seuil minimal doit être un nombre positif ou nul.');
        return;
      }
      if (!r.label) {
        toast.error("Veuillez saisir un libellé pour chaque tranche d'appréciation.");
        return;
      }
      const rounded = Math.round(r.min * 100) / 100;
      if (seen.has(rounded)) {
        toast.error(`Le seuil ${formatAverage(rounded)} est en double.`);
        return;
      }
      seen.add(rounded);
    }

    setSaving(true);
    try {
      const res = await apiFetch('/api/school-info/appreciations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: prepared }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || "Impossible d'enregistrer les appréciations.");
      }
      const savedRules = normalizeAppreciationRules(json.rules, scale);
      setRules(savedRules);
      setIsCustom(true);
      onSaved?.(savedRules);
      toast.success('Appréciations enregistrées et appliquées à toutes les moyennes.');
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await apiFetch('/api/school-info/appreciations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: null }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || 'Impossible de réinitialiser les appréciations.');
      }
      const defaultRules = getDefaultAppreciationRules(scale);
      setRules(defaultRules);
      setIsCustom(false);
      onSaved?.(defaultRules);
      toast.success('Barème d’appréciations par défaut restauré.');
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la réinitialisation.');
    } finally {
      setResetting(false);
    }
  };

  const getRangeHint = (rule: AppreciationRule, idx: number, list: AppreciationRule[]) => {
    const minStr = formatAverage(rule.min);
    if (idx === 0) return `≥ ${minStr} / ${scale}`;
    const upper = list[idx - 1].min;
    return `de ${minStr} à < ${formatAverage(upper)}`;
  };

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Award size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-900">
                Barème des appréciations des notes et moyennes
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isCustom
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {isCustom ? 'Personnalisé' : 'Par défaut'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Les règles définies ici s’appliquent automatiquement aux moyennes dans la grille de notes,
              les bulletins officiels PDF et l’espace parent. Barème actif : /{scale}.
            </p>
          </div>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              disabled={loading || resetting || saving}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {resetting ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
              Par défaut
            </button>
            <button
              type="button"
              onClick={handleAddRule}
              disabled={loading || saving}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus size={14} />
              Ajouter
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin text-indigo-600" />
          Chargement du barème d’appréciations...
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2.5 text-left font-bold">Seuil minimal</th>
                  <th className="px-3 py-2.5 text-left font-bold">Plage couverte</th>
                  <th className="px-3 py-2.5 text-left font-bold">Appréciation affichée</th>
                  {!readOnly && <th className="px-3 py-2.5 text-right font-bold w-16">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rules.map((rule, idx) => {
                  const sortedIdx = sortedRules.findIndex(
                    (s) => s.min === rule.min && s.label === rule.label
                  );
                  return (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 w-32">
                        <input
                          type="number"
                          step="0.25"
                          min={0}
                          max={scale}
                          disabled={readOnly}
                          value={rule.min}
                          onChange={(e) => handleChangeRule(idx, 'min', e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2 text-xs font-medium text-slate-500 whitespace-nowrap">
                        {sortedIdx >= 0 ? getRangeHint(sortedRules[sortedIdx], sortedIdx, sortedRules) : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          maxLength={60}
                          disabled={readOnly}
                          value={rule.label}
                          placeholder="Ex: Insuffisant"
                          onChange={(e) => handleChangeRule(idx, 'label', e.target.value)}
                          className="w-full min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-100"
                        />
                      </td>
                      {!readOnly && (
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRule(idx)}
                            title="Supprimer cette tranche"
                            className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Sparkles size={15} className="text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Tester une moyenne :</span>
              <input
                type="text"
                value={testMoy}
                onChange={(e) => setTestMoy(e.target.value)}
                placeholder="ex: 9 ou 4,5"
                className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
              />
              {testResult && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-xs font-bold text-indigo-700">
                  <CheckCircle2 size={13} />
                  {testResult.formatted}/{scale} → {testResult.appreciation}
                </span>
              )}
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || resetting}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Enregistrer les appréciations
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
