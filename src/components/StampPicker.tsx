import React, { useEffect, useState } from 'react';
import { Stamp, Check, Ban, ExternalLink, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useAuth } from '../contexts/AuthContext';

export interface SavedStampItem {
  id: number;
  nom: string;
  template: string;
  color: string;
  image_data: string;
  is_default: boolean;
}

interface StampPickerProps {
  value: string | null | undefined;
  onChange: (imageData: string | null) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
  emptyOptionLabel?: string;
  className?: string;
}

const STAMP_MANAGER_ROLES = new Set(['admin', 'fonde', 'fondateur', 'super_admin', 'direction']);

export default function StampPicker({
  value,
  onChange,
  label = 'Cachet électronique (optionnel)',
  helperText = 'Choisissez un cachet de votre bibliothèque ou laissez sans cachet.',
  compact = false,
  emptyOptionLabel = 'Aucun cachet',
  className = '',
}: StampPickerProps) {
  const { user } = useAuth();
  const [stamps, setStamps] = useState<SavedStampItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const canManageStamps = STAMP_MANAGER_ROLES.has(String(user?.role || '').toLowerCase());

  const loadStamps = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await apiFetch('/api/school-stamps');
      if (!res.ok) {
        if (res.status !== 403) setError(true);
        setStamps([]);
        return;
      }
      const data = await res.json();
      setStamps(Array.isArray(data) ? data : []);
    } catch {
      setError(true);
      setStamps([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStamps();
    const handler = () => loadStamps();
    window.addEventListener('schoolInfoChanged', handler);
    return () => window.removeEventListener('schoolInfoChanged', handler);
  }, []);

  if (loading) {
    return (
      <div className={`flex items-center gap-2 text-xs text-slate-500 py-1.5 ${className}`}>
        <Loader2 size={14} className="animate-spin text-slate-400" />
        <span>Chargement des cachets...</span>
      </div>
    );
  }

  if (error) {
    return null;
  }

  if (stamps.length === 0) {
    if (!canManageStamps) return null;
    return (
      <div className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 ${className}`}>
        <div className="flex items-center gap-2 min-w-0">
          <Stamp size={14} className="text-slate-400 shrink-0" />
          <span className="text-xs text-slate-500 truncate">Aucun cachet enregistré dans la bibliothèque.</span>
        </div>
        <Link
          to="/ecole?tab=cachet"
          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 shrink-0"
        >
          <span>Créer</span>
          <ExternalLink size={12} />
        </Link>
      </div>
    );
  }

  if (compact) {
    const selectedStamp = value ? stamps.find(s => s.image_data === value) : null;
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <Stamp size={14} className="text-slate-500 shrink-0" />
        <select
          value={selectedStamp ? String(selectedStamp.id) : ''}
          onChange={(e) => {
            const id = e.target.value;
            if (!id) {
              onChange(null);
              return;
            }
            const found = stamps.find(s => String(s.id) === id);
            onChange(found ? found.image_data : null);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary max-w-[200px]"
          title={label}
        >
          <option value="">{emptyOptionLabel}</option>
          {stamps.map((stamp) => (
            <option key={stamp.id} value={String(stamp.id)}>
              {stamp.nom}{stamp.is_default ? ' (Officiel)' : ''}
            </option>
          ))}
        </select>
        {selectedStamp && (
          <img
            src={selectedStamp.image_data}
            alt={selectedStamp.nom}
            className="w-7 h-7 object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0"
          />
        )}
      </div>
    );
  }

  const isNoneSelected = !value;

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Stamp size={14} className="text-slate-500 shrink-0" />
            <span>{label}</span>
          </div>
          {helperText && <p className="text-[11px] text-slate-500 mt-0.5">{helperText}</p>}
        </div>
        {canManageStamps && (
          <Link
            to="/ecole?tab=cachet"
            className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1 shrink-0"
          >
            <span>Bibliothèque</span>
            <ExternalLink size={11} />
          </Link>
        )}
      </div>

      <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onChange(null)}
          className={`flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-lg border text-center shrink-0 min-w-[92px] transition-colors cursor-pointer ${
            isNoneSelected
              ? 'border-primary bg-primary/5 text-primary'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Ban size={18} className={isNoneSelected ? 'text-primary' : 'text-slate-400'} />
          <span className="text-[11px] font-medium leading-tight">{emptyOptionLabel}</span>
        </button>

        {stamps.map((stamp) => {
          const isSelected = value === stamp.image_data;
          return (
            <button
              key={stamp.id}
              type="button"
              onClick={() => onChange(isSelected ? null : stamp.image_data)}
              className={`relative flex flex-col items-center gap-1 px-2.5 py-2 rounded-lg border shrink-0 min-w-[104px] max-w-[132px] transition-colors cursor-pointer ${
                isSelected
                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
              title={stamp.nom}
            >
              {isSelected && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center">
                  <Check size={10} />
                </span>
              )}
              <div className="w-12 h-10 flex items-center justify-center bg-slate-50 rounded border border-slate-100 overflow-hidden p-0.5">
                <img
                  src={stamp.image_data}
                  alt={stamp.nom}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-700 truncate w-full text-center">
                {stamp.nom}
              </span>
              {stamp.is_default && (
                <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide leading-none">
                  Officiel
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
