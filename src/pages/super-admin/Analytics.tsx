import React from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  School,
  Download
} from 'lucide-react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import toast from 'react-hot-toast';
import { apiFetch } from '../../utils/api';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const COLORS = ['#013efb', '#fb5c03', '#049ffb', '#10b981', '#8b5cf6'];

const TABS = [
  { id: 'overview', label: 'Vue d\'ensemble', icon: BarChart3 },
  { id: 'acquisition', label: 'Acquisition', icon: TrendingUp },
  { id: 'engagement', label: 'Utilisation', icon: Users },
];

export default function SuperAdminAnalytics() {
  const [activeTab, setActiveTab] = React.useState('overview');
  const [loading, setLoading] = React.useState(true);
  const [revenueSeries, setRevenueSeries] = React.useState<any[]>([]);
  const [statsData, setStatsData] = React.useState<any>({
    schoolCount: 0,
    userCount: 0,
    studentCount: 0,
    mrr: 0,
    planDistribution: []
  });

  React.useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const [revRes, statsRes] = await Promise.all([
          apiFetch('/api/super-admin/revenue-stats'),
          apiFetch('/api/super-admin/stats')
        ]);
        if (revRes.ok) {
          const revJson = await revRes.json();
          setRevenueSeries(Array.isArray(revJson) ? revJson : []);
        }
        if (statsRes.ok) {
          const statsJson = await statsRes.json();
          if (statsJson && typeof statsJson === 'object') {
            setStatsData(statsJson);
          }
        }
      } catch (err) {
        console.error('Error loading analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  const planChartData = React.useMemo(() => {
    const list = Array.isArray(statsData.planDistribution) ? statsData.planDistribution : [];
    return list.map((item: any) => ({
      name: item.name || 'Standard',
      count: Number(item.value || 0)
    }));
  }, [statsData]);

  const handleExportReport = () => {
    const lines = [
      'Indicateur,Valeur',
      `Écoles enregistrées,${statsData.schoolCount ?? 0}`,
      `Utilisateurs totaux,${statsData.userCount ?? 0}`,
      `Élèves inscrits,${statsData.studentCount ?? 0}`,
      `Revenu mensuel estimé (FCFA),${statsData.mrr ?? 0}`,
      '',
      'Mois,Revenus (FCFA),Souscriptions',
      ...revenueSeries.map((r) => `${r.name},${r.revenue ?? 0},${r.subscriptions ?? 0}`)
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport_analytique_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Rapport exporté");
  };

  const kpiCards = [
    { label: 'Écoles Actives', value: String(statsData.schoolCount ?? 0), icon: School },
    { label: 'Comptes Utilisateurs', value: String(statsData.userCount ?? 0), icon: Users },
    { label: 'Élèves Gérés', value: Number(statsData.studentCount ?? 0).toLocaleString('fr-FR'), icon: TrendingUp },
    { label: 'Revenu Mensuel (MRR)', value: `${Number(statsData.mrr ?? 0).toLocaleString('fr-FR')} FCFA`, icon: BarChart3 },
  ];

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
          <h1 className="text-2xl font-bold text-slate-900">Analyses Globales</h1>
          <p className="text-slate-500">Indicateurs réels consolidés depuis la base de données unique.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportReport}
            className="flex items-center gap-2 px-4 py-2 bg-[#013efb] text-white rounded-xl text-sm font-bold shadow-lg shadow-[#013efb]/20 hover:bg-[#0134db] cursor-pointer"
          >
            <Download size={18} />
            Exporter Rapport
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
                ? "bg-white text-[#013efb] shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-start justify-between mb-4">
              <div className="p-2 bg-slate-50 rounded-lg text-slate-600">
                <stat.icon size={20} />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{stat.value}</h3>
          </div>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-900">Évolution des Revenus (FCFA)</h3>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueSeries}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#013efb" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#049ffb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#013efb" fillOpacity={1} fill="url(#colorRevenue)" strokeWidth={3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-900">Répartition des Écoles par Formule</h3>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={planChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {planChartData.map((_entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab !== 'overview' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-4">
            {activeTab === 'acquisition' ? 'Souscriptions Mensuelles Enregistrées' : 'Volume Global de la Plateforme'}
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="subscriptions" fill="#013efb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
