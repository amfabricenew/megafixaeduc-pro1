import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Calendar, 
  CheckSquare, 
  FileText, 
  FileSpreadsheet, 
  Mail, 
  LogOut, 
  ShieldCheck, 
  Sparkles,
  Layers,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import {
  connectWorkspace,
  disconnectWorkspace,
  initWorkspaceAuth,
  onWorkspaceAuthExpired,
  setWorkspaceAccessToken,
  isUnauthorizedDomainError,
  getWorkspaceFirebaseSettingsUrl,
  type WorkspaceUser
} from '../lib/google-workspace';
import { GoogleCalendarView } from '../components/workspace/GoogleCalendarView';
import { GoogleTasksView } from '../components/workspace/GoogleTasksView';
import { GoogleDocsView } from '../components/workspace/GoogleDocsView';
import { GoogleSheetsView } from '../components/workspace/GoogleSheetsView';
import GmailInboxView from '../components/GmailInboxView';
import { toast } from 'react-hot-toast';

export const WorkspacePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'calendar';
  const [activeTab, setActiveTab] = useState<'calendar' | 'tasks' | 'docs' | 'sheets' | 'gmail'>(
    ['calendar', 'tasks', 'docs', 'sheets', 'gmail'].includes(initialTab) ? initialTab : 'calendar'
  );

  const [currentUser, setCurrentUser] = useState<WorkspaceUser | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [domainCopied, setDomainCopied] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Sync active tab when navigating between Workspace sidebar links
  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && ['calendar', 'tasks', 'docs', 'sheets', 'gmail'].includes(paramTab)) {
      setActiveTab(paramTab as typeof activeTab);
    }
  }, [searchParams]);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, token) => {
        setCurrentUser(user);
        setHasToken(!!token);
        setPopupBlocked(false);
        setUnauthorizedDomain(null);
        setAuthNotice(null);
        setIsCheckingAuth(false);
      },
      (notice?: string) => {
        setCurrentUser(null);
        setHasToken(false);
        if (notice) setAuthNotice(notice);
        setIsCheckingAuth(false);
      }
    );
    const unsubExpired = onWorkspaceAuthExpired(() => {
      setHasToken(false);
      setCurrentUser(null);
      setAuthNotice('Votre session Google Workspace a expiré. Veuillez vous reconnecter.');
      toast.error('Session Google expirée. Veuillez vous reconnecter.');
    });
    return () => {
      unsub();
      unsubExpired();
    };
  }, []);

  const handleConnect = async (useRedirect = false) => {
    setIsConnecting(true);
    setPopupBlocked(false);
    setUnauthorizedDomain(null);
    setAuthNotice(null);
    try {
      const res = await connectWorkspace(useRedirect);
      if (res?.user) {
        setCurrentUser(res.user);
        setHasToken(true);
        toast.success('Connecté à Google Workspace avec succès !');
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.message?.includes('popup-closed-by-user')) {
        setAuthNotice('Connexion annulée. Cliquez sur le bouton pour réessayer.');
        toast('Connexion annulée.');
      } else if (err?.code === 'auth/popup-blocked' || err?.message?.includes('popup-blocked')) {
        setPopupBlocked(true);
        setAuthNotice('La fenêtre pop-up de connexion a été bloquée par votre navigateur.');
        toast.error('La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les pop-ups pour ce site.', { duration: 6000 });
      } else if (isUnauthorizedDomainError(err)) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedDomain(host);
        setAuthNotice("Ce domaine n'est pas encore autorisé pour la connexion Google Firebase.");
        toast.error('Domaine non autorisé dans Firebase Authentication.', { duration: 6000 });
      } else {
        setAuthNotice(err.message || 'Erreur lors de la connexion Google.');
        toast.error(err.message || 'Erreur lors de la connexion Google');
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectWorkspace();
    setHasToken(false);
    setCurrentUser(null);
    setAuthNotice(null);
    toast.success('Session Google Workspace déconnectée.');
  };

  const handleTabChange = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Top Banner & Workspace Identity */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-indigo-500/10 to-transparent pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold backdrop-blur-md text-indigo-300 border border-white/10">
              <Sparkles size={13} className="text-amber-400" />
              <span>Google Workspace Professionnel Éducatif</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Suite Google Workspace Scolaire
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Gérez votre établissement avec les outils officiels de Google : Agenda partagé, Tâches pédagogiques, Rapports Docs, Tableurs Sheets et Gmail.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {hasToken ? (
              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md p-2 pl-3 rounded-2xl border border-white/15">
                <div className="flex items-center gap-2.5">
                  {currentUser?.photoURL ? (
                    <img 
                      src={currentUser.photoURL} 
                      alt="Profile" 
                      className="w-9 h-9 rounded-xl object-cover ring-2 ring-white/20" 
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-sm">
                      {currentUser?.email?.slice(0, 2).toUpperCase() || 'GW'}
                    </div>
                  )}
                  <div className="hidden sm:block text-left text-xs">
                    <div className="font-bold text-white flex items-center gap-1">
                      <span>{currentUser?.displayName || 'Compte Google'}</span>
                      <ShieldCheck size={13} className="text-emerald-400" />
                    </div>
                    <div className="text-slate-300 text-[11px] truncate max-w-[150px]">
                      {currentUser?.email}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="p-2 text-slate-300 hover:text-rose-400 hover:bg-white/10 rounded-xl transition-colors"
                  title="Déconnecter Google Workspace"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConnect(false)}
                  disabled={isConnecting}
                  className="px-5 py-3 rounded-2xl bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 shadow-xl transition-all flex items-center gap-2.5 disabled:opacity-50"
                >
                  {/* Official Google G Logo SVG */}
                  <svg className="w-4 h-4" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>{isConnecting ? 'Connexion en cours...' : 'Connecter Google Workspace'}</span>
                </button>

                {popupBlocked && (
                  <button
                    type="button"
                    onClick={() => handleConnect(true)}
                    disabled={isConnecting}
                    className="px-4 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xl transition-all flex items-center gap-2"
                  >
                    <span>Continuer par redirection</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {popupBlocked && (
          <div className="mt-4 p-3.5 bg-amber-500/20 border border-amber-400/40 rounded-2xl text-amber-100 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span>
                La fenêtre pop-up de connexion a été bloquée par votre navigateur. Autorisez les fenêtres pop-up pour ce site ou utilisez le bouton <strong>« Continuer par redirection »</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleConnect(true)}
              className="px-3 py-1.5 bg-amber-400 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-300 shrink-0"
            >
              Lancer la redirection
            </button>
          </div>
        )}
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80 overflow-x-auto scrollbar-none">
        {[
          { id: 'calendar' as const, label: 'Google Calendar', icon: Calendar, color: 'text-blue-600' },
          { id: 'tasks' as const, label: 'Google Tasks', icon: CheckSquare, color: 'text-teal-600' },
          { id: 'docs' as const, label: 'Google Docs', icon: FileText, color: 'text-indigo-600' },
          { id: 'sheets' as const, label: 'Google Sheets', icon: FileSpreadsheet, color: 'text-emerald-600' },
          { id: 'gmail' as const, label: 'Gmail', icon: Mail, color: 'text-rose-600' },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Icon size={16} className={isActive ? tab.color : 'text-slate-400'} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {isCheckingAuth ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center max-w-xl mx-auto shadow-sm space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-500">Vérification de votre session Google Workspace...</p>
        </div>
      ) : !hasToken ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-14 text-center max-w-xl mx-auto shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-inner">
            <Layers size={32} />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-800">
              Connexion Google requise
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Pour accéder aux événements de l'agenda, à vos listes de tâches, rédiger des documents, synchroniser des tableurs et consulter vos e-mails Gmail, connectez votre compte Google en toute sécurité.
            </p>
          </div>

          {unauthorizedDomain ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-left space-y-3 text-xs text-amber-950">
              <p className="font-bold text-amber-900">
                Domaine non autorisé pour la connexion Google
              </p>
              <p className="text-amber-800 leading-relaxed">
                L'authentification Google passe actuellement par Firebase car Supabase Auth (<code>SUPABASE_URL</code> et <code>SUPABASE_ANON_KEY</code>) n'est pas configuré sur cet environnement. Ajoutez ce domaine dans les <strong>Domaines autorisés</strong> de votre projet Firebase :
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-xl font-mono text-[11px] text-slate-800 truncate">
                  {unauthorizedDomain}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(unauthorizedDomain);
                    setDomainCopied(true);
                    toast.success('Domaine copié !');
                    setTimeout(() => setDomainCopied(false), 2500);
                  }}
                  className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {domainCopied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{domainCopied ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={getWorkspaceFirebaseSettingsUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-[11px]"
                >
                  <span>Ouvrir les paramètres Firebase Auth</span>
                  <ExternalLink size={12} />
                </a>
              </div>
              <p className="text-[11px] text-amber-800/90 leading-relaxed pt-1 border-t border-amber-200/70">
                Pour utiliser <strong>Supabase Auth</strong> à la place de Firebase, renseignez <code>SUPABASE_URL</code> et <code>SUPABASE_ANON_KEY</code> sur le serveur et activez le fournisseur Google dans Supabase Dashboard (avec vos identifiants Google OAuth et l'URL de redirection de l'application).
              </p>
            </div>
          ) : authNotice && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              {authNotice}
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleConnect(false)}
              disabled={isConnecting}
              className="px-6 py-3 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold shadow-sm hover:shadow-md transition-all inline-flex items-center gap-2.5 disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isConnecting ? 'Autorisation...' : 'Se connecter avec Google'}</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 flex flex-col items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck size={13} className="text-emerald-500" />
              <span>Jeton sécurisé strictement en mémoire, aucune persistance locale.</span>
            </span>
            <Link to="/confidentialite#google-api" className="text-indigo-600 hover:underline font-medium">
              Politique de confidentialité &amp; usage des données Google
            </Link>
          </div>
        </div>
      ) : (
        <div>
          {activeTab === 'calendar' && <GoogleCalendarView />}
          {activeTab === 'tasks' && <GoogleTasksView />}
          {activeTab === 'docs' && <GoogleDocsView />}
          {activeTab === 'sheets' && <GoogleSheetsView />}
          {activeTab === 'gmail' && (
            <GmailInboxView
              onTokenChange={(tok) => {
                if (!tok) {
                  setWorkspaceAccessToken(null);
                  setHasToken(false);
                  setCurrentUser(null);
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default WorkspacePage;
