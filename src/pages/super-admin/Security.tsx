import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Lock,
  Database,
  Activity,
  Globe,
  CheckCircle2,
  Clock,
  Server,
  RefreshCw,
  Terminal
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import toast from 'react-hot-toast';
import { apiFetch } from '../../utils/api';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TABS = [
  { id: 'infrastructure', label: 'Infrastructure & Base', icon: Server },
  { id: 'logs', label: 'Journal d\'activité', icon: Activity },
];

export default function SuperAdminSecurity() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState('infrastructure');
  const [loading, setLoading] = React.useState(true);
  const [persistenceStatus, setPersistenceStatus] = React.useState<any>(null);
  const [settings, setSettings] = React.useState<any>(null);
  const [auditLogs, setAuditLogs] = React.useState<any[]>([]);

  const loadSecurityState = async () => {
    setLoading(true);
    try {
      const [persRes, setRes, logsRes] = await Promise.all([
        apiFetch('/api/super-admin/persistence-status'),
        apiFetch('/api/super-admin/settings'),
        apiFetch('/api/super-admin/audit-logs')
      ]);
      if (persRes.ok) setPersistenceStatus(await persRes.json());
      if (setRes.ok) setSettings(await setRes.json());
      if (logsRes.ok) {
        const logsJson = await logsRes.json();
        setAuditLogs(Array.isArray(logsJson) ? logsJson : []);
      }
    } catch (err) {
      console.error('Error loading security status:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadSecurityState();
  }, []);

  const handleRefresh = async () => {
    await loadSecurityState();
    toast.success("État système et base de données actualisé");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sécurité & Infrastructure</h1>
          <p className="text-slate-500">Supervisez la base de données unique, les politiques de sécurité et les journaux.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={16} />
            Actualiser
          </button>
          <button
            type="button"
            onClick={() => navigate('/super-admin/settings/security')}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold shadow-lg shadow-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Shield size={18} />
            Paramètres Sécurité
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer",
              activeTab === tab.id
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'infrastructure' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                <Server size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase">Base de Données Unique</p>
                <h3 className="text-base font-black text-slate-900">
                  {persistenceStatus?.postgresConfigured && persistenceStatus?.supabaseConfigured
                    ? 'PostgreSQL + Supabase'
                    : persistenceStatus?.supabaseConfigured
                    ? 'Supabase PostgreSQL'
                    : persistenceStatus?.cloudSyncAvailable
                    ? 'PostgreSQL Cloud SQL'
                    : 'SQLite Locale'}
                </h3>
                <div className="flex items-center gap-1 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-bold text-emerald-600">
                    Version v{persistenceStatus?.cloudSqlVersion ?? 1} synchronisée
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                <Database size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase">Comptes & Écoles</p>
                <h3 className="text-lg font-black text-slate-900">
                  {persistenceStatus?.stats?.schoolCount ?? 0} écoles • {persistenceStatus?.stats?.userCount ?? 0} comptes
                </h3>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {persistenceStatus?.lastLocalBackupAt
                    ? `Sauvegarde : ${new Date(persistenceStatus.lastLocalBackupAt).toLocaleTimeString('fr-FR')}`
                    : 'Synchronisation active'}
                </span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                <Lock size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase">Statut Plateforme</p>
                <h3 className="text-lg font-black text-slate-900">
                  {settings?.maintenance_mode === 'true' ? 'Mode Maintenance' : 'Opérationnelle'}
                </h3>
                <span className={cn(
                  "text-[10px] font-bold uppercase tracking-wider",
                  settings?.require_2fa === 'true' ? "text-emerald-600" : "text-slate-500"
                )}>
                  2FA Super Admin : {settings?.require_2fa === 'true' ? 'Exigé' : 'Optionnel'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Garanties de Sécurité & Cohérence</h3>
              <CheckCircle2 className="text-emerald-500" size={20} />
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  label: 'Base de données unique partagée',
                  status: 'active',
                  desc: `${persistenceStatus?.stats?.schoolCount ?? 0} établissement(s) et ${persistenceStatus?.stats?.userCount ?? 0} compte(s) lisent et écrivent sur la même base.`
                },
                {
                  label: 'Déconnexion automatique sur inactivité',
                  status: 'active',
                  desc: 'Expiration de session côté client et serveur après 15 minutes d\'inactivité.'
                },
                {
                  label: 'Journaux d\'audit système',
                  status: 'active',
                  desc: `${auditLogs.length} événement(s) d'administration tracés en base.`
                },
                {
                  label: 'Protection des clés secrètes',
                  status: 'active',
                  desc: 'Clés API stockées côté serveur et masquées par défaut dans les formulaires.'
                },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="p-1 rounded-full mt-0.5 bg-emerald-50 text-emerald-600">
                    <CheckCircle2 size={14} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{item.label}</h4>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Action</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Utilisateur</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Détails</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">IP</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500 italic">
                      Aucun événement enregistré.
                    </td>
                  </tr>
                ) : (
                  auditLogs.slice(0, 50).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <Terminal size={14} className="text-indigo-600" />
                          <span className="text-xs font-bold text-slate-900">{log.action}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-700">{log.user_name || 'Système'}</td>
                      <td className="px-6 py-3 text-xs text-slate-500 max-w-xs truncate" title={log.details}>{log.details}</td>
                      <td className="px-6 py-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1"><Globe size={11} /> {log.ip_address || '-'}</span>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-500 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1"><Clock size={11} /> {new Date(log.created_at).toLocaleString('fr-FR')}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
