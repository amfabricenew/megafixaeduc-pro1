import React from 'react';
import TeacherPayments from '../components/TeacherPayments';
import { apiFetch } from '../utils/api';
import { useEffectiveCycle } from '../utils/cycleScope';

export default function TeacherSalaries({ cycle = 'all' }: { cycle?: 'all' | 'primaire' | 'secondaire' }) {
  const effectiveCycle = useEffectiveCycle(cycle);
  const [schoolInfo, setSchoolInfo] = React.useState<any>(null);

  React.useEffect(() => {
    const token = localStorage.getItem('token');
    apiFetch('/api/school-info', {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
      .then(res => res.json())
      .then(data => setSchoolInfo(data))
      .catch(err => console.error(err));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {effectiveCycle === 'primaire'
              ? 'Salaires Enseignants — Maternelle & Primaire'
              : effectiveCycle === 'secondaire'
                ? 'Salaires Enseignants — Secondaire'
                : 'Salaires Enseignants'}
          </h1>
          <p className="text-slate-500">
            {effectiveCycle === 'primaire'
              ? 'Gestion des paies fixes du cycle Maternelle & Primaire'
              : effectiveCycle === 'secondaire'
                ? 'Décompte hebdomadaire des heures exécutées et paies du Secondaire'
                : 'Gestion des paies fixes (Primaire) et bilans d\'heures (Secondaire)'}
          </p>
        </div>
      </div>

      <TeacherPayments schoolInfo={schoolInfo} cycle={effectiveCycle} />
    </div>
  );
}
