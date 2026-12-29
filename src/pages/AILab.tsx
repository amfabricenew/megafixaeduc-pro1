import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Image as ImageIcon, 
  Video, 
  MapPin, 
  Mic, 
  Send, 
  Loader2, 
  Download, 
  Info, 
  Trash2, 
  AlertCircle, 
  X,
  Zap,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import toast from 'react-hot-toast';

export default function AILab() {
  const [geminiModel, setGeminiModel] = useState('gemini-3.5-flash-lite');
  const [providerConfig, setProviderConfig] = useState<{
    hasGemini?: boolean;
    schoolName?: string | null;
    isSchoolAccount?: boolean;
  } | null>(null);
  const [aiEmail, setAiEmail] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = user.role === 'admin' || user.role === 'super_admin' || user.role === 'direction';

  const [activeTab, setActiveTab] = useState<'image' | 'video' | 'maps' | 'voice'>('voice');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mapsQuery, setMapsQuery] = useState('');
  const [mapsResult, setMapsResult] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [voiceInput, setVoiceInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatHistory, loading]);

  // Fetch AI providers status on mount
  useEffect(() => {
    async function loadProviders() {
      try {
        const res = await apiFetch('/api/ai/providers');
        if (res.ok) {
          const data = await res.json();
          setProviderConfig(data);
          if (data.aiEmail) {
            setAiEmail(data.aiEmail);
          }
        }
      } catch (err) {
        console.warn("Could not load AI providers status", err);
      }
    }
    loadProviders();
  }, []);

  const saveSchoolConfig = async () => {
    setIsSavingConfig(true);
    try {
      const res = await apiFetch('/api/ai/school-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai_provider: 'gemini', ai_email: aiEmail })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message);
        setShowConfig(false);
      } else {
        toast.error(data.error || "Erreur lors de la sauvegarde");
      }
    } catch (err) {
      toast.error("Erreur réseau");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const activeModel = geminiModel;

  const sendVoiceMessage = async () => {
    if (loading || !voiceInput.trim()) return;
    const inputMsg = voiceInput.trim();
    const cleanHistory = chatHistory.filter((item) => !item.isError);
    const newMessage = { 
      role: 'user', 
      parts: [{ text: inputMsg }] 
    };
    setChatHistory(prev => [...prev, newMessage]);
    setVoiceInput('');
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/ai/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: inputMsg, 
          history: cleanHistory,
          provider: 'gemini',
          model: activeModel
        })
      });
      const data = await res.json();
      const replyText = typeof data?.text === 'string' ? data.text.trim() : '';
      if (res.ok && data?.success && replyText) {
        setChatHistory(prev => [
          ...prev, 
          { 
            role: 'model', 
            parts: [{ text: replyText }],
            provider: 'gemini',
            model: data.model || activeModel
          }
        ]);
        // Speak the response without letting browser TTS issues break the chat
        try {
          if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(replyText);
            utterance.lang = 'fr-FR';
            window.speechSynthesis.speak(utterance);
          }
        } catch {
          // Ignore speech synthesis errors
        }
      } else {
        const msg = data?.error || "Aucune réponse reçue de Gemini. Veuillez réessayer.";
        setErrorMessage(msg);
        setChatHistory(prev => [
          ...prev,
          {
            role: 'model',
            isError: true,
            parts: [{ text: msg }],
            provider: 'gemini',
            model: activeModel
          }
        ]);
        toast.error(msg);
      }
    } catch (error: any) {
      const msg = error?.message || 'Erreur réseau';
      setErrorMessage(msg);
      setChatHistory(prev => [
        ...prev,
        {
          role: 'model',
          isError: true,
          parts: [{ text: msg }],
          provider: 'gemini',
          model: activeModel
        }
      ]);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const generateImage = async () => {
    if (!prompt.trim()) return toast.error('Veuillez entrer une description (prompt)');
    setLoading(true);
    setResult(null);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/ai/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Rédige un prompt optimisé pour créer une image au format ${aspectRatio} à partir de cette idée : ${prompt.trim()}`,
          history: [],
          mode: 'image_prompt',
          model: activeModel
        })
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.text) {
        setResult(data.text);
        toast.success('Prompt visuel optimisé prêt !');
      } else {
        const msg = data?.error || 'Impossible de générer le prompt visuel.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error: any) {
      const msg = error?.message || 'Erreur réseau';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const generateVideo = async () => {
    if (!prompt.trim()) return toast.error('Veuillez entrer une description de la vidéo');
    setLoading(true);
    setResult(null);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/ai/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Rédige un script vidéo et storyboard au format ${aspectRatio} à partir de cette idée : ${prompt.trim()}`,
          history: [],
          mode: 'video_script',
          model: activeModel
        })
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.text) {
        setResult(data.text);
        toast.success('Script & storyboard vidéo prêts !');
      } else {
        const msg = data?.error || 'Impossible de générer le script vidéo.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error: any) {
      const msg = error?.message || 'Erreur réseau';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const askMaps = async () => {
    if (!mapsQuery.trim()) return toast.error('Veuillez entrer une question');
    setLoading(true);
    setMapsResult(null);
    setErrorMessage(null);
    try {
      const res = await apiFetch('/api/ai/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: mapsQuery.trim(),
          history: [],
          mode: 'maps',
          model: activeModel
        })
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.text) {
        setMapsResult(data.text);
      } else {
        const msg = data?.error || 'Échec de la requête';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error: any) {
      const msg = error?.message || 'Erreur réseau';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyResult = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      toast.success('Texte copié dans le presse-papiers');
    } catch {
      toast.error('Impossible de copier automatiquement');
    }
  };

  const PRESETS = [
    "Élèves en uniforme officiel souriants dans une bibliothèque moderne et lumineuse",
    "Remise solennelle des diplômes de fin d'année avec toges et écharpes scolaires",
    "Laboratoire de sciences moderne avec élèves en blouse blanche examinant des éprouvettes",
    "Cour de récréation verdoyante avec complexe scolaire moderne au coucher du soleil"
  ];

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0 max-w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 min-w-0">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2 leading-tight">
            <Sparkles className="text-amber-500 shrink-0" />
            <span className="min-w-0">Laboratoire d'Intelligence Artificielle</span>
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Assistant pédagogique propulsé par <strong>Google Gemini</strong> pour vos échanges, questions et préparations de cours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto">
          {isAdmin && (
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
            >
              <RefreshCw size={14} className={isSavingConfig ? 'animate-spin' : ''} />
              {showConfig ? 'Masquer Config' : 'Configurer le client IA'}
            </button>
          )}
          {/* Quick Model Indicator */}
          <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700 max-w-full">
            <span className={`w-2 h-2 rounded-full shrink-0 ${providerConfig && !providerConfig.hasGemini ? 'bg-rose-500' : 'bg-emerald-500 animate-pulse'}`}></span>
            <span>Moteur actif :</span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-indigo-600 text-white truncate max-w-full">
              Gemini ({geminiModel})
            </span>
          </div>
        </div>
      </div>

      {/* Persistence Configuration Panel (Visible only when showConfig is true) */}
      {isAdmin && showConfig && (
        <div className="bg-primary/5 border border-primary/20 p-5 rounded-3xl shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex flex-col md:flex-row items-end gap-4">
            <div className="flex-1 space-y-4 w-full">
              <div className="flex items-center gap-2 mb-1">
                <Info size={16} className="text-primary" />
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Paramètres Google Gemini</h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">
                    Email de contact de l'établissement
                  </label>
                  <input
                    type="email"
                    value={aiEmail}
                    onChange={(e) => setAiEmail(e.target.value)}
                    placeholder="exemple@ecole.com"
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">
                    Statut serveur Gemini
                  </label>
                  <div className={`w-full p-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                    providerConfig?.hasGemini
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${providerConfig?.hasGemini ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                    <span>
                      {providerConfig?.hasGemini
                        ? 'Clé GEMINI_API_KEY détectée sur le serveur'
                        : 'GEMINI_API_KEY absente sur le serveur'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={saveSchoolConfig}
              disabled={isSavingConfig}
              className="w-full md:w-auto px-6 py-2.5 bg-primary text-white font-black text-sm rounded-xl shadow-md hover:bg-primary/90 transition-all flex items-center justify-center gap-2 whitespace-nowrap md:min-w-[140px]"
            >
              {isSavingConfig ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              <span>Sauvegarder</span>
            </button>
          </div>
        </div>
      )}

      {/* AI Engine & Model Selector Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-4 sm:p-5 rounded-2xl sm:rounded-3xl text-white shadow-lg border border-slate-700 overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 min-w-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Zap className="text-amber-400 shrink-0" size={18} />
              <span className="text-xs font-black uppercase tracking-widest text-slate-300">Moteur Google Gemini</span>
            </div>
            <p className="text-xs text-slate-400">
              Choisissez la variante Gemini utilisée pour vos discussions pédagogiques et administratives.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto min-w-0">
            {providerConfig?.isSchoolAccount && providerConfig?.schoolName && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-bold max-w-full">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                <span className="truncate max-w-[220px]" title={providerConfig.schoolName}>
                  Contexte : {providerConfig.schoolName}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-black shadow-md shadow-indigo-500/30 shrink-0">
              <Sparkles size={15} className="text-amber-300 shrink-0" />
              <span>Google Gemini</span>
              <CheckCircle2 size={14} className="text-white shrink-0" />
            </div>

            {/* Model Sub-Select */}
            <div className="flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-2xl border border-white/10 w-full sm:w-auto min-w-0">
              <span className="text-[11px] font-bold text-slate-400 shrink-0">Variante :</span>
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="bg-transparent text-xs font-bold text-indigo-300 outline-none cursor-pointer py-1 flex-1 min-w-0 max-w-full truncate"
              >
                <option value="gemini-3.5-flash-lite" className="bg-slate-900 text-white">Gemini 3.5 Flash Lite (Rapide & Recommandé)</option>
                <option value="gemini-helium" className="bg-slate-900 text-white">Gemini Helium (Équilibré, bascule auto si lent)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 sm:gap-2 p-1 bg-slate-100 rounded-2xl w-full max-w-full overflow-x-auto scrollbar-hide sm:flex-wrap sm:w-fit">
        <button
          onClick={() => { setActiveTab('voice'); setErrorMessage(null); }}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${activeTab === 'voice' ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          <Mic size={18} />
          <span>Conversation Live & Texte</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
            Gemini
          </span>
        </button>

        <button
          onClick={() => { setActiveTab('image'); setResult(null); setErrorMessage(null); }}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${activeTab === 'image' ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          <ImageIcon size={18} />
          <span>Prompts d'Images</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
            Gratuit
          </span>
        </button>

        <button
          onClick={() => { setActiveTab('video'); setResult(null); setErrorMessage(null); }}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${activeTab === 'video' ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          <Video size={18} />
          <span>Scripts Vidéo</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-semibold">
            Gratuit
          </span>
        </button>

        <button
          onClick={() => { setActiveTab('maps'); setErrorMessage(null); }}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${activeTab === 'maps' ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          <MapPin size={18} />
          <span>Localisation & Trajets</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">Inclus</span>
        </button>
      </div>

      {/* Missing GEMINI_API_KEY Notice */}
      {providerConfig && !providerConfig.hasGemini && (
        <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex items-start gap-3 text-rose-900 shadow-sm">
          <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={20} />
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-rose-800">Clé Gemini non détectée sur le serveur</h4>
            <p className="text-sm mt-0.5 text-rose-800 leading-relaxed">
              Vérifiez que la variable d'environnement <strong>GEMINI_API_KEY</strong> est bien ajoutée sur votre serveur (sans espaces ni guillemets) puis redémarrez le service.
            </p>
          </div>
        </div>
      )}

      {/* Error Notice Alert */}
      {errorMessage && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start justify-between gap-3 text-amber-900 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={20} />
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-800">Information Gemini</h4>
              <p className="text-sm mt-0.5 text-amber-800 leading-relaxed">{errorMessage}</p>
              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-xs font-bold text-amber-700 hover:text-amber-900 px-2 py-1.5"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-amber-500 hover:text-amber-800 p-1">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Grid Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Input Panel */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            {activeTab === 'image' || activeTab === 'video' ? (
              <div className="space-y-4">
                <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-2xl text-[11px] text-indigo-800 leading-relaxed">
                  <strong>Mode gratuit actif :</strong> Le rendu automatique d'images et de vidéos nécessite une clé Gemini payante. Ici, Gemini rédige gratuitement vos <strong>{activeTab === 'image' ? 'prompts visuels optimisés' : 'scripts et storyboards vidéo'}</strong> adaptés à votre école.
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">
                      Description (Prompt)
                    </label>
                    <span className="text-[10px] font-bold text-slate-400">
                      {activeTab === 'image' ? 'Assistant Prompt Image' : 'Assistant Script Vidéo'}
                    </span>
                  </div>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={activeTab === 'image' ? "Un élève assis dans une bibliothèque moderne et lumineuse..." : "Présentation de notre établissement scolaire en vidéo de 20 secondes..."}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none h-32 resize-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPrompt(preset)}
                        className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-lg transition-colors text-left truncate max-w-full"
                      >
                        💡 {preset.slice(0, 40)}...
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Format cible (Ratio)</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none font-medium"
                  >
                    <option value="1:1">Carré (1:1)</option>
                    <option value="16:9">Paysage panoramique (16:9)</option>
                    <option value="9:16">Portrait mobile (9:16)</option>
                  </select>
                </div>

                <button
                  onClick={activeTab === 'image' ? generateImage : generateVideo}
                  disabled={loading}
                  className="w-full py-4 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-lg bg-primary hover:bg-primary/90 shadow-primary/20"
                >
                  {loading ? <Loader2 className="animate-spin" /> : <Sparkles size={20} />}
                  <span>
                    {loading
                      ? 'Rédaction en cours...'
                      : activeTab === 'image'
                        ? 'Optimiser le prompt image'
                        : 'Rédiger le script & storyboard'}
                  </span>
                </button>
              </div>
            ) : activeTab === 'maps' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Votre question d'orientation</label>
                  <textarea
                    value={mapsQuery}
                    onChange={(e) => setMapsQuery(e.target.value)}
                    placeholder="Quels sont les meilleurs trajets sécurisés pour rejoindre l'école ?"
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none h-32 resize-none"
                  />
                </div>
                <button
                  onClick={askMaps}
                  disabled={loading}
                  className="w-full py-4 bg-primary text-white font-bold rounded-2xl flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-50 shadow-lg shadow-primary/20"
                >
                  {loading ? <Loader2 className="animate-spin" /> : <MapPin size={20} />}
                  <span>{loading ? 'Recherche en cours...' : 'Consulter (Gemini Maps)'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto animate-pulse mb-2 bg-primary/10 text-primary">
                  <Mic size={32} />
                </div>

                <div className="text-center">
                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-indigo-100 text-indigo-800">
                    Assistant Gemini ({geminiModel})
                  </span>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Message pour l'assistant</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={voiceInput}
                      onChange={(e) => setVoiceInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !loading && sendVoiceMessage()}
                      placeholder="Posez une question pédagogique ou administrative..."
                      className="flex-1 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      onClick={sendVoiceMessage}
                      disabled={loading || !voiceInput.trim()}
                      className="p-3 text-white rounded-xl transition-all shadow-md bg-primary hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Send size={18} />
                    </button>
                  </div>
                </div>

                {chatHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => { setChatHistory([]); toast.success('Conversation réinitialisée'); }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-red-500 py-1 transition-colors"
                  >
                    <RefreshCw size={12} />
                    <span>Effacer l'historique de discussion</span>
                  </button>
                )}

                <p className="text-[10px] text-slate-500 text-center leading-relaxed">
                  Gemini répond par écrit et via la synthèse vocale intégrée au navigateur.
                </p>
              </div>
            )}
          </div>

          <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex items-start gap-3">
            <Info className="text-blue-500 shrink-0 mt-0.5" size={18} />
            <p className="text-[11px] text-blue-700 leading-relaxed">
              <strong>Google Gemini :</strong> Assistant pédagogique et administratif intégré avec réponse rapide via <strong>Gemini 3.5 Flash Lite</strong>.
            </p>
          </div>
        </div>

        {/* Right Preview Panel */}
        <div className="lg:col-span-2">
          <div className="bg-slate-900 rounded-3xl shadow-xl overflow-hidden min-h-[460px] flex flex-col border border-slate-800">
            {/* Window bar */}
            <div className="p-4 bg-slate-800/50 border-b border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                Aperçu et Interaction • Google Gemini
              </span>
              <div className="flex items-center gap-2">
                {result && (
                  <button 
                    onClick={handleCopyResult}
                    title="Copier le résultat"
                    className="px-2.5 py-1 text-[10px] font-bold bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                  >
                    Copier
                  </button>
                )}
              </div>
            </div>

            {/* Display Area */}
            <div className="flex-1 flex items-center justify-center p-6 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-800 via-slate-900 to-slate-950 overflow-hidden">
              {loading && !chatHistory.length ? (
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="w-12 h-12 animate-spin text-primary" />
                  <p className="text-slate-400 text-sm font-medium animate-pulse">
                    Gemini prépare votre résultat...
                  </p>
                </div>
              ) : activeTab === 'maps' && mapsResult ? (
                <div className="w-full max-w-2xl bg-white/5 backdrop-blur-md rounded-2xl p-6 text-slate-200 font-sans text-sm leading-relaxed border border-white/10 max-h-[420px] overflow-y-auto whitespace-pre-wrap">
                  <div className="flex items-center gap-2 mb-3 text-xs font-black text-emerald-400 uppercase tracking-widest">
                    <MapPin size={14} />
                    <span>Réponse Localisation & Trajets</span>
                  </div>
                  {mapsResult}
                </div>
              ) : activeTab === 'voice' ? (
                <div className="w-full h-full flex flex-col gap-4 overflow-y-auto max-h-[440px] custom-scrollbar p-2">
                  {chatHistory.map((msg, i) => (
                    <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      {msg.role === 'model' && (
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-400 border border-indigo-800">
                            🌟 Gemini
                          </span>
                          <span className="text-[10px] text-slate-500">{msg.model || ''}</span>
                        </div>
                      )}
                      <div className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user' 
                          ? 'bg-primary text-white rounded-tr-none' 
                          : msg.isError
                            ? 'bg-amber-950/70 text-amber-200 rounded-tl-none border border-amber-500/40'
                            : 'bg-slate-800 text-slate-200 rounded-tl-none border border-white/5'
                      }`}>
                        {msg.parts[0]?.text}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="flex flex-col items-start">
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-[10px] font-black text-slate-400">
                          🌟 Gemini répond...
                        </span>
                      </div>
                      <div className="bg-slate-800 p-3 rounded-2xl rounded-tl-none border border-white/5 flex gap-1.5">
                        <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </div>
                  )}

                  {!chatHistory.length && (
                    <div className="m-auto text-center space-y-4 py-8">
                      <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-white/10 bg-white/5 text-slate-600">
                        <Mic size={40} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-300 text-sm font-bold">
                          Conversation avec Gemini ({geminiModel})
                        </p>
                        <p className="text-slate-500 text-xs max-w-sm mx-auto">
                          {providerConfig?.isSchoolAccount && providerConfig?.schoolName
                            ? `Gemini tient automatiquement compte des informations de ${providerConfig.schoolName} (sauf pour vos questions sur MégafixaEduc Pro).`
                            : "Tapez votre message à gauche pour démarrer une session pédagogique interactive."}
                        </p>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              ) : result ? (
                <div className="w-full max-w-2xl bg-white/5 backdrop-blur-md rounded-2xl p-6 text-slate-200 font-sans text-sm leading-relaxed border border-white/10 max-h-[420px] overflow-y-auto whitespace-pre-wrap">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-black text-indigo-300 uppercase tracking-widest flex items-center gap-2">
                      <Sparkles size={14} />
                      {activeTab === 'image' ? 'Prompt Image Optimisé' : 'Script & Storyboard Vidéo'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyResult}
                      className="px-2.5 py-1 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors"
                    >
                      Copier
                    </button>
                  </div>
                  {result}
                </div>
              ) : (
                <div className="text-center space-y-4 py-8">
                  <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto text-slate-600 border border-white/10">
                    {activeTab === 'image' ? <ImageIcon size={40} /> : activeTab === 'video' ? <Video size={40} /> : <MapPin size={40} />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-slate-300 text-sm font-bold">
                      {activeTab === 'image'
                        ? 'Prêt à rédiger votre prompt visuel'
                        : activeTab === 'video'
                          ? 'Prêt à rédiger votre script vidéo'
                          : 'Prêt pour votre question de localisation'}
                    </p>
                    <p className="text-slate-500 text-xs">
                      Moteur actif : <strong>Google Gemini</strong>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
