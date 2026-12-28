import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../utils/api';
import {
  Info,
  Loader2,
  Sparkles,
  AlertTriangle,
  Lock,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';

export default function AISettingsTab() {
  const [loading, setLoading] = useState(true);
  const [hasGemini, setHasGemini] = useState<boolean>(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/providers');
      if (res.ok) {
        const data = await res.json();
        setHasGemini(Boolean(data?.hasGemini));
      }
    } catch (error) {
      console.error("Error fetching AI provider status:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-slate-500 font-medium animate-pulse text-sm">Chargement du statut Gemini...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 p-6 rounded-3xl text-white shadow-xl border border-white/5 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <Sparkles size={120} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20">
                <Sparkles className="text-amber-300" size={24} />
              </div>
              <h2 className="text-xl font-black uppercase tracking-tight">Google Gemini</h2>
            </div>
            <p className="text-slate-300 text-sm leading-relaxed">
              Le Laboratoire IA et l'assistant pédagogique de la plateforme utilisent exclusivement <strong>Google Gemini</strong> (modèle rapide <strong>Gemini 3.5 Flash Lite</strong> par défaut).
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 px-4 py-3 rounded-2xl border border-white/10 backdrop-blur-sm">
            <div className="space-y-0.5">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Statut Google Gemini</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${hasGemini ? 'bg-emerald-400' : 'bg-rose-400 animate-pulse'}`}></div>
                <span className="text-xs font-bold">{hasGemini ? 'Connecté (Serveur)' : 'Non Détecté'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Gemini Status Card */}
      <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center border border-indigo-100 shadow-sm">
              <Sparkles className="text-indigo-600" size={20} />
            </div>
            <div>
              <h3 className="font-bold text-indigo-900 text-sm">Moteur actif : Google Gemini</h3>
              <p className="text-xs text-indigo-600">Gemini 3.5 Flash Lite (rapide) & Gemini Helium</p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchStatus}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-indigo-700 text-xs font-bold rounded-xl border border-indigo-100 hover:bg-indigo-100/50 transition-colors"
          >
            <RefreshCw size={12} /> Actualiser
          </button>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-indigo-100 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-900">Connexion au serveur</span>
            <span className={`flex items-center gap-1 text-[10px] font-black ${hasGemini ? 'text-emerald-600' : 'text-rose-600'}`}>
              {hasGemini && <CheckCircle2 size={12} />}
              {hasGemini ? 'OPÉRATIONNEL' : 'NON CONFIGURÉ'}
            </span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className={`h-full transition-all ${hasGemini ? 'bg-emerald-500 w-full' : 'bg-rose-500 w-0'}`}></div>
          </div>
        </div>

        <div className="p-4 bg-indigo-100/50 rounded-2xl space-y-2">
          <h4 className="text-xs font-black uppercase text-indigo-800 tracking-widest flex items-center gap-2">
            <Info size={14} /> Fonctionnement
          </h4>
          <p className="text-xs text-indigo-800 leading-relaxed">
            Gemini est géré côté serveur via la variable d'environnement <strong>GEMINI_API_KEY</strong> (aucune clé n'est exposée aux utilisateurs dans le navigateur).
          </p>
        </div>

        {!hasGemini && (
          <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex gap-3">
            <AlertTriangle className="text-rose-500 shrink-0" size={18} />
            <div className="space-y-1">
              <p className="text-xs font-black text-rose-800 uppercase">Action requise sur le serveur</p>
              <p className="text-xs text-rose-700 leading-relaxed">
                L'accès à Gemini n'est pas détecté. Ajoutez la variable <strong>GEMINI_API_KEY</strong> dans les variables d'environnement de votre serveur (Render / Settings &gt; Secrets), sans espaces ni guillemets, puis redéployez le service.
              </p>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-indigo-200 flex items-center gap-2 text-[10px] text-indigo-600 font-medium">
          <Lock size={12} /> Gestion centralisée côté serveur
        </div>
      </div>
    </div>
  );
}
